import { expect, test } from "vite-plus/test";
import { Result } from "effect";
import {
  DEFAULT_RULES,
  PRESET_DECKS,
  actingSeat,
  applyAction,
  createGame,
  heuristicBot,
  legalActions,
  viewFor,
} from "../src/index.ts";

/**
 * The bot never ends a turn with a play left, a card in hand and an empty cell. Each round plays
 * every preset once in both seats against its own set of opponents. One file per round, so the
 * runner spreads them over processes.
 */
export const neverPasses = (round: number) =>
  test(`heuristic bot never wastes a play, round ${round + 1}`, () => {
    const n = PRESET_DECKS.length;
    const passes: string[] = [];
    for (let g = round * n; g < (round + 1) * n; g++) {
      // Every preset plays both seats, against a rotating opponent.
      const a = PRESET_DECKS[g % n]!;
      const b = PRESET_DECKS[(g + 1 + Math.floor(g / n)) % n]!;
      const decks = g % 2 === 0 ? ([a, b] as const) : ([b, a] as const);
      let s = Result.getOrThrow(createGame(DEFAULT_RULES, decks, `bot-${g}`));
      for (let i = 0; i < 3000 && s.winner === null; i++) {
        const seat = actingSeat(s)!;
        const legal = legalActions(s, seat);
        const action = heuristicBot(viewFor(s, seat), legal, i);
        if (
          action.type === "endTurn" &&
          legal.some((x) => x.type === "play" && (x.mat ?? seat) === seat)
        )
          passes.push(`${decks[seat].id} turn ${s.turn}`);
        const r = applyAction(s, seat, action);
        if (Result.isFailure(r)) throw new Error(r.failure.message);
        s = r.success.state;
      }
    }
    expect(passes).toEqual([]);
  }, 180_000);
