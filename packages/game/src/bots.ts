import { Result } from "effect";
import { applyAction, legalActions } from "./engine.ts";
import {
  connections,
  constellations,
  indexCell,
  longestPath,
  other,
  reachOf,
  sightlines,
} from "./geometry.ts";
import { goalOf, goalProgress } from "./goals.ts";
import { getCard } from "./cards.ts";
import { previewInvoke } from "./preview.ts";
import { randomInt } from "./rng.ts";
import type { Action, EffectOp, GameState, PlayerView, Seat } from "./schema.ts";
import { stateFromView } from "./view.ts";

/**
 * A bot sees only its own view and the legal actions for it, plus a seed for any
 * randomness. It must return one of `legal`.
 */
export type Bot = (view: PlayerView, legal: ReadonlyArray<Action>, seed: number) => Action;

/** Uniformly random legal action. */
export const randomBot: Bot = (_view, legal, seed) => legal[randomInt(seed, legal.length)[0]]!;

// ---------------------------------------------------------------------------
// Heuristic bot: greedy one-step lookahead on a determinized state.
// ---------------------------------------------------------------------------

/** Tuning knobs. The defaults are the practice opponent. */
export type HeuristicOptions = {
  /** How much the opponent's progress and board count against the bot's own. 0 is a pure rush. */
  readonly threat?: number;
};

/** Best path length, in cards, any unspent constellation of `seat` could invoke right now. */
const reachableNow = (state: GameState, seat: Seat, bonus: number) => {
  const adj = connections(state, seat);
  let best = 0;
  for (const c of constellations(state, seat)) {
    if (c.spent) continue;
    const reach = reachOf(state.config, c.power, bonus);
    if (Math.min(reach, c.cards.length) <= best) continue;
    best = Math.max(best, longestPath(adj, c.cards, reach));
  }
  return best;
};

/**
 * Goal progress plus a little credit for half-built structure, so a one-step greedy
 * search still walks toward multi-step goals (e.g. the first card of a pair).
 */
const shapedProgress = (state: GameState, seat: Seat) => {
  const progress = goalProgress(state, seat);
  const { target } = progress;
  let current = progress.current;
  const goal = goalOf(state.players[seat].greatWork);
  // A path bonus waiting to be used is real progress for a long-path goal this turn.
  if (goal.type === "pathLength" && seat === state.active && state.players[seat].pathBonus > 0)
    current = Math.max(current, reachableNow(state, seat, state.players[seat].pathBonus));
  const groups = constellations(state, seat);
  const sizes = groups.map((c) => c.cards.length).sort((a, b) => b - a);
  const partial = (() => {
    switch (goal.type) {
      case "constellationCount":
        return 0.35 * sizes.filter((n) => n < goal.size).length;
      case "constellationSize":
        return 0.25 * (sizes[1] ?? 0);
      case "constellationTag": {
        const tagged = state.mats[seat].filter(
          (s) => s && getCard(s.def).tags.includes(goal.tag),
        ).length;
        return 0.3 * Math.max(0, tagged - current);
      }
      case "pathLength":
        // Cards in the biggest constellation beyond what its power reaches are a path in waiting.
        return 0.3 * Math.max(0, Math.min(sizes[0] ?? 0, target) - current);
      case "constellationColumns": {
        // Columns held outside the widest constellation are span in waiting.
        const held = new Set(
          state.mats[seat].flatMap((s, i) =>
            s?.face === "up" ? [indexCell(state.config, i).x] : [],
          ),
        ).size;
        return 0.45 * Math.max(0, held - current) + 0.15 * (sizes[1] ?? 0);
      }
      case "sigils": {
        // Face-up sigil makers are sigils to come.
        const makers = state.mats[seat].filter(
          (s) => s?.face === "up" && getCard(s.def).effects.some((e) => e.op === "mark"),
        ).length;
        return 0.3 * makers;
      }
      default:
        return 0;
    }
  })();
  return {
    ratio: Math.min(target, current + Math.min(partial, 0.9)) / Math.max(1, target),
    current,
    target,
  };
};

const progressValue = (state: GameState, seat: Seat) => {
  const { ratio, current, target } = shapedProgress(state, seat);
  const r = Math.min(1, ratio);
  // One step from winning is worth a lot more than the curve says: it is what rushes exploit.
  const brink = target > 1 && current >= target - 1 ? 120 : 0;
  return 300 * r + 300 * r ** 3 + brink;
};

const OP_VALUE: Record<EffectOp, number> = {
  draw: 1.5,
  search: 3,
  extraPlay: 5,
  extendPath: 2.5,
  move: 2,
  swap: 2,
  rotate: 2.5,
  flip: 4,
  destroy: 7,
  bounce: 4,
  ward: 1.5,
  mark: 2,
  discard: 3,
};

