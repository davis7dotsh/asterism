import { getCard, goalText } from "./cards.ts";
import {
  type BoardWithBonus,
  cellIndex,
  connections,
  constellations,
  cornerCells,
  longestPath,
  other,
  reachOf,
  spanOf,
} from "./geometry.ts";
import type { CardId, Goal, Progress, RulesConfig, Seat } from "./schema.ts";

/** What goal progress needs to know. Satisfied by both `GameState` and `PlayerView`-derived data. */
export type GoalBoard = BoardWithBonus & {
  readonly players: readonly [GoalPlayer, GoalPlayer];
};
type GoalPlayer = {
  readonly pathBonus: number;
  readonly solos: number;
  readonly greatWork: string;
  readonly longestPath: number;
  readonly void: ReadonlyArray<unknown>;
};

/** The goal printed on a Great Work definition. */
export const goalOf = (greatWork: string): Goal =>
  getCard(greatWork).goal ?? { type: "constellationSize", n: Number.POSITIVE_INFINITY };

/** Longest path any of `seat`'s constellations could be invoked along, ignoring spent. */
export const potentialPath = (board: GoalBoard, seat: Seat) => {
  const adj = connections(board, seat);
  let best: ReadonlyArray<CardId> = [];
  for (const c of constellations(board, seat)) {
    const reach = reachOf(board.config, c.power);
    if (Math.min(reach, c.cards.length) <= best.length) continue;
    const path = longestPath(adj, c.cards, reach);
    if (path.length > best.length) best = path;
  }
  return best;
};

/**
 * Corners of `seat`'s mat held by one constellation: the most corners any one holds, and the most
 * held by one of at least `size` cards.
 */
export const cornersHeld = (board: GoalBoard, seat: Seat, size: number) => {
  const ids = cornerCells(board.config).flatMap((c) => {
    const s = board.mats[seat][cellIndex(board.config, c)];
    return s?.face === "up" ? [s.id] : [];
  });
  let any = 0;
  let big = 0;
  let best = 0;
  for (const c of constellations(board, seat)) {
    const n = c.cards.filter((id) => ids.includes(id)).length;
    any = Math.max(any, n);
    if (c.cards.length >= size) big = Math.max(big, n);
    best = Math.max(best, n + Math.min(c.cards.length, size));
  }
  return { any, big, best };
};

/** Columns The Unbroken Horizon asks for on this mat: a narrower mat asks for every column it has. */
const columnsNeeded = (config: RulesConfig, n: number) => Math.min(n, config.cols);

/** A Great Work's text on this mat. Only a narrow mat changes one, The Unbroken Horizon's. */
export const goalTextOn = (config: RulesConfig, greatWork: string) => {
  const goal = goalOf(greatWork);
  return goal.type === "constellationColumns"
    ? goalText({ ...goal, n: columnsNeeded(config, goal.n) })
    : getCard(greatWork).text;
};

/** Current measure toward `seat`'s Great Work. */
export const goalProgress = (board: GoalBoard, seat: Seat): Progress => {
  const goal = goalOf(board.players[seat].greatWork);
  const mat = board.mats[seat];
  const current = (() => {
    switch (goal.type) {
      case "constellationSize":
        return Math.max(0, ...constellations(board, seat).map((c) => c.cards.length));
      case "constellationCount":
        // In cards, so a constellation on its way shows: the biggest `n`, each up to `size`.
        return constellations(board, seat)
          .map((c) => Math.min(c.cards.length, goal.size))
          .sort((a, b) => b - a)
          .slice(0, goal.n)
          .reduce((sum, held) => sum + held, 0);
      case "constellationTag": {
        const tagged = new Set(
          mat.flatMap((s) => (s && getCard(s.def).tags.includes(goal.tag) ? [s.id] : [])),
        );
        return Math.max(
          0,
          ...constellations(board, seat).map((c) => c.cards.filter((id) => tagged.has(id)).length),
        );
      }
      case "opponentVoid":
        return board.players[other(seat)].void.length;
      case "pathLength": {
        // The potential path shows the threat, but only an invoked path wins: progress
        // reads full only when the goal is met.
        const invoked = board.players[seat].longestPath;
        return invoked >= goal.n
          ? invoked
          : Math.max(invoked, Math.min(potentialPath(board, seat).length, goal.n - 1));
      }
      case "sigils":
        return mat.reduce((n, s) => n + (s?.face === "up" ? s.sigils : 0), 0);
      case "constellationColumns": {
        // Two things to gather, counted together as for the corners: columns, and cards.
        return Math.max(
          0,
          ...constellations(board, seat).map(
            (c) => spanOf(board, seat, c.cards).columns + Math.min(c.cards.length, goal.size),
          ),
        );
      }
      case "corners": {
        // Two things to gather, counted together: corners held, and cards in the constellation
        // that holds them (up to the size asked for).
        return cornersHeld(board, seat, goal.size).best;
      }
    }
  })();
  const target =
    goal.type === "corners"
      ? goal.n + goal.size
      : goal.type === "constellationColumns"
        ? columnsNeeded(board.config, goal.n) + goal.size
        : goal.type === "constellationCount"
          ? goal.n * goal.size
          : goal.n;
  return { current, target };
};

