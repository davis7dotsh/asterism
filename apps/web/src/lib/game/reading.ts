import {
  type CardId,
  type PlayerView,
  type Seat,
  getCard,
  goalOf,
  indexCell,
} from "@asterism/game";

/** How near a player is to winning. */
export type Danger = {
  readonly current: number;
  readonly target: number;
  /** Steps still to go. */
  readonly left: number;
  /** One good turn could finish it. */
  readonly close: boolean;
};

/**
 * Steps a single turn often covers. Measured over bot games: most winners start their last turn
 * one or two steps away, but sigils and a fuller void come several at a time.
 */
const REACH = { sigils: 4, opponentVoid: 3 } as const;

export const dangerOf = (view: PlayerView, seat: Seat): Danger => {
  const { greatWork, progress } = view.players[seat];
  const goal = goalOf(greatWork).type;
  const left = Math.max(0, progress.target - progress.current);
  const near = goal === "sigils" || goal === "opponentVoid" ? REACH[goal] : 2;
  return { ...progress, left, close: progress.current > 0 && left <= near };
};

/** The cards that make `seat`'s Great Work, in the order to light them: along a path, or across the mat. */
export const goalCards = (
  view: PlayerView,
  seat: Seat,
  lastPath: ReadonlyArray<CardId> | null,
): ReadonlyArray<CardId> => {
  const goal = goalOf(view.players[seat].greatWork);
  const mat = view.mats[seat];
  const groups = view.players[seat].constellations.map((c) => c.cards);
  const at = new Map(
    mat.flatMap((s, i) => (s ? [[s.id, indexCell(view.config, i)] as const] : [])),
  );
  const across = (ids: ReadonlyArray<CardId>) =>
    ids.toSorted((a, b) => {
      const [p, q] = [at.get(a), at.get(b)];
      return p && q ? p.x - q.x || p.y - q.y : 0;
    });
  const best = (score: (cards: ReadonlyArray<CardId>) => number) =>
    groups.reduce<ReadonlyArray<CardId>>((a, b) => (score(b) > score(a) ? b : a), []);
  const columns = (cards: ReadonlyArray<CardId>) => new Set(cards.map((c) => at.get(c)?.x)).size;
  const isCorner = (card: CardId) => {
    const c = at.get(card);
    return (
      !!c &&
      (c.x === 0 || c.x === view.config.cols - 1) &&
      (c.y === 0 || c.y === view.config.rows - 1)
    );
  };
  switch (goal.type) {
    case "pathLength":
      return lastPath ?? [];
    case "constellationSize":
      return across(best((g) => g.length));
    case "constellationCount":
      return groups.filter((g) => g.length >= goal.size).flatMap(across);
    case "constellationTag": {
      const tagged = new Set(
        mat.flatMap((s) => (s && getCard(s.def).tags.includes(goal.tag) ? [s.id] : [])),
      );
      const has = (g: ReadonlyArray<CardId>) => g.filter((c) => tagged.has(c));
      return across(has(best((g) => has(g).length)));
    }
    case "constellationColumns":
      return across(best((g) => (g.length >= goal.size ? columns(g) : 0)));
    case "corners":
      return across(best((g) => (g.length >= goal.size ? g.filter(isCorner).length : 0)));
    case "sigils":
      return across(mat.flatMap((s) => (s?.face === "up" && s.sigils > 0 ? [s.id] : [])));
    // Won by what the other mat has lost: no card of either mat did it.
    case "opponentVoid":
      return [];
  }
};
