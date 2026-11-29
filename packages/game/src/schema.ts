import { Effect, Schema } from "effect";

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

/** A player seat. Seat 0 moves first. */
export const Seat = Schema.Literals([0, 1]);
export type Seat = typeof Seat.Type;

export const Port = Schema.Literals(["N", "E", "S", "W"]);
export type Port = typeof Port.Type;

export const Suit = Schema.Literals(["ember", "tide", "root", "veil"]);
export type Suit = typeof Suit.Type;

export const Tag = Schema.Literals([
  "moon",
  "dream",
  "flame",
  "water",
  "bone",
  "salt",
  "key",
  "bell",
  "mirror",
  "ash",
  "thorn",
  "eye",
  "crown",
  "serpent",
]);
export type Tag = typeof Tag.Type;

/** Colour-coding bucket for an effect. */
export const EffectKind = Schema.Literals(["gain", "shape", "harm", "guard", "mark"]);
export type EffectKind = typeof EffectKind.Type;

export const Cell = Schema.Struct({ x: Schema.Int, y: Schema.Int });
export type Cell = typeof Cell.Type;

/** Short opaque instance id of a physical card in a game, e.g. `"1g"` (never cell-shaped). */
export const CardId = Schema.String;
export type CardId = typeof CardId.Type;

/** Id of a card definition in the static pool, e.g. `"wick.ember"`. */
export const DefId = Schema.String;
export type DefId = typeof DefId.Type;

// ---------------------------------------------------------------------------
// Effect DSL
// ---------------------------------------------------------------------------

/** Which mat a target lives on, relative to the acting player. */
export const Side = Schema.Literals(["own", "enemy", "any"]);
export type Side = typeof Side.Type;

/** A number, or a value computed when the effect resolves. */
export const Amount = Schema.Union([
  Schema.Int,
  /** Number of cards before this one on the invoked path. */
  Schema.Struct({ per: Schema.Literal("before") }),
  /** Number of face-up cards with `tag` in this card's constellation. */
  Schema.Struct({ per: Schema.Literal("tagInConstellation"), tag: Tag }),
  /** Number of distinct columns this card's constellation has a face-up card in. */
  Schema.Struct({ per: Schema.Literal("columnsSpanned") }),
  /** Number of distinct rows this card's constellation has a face-up card in. */
  Schema.Struct({ per: Schema.Literal("rowsSpanned") }),
]);
export type Amount = typeof Amount.Type;

/** Gate on an effect. Only meaningful during an invoke. */
export const Condition = Schema.Union([
  /** This card is at least the `n`th card on the path (1-based). */
  Schema.Struct({ if: Schema.Literal("pathPosition"), n: Schema.Int }),
  /** This card ends a path of at least `n` cards. */
  Schema.Struct({ if: Schema.Literal("endsPath"), n: Schema.Int }),
  /** The step onto this card crossed at least `n` empty cells (never the first card or a reveal). */
  Schema.Struct({ if: Schema.Literal("leap"), n: Schema.Int }),
]);
export type Condition = typeof Condition.Type;

/** Where on its mat a card sits: `edge` is any border cell (corners included). */
export const Zone = Schema.Literals(["edge", "corner"]);
export type Zone = typeof Zone.Type;

/** How an effect finds the cards it touches. */
export const Target = Schema.Union([
  Schema.Struct({ pick: Schema.Literal("self") }),
  /** The acting player picks one card (always optional: they may skip). */
  Schema.Struct({
    pick: Schema.Literal("one"),
    side: Side,
    face: Schema.optionalKey(Schema.Literals(["up", "down"])),
    tag: Schema.optionalKey(Tag),
    excludeSelf: Schema.optionalKey(Schema.Boolean),
    /** Only lesser cards qualify. */
    lesser: Schema.optionalKey(Schema.Boolean),
    zone: Schema.optionalKey(Zone),
  }),
  /** Every matching card, no choice. */
  Schema.Struct({
    pick: Schema.Literal("all"),
    side: Side,
    /** `row` / `column`: the line through this card (on the enemy mat, the same row or column index). */
    scope: Schema.Literals(["constellation", "mat", "row", "column"]),
    face: Schema.optionalKey(Schema.Literals(["up", "down"])),
    lesser: Schema.optionalKey(Schema.Boolean),
    zone: Schema.optionalKey(Zone),
  }),
]);
export type Target = typeof Target.Type;

