import { describe, expect, test } from "vite-plus/test";
import {
  type GameState,
  CARD_LIST,
  OFFERING_GAP,
  actingSeat,
  constellations,
  goalOf,
  goalProgress,
  legalActions,
  previewInvoke,
} from "../src/index.ts";
import { errorOf, newGame, run, setup } from "./helpers.ts";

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
      { hand: ["wick.ember"], rules: { soloInvokes: 0 } },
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
          { x: 0, y: 2, def: "test.tally" },
        ],
      },
      { deck: ["nettle.root", "nettle.ember", "wick.ember"] },
    );
    const { state: s } = run(state, 0, { type: "invoke", path: [ids[1]!] });
    expect(s.players[0].hand).toHaveLength(2);
  });

  test("search by tag prompts with matching deck cards, then shuffles", () => {
    const { state, ids, deck } = setup(
      { 0: [{ x: 0, y: 0, def: "test.seek" }] },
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

  test("extra play (2nd+ on the path), then the card flips itself face down", () => {
    const { state, ids } = setup({
      0: [
        { x: 0, y: 0, def: "test.key" },
        { x: 0, y: 2, def: "test.key" },
      ],
    });
    const s = run(state, 0, { type: "invoke", path: [ids[0]!, ids[1]!] }).state;
    // The first card's effects are gated (1st on the path); the second's resolve.
    expect(s.players[0].plays).toBe(2);
    expect(slotOf(s, 0, ids[0]!)?.face).toBe("up");
    expect(slotOf(s, 0, ids[1]!)?.face).toBe("down");
  });

  test("a card turns itself face down only if it acted: not when skipped, but also into a ward", () => {
    const board = (foes: ReadonlyArray<{ ward?: boolean }>) =>
      setup({
        0: ["wick.ember", "test.hush", "lodestone.tide"].map((def, x) => ({ x, y: 0, def })),
        1: foes.map((f, x) => ({ x, y: 0, def: "wick.ember", ...f })),
      });
    const walk = (b: ReturnType<typeof board>, n: number, ...rest: Parameters<typeof run>[2][]) =>
      run(b.state, 0, { type: "invoke", path: b.ids.slice(0, n) }, ...rest);
    const faces = (b: ReturnType<typeof board>, s: GameState) =>
      b.ids.slice(1, 3).map((id) => slotOf(s, 0, id)?.face);
    const plain = board([{}, {}]);
    expect(faces(plain, walk(plain, 2, { type: "skip" }).state)).toEqual(["up", "up"]);
    const nobody = board([]);
    expect(faces(nobody, walk(nobody, 2).state)).toEqual(["up", "up"]);
    const warded = board([{ ward: true }]);
    const hit = { type: "pickCard", card: warded.ids[3]! } as const;
    expect(faces(warded, walk(warded, 2, hit).state)).toEqual(["down", "up"]);
    // The echo pays for itself, and only for what it did.
    const first = { type: "pickCard", card: plain.ids[3]! } as const;
    expect(faces(plain, walk(plain, 3, first, { type: "skip" }).state)).toEqual(["down", "up"]);
  });

  test("echo does what the card before it does, and nothing first on a path or after an echo", () => {
    const { state, ids } = setup(
      {
        0: [
          { x: 0, y: 0, def: "wick.ember" },
          { x: 1, y: 0, def: "lodestone.tide" },
          { x: 2, y: 0, def: "lodestone.tide" },
          { x: 3, y: 0, def: "wick.ember" },
        ],
      },
      { deck: ["a", "b", "c", "d"].map(() => "nettle.root") },
    );
    const forward = run(state, 0, { type: "invoke", path: ids.slice(0, 3) });
    expect(forward.state.players[0].hand).toHaveLength(2);
    expect(forward.events.filter((e) => e.type === "echoed")).toHaveLength(1);
    const first = run(state, 0, { type: "invoke", path: [ids[1]!] });
    expect(first.state.players[0].hand).toHaveLength(0);
  });

  test("resonance: the last card of a path of 4 resolves again, but not its harm", () => {
    const row = (last: string) =>
      setup(
        {
          0: ["wick.ember", "wick.ember", "wick.ember", last].map((def, x) => ({ x, y: 0, def })),
          1: [
            { x: 0, y: 0, def: "wick.ember" },
            { x: 0, y: 2, def: "wick.ember" },
          ],
        },
        { deck: Array.from({ length: 12 }, () => "nettle.root") },
      );
    const gain = row("mirrorglass.tide");
    // Three wicks draw 1, 1 and 3; the swap asks twice, unless it was declined the first time.
    const walk = { type: "invoke", path: gain.ids.slice(0, 4) } as const;
    const pick = (i: number) => ({ type: "pickCard", card: gain.ids[i]! }) as const;
    const g = run(gain.state, 0, walk, pick(0), pick(1));
    expect(g.events.filter((e) => e.type === "resonated")).toHaveLength(1);
    expect(g.state.pending?.prompt).not.toBeNull();
    const no = run(gain.state, 0, walk, { type: "skip" });
    expect(no.events.filter((e) => e.type === "resonated")).toHaveLength(0);
    expect(no.state.pending).toBeNull();
    const harm = row("sickle.ember");
    const h = run(
      harm.state,
      0,
      { type: "invoke", path: harm.ids.slice(0, 4) },
      { type: "pickCard", card: harm.ids[4]! },
    );
    expect(h.state.pending).toBeNull();
    expect(h.state.players[1].void).toHaveLength(1);
  });

  test("the preview says a last card resolves twice exactly when it does", () => {
    for (const def of CARD_LIST.filter((c) => c.ports.includes("W"))) {
      const { state, ids } = setup(
        {
          0: [
            ...["wick.ember", "wick.ember", "wick.ember", def.id].map((id, x) => ({
              x,
              y: 0,
              def: id,
            })),
            { x: 0, y: 2, def: "nettle.root", face: "down" as const },
          ],
          1: [
            ...[0, 1, 3].map((x) => ({ x, y: 0, def: "wick.ember" })),
            { x: 2, y: 2, def: "nettle.root", face: "down" as const },
          ],
        },
        { rules: { handLimit: 0 }, deck: Array.from({ length: 24 }, () => "chalk-sigil.tide") },
      );
      const path = ids.slice(0, 4);
      const full: GameState = {
        ...state,
        cards: { ...state.cards, v1: { def: "nettle.root", owner: 0 } },
        players: [{ ...state.players[0], void: ["v1"] }, state.players[1]],
      };
      let { state: s, events } = run(full, 0, { type: "invoke", path });
      const seen = [...events];
      while (s.pending?.prompt) {
        ({ state: s, events } = run(s, 0, legalActions(s, 0)[0]!));
        seen.push(...events);
      }
      expect(
        seen.some((e) => e.type === "resonated"),
        def.id,
      ).toBe(previewInvoke(full, 0, path)[3]!.twice);
    }
  });

  test("a card taken back from the void, and a destroyed card's last draw", () => {
    const { state, ids } = setup(
      {
        0: [
          { x: 0, y: 0, def: "wick.ember" },
          { x: 1, y: 0, def: "driftwood.tide" },
        ],
      },
      { hand: ["nettle.root"], deck: ["wick.veil", "wick.tide"] },
    );
    const lost: GameState = {
      ...state,
      players: [{ ...state.players[0], hand: [], void: state.players[0].hand }, state.players[1]],
    };
    const s = run(
      lost,
      0,
      { type: "invoke", path: ids },
      { type: "pickCard", card: state.players[0].hand[0]! },
    ).state;
    expect(s.players[0].void).toHaveLength(0);
    expect(s.players[0].hand).toContain(state.players[0].hand[0]);

    const vow = setup({
      0: [
        { x: 0, y: 0, def: "test.key" },
        { x: 0, y: 1, def: "wildfire.ember" },
        { x: 0, y: 2, def: "ashfall.ember", reversed: true },
      ],
      1: [{ x: 4, y: 0, def: "cinder-vow.ember" }],
    });
    const owner: GameState = {
      ...vow.state,
      cards: {
        ...vow.state.cards,
        z1: { def: "wick.ember", owner: 1 },
        z2: { def: "wick.ember", owner: 1 },
      },
      players: [vow.state.players[0], { ...vow.state.players[1], deck: ["z1", "z2"] }],
    };
    const burned = run(
      owner,
      0,
      { type: "invoke", path: vow.ids.slice(0, 3) },
      { type: "pickCard", card: vow.ids[3]! },
    ).state;
    expect(burned.players[1].hand).toEqual(["z1", "z2"]);
  });

  test("behind: only while the opponent has more face-up cards", () => {
    const board = (foes: number) =>
      setup({
        0: [{ x: 0, y: 0, def: "empty-chair.veil" }],
        1: [
          ...Array.from({ length: foes }, (_, x) => ({ x, y: 0, def: "wick.ember" })),
          { x: 0, y: 1, def: "wick.ember", face: "down" as const },
        ],
      });
    const plays = (foes: number) => {
      const b = board(foes);
      return run(b.state, 0, { type: "invoke", path: [b.ids[0]!] }).state.players[0].plays;
    };
    expect(plays(1)).toBe(1);
    expect(plays(2)).toBe(2);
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
      0: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 1, y: 0, def: "test.trade" },
      ],
      1: [
        { x: 2, y: 1, def: "wick.ember", ward: true },
        { x: 0, y: 0, def: "wick.ember" },
      ],
    });
    const { state: s, events } = run(
      state,
      0,
      { type: "invoke", path: [ids[0]!, ids[1]!] },
      { type: "pickCard", card: ids[2]! },
    );
    expect(s.pending).toBeNull();
    expect(slotOf(s, 1, ids[2]!)?.ward).toBe(false);
    expect(s.mats[1][1 * 5 + 2]?.id).toBe(ids[2]);
    expect(events.some((e) => e.type === "wardBroken")).toBe(true);
  });

  test("swap two enemy cards", () => {
    const { state, ids } = setup({
      0: [
        { x: 0, y: 0, def: "threshold.root" },
        { x: 0, y: 2, def: "test.trade" },
      ],
      1: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 4, y: 2, def: "nettle.root" },
      ],
    });
    const s = run(
      state,
      0,
      { type: "invoke", path: [ids[0]!, ids[1]!] },
      { type: "pickCard", card: ids[2]! },
      { type: "pickCard", card: ids[3]! },
    ).state;
    expect(s.mats[1][0]?.id).toBe(ids[3]);
    expect(s.mats[1][14]?.id).toBe(ids[2]);
  });

  test("rotate toggles reversed and changes ports", () => {
    const { state, ids } = setup({
      0: [{ x: 0, y: 0, def: "test.turn" }],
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
        { x: 0, y: 2, def: "test.burn" },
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
          { x: 0, y: 0, def: "test.wake" },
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
    // reveal draws 2, then the waker's own draw 1.
    expect(s.players[0].hand).toHaveLength(3);
  });

  test("flip action reveals with chosen orientation and costs the play", () => {
    const { state, ids } = setup(
      { 0: [{ x: 1, y: 1, def: "test.surprise", face: "down" }] },
      { hand: ["wick.ember"], deck: ["nettle.root"] },
    );
    const s = run(state, 0, { type: "flip", card: ids[0]!, reversed: true }).state;
    expect(slotOf(s, 0, ids[0]!)).toMatchObject({ face: "up", reversed: true });
    // The play is spent on the flip; the reveal draws.
    expect(s.players[0].plays).toBe(0);
    expect(s.players[0].hand).toHaveLength(2);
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
    // tidecall.veil reversed: ports NW → SE, 2nd+ on the path: return an enemy card.
    const { state, ids } = setup({
      0: [
        { x: 0, y: 0, def: "tidecall.veil", reversed: true },
        { x: 3, y: 0, def: "wick.ember" },
      ],
      1: [{ x: 2, y: 2, def: "wick.ember" }],
    });
    const [tide, wick, foe] = ids;
    const s1 = run(state, 0, { type: "invoke", path: [wick!, tide!] });
    expect(
      s1.state.pending?.prompt?.type === "chooseCard" && s1.state.pending.prompt.options,
    ).toEqual([foe]);
    const s = run(s1.state, 0, { type: "pickCard", card: foe! }).state;
    expect(s.players[1].hand).toEqual([foe]);
    expect(s.mats[1].filter(Boolean)).toHaveLength(0);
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

    // Thousand Eyes (NEW) ending a 4-path marks its whole constellation, not cards outside it.
    const eyes = setup({
      0: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 1, y: 0, def: "wick.ember" },
        { x: 2, y: 0, def: "wick.ember" },
        { x: 3, y: 0, def: "thousand-eyes" },
        { x: 4, y: 2, def: "threshold.ember" },
      ],
    });
    const [w0, w1, w2, te] = eyes.ids;
    const lone = run(eyes.state, 0, { type: "invoke", path: [te!] }).state;
    expect(lone.mats[0].some((x) => (x?.sigils ?? 0) > 0)).toBe(false);
    const s2 = run(eyes.state, 0, { type: "invoke", path: [w0!, w1!, w2!, te!] }).state;
    expect(s2.mats[0].map((x) => x?.sigils ?? null).filter((x) => x !== null)).toEqual([
      1, 1, 1, 1, 0,
    ]);
    // It hid itself, so there is nothing left to resonate.
    expect(slotOf(s2, 0, te!)?.face).toBe("down");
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

  test("discard: the opponent chooses, and skipping leaves it to chance", () => {
    const { state, ids, foeHand } = setup(
      {
        0: [
          { x: 0, y: 0, def: "threshold.root" },
          { x: 0, y: 2, def: "test.shed" },
        ],
      },
      { foeHand: ["wick.ember", "wick.tide"] },
    );
    const asked = run(state, 0, { type: "invoke", path: ids }).state;
    expect(actingSeat(asked)).toBe(1);
    expect(errorOf(asked, 0, { type: "skip" })).toBe("NotYourTurn");
    const s = run(asked, 1, { type: "pickCard", card: foeHand[1]! }).state;
    expect(s.players[1].void).toEqual([foeHand[1]]);
    expect(actingSeat(s)).toBe(0);
    expect(run(asked, 1, { type: "skip" }).state.players[1].void).toHaveLength(1);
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
    const s3 = run(col.state, 0, { type: "invoke", path: [t!, h!, a!] }).state;
    expect(s3.pending?.prompt?.type).toBe("chooseCard");
    const s4 = run(s3, 0, { type: "pickCard", card: foe! }).state;
    expect(s4.players[1].void).toEqual([foe]);
  });

  test("a card removed mid-resolution does not resolve", () => {
    const { state, ids } = setup({
      0: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 1, y: 0, def: "test.guard" },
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
          { x: 2, y: 0, def: "wick.ember" },
        ],
      },
      { rules: { resolution: "end" }, deck: ["a", "b", "c", "d"].map(() => "nettle.root") },
    );
    const { state: s, events } = run(state, 0, {
      type: "invoke",
      path: [ids[0]!, ids[1]!, ids[2]!],
    });
    // Only the end card resolves, each draw boosted by floor(2 other cards / 2): 2, then 3.
    expect(s.players[0].hand).toHaveLength(4);
    expect(events.filter((e) => e.type === "effect")).toHaveLength(2);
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

describe("turn rules", () => {
  test("one single-card invoke a turn", () => {
    const { state, ids } = setup({
      0: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 0, y: 2, def: "wick.ember" },
      ],
    });
    const s = run(state, 0, { type: "invoke", path: [ids[0]!] }).state;
    expect(invokes(s)).toEqual([]);
    expect(errorOf(s, 0, { type: "invoke", path: [ids[1]!] })).toBe("SoloUsed");
  });

  test("offering: two hand cards go under the deck for one more play, while clearly behind", () => {
    const board = (foes: number) =>
      setup(
        { 1: Array.from({ length: foes }, (_, x) => ({ x, y: 0, def: "wick.ember" })) },
        {
          hand: ["wick.ember", "wick.tide", "wick.veil", "nettle.root", "nettle.ember"],
          deck: ["shroud.root"],
        },
      );
    const { state, hand } = board(OFFERING_GAP);
    const offer = { type: "offer", cards: [hand[0]!, hand[2]!] } as const;
    const s = run(state, 0, offer).state;
    expect(s.players[0]).toMatchObject({ plays: 2, hand: [hand[1], hand[3], hand[4]] });
    expect(new Set(s.players[0].deck.slice(1))).toEqual(new Set([hand[0], hand[2]]));
    expect(errorOf(s, 0, { type: "offer", cards: [hand[1]!, hand[3]!] })).toBe("NoOffering");
    const close = board(OFFERING_GAP - 1);
    const early = { type: "offer", cards: [close.hand[0]!, close.hand[2]!] } as const;
    expect(errorOf(close.state, 0, early)).toBe("NoOffering");
  });

  test("mulligan: redraw the opening hand once, before anything else", () => {
    const fresh = newGame();
    const s = run(fresh, 0, { type: "mulligan" }).state;
    expect(s.players[0].hand).toHaveLength(fresh.players[0].hand.length);
    expect(errorOf(s, 0, { type: "mulligan" })).toBe("NoMulligan");
    // The other player still has theirs on their own first turn.
    const later = run(s, 0, { type: "endTurn" }).state;
    expect(errorOf(later, 1, { type: "mulligan" })).toBeNull();
  });

  test("skipping the rest declines later choices and keeps effects without one", () => {
    const { state, ids } = setup(
      {
        0: [
          { x: 0, y: 0, def: "mirrorglass.veil" },
          { x: 1, y: 0, def: "test.guard" },
          { x: 2, y: 0, def: "wick.ember" },
        ],
      },
      { deck: Array.from({ length: 6 }, () => "nettle.root") },
    );
    const s = run(state, 0, { type: "invoke", path: ids }, { type: "skipRest" }).state;
    expect(s.pending).toBeNull();
    expect(s.players[0].hand).toHaveLength(4);
    expect(s.mats[0].some((x) => x?.ward)).toBe(false);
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
    // The small mat has 5 columns, so 5 are enough; the 10 cards count beside them.
    expect(goalProgress(horizon, 0)).toEqual({ current: 4, target: 15 });
  });
});