/**
 * The cards on `seat`'s mat that count toward their Great Work now, left to right, so they can be
 * lit one by one. Pilgrim's Road gives the longest path they could walk, in order. The Unmaking
 * gives none: what counts there lies in a void.
 */
export const goalCards = (board: GoalBoard, seat: Seat): ReadonlyArray<CardId> => {
  const goal = goalOf(board.players[seat].greatWork);
  const { cols, rows } = board.config;
  const spots = board.mats[seat].flatMap((slot, i) =>
    slot ? [{ slot, x: i % cols, y: Math.floor(i / cols) }] : [],
  );
  const groups = constellations(board, seat).map((c) => new Set(c.cards));
  type Spot = (typeof spots)[number];
  const across = (keep: (s: Spot) => boolean) =>
    spots
      .filter(keep)
      .toSorted((a, b) => a.x - b.x || a.y - b.y)
      .map((s) => s.slot.id);
  /** The constellation that scores highest, or no cards. */
  const best = (score: (cards: ReadonlySet<CardId>) => number) => {
    const none: ReadonlySet<CardId> = new Set();
    return groups.reduce((a, b) => (score(b) > (a.size > 0 ? score(a) : 0) ? b : a), none);
  };
  const count = (cards: ReadonlySet<CardId>, keep: (s: Spot) => boolean) =>
    spots.filter((s) => cards.has(s.slot.id) && keep(s)).length;
  switch (goal.type) {
    case "constellationSize": {
      const cards = best((g) => g.size);
      return across((s) => cards.has(s.slot.id));
    }
    case "constellationCount": {
      const nearest = groups.toSorted((a, b) => b.size - a.size).slice(0, goal.n);
      const cards = new Set(nearest.flatMap((g) => [...g]));
      return across((s) => cards.has(s.slot.id));
    }
    case "constellationTag": {
      const tagged = (s: Spot) => getCard(s.slot.def).tags.includes(goal.tag);
      const cards = best((g) => count(g, tagged));
      return across((s) => cards.has(s.slot.id) && tagged(s));
    }
    case "opponentVoid":
      return [];
    case "pathLength":
      return potentialPath(board, seat);
    case "sigils":
      return across((s) => s.slot.face === "up" && s.slot.sigils > 0);
    case "constellationColumns": {
      const cards = best(
        (g) => new Set(spots.filter((s) => g.has(s.slot.id)).map((s) => s.x)).size + g.size / 100,
      );
      return across((s) => cards.has(s.slot.id));
    }
    case "corners": {
      const corner = (s: Spot) =>
        (s.x === 0 || s.x === cols - 1) && (s.y === 0 || s.y === rows - 1);
      const cards = best((g) => count(g, corner) + Math.min(g.size, goal.size));
      return across((s) => cards.has(s.slot.id));
    }
  }
};

/** Whether `seat` has achieved their Great Work. */
export const goalMet = (board: GoalBoard, seat: Seat) => {
  const goal = goalOf(board.players[seat].greatWork);
  if (goal.type === "pathLength") return board.players[seat].longestPath >= goal.n;
  const progress = goalProgress(board, seat);
  return progress.current >= progress.target;
};