const effectBase = {
  kind: EffectKind,
  when: Schema.optionalKey(Condition),
};

/** One primitive effect step. Card effects are ordered lists of these. */
export const CardEffect = Schema.Union([
  Schema.Struct({ op: Schema.Literal("draw"), n: Amount, ...effectBase }),
  /** Search your deck for a card (with `tag`, or any card when null), put it in hand, shuffle. */
  Schema.Struct({ op: Schema.Literal("search"), tag: Schema.NullOr(Tag), ...effectBase }),
  Schema.Struct({ op: Schema.Literal("extraPlay"), n: Schema.Int, ...effectBase }),
  /** You may play `n` cards face down into empty cells of the enemy mat this turn (they stay yours). */
  Schema.Struct({ op: Schema.Literal("hexPlay"), n: Schema.Int, ...effectBase }),
  /** Your next invoke this turn may include `n` more cards. */
  Schema.Struct({ op: Schema.Literal("extendPath"), n: Schema.Int, ...effectBase }),
  /**
   * Move a card to an empty cell of the mat it is on. `slide`: only to the last empty cell in each
   * of the four directions from it (the far end of its row or column).
   */
  Schema.Struct({
    op: Schema.Literal("move"),
    target: Target,
    slide: Schema.optionalKey(Schema.Boolean),
    ...effectBase,
  }),
  /** Swap the cells of two cards on the same mat. */
  Schema.Struct({ op: Schema.Literal("swap"), side: Side, ...effectBase }),
  /** Turn a face-up card 180°: toggles reversed. */
  Schema.Struct({ op: Schema.Literal("rotate"), target: Target, ...effectBase }),
  Schema.Struct({
    op: Schema.Literal("flip"),
    to: Schema.Literals(["up", "down"]),
    target: Target,
    ...effectBase,
  }),
  Schema.Struct({ op: Schema.Literal("destroy"), target: Target, ...effectBase }),
  /** Return a card to its owner's hand. */
  Schema.Struct({ op: Schema.Literal("bounce"), target: Target, ...effectBase }),
  /** Give a card a ward: the next enemy effect that would affect it is prevented. */
  Schema.Struct({ op: Schema.Literal("ward"), target: Target, ...effectBase }),
  /** Put sigils (the only counter in the game) on a card. Each sigil adds 1 power to its constellation. */
  Schema.Struct({ op: Schema.Literal("mark"), target: Target, n: Amount, ...effectBase }),
  /** Your opponent discards `n` random cards from hand into their void. */
  Schema.Struct({ op: Schema.Literal("discard"), n: Schema.Int, ...effectBase }),
]);
export type CardEffect = typeof CardEffect.Type;
export type EffectOp = CardEffect["op"];

/** Continuous abilities of a face-up card. */
export const Static = Schema.Union([
  Schema.Struct({
    type: Schema.Literal("power"),
    /** `own`: your constellations get `n` power. `enemy`: theirs do (usually negative). */
    side: Schema.Literals(["own", "enemy"]),
    n: Schema.Int,
  }),
  /** Your sight lines pass through your own face-down cards. */
  Schema.Struct({ type: Schema.Literal("linkThrough") }),
]);
export type Static = typeof Static.Type;