/** Effects that feed a Great Work directly are worth more to the player who holds it. */
const goalWeight = (state: GameState, seat: Seat, op: EffectOp) => {
  const goal = goalOf(state.players[seat].greatWork);
  if (goal.type === "sigils" && op === "mark") return 3;
  if (goal.type === "pathLength" && op === "extendPath") return 2;
  if (goal.type === "opponentVoid" && (op === "destroy" || op === "discard")) return 1.5;
  return 1;
};

/** Rough value of one card's effects if invoked within a constellation of this reach. */
const cardPotential = (
  state: GameState,
  seat: Seat,
  def: string,
  reversed: boolean,
  reach: number,
) => {
  const card = getCard(def);
  const effects = reversed && card.reversed ? card.reversed : card.effects;
  let v = 0;
  for (const e of effects) {
    if (e.when && reach < e.when.n) continue;
    const n = "n" in e && typeof e.n === "object" ? (e.n.per === "before" ? reach - 1 : 2) : 1;
    const wasted =
      (e.op === "flip" && e.to === "up" && !state.mats[seat].some((s) => s?.face === "down")) ||
      ("target" in e &&
        e.target.pick !== "self" &&
        e.target.side === "enemy" &&
        state.mats[other(seat)].every((s) => !s));
    if (!wasted) v += OP_VALUE[e.op] * goalWeight(state, seat, e.op) * n;
  }
  return v;
};

/** What a player's constellations could do on their next invokes, plus face-down reveals. */
const invokePotential = (state: GameState, seat: Seat) => {
  let total = 0;
  for (const slot of state.mats[seat])
    if (slot?.face === "down" && slot.owner === seat)
      for (const e of getCard(slot.def).reveal ?? []) total += 0.6 * OP_VALUE[e.op];
  for (const c of constellations(state, seat)) {
    const reach = reachOf(state.config, c.power);
    const values = c.cards
      .map((id) => {
        const slot = state.mats[seat].find((s) => s?.id === id)!;
        return cardPotential(state, seat, slot.def ?? "?", slot.reversed, reach);
      })
      .sort((a, b) => b - a)
      .slice(0, reach);
    total += (c.spent ? 0.4 : 0.6) * values.reduce((a, b) => a + b, 0);
  }
  return total;
};

/** What a pending path bonus is worth: only cards an unspent constellation could not reach yet. */
const bonusValue = (state: GameState, seat: Seat) => {
  const bonus = state.players[seat].pathBonus;
  if (bonus <= 0) return 0;
  let gain = 0;
  for (const c of constellations(state, seat)) {
    if (c.spent) continue;
    const short = c.cards.length - reachOf(state.config, c.power);
    gain = Math.max(gain, Math.min(bonus, short));
  }
  return 2.5 * gain;
};

/** Static desirability of a board for `me`. */
const evaluateWith = (threat: number) => (state: GameState, me: Seat) => {
  if (state.winner === me) return 1e6;
  if (state.winner === other(me)) return -1e6;
  if (state.winner === "draw") return 0;
  const foe = other(me);
  let score = progressValue(state, me) - threat * progressValue(state, foe);
  for (const seat of [me, foe] as const) {
    const sign = seat === me ? 1 : -0.7 * threat;
    for (const slot of state.mats[seat]) {
      if (!slot || slot.owner !== seat) continue;
      score += sign * (slot.face === "up" ? 4 : 2);
      if (slot.ward) score += sign * 1.5;
    }
    score += sign * invokePotential(state, seat);
    // Plays left this turn are worth a card each, if there is something to play.
    if (seat === state.active) {
      const p = state.players[seat];
      score += sign * (3.5 * Math.min(p.plays, p.hand.length) + bonusValue(state, seat));
    }
    score += sign * 1.2 * state.players[seat].hand.length;
  }
  return score;
};

/** Static desirability of a board for `me`, as the default practice bot sees it. */
export const evaluate = evaluateWith(1.3);

/** Cheap static score of an invoke path, used to prune before simulating. */
const pathScore = (state: GameState, seat: Seat, path: ReadonlyArray<string>) =>
  previewInvoke(state, seat, path).reduce(
    (sum, card) =>
      sum +
      card.effects.reduce(
        (s, e) => s + (e.active ? OP_VALUE[e.op] * goalWeight(state, seat, e.op) : 0),
        0,
      ),
    path.length * 0.01,
  );

const step = (state: GameState, seat: Seat, action: Action) => {
  const r = applyAction(state, seat, action);
  return Result.isSuccess(r) ? r.success.state : null;
};

const PATHS_PER_GROUP = 6;

/** Whether the opponent has a face-up card that flips cards face down. */
const canFlipDown = (state: GameState, seat: Seat) =>
  state.mats[seat].some(
    (slot) =>
      slot?.face === "up" &&
      (slot.reversed
        ? (getCard(slot.def).reversed ?? getCard(slot.def).effects)
        : getCard(slot.def).effects
      ).some((e) => e.op === "flip" && e.to === "down" && e.kind === "harm"),
  );

const faceUp = (state: GameState, seat: Seat) =>
  state.mats[seat].filter((s) => s?.face === "up" && s.owner === seat).length;

