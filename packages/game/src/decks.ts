import { CARDS } from "./cards.ts";
import type { DeckList } from "./schema.ts";

export const DECK_SIZE = 24;

const label = (id: string) => {
  const def = CARDS[id];
  return def ? `${def.name}${def.suit ? ` (${def.suit})` : ""}` : id;
};

/**
 * Problems with a deck list, empty when legal. Rules: exactly 24 lesser/major cards
 * plus one Great Work, singleton by definition id (a lesser name may appear once per suit).
 * Messages name the cards, so they can be shown to players as is.
 */
export const validateDeck = (deck: DeckList) => {
  const problems: string[] = [];
  const gw = CARDS[deck.greatWork];
  if (!gw || gw.type !== "greatWork") problems.push(`${label(deck.greatWork)} is not a Great Work`);
  if (deck.cards.length !== DECK_SIZE)
    problems.push(`needs ${DECK_SIZE} cards, has ${deck.cards.length}`);
  const seen = new Set<string>();
  for (const id of deck.cards) {
    const def = CARDS[id];
    if (!def) problems.push(`unknown card ${id}`);
    else if (def.type === "greatWork") problems.push(`${label(id)} is a Great Work`);
    if (seen.has(id))
      problems.push(`duplicate ${label(id)}: one copy per name${def?.suit ? " and suit" : ""}`);
    seen.add(id);
  }
  return problems;
};

export type PresetDeck = DeckList & {
  readonly id: string;
  readonly name: string;
  /** One-line plan. */
  readonly plan: string;
};