/** How a Great Work is won. Progress is always `metric >= n`. */
export const Goal = Schema.Union([
  Schema.Struct({ type: Schema.Literal("constellationSize"), n: Schema.Int }),
  Schema.Struct({ type: Schema.Literal("constellationCount"), n: Schema.Int, size: Schema.Int }),
  /** One constellation holds `n` cards with `tag`. */
  Schema.Struct({ type: Schema.Literal("constellationTag"), n: Schema.Int, tag: Tag }),
  Schema.Struct({ type: Schema.Literal("opponentVoid"), n: Schema.Int }),
  Schema.Struct({ type: Schema.Literal("pathLength"), n: Schema.Int }),
  Schema.Struct({ type: Schema.Literal("sigils"), n: Schema.Int }),
  /** One constellation has face-up cards in `n` distinct columns. */
  Schema.Struct({ type: Schema.Literal("constellationColumns"), n: Schema.Int }),
  /** One constellation of `size`+ cards has a face-up card in `n` (all four) corner cells. */
  Schema.Struct({ type: Schema.Literal("corners"), n: Schema.Int, size: Schema.Int }),
]);
export type Goal = typeof Goal.Type;

// ---------------------------------------------------------------------------
// Card definitions
// ---------------------------------------------------------------------------

export const CardType = Schema.Literals(["lesser", "major", "greatWork"]);
export type CardType = typeof CardType.Type;

export const CardDef = Schema.Struct({
  id: DefId,
  name: Schema.String,
  type: CardType,
  /** Lesser cards only. */
  suit: Schema.NullOr(Suit),
  /** Art key. Lesser cards of the same name share one. */
  artId: Schema.String,
  tags: Schema.Array(Tag),
  /** Ports when upright. */
  ports: Schema.Array(Port),
  /** Power pips. */
  power: Schema.Int,
  /** Effect box text, hand written. Includes the `Reveal:` clause if any. */
  text: Schema.String,
  /** Text of the reversed effect, when the card has one. */
  reversedText: Schema.optionalKey(Schema.String),
  /** Resolved when the card is activated on an invoked path. */
  effects: Schema.Array(CardEffect),
  /** Replaces `effects` while the card is reversed. */
  reversed: Schema.optionalKey(Schema.Array(CardEffect)),
  /** Resolved when its owner flips it face up. */
  reveal: Schema.optionalKey(Schema.Array(CardEffect)),
  statics: Schema.optionalKey(Schema.Array(Static)),
  /** Great Works only. */
  goal: Schema.optionalKey(Goal),
});
export type CardDef = typeof CardDef.Type;

export const DeckList = Schema.Struct({
  greatWork: DefId,
  cards: Schema.Array(DefId),
});
export type DeckList = typeof DeckList.Type;

// ---------------------------------------------------------------------------
// Rules config
// ---------------------------------------------------------------------------

export const RulesConfig = Schema.Struct({
  /** Mat size per player. Standard: 8×4. Presets in `MAT_PRESETS` (8×5 stands in for the casual canvas). */
  cols: Schema.Int,
  rows: Schema.Int,
  openingHand: Schema.Int,
  /** Whether the first player draws on their first turn. */
  firstPlayerDraws: Schema.Boolean,
  /** `play`: flipping your face-down card replaces your play. `free`: one free flip per turn. */
  flipCost: Schema.Literals(["play", "free"]),
  /** `rotate`: reversed turns the ports 180° and uses the reversed effect. `effectOnly`: ports stay. */
  reversed: Schema.Literals(["rotate", "effectOnly"]),
  /** `path`: every card on the path resolves in order. `end`: only the end card resolves, boosted. */
  resolution: Schema.Literals(["path", "end"]),
  /** `jumps`: power is the max number of jumps (a 0-power card can still invoke itself). `cards`: max number of cards. */
  pathLength: Schema.Literals(["jumps", "cards"]),
  /** `blocked`: no play into a full mat. `replace`: with a full mat you may play over one of your cards, voiding it. */
  fullMat: Schema.Literals(["blocked", "replace"]),
  /** Allow playing a card face down into an empty cell of the opponent's mat as a blocker. */
  hexPlay: Schema.Boolean,
  /** Turns per player before the game is a draw. 0 disables. */
  turnLimit: Schema.Int,
  /**
   * Most sigils one card can hold. 0 means no cap. Default 3.
   * Optional on the wire so states saved before it existed still decode.
   */
  sigilCap: Schema.Int.pipe(Schema.withDecodingDefaultKey(Effect.succeed(3))),
});
export type RulesConfig = typeof RulesConfig.Type;

