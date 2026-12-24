import { Result } from "effect";
import { applyAction, isBehind, legalActions, onLine } from "./engine.ts";
import {
  cellIndex,
  connections,
  constellations,
  cornerCells,
  gapBetween,
  inZone,
  indexCell,
  locate,
  longestPath,
  other,
  pathsFrom,
  reachOf,
  resonates,
  soloAllowed,
  sightlines,
} from "./geometry.ts";
import { goalOf, goalProgress } from "./goals.ts";
import { getCard } from "./cards.ts";
import { type EffectPreview, previewInvoke } from "./preview.ts";
import { randomInt, seedFrom, shuffle } from "./rng.ts";
import type {
  Action,
  CardEffect,
  EffectOp,
  GameState,
  PlayerView,
  Seat,
  Target,
} from "./schema.ts";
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
  /** Judge a card by the path it can really be on, not by its constellation's power alone. */
  readonly walks?: boolean;
  /** Look at a play and an invoke together, in both orders. */
  readonly plans?: boolean;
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
  if (goal.type === "corners") {
    // Corners and size together: the best constellation's corners plus its cards toward `size`,
    // so one step from winning is one corner or one card short.
    const corners = cornerCells(state.config).map(
      (c) => state.mats[seat][cellIndex(state.config, c)],
    );
    const held = (cards: ReadonlyArray<string>) =>
      corners.filter((s) => s?.face === "up" && cards.includes(s.id)).length;
    const total = goal.n + goal.size;
    const best = Math.max(
      0,
      ...groups.map((c) => Math.min(goal.n, held(c.cards)) + Math.min(goal.size, c.cards.length)),
    );
    // Corners already held by separate constellations are corners in waiting.
    const loose = corners.filter((s) => s?.face === "up" && s.owner === seat).length;
    return {
      ratio: Math.min(total, best + Math.min(0.9, 0.4 * loose)) / total,
      current: best,
      target: total,
    };
  }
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
  hexPlay: 3,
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
  recover: 2.5,
  echo: 3,
};

/** Effects that feed a Great Work directly are worth more to the player who holds it. */
const goalWeight = (state: GameState, seat: Seat, op: EffectOp) => {
  const goal = goalOf(state.players[seat].greatWork);
  if (goal.type === "sigils" && op === "mark") return 3;
  if (goal.type === "pathLength" && op === "extendPath") return 2;
  if (goal.type === "opponentVoid" && (op === "destroy" || op === "discard")) return 1.5;
  return 1;
};

/** Widest gap of empty cells any link into `card` crosses (what a leap onto it would be). */
const widestLink = (state: GameState, seat: Seat, card: string) => {
  const at = locate(state, card);
  if (!at) return 0;
  let best = 0;
  for (const l of sightlines(state, seat)) {
    if (!l.connected || l.from !== card || !l.hit) continue;
    const to = locate(state, l.hit);
    if (to) best = Math.max(best, gapBetween(state, seat, at.cell, to.cell));
  }
  return best;
};

/** How many cards a target could touch from `card`, for row, column and zone filters. */
const lineCount = (state: GameState, seat: Seat, card: string, t: Target) => {
  if (t.pick === "self") return 1;
  const at = locate(state, card);
  const mats = t.side === "own" ? [seat] : t.side === "enemy" ? [other(seat)] : [seat, other(seat)];
  let n = 0;
  for (const m of mats)
    state.mats[m].forEach((s, i) => {
      if (!s || (m !== seat && s.owner === seat)) return;
      if (t.face && s.face !== t.face) return;
      const cell = indexCell(state.config, i);
      if (t.zone && !inZone(state.config, cell, t.zone)) return;
      if (t.pick === "all" && !onLine(t.scope, at?.cell ?? null, cell)) return;
      n++;
    });
  return n;
};

