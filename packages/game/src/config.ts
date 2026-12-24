import type { RulesConfig } from "./schema.ts";

/** v0 rules from DESIGN.md, on the larger 8×4 mat. */
export const DEFAULT_RULES: RulesConfig = {
  cols: 8,
  rows: 4,
  openingHand: 4,
  firstPlayerDraws: false,
  flipCost: "play",
  reversed: "rotate",
  resolution: "path",
  pathLength: "jumps",
  fullMat: "blocked",
  hexPlay: false,
  turnLimit: 30,
  sigilCap: 3,
  handLimit: 8,
  resonance: 4,
  soloInvokes: 1,
  mulligan: true,
  offering: true,
};

/** Hand cards an offering takes: the two that go under the deck and one to play. */
export const OFFERING_HAND = 3;
/** How many more face-up cards than you the opponent must have before you may make an offering. */
export const OFFERING_GAP = 2;

/**
 * Mat sizes offered in the Design Lab. 8×4 is the standard mat, 5×3 the first one; 8×5 is the casual
 * table, the bounded stand-in for the unbounded casual canvas from the conversation.
 */
export const MAT_PRESETS = {
  "5x3": { cols: 5, rows: 3 },
  "4x4": { cols: 4, rows: 4 },
  "6x4": { cols: 6, rows: 4 },
  "8x4": { cols: 8, rows: 4 },
  "8x5": { cols: 8, rows: 5 },
} as const;

/** Default rules with some options changed. */
export const makeRules = (overrides: Partial<RulesConfig> = {}): RulesConfig => ({
  ...DEFAULT_RULES,
  ...overrides,
});
