import type { RulesConfig } from "./schema.ts";

/** v0 rules from DESIGN.md. */
export const DEFAULT_RULES: RulesConfig = {
  cols: 5,
  rows: 3,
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
};

/**
 * Mat sizes offered in the Design Lab. 5×3 is v0 (competitive); 8×5 is the casual
 * table, the bounded stand-in for the unbounded casual canvas from the conversation.
 */
export const MAT_PRESETS = {
  "5x3": { cols: 5, rows: 3 },
  "4x4": { cols: 4, rows: 4 },
  "6x4": { cols: 6, rows: 4 },
  "8x5": { cols: 8, rows: 5 },
} as const;

/** Default rules with some options changed. */
export const makeRules = (overrides: Partial<RulesConfig> = {}): RulesConfig => ({
  ...DEFAULT_RULES,
  ...overrides,
});
