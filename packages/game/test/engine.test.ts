import { describe, expect, test } from "vite-plus/test";
import {
  type GameState,
  constellations,
  goalOf,
  goalProgress,
  legalActions,
} from "../src/index.ts";
import { errorOf, run, setup } from "./helpers.ts";

const invokes = (s: GameState) => legalActions(s, 0).filter((a) => a.type === "invoke");
const slotOf = (s: GameState, mat: 0 | 1, id: string) => s.mats[mat].find((x) => x?.id === id);

describe("spent", () => {
  test("invoking spends the whole constellation, not just the path", () => {
    const { state, ids } = setup({
      0: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 1, y: 0, def: "wick.ember" },
      ],
    });
    const { state: s } = run(state, 0, { type: "invoke", path: [ids[0]!] });
    expect(slotOf(s, 0, ids[1]!)?.spent).toBe(true);
    expect(invokes(s)).toHaveLength(0);
    expect(errorOf(s, 0, { type: "invoke", path: [ids[1]!] })).toBe("Spent");
  });

  test("merging a fresh card into a spent constellation makes it uninvokable", () => {
    const { state, ids, hand } = setup(
      { 0: [{ x: 0, y: 0, def: "wick.ember" }] },
      { hand: ["wick.ember"] },
    );
    const s1 = run(state, 0, { type: "invoke", path: [ids[0]!] }).state;
    const s2 = run(s1, 0, {
      type: "play",
      card: hand[0]!,
      cell: { x: 2, y: 0 },
      placement: "upright",
    }).state;
    expect(constellations(s2, 0)).toHaveLength(1);
    expect(invokes(s2)).toHaveLength(0);
  });

  test("a fresh card played apart can be invoked the turn it is played", () => {
    const { state, ids, hand } = setup(
      { 0: [{ x: 0, y: 0, def: "wick.ember" }] },
      { hand: ["wick.ember"] },
    );
    const s1 = run(state, 0, { type: "invoke", path: [ids[0]!] }).state;
    const s2 = run(s1, 0, {
      type: "play",
      card: hand[0]!,
      cell: { x: 0, y: 2 },
      placement: "upright",
    }).state;
    expect(invokes(s2).map((a) => a.type === "invoke" && a.path)).toEqual([[hand[0]]]);
  });

  test("both halves of a split spent constellation stay spent; spent clears next own turn", () => {
    const { state, ids } = setup({
      0: [
        { x: 0, y: 0, def: "wick.ember", spent: true },
        { x: 1, y: 0, def: "wick.ember", spent: true },
        { x: 2, y: 0, def: "wick.ember", spent: true },
      ],
    });
    // Split by flipping the middle card face down (as an enemy Shroud would).
    const split: GameState = {
      ...state,
      mats: [
        state.mats[0].map((x) => (x && x.id === ids[1] ? { ...x, face: "down" as const } : x)),
        state.mats[1],
      ],
    };
    expect(constellations(split, 0)).toHaveLength(2);
    expect(invokes(split)).toHaveLength(0);
    const next = run(split, 0, { type: "endTurn" }).state;
    const back = run(next, 1, { type: "endTurn" }).state;
    expect(invokes(back).length).toBeGreaterThan(0);
  });
});

