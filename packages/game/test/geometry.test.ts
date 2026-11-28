import { describe, expect, test } from "vite-plus/test";
import {
  activePorts,
  connections,
  constellations,
  legalActions,
  pathsFrom,
  reachOf,
  sightlines,
} from "../src/index.ts";
import { setup } from "./helpers.ts";

// wick.ember: ports E W, power 1. threshold.ember: port N, power 0.
// threshold.root: port S, power 1. hedge-charm.root: NESW, power 1.

describe("line of sight", () => {
  test("facing ports connect across empty cells", () => {
    const { state, ids } = setup({
      0: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 4, y: 0, def: "wick.ember" },
      ],
    });
    expect(connections(state, 0).get(ids[0]!)).toEqual([ids[1]]);
    expect(constellations(state, 0)).toHaveLength(1);
  });

  test("a face-down card blocks and has no ports", () => {
    const { state, ids } = setup({
      0: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 2, y: 0, def: "hedge-charm.root", face: "down" },
        { x: 4, y: 0, def: "wick.ember" },
      ],
    });
    expect(connections(state, 0).get(ids[0]!)).toEqual([]);
    const east = sightlines(state, 0).find((l) => l.from === ids[0] && l.port === "E")!;
    expect(east).toMatchObject({ hit: ids[1], connected: false });
    expect(constellations(state, 0)).toHaveLength(2);
  });

  test("a face-up card without a facing port blocks", () => {
    const { state, ids } = setup({
      0: [
        { x: 0, y: 1, def: "wick.ember" },
        { x: 1, y: 1, def: "threshold.ember" },
        { x: 2, y: 1, def: "wick.ember" },
      ],
    });
    expect(connections(state, 0).get(ids[0]!)).toEqual([]);
    expect(constellations(state, 0)).toHaveLength(3);
  });

  test("ports must point at each other", () => {
    // threshold.root (S) above threshold.ember (N) connects; swapped rows does not.
    const ok = setup({
      0: [
        { x: 1, y: 0, def: "threshold.root" },
        { x: 1, y: 2, def: "threshold.ember" },
      ],
    });
    expect(constellations(ok.state, 0)).toHaveLength(1);
    const bad = setup({
      0: [
        { x: 1, y: 0, def: "threshold.ember" },
        { x: 1, y: 2, def: "threshold.root" },
      ],
    });
    expect(constellations(bad.state, 0)).toHaveLength(2);
  });

  test("cards on different mats never connect", () => {
    const { state } = setup({
      0: [{ x: 0, y: 0, def: "wick.ember" }],
      1: [{ x: 1, y: 0, def: "wick.ember" }],
    });
    expect(constellations(state, 0)).toHaveLength(1);
    expect(constellations(state, 1)).toHaveLength(1);
  });
});

describe("reversed", () => {
  test("rotate mode turns ports 180°", () => {
    const { state } = setup({
      0: [
        { x: 1, y: 0, def: "threshold.ember", reversed: true },
        { x: 1, y: 2, def: "threshold.ember" },
      ],
    });
    expect(activePorts(state.mats[0][1]!, state.config)).toEqual(["S"]);
    expect(constellations(state, 0)).toHaveLength(1);
  });

  test("effectOnly mode keeps printed ports", () => {
    const { state } = setup(
      {
        0: [
          { x: 1, y: 0, def: "threshold.ember", reversed: true },
          { x: 1, y: 2, def: "threshold.ember" },
        ],
      },
      { rules: { reversed: "effectOnly" } },
    );
    expect(activePorts(state.mats[0][1]!, state.config)).toEqual(["N"]);
    expect(constellations(state, 0)).toHaveLength(2);
  });
});

describe("power and paths", () => {
  test("power sums pips and statics, floored at 0", () => {
    const { state } = setup({
      0: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 1, y: 0, def: "wick.ember" },
        { x: 4, y: 2, def: "threshold.ember" },
      ],
    });
    expect(constellations(state, 0).map((c) => c.power)).toEqual([2, 0]);

    const buffed = setup({
      0: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 3, y: 2, def: "astrolabe" },
      ],
    });
    // Astrolabe: +1 to each of its owner's constellations (including its own).
    expect(constellations(buffed.state, 0).map((c) => c.power)).toEqual([2, 2]);
    // Hollow Crown on mat 1 gives mat 0 -1: net +0 on top of pips.
    const both = setup({
      0: [{ x: 0, y: 0, def: "threshold.ember" }],
      1: [{ x: 0, y: 0, def: "hollow-crown" }],
    });
    expect(constellations(both.state, 0)[0]!.power).toBe(0);
  });

  test("face-down statics do nothing", () => {
    const { state } = setup({
      0: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 3, y: 2, def: "astrolabe", face: "down" },
      ],
    });
    expect(constellations(state, 0).map((c) => c.power)).toEqual([1]);
  });

  test("reach counts jumps or cards", () => {
    const { state } = setup({});
    expect(reachOf(state.config, 0)).toBe(1);
    expect(reachOf(state.config, 2, 2)).toBe(5);
    expect(reachOf({ ...state.config, pathLength: "cards" }, 0)).toBe(0);
    expect(reachOf({ ...state.config, pathLength: "cards" }, 2)).toBe(2);
  });

  test("path enumeration: every simple path within reach, both directions", () => {
    const { state, ids } = setup({
      0: [
        { x: 0, y: 0, def: "wick.ember" },
        { x: 2, y: 0, def: "wick.ember" },
        { x: 4, y: 0, def: "wick.ember" },
      ],
    });
    const adj = connections(state, 0);
    const [a, b, c] = ids;
    expect(pathsFrom(adj, a!, 4)).toEqual([[a], [a, b], [a, b, c]]);
    expect(pathsFrom(adj, b!, 2)).toEqual(expect.arrayContaining([[b], [b, a], [b, c]]));
    expect(pathsFrom(adj, b!, 2)).toHaveLength(3);
    // power 3 → reach 4 in jumps mode; 9 paths total, all legal invokes.
    const invokes = legalActions(state, 0).filter((x) => x.type === "invoke");
    expect(invokes).toHaveLength(9);
  });

  test("paths never revisit a card in a cycle", () => {
    const { state } = setup({
      0: [
        { x: 0, y: 0, def: "hedge-charm.root" },
        { x: 1, y: 0, def: "hedge-charm.root" },
        { x: 0, y: 1, def: "hedge-charm.root" },
        { x: 1, y: 1, def: "hedge-charm.root" },
      ],
    });
    const adj = connections(state, 0);
    const paths = [...adj.keys()].flatMap((s) => pathsFrom(adj, s, 10));
    for (const p of paths) expect(new Set(p).size).toBe(p.length);
    // 4-cycle: from each start 1 + 2 + 2 + 2 = 7 paths.
    expect(paths).toHaveLength(28);
  });
});
