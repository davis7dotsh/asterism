import { DEFAULT_RULES, type RulesConfig, type Slot } from "@asterism/game";

type Place = {
  readonly def: string;
  readonly x: number;
  readonly y: number;
  readonly face?: "up" | "down";
  readonly reversed?: boolean;
  readonly owner?: 0 | 1;
};

/** A small hand-set board for a demo: one mat with these cards, the other empty. */
export const demoBoard = (
  cols: number,
  rows: number,
  places: ReadonlyArray<Place>,
  rules: Partial<RulesConfig> = {},
) => {
  const config: RulesConfig = { ...DEFAULT_RULES, ...rules, cols, rows };
  const mat: (Slot | null)[] = Array.from({ length: cols * rows }, () => null);
  places.forEach((p, i) => {
    mat[p.y * cols + p.x] = {
      id: `d${i}`,
      def: p.def,
      owner: p.owner ?? 0,
      face: p.face ?? "up",
      reversed: p.reversed ?? false,
      spent: false,
      ward: false,
      sigils: 0,
    };
  });
  const empty = Array.from({ length: cols * rows }, () => null);
  return {
    config,
    mats: [mat, empty] as const,
    players: [
      { pathBonus: 0, handCount: 0 },
      { pathBonus: 0, handCount: 0 },
    ] as const,
  };
};

export type DemoBoard = ReturnType<typeof demoBoard>;

/** A row of three that connects end to end. Hedge Charm has no star, so its power is 2. */
export const pathRow = (rules: Partial<RulesConfig> = {}) =>
  demoBoard(
    3,
    1,
    [
      { def: "wick.ember", x: 0, y: 0 },
      { def: "hedge-charm.root", x: 1, y: 0 },
      { def: "undertow.ember", x: 2, y: 0 },
    ],
    rules,
  );

/**
 * A row of three ending on a card with a number (Wick: draw 1, 3rd+ draw 2 more), so
 * end-card resolution shows its boost. Its power is just enough for all three.
 */
export const resolutionRow = (rules: Partial<RulesConfig> = {}) =>
  demoBoard(
    3,
    1,
    [
      { def: rules.pathLength === "cards" ? "tidecall.root" : "tidecall.tide", x: 0, y: 0 },
      { def: "chalk-sigil.ember", x: 1, y: 0 },
      { def: "wick.ember", x: 2, y: 0 },
    ],
    rules,
  );

/** A row of four that connects end to end, ending on Wick: power 3, long enough to resonate. */
export const resonantRow = (rules: Partial<RulesConfig> = {}) =>
  demoBoard(
    4,
    1,
    [
      { def: "saltline.root", x: 0, y: 0 },
      { def: "hedge-charm.root", x: 1, y: 0 },
      { def: "chalk-sigil.ember", x: 2, y: 0 },
      { def: "wick.ember", x: 3, y: 0 },
    ],
    rules,
  );
