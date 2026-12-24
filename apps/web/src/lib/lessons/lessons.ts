import { Result } from "effect";
import {
  type Action,
  type CardId,
  DEFAULT_RULES,
  type GameEvent,
  type GameState,
  OFFERING_GAP,
  type Placement,
  type PlayerState,
  type Seat,
  type Slot,
  applyAction,
  canOffer,
  constellations,
} from "@asterism/game";

/** What has happened in a lesson so far: the board now, and every event since it was set. */
export type Play = {
  readonly state: GameState;
  readonly events: ReadonlyArray<GameEvent>;
};

/** A move by the names of its cards. Null once those are not where it needs them. */
export type Move = (play: Play) => Action | null;

/** A card on a mat: definition, column, row. */
type Placed = readonly [def: string, x: number, y: number];

export type Lesson = {
  readonly id: string;
  /** What to do, as the headline. The lines under it stay below 39 characters, to fit a phone. */
  readonly goal: string;
  readonly line: string;
  /** The way to do it, shown after a miss. */
  readonly hint: string;
  /** What it was about, shown once it is done. */
  readonly learned: string;
  readonly mine: ReadonlyArray<Placed>;
  readonly theirs?: ReadonlyArray<Placed>;
  readonly hand: ReadonlyArray<string>;
  readonly plays: number;
  /** Offerings stay out of sight until the lesson about them. */
  readonly offering?: true;
  /** Opens on both mats: their side is what the lesson is about. */
  readonly both?: true;
  /** One way to do it, move by move: what Hint shows, and what the test plays. */
  readonly way: ReadonlyArray<Move>;
  readonly met: (play: Play) => boolean;
  /** The goal can no longer be reached from here. Only asked when it is not met and no choice is open. */
  readonly lost: (play: Play) => boolean;
};

// ---------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------

const biggest = ({ state }: Play, seat: Seat) =>
  Math.max(0, ...constellations(state, seat).map((c) => c.cards.length));

const did = ({ events }: Play, type: GameEvent["type"]) => events.some((e) => e.type === type);

const drawn = ({ events }: Play) => events.filter((e) => e.type === "drew" && e.seat === 0).length;

/** Hand cards of the offering lesson that carry its row on: ports to both sides. */
const FITS = ["saltline.root", "shroud.root"];
/** Their side of it: a player well ahead, which is what opens an offering. */
const AHEAD: ReadonlyArray<Placed> = [
  ["wick.ember", 1, 1],
  ["saltline.root", 2, 1],
  ["hedge-charm.tide", 4, 1],
  ["nettle.root", 6, 0],
  ["cairn.root", 6, 2],
  ["dowsing-rod.tide", 2, 3],
  ["dawnbell.root", 4, 3],
  ["chalk-sigil.ember", 5, 3],
];

/** Cards you could still add to the board this turn, given `more` plays you have yet to earn. */
const toCome = ({ state }: Play, more: number) =>
  Math.min(state.players[0].hand.length, state.players[0].plays + more);

// ---------------------------------------------------------------------------
// Moves
// ---------------------------------------------------------------------------

const held = ({ state }: Play, def: string) =>
  state.players[0].hand.find((id) => state.cards[id]?.def === def);
const laid = ({ state }: Play, def: string, seat: Seat = 0) =>
  state.mats[seat].find((s) => s?.def === def)?.id;

export const play =
  (def: string, x: number, y: number, placement: Placement = "upright"): Move =>
  (p) => {
    const card = held(p, def);
    return card ? { type: "play", card, cell: { x, y }, placement } : null;
  };

export const trace =
  (...defs: ReadonlyArray<string>): Move =>
  (p) => {
    const path = defs.flatMap((d) => laid(p, d) ?? []);
    return path.length === defs.length ? { type: "invoke", path } : null;
  };

/** Answer a prompt with one of their cards. */
export const pickTheirs =
  (def: string): Move =>
  (p) => {
    const card = laid(p, def, 1);
    return card ? { type: "pickCard", card } : null;
  };

export const offer =
  (one: string, other: string): Move =>
  (p) => {
    const [a, b] = [held(p, one), held(p, other)];
    return a && b ? { type: "offer", cards: [a, b] } : null;
  };

// ---------------------------------------------------------------------------
// Lessons
// ---------------------------------------------------------------------------