// ---------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------

/** A card on a mat. `def` is null only in views, for hidden cards. */
export const Slot = Schema.Struct({
  id: CardId,
  def: Schema.NullOr(DefId),
  owner: Seat,
  face: Schema.Literals(["up", "down"]),
  reversed: Schema.Boolean,
  /** Part of a constellation invoked since its controller's last turn began. */
  spent: Schema.Boolean,
  ward: Schema.Boolean,
  sigils: Schema.Int,
});
export type Slot = typeof Slot.Type;

/** Row-major grid of `cols * rows` cells. */
export const Mat = Schema.Array(Schema.NullOr(Slot));
export type Mat = typeof Mat.Type;

export const PlayerState = Schema.Struct({
  greatWork: DefId,
  deck: Schema.Array(CardId),
  hand: Schema.Array(CardId),
  void: Schema.Array(CardId),
  /** Card plays (or flips, when flips cost a play) left this turn. */
  plays: Schema.Int,
  /** Face-down plays onto the enemy mat left this turn, granted by effects. */
  hexPlays: Schema.Int.pipe(Schema.withDecodingDefaultKey(Effect.succeed(0))),
  /** Free flips left this turn (only with `flipCost: "free"`). */
  flips: Schema.Int,
  /** Extra path length for this player's next invoke this turn. */
  pathBonus: Schema.Int,
  /** Longest path this player has invoked this game. */
  longestPath: Schema.Int,
});
export type PlayerState = typeof PlayerState.Type;

export const ChooseCardPrompt = Schema.Struct({
  type: Schema.Literal("chooseCard"),
  seat: Seat,
  source: CardId,
  op: Schema.String,
  kind: EffectKind,
  options: Schema.Array(CardId),
});
export const ChooseCellPrompt = Schema.Struct({
  type: Schema.Literal("chooseCell"),
  seat: Seat,
  source: CardId,
  op: Schema.String,
  kind: EffectKind,
  /** The card being moved. */
  card: CardId,
  mat: Seat,
  options: Schema.Array(Cell),
});
export const ChooseDeckCardPrompt = Schema.Struct({
  type: Schema.Literal("chooseDeckCard"),
  seat: Seat,
  source: CardId,
  op: Schema.String,
  kind: EffectKind,
  /** Matching cards in your deck (each distinct definition once). */
  options: Schema.Array(Schema.Struct({ id: CardId, def: DefId })),
});

/** A choice the game is waiting on. Every prompt may be skipped. */
export const Prompt = Schema.Union([ChooseCardPrompt, ChooseCellPrompt, ChooseDeckCardPrompt]);
export type Prompt = typeof Prompt.Type;

/** One queued effect waiting to resolve. */
export const Frame = Schema.Struct({
  source: CardId,
  effect: CardEffect,
  /** 0-based index on the invoked path, -1 when not from an invoke. */
  index: Schema.Int,
  pathLength: Schema.Int,
  /** `end` resolution: number of other cards on the path. */
  boost: Schema.Int,
  /** Empty cells crossed by the step onto this card on the path (0 for the first card). */
  gap: Schema.Int.pipe(Schema.withDecodingDefaultKey(Effect.succeed(0))),
});
export type Frame = typeof Frame.Type;

export const Pending = Schema.Struct({
  seat: Seat,
  queue: Schema.Array(Frame),
  /** The frame being resolved while a prompt is open. */
  current: Schema.NullOr(Frame),
  /** First card chosen by a multi-step effect (move, swap). */
  picked: Schema.NullOr(CardId),
  prompt: Schema.NullOr(Prompt),
});
export type Pending = typeof Pending.Type;

export const Winner = Schema.NullOr(Schema.Union([Seat, Schema.Literal("draw")]));
export type Winner = typeof Winner.Type;

