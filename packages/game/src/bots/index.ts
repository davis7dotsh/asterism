import { previewInvoke } from "../preview.ts";
import { randomInt } from "../rng.ts";
import { stateFromView } from "../view.ts";
import { type Bot, createPlanner } from "./plan.ts";
import { TASTE } from "./sense.ts";

export { type Bot, type Effort, createPlanner } from "./plan.ts";
export { TASTE, type Taste } from "./sense.ts";

/** Uniformly random legal action. */
export const randomBot: Bot = (_view, legal, seed) => legal[randomInt(seed, legal.length)[0]]!;

/** The strongest bot: plans whole turns and prices every threat. */
const sharp = createPlanner(TASTE, { beam: 4, depth: 7, plays: 5, paths: 3 });

/** A fair opponent: takes the best next step, sees one move at a time, is slow to interfere. */
const steady = createPlanner(
  { ...TASTE, threat: 0.5 },
  { beam: 1, depth: 1, plays: 3, paths: 2 },
);

const builder = createPlanner(
  { ...TASTE, threat: 0 },
  { beam: 1, depth: 1, plays: 3, paths: 2 },
);

/**
 * For a first game: builds its own Great Work and never harms yours. It invokes once a turn, along
 * two cards at most, and never makes an offering.
 */
const gentle: Bot = (view, legal, seed) => {
  const invoked = view.players[view.seat].constellations.some((c) => c.spent);
  const state = stateFromView(view, seed);
  const kept = legal.filter((a) =>
    a.type === "offer"
      ? false
      : a.type === "invoke"
        ? !invoked &&
          a.path.length <= 2 &&
          previewInvoke(state, view.seat, a.path).every((c) =>
            c.effects.every((e) => !e.active || e.kind !== "harm"),
          )
        : true,
  );
  return builder(view, kept, seed);
};

/** Practice opponents, easiest first. */
export const BOT_LEVELS = ["gentle", "steady", "sharp"] as const;
export type BotLevel = (typeof BOT_LEVELS)[number];

const LEVELS: Record<BotLevel, Bot> = { gentle, steady, sharp };

export const botFor = (level: BotLevel): Bot => LEVELS[level];

/** The strongest bot, for hints and simulations. */
export const heuristicBot: Bot = sharp;
