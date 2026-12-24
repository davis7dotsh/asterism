import { describe, expect, test } from "vite-plus/test";
import { Result } from "effect";
import {
  type GameEvent,
  type GameState,
  PRESET_DECKS,
  actingSeat,
  applyAction,
  createGame,
  eventsFor,
  legalActions,
  makeRules,
  randomBot,
  viewFor,
} from "../src/index.ts";

/** Ids `seat` must not be able to identify, and their definitions. */
const secrets = (s: GameState, seat: 0 | 1) => {
  const foe = seat === 0 ? 1 : 0;
  const ids = new Set([...s.players[foe].hand, ...s.players[foe].deck, ...s.players[seat].deck]);
  for (const mat of s.mats)
    for (const x of mat) if (x && x.face === "down" && x.owner !== seat) ids.add(x.id);
  return ids;
};

describe("hidden information", () => {
  // Thousands of views: checks collect leaks and assert once (per-item `expect` made this
  // slow enough to hit the 5s default under a parallel run). The timeout is headroom only.
  test("views and events never reveal hidden identities", { timeout: 20_000 }, () => {
    const leaks: string[] = [];
    const leak = (ok: boolean, what: string) => ok || leaks.push(what);
    for (let g = 0; g < 25; g++) {
      const decks = [PRESET_DECKS[g % 4]!, PRESET_DECKS[(g + 1) % 4]!] as const;
      const created = createGame(makeRules({ hexPlay: g % 2 === 0 }), decks, g);
      if (Result.isFailure(created)) throw new Error("setup");
      let s = created.success;
      for (let step = 0; step < 400 && s.winner === null; step++) {
        for (const seat of [0, 1] as const) {
          const view = viewFor(s, seat);
          const hidden = secrets(s, seat);
          const at = `game ${g} step ${step} seat ${seat}`;
          leak(!JSON.stringify(view).includes('"rng"'), `${at}: rng in view`);
          // Hidden ids appear in a view only as bare ids (e.g. prompt targets), never with a def.
          for (const mat of view.mats)
            for (const x of mat)
              if (x && hidden.has(x.id)) leak(x.def === null, `${at}: hidden ${x.id} on mat`);
          for (const h of view.hand) leak(!hidden.has(h.id), `${at}: hidden ${h.id} in hand`);
          // Open searches show the searcher their own deck, or their own void to take a card back.
          if (view.prompt?.type === "chooseDeckCard")
            for (const o of view.prompt.options)
              leak(
                [...s.players[seat].deck, ...s.players[seat].void].includes(o.id),
                `${at}: search shows ${o.id}`,
              );
        }
        const seat = actingSeat(s)!;
        const r = applyAction(
          s,
          seat,
          randomBot(viewFor(s, seat), legalActions(s, seat), g * 1000 + step),
        );
        if (Result.isFailure(r)) throw new Error(r.failure.message);
        for (const viewer of [0, 1] as const) {
          const before = secrets(s, viewer);
          const after = secrets(r.success.state, viewer);
          for (const e of eventsFor(r.success.events, viewer) as GameEvent[]) {
            if (!("def" in e) || e.def === null || !("card" in e)) continue;
            // Leak: the card was hidden before, is still hidden after, yet the event names it.
            if (before.has(e.card) && after.has(e.card))
              leak(false, `game ${g} step ${step}: ${e.type} names hidden ${e.card}`);
          }
        }
        s = r.success.state;
      }
    }
    expect(leaks).toEqual([]);
  });
});