/**
 * Greedy heuristic bot: simulates each candidate on a state rebuilt from its view
 * (hidden cards are placeholders, so it never peeks), scores the result and takes the
 * best, ending the turn when nothing beats standing still (but never with a play left, a
 * card in hand and an empty cell: see `forcedPlay`). Every candidate spends a play, a flip
 * or a constellation, so a turn always ends.
 */
export const createHeuristicBot = (options: HeuristicOptions = {}): Bot => {
  const evalFor = evaluateWith(options.threat ?? 1.3);

  /** Resolve any prompts for `seat` greedily, one level at a time. */
  const settle = (state: GameState, seat: Seat, depth = 0): GameState => {
    const p = state.pending?.prompt;
    if (!p || p.seat !== seat || depth > 6) return state;
    let best = state;
    let bestScore = -Infinity;
    for (const a of legalActions(state, seat)) {
      const next = step(state, seat, a);
      if (!next) continue;
      const score = evalFor(next, seat);
      if (score > bestScore) {
        bestScore = score;
        best = next;
      }
    }
    return best === state ? state : settle(best, seat, depth + 1);
  };

  return (view, legal, seed) => {
    const me = view.seat;
    const state = stateFromView(view, seed);
    const endTurn = legal.find((a) => a.type === "endTurn");

    if (state.pending?.prompt) {
      let best = legal[legal.length - 1]!;
      let bestScore = -Infinity;
      for (const a of legal) {
        const next = step(state, me, a);
        if (!next) continue;
        const score = evalFor(settle(next, me), me);
        if (score > bestScore) {
          bestScore = score;
          best = a;
        }
      }
      return best;
    }

    // Prune invoke paths: the best few per constellation by a static score, plus its
    // longest path (path length is progress in itself for some goals).
    const groupOf = new Map<string, string>();
    for (const c of constellations(state, me))
      for (const id of c.cards) groupOf.set(id, c.cards.join());
    const byGroup = new Map<string, { action: Action; score: number; len: number }[]>();
    for (const a of legal) {
      if (a.type !== "invoke") continue;
      const key = groupOf.get(a.path[0]!) ?? "";
      const list = byGroup.get(key) ?? [];
      list.push({ action: a, score: pathScore(state, me, a.path), len: a.path.length });
      byGroup.set(key, list);
    }
    const keptInvokes = [...byGroup.values()].flatMap((list) => {
      const top = [...list].sort((x, y) => y.score - x.score).slice(0, PATHS_PER_GROUP);
      const longest = list.reduce((x, y) =>
        y.len > x.len || (y.len === x.len && y.score > x.score) ? y : x,
      );
      return [...new Set([...top, longest])].map((x) => x.action);
    });

    const candidates = [
      ...legal.filter((a) => a.type === "play" || a.type === "flip"),
      ...keptInvokes,
    ];
    const baseline = evalFor(state, me);
    const flipThreat = canFlipDown(state, other(me));
    const upBefore = faceUp(state, me);
    let best: Action | undefined;
    let bestScore = baseline + 0.5;
    for (const a of candidates) {
      const next = step(state, me, a);
      if (!next) continue;
      const settled = settle(next, me);
      let score = evalFor(settled, me);
      // Invoking is free value later in the turn too; slight nudge so it is not skipped.
      if (a.type === "invoke") score += 1;
      // Flipping your own cards back up into an opponent who can just flip them down again
      // is a loop that wastes both turns. Spending the play on it is worst: a new card stays.
      if (flipThreat && a.type !== "play" && faceUp(settled, me) > upBefore && score > baseline)
        score = baseline + (a.type === "flip" ? 0.3 : 0.5) * (score - baseline);
      if (score > bestScore) {
        bestScore = score;
        best = a;
      }
    }
    return best ?? forcedPlay(state, me, legal, evalFor) ?? endTurn ?? legal[0]!;
  };
};

/** How many connections `card` makes on `mat` (lines from it or into it). */
const linksOf = (state: GameState, mat: Seat, card: string) =>
  sightlines(state, mat).filter((l) => l.connected && (l.from === card || l.hit === card)).length;

/**
 * Never pass with a play left, a card in hand and an empty cell: a lone card can score
 * below standing still (it opens your mat to enemy effects, or its effects need targets
 * that are not there yet), but a player who never builds cannot win. Pick the best play
 * on your own mat, preferring cells where its ports meet your cards.
 */
const forcedPlay = (
  state: GameState,
  me: Seat,
  legal: ReadonlyArray<Action>,
  evalFor: (state: GameState, me: Seat) => number,
) => {
  let best: Action | undefined;
  let bestScore = -Infinity;
  for (const a of legal) {
    if (a.type !== "play" || (a.mat ?? me) !== me) continue;
    const next = step(state, me, a);
    if (!next) continue;
    const score = evalFor(next, me) + 6 * linksOf(next, me, a.card);
    if (score > bestScore) {
      bestScore = score;
      best = a;
    }
  }
  return best;
};

/** The practice opponent: a competent beginner. */
export const heuristicBot: Bot = createHeuristicBot();
