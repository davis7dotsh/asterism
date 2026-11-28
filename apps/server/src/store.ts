import type { Emote, Presence, Role } from "@asterism/protocol";
import type { Seat } from "@asterism/game";
import { Context, Effect, PubSub, Result, Schema, Stream } from "effect";
import {
  type Change,
  type LogEntry,
  LogEntry as LogEntrySchema,
  type RoomRow,
  RoomRow as RoomRowSchema,
} from "./domain.ts";

/** Infrastructure failure (database down, bad row). Never a game or room rule. */
export class StoreError extends Schema.TaggedError<StoreError>()("StoreError", {
  message: Schema.String,
  cause: Schema.optional(Schema.Defect()),
}) {}

export class RoomMissing extends Schema.TaggedError<RoomMissing>()("RoomMissing", {
  code: Schema.String,
}) {}

/** Cross-instance signals. Postgres carries them over LISTEN/NOTIFY; memory over a PubSub. */
export type Signal =
  | { readonly _tag: "Version"; readonly code: string; readonly version: number }
  | { readonly _tag: "Presence"; readonly code: string }
  | { readonly _tag: "Emote"; readonly code: string; readonly seat: Seat; readonly emote: Emote }
  /** The signal feed reconnected: anything may have been missed. */
  | { readonly _tag: "Resync" };

export type PresenceCounts = Presence;

/**
 * Durable room storage. `update` runs `f` on the locked current row and persists its
 * change atomically with the log entry (version must be exactly +1), then signals it.
 */
export class RoomStore extends Context.Service<
  RoomStore,
  {
    /** False when the code is taken. */
    readonly create: (room: RoomRow, entry: LogEntry) => Effect.Effect<boolean, StoreError>;
    readonly load: (code: string) => Effect.Effect<RoomRow | null, StoreError>;
    readonly update: <A, E>(
      code: string,
      f: (room: RoomRow) => Result.Result<Change<A>, E>,
    ) => Effect.Effect<Change<A>, E | RoomMissing | StoreError>;
    /** Entries with version > `after`, ascending, at most `limit` (the latest ones). */
    readonly log: (
      code: string,
      after: number,
      limit: number,
    ) => Effect.Effect<ReadonlyArray<LogEntry>, StoreError>;
    readonly signal: (signal: Signal) => Effect.Effect<void, StoreError>;
    /** Every signal for every room, forever. */
    readonly signals: Stream.Stream<Signal>;
    readonly presenceAdd: (
      conn: string,
      code: string,
      role: Role,
    ) => Effect.Effect<void, StoreError>;
    readonly presenceRemove: (conn: string) => Effect.Effect<void, StoreError>;
    /** Mark this instance's connections as alive. */
    readonly presenceTouch: (conns: ReadonlyArray<string>) => Effect.Effect<void, StoreError>;
    readonly presence: (code: string) => Effect.Effect<PresenceCounts, StoreError>;
    /** Delete rooms idle for longer than `hours`. Returns how many. */
    readonly expire: (hours: number) => Effect.Effect<number, StoreError>;
    readonly ping: Effect.Effect<void, StoreError>;
  }
>()("@asterism/server/RoomStore") {}

// ---------------------------------------------------------------------------
// In-memory store: tests, the CLI's `--local` mode, and running without a database.
// ---------------------------------------------------------------------------

export type MemoryData = {
  rooms: Record<string, RoomRow & { readonly touched: number }>;
  logs: Record<string, LogEntry[]>;
};

/** An in-memory `RoomStore` over `data` (mutated in place, so callers can persist it). */
export const makeMemoryStore = Effect.fnUntraced(function* (
  data: MemoryData = { rooms: {}, logs: {} },
) {
  const hub = yield* PubSub.unbounded<Signal>();
  const conns = new Map<string, { code: string; role: Role }>();
  const publish = (s: Signal) => PubSub.publish(hub, s).pipe(Effect.asVoid);

  const strip = (r: RoomRow & { readonly touched?: number }): RoomRow => ({
    code: r.code,
    status: r.status,
    rules: r.rules,
    seats: r.seats,
    game: r.game,
    version: r.version,
    state: r.state,
  });

  return RoomStore.of({
    create: (room, entry) =>
      Effect.suspend(() => {
        if (data.rooms[room.code]) return Effect.succeed(false);
        data.rooms[room.code] = { ...room, touched: Date.now() };
        data.logs[room.code] = [entry];
        return Effect.succeed(true);
      }),
    load: (code) => Effect.sync(() => (data.rooms[code] ? strip(data.rooms[code]) : null)),
    update: <A, E>(code: string, f: (room: RoomRow) => Result.Result<Change<A>, E>) =>
      Effect.suspend((): Effect.Effect<Change<A>, E | RoomMissing | StoreError> => {
        const room = data.rooms[code];
        if (!room) return Effect.fail(new RoomMissing({ code }));
        const r = f(strip(room));
        if (Result.isFailure(r)) return Effect.fail(r.failure);
        const change = r.success;
        if (
          change.room.version !== room.version + 1 ||
          change.entry.version !== change.room.version
        )
          return Effect.fail(new StoreError({ message: "version must advance by exactly 1" }));
        data.rooms[code] = { ...change.room, touched: Date.now() };
        (data.logs[code] ??= []).push(change.entry);
        return Effect.as(publish({ _tag: "Version", code, version: change.room.version }), change);
      }),
    log: (code, after, limit) =>
      Effect.sync(() => (data.logs[code] ?? []).filter((e) => e.version > after).slice(-limit)),
    signal: publish,
    signals: Stream.fromPubSub(hub),
    presenceAdd: (conn, code, role) => Effect.sync(() => void conns.set(conn, { code, role })),
    presenceRemove: (conn) => Effect.sync(() => void conns.delete(conn)),
    presenceTouch: () => Effect.void,
    presence: (code) =>
      Effect.sync(() => {
        const seats: [boolean, boolean] = [false, false];
        let spectators = 0;
        for (const c of conns.values()) {
          if (c.code !== code) continue;
          if (c.role === "spectator") spectators++;
          else seats[c.role] = true;
        }
        return { seats, spectators };
      }),
    expire: (hours) =>
      Effect.sync(() => {
        const cutoff = Date.now() - hours * 3_600_000;
        let n = 0;
        for (const [code, room] of Object.entries(data.rooms))
          if (room.touched < cutoff) {
            delete data.rooms[code];
            delete data.logs[code];
            n++;
          }
        return n;
      }),
    ping: Effect.void,
  });
});

/** Storage schema for `MemoryData`, so a persisted copy (the CLI's `--local` file) is decoded, not trusted. */
export const MemoryDataSchema = Schema.Struct({
  rooms: Schema.Record(
    Schema.String,
    Schema.Struct({ ...RoomRowSchema.fields, touched: Schema.Number }),
  ),
  logs: Schema.Record(Schema.String, Schema.Array(LogEntrySchema)),
});
