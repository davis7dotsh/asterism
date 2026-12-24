import { getCard } from "./cards.ts";
import type { Cell, Condition, EffectOp, GameEvent, Seat, SkipReason } from "./schema.ts";

const name = (def: string | null) =>
  def === null ? "a face-down card" : getCard(def).name + suffix(def);
const suffix = (def: string) => {
  const c = getCard(def);
  return c.suit ? ` (${c.suit})` : "";
};
const at = (c: Cell) => `${String.fromCharCode(97 + c.x)}${c.y + 1}`;
const who = (seat: number) => `P${seat + 1}`;
const cards = (n: number) => `${n} card${n === 1 ? "" : "s"}`;

/** What an effect did, as a short headline after the card's name; detail lines follow it. */
const did = (op: string, n: number) => {
  switch (op as EffectOp) {
    case "draw":
      return n === 0 ? "no card to draw" : `draw ${cards(n)}`;
    case "search":
      return "search the deck";
    case "extraPlay":
      return `play ${n} more card${n === 1 ? "" : "s"} this turn`;
    case "hexPlay":
      return `play ${n === 1 ? "a card" : cards(n)} onto the enemy mat`;
    case "extendPath":
      return `next path ${cards(n)} longer`;
    case "move":
      return "move a card";
    case "swap":
      return "swap two cards";
    case "rotate":
      return "turn a card around";
    case "flip":
      return `flip ${n === 1 ? "a card" : cards(n)}`;
    case "destroy":
      return `destroy ${n === 1 ? "a card" : cards(n)}`;
    case "bounce":
      return "return a card to hand";
    case "ward":
      return `ward ${n === 1 ? "a card" : cards(n)}`;
    case "mark":
      return `sigils on ${n === 1 ? "a card" : cards(n)}`;
    case "recover":
      return "take a card back from the void";
    case "echo":
      return "repeat the card before it";
    case "discard":
      return `discard ${cards(n)} from hand`;
  }
  return op;
};

/** The effect as a noun phrase, for lines about why it did nothing. */
const noun = (op: string) => {
  switch (op as EffectOp) {
    case "draw":
      return "draw";
    case "search":
      return "search";
    case "extraPlay":
      return "extra play";
    case "hexPlay":
      return "play onto the enemy mat";
    case "extendPath":
      return "longer path";
    case "move":
      return "move";
    case "swap":
      return "swap";
    case "rotate":
      return "reverse";
    case "flip":
      return "flip";
    case "destroy":
      return "destroy";
    case "bounce":
      return "return";
    case "ward":
      return "ward";
    case "mark":
      return "sigil";
    case "recover":
      return "card from the void";
    case "echo":
      return "echo";
    case "discard":
      return "discard";
  }
  return op;
};

const nothing = (op: string) => {
  switch (op as EffectOp) {
    case "search":
      return "no matching card in the deck";
    case "discard":
      return "the opponent's hand is empty";
    case "recover":
      return "the void is empty";
    case "echo":
      return "nothing to repeat";
    case "swap":
      return "too few cards to swap";
    case "move":
      return "nothing to move";
    case "mark":
      return "no card can take a sigil";
    default:
      return `nothing to ${noun(op)}`;
  }
};

/** The clause of a condition that did not hold, in card words. */
const unmet = (c: Condition) =>
  c.if === "behind"
    ? "not behind"
    : c.if === "endsPath"
      ? `did not end a path of ${c.n}+`
      : c.if === "leap"
        ? `no leap of ${c.n}+ onto it`
        : `not ${ordinal(c.n)}+ on the path`;
const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

const skipped = (e: Extract<GameEvent, { type: "skipped" }>, src: string, ids: string) => {
  const reason: SkipReason = e.reason;
  switch (reason) {
    case "condition":
      return `  ${src}: ${e.when ? unmet(e.when) : "path condition not met"}, no ${noun(e.op)}`;
    case "noTarget":
      return `  ${src}: ${nothing(e.op)}`;
    case "declined":
      return `  ${ids} skips the ${noun(e.op)} from ${src}`;
    case "handFull":
      return `  ${src}: full hand, no ${noun(e.op)}`;
    case "idle":
      return `  ${src} did nothing, so it stays face up`;
    case "gone":
      return `  ${src} left play before its ${noun(e.op)} resolved`;
    case "warded":
      return `  ${src}: ${noun(e.op)} stopped by a ward`;
  }
};

/** Third-person verbs that can follow a seat at the start of a line. */
const VERBS = new Set([
  "draws",
  "plays",
  "flips",
  "invokes",
  "discards",
  "ends",
  "wins",
  "takes",
  "offers",
  "redraws",
  "skips",
]);

/**
 * One human-readable log line for an event (cells written like `c2`: column letter, row number).
 * Lines about a seat start with `P1` / `P2` (turn lines: `Turn 3 · P2`) and never use a
 * possessive of it, so callers can swap in names with a plain replace.
 * Pass `nameOf` to print card names instead of ids where the event only carries an id, and
 * `you` to write that seat in the second person ("You draw Wick (ember)", "Turn 3 · You").
 */
