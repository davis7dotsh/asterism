import {
  type CardId,
  DEFAULT_RULES,
  type GameEvent,
  type GameState,
  type PlayerState,
  type Seat,
  type Slot,
  constellations,
} from "@asterism/game";

/** What has happened in a lesson so far: the board now, and every event since it was set. */
export type Play = {
  readonly state: GameState;
  readonly events: ReadonlyArray<GameEvent>;
};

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

/** Cards you could still add to the board this turn, given `more` plays you have yet to earn. */
const toCome = ({ state }: Play, more: number) =>
  Math.min(state.players[0].hand.length, state.players[0].plays + more);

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
    met: (p) => biggest(p, 0) === 2,
    lost: (p) => did(p, "played"),
  },
  {
    // Wick is on the left, so reading the row like a sentence gets the order wrong.
    id: "invoke",
    goal: "Draw 3 cards with one invoke",
    line: "Cards act in the order you trace them",
    hint: "Start on Dawnbell so Wick is 3rd",
    learned: "The order decides what a path does",
    mine: [
      ["wick.ember", 2, 1],
      ["saltline.root", 4, 1],
      ["dawnbell.root", 6, 1],
    ],
    hand: [],
    plays: 0,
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
    met: (p) => biggest(p, 0) === 2,
    lost: (p) => did(p, "played"),
  },
  {
    // Traced the other way the path ends on Cinder Vow, which has nothing to repeat.
    id: "resonate",
    goal: "Make Wick act twice",
    line: "A path of 4+ repeats its last card",
    hint: "Trace all four and end on Wick",
    learned: "That second time is resonance",
    mine: [
      ["cinder-vow.ember", 1, 0],
      ["survey-chain.veil", 1, 2],
      ["saltline.root", 3, 2],
      ["wick.ember", 5, 2],
    ],
    hand: [],
    plays: 0,
    met: (p) => did(p, "resonated"),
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
    met: (p) => biggest(p, 1) <= 3,
    lost: (p) => did(p, "invoked"),
  },
  {
    // The two that fit the row are worth keeping: offering one of them leaves you short.
    id: "offer",
    goal: "Link 5 cards this turn",
    line: "Offer two cards to play one more",
    hint: "Offer Undertow and Cairn",
    learned: "Once a turn, with 3+ cards in hand",
    mine: [
      ["wick.ember", 1, 1],
      ["dawnbell.root", 3, 1],
      ["chalk-sigil.ember", 5, 1],
    ],
    hand: ["saltline.root", "undertow.tide", "cairn.root", "shroud.root"],
    plays: 1,
    offering: true,
    met: (p) => biggest(p, 0) >= 5,
    lost: (p) => {
      const { hand, offered } = p.state.players[0];
      const fits = hand.filter((id) => ROW.has(p.state.cards[id]!.def)).length;
      const plays = toCome(p, offered || hand.length < 3 ? 0 : 1);
      return biggest(p, 0) + Math.min(fits, plays) < 5;
    },
  },
  {
    // 7 linked, 3 in hand, 1 play. Threshold gives one more and, resonating, another.
    id: "win",
    goal: "Win: link 10 cards",
    line: "Make Threshold resonate for plays",
    hint: "Trace its row of 4, then fill the gaps",
    learned: "Now try a whole game",
    mine: [
      ["far-lantern.root", 0, 0],
      ["cinder-vow.ember", 0, 1],
      ["dawnbell.root", 2, 1],
      ["saltline.root", 4, 1],
      ["threshold.veil", 6, 1],
      ["survey-chain.root", 0, 2],
      ["ashfall.ember", 0, 3],
    ],
    theirs: [
      ["wick.ember", 1, 1],
      ["saltline.root", 2, 1],
      ["dowsing-rod.tide", 5, 1],
      ["hedge-charm.tide", 6, 1],
      ["nettle.root", 4, 0],
      ["cairn.root", 4, 3],
    ],
    hand: ["shroud.root", "far-lantern.veil", "chalk-sigil.ember"],
    plays: 1,
    met: (p) => p.state.winner === 0,
    lost: (p) => {
      const ready = constellations(p.state, 0).some((c) => !c.spent && c.cards.length >= 4);
      return biggest(p, 0) + toCome(p, ready ? 2 : 0) < 10;
    },
  },
];

/** Hand cards of the offering lesson with ports to both sides. */
const ROW = new Set(["saltline.root", "shroud.root"]);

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
    offered: !lesson.offering,
    solos: 0,
    mulligan: false,
  });
  return {
    config: DEFAULT_RULES,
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
