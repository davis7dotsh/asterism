// The table shows a batch of events one by one and then commits the engine's own view. If the two
// ever differ, cards jump at the end of an animation and nothing else reports it.
import { expect, test } from "vite-plus/test";
import { Result } from "effect";
import {
  type Bot,
  type GameEvent,
  type PlayerView,
  type RulesConfig,
  CARD_LIST,
  DECK_SIZE,
  actingSeat,
  applyAction,
  createGame,
  eventsFor,
  heuristicBot,
  legalActions,
  makeRules,
  randomBot,
  viewFor,
} from "@asterism/game";
import { beatsOf, groupsOf, showMoment } from "./beats.ts";
import { openStage, stage } from "./stage.ts";

const VARIANTS: ReadonlyArray<Partial<RulesConfig>> = [
  {},
  { cols: 6, rows: 4, flipCost: "free", hexPlay: true },
  { cols: 5, rows: 3, fullMat: "replace", hexPlay: true },
  { cols: 8, rows: 5, resolution: "end" },
];

/** What a viewer sees, without the open choice, which only the final view knows. */
const seen = (v: PlayerView, events: ReadonlyArray<GameEvent>) => {
  // A flip you pay for and a flip an effect makes are the same event: its cost comes with the commit.
  const paid = events[0]?.type === "flipped";
  return {
    turn: v.turn,
    active: v.active,
    winner: v.winner,
    mats: v.mats,
    hand: v.hand,
    players: v.players.map((p) => (paid ? { ...p, plays: 0, flips: 0 } : p)),
  };
};

/** The board after the whole timeline, each moment in the order it comes up. */
const playedOut = (before: PlayerView, after: PlayerView, events: ReadonlyArray<GameEvent>) =>
  beatsOf(events, { before, after, path: null, focus: null, drop: null })
    .flatMap((b) => b.moments.toSorted((x, y) => x.at - y.at))
    .reduce(showMoment, openStage(before));

const POOL = CARD_LIST.filter((c) => c.type !== "greatWork").map((c) => c.id);
/** Only these return cards to a hand: too few to meet by chance, so every deck has them. */
const RETURNS = CARD_LIST.filter((c) => JSON.stringify(c).includes('"bounce"')).map((c) => c.id);
const WORKS = CARD_LIST.filter((c) => c.type === "greatWork").map((c) => c.id);
/** Decks from the whole pool, not the presets: every card keeps being met however those are tuned. */
const deckOf = (n: number) => {
  const rank = (id: string) =>
    id.split("").reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), n);
  return {
    greatWork: WORKS[n % WORKS.length]!,
    cards: [...new Set([...RETURNS, ...POOL.toSorted((a, b) => rank(a) - rank(b))])].slice(
      0,
      DECK_SIZE,
    ),
  };
};

const play = (name: string, games: number, bot: Bot, met: ReadonlyArray<string>) =>
  test(`staged events end on the engine's view: ${name}`, () => {
    const kinds = new Set<string>();
    for (let g = 0; g < games; g++) {
      const decks = [deckOf(g * 2 + 1), deckOf(g * 2 + 2)] as const;
      const rules = makeRules({ ...VARIANTS[g % VARIANTS.length], turnLimit: 14 });
      let s = Result.getOrThrow(createGame(rules, decks, `stage-${name}-${g}`));
      for (let i = 0; i < 1500 && s.winner === null; i++) {
        const seat = actingSeat(s)!;
        const action = bot(viewFor(s, seat), legalActions(s, seat), g * 7919 + i);
        const r = Result.getOrThrow(applyAction(s, seat, action));
        for (const viewer of [0, 1] as const) {
          const events = eventsFor(r.events, viewer);
          for (const e of events) kinds.add(e.type);
          const before = viewFor(s, viewer);
          const after = viewFor(r.state, viewer);
          const what = `${name} game ${g} step ${i}: ${JSON.stringify(action)}`;
          const truth = seen(after, events);
          expect(seen(events.reduce(stage, openStage(before)), events), what).toEqual(truth);
          // The timeline tells every event once, and shows every one of them on the board.
          const told = groupsOf(events).flatMap((x) => [x.head, ...x.details]);
          expect(told, what).toHaveLength(events.length);
          if (after.winner === null)
            expect(seen(playedOut(before, after, events), events), what).toEqual(truth);
        }
        s = r.state;
      }
    }
    // The run is only worth something if it met the events that move cards.
    for (const k of met) expect(kinds, k).toContain(k);
  }, 60_000);

play("random", 60, randomBot, [
  "played",
  "flipped",
  "invoked",
  "moved",
  "swapped",
  "rotated",
  "destroyed",
  "returned",
  "discarded",
  "searched",
  "recovered",
  "marked",
  "warded",
  "wardBroken",
  "offered",
  "mulliganed",
  "resonated",
  "echoed",
]);
play("heuristic", 6, heuristicBot, ["invoked", "resonated"]);