export const GameState = Schema.Struct({
  config: RulesConfig,
  /** Global turn number, from 1. Seat `(turn - 1) % 2` is active. */
  turn: Schema.Int,
  active: Seat,
  rng: Schema.Int,
  /** Static card identities. Never changes after setup. */
  cards: Schema.Record(CardId, Schema.Struct({ def: DefId, owner: Seat })),
  players: Schema.Tuple([PlayerState, PlayerState]),
  mats: Schema.Tuple([Mat, Mat]),
  pending: Schema.NullOr(Pending),
  winner: Winner,
});
export type GameState = typeof GameState.Type;

// ---------------------------------------------------------------------------
// Actions and errors
// ---------------------------------------------------------------------------

export const Placement = Schema.Literals(["upright", "reversed", "down"]);
export type Placement = typeof Placement.Type;

export const Action = Schema.Union([
  /** Play from hand. `mat` defaults to your own; the opponent's only for face-down hex plays (by rule or effect). */
  Schema.Struct({
    type: Schema.Literal("play"),
    card: CardId,
    cell: Cell,
    placement: Placement,
    mat: Schema.optionalKey(Seat),
  }),
  /** Flip one of your face-down cards face up. */
  Schema.Struct({ type: Schema.Literal("flip"), card: CardId, reversed: Schema.Boolean }),
  /** Invoke a constellation along a path of card ids, start first. */
  Schema.Struct({ type: Schema.Literal("invoke"), path: Schema.Array(CardId) }),
  Schema.Struct({ type: Schema.Literal("pickCard"), card: CardId }),
  Schema.Struct({ type: Schema.Literal("pickCell"), cell: Cell }),
  /** Decline the open prompt. */
  Schema.Struct({ type: Schema.Literal("skip") }),
  Schema.Struct({ type: Schema.Literal("endTurn") }),
  Schema.Struct({ type: Schema.Literal("concede") }),
]);
export type Action = typeof Action.Type;

export const ActionError = Schema.Struct({
  _tag: Schema.Literal("ActionError"),
  code: Schema.Literals([
    "GameOver",
    "NotYourTurn",
    "PromptPending",
    "NoPrompt",
    "NoPlaysLeft",
    "NotInHand",
    "BadCell",
    "CellTaken",
    "NotFlippable",
    "BadPath",
    "Spent",
    "PathTooLong",
    "BadChoice",
    "BadDeck",
  ]),
  message: Schema.String,
});
export type ActionError = typeof ActionError.Type;

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

const ev = <const Tag extends string, const F extends Schema.Struct.Fields>(tag: Tag, fields: F) =>
  Schema.Struct({ type: Schema.Literal(tag), ...fields });

/** Why a queued effect did nothing. */
export const SkipReason = Schema.Literals(["condition", "noTarget", "declined", "gone", "warded"]);
export type SkipReason = typeof SkipReason.Type;

/**
 * Everything that happened, in order. Rich enough to animate and to write a log.
 * `def` is null in a player's copy when the card's identity is hidden from them.
 */