/** Rough value of one card's effects if invoked within a constellation of this reach. */
const cardPotential = (
  state: GameState,
  seat: Seat,
  def: string,
  reversed: boolean,
  reach: number,
  card?: string,
) => {
  const c = getCard(def);
  const effects: ReadonlyArray<CardEffect> = reversed && c.reversed ? c.reversed : c.effects;
  let v = 0;
  for (const e of effects) {
    if (e.when?.if === "behind") {
      if (!isBehind(state, seat)) continue;
    } else if (e.when?.if === "leap") {
      if (!card || reach < 2 || widestLink(state, seat, card) < e.when.n) continue;
    } else if (e.when && reach < e.when.n) continue;
    let n = "n" in e && typeof e.n === "object" ? (e.n.per === "before" ? reach - 1 : 2) : 1;
    const t = "target" in e ? e.target : null;
    // Row, column and zone effects are worth what they can reach from where the card sits.
    const lined =
      t?.pick === "all" && (t.scope === "row" || t.scope === "column" || t.scope === "cross");
    if (card && t && t.pick !== "self" && (t.zone || lined)) {
      const hits = lineCount(state, seat, card, t);
      n *= t.pick === "one" ? Math.min(1, hits) : Math.min(3, hits);
    }
    const wasted =
      n === 0 ||
      (e.op === "flip" && e.to === "up" && !state.mats[seat].some((s) => s?.face === "down")) ||
      (t !== null &&
        t.pick !== "self" &&
        t.side === "enemy" &&
        state.mats[other(seat)].every((s) => !s));
    if (!wasted) v += OP_VALUE[e.op] * goalWeight(state, seat, e.op) * n;
  }
  return v;
};

/** What `card` would add by resolving a second time at the end of a path of `reach`. */
const echoValue = (state: GameState, seat: Seat, card: string, reach: number) => {
  const slot = locate(state, card)?.slot;
  if (!slot) return 0;
  const def = getCard(slot.def);
  const effects = slot.reversed && def.reversed ? def.reversed : def.effects;
  if (effects.some((e) => e.op === "flip" && e.target.pick === "self")) return 0;
  const harm = effects.some((e) => e.kind === "harm");
  if (harm) return 0;
  return cardPotential(state, seat, slot.def ?? "?", slot.reversed, reach, card);
};

/** Longest path worth measuring: no card or rule asks for more, and it keeps big webs cheap. */
const WALK = 8;

/** What a player's constellations could do on their next invokes, plus face-down reveals. */
const invokePotential = (state: GameState, seat: Seat, walks: boolean) => {
  const { config } = state;
  const adj = connections(state, seat);
  let total = 0;
  const solos: number[] = [];
  for (const slot of state.mats[seat])
    if (slot?.face === "down" && slot.owner === seat)
      for (const e of getCard(slot.def).reveal ?? []) total += 0.6 * OP_VALUE[e.op];
  for (const c of constellations(state, seat)) {
    const power = reachOf(config, c.power);
    const reach = walks
      ? c.cards.length === 1
        ? Math.min(1, power)
        : longestPath(adj, c.cards, Math.min(power, WALK, c.cards.length))
      : power;
    if (reach === 0) continue;
    const values = c.cards
      .map((id) => {
        const slot = state.mats[seat].find((s) => s?.id === id)!;
        return cardPotential(state, seat, slot.def ?? "?", slot.reversed, reach, id);
      })
      .sort((a, b) => b - a)
      .slice(0, reach);
    let value = values.reduce((a, b) => a + b, 0);
    const walked = Math.min(reach, c.cards.length);
    if (resonates(config, walked))
      value += Math.max(0, ...c.cards.map((id) => echoValue(state, seat, id, reach)));
    const worth = (c.spent ? 0.4 : 0.6) * value;
    if (walked === 1) solos.push(worth);
    else total += worth;
  }
  // Only so many single cards can be invoked a turn: the best ones count.
  const cap = config.soloInvokes || solos.length;
  for (const v of solos.sort((a, b) => b - a).slice(0, cap)) total += v;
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

/**
 * What a face-down play onto the enemy mat (Cairn) is worth while unused: a wedge is worth most
 * when one of their links crosses an empty cell it could be dropped into.
 */
const wedgeValue = (state: GameState, seat: Seat) => {
  const foe = other(seat);
  const cuttable = sightlines(state, foe).some((l) => {
    if (!l.connected || !l.hit) return false;
    const a = locate(state, l.from);
    const b = locate(state, l.hit);
    return !!a && !!b && gapBetween(state, foe, a.cell, b.cell) > 0;
  });
  return cuttable ? 2.5 : 0.5;
};

/** Static desirability of a board for `me`. */
const evaluateWith = (threat: number, walks: boolean) => (state: GameState, me: Seat) => {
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
    score += sign * invokePotential(state, seat, walks);
    // Plays left this turn are worth a card each, if there is something to play.
    if (seat === state.active) {
      const p = state.players[seat];
      score += sign * (3.5 * Math.min(p.plays, p.hand.length) + bonusValue(state, seat));
      if (p.hexPlays > 0 && p.hand.length > 0) score += sign * wedgeValue(state, seat);
    }
    score += sign * 1.2 * state.players[seat].hand.length;
  }
  return score;
};

