import { describe, expect, test } from "vite-plus/test";
import { Result } from "effect";
import {
  type GameState,
  type RulesConfig,
  DECK_SIZE,
  PRESET_DECKS,
  actingSeat,
  applyAction,
  createGame,
  goalMet,
  goalProgress,
  legalActions,
  makeRules,
  randomBot,
  viewFor,
} from "../src/index.ts";

const VARIANTS: ReadonlyArray<Partial<RulesConfig>> = [
  {},
  { cols: 4, rows: 4, flipCost: "free", reversed: "effectOnly" },
  { cols: 6, rows: 4, resolution: "end", pathLength: "cards" },
  { fullMat: "replace", hexPlay: true, firstPlayerDraws: true },
  { cols: 8, rows: 5, sigilCap: 0 },
  { sigilCap: 1, flipCost: "free", hexPlay: true },
];

const checkInvariants = (s: GameState) => {
  const seen = new Set<string>();
  for (const seat of [0, 1] as const) {
    const p = s.players[seat];
    const onMats = s.mats.flatMap((m) => m.flatMap((x) => (x && x.owner === seat ? [x.id] : [])));
    const all = [...p.deck, ...p.hand, ...p.void, ...onMats];
    expect(all).toHaveLength(DECK_SIZE);
    for (const id of all) {
      expect(seen.has(id), `duplicate ${id}`).toBe(false);
      seen.add(id);
      expect(s.cards[id]?.owner).toBe(seat);
    }
    expect(s.mats[seat]).toHaveLength(s.config.cols * s.config.rows);
  }
  for (const mat of s.mats) for (const x of mat) if (x) expect(x.def).toBe(s.cards[x.id]!.def);
  // Card ids never look like a cell (a1), so a bare reference is never ambiguous.
  for (const id of Object.keys(s.cards)) expect(id).not.toMatch(/^[a-z]+\d+$/i);
  // Progress reads full only when the Great Work is met.
  for (const seat of [0, 1] as const) {
    const p = goalProgress(s, seat);
    if (p.current >= p.target) expect(goalMet(s, seat), `seat ${seat} progress`).toBe(true);
  }
  if (s.pending) expect(s.pending.prompt).not.toBeNull();
  expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  if (s.config.sigilCap > 0)
    for (const mat of s.mats)
      for (const x of mat) expect(x?.sigils ?? 0).toBeLessThanOrEqual(s.config.sigilCap);
};

describe("fuzz", () => {
  test("random legal play never breaks invariants and every legal action is accepted", () => {
    let games = 0;
    for (let g = 0; g < 90; g++) {
      const rules = makeRules({ ...VARIANTS[g % VARIANTS.length], turnLimit: 12 });
      const n = PRESET_DECKS.length;
      const decks = [PRESET_DECKS[g % n]!, PRESET_DECKS[(g * 5 + 1) % n]!] as const;
      const created = createGame(rules, decks, `fuzz-${g}`);
      if (Result.isFailure(created)) throw new Error(created.failure.message);
      let s = created.success;
      let steps = 0;
      while (s.winner === null) {
        checkInvariants(s);
        const seat = actingSeat(s)!;
        const legal = legalActions(s, seat);
        expect(legal.length).toBeGreaterThan(0);
        expect(legalActions(s, seat === 0 ? 1 : 0)).toEqual([]);
        // Every legal action must be accepted (sampled when there are many).
        const stride = Math.max(1, Math.floor(legal.length / 25));
        for (let i = (g + steps) % stride; i < legal.length; i += stride)
          expect(Result.isSuccess(applyAction(s, seat, legal[i]!)), JSON.stringify(legal[i])).toBe(
            true,
          );
        const r = applyAction(s, seat, randomBot(viewFor(s, seat), legal, g * 7777 + steps));
        if (Result.isFailure(r)) throw new Error(r.failure.message);
        s = r.success.state;
        steps++;
        expect(steps).toBeLessThan(5000);
      }
      checkInvariants(s);
      games++;
    }
    expect(games).toBe(90);
  }, 120_000);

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
});