export const GameEvent = Schema.Union([
  ev("turnStarted", { seat: Seat, turn: Schema.Int }),
  ev("drew", { seat: Seat, card: CardId, def: Schema.NullOr(DefId) }),
  ev("played", {
    seat: Seat,
    card: CardId,
    def: Schema.NullOr(DefId),
    mat: Seat,
    cell: Cell,
    placement: Placement,
  }),
  ev("flipped", {
    seat: Seat,
    card: CardId,
    def: Schema.NullOr(DefId),
    mat: Seat,
    cell: Cell,
    to: Schema.Literals(["up", "down"]),
    reversed: Schema.Boolean,
  }),
  ev("invoked", {
    seat: Seat,
    path: Schema.Array(CardId),
    cells: Schema.Array(Cell),
    constellation: Schema.Array(CardId),
    power: Schema.Int,
  }),
  /** An effect step resolved. `targets` are the cards it touched. */
  ev("effect", {
    seat: Seat,
    source: CardId,
    def: DefId,
    op: Schema.String,
    kind: EffectKind,
    targets: Schema.Array(CardId),
    n: Schema.Int,
  }),
  ev("skipped", {
    seat: Seat,
    source: CardId,
    def: DefId,
    op: Schema.String,
    kind: EffectKind,
    reason: SkipReason,
    /** With reason `condition`: the clause that was not met. */
    when: Schema.optionalKey(Condition),
  }),
  ev("moved", { mat: Seat, card: CardId, from: Cell, to: Cell }),
  ev("swapped", { mat: Seat, a: CardId, b: CardId, cellA: Cell, cellB: Cell }),
  ev("rotated", { mat: Seat, card: CardId, reversed: Schema.Boolean }),
  ev("destroyed", {
    mat: Seat,
    card: CardId,
    def: DefId,
    owner: Seat,
    cell: Cell,
    reason: Schema.Literals(["effect", "replaced"]),
  }),
  ev("returned", {
    mat: Seat,
    card: CardId,
    def: Schema.NullOr(DefId),
    owner: Seat,
    cell: Cell,
    face: Schema.Literals(["up", "down"]),
  }),
  ev("discarded", { seat: Seat, card: CardId, def: DefId }),
  ev("warded", { mat: Seat, card: CardId }),
  ev("wardBroken", { mat: Seat, card: CardId }),
  ev("marked", { mat: Seat, card: CardId, n: Schema.Int, total: Schema.Int }),
  ev("searched", { seat: Seat, card: CardId, def: Schema.NullOr(DefId) }),
  ev("extraPlay", { seat: Seat, n: Schema.Int, enemy: Schema.optionalKey(Schema.Boolean) }),
  ev("pathExtended", { seat: Seat, n: Schema.Int }),
  ev("turnEnded", { seat: Seat }),
  ev("won", { seat: Seat, reason: Schema.Literals(["greatWork", "concede"]) }),
  ev("drawn", { reason: Schema.Literal("turnLimit") }),
]);
export type GameEvent = typeof GameEvent.Type;

// ---------------------------------------------------------------------------
// Player view
// ---------------------------------------------------------------------------

export const Progress = Schema.Struct({ current: Schema.Int, target: Schema.Int });
export type Progress = typeof Progress.Type;

export const ConstellationView = Schema.Struct({
  cards: Schema.Array(CardId),
  power: Schema.Int,
  /** Max cards a path through it may include right now. */
  reach: Schema.Int,
  spent: Schema.Boolean,
});
export type ConstellationView = typeof ConstellationView.Type;

export const PublicPlayer = Schema.Struct({
  greatWork: DefId,
  progress: Progress,
  handCount: Schema.Int,
  deckCount: Schema.Int,
  void: Schema.Array(Schema.Struct({ id: CardId, def: DefId })),
  plays: Schema.Int,
  hexPlays: Schema.Int.pipe(Schema.withDecodingDefaultKey(Effect.succeed(0))),
  flips: Schema.Int,
  pathBonus: Schema.Int,
  longestPath: Schema.Int,
  constellations: Schema.Array(ConstellationView),
});
export type PublicPlayer = typeof PublicPlayer.Type;

/** What one seat may see. Plain JSON. */
export const PlayerView = Schema.Struct({
  seat: Seat,
  config: RulesConfig,
  turn: Schema.Int,
  active: Seat,
  winner: Winner,
  /** Your hand. */
  hand: Schema.Array(Schema.Struct({ id: CardId, def: DefId })),
  players: Schema.Tuple([PublicPlayer, PublicPlayer]),
  /** Both mats, opponent face-down identities redacted. */
  mats: Schema.Tuple([Mat, Mat]),
  /** The prompt you must answer, if any. */
  prompt: Schema.NullOr(Prompt),
  /** Seat the game is waiting on for a prompt, if any. */
  waitingOn: Schema.NullOr(Seat),
  /** Effects still queued in the current resolution (all from face-up cards, so public). */
  resolving: Schema.NullOr(
    Schema.Struct({
      current: Schema.NullOr(Frame),
      picked: Schema.NullOr(CardId),
      queue: Schema.Array(Frame),
    }),
  ),
});
export type PlayerView = typeof PlayerView.Type;
