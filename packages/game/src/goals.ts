import { getCard } from "./cards.ts";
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
import type { Goal, Progress, Seat } from "./schema.ts";

/** What goal progress needs to know. Satisfied by both `GameState` and `PlayerView`-derived data. */
export type GoalBoard = BoardWithBonus & {
  readonly players: readonly [GoalPlayer, GoalPlayer];
};
type GoalPlayer = {
  readonly pathBonus: number;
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
  let best = 0;
  for (const c of constellations(board, seat)) {
    const reach = reachOf(board.config, c.power);
    if (Math.min(reach, c.cards.length) <= best) continue;
    best = Math.max(best, longestPath(adj, c.cards, reach));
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

/** Current measure toward `seat`'s Great Work. */
export const goalProgress = (board: GoalBoard, seat: Seat): Progress => {
  const goal = goalOf(board.players[seat].greatWork);
  const mat = board.mats[seat];
  const current = (() => {
    switch (goal.type) {
      case "constellationSize":
        return Math.max(0, ...constellations(board, seat).map((c) => c.cards.length));
      case "constellationCount":
        return constellations(board, seat).filter((c) => c.cards.length >= goal.size).length;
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
          : Math.max(invoked, Math.min(potentialPath(board, seat), goal.n - 1));
      }
      case "sigils":
        return mat.reduce((n, s) => n + (s?.face === "up" ? s.sigils : 0), 0);
      case "constellationColumns":
        return Math.max(
          0,
          ...constellations(board, seat).map((c) => spanOf(board, seat, c.cards).columns),
        );
      case "corners": {
        // Two things to gather, counted together: corners held, and cards in the constellation
        // that holds them (up to the size asked for).
        return cornersHeld(board, seat, goal.size).best;
      }
    }
  })();
  return { current, target: goal.type === "corners" ? goal.n + goal.size : goal.n };
};

/** Whether `seat` has achieved their Great Work. */
export const goalMet = (board: GoalBoard, seat: Seat) => {
  const goal = goalOf(board.players[seat].greatWork);
  if (goal.type === "pathLength") return board.players[seat].longestPath >= goal.n;
  const progress = goalProgress(board, seat);
  return progress.current >= progress.target;
};