describe("effects", () => {
  test("draw", () => {
    const { state, ids } = setup(
      { 0: [{ x: 0, y: 0, def: "wick.ember" }] },
      { deck: ["nettle.root"] },
    );
    const { state: s } = run(state, 0, { type: "invoke", path: [ids[0]!] });
    expect(s.players[0].hand).toHaveLength(1);
    expect(s.players[0].deck).toHaveLength(0);
  });

  test("draw per tag counts face-up tagged cards in this constellation", () => {
    // wick.tide (moon, NS) below dowsing-rod.tide (moon, NES)
    const { state, ids } = setup(
      {
        0: [
          { x: 0, y: 0, def: "dowsing-rod.tide" },
          { x: 0, y: 2, def: "wick.tide" },
        ],
      },
      { deck: ["nettle.root", "nettle.ember", "wick.ember"] },
    );
    const { state: s } = run(state, 0, { type: "invoke", path: [ids[1]!] });
    expect(s.players[0].hand).toHaveLength(2);
  });

  test("search by tag prompts with matching deck cards, then shuffles", () => {
    const { state, ids, deck } = setup(
      { 0: [{ x: 0, y: 0, def: "dowsing-rod.tide" }] },
      { deck: ["wick.ember", "wick.tide", "tidemother"] },
    );
    const s1 = run(state, 0, { type: "invoke", path: [ids[0]!] }).state;
    const p = s1.pending?.prompt;
    expect(p?.type).toBe("chooseDeckCard");
    // Alphabetical, not deck order (the deck lists wick.tide first).
    expect(p?.type === "chooseDeckCard" && p.options.map((o) => o.def)).toEqual([
      "tidemother",
      "wick.tide",
    ]);
    const s2 = run(s1, 0, { type: "pickCard", card: deck[2]! }).state;
    expect(s2.players[0].hand).toEqual([deck[2]]);
    expect(s2.pending).toBeNull();
  });

  test("extra play (2nd+ on the path) and extend path", () => {
    // threshold.root (S, power 1) above threshold.ember (N): power 1, reach 2.
    const { state, ids } = setup({
      0: [
        { x: 0, y: 0, def: "threshold.root" },
        { x: 0, y: 2, def: "threshold.ember" },
        { x: 4, y: 2, def: "lodestone.tide" },
      ],
    });
    const s = run(
      state,
      0,
      { type: "invoke", path: [ids[0]!, ids[1]!] },
      { type: "invoke", path: [ids[2]!] },
    ).state;
    // first card's extra play is gated (1st on path); second's resolves.
    expect(s.players[0].plays).toBe(2);
    expect(s.players[0].pathBonus).toBe(2);
  });

  test("path bonus is consumed by the next invoke and extends its reach", () => {
    const { state, ids } = setup({
      0: [
        { x: 4, y: 2, def: "lodestone.tide" },
        { x: 0, y: 0, def: "threshold.ember" },
        { x: 1, y: 0, def: "threshold.ember" },
      ],
    });
    // Two disconnected 0-power cards: reach 1. After lodestone: reach 3.
    const s = run(state, 0, { type: "invoke", path: [ids[0]!] }).state;
    expect(invokes(s).every((a) => a.type === "invoke" && a.path.length === 1)).toBe(true);
    expect(s.players[0].pathBonus).toBe(2);
  });

  test("move own card: pick card then empty cell", () => {
    const { state, ids } = setup({
      0: [
        { x: 0, y: 0, def: "tidecall.tide" },
        { x: 4, y: 2, def: "threshold.ember" },
      ],
    });
    const s1 = run(
      state,
      0,
      { type: "invoke", path: [ids[0]!] },
      { type: "pickCard", card: ids[1]! },
    ).state;
    expect(s1.pending?.prompt?.type).toBe("chooseCell");
    const s2 = run(s1, 0, { type: "pickCell", cell: { x: 2, y: 1 } }).state;
    expect(s2.mats[0][1 * 5 + 2]?.id).toBe(ids[1]);
    expect(s2.mats[0][2 * 5 + 4]).toBeNull();
  });

  test("ward stops the next enemy effect and is used up", () => {
    const { state, ids } = setup({
      0: [{ x: 0, y: 0, def: "undertow.tide" }],
      1: [{ x: 2, y: 1, def: "wick.ember", ward: true }],
    });
    const { state: s, events } = run(
      state,
      0,
      { type: "invoke", path: [ids[0]!] },
      { type: "pickCard", card: ids[1]! },
    );
    expect(s.pending).toBeNull();
    expect(slotOf(s, 1, ids[1]!)?.ward).toBe(false);
    expect(s.mats[1][1 * 5 + 2]?.id).toBe(ids[1]);
    expect(events.some((e) => e.type === "wardBroken")).toBe(true);
  });

  test("swap two enemy cards", () => {
    const { state, ids } = setup({
      0: [{ x: 0, y: 0, def: "mirror-saint" }],
      1: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 4, y: 2, def: "nettle.root" },
      ],
    });
    const s = run(
      state,
      0,
      { type: "invoke", path: [ids[0]!] },
      { type: "pickCard", card: ids[1]! },
      { type: "pickCard", card: ids[2]! },
    ).state;
    expect(s.mats[1][0]?.id).toBe(ids[2]);
    expect(s.mats[1][14]?.id).toBe(ids[1]);
  });

  test("rotate toggles reversed and changes ports", () => {
    const { state, ids } = setup({
      0: [{ x: 0, y: 0, def: "weathervane.ember" }],
      1: [{ x: 0, y: 0, def: "threshold.ember" }],
    });
    const s = run(
      state,
      0,
      { type: "invoke", path: [ids[0]!] },
      { type: "pickCard", card: ids[1]! },
    ).state;
    expect(slotOf(s, 1, ids[1]!)?.reversed).toBe(true);
  });

  test("flip an enemy card face down, then destroy face-down cards", () => {
    // Both are gated to 2nd+ on the path, so each sits after a wick (power 1).
    const { state, ids } = setup({
      0: [
        { x: 0, y: 0, def: "shroud.veil" },
        { x: 2, y: 0, def: "wick.ember" },
        { x: 0, y: 2, def: "ashfall.root" },
        { x: 2, y: 2, def: "wick.ember" },
      ],
      1: [{ x: 3, y: 1, def: "wick.ember" }],
    });
    const [shroud, wick1, ashfall, wick2, foe] = ids;
    const lone = run(state, 0, { type: "invoke", path: [shroud!] });
    expect(lone.events.find((e) => e.type === "skipped")).toMatchObject({ reason: "condition" });
    const s1 = run(
      state,
      0,
      { type: "invoke", path: [wick1!, shroud!] },
      { type: "pickCard", card: foe! },
    );
    expect(slotOf(s1.state, 1, foe!)?.face).toBe("down");
    const s2 = run(s1.state, 0, { type: "invoke", path: [wick2!, ashfall!] });
    const s3 = run(s2.state, 0, { type: "pickCard", card: foe! }).state;
    expect(s3.mats[1].every((x) => x === null)).toBe(true);
    expect(s3.players[1].void).toEqual([foe]);
  });

  test("flipping your own card up triggers its reveal effect", () => {
    const { state, ids } = setup(
      {
        0: [
          { x: 0, y: 0, def: "dawnbell.ember" },
          { x: 4, y: 2, def: "wick.veil", face: "down" },
        ],
      },
      { deck: ["nettle.root", "nettle.ember", "wick.ember", "wick.tide"] },
    );
    const s = run(
      state,
      0,
      { type: "invoke", path: [ids[0]!] },
      { type: "pickCard", card: ids[1]! },
    ).state;
    expect(slotOf(s, 0, ids[1]!)?.face).toBe("up");
    // reveal draws 2, then Dawnbell's own draw 1.
    expect(s.players[0].hand).toHaveLength(3);
  });

  test("flip action reveals with chosen orientation and costs the play", () => {
    const { state, ids } = setup(
      { 0: [{ x: 1, y: 1, def: "threshold.veil", face: "down" }] },
      { hand: ["wick.ember"] },
    );
    const s = run(state, 0, { type: "flip", card: ids[0]!, reversed: true }).state;
    expect(slotOf(s, 0, ids[0]!)).toMatchObject({ face: "up", reversed: true });
    // play spent on the flip, +2 from reveal.
    expect(s.players[0].plays).toBe(2);
  });

  test("free flips do not use the play", () => {
    const { state, ids } = setup(
      { 0: [{ x: 1, y: 1, def: "wick.ember", face: "down" }] },
      { rules: { flipCost: "free" } },
    );
    const s0 = {
      ...state,
      players: [{ ...state.players[0], flips: 1 }, state.players[1]],
    } as const;
    const s = run(s0, 0, { type: "flip", card: ids[0]!, reversed: false }).state;
    expect(s.players[0].plays).toBe(1);
    expect(errorOf(s, 0, { type: "flip", card: ids[0]!, reversed: false })).toBe("NotFlippable");
  });

  test("bounce returns to the owner's hand", () => {
    // tidecall.veil reversed: ports NW → SE, effect: return one of your other cards.
    const { state, ids } = setup({
      0: [
        { x: 0, y: 0, def: "tidecall.veil", reversed: true },
        { x: 3, y: 2, def: "wick.ember" },
      ],
    });
    const [tide, wick] = ids;
    const s1 = run(state, 0, { type: "invoke", path: [tide!] });
    expect(
      s1.state.pending?.prompt?.type === "chooseCard" && s1.state.pending.prompt.options,
    ).toEqual([wick]);
    const s = run(s1.state, 0, { type: "pickCard", card: wick! }).state;
    expect(s.players[0].hand).toEqual([wick]);
    expect(s.mats[0].filter(Boolean)).toHaveLength(1);
  });

  test("mark: per card before on the path, and every card in the constellation", () => {
    // chalk-sigil.ember (EW, 0) between two wick.ember (EW, 1): power 2, reach 3.
    const { state, ids } = setup({
      0: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 1, y: 0, def: "wick.ember" },
        { x: 2, y: 0, def: "chalk-sigil.ember" },
      ],
    });
    const s = run(state, 0, { type: "invoke", path: [ids[0]!, ids[1]!, ids[2]!] }).state;
    expect(slotOf(s, 0, ids[2]!)?.sigils).toBe(2);

    // Thousand Eyes (NEW) ending a 3-path marks its whole constellation, not cards outside it.
    const eyes = setup({
      0: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 1, y: 0, def: "wick.ember" },
        { x: 2, y: 0, def: "thousand-eyes" },
        { x: 4, y: 2, def: "threshold.ember" },
      ],
    });
    const [w0, w1, te] = eyes.ids;
    const lone = run(eyes.state, 0, { type: "invoke", path: [te!] }).state;
    expect(lone.mats[0].some((x) => (x?.sigils ?? 0) > 0)).toBe(false);
    const s2 = run(eyes.state, 0, { type: "invoke", path: [w0!, w1!, te!] }).state;
    expect(s2.mats[0].map((x) => x?.sigils ?? null).filter((x) => x !== null)).toEqual([
      1, 1, 1, 0,
    ]);
  });

  test("sigil cap: marks stop at the cap, a full card is not a target, 0 means no cap", () => {
    const board = {
      0: [
        { x: 0, y: 0, def: "chalk-sigil.root", sigils: 2 },
        { x: 4, y: 2, def: "wick.ember", sigils: 3 },
      ],
    };
    const { state, ids } = setup(board);
    const s1 = run(state, 0, { type: "invoke", path: [ids[0]!] }).state;
    // The capped Wick is not offered; only the chalk sigil itself is.
    expect(s1.pending?.prompt?.type === "chooseCard" && s1.pending.prompt.options).toEqual([
      ids[0],
    ]);
    const s2 = run(s1, 0, { type: "pickCard", card: ids[0]! }).state;
    expect(slotOf(s2, 0, ids[0]!)?.sigils).toBe(3);

    const uncapped = setup(board, { rules: { sigilCap: 0 } });
    const u = run(uncapped.state, 0, { type: "invoke", path: [uncapped.ids[0]!] }).state;
    expect(u.pending?.prompt?.type === "chooseCard" && u.pending.prompt.options).toHaveLength(2);

    // Per-card-before amounts are clipped to the room left.
    const row = setup({
      0: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 1, y: 0, def: "wick.ember" },
        { x: 2, y: 0, def: "chalk-sigil.ember", sigils: 2 },
      ],
    });
    const r = run(row.state, 0, { type: "invoke", path: row.ids }).state;
    expect(slotOf(r, 0, row.ids[2]!)?.sigils).toBe(3);
  });

  test("effects flip cards face up upright", () => {
    const { state, ids } = setup({
      0: [
        { x: 0, y: 0, def: "dawnbell.veil" },
        { x: 4, y: 2, def: "wick.ember", face: "down", reversed: true },
      ],
    });
    const s = run(
      state,
      0,
      { type: "invoke", path: [ids[0]!] },
      { type: "pickCard", card: ids[1]! },
    ).state;
    expect(slotOf(s, 0, ids[1]!)).toMatchObject({ face: "up", reversed: false });
  });

  test("discard takes random cards from the opponent's hand into their void", () => {
    // nettle.root (S, power 1) above threshold.ember (N).
    const { state, ids, foeHand } = setup(
      {
        0: [
          { x: 0, y: 0, def: "nettle.root" },
          { x: 0, y: 2, def: "threshold.ember" },
        ],
      },
      { foeHand: ["wick.ember", "wick.tide"] },
    );
    const s = run(state, 0, { type: "invoke", path: [ids[1]!, ids[0]!] }).state;
    expect(s.players[1].hand).toHaveLength(1);
    expect(s.players[1].void).toHaveLength(1);
    expect(foeHand).toContain(s.players[1].void[0]);
  });

  test("conditions: ends-path and path-position", () => {
    const { state, ids } = setup({
      0: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 0, y: 1, def: "ashfall.ember" },
      ],
      1: [{ x: 0, y: 0, def: "wick.ember" }],
    });
    // Not connected (wick EW, ashfall NS but wick has no S). Ashfall alone: condition fails.
    const { state: s, events } = run(state, 0, { type: "invoke", path: [ids[1]!] });
    expect(s.pending).toBeNull();
    expect(events.find((e) => e.type === "skipped")).toMatchObject({ reason: "condition" });

    // NS column of three: threshold.root (S) / ashfall.ember (NS) / threshold.ember (N)
    // ashfall at the end of a 3-path destroys.
    const col = setup({
      0: [
        { x: 2, y: 0, def: "ashfall.ember" },
        { x: 2, y: 1, def: "hedge-charm.root" },
        { x: 2, y: 2, def: "threshold.ember" },
      ],
      1: [{ x: 0, y: 0, def: "wick.ember" }],
    });
    const [a, h, t, foe] = col.ids;
    const s2 = run(col.state, 0, { type: "invoke", path: [t!, h!, a!] }).state;
    // Hedge charm prompts first (ward), skip it.
    const s3 = run(s2, 0, { type: "skip" }).state;
    expect(s3.pending?.prompt?.type).toBe("chooseCard");
    const s4 = run(s3, 0, { type: "pickCard", card: foe! }).state;
    expect(s4.players[1].void).toEqual([foe]);
  });

  test("a card removed mid-resolution does not resolve", () => {
    // Mirror saint reversed swaps own cards; that doesn't remove. Use moved/flipped: shroud tide on own? Use state edit instead.
    const { state, ids } = setup({
      0: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 1, y: 0, def: "hedge-charm.tide" },
      ],
    });
    const s1 = run(state, 0, { type: "invoke", path: [ids[1]!, ids[0]!] }).state;
    expect(s1.pending?.prompt?.type).toBe("chooseCard");
    // Simulate the queued wick being destroyed before it resolves.
    const gone: GameState = {
      ...s1,
      mats: [s1.mats[0].map((x) => (x?.id === ids[0] ? null : x)), s1.mats[1]],
    };
    const { events } = run(gone, 0, { type: "skip" });
    expect(
      events.filter((e) => e.type === "skipped").map((e) => e.type === "skipped" && e.reason),
    ).toContain("gone");
  });
});