export const describeEvent = (
  e: GameEvent,
  nameOf: (card: string) => string = (c) => c,
  you?: Seat,
) => {
  const line = eventLine(e, nameOf);
  if (you === undefined) return line;
  if (e.type === "turnStarted") return e.seat === you ? `Turn ${e.turn} · You` : line;
  // Second person for `you`: "P1 draws" → "You draw". Seats only ever start a line.
  return line.replace(
    new RegExp(`^(\\s*)P${you + 1}( (\\w+))?`),
    (_, pad: string, rest: string | undefined, verb: string | undefined) =>
      `${pad}You${rest === undefined ? "" : ` ${verb !== undefined && VERBS.has(verb) ? verb.slice(0, -1) : verb}`}`,
  );
};

const eventLine = (e: GameEvent, nameOf: (card: string) => string) => {
  switch (e.type) {
    case "turnStarted":
      return `Turn ${e.turn} · ${who(e.seat)}`;
    case "drew":
      return `${who(e.seat)} draws ${e.def === null ? "a card" : name(e.def)}`;
    case "played": {
      const how = e.placement === "down" ? "face down" : e.placement;
      const where = e.mat !== e.seat ? " on the enemy mat" : "";
      const what = e.def === null ? "a card" : name(e.def);
      return `${who(e.seat)} plays ${what} ${how} at ${at(e.cell)}${where}`;
    }
    case "flipped": {
      const way = e.to === "up" ? ` face up${e.reversed ? ", reversed" : ""}` : " face down";
      const where = e.mat !== e.seat ? " on the enemy mat" : "";
      return `${who(e.seat)} flips ${name(e.def)} at ${at(e.cell)}${where}${way}`;
    }
    case "invoked": {
      const of = e.constellation.length === e.path.length ? "" : ` of ${e.constellation.length}`;
      return `${who(e.seat)} invokes ${cards(e.path.length)}${of} (power ${e.power}): ${e.cells.map(at).join(" → ")}`;
    }
    case "effect": {
      const n =
        e.op === "draw" || e.op === "extraPlay" || e.op === "hexPlay" || e.op === "extendPath"
          ? e.n
          : e.targets.length;
      return `  ${name(e.def)} → ${did(e.op, n)}`;
    }
    case "skipped":
      return skipped(e, name(e.def), who(e.seat));
    case "moved":
      return `  ${nameOf(e.card)} moves ${at(e.from)} → ${at(e.to)}`;
    case "swapped":
      return `  ${nameOf(e.a)} and ${nameOf(e.b)} swap places`;
    case "rotated":
      return `  ${nameOf(e.card)} is now ${e.reversed ? "reversed" : "upright"}`;
    case "destroyed":
      return `  ${name(e.def)} at ${at(e.cell)} is ${e.reason === "replaced" ? "played over" : "destroyed"} and goes to the void`;
    case "returned":
      return `  ${e.def === null ? "A face-down card" : name(e.def)} returns to its owner's hand`;
    case "discarded":
      return `  ${who(e.seat)} discards ${name(e.def)} from hand`;
    case "warded":
      return `  ${nameOf(e.card)} gains a ward`;
    case "wardBroken":
      return `  The ward on ${nameOf(e.card)} breaks`;
    case "marked":
      return e.n === 0
        ? `  ${nameOf(e.card)} gains no sigils (${e.total} total)`
        : `  ${nameOf(e.card)} gains ${e.n} sigil${e.n === 1 ? "" : "s"} (${e.total} total)`;
    case "searched":
      return `  ${who(e.seat)} takes ${e.def === null ? "a card" : name(e.def)} from the deck and shuffles`;
    case "extraPlay":
      return e.enemy
        ? `  ${who(e.seat)} may play ${e.n === 1 ? "a card" : cards(e.n)} face down on the enemy mat this turn`
        : `  ${who(e.seat)} may play ${e.n} more card${e.n === 1 ? "" : "s"} this turn`;
    case "resonated":
      return `  ${name(e.def)} resonates and resolves again`;
    case "echoed":
      return `  ${name(e.def)} echoes ${nameOf(e.of)}`;
    case "offered":
      return `${who(e.seat)} offers ${cards(e.cards.length)} for one more play`;
    case "recovered":
      return `  ${who(e.seat)} takes ${name(e.def)} back from the void`;
    case "mulliganed":
      return `${who(e.seat)} redraws the opening hand (${cards(e.n)})`;
    case "pathExtended":
      return `  ${who(e.seat)} may invoke a path ${cards(e.n)} longer next`;
    case "turnEnded":
      return `${who(e.seat)} ends the turn`;
    case "won":
      return `${who(e.seat)} wins (${e.reason === "concede" ? "the opponent conceded" : "Great Work complete"})`;
    case "drawn":
      return `Draw: turn limit reached`;
  }
};