/** Static desirability of a board for `me`, as the default practice bot sees it. */
export const evaluate = evaluateWith(1.3, true);

/** A card that turns itself face down has nothing left to resolve twice. */
const hidesSelf = (e: EffectPreview) => e.op === "flip" && e.text === "Flip this card face down";

/** Cheap static score of an invoke path, used to prune before simulating. */
const pathScore = (state: GameState, seat: Seat, path: ReadonlyArray<string>) =>
  previewInvoke(state, seat, path).reduce(
    (sum, card) =>
      sum +
      card.effects.reduce(
        // A card flipping itself face down is a cost, not a gain.
        (s, e) =>
          s +
          (!e.active
            ? 0
            : hidesSelf(e)
              ? -OP_VALUE.flip
              : OP_VALUE[e.op] *
                goalWeight(state, seat, e.op) *
                (card.twice && e.kind !== "harm" ? 2 : 1)),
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
  const evalFor = evaluateWith(options.threat ?? 1.3, options.walks ?? true);
  const plans = options.plans ?? true;

  /** Resolve any prompts for `seat` greedily, one level at a time. */
  const settle = (state: GameState, seat: Seat, depth = 0): GameState => {
    const p = state.pending?.prompt;
    if (!p || depth > 6) return state;
    if (p.seat !== seat) {
      // Their forced discard: assume any card goes.
      const next = p.type === "chooseHandCard" ? step(state, p.seat, { type: "skip" }) : null;
      return next ? settle(next, seat, depth + 1) : state;
    }
    let best = state;
    let bestScore = -Infinity;
    for (const a of legalActions(state, seat)) {
      if (a.type === "skipRest") continue;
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

    if (state.pending?.prompt?.type === "chooseHandCard") {
      const worst = [...view.hand].sort(
        (a, b) => keepValue(state, me, a.id) - keepValue(state, me, b.id),
      )[0];
      return legal.find((a) => a.type === "pickCard" && a.card === worst?.id) ?? legal[0]!;
    }
    if (state.pending?.prompt) {
      let best = legal[legal.length - 1]!;
      let bestScore = -Infinity;
      for (const a of legal) {
        if (a.type === "skipRest") continue;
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

    const redraw = legal.find((a) => a.type === "mulligan");
    if (redraw && weakHand(view)) return redraw;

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

    // Shuffled with the seed, so equal scores do not always fall to the first cell (a1).
    const [candidates] = shuffle(
      [...legal.filter((a) => a.type === "play" || a.type === "flip"), ...keptInvokes],
      seedFrom(seed),
    );
    const baseline = evalFor(state, me);
    const flipThreat = canFlipDown(state, other(me));
    const upBefore = faceUp(state, me);
    const scored = candidates.flatMap((action): Option[] => {
      const next = step(state, me, action);
      if (!next) return [];
      const settled = settle(next, me);
      let score = evalFor(settled, me);
      // Invoking is free value later in the turn too; slight nudge so it is not skipped.
      if (action.type === "invoke") score += 1;
      // Flipping your own cards back up into an opponent who can just flip them down again
      // is a loop that wastes both turns. Spending the play on it is worst: a new card stays.
      if (
        flipThreat &&
        action.type !== "play" &&
        faceUp(settled, me) > upBefore &&
        score > baseline
      )
        score = baseline + (action.type === "flip" ? 0.3 : 0.5) * (score - baseline);
      return [{ action, score, after: settled }];
    });
    const top = (list: ReadonlyArray<Option>) =>
      list.reduce<Option | undefined>((x, y) => (x && x.score >= y.score ? x : y), undefined);
    let choice = top(scored);
    if (plans && choice && state.winner === null && choice.score < 1e5) {
      const plan = bestPlan(me, scored, evalFor, settle);
      if (plan && plan.score > choice.score) choice = plan;
    }
    const best = choice && choice.score > baseline + 0.5 ? choice.action : undefined;
    // Nothing left worth doing: spare cards in hand buy one more play.
    if (!best) {
      const spare = offering(state, me, legal);
      if (spare) return spare;
    }
    return best ?? forcedPlay(state, me, candidates, evalFor) ?? endTurn ?? legal[0]!;
  };
};

/** The two cards of least use, once a hand holds more than the next turns can play. */
const offering = (state: GameState, me: Seat, legal: ReadonlyArray<Action>): Action | undefined => {
  const p = state.players[me];
  if (p.plays > 0 || p.hand.length < 5 || state.mats[me].every((s) => s !== null)) return;
  const [a, b] = [...p.hand].sort((x, y) => keepValue(state, me, x) - keepValue(state, me, y));
  return legal.find(
    (x) => x.type === "offer" && x.cards.includes(a ?? "") && x.cards.includes(b ?? ""),
  );
};

/** How much a hand card is worth holding: its effects in a short path, its ports and its power. */
const keepValue = (state: GameState, me: Seat, id: string) => {
  const def = state.cards[id]?.def ?? "?";
  const c = getCard(def);
  return cardPotential(state, me, def, false, 3) + 0.8 * c.ports.length + 1.5 * c.power;
};

/** An opening hand of dead ends: too few ports between its cards to link them up. */
const weakHand = (view: PlayerView) =>
  view.hand.reduce((n, c) => n + getCard(c.def).ports.length, 0) < 1.75 * view.hand.length;

/** One candidate action, where it leads and how good that looks. */
type Option = { readonly action: Action; readonly score: number; readonly after: GameState };

const byScore = (x: { readonly score: number }, y: { readonly score: number }) => y.score - x.score;

/**
 * Two steps instead of one: the best few plays each followed by an invoke of the constellation
 * they made, against the best few invokes each followed by a play. An invoke spends its whole
 * constellation, so a card that would have made the path longer should often come first; a path
 * that draws or gives plays should come before the play. Returns the first step of the best pair.
 */
const bestPlan = (
  me: Seat,
  scored: ReadonlyArray<Option>,
  evalFor: (state: GameState, me: Seat) => number,
  settle: (state: GameState, seat: Seat) => GameState,
): Option | undefined => {
  const ranked = [...scored].sort(byScore);
  const builds = ranked
    .filter((o) => o.action.type !== "invoke" && !o.after.pending && o.after.winner === null)
    .slice(0, 4);
  const invokes = ranked
    .filter((o) => o.action.type === "invoke" && !o.after.pending && o.after.winner === null)
    .slice(0, 3);
  let best: Option | undefined;
  const consider = (first: Option, second: Action, nudge: number) => {
    const next = step(first.after, me, second);
    if (!next) return;
    const after = settle(next, me);
    const score = evalFor(after, me) + nudge;
    if (!best || score > best.score) best = { action: first.action, score, after };
  };
  for (const build of builds) {
    const card = "card" in build.action ? build.action.card : "";
    for (const path of pathsThrough(build.after, me, card))
      consider(build, { type: "invoke", path }, 1);
  }
  for (const invoke of invokes) for (const build of builds) consider(invoke, build.action, 1);
  return best;
};

/** A few paths worth trying through the unspent constellation holding `card`: best effects, longest. */
const pathsThrough = (state: GameState, seat: Seat, card: string) => {
  const group = constellations(state, seat).find((c) => c.cards.includes(card));
  if (!group || group.spent) return [];
  const adj = connections(state, seat);
  const reach = reachOf(state.config, group.power, state.players[seat].pathBonus);
  const paths = group.cards
    .flatMap((start) => pathsFrom(adj, start, reach))
    .filter((path) => path.length > 1 || soloAllowed(state.config, state.players[seat].solos))
    .map((path) => ({ path, score: pathScore(state, seat, path) }))
    .sort(byScore);
  if (paths.length === 0) return [];
  const longest = paths.reduce((x, y) => (y.path.length > x.path.length ? y : x));
  return [...new Set([...paths.slice(0, 2), longest])].map((x) => x.path);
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
