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
    plan: "Wire wide connectors and bright dead ends into one huge constellation, and mend whatever is cut.",
    greatWork: "grand-orrery",
    cards: [
      "hedge-charm.root",
      "hedge-charm.ember",
      "hedge-charm.tide",
      "tidecall.tide",
      "tidecall.root",
      "mirrorglass.tide",
      "lodestone.root",
      "dawnbell.veil",
      "dawnbell.root",
      "cinder-vow.ember",
      "saltline.root",
      "wick.ember",
      "shroud.root",
      "shroud.tide",
      "sickle.root",
      "mirrorglass.veil",
      "threshold.root",
      "threshold.ember",
      "survey-chain.veil",
      "ninefold-gate",
      "chalk-sigil.root",
      "astrolabe",
      "salt-saint",
      "eclipse",
    ],
  },
  {
    id: "choir",
    name: "Lamplighters",
    plan: "Light many small constellations, and unsettle anything large across the table.",
    greatWork: "choir-of-lamps",
    cards: [
      "wick.ember",
      "wick.veil",
      "threshold.ember",
      "threshold.root",
      "mirror-saint",
      "shroud.veil",
      "tidecall.veil",
      "tidecall.root",
      "plumb-line.veil",
      "ashfall.veil",
      "ashfall.ember",
      "dawnbell.ember",
      "driftwood.tide",
      "empty-chair.veil",
      "empty-chair.root",
      "dawnbell.root",
      "cornerstone.root",
      "hedge-charm.ember",
      "cairn.ember",
      "saltline.root",
      "comet-unbound",
      "ferryman",
      "bone-oracle",
      "sleeper-beneath",
    ],
  },
  {
    id: "moonwell",
    name: "Drowned Moon",
    plan: "Search out Moon cards, wire them into one constellation, and let the Tidemother pull theirs apart.",
    greatWork: "moonwell",
    cards: [
      "wick.tide",
      "wick.veil",
      "threshold.veil",
      "dowsing-rod.tide",
      "tidecall.veil",
      "undertow.veil",
      "shroud.root",
      "hedge-charm.tide",
      "chalk-sigil.tide",
      "weathervane.tide",
      "dawnbell.veil",
      "mirrorglass.tide",
      "lodestone.tide",
      "driftwood.tide",
      "saltline.tide",
      "shroud.tide",
      "wick.ember",
      "threshold.root",
      "hedge-charm.ember",
      "bone-oracle",
      "tidemother",
      "pale-lantern",
      "eclipse",
      "hedge-charm.root",
    ],
  },
  {
    id: "unmaking",
    name: "Ash and Salt",
    plan: "Flip enemy cards face down, burn what lies face down, and wear away their hand.",
    greatWork: "unmaking",
    cards: [
      "ashfall.ember",
      "ashfall.root",
      "ashfall.veil",
      "nettle.ember",
      "nettle.root",
      "shroud.veil",
      "shroud.root",
      "sickle.ember",
      "sickle.root",
      "long-watch",
      "weathervane.ember",
      "threshold.ember",
      "threshold.root",
      "wick.ember",
      "cinder-vow.ember",
      "lodestone.root",
      "dawnbell.ember",
      "hedge-charm.ember",
      "shroud.tide",
      "cairn.root",
      "astrolabe",
      "salt-saint",
      "hollow-crown",
      "mirror-saint",
    ],
  },
  {
    id: "vault",
    name: "Wax and Seal",
    plan: "Chalk sigils onto a warded core, then end a long path on the Thousand Eyes.",
    greatWork: "sealed-vault",
    cards: [
      "chalk-sigil.root",
      "chalk-sigil.ember",
      "chalk-sigil.veil",
      "chalk-sigil.tide",
      "survey-chain.tide",
      "survey-chain.root",
      "far-lantern.root",
      "cinder-vow.veil",
      "cornerstone.ember",
      "hedge-charm.root",
      "hedge-charm.tide",
      "saltline.root",
      "lodestone.root",
      "lodestone.tide",
      "wick.ember",
      "threshold.root",
      "dawnbell.veil",
      "dawnbell.ember",
      "shroud.tide",
      "shroud.root",
      "sickle.ember",
      "thousand-eyes",
      "corner-keeper",
      "salt-saint",
    ],
  },
  {
    id: "pilgrim",
    name: "Long Road",
    plan: "Lay one long snake of starred cards, and walk all of it in a single turn.",
    greatWork: "pilgrims-road",
    cards: [
      "wick.ember",
      "dawnbell.root",
      "cornerstone.root",
      "mirrorglass.tide",
      "shroud.root",
      "ashfall.ember",
      "hedge-charm.tide",
      "saltline.root",
      "sickle.root",
      "hedge-charm.root",
      "hedge-charm.ember",
      "lodestone.root",
      "tidecall.tide",
      "tidecall.root",
      "shroud.tide",
      "mirrorglass.veil",
      "cinder-vow.veil",
      "threshold.ember",
      "dawnbell.veil",
      "plumb-line.tide",
      "astrolabe",
      "salt-saint",
      "mirror-saint",
      "ferryman",
    ],
  },
  {
    id: "horizon",
    name: "Edge to Edge",
    plan: "String one constellation from edge to edge, and turn down whatever faces it.",
    greatWork: "unbroken-horizon",
    cards: [
      "survey-chain.tide",
      "survey-chain.veil",
      "wick.ember",
      "dawnbell.root",
      "tidecall.tide",
      "plumb-line.veil",
      "mirrorglass.tide",
      "mirrorglass.veil",
      "wildfire.veil",
      "hedge-charm.root",
      "hedge-charm.tide",
      "saltline.root",
      "chalk-sigil.ember",
      "lodestone.tide",
      "far-lantern.veil",
      "shroud.root",
      "driftwood.tide",
      "undertow.ember",
      "sickle.ember",
      "threshold.veil",
      "threshold.root",
      "survey-chain.root",
      "cartographer",
      "eclipse",
    ],
  },
  {
    id: "winds",
    name: "Four Quarters",
    plan: "Grow one constellation into all four corners, sliding cards out to the edge.",
    greatWork: "four-winds",
    cards: [
      "plumb-line.tide",
      "plumb-line.veil",
      "cornerstone.root",
      "cornerstone.ember",
      "far-lantern.veil",
      "far-lantern.root",
      "saltline.tide",
      "hedge-charm.root",
      "hedge-charm.ember",
      "tidecall.tide",
      "tidecall.root",
      "tidecall.veil",
      "mirrorglass.tide",
      "dawnbell.veil",
      "chalk-sigil.tide",
      "threshold.root",
      "weathervane.ember",
      "lodestone.root",
      "cinder-vow.ember",
      "sickle.root",
      "shroud.root",
      "buried-road",
      "corner-keeper",
      "ferryman",
    ],
  },
];