describe("8×4 primitives", () => {
  const pick = (card: string) => ({ type: "pickCard", card }) as const;

  test("row and column scope: your row on your mat, the same column index on theirs", () => {
    const { state, ids } = setup({
      0: [
        { x: 0, y: 1, def: "test.salt" },
        { x: 3, y: 1, def: "wick.ember" },
        { x: 3, y: 0, def: "wick.ember" },
      ],
      1: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 0, y: 2, def: "wick.ember" },
        { x: 1, y: 0, def: "wick.ember" },
      ],
    });
    const s = run(state, 0, { type: "invoke", path: [ids[1]!, ids[0]!] }).state;
    expect([0, 1, 2].map((i) => slotOf(s, 0, ids[i]!)?.ward)).toEqual([true, true, false]);
    // The Long Watch at column 0 destroys face-down enemy cards in column 0 only.
    const watch = setup({
      0: [
        { x: 0, y: 0, def: "dowsing-rod.root" },
        { x: 0, y: 1, def: "dowsing-rod.root" },
        { x: 0, y: 2, def: "long-watch" },
      ],
      1: [
        { x: 0, y: 0, def: "wick.ember", face: "down" },
        { x: 0, y: 2, def: "wick.ember", face: "down" },
        { x: 1, y: 0, def: "wick.ember", face: "down" },
      ],
    });
    const w = run(watch.state, 0, {
      type: "invoke",
      path: [watch.ids[0]!, watch.ids[1]!, watch.ids[2]!],
    });
    expect(w.state.mats[1].filter(Boolean).map((x) => x!.id)).toEqual([watch.ids[5]]);
    expect(w.state.players[1].void).toHaveLength(2);
  });

  test("leap: counts empty cells crossed by the step onto the card", () => {
    const at = (x: number) =>
      setup({
        0: [
          { x: 0, y: 0, def: "wick.ember" },
          { x, y: 0, def: "far-lantern.veil" },
        ],
      });
    const far = at(3);
    const s = run(far.state, 0, { type: "invoke", path: [far.ids[0]!, far.ids[1]!] }).state;
    expect(s.players[0].plays).toBe(2);
    const near = at(2);
    const n = run(near.state, 0, { type: "invoke", path: [near.ids[0]!, near.ids[1]!] }).state;
    expect(n.players[0].plays).toBe(1);
    // Starting the path on it is never a leap.
    const alone = run(far.state, 0, { type: "invoke", path: [far.ids[1]!] }).state;
    expect(alone.players[0].plays).toBe(1);
  });

  test("cairn grants one face-down play onto the enemy mat; the card stays yours", () => {
    const { state, ids, hand } = setup(
      {
        0: [
          { x: 0, y: 0, def: "test.plant" },
          { x: 0, y: 2, def: "dowsing-rod.root" },
        ],
        1: [
          { x: 0, y: 0, def: "wick.ember" },
          { x: 4, y: 0, def: "wick.ember" },
        ],
      },
      { hand: ["wick.ember", "nettle.root"] },
    );
    const s = run(state, 0, { type: "invoke", path: [ids[1]!, ids[0]!] }).state;
    expect(s.players[0].hexPlays).toBe(1);
    const enemyPlays = legalActions(s, 0).filter((a) => a.type === "play" && a.mat === 1);
    expect(enemyPlays.every((a) => a.type === "play" && a.placement === "down")).toBe(true);
    expect(enemyPlays.length).toBe(2 * 13);
    const after = run(s, 0, {
      type: "play",
      card: hand[0]!,
      cell: { x: 2, y: 0 },
      placement: "down",
      mat: 1,
    }).state;
    expect(constellations(after, 1)).toHaveLength(2);
    expect(after.players[0]).toMatchObject({ hexPlays: 0, plays: 1 });
    expect(
      errorOf(after, 0, {
        type: "play",
        card: hand[1]!,
        cell: { x: 3, y: 0 },
        placement: "down",
        mat: 1,
      }),
    ).toBe("BadCell");
    // The planted card is never an enemy card to its owner.
    const ashfall = setup({
      0: [
        { x: 1, y: 0, def: "wick.ember" },
        { x: 0, y: 0, def: "test.burn" },
      ],
      1: [{ x: 3, y: 0, def: "wick.ember", face: "down", owner: 0 }],
    });
    const a = run(ashfall.state, 0, { type: "invoke", path: [ashfall.ids[0]!, ashfall.ids[1]!] });
    expect(a.state.pending).toBeNull();
    expect(a.events.some((e) => e.type === "skipped" && e.reason === "noTarget")).toBe(true);
  });

  test("slide offers only the far end of each row and column", () => {
    const { state, ids } = setup({
      0: [
        { x: 1, y: 1, def: "test.slide" },
        { x: 3, y: 1, def: "wick.ember" },
      ],
    });
    const s = run(state, 0, { type: "invoke", path: [ids[0]!] }, pick(ids[0]!)).state;
    const p = s.pending?.prompt;
    expect(p?.type === "chooseCell" && p.options).toEqual(
      expect.arrayContaining([
        { x: 1, y: 0 },
        { x: 2, y: 1 },
        { x: 1, y: 2 },
        { x: 0, y: 1 },
      ]),
    );
    expect(p?.type === "chooseCell" && p.options.length).toBe(4);
  });

  test("zone: edge and corner targets", () => {
    const { state, ids } = setup({
      0: [
        { x: 2, y: 1, def: "cornerstone.ember" },
        { x: 0, y: 0, def: "wick.ember" },
        { x: 2, y: 0, def: "wick.ember" },
      ],
    });
    const s = run(state, 0, { type: "invoke", path: [ids[0]!] }).state;
    const p = s.pending?.prompt;
    expect(p?.type === "chooseCard" && p.options).toEqual([ids[1], ids[2]]);
    const keeper = setup({
      0: [
        { x: 0, y: 0, def: "test.corners" },
        { x: 4, y: 0, def: "wick.ember" },
        { x: 2, y: 0, def: "wick.veil" },
      ],
    });
    const k = run(keeper.state, 0, { type: "invoke", path: [keeper.ids[0]!] }).state;
    expect([0, 1, 2].map((i) => slotOf(k, 0, keeper.ids[i]!)?.sigils)).toEqual([1, 1, 0]);
    expect(slotOf(k, 0, keeper.ids[0]!)?.ward).toBe(true);
  });

  test("the buried road: links pass through your own face-down cards", () => {
    const row = (road: "up" | "down") =>
      setup({
        0: [
          { x: 0, y: 0, def: "wick.ember" },
          { x: 2, y: 0, def: "wick.ember", face: "down" },
          { x: 4, y: 0, def: "wick.ember" },
          { x: 2, y: 2, def: "buried-road", face: road },
        ],
      }).state;
    expect(constellations(row("down"), 0)).toHaveLength(2);
    expect(
      constellations(row("up"), 0)
        .map((c) => c.cards.length)
        .toSorted((a, b) => a - b),
    ).toEqual([1, 2]);
  });

  test("the four winds: one big enough constellation holds every corner", () => {
    const ring = [
      ...[0, 1, 2, 3, 4].map((x) => ({ x, y: 0, def: "hedge-charm.root" })),
      { x: 0, y: 1, def: "hedge-charm.root" },
      { x: 4, y: 1, def: "hedge-charm.root" },
      { x: 0, y: 2, def: "hedge-charm.root" },
    ];
    const winds = (cards: typeof ring) => {
      const { state } = setup({ 0: cards });
      return {
        ...state,
        players: [{ ...state.players[0], greatWork: "four-winds" }, state.players[1]],
      } as GameState;
    };
    const goal = goalOf("four-winds");
    const target = goal.type === "corners" ? goal.n + goal.size : 0;
    // Three corners and eight cards, whatever the size asked for.
    expect(goalProgress(winds(ring), 0)).toEqual({ current: 11, target });
    const full = [...ring, ...[1, 2, 3, 4].map((x) => ({ x, y: 2, def: "hedge-charm.root" }))];
    expect(goalProgress(winds(full), 0)).toEqual({ current: target, target });
  });
});

describe("planted cards", () => {
  test("you may play over a card the opponent planted on your mat", () => {
    const { state, ids } = setup(
      { 0: [{ x: 2, y: 1, def: "wick.ember", face: "down", owner: 1 }] },
      { hand: ["hedge-charm.root"] },
    );
    const card = state.players[0].hand[0]!;
    const s = run(state, 0, {
      type: "play",
      card,
      cell: { x: 2, y: 1 },
      placement: "upright",
    }).state;
    expect(s.mats[0][1 * 5 + 2]?.id).toBe(card);
    expect(s.players[1].void).toContain(ids[0]);
  });
});
