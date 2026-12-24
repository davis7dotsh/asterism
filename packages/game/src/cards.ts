import {
  all,
  before,
  behind,
  endsPath,
  fx,
  leap,
  one,
  pathPosition,
  perColumn,
  perRow,
  ports,
  self,
  tagCount,
} from "./dsl.ts";
import type { CardDef, CardEffect, Goal, Static, Suit, Tag } from "./schema.ts";

type Spec = {
  readonly tags: ReadonlyArray<Tag>;
  readonly ports: string;
  readonly power: number;
  readonly text: string;
  readonly effects: ReadonlyArray<CardEffect>;
  readonly reversedText?: string;
  readonly reversed?: ReadonlyArray<CardEffect>;
  readonly reveal?: ReadonlyArray<CardEffect>;
  readonly lost?: ReadonlyArray<CardEffect>;
  readonly statics?: ReadonlyArray<Static>;
};

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/^the /, "")
    .replace(/'/g, "")
    .replace(/[^a-z]+/g, "-")
    .replace(/(^-|-$)/g, "");

const build = (
  id: string,
  name: string,
  type: CardDef["type"],
  suit: Suit | null,
  artId: string,
  s: Spec,
): CardDef => ({
  id,
  name,
  type,
  suit,
  artId,
  tags: s.tags,
  ports: ports(s.ports),
  power: s.power,
  text: s.text,
  effects: s.effects,
  ...(s.reversedText !== undefined ? { reversedText: s.reversedText } : {}),
  ...(s.reversed ? { reversed: s.reversed } : {}),
  ...(s.reveal ? { reveal: s.reveal } : {}),
  ...(s.lost ? { lost: s.lost } : {}),
  ...(s.statics ? { statics: s.statics } : {}),
});

/** All suit variants of one lesser name. They share an `artId`. */
const lesser = (name: string, variants: Partial<Record<Suit, Spec>>) =>
  Object.entries(variants).map(([suit, spec]) =>
    build(`${slug(name)}.${suit}`, name, "lesser", suit as Suit, slug(name), spec as Spec),
  );

const major = (name: string, spec: Spec) =>
  build(slug(name), name, "major", null, slug(name), spec);

const greatWork = (name: string, tags: ReadonlyArray<Tag>, goal: Goal): CardDef => ({
  ...build(slug(name), name, "greatWork", null, slug(name), {
    tags,
    ports: "",
    power: 0,
    text: goalText(goal),
    effects: [],
  }),
  goal,
});

// ---------------------------------------------------------------------------
// Lesser cards
// ---------------------------------------------------------------------------

const LESSER: ReadonlyArray<CardDef> = [
  ...lesser("Wick", {
    ember: {
      tags: ["flame"],
      ports: "EW",
      power: 1,
      text: "Draw a card. 3rd+ on the path: draw two more.",
      effects: [fx.draw(1), fx.draw(2, { when: pathPosition(3) })],
    },
    tide: {
      tags: ["moon", "water"],
      ports: "NS",
      power: 1,
      text: "4th+ on the path: draw two cards.",
      effects: [fx.draw(2, { when: pathPosition(4) })],
    },
    veil: {
      tags: ["dream", "moon"],
      ports: "NE",
      power: 1,
      text: "2nd+ on the path: draw a card. Reveal: draw two cards.",
      effects: [fx.draw(1, { when: pathPosition(2) })],
      reveal: [fx.draw(2)],
    },
  }),
  ...lesser("Threshold", {
    ember: {
      tags: ["key", "flame"],
      ports: "N",
      power: 2,
      text: "2nd+ on the path: play one more, then flip this face down.",
      effects: [
        fx.extraPlay(1, { when: pathPosition(2) }),
        fx.flip("down", self, { when: pathPosition(2) }),
      ],
      reversedText: "3rd+ on the path: draw two cards.",
      reversed: [fx.draw(2, { when: pathPosition(3) })],
    },
    root: {
      tags: ["key", "bone"],
      ports: "S",
      power: 2,
      text: "2nd+ on the path: play one more, then flip this face down.",
      effects: [
        fx.extraPlay(1, { when: pathPosition(2) }),
        fx.flip("down", self, { when: pathPosition(2) }),
      ],
    },
    veil: {
      tags: ["key", "moon"],
      ports: "W",
      power: 1,
      text: "3rd+ on the path: play one more, then flip this face down.",
      effects: [
        fx.extraPlay(1, { when: pathPosition(3) }),
        fx.flip("down", self, { when: pathPosition(3) }),
      ],
    },
  }),
  ...lesser("Dowsing Rod", {
    tide: {
      tags: ["water", "moon"],
      ports: "ES",
      power: 1,
      text: "2nd+ on the path: search for a Moon card, or draw a card.",
      effects: [fx.search("moon", { orDraw: true, when: pathPosition(2) })],
    },
    veil: {
      tags: ["dream", "eye"],
      ports: "EW",
      power: 1,
      text: "2nd+ on the path: search for a Dream card, or draw a card.",
      effects: [fx.search("dream", { orDraw: true, when: pathPosition(2) })],
    },
    root: {
      tags: ["bone", "thorn"],
      ports: "NS",
      power: 1,
      text: "2nd+ on the path: search for a Bone card, or draw a card.",
      effects: [fx.search("bone", { orDraw: true, when: pathPosition(2) })],
    },
  }),
  ...lesser("Tidecall", {
    tide: {
      tags: ["water"],
      ports: "NESW",
      power: 0,
      text: "Move one of your cards within your mat.",
      effects: [fx.move(one("own"))],
    },
    root: {
      tags: ["thorn", "water"],
      ports: "ES",
      power: 1,
      text: "Move one of your cards within your mat.",
      effects: [fx.move(one("own"))],
      reversedText: "Swap two of your cards.",
      reversed: [fx.swap("own")],
    },
    veil: {
      tags: ["dream", "moon"],
      ports: "NW",
      power: 0,
      text: "Move one of your cards within your mat.",
      effects: [fx.move(one("own"))],
      reversedText: "2nd+ on the path: return an enemy card, then flip this down.",
      reversed: [
        fx.bounce(one("enemy"), { when: pathPosition(2) }),
        fx.flip("down", self, { when: pathPosition(2) }),
      ],
    },
  }),
  ...lesser("Undertow", {
    tide: {
      tags: ["water", "serpent"],
      ports: "NS",
      power: 1,
      text: "3rd+ on the path: slide an enemy card as far as it goes.",
      effects: [fx.move(one("enemy"), { slide: true, when: pathPosition(3) })],
    },
    ember: {
      tags: ["serpent", "flame"],
      ports: "EW",
      power: 1,
      text: "Ends a path of 3+: slide two enemy cards as far as they go.",
      effects: [
        fx.move(one("enemy"), { slide: true, when: endsPath(3) }),
        fx.move(one("enemy"), { slide: true, when: endsPath(3) }),
      ],
    },
    veil: {
      tags: ["moon", "water"],
      ports: "ES",
      power: 1,
      text: "3rd+ on the path: slide an enemy card as far as it goes.",
      effects: [fx.move(one("enemy"), { slide: true, when: pathPosition(3) })],
      reversedText: "Move one of your cards within your mat.",
      reversed: [fx.move(one("own"))],
    },
  }),
  ...lesser("Shroud", {
    veil: {
      tags: ["dream", "eye"],
      ports: "E",
      power: 1,
      text: "2nd+ on the path: flip an enemy card and this face down.",
      effects: [
        fx.flip("down", one("enemy", { face: "up" }), { when: pathPosition(2) }),
        fx.flip("down", self, { when: pathPosition(2) }),
      ],
      reversedText: "Flip one of your lesser cards face up and this face down.",
      reversed: [fx.flip("up", one("own", { face: "down", lesser: true })), fx.flip("down", self)],
    },
    tide: {
      tags: ["water", "eye"],
      ports: "NS",
      power: 1,
      text: "4th+ on the path: flip two enemy cards and this face down.",
      effects: [
        fx.flip("down", one("enemy", { face: "up" }), { when: pathPosition(4) }),
        fx.flip("down", one("enemy", { face: "up" }), { when: pathPosition(4) }),
        fx.flip("down", self, { when: pathPosition(4) }),
      ],
    },
    root: {
      tags: ["thorn", "moon"],
      ports: "EW",
      power: 1,
      text: "3rd+ on the path: flip an enemy card and this face down.",
      effects: [
        fx.flip("down", one("enemy", { face: "up" }), { when: pathPosition(3) }),
        fx.flip("down", self, { when: pathPosition(3) }),
      ],
    },
  }),
  ...lesser("Ashfall", {
    ember: {
      tags: ["ash", "flame"],
      ports: "NS",
      power: 1,
      text: "Ends a path of 3+: destroy an enemy card, flip this down.",
      effects: [
        fx.destroy(one("enemy"), { when: endsPath(3) }),
        fx.flip("down", self, { when: endsPath(3) }),
      ],
    },
    root: {
      tags: ["ash", "bone"],
      ports: "E",
      power: 1,
      text: "3rd+ on the path: destroy a face-down enemy card.",
      effects: [fx.destroy(one("enemy", { face: "down" }), { when: pathPosition(3) })],
    },
    veil: {
      tags: ["ash", "dream"],
      ports: "S",
      power: 1,
      text: "2nd+ on the path: draw one. Reveal: destroy an enemy card.",
      effects: [fx.draw(1, { when: pathPosition(2) })],
      reveal: [fx.destroy(one("enemy"))],
    },
  }),
  ...lesser("Hedge Charm", {
    root: {
      tags: ["thorn", "salt"],
      ports: "NESW",
      power: 0,
      text: "3rd+ on the path: ward one of your cards.",
      effects: [fx.ward(one("own"), { when: pathPosition(3) })],
    },
    tide: {
      tags: ["salt", "moon"],
      ports: "EW",
      power: 1,
      text: "3rd+ on the path: ward one of your cards and draw a card.",
      effects: [
        fx.ward(one("own"), { when: pathPosition(3) }),
        fx.draw(1, { when: pathPosition(3) }),
      ],
    },
    ember: {
      tags: ["salt", "flame"],
      ports: "NES",
      power: 1,
      text: "3rd+ on the path: ward one of your cards.",
      effects: [fx.ward(one("own"), { when: pathPosition(3) })],
    },
  }),
  ...lesser("Chalk Sigil", {
    root: {
      tags: ["bone", "salt"],
      ports: "NS",
      power: 1,
      text: "Put a sigil on one of your cards.",
      effects: [fx.mark(one("own", { face: "up" }), 1)],
      reversedText: "Put a sigil on this per Bone card in this constellation.",
      reversed: [fx.mark(self, tagCount("bone"))],
    },
    ember: {
      tags: ["ash", "eye"],
      ports: "EW",
      power: 1,
      text: "Put a sigil on this for each card before it on the path.",
      effects: [fx.mark(self, before)],
    },
    veil: {
      tags: ["dream", "eye"],
      ports: "N",
      power: 1,
      text: "Put a sigil on one of your cards. Reveal: 2 sigils on this.",
      effects: [fx.mark(one("own", { face: "up" }), 1)],
      reveal: [fx.mark(self, 2)],
    },
    tide: {
      tags: ["water", "moon"],
      ports: "ESW",
      power: 0,
      text: "Put a sigil on one of your cards.",
      effects: [fx.mark(one("own", { face: "up" }), 1)],
    },
  }),
  ...lesser("Weathervane", {
    tide: {
      tags: ["bell", "moon"],
      ports: "NE",
      power: 1,
      text: "3rd+ on the path: reverse any card, or turn it upright.",
      effects: [fx.rotate(one("any", { face: "up" }), { when: pathPosition(3) })],
    },
    ember: {
      tags: ["bell", "flame"],
      ports: "SW",
      power: 1,
      text: "3rd+ on the path: reverse an enemy card, or turn it upright.",
      effects: [fx.rotate(one("enemy", { face: "up" }), { when: pathPosition(3) })],
    },
  }),
  ...lesser("Dawnbell", {
    veil: {
      tags: ["bell", "dream", "moon"],
      ports: "NESW",
      power: 0,
      text: "Flip one of your lesser cards face up and this face down.",
      effects: [fx.flip("up", one("own", { face: "down", lesser: true })), fx.flip("down", self)],
    },
    root: {
      tags: ["bell", "bone"],
      ports: "EW",
      power: 1,
      text: "Flip one of your lesser cards face up and this face down.",
      effects: [fx.flip("up", one("own", { face: "down", lesser: true })), fx.flip("down", self)],
    },
    ember: {
      tags: ["bell", "flame"],
      ports: "N",
      power: 2,
      text: "Flip one of your lesser cards up, ward one, flip this down.",
      effects: [
        fx.flip("up", one("own", { face: "down", lesser: true })),
        fx.ward(one("own")),
        fx.flip("down", self),
      ],
    },
  }),
  ...lesser("Mirrorglass", {
    tide: {
      tags: ["mirror", "water", "moon"],
      ports: "NESW",
      power: 0,
      text: "Swap two of your cards.",
      effects: [fx.swap("own")],
    },
    veil: {
      tags: ["mirror", "dream"],
      ports: "EW",
      power: 1,
      text: "Swap two of your cards.",
      effects: [fx.swap("own")],
      reversedText: "3rd+ on the path: swap two enemy cards.",
      reversed: [fx.swap("enemy", { when: pathPosition(3) })],
    },
  }),
  ...lesser("Nettle", {
    ember: {
      tags: ["thorn", "flame"],
      ports: "NE",
      power: 0,
      text: "3rd+ on the path: opponent discards a card, flip this down.",
      effects: [
        fx.discard(1, { when: pathPosition(3) }),
        fx.flip("down", self, { when: pathPosition(3) }),
      ],
    },
    root: {
      tags: ["thorn", "serpent"],
      ports: "NS",
      power: 1,
      text: "4th+ on the path: your opponent discards a card.",
      effects: [fx.discard(1, { when: pathPosition(4) })],
    },
  }),
  ...lesser("Lodestone", {
    root: {
      tags: ["salt", "key"],
      ports: "NES",
      power: 1,
      text: "Repeat the effect of the card before this on the path.",
      effects: [fx.echo()],
    },
    tide: {
      tags: ["key", "moon"],
      ports: "EW",
      power: 0,
      text: "Repeat the effect of the card before this on the path.",
      effects: [fx.echo()],
    },
  }),
  ...lesser("Survey Chain", {
    tide: {
      tags: ["key", "water"],
      ports: "EW",
      power: 1,
      text: "Put a sigil on this per column this constellation spans.",
      effects: [fx.mark(self, perColumn)],
    },
    root: {
      tags: ["key", "thorn"],
      ports: "NS",
      power: 1,
      text: "Put a sigil on this per row this constellation spans.",
      effects: [fx.mark(self, perRow)],
    },
    veil: {
      tags: ["eye", "dream"],
      ports: "NE",
      power: 1,
      text: "3rd+ on the path: draw a card per row of this constellation.",
      effects: [fx.draw(perRow, { when: pathPosition(3) })],
    },
  }),
  ...lesser("Saltline", {
    root: {
      tags: ["salt", "thorn"],
      ports: "EW",
      power: 1,
      text: "3rd+ on the path: ward each of your cards in this row.",
      effects: [fx.ward(all("own", "row"), { when: pathPosition(3) })],
    },
    tide: {
      tags: ["salt", "water"],
      ports: "NS",
      power: 1,
      text: "3rd+ on the path: ward each of your cards in this column.",
      effects: [fx.ward(all("own", "column"), { when: pathPosition(3) })],
      reversedText: "3rd+ on the path: ward each of your cards in this row.",
      reversed: [fx.ward(all("own", "row"), { when: pathPosition(3) })],
    },
  }),
  ...lesser("Wildfire", {
    ember: {
      tags: ["flame", "ash"],
      ports: "NS",
      power: 1,
      text: "4th+ on the path: flip down enemies in this column and this.",
      effects: [
        fx.flip("down", all("enemy", "column", { face: "up" }), { when: pathPosition(4) }),
        fx.flip("down", self, { when: pathPosition(4) }),
      ],
    },
    veil: {
      tags: ["flame", "dream"],
      ports: "EW",
      power: 0,
      text: "4th+ on the path: flip down enemies in this row and this.",
      effects: [
        fx.flip("down", all("enemy", "row", { face: "up" }), { when: pathPosition(4) }),
        fx.flip("down", self, { when: pathPosition(4) }),
      ],
    },
  }),
  ...lesser("Far Lantern", {
    veil: {
      tags: ["eye", "flame"],
      ports: "EW",
      power: 0,
      text: "Leap 2+: play one more card, then flip this face down.",
      effects: [fx.extraPlay(1, { when: leap(2) }), fx.flip("down", self, { when: leap(2) })],
    },
    root: {
      tags: ["salt", "bone"],
      ports: "NS",
      power: 1,
      text: "Leap 1+: put 2 sigils on this.",
      effects: [fx.mark(self, 2, { when: leap(1) })],
    },
  }),
  ...lesser("Cairn", {
    root: {
      tags: ["bone", "salt"],
      ports: "NS",
      power: 1,
      text: "3rd+ on the path: play a card face down on the enemy mat.",
      effects: [fx.hexPlay(1, { when: pathPosition(3) })],
    },
    ember: {
      tags: ["ash", "bone"],
      ports: "EW",
      power: 1,
      text: "Ends a path of 2+: play a card face down on the enemy mat.",
      effects: [fx.hexPlay(1, { when: endsPath(2) })],
    },
  }),
  ...lesser("Plumb Line", {
    tide: {
      tags: ["water", "key"],
      ports: "NS",
      power: 1,
      text: "The next path you invoke this turn can be 2 cards longer.",
      effects: [fx.extendPath(2)],
    },
    veil: {
      tags: ["dream", "key"],
      ports: "EW",
      power: 1,
      text: "Slide one of your cards to the far end of its row or column.",
      effects: [fx.move(one("own"), { slide: true })],
      reversedText: "3rd+ on the path: slide an enemy card as far as it goes.",
      reversed: [fx.move(one("enemy"), { slide: true, when: pathPosition(3) })],
    },
  }),
  ...lesser("Cornerstone", {
    root: {
      tags: ["salt", "bone"],
      ports: "ES",
      power: 1,
      text: "Ward one of your edge cards. 3rd+ on the path: draw a card.",
      effects: [fx.ward(one("own", { zone: "edge" })), fx.draw(1, { when: pathPosition(3) })],
    },
    ember: {
      tags: ["salt", "flame"],
      ports: "NW",
      power: 0,
      text: "Ward one of your edge cards.",
      effects: [fx.ward(one("own", { zone: "edge" }))],
      reversedText: "Put a sigil on one of your corner cards.",
      reversed: [fx.mark(one("own", { face: "up", zone: "corner" }), 1)],
    },
  }),
  ...lesser("Driftwood", {
    tide: {
      tags: ["water", "bone", "moon"],
      ports: "EW",
      power: 1,
      text: "2nd+ on the path: take a card from your void into your hand.",
      effects: [fx.recover({ when: pathPosition(2) })],
    },
    root: {
      tags: ["bone", "thorn"],
      ports: "NES",
      power: 0,
      text: "2nd+ on the path: take a card from your void into your hand.",
      effects: [fx.recover({ when: pathPosition(2) })],
    },
  }),
  ...lesser("Cinder Vow", {
    ember: {
      tags: ["ash", "flame"],
      ports: "NES",
      power: 1,
      text: "2nd+ on the path: draw a card. When destroyed: draw two.",
      effects: [fx.draw(1, { when: pathPosition(2) })],
      lost: [fx.draw(2)],
    },
    veil: {
      tags: ["ash", "dream"],
      ports: "EW",
      power: 0,
      text: "Put a sigil on this. When destroyed: draw two cards.",
      effects: [fx.mark(self, 1)],
      lost: [fx.draw(2)],
    },
  }),
  ...lesser("Empty Chair", {
    veil: {
      tags: ["dream", "bell"],
      ports: "EW",
      power: 1,
      text: "Behind: play one more card, then flip this face down.",
      effects: [fx.extraPlay(1, { when: behind }), fx.flip("down", self, { when: behind })],
    },
    root: {
      tags: ["bone", "key"],
      ports: "NS",
      power: 1,
      text: "Behind: play one more card, then flip this face down.",
      effects: [fx.extraPlay(1, { when: behind }), fx.flip("down", self, { when: behind })],
    },
  }),
  ...lesser("Sickle", {
    ember: {
      tags: ["thorn", "ash"],
      ports: "EW",
      power: 1,
      text: "4th+ on the path: destroy an enemy card, flip this down.",
      effects: [
        fx.destroy(one("enemy"), { when: pathPosition(4) }),
        fx.flip("down", self, { when: pathPosition(4) }),
      ],
    },
    root: {
      tags: ["thorn", "bone"],
      ports: "NS",
      power: 1,
      text: "5th+ on the path: flip an enemy card face down.",
      effects: [fx.flip("down", one("enemy", { face: "up" }), { when: pathPosition(5) })],
    },
  }),
];

// ---------------------------------------------------------------------------
// Major cards
// ---------------------------------------------------------------------------

const MAJOR: ReadonlyArray<CardDef> = [
  major("The Astrolabe", {
    tags: ["eye", "crown"],
    ports: "NESW",
    power: 0,
    text: "Your constellations have +1 power. 3rd+ on the path: draw a card.",
    effects: [fx.draw(1, { when: pathPosition(3) })],
    statics: [{ type: "power", side: "own", n: 1 }],
  }),
  major("The Hollow Crown", {
    tags: ["crown", "bone"],
    ports: "EW",
    power: 0,
    text: "Enemy constellations have -1 power. 3rd+ on the path: reverse an enemy card, or turn it upright, then flip this face down.",
    effects: [
      fx.rotate(one("enemy", { face: "up" }), { when: pathPosition(3) }),
      fx.flip("down", self, { when: pathPosition(3) }),
    ],
    statics: [{ type: "power", side: "enemy", n: -1 }],
  }),
  major("The Comet Unbound", {
    tags: ["flame", "ash"],
    ports: "S",
    power: 1,
    text: "Ends a path of 3+: destroy an enemy card; 5+: destroy two. Then flip this face down.",
    effects: [
      fx.destroy(one("enemy"), { when: endsPath(3) }),
      fx.destroy(one("enemy"), { when: endsPath(5) }),
      fx.flip("down", self),
    ],
  }),
  major("The Ninefold Gate", {
    tags: ["key", "crown"],
    ports: "NS",
    power: 0,
    text: "Ends a path of 4+: play two more cards, then flip this face down.",
    effects: [fx.extraPlay(2, { when: endsPath(4) }), fx.flip("down", self, { when: endsPath(4) })],
  }),
  major("The Sleeper Beneath", {
    tags: ["dream", "serpent"],
    ports: "ES",
    power: 0,
    text: "5th+ on the path: flip an enemy card face down. Reveal: flip three enemy cards face down.",
    effects: [fx.flip("down", one("enemy", { face: "up" }), { when: pathPosition(5) })],
    reveal: [
      fx.flip("down", one("enemy", { face: "up" })),
      fx.flip("down", one("enemy", { face: "up" })),
      fx.flip("down", one("enemy", { face: "up" })),
    ],
  }),
  major("The Mirror Saint", {
    tags: ["mirror", "eye"],
    ports: "NS",
    power: 1,
    text: "3rd+ on the path: swap two enemy cards.",
    effects: [fx.swap("enemy", { when: pathPosition(3) })],
    reversedText: "Swap two of your cards. Draw a card.",
    reversed: [fx.swap("own"), fx.draw(1)],
  }),
  major("The Bone Oracle", {
    tags: ["bone", "eye"],
    ports: "W",
    power: 1,
    text: "Search your deck for any card and draw a card, then flip this face down.",
    effects: [fx.search(null), fx.draw(1), fx.flip("down", self)],
  }),
  major("The Thousand Eyes", {
    tags: ["eye", "salt"],
    ports: "NEW",
    power: 0,
    text: "Ends a path of 4+: put a sigil on every card in this constellation, then flip this face down.",
    effects: [
      fx.mark(all("own", "constellation"), 1, { when: endsPath(4) }),
      fx.flip("down", self, { when: endsPath(4) }),
    ],
  }),
  major("The Tidemother", {
    tags: ["water", "moon", "serpent"],
    ports: "ESW",
    power: 0,
    text: "3rd+ on the path: move an enemy card, then one of yours, each within its own mat, then flip this face down.",
    effects: [
      fx.move(one("enemy"), { when: pathPosition(3) }),
      fx.move(one("own"), { when: pathPosition(3) }),
      fx.flip("down", self, { when: pathPosition(3) }),
    ],
  }),
  major("The Salt Saint", {
    tags: ["salt", "bone"],
    ports: "NES",
    power: 1,
    text: "3rd+ on the path: ward one of your cards and destroy a face-down enemy card.",
    effects: [
      fx.ward(one("own"), { when: pathPosition(3) }),
      fx.destroy(one("enemy", { face: "down" }), { when: pathPosition(3) }),
    ],
  }),
  major("The Pale Lantern", {
    tags: ["moon", "bell", "dream"],
    ports: "NS",
    power: 0,
    text: "Flip all your face-down lesser cards face up, upright, then flip this face down.",
    effects: [
      fx.flip("up", all("own", "mat", { face: "down", lesser: true })),
      fx.flip("down", self),
    ],
  }),
  major("The Cartographer", {
    tags: ["eye", "key"],
    ports: "EW",
    power: 0,
    text: "Draw a card per column this constellation spans, then flip this face down.",
    effects: [fx.draw(perColumn), fx.flip("down", self)],
  }),
  major("The Long Watch", {
    tags: ["eye", "salt"],
    ports: "NS",
    power: 0,
    text: "3rd+ on the path: destroy each face-down enemy card in this row and column.",
    effects: [fx.destroy(all("enemy", "cross", { face: "down" }), { when: pathPosition(3) })],
  }),
  major("The Buried Road", {
    tags: ["key", "bone"],
    ports: "NESW",
    power: 0,
    text: "Your links pass through your face-down cards. Flip one of your cards face down.",
    effects: [fx.flip("down", one("own", { face: "up", excludeSelf: true }))],
    statics: [{ type: "linkThrough" }],
  }),
  major("The Corner Keeper", {
    tags: ["salt", "crown"],
    ports: "NESW",
    power: 0,
    text: "2nd+ on the path: put a sigil on each of your corner cards, then ward this.",
    effects: [
      fx.mark(all("own", "mat", { face: "up", zone: "corner" }), 1, { when: pathPosition(2) }),
      fx.ward(self, { when: pathPosition(2) }),
    ],
  }),
  major("The Ferryman", {
    tags: ["water", "bone"],
    ports: "EW",
    power: 1,
    text: "2nd+ on the path: take a card from your void into your hand and play one more card, then flip this face down.",
    effects: [
      fx.recover({ when: pathPosition(2) }),
      fx.extraPlay(1, { when: pathPosition(2) }),
      fx.flip("down", self, { when: pathPosition(2) }),
    ],
  }),
  major("The Eclipse", {
    tags: ["moon", "crown"],
    ports: "NESW",
    power: 0,
    text: "Ends a path of 5+: flip two enemy cards in this row or column face down, then flip this face down.",
    effects: [
      fx.flip("down", one("enemy", { face: "up", scope: "cross" }), { when: endsPath(5) }),
      fx.flip("down", one("enemy", { face: "up", scope: "cross" }), { when: endsPath(5) }),
      fx.flip("down", self, { when: endsPath(5) }),
    ],
  }),
];

// ---------------------------------------------------------------------------
// Great Works
// ---------------------------------------------------------------------------

/** Great Work text, written from its goal so the numbers can never drift from the rules. */
export const goalText = (goal: Goal) => {
  switch (goal.type) {
    case "constellationSize":
      return `Win if you have a constellation of ${goal.n}+ cards.`;
    case "constellationCount":
      return `Win if you have ${goal.n}+ constellations of ${goal.size}+ cards each.`;
    case "constellationTag": {
      const tag = goal.tag[0]!.toUpperCase() + goal.tag.slice(1);
      return `Win if one of your constellations has ${goal.n}+ ${tag} cards.`;
    }
    case "opponentVoid":
      return `Win if your opponent's void holds ${goal.n}+ cards.`;
    case "pathLength":
      return `Win if you invoke a path of ${goal.n}+ cards.`;
    case "sigils":
      return `Win if your face-up cards hold ${goal.n}+ sigils in total.`;
    case "constellationColumns":
      return `Win if a constellation of ${goal.size}+ cards spans all ${goal.n} columns.`;
    case "corners":
      return `Win if a constellation of ${goal.size}+ cards holds all ${goal.n} corners.`;
  }
};

const GREAT_WORKS: ReadonlyArray<CardDef> = [
  greatWork("The Grand Orrery", ["crown", "eye"], { type: "constellationSize", n: 11 }),
  greatWork("The Choir of Lamps", ["bell", "flame"], {
    type: "constellationCount",
    n: 3,
    size: 4,
  }),
  greatWork("The Moonwell", ["moon", "water"], { type: "constellationTag", n: 9, tag: "moon" }),
  greatWork("The Unmaking", ["ash", "bone"], { type: "opponentVoid", n: 10 }),
  greatWork("Pilgrim's Road", ["key", "salt"], { type: "pathLength", n: 10 }),
  greatWork("The Sealed Vault", ["salt", "eye"], { type: "sigils", n: 22 }),
  greatWork("The Four Winds", ["bell", "crown"], { type: "corners", n: 4, size: 10 }),
  greatWork("The Unbroken Horizon", ["eye", "bell"], {
    type: "constellationColumns",
    n: 8,
    size: 10,
  }),
];

/** Every card definition, keyed by id. */
export const CARDS: Readonly<Record<string, CardDef>> = Object.fromEntries(
  [...LESSER, ...MAJOR, ...GREAT_WORKS].map((c) => [c.id, c]),
);

/** All card definitions in pool order. */
export const CARD_LIST: ReadonlyArray<CardDef> = [...LESSER, ...MAJOR, ...GREAT_WORKS];

/** Placeholder definition for cards whose identity is hidden. */
export const UNKNOWN_CARD: CardDef = {
  id: "?",
  name: "Unknown",
  type: "lesser",
  suit: null,
  artId: "unknown",
  tags: [],
  ports: [],
  power: 0,
  text: "",
  effects: [],
};

/** Look up a definition. Unknown ids (hidden cards) resolve to a blank placeholder. */
export const getCard = (id: string | null) => (id !== null && CARDS[id]) || UNKNOWN_CARD;
