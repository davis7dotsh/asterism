import { OFFERING_GAP } from "./config.ts";
import type { CardDef } from "./schema.ts";

/** One keyword and its one-sentence definition, as the rules engine plays it (v0 defaults). */
export type GlossaryEntry = { readonly term: string; readonly text: string };

const entry = (term: string, text: string, match: RegExp) => ({ term, text, match });

/** `match` finds the term in card text, so the inspector can show only what a card uses. */
const ENTRIES = [
  entry(
    "Constellation",
    "A group of your face-up cards joined by facing ports with nothing between them; “this constellation” is the one this card is in, this card included.",
    /constellation/i,
  ),
  entry(
    "Span",
    "A constellation spans a column (or row) when it has a face-up card in it, so spanning 8 columns needs at least 8 cards spread across the mat.",
    /span/i,
  ),
  entry(
    "Power",
    "A constellation's power is its cards' stars plus their sigils and any modifiers, never below 0, and a path through it may make that many jumps (power 2 reaches 3 cards).",
    /power/i,
  ),
  entry(
    "Invoke",
    "Once per turn per constellation, trace a path through its connected cards, no card twice, and each card on it resolves in order; only one path a turn may be a single card.",
    /invoke/i,
  ),
  entry(
    "Path",
    "The cards you traced when invoking, counted start to end; it is set when you invoke, so a card moved while it resolves still takes its turn.",
    /\bpath\b/i,
  ),
  entry(
    "2nd+ on the path",
    "That part only happens when this card is 2nd or later on the invoked path (3rd+ likewise), so never when the card starts a path or acts alone.",
    /\d(nd|rd|th)\+ on the path/i,
  ),
  entry(
    "Ends a path of N+",
    "That part only happens when this card is the last card of an invoked path of at least N cards.",
    /ends a path of/i,
  ),
  entry(
    "Leap N+",
    "That part only happens when the step of the path onto this card crossed at least N empty cells, so never for the first card of a path or a reveal.",
    /\bleap/i,
  ),
  entry(
    "This row, this column",
    "The row or column this card sits in; on the enemy mat it means the row or column at the same place on theirs, and where a card names a row and a column, both lines count.",
    /this (row|column)/i,
  ),
  entry(
    "Edge, corner",
    "An edge card sits on the outer border of its mat, and a corner card in one of its four corner cells (corners are edges too).",
    /\b(edge|corners?)\b/i,
  ),
  entry(
    "Slide",
    "Move a card in a straight line along its row or column as far as it goes, stopping at the last empty cell before a card or the edge of the mat.",
    /\bslide/i,
  ),
  entry(
    "Enemy mat play",
    "An extra play from your hand, face down into an empty cell of your opponent's mat, where it blocks their links but stays yours: destroyed, it goes to your void; they may destroy it with their effects or play a card over it.",
    /on the enemy mat/i,
  ),
  entry(
    "Links through",
    "While this card is face up, your links pass over your own face-down cards as if those cells were empty.",
    /pass through/i,
  ),
  entry(
    "Behind",
    "That part only happens while your opponent has more face-up cards than you.",
    /\bbehind:/i,
  ),
  entry(
    "Repeat",
    "This card does everything the card before it on the path does, as if this card did it, so if that card turns itself face down, this one turns itself down instead; first on a path it does nothing, and a repeat never copies a repeat.",
    /\brepeat/i,
  ),
  entry(
    "Resonance",
    "The last card of a path of 4 or more cards resolves a second time, except effects that harm the enemy; a card that turned itself face down does not.",
    /resonan/i,
  ),
  entry(
    "Offering",
    `Once per turn, while your opponent has at least ${OFFERING_GAP} more face-up cards than you, put two cards from your hand under your deck to play one more card.`,
    /offering/i,
  ),
  entry(
    "Spent",
    "Invoking spends every card in that constellation until your next turn, and a constellation holding any spent card cannot be invoked.",
    /spent/i,
  ),
  entry(
    "Reveal",
    "Happens once when you flip this card from face down to face up, by your play or an effect, on top of its normal effect (which still needs an invoke); playing it face up does not reveal it.",
    /reveal:/i,
  ),
  entry(
    "Face down",
    "A face-down card has no ports, power or effect and only blocks links; its owner alone may look at it, and a card that says neither face-up nor face-down can pick either.",
    /face[ -](down|up)/i,
  ),
  entry(
    "Flip",
    "Turn a card face up or face down; effects flip cards face up upright, flipping with your play lets you choose, and only your own cards can be flipped face up.",
    /\bflip/i,
  ),
  entry(
    "Flip this face down",
    "What a card pays for acting: it turns itself face down after it did something, or after a ward stopped it, but stays up if you skipped its choices or it had nothing to do.",
    /this (face )?down|and this\./i,
  ),
  entry(
    "Reversed",
    "Turned 180°: its ports point the opposite way and it uses its reversed effect if it has one; you choose when you play or flip it, and “reverse” or “turn upright” switches a face-up card.",
    /revers|upright/i,
  ),
  entry(
    "Your cards, enemy cards",
    "Enemy cards are your opponent's cards, on either mat, and your cards are your own on your mat; “any card” means either.",
    /\b(your|enemy|any) [\w-]*\s?cards?\b|one of yours/i,
  ),
  entry(
    "Choices",
    "Every choice is optional, so you may skip any target (“two” means up to two), except a discard: skip it and chance picks the card.",
    /\b(one|two|three|another|any|an?) [\w-]*\s?(enemy )?cards?\b/i,
  ),
  entry(
    "Move",
    "Put a card in an empty cell of the mat it is already on; cards never change mats.",
    /\bmove/i,
  ),
  entry("Swap", "Two cards on the same mat, face up or face down, trade cells.", /\bswap/i),
  entry(
    "Search",
    "Look through your deck for a card that matches, put it into your hand, then shuffle your deck.",
    /\bsearch/i,
  ),
  entry(
    "Full hand",
    "While you hold 8 or more cards, effects stop drawing, searching and taking cards from your void; the card you draw as your turn starts, and cards returned from a mat, still come.",
    /\bdraw|\bsearch|into your hand/i,
  ),
  entry(
    "Tag",
    "Words such as Moon or Dream printed on a card, which do nothing alone: a Moon card is any card tagged Moon.",
    /\b(moon|dream|flame|water|bone|salt|key|bell|mirror|ash|thorn|eye|crown|serpent) cards?\b/i,
  ),
  entry(
    "Play more",
    "You may play that many more cards from your hand this turn (each can be spent on a flip instead).",
    /play (one|two|three) more/i,
  ),
  entry(
    "Longer path",
    "The next constellation you invoke this turn may include that many more cards on its path.",
    /longer/i,
  ),
  entry(
    "Void",
    "Each player's public pile of lost cards: destroyed, discarded and replaced cards all go to their owner's void.",
    /\bvoid\b/i,
  ),
  entry("Destroy", "Put a card from a mat into its owner's void.", /destroy/i),
  entry(
    "Discard",
    "Your opponent chooses a card from their hand and puts it into their void.",
    /discard/i,
  ),
  entry(
    "When destroyed",
    "Happens for the card's owner when an effect destroys it, whether it was face up or face down.",
    /when destroyed/i,
  ),
  entry("Return", "Put a card from a mat back into its owner's hand.", /\breturn/i),
  entry(
    "Ward",
    "A ward stops the next enemy effect that would touch that card and then breaks; a card holds one ward at most.",
    /\bward/i,
  ),
  entry(
    "Sigil",
    "A counter that adds 1 power to its card's constellation; only face-up cards take sigils, at most 3 each, and they count only while the card is face up.",
    /sigil/i,
  ),
  entry(
    "Great Work",
    "Your win condition, shown to both players from the start and checked after every action; if both are met at once, the player whose turn it is wins.",
    /^win if/i,
  ),
] as const;

/** Every keyword used on cards and in the rules, with a one-sentence definition. */
export const GLOSSARY: ReadonlyArray<GlossaryEntry> = ENTRIES.map(({ term, text }) => ({
  term,
  text,
}));

/** The glossary entries a card's text (and reversed text) uses, in glossary order. */
export const glossaryFor = (card: CardDef): ReadonlyArray<GlossaryEntry> => {
  const text = `${card.text} ${card.reversedText ?? ""}`;
  return ENTRIES.filter(
    (e) => e.match.test(text) || (e.term === "Reversed" && card.reversedText !== undefined),
  ).map(({ term, text }) => ({ term, text }));
};