export const LESSONS: ReadonlyArray<Lesson> = [
  {
    id: "link",
    goal: "Link Saltline to Wick",
    line: "Ports that face each other link",
    hint: "Put Saltline anywhere in Wick’s row",
    learned: "Links reach across empty cells",
    mine: [["wick.ember", 2, 1]],
    hand: ["saltline.root"],
    plays: 1,
    way: [play("saltline.root", 4, 1)],
    met: (p) => biggest(p, 0) === 2,
    lost: (p) => did(p, "played"),
  },
  {
    // Wick is on the left, so reading the row like a sentence gets the order wrong.
    id: "invoke",
    goal: "Draw 3 cards with one invoke",
    line: "Cards act in the order you trace them",
    hint: "Start on Dawnbell so Wick is 3rd",
    learned: "The badge is power: steps per path",
    mine: [
      ["wick.ember", 2, 1],
      ["saltline.root", 4, 1],
      ["dawnbell.root", 6, 1],
    ],
    hand: [],
    plays: 0,
    way: [trace("dawnbell.root", "saltline.root", "wick.ember")],
    met: (p) => drawn(p) >= 3,
    lost: (p) => did(p, "invoked"),
  },
  {
    // Wick is on the top row: only a cell below it can link, and only a turned Threshold points up.
    id: "turn",
    goal: "Link Threshold to Wick",
    line: "Its port points down: turn it around",
    hint: "Reversed, in a cell below Wick",
    learned: "Any card can be played reversed",
    mine: [["wick.tide", 3, 0]],
    hand: ["threshold.root"],
    plays: 1,
    way: [play("threshold.root", 3, 2, "reversed")],
    met: (p) => biggest(p, 0) === 2,
    lost: (p) => did(p, "played"),
  },
  {
    // Traced the other way the path ends on Nettle, and harm does not repeat.
    id: "resonate",
    goal: "Make Wick act twice",
    line: "A path of 4+ repeats its last card",
    hint: "Trace all four and end on Wick",
    learned: "That second time is resonance",
    mine: [
      ["nettle.root", 1, 0],
      ["survey-chain.veil", 1, 2],
      ["saltline.root", 3, 2],
      ["wick.ember", 5, 2],
    ],
    hand: [],
    plays: 0,
    way: [trace("nettle.root", "survey-chain.veil", "saltline.root", "wick.ember")],
    met: ({ events }) => events.some((e) => e.type === "resonated" && e.def === "wick.ember"),
    lost: (p) => did(p, "invoked"),
  },
  {
    // Flipping either end of their row leaves four linked, so the middle is the answer.
    id: "break",
    goal: "Split their row of 5",
    line: "A face-down card links to nothing",
    hint: "Trace to Shroud and flip the middle",
    learned: "Split constellations lose power",
    mine: [
      ["shroud.veil", 2, 1],
      ["saltline.root", 5, 1],
    ],
    theirs: [
      ["wick.ember", 1, 1],
      ["saltline.root", 2, 1],
      ["hedge-charm.tide", 3, 1],
      ["dawnbell.root", 5, 1],
      ["chalk-sigil.ember", 6, 1],
    ],
    hand: [],
    plays: 0,
    both: true,
    way: [trace("saltline.root", "shroud.veil"), pickTheirs("hedge-charm.tide")],
    met: (p) => biggest(p, 1) <= 3,
    lost: (p) => did(p, "invoked"),
  },
  {
    // The two that fit the row are worth keeping: offering one of them leaves you short.
    id: "offer",
    goal: "Link 5 cards this turn",
    line: "Offer two cards to play one more",
    hint: "Offer Undertow and Cairn",
    learned: `Only if they have ${OFFERING_GAP}+ more face up`,
    mine: [
      ["wick.ember", 1, 1],
      ["dawnbell.root", 3, 1],
      ["chalk-sigil.ember", 5, 1],
    ],
    // Far enough ahead that playing a card before the offering does not close it.
    theirs: AHEAD.slice(0, 3 + OFFERING_GAP + 1),
    hand: [...FITS, "undertow.tide", "cairn.root"],
    plays: 1,
    offering: true,
    both: true,
    way: [
      offer("undertow.tide", "cairn.root"),
      play("saltline.root", 2, 1),
      play("shroud.root", 4, 1),
    ],
    met: (p) => biggest(p, 0) >= 5,
    lost: (p) => {
      const me = p.state.players[0];
      const fits = me.hand.filter((id) => FITS.includes(p.state.cards[id]!.def)).length;
      const plays = toCome(p, canOffer(p.state, 0) ? 1 : 0);
      return biggest(p, 0) + Math.min(fits, plays) < 5;
    },
  },
  {
    // 9 linked, 3 in hand, 1 play. The Gate gives two more, turns face down (8 linked) and so never repeats.
    id: "win",
    goal: "Win: link 11 cards",
    line: "End a path of 4+ on the Gate",
    hint: "Trace down to the Gate, then fill gaps",
    learned: "Now try a whole game",
    mine: [
      ["far-lantern.root", 0, 0],
      ["cinder-vow.ember", 0, 1],
      ["survey-chain.root", 0, 2],
      ["ninefold-gate", 0, 3],
      ["dawnbell.root", 2, 1],
      ["survey-chain.tide", 4, 1],
      ["astrolabe", 6, 1],
      ["undertow.tide", 6, 0],
      ["cairn.root", 6, 2],
    ],
    theirs: [
      ["wick.ember", 1, 1],
      ["saltline.root", 2, 1],
      ["dowsing-rod.tide", 5, 1],
      ["hedge-charm.tide", 6, 1],
      ["nettle.root", 4, 0],
      ["cairn.root", 4, 3],
    ],
    hand: ["shroud.root", "saltline.root", "chalk-sigil.ember"],
    plays: 1,
    way: [
      trace("dawnbell.root", "cinder-vow.ember", "survey-chain.root", "ninefold-gate"),
      play("shroud.root", 1, 1),
      play("saltline.root", 3, 1),
      play("chalk-sigil.ember", 5, 1),
    ],
    met: (p) => p.state.winner === 0,
    // The Gate gives two plays and leaves the constellation: 8 cards stay, and 3 fill the gaps.
    lost: (p) => {
      const ready = constellations(p.state, 0).some((c) => !c.spent && c.cards.length >= 4);
      return biggest(p, 0) + toCome(p, ready ? 2 : 0) < 11;
    },
  },
];

