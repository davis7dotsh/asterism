import {
  GLOSSARY,
  type CardDef,
  type GlossaryEntry,
  OFFERING_HAND,
  type RulesConfig,
  glossaryFor,
} from "@asterism/game";
import { cap, terms } from "#lib/terms.svelte.ts";

/**
 * The engine's glossary speaks v0 rules and v0 names. These rewrite the entries a rules
 * variant changes, so every definition on screen matches the rules actually in play.
 */
const variant = (term: string, text: string, r: RulesConfig) => {
  switch (term) {
    case "Power":
      return r.pathLength === "jumps"
        ? text
        : "A constellation's power is its cards' stars plus their sigils and any modifiers, never below 0, and a path through it may hold that many cards (power 2 reaches 2 cards, power 0 reaches none).";
    case "Invoke":
      return r.resolution === "path"
        ? r.soloInvokes > 0
          ? text
          : text.replace(/; only one path a turn[^.]*/, "")
        : "Once per turn per constellation, trace a path through its connected cards from any start to any end, no card twice; only the last card resolves, its numbers raised by half the other cards on the path (rounded down).";
    case "Offering":
      return text.replace(/\.$/, `; you need ${OFFERING_HAND} cards in hand.`);
    case "Resonance":
      return text.replace("4 or more", `${r.resonance} or more`);
    case "Reversed":
      return r.reversed === "rotate"
        ? text
        : "Played upside down: its ports stay where they are printed and it uses its reversed effect if it has one; you choose when you play or flip it, and “reverse” or “turn upright” switches a face-up card.";
    case "Flip":
      return r.flipCost === "play"
        ? text
        : "Turn a card face up or face down; effects flip cards face up upright, your one free flip each turn lets you choose, and only your own cards can be flipped face up.";
    case "Play more":
      return r.flipCost === "play"
        ? text
        : "You may play that many more cards from your hand this turn.";
    case "Sigil":
      return r.sigilCap === 3
        ? text
        : r.sigilCap === 0
          ? "A counter that adds 1 power to its card's constellation; only face-up cards take sigils, with no limit per card, and they count only while the card is face up."
          : text.replace("at most 3 each", `at most ${r.sigilCap} each`);
    default:
      return text;
  }
};

/** A word on the cards and in the filters that the engine's glossary does not explain. */
const LESSER: GlossaryEntry = {
  term: "Lesser card",
  text: "A card with a suit: every card in a deck that is not a major.",
};

/** v0 names replaced with this browser's picks from the Design Lab. */
export const named = (s: string) =>
  s
    .replaceAll("Great Work", terms.greatWork)
    .replace(/\bconstellation/g, terms.constellation)
    .replace(/\bConstellation/g, cap(terms.constellation))
    .replace(/\bfocus\b/g, terms.focus);

/** Whether these rules have the thing a term names. */
const exists = (term: string, r: RulesConfig) =>
  term === "Resonance" ? r.resonance > 0 : term === "Offering" ? r.offering : true;

/** Every keyword, worded for these rules. */
export const glossary = (rules: RulesConfig) =>
  GLOSSARY.flatMap((g) => (g.term === "Great Work" ? [LESSER, g] : [g]))
    .filter((g) => exists(g.term, rules))
    .map((g) => ({
      term: named(g.term),
      text: named(variant(g.term, g.text, rules)),
    }));

/** The keywords one card's text uses, worded for these rules. */
export const glossaryOf = (def: CardDef, rules: RulesConfig) =>
  [
    ...glossaryFor(def),
    ...(/lesser card/i.test(`${def.text} ${def.reversedText}`) ? [LESSER] : []),
  ].map((g) => ({
    term: named(g.term),
    text: named(variant(g.term, g.text, rules)),
  }));

/** One keyword's definition, for a tooltip or an in-place note. */
export const define = (term: string, rules: RulesConfig) => {
  const g = GLOSSARY.find((x) => x.term === term);
  return g ? named(variant(g.term, g.text, rules)) : "";
};
