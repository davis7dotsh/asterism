/**
 * Room service: every RPC's behaviour on top of a `RoomStore`, plus the per-instance hub
 * that fans store signals out to this instance's subscribers.
 */
import type { Action, Seat } from "@asterism/game";
import {
  type ActError,
  type DeckChoice,
  type Emote,
  type Joined,
  type Presence,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  type Role,
  type RoomError,
  type RoomMessage,
  type RulesOverrides,
  normalizeCode,
  roomError,
} from "@asterism/protocol";
import { createHash, randomBytes } from "node:crypto";
import { Context, Effect, Layer, Queue, Result, Schedule, Stream } from "effect";
import * as Domain from "./domain.ts";
import { type LogEntry, type RoomRow } from "./domain.ts";
import { RoomMissing, RoomStore, StoreError } from "./store.ts";

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const newToken = () => randomBytes(24).toString("base64url");
const newCode = () =>
  Array.from(
    randomBytes(ROOM_CODE_LENGTH),
    (b) => ROOM_CODE_ALPHABET[b % ROOM_CODE_ALPHABET.length],
  ).join("");
const newId = () => randomBytes(9).toString("base64url");

/** How many log entries a resume or a fresh snapshot replays at most. */
const REPLAY_LIMIT = 400;

type HubMsg =
  | { readonly _tag: "Changed"; readonly room: RoomRow; readonly entries: ReadonlyArray<LogEntry> }
  | { readonly _tag: "Presence"; readonly presence: Presence }
  | { readonly _tag: "Emote"; readonly seat: Seat; readonly emote: Emote };

export type RoomsOptions = {
  /** Delete rooms idle this long. */
  readonly ttlHours: number;
};

// Infrastructure failures become `Unavailable`; the details go to the log.
const unavailable = <A, E, R>(e: Effect.Effect<A, E | StoreError | RoomMissing, R>) =>
  e.pipe(
    Effect.catchIf(
      (x): x is RoomMissing => x instanceof RoomMissing,
      (m) => Effect.fail(roomError("NotFound", `No room ${m.code}`)),
    ),
    Effect.catchIf(
      (x): x is StoreError => x instanceof StoreError,
      (err) =>
        Effect.logError("store failure", err).pipe(
          Effect.andThen(
            Effect.fail(roomError("Unavailable", "Storage is unavailable, try again")),
          ),
        ),
    ),
  );