/** Under every lesson's deck: enough to draw from, so the counts read like a real game's. */
const DECK = [
  "hedge-charm.root",
  "cornerstone.root",
  "lodestone.root",
  "driftwood.root",
  "nettle.root",
  "wick.veil",
  "tidecall.tide",
  "mirrorglass.tide",
  "cairn.ember",
  "sickle.root",
  "weathervane.tide",
  "plumb-line.veil",
];

/** The lesson's board, on your turn, with the standard rules. */
export const boardOf = (lesson: Lesson): GameState => {
  const cards: Record<CardId, { readonly def: string; readonly owner: Seat }> = {};
  const count = [0, 0];
  // Shaped like the engine's own ids: seat digit, then letters.
  const deal = (def: string, owner: Seat) => {
    const n = count[owner]!++;
    const id = `${owner + 1}${n >= 26 ? "z" : ""}${String.fromCharCode(97 + (n % 26))}`;
    cards[id] = { def, owner };
    return id;
  };
  const mat = (placed: ReadonlyArray<Placed>, owner: Seat) => {
    const cells = Array.from(
      { length: DEFAULT_RULES.cols * DEFAULT_RULES.rows },
      (): Slot | null => null,
    );
    for (const [def, x, y] of placed)
      cells[y * DEFAULT_RULES.cols + x] = {
        id: deal(def, owner),
        def,
        owner,
        face: "up",
        reversed: false,
        spent: false,
        ward: false,
        sigils: 0,
      };
    return cells;
  };
  const player = (
    greatWork: string,
    hand: ReadonlyArray<string>,
    owner: Seat,
    plays: number,
  ): PlayerState => ({
    greatWork,
    hand: hand.map((def) => deal(def, owner)),
    deck: DECK.map((def) => deal(def, owner)),
    void: [],
    plays,
    hexPlays: 0,
    flips: 0,
    pathBonus: 0,
    longestPath: 0,
    offered: false,
    solos: 0,
    mulligan: false,
  });
  return {
    config: { ...DEFAULT_RULES, offering: lesson.offering ?? false },
    turn: 3,
    active: 0,
    rng: 7,
    mats: [mat(lesson.mine, 0), mat(lesson.theirs ?? [], 1)],
    players: [
      player("grand-orrery", lesson.hand, 0, lesson.plays),
      player("choir-of-lamps", [], 1, 0),
    ],
    cards,
    pending: null,
    winner: null,
  };
};

export type Verdict = "playing" | "done" | "missed";

export const verdictOf = (lesson: Lesson, play: Play): Verdict => {
  if (lesson.met(play)) return "done";
  return play.state.pending === null && lesson.lost(play) ? "missed" : "playing";
};

/** The next move of the lesson's own way that still leads somewhere from here. */
export const nextMove = (lesson: Lesson, play: Play) => {
  for (const move of lesson.way) {
    const action = move(play);
    const r = action && applyAction(play.state, 0, action);
    if (!r || Result.isFailure(r)) continue;
    const then = { state: r.success.state, events: [...play.events, ...r.success.events] };
    if (verdictOf(lesson, then) !== "missed") return action;
  }
  return null;
};