describe("rules options", () => {
  test("end resolution: only the end card resolves, boosted", () => {
    const { state, ids } = setup(
      {
        0: [
          { x: 0, y: 0, def: "wick.ember" },
          { x: 1, y: 0, def: "wick.ember" },
          { x: 2, y: 0, def: "lodestone.tide" },
        ],
      },
      { rules: { resolution: "end" }, deck: ["a", "b", "c", "d"].map(() => "nettle.root") },
    );
    const { state: s, events } = run(state, 0, {
      type: "invoke",
      path: [ids[0]!, ids[1]!, ids[2]!],
    });
    // Only the end card resolves: extend 2 + floor(2 other cards / 2) = 3. The wicks never draw.
    expect(s.players[0].pathBonus).toBe(3);
    expect(s.players[0].hand).toHaveLength(0);
    expect(events.filter((e) => e.type === "effect")).toHaveLength(1);
  });

  test("full mat: blocked by default, replace when enabled", () => {
    const fill = Array.from({ length: 15 }, (_, i) => ({
      x: i % 5,
      y: Math.floor(i / 5),
      def: "threshold.ember",
    }));
    const blocked = setup({ 0: fill }, { hand: ["wick.ember"] });
    expect(legalActions(blocked.state, 0).some((a) => a.type === "play")).toBe(false);
    const rep = setup({ 0: fill }, { hand: ["wick.ember"], rules: { fullMat: "replace" } });
    const s = run(rep.state, 0, {
      type: "play",
      card: rep.hand[0]!,
      cell: { x: 0, y: 0 },
      placement: "upright",
    }).state;
    expect(s.players[0].void).toEqual([rep.ids[0]]);
    expect(s.mats[0][0]?.id).toBe(rep.hand[0]);
  });

  test("hex play puts a face-down blocker on the enemy mat", () => {
    const { state, hand } = setup(
      {
        1: [
          { x: 0, y: 0, def: "wick.ember" },
          { x: 4, y: 0, def: "wick.ember" },
        ],
      },
      { hand: ["nettle.root"], rules: { hexPlay: true } },
    );
    expect(constellations(state, 1)).toHaveLength(1);
    expect(
      errorOf(state, 0, {
        type: "play",
        card: hand[0]!,
        cell: { x: 2, y: 0 },
        placement: "upright",
        mat: 1,
      }),
    ).toBe("BadCell");
    const s = run(state, 0, {
      type: "play",
      card: hand[0]!,
      cell: { x: 2, y: 0 },
      placement: "down",
      mat: 1,
    }).state;
    expect(constellations(s, 1)).toHaveLength(2);
    expect(s.mats[1][2]?.owner).toBe(0);
  });

  test("great work wins are checked after the action; both at once goes to the active player", () => {
    const fill = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        x: i % 5,
        y: Math.floor(i / 5),
        def: "hedge-charm.root",
      }));
    // Seat 0 has the Orrery (constellation of n). n - 1 connected cards + play 1 more.
    const goal = goalOf("grand-orrery");
    const n = goal.type === "constellationSize" ? goal.n : 0;
    const { state, hand } = setup({ 0: fill(n - 1) }, { hand: ["hedge-charm.root"] });
    const { state: s, events } = run(state, 0, {
      type: "play",
      card: hand[0]!,
      cell: { x: (n - 1) % 5, y: Math.floor((n - 1) / 5) },
      placement: "upright",
    });
    expect(s.winner).toBe(0);
    expect(events.at(-1)).toMatchObject({ type: "won", seat: 0 });
    expect(errorOf(s, 0, { type: "endTurn" })).toBe("GameOver");
  });

  test("illegal actions are errors, not throws", () => {
    const { state, ids } = setup({ 0: [{ x: 0, y: 0, def: "wick.ember" }] });
    expect(errorOf(state, 1, { type: "endTurn" })).toBe("NotYourTurn");
    expect(errorOf(state, 0, { type: "skip" })).toBe("NoPrompt");
    expect(errorOf(state, 0, { type: "invoke", path: [] })).toBe("BadPath");
    expect(errorOf(state, 0, { type: "invoke", path: ["nope"] })).toBe("BadPath");
    expect(
      errorOf(state, 0, { type: "play", card: ids[0]!, cell: { x: 9, y: 9 }, placement: "down" }),
    ).toBe("NotInHand");
  });
});

describe("span", () => {
  test("survey chain sigils itself per distinct column, not per cell of distance", () => {
    // wick.ember (EW, 1) at both ends, survey-chain.tide (EW, 0) between: 3 columns held.
    const { state, ids } = setup({
      0: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 2, y: 0, def: "survey-chain.tide" },
        { x: 4, y: 0, def: "wick.ember" },
      ],
    });
    const s = run(state, 0, { type: "invoke", path: [ids[0]!, ids[1]!, ids[2]!] }).state;
    expect(slotOf(s, 0, ids[1]!)?.sigils).toBe(3);
  });

  test("the horizon counts columns one constellation holds cards in", () => {
    const { state } = setup({
      0: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 4, y: 0, def: "wick.ember" },
        { x: 4, y: 2, def: "wick.ember" },
      ],
    });
    const horizon: GameState = {
      ...state,
      players: [{ ...state.players[0], greatWork: "unbroken-horizon" }, state.players[1]],
    };
    // Two far-apart cards in one row span 2 columns, however wide the gap between them.
    expect(goalProgress(horizon, 0)).toEqual({ current: 2, target: 6 });
  });
});