/** The starter decks, one per Great Work. */
export const PRESET_DECKS: ReadonlyArray<PresetDeck> = [
  {
    id: "orrery",
    name: "Clockwork Heavens",
    plan: "Wire high-port Root and Tide glue into one huge constellation, then ward it.",
    greatWork: "grand-orrery",
    cards: [
      "hedge-charm.root",
      "hedge-charm.ember",
      "hedge-charm.tide",
      "tidecall.tide",
      "tidecall.root",
      "chalk-sigil.ember",
      "mirrorglass.tide",
      "mirrorglass.veil",
      "lodestone.root",
      "dowsing-rod.root",
      "dowsing-rod.tide",
      "chalk-sigil.root",
      "shroud.tide",
      "dawnbell.veil",
      "dawnbell.root",
      "wick.ember",
      "threshold.root",
      "threshold.ember",
      "shroud.root",
      "survey-chain.veil",
      "astrolabe",
      "salt-saint",
      "ninefold-gate",
      "thousand-eyes",
    ],
  },
  {
    id: "choir",
    name: "Lamplighters",
    plan: "Pair up dead-end cards into many small constellations and shroud anything big.",
    greatWork: "choir-of-lamps",
    cards: [
      "wick.ember",
      "wick.veil",
      "threshold.veil",
      "threshold.root",
      "threshold.ember",
      "undertow.ember",
      "undertow.veil",
      "shroud.veil",
      "shroud.tide",
      "ashfall.ember",
      "ashfall.root",
      "nettle.ember",
      "hedge-charm.tide",
      "dowsing-rod.veil",
      "nettle.root",
      "dawnbell.ember",
      "dawnbell.root",
      "hedge-charm.ember",
      "salt-saint",
      "tidecall.root",
      "ninefold-gate",
      "sleeper-beneath",
      "hollow-crown",
      "comet-unbound",
    ],
  },
  {
    id: "moonwell",
    name: "Drowned Moon",
    plan: "Dowse for Moon cards and wire seven into one constellation, hiding some face down until ready.",
    greatWork: "moonwell",
    cards: [
      "wick.tide",
      "wick.veil",
      "threshold.ember",
      "dowsing-rod.tide",
      "tidecall.root",
      "weathervane.tide",
      "shroud.root",
      "hedge-charm.tide",
      "chalk-sigil.tide",
      "shroud.tide",
      "dawnbell.veil",
      "mirrorglass.tide",
      "ashfall.veil",
      "hedge-charm.root",
      "undertow.tide",
      "shroud.veil",
      "tidecall.veil",
      "threshold.root",
      "wick.ember",
      "dawnbell.root",
      "tidemother",
      "pale-lantern",
      "bone-oracle",
      "sleeper-beneath",
    ],
  },
  {
    id: "unmaking",
    name: "Ash and Salt",
    plan: "Flip enemy cards face down, then burn the face-down husks and their hand.",
    greatWork: "unmaking",
    cards: [
      "ashfall.ember",
      "ashfall.root",
      "ashfall.veil",
      "nettle.ember",
      "nettle.root",
      "shroud.veil",
      "shroud.tide",
      "shroud.root",
      "undertow.ember",
      "undertow.tide",
      "weathervane.ember",
      "threshold.ember",
      "threshold.root",
      "wick.ember",
      "wick.veil",
      "hedge-charm.ember",
      "lodestone.root",
      "dawnbell.ember",
      "weathervane.tide",
      "mirror-saint",
      "comet-unbound",
      "hollow-crown",
      "salt-saint",
      "astrolabe",
    ],
  },
  {
    id: "vault",
    name: "Wax and Seal",
    plan: "Chalk sigils onto a warded core and cap a long path with the Thousand Eyes.",
    greatWork: "sealed-vault",
    cards: [
      "chalk-sigil.root",
      "chalk-sigil.ember",
      "chalk-sigil.veil",
      "chalk-sigil.tide",
      "hedge-charm.root",
      "hedge-charm.tide",
      "hedge-charm.ember",
      "lodestone.root",
      "lodestone.tide",
      "wick.ember",
      "wick.veil",
      "threshold.root",
      "threshold.ember",
      "dawnbell.veil",
      "dawnbell.root",
      "dowsing-rod.root",
      "survey-chain.tide",
      "shroud.tide",
      "survey-chain.root",
      "thousand-eyes",
      "salt-saint",
      "tidecall.tide",
      "bone-oracle",
      "mirrorglass.tide",
    ],
  },
  {
    id: "pilgrim",
    name: "Long Road",
    plan: "Lay a long snake of one-star cards, then walk all of it with a Lodestone push.",
    greatWork: "pilgrims-road",
    cards: [
      "wick.ember",
      "wick.veil",
      "dawnbell.root",
      "dawnbell.veil",
      "mirrorglass.veil",
      "mirrorglass.tide",
      "hedge-charm.root",
      "hedge-charm.ember",
      "shroud.root",
      "ashfall.ember",
      "chalk-sigil.root",
      "chalk-sigil.tide",
      "lodestone.root",
      "lodestone.tide",
      "tidecall.root",
      "tidecall.tide",
      "weathervane.tide",
      "cartographer",
      "threshold.root",
      "threshold.ember",
      "astrolabe",
      "salt-saint",
      "mirror-saint",
      "ninefold-gate",
    ],
  },
  {
    id: "horizon",
    name: "Edge to Edge",
    plan: "String one constellation across six columns, surveying sigils as it widens.",
    greatWork: "unbroken-horizon",
    cards: [
      "survey-chain.tide",
      "survey-chain.root",
      "survey-chain.veil",
      "wick.ember",
      "wick.veil",
      "threshold.root",
      "threshold.ember",
      "tidecall.tide",
      "tidecall.root",
      "mirrorglass.tide",
      "mirrorglass.veil",
      "hedge-charm.root",
      "hedge-charm.tide",
      "chalk-sigil.root",
      "chalk-sigil.tide",
      "lodestone.root",
      "lodestone.tide",
      "dawnbell.root",
      "shroud.root",
      "shroud.tide",
      "astrolabe",
      "cartographer",
      "ninefold-gate",
      "salt-saint",
    ],
  },
];
