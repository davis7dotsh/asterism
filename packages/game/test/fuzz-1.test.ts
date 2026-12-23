import { expect, test } from "vite-plus/test";
import { Result } from "effect";
import {
  PRESET_DECKS,
  actingSeat,
  applyAction,
  createGame,
  legalActions,
  makeRules,
  randomBot,
  viewFor,
} from "../src/index.ts";
import { fuzz } from "./fuzz-games.ts";

fuzz(0);

test("same seed and actions give the same game", () => {
  const play = () => {
    const created = createGame(makeRules(), [PRESET_DECKS[2]!, PRESET_DECKS[3]!], "det");
    if (Result.isFailure(created)) throw new Error("setup");
    let s = created.success;
    for (let i = 0; i < 300 && s.winner === null; i++) {
      const seat = actingSeat(s)!;
      const r = applyAction(s, seat, randomBot(viewFor(s, seat), legalActions(s, seat), i));
      if (Result.isFailure(r)) throw new Error("illegal");
      s = r.success.state;
    }
    return s;
  };
  expect(play()).toEqual(play());
});
