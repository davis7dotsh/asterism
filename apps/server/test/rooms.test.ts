import { describe, expect, test } from "vite-plus/test";
import { Effect, Layer, Schema, Stream } from "effect";
import { DEFAULT_RULES, PRESET_DECKS, RulesConfig, type GameEvent } from "@asterism/game";
import { type RoomMessage, RulesOverrides } from "@asterism/protocol";
import * as Domain from "../src/domain.ts";
import { Rooms } from "../src/rooms.ts";
import { RoomStore, makeMemoryStore } from "../src/store.ts";

/**
 * A memory store that lands an end turn just before the `nth` `log` (or `load`) call after
 * arming, the way a move from another instance can land between a subscriber's reads:
 * `log` 1 is the replay read right after the snapshot's row read, `load` 2 is the catch-up
 * read right after registering with the hub.
 */
const racyStore = (at: "log" | "load", nth: number) => {
  let armed = 0;
  const layer = Layer.effect(
    RoomStore,
    Effect.gen(function* () {
      const base = yield* makeMemoryStore();
      const sneak = (code: string) =>
        armed > 0 && --armed === 0
          ? Effect.andThen(
              Effect.void,
              base
                .update(code, (r) => Domain.act(r, r.state!.active, { type: "endTurn" }, undefined))
                .pipe(Effect.ignore),
            )
          : Effect.void;
      return RoomStore.of({
        ...base,
        log: (code, after, limit) =>
          Effect.andThen(at === "log" ? sneak(code) : Effect.void, base.log(code, after, limit)),
        load: (code) => Effect.andThen(at === "load" ? sneak(code) : Effect.void, base.load(code)),
      });
    }),
  );
  return { layer, arm: () => void (armed = nth) };
};

const eventsOf = (m: RoomMessage): ReadonlyArray<GameEvent> =>
  m._tag === "Snapshot" || m._tag === "Update" ? m.events : [];

describe("subscribe", () => {
  for (const [at, nth] of [
    ["log", 1],
    ["load", 2],
  ] as const)
    test(`a move landing during the ${at} read is delivered exactly once`, async () => {
      const { layer, arm } = racyStore(at, nth);
      const result = await Effect.gen(function* () {
        const rooms = yield* Rooms;
        const a = yield* rooms.createRoom({ name: "One", deck: { preset: "vault" } });
        const b = yield* rooms.joinRoom({
          code: a.code,
          name: "Two",
          deck: { preset: "unmaking" },
        });
        yield* rooms.setReady({ ...a, ready: true });
        yield* rooms.setReady({ ...b, ready: true });
        arm();
        const msgs = yield* rooms.subscribe({ code: a.code, token: a.token }).pipe(
          Stream.filter((m) => m._tag === "Snapshot" || m._tag === "Update"),
          Stream.take(2),
          Stream.runCollect,
        );
        // Seat 0's full record of the game, from a fresh snapshot after everything settled.
        const full = yield* rooms.snapshot({ code: a.code, token: a.token });
        return { msgs: [...msgs], full };
      }).pipe(
        Effect.scoped,
        Effect.provide(Rooms.layer.pipe(Layer.provide(layer))),
        Effect.runPromise,
      );

      const [first, second] = result.msgs;
      expect(first?._tag).toBe("Snapshot");
      expect(second?._tag).toBe("Update");
      if (first?._tag !== "Snapshot" || second?._tag !== "Update") return;
      expect(second.from).toBe(first.version);
      expect(second.version).toBe(result.full.version);
      // Snapshot events + update events = the whole game, nothing twice.
      expect([...first.events, ...second.events]).toEqual(result.full.events);
      expect(eventsOf(second).filter((e) => e.type === "turnEnded")).toHaveLength(1);
    });
});

describe("decks are private", () => {
  test("only the owner sees the preset id or custom list", async () => {
    const preset = PRESET_DECKS[2]!;
    const custom = { greatWork: preset.greatWork, cards: [...preset.cards].reverse() };
    const r = await Effect.gen(function* () {
      const rooms = yield* Rooms;
      const a = yield* rooms.createRoom({ name: "One", deck: { custom } });
      const b = yield* rooms.joinRoom({ code: a.code, name: "Two", deck: { preset: "choir" } });
      return {
        mine: yield* rooms.snapshot({ code: a.code, token: a.token }),
        theirs: yield* rooms.snapshot({ code: a.code, token: b.token }),
        spectator: yield* rooms.snapshot({ code: a.code }),
      };
    }).pipe(
      Effect.scoped,
      Effect.provide(Rooms.layer.pipe(Layer.provide(Layer.effect(RoomStore, makeMemoryStore())))),
      Effect.runPromise,
    );

    expect(r.mine.lobby.seats[0]?.deck).toEqual({ custom });
    for (const snap of [r.theirs, r.spectator]) {
      const json = JSON.stringify(snap);
      expect(json).not.toContain(custom.cards[0]!);
      expect(json).not.toContain('"custom"');
      expect(snap.lobby.seats[0]).toEqual({
        name: "One",
        ready: false,
        greatWork: preset.greatWork,
        deckSize: 24,
      });
    }
    expect(JSON.stringify(r.mine)).not.toContain('"preset"');
    expect(JSON.stringify(r.spectator)).not.toContain('"preset"');
  });

  test("bad custom lists are rejected with readable problems", async () => {
    const preset = PRESET_DECKS[0]!;
    const cards = [...preset.cards.slice(1), preset.cards[1]!];
    const r = await Effect.gen(function* () {
      const rooms = yield* Rooms;
      return yield* Effect.flip(
        rooms.createRoom({ name: "One", deck: { custom: { greatWork: preset.greatWork, cards } } }),
      );
    }).pipe(
      Effect.scoped,
      Effect.provide(Rooms.layer.pipe(Layer.provide(Layer.effect(RoomStore, makeMemoryStore())))),
      Effect.runPromise,
    );
    expect(r.code).toBe("BadDeck");
    expect(r.message).toMatch(/duplicate .+: one copy per name/);
  });
});

test("every rule can be overridden over the wire, and a missing one is left to the server", () => {
  const decode = Schema.decodeUnknownSync(RulesOverrides);
  expect(decode({})).toEqual({});
  expect(Object.keys(decode(DEFAULT_RULES)).sort()).toEqual(Object.keys(RulesConfig.fields).sort());
});
