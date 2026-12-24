import { goalOf } from "../goals.ts";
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
const sharp = createPlanner(TASTE, { beam: 8, depth: 7, plays: 5, paths: 3 });

/** One step at a time, few options looked at: `threat` is how much it minds what you are doing. */
const plain = (threat: number) =>
  createPlanner({ ...TASTE, threat }, { beam: 1, depth: 1, plays: 3, paths: 2 });

/** Puts this share of its cards (in percent) anywhere at all, and leaves the rest to `bot`. */
const careless =
  (bot: Bot, share: number): Bot =>
  (view, legal, seed) => {
    const plays = legal.filter((a) => a.type === "play" && a.placement === "upright");
    const [roll, rng] = randomInt(seed, 100);
    return plays.length > 0 && roll < share
      ? plays[randomInt(rng, plays.length)[0]]!
      : bot(view, legal, seed);
  };

/** The longest path Steady walks, unless a longer one wins. */
const STRIDE = 4;
const fair = careless(plain(0.3), 55);

/** A fair opponent: takes the best next step, sees one move at a time, and often slips. */
const steady: Bot = (view, legal, seed) => {
  const goal = goalOf(view.players[view.seat].greatWork);
  const wins = goal.type === "pathLength" ? goal.n : Infinity;
  return fair(
    view,
    legal.filter((a) => a.type !== "invoke" || a.path.length <= STRIDE || a.path.length >= wins),
    seed,
  );
};

const builder = careless(plain(0), 60);
const meddler = careless(plain(0.6), 60);

/** Every third turn Gentle may reach across the table, so a first game shows that it happens. */
const MEDDLES = 3;

/**
 * For a first game: builds its own Great Work and mostly leaves yours alone. It invokes once a
 * turn along a short path, never makes an offering, and puts every other card down without much
 * thought. Its paths are longer, or harmful, only as far as its own Great Work asks for that.
 */
const gentle: Bot = (view, legal, seed) => {
  const me = view.players[view.seat];
  const goal = goalOf(me.greatWork);
  const meddles = Math.ceil(view.turn / 2) % MEDDLES === 0;
  const wears = goal.type === "opponentVoid";
  const invoked = me.constellations.some((c) => c.spent);
  const longest = wears || goal.type === "sigils" ? 4 : meddles ? 3 : 2;
  const state = stateFromView(view, seed);
  const kept = legal.filter((a) => {
    if (a.type === "offer") return false;
    if (a.type !== "invoke") return true;
    if (goal.type === "pathLength" && a.path.length >= goal.n) return true;
    if (invoked || a.path.length > longest) return false;
    return (
      meddles ||
      wears ||
      previewInvoke(state, view.seat, a.path).every((c) =>
        c.effects.every((e) => !e.active || e.kind !== "harm"),
      )
    );
  });
  return (meddles ? meddler : builder)(view, kept, seed);
};

/** Practice opponents, easiest first. */
export const BOT_LEVELS = ["gentle", "steady", "sharp"] as const;
export type BotLevel = (typeof BOT_LEVELS)[number];

const LEVELS: Record<BotLevel, Bot> = { gentle, steady, sharp };

export const botFor = (level: BotLevel): Bot => LEVELS[level];

/** The strongest bot, for hints and simulations. */
export const heuristicBot: Bot = sharp;