export class Rooms extends Context.Service<Rooms>()("@asterism/server/Rooms", {
  make: Effect.gen(function* () {
    const store = yield* RoomStore;

    /**
     * Log entries after `after`, up to and including `room.version`. Moves can land between
     * reading a row and reading the log; anything newer than the row belongs to a later
     * message, never to one built from this row.
     */
    const logUpTo = (room: RoomRow, after: number) =>
      store
        .log(room.code, after, REPLAY_LIMIT)
        .pipe(Effect.map((entries) => entries.filter((e) => e.version <= room.version)));

    // ---------------------------------------------------------------- hub
    const watched = new Map<
      string,
      { subs: Set<Queue.Queue<HubMsg>>; known: number; presence: string }
    >();
    const conns = new Set<string>();

    const publish = (code: string, msg: HubMsg) => {
      for (const q of watched.get(code)?.subs ?? []) Queue.offerUnsafe(q, msg);
    };

    const refresh = Effect.fnUntraced(function* (code: string) {
      const w = watched.get(code);
      if (!w) return;
      const room = yield* store.load(code);
      if (!room || room.version <= w.known) return;
      const entries = yield* logUpTo(room, w.known);
      w.known = room.version;
      publish(code, { _tag: "Changed", room, entries });
    });

    const refreshPresence = Effect.fnUntraced(function* (code: string, force: boolean) {
      const w = watched.get(code);
      if (!w) return;
      const presence = yield* store.presence(code);
      const json = JSON.stringify(presence);
      if (!force && json === w.presence) return;
      w.presence = json;
      publish(code, { _tag: "Presence", presence });
    });

    yield* store.signals.pipe(
      Stream.runForEach((s) => {
        const work =
          s._tag === "Version"
            ? (watched.get(s.code)?.known ?? Infinity) < s.version
              ? refresh(s.code)
              : Effect.void
            : s._tag === "Presence"
              ? refreshPresence(s.code, false)
              : s._tag === "Emote"
                ? Effect.sync(() =>
                    publish(s.code, { _tag: "Emote", seat: s.seat, emote: s.emote }),
                  )
                : Effect.forEach([...watched.keys()], (code) =>
                    Effect.andThen(refresh(code), refreshPresence(code, false)),
                  );
        return Effect.catchCause(work, (cause) => Effect.logWarning("hub signal failed", cause));
      }),
      Effect.forkScoped,
    );

    // Keep presence rows alive and notice instances that died without cleanup.
    yield* Effect.gen(function* () {
      yield* store.presenceTouch([...conns]);
      for (const code of watched.keys()) yield* refreshPresence(code, false);
    }).pipe(
      Effect.catchCause((cause) => Effect.logWarning("presence heartbeat failed", cause)),
      Effect.repeat(Schedule.spaced("30 seconds")),
      Effect.forkScoped,
    );

    const watch = (code: string) =>
      Effect.acquireRelease(
        Effect.gen(function* () {
          const queue = yield* Queue.unbounded<HubMsg>();
          const room = yield* store.load(code);
          if (!room) return yield* new RoomMissing({ code });
          const w = watched.get(code) ?? { subs: new Set(), known: room.version, presence: "" };
          w.subs.add(queue);
          watched.set(code, w);
          return { queue, room };
        }),
        ({ queue }) =>
          Effect.sync(() => {
            const w = watched.get(code);
            w?.subs.delete(queue);
            if (w && w.subs.size === 0) watched.delete(code);
          }),
      );

    // ---------------------------------------------------------------- auth
    const roleOf = (room: RoomRow, token: string | undefined): Result.Result<Role, RoomError> => {
      if (token === undefined) return Result.succeed("spectator");
      const seat = Domain.seatOf(room, hashToken(token));
      return seat === null
        ? Result.fail(roomError("BadToken", "That token does not hold a seat in this room"))
        : Result.succeed(seat);
    };

    const seatOf = (room: RoomRow, token: string): Result.Result<Seat, RoomError> =>
      Result.flatMap(roleOf(room, token), (role) =>
        role === "spectator"
          ? Result.fail(roomError("BadToken", "A seat token is required"))
          : Result.succeed(role),
      );

    /** Run a seated transition; returns the new version. */
    const seated = <E>(
      input: { readonly code: string; readonly token: string },
      f: (room: RoomRow, seat: Seat) => Result.Result<Domain.Change<null>, E>,
    ) =>
      unavailable(
        store.update(normalizeCode(input.code), (room) =>
          Result.flatMap(seatOf(room, input.token), (seat) => f(room, seat)),
        ),
      ).pipe(Effect.map((c) => ({ version: c.room.version })));

    // ---------------------------------------------------------------- rpcs
    const createRoom = (input: {
      readonly name: string;
      readonly deck: DeckChoice;
      readonly rules?: RulesOverrides | undefined;
    }) =>
      unavailable(
        Effect.gen(function* () {
          const rules = Domain.rulesFrom(input.rules ?? {});
          if (Result.isFailure(rules)) return yield* Effect.fail(rules.failure);
          const deck = Domain.deckList(input.deck);
          if (Result.isFailure(deck)) return yield* Effect.fail(deck.failure);
          const token = newToken();
          const seat = {
            name: input.name,
            deck: input.deck,
            ready: false,
            tokenHash: hashToken(token),
          };
          for (let attempt = 0; attempt < 8; attempt++) {
            const { room, entry } = Domain.newRoom(newCode(), rules.success, seat);
            if (yield* store.create(room, entry))
              return { code: room.code, token, seat: 0 } satisfies Joined;
          }
          return yield* Effect.fail(roomError("Unavailable", "Could not allocate a room code"));
        }),
      );

    const joinRoom = (input: {
      readonly code: string;
      readonly name: string;
      readonly deck: DeckChoice;
    }) =>
      unavailable(
        Effect.gen(function* () {
          const deck = Domain.deckList(input.deck);
          if (Result.isFailure(deck)) return yield* Effect.fail(deck.failure);
          const token = newToken();
          const code = normalizeCode(input.code);
          yield* store.update(code, (room) =>
            Domain.join(room, {
              name: input.name,
              deck: input.deck,
              ready: false,
              tokenHash: hashToken(token),
            }),
          );
          return { code, token, seat: 1 } satisfies Joined;
        }),
      );

    const act = (input: {
      readonly code: string;
      readonly token: string;
      readonly action: Action;
      readonly expectedVersion?: number | undefined;
    }): Effect.Effect<{ readonly version: number }, ActError> =>
      seated(input, (room, seat) => Domain.act(room, seat, input.action, input.expectedVersion));

    const replay = (room: RoomRow, since: number | undefined) =>
      Effect.gen(function* () {
        const after =
          since !== undefined && since <= room.version && since >= room.version - REPLAY_LIMIT
            ? since
            : 0;
        const entries = yield* logUpTo(room, after);
        return entries.filter((e) => e.game === room.game);
      });

    const snapshot = (input: {
      readonly code: string;
      readonly token?: string | undefined;
      readonly since?: number | undefined;
    }) =>
      unavailable(
        Effect.gen(function* () {
          const code = normalizeCode(input.code);
          const room = yield* store.load(code);
          if (!room) return yield* new RoomMissing({ code });
          const role = roleOf(room, input.token);
          if (Result.isFailure(role)) return yield* Effect.fail(role.failure);
          const presence = yield* store.presence(code);
          return Domain.snapshotOf(room, role.success, presence, yield* replay(room, input.since));
        }),
      );

    const subscribe = (input: {
      readonly code: string;
      readonly token?: string | undefined;
      readonly since?: number | undefined;
    }): Stream.Stream<RoomMessage, RoomError> =>
      Stream.unwrap(
        unavailable(
          Effect.gen(function* () {
            const code = normalizeCode(input.code);
            const { queue, room } = yield* watch(code);
            const roleR = roleOf(room, input.token);
            if (Result.isFailure(roleR)) return yield* Effect.fail(roleR.failure);
            const role = roleR.success;

            const conn = newId();
            yield* Effect.acquireRelease(
              store.presenceAdd(conn, code, role).pipe(
                Effect.andThen(store.signal({ _tag: "Presence", code })),
                Effect.tap(() => Effect.sync(() => conns.add(conn))),
              ),
              () =>
                Effect.sync(() => conns.delete(conn)).pipe(
                  Effect.andThen(store.presenceRemove(conn)),
                  Effect.andThen(store.signal({ _tag: "Presence", code })),
                  Effect.ignore,
                ),
            );

            const presence = yield* store.presence(code);
            const first = Domain.snapshotOf(room, role, presence, yield* replay(room, input.since));
            let have = Domain.syncedOf(first);
            let lastPresence = presence;

            const onChanged = Effect.fnUntraced(function* (
              latest: RoomRow,
              entries: ReadonlyArray<LogEntry>,
            ) {
              if (latest.version <= have.version) return [];
              let missing: ReadonlyArray<LogEntry> = entries.filter(
                (e) => e.version > have.version && e.version <= latest.version,
              );
              if (!Domain.isContiguous(have.version, missing, latest.version))
                missing = yield* logUpTo(latest, have.version);
              const msg: RoomMessage = Domain.isContiguous(have.version, missing, latest.version)
                ? (() => {
                    const r = Domain.catchUp(have, latest, missing, role, lastPresence);
                    have = r.synced;
                    return r.msg;
                  })()
                : yield* Effect.gen(function* () {
                    const snap = Domain.snapshotOf(
                      latest,
                      role,
                      lastPresence,
                      yield* replay(latest, undefined),
                    );
                    have = Domain.syncedOf(snap);
                    return snap;
                  });
              return [msg];
            });

            const rest = Stream.fromQueue(queue).pipe(
              Stream.mapEffect((m): Effect.Effect<ReadonlyArray<RoomMessage>, StoreError> => {
                switch (m._tag) {
                  case "Changed":
                    return onChanged(m.room, m.entries);
                  case "Presence":
                    lastPresence = m.presence;
                    return Effect.succeed([{ _tag: "Presence", presence: m.presence }]);
                  case "Emote":
                    return Effect.succeed([{ _tag: "Emote", seat: m.seat, emote: m.emote }]);
                }
              }),
              Stream.flatMap((ms) => Stream.fromIterable(ms)),
            );
            // The room may have moved between loading it and registering with the hub.
            const catchUpNow = Stream.fromEffect(
              Effect.flatMap(store.load(code), (latest) =>
                latest ? onChanged(latest, []) : Effect.succeed([]),
              ),
            ).pipe(Stream.flatMap((ms) => Stream.fromIterable(ms)));

            const firstMsg: RoomMessage = first;
            return Stream.succeed(firstMsg).pipe(
              Stream.concat(catchUpNow),
              Stream.concat(rest),
              Stream.catchTag("StoreError", (e) =>
                Stream.fromEffect(
                  Effect.logError("subscriber store failure", e).pipe(
                    Effect.andThen(Effect.fail(roomError("Unavailable", "Storage is unavailable"))),
                  ),
                ),
              ),
            );
          }),
        ),
      );

    const emote = (input: {
      readonly code: string;
      readonly token: string;
      readonly emote: Emote;
    }) =>
      unavailable(
        Effect.gen(function* () {
          const code = normalizeCode(input.code);
          const room = yield* store.load(code);
          if (!room) return yield* new RoomMissing({ code });
          const seat = seatOf(room, input.token);
          if (Result.isFailure(seat)) return yield* Effect.fail(seat.failure);
          yield* store.signal({ _tag: "Emote", code, seat: seat.success, emote: input.emote });
        }),
      );

    return {
      createRoom,
      joinRoom,
      setDeck: (input: {
        readonly code: string;
        readonly token: string;
        readonly deck: DeckChoice;
      }) => seated(input, (room, seat) => Domain.setDeck(room, seat, input.deck)),
      setRules: (input: {
        readonly code: string;
        readonly token: string;
        readonly rules: RulesOverrides;
      }) => seated(input, (room, seat) => Domain.setRules(room, seat, input.rules)),
      setReady: (input: {
        readonly code: string;
        readonly token: string;
        readonly ready: boolean;
      }) => seated(input, (room, seat) => Domain.setReady(room, seat, input.ready, newToken())),
      act,
      snapshot,
      subscribe,
      emote,
      health: store.ping,
      expire: store.expire,
    };
  }),
}) {
  static readonly layer = Layer.effect(this, this.make);
}

/** Periodically delete idle rooms. */
export const expiryLoop = (ttlHours: number) =>
  Effect.gen(function* () {
    const rooms = yield* Rooms;
    yield* rooms.expire(ttlHours).pipe(
      Effect.tap((n) => (n > 0 ? Effect.logInfo(`expired ${n} rooms`) : Effect.void)),
      Effect.catchCause((cause) => Effect.logWarning("room expiry failed", cause)),
      Effect.repeat(Schedule.spaced("30 minutes")),
      Effect.forkScoped,
    );
  });
