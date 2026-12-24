import { describe, expect, test } from "vite-plus/test";
import { Schema } from "effect";
import {
  CARD_LIST,
  CardDef,
  type CardEffect,
  GLOSSARY,
  PRESET_DECKS,
  glossaryFor,
  validateDeck,
} from "../src/index.ts";

const LIMIT = { lesser: 60, major: 140, greatWork: 120 } as const;

/** Words the text must use for each op, so text and behaviour cannot silently drift. */
const KEYWORD: Record<CardEffect["op"], RegExp> = {
  draw: /draw/i,
  search: /search/i,
  extraPlay: /play (one|two) more|play another/i,
  hexPlay: /on the enemy mat/i,
  extendPath: /longer/i,
  move: /move|slide/i,
  swap: /swap/i,
  rotate: /reverse/i,
  flip: /flip/i,
  destroy: /destroy/i,
  bounce: /return/i,
  ward: /ward/i,
  mark: /sigil/i,
  discard: /discard/i,
  recover: /from your void/i,
  echo: /repeat/i,
};

const TAROT =
  /\b(arcana|tarot|cups?|wands?|swords?|pentacles?|fool|magician|priestess|empress|emperor|hierophant|lovers|chariot|strength|hermit|wheel of fortune|justice|hanged|death|temperance|devil|tower|star|moon|sun|judgement|world)\b/i;

describe("card pool", () => {
  test("every definition decodes against the schema", () => {
    for (const c of CARD_LIST) expect(() => Schema.decodeUnknownSync(CardDef)(c)).not.toThrow();
  });

  test("text fits the character limits", () => {
    for (const c of CARD_LIST) {
      expect(c.text.length, c.id).toBeLessThanOrEqual(LIMIT[c.type]);
      if (c.reversedText) expect(c.reversedText.length, c.id).toBeLessThanOrEqual(LIMIT[c.type]);
    }
  });

  test("text names every effect it performs, in each mode", () => {
    for (const c of CARD_LIST) {
      // An echo's text says what it copies, not the condition that it must follow a card.
      const isEcho = (e: CardEffect) => e.op === "echo";
      const [main, reveal = ""] = c.text.split("Reveal:");
      for (const e of c.effects) expect(main, `${c.id} ${e.op}`).toMatch(KEYWORD[e.op]);
      for (const e of c.reveal ?? [])
        expect(reveal, `${c.id} reveal ${e.op}`).toMatch(KEYWORD[e.op]);
      expect(Boolean(c.reveal), `${c.id} reveal clause`).toBe(c.text.includes("Reveal:"));
      expect(Boolean(c.reversed), `${c.id} reversed text`).toBe(c.reversedText !== undefined);
      for (const e of c.reversed ?? [])
        expect(c.reversedText, `${c.id} reversed ${e.op}`).toMatch(KEYWORD[e.op]);
      for (const e of [...c.effects, ...(c.reveal ?? [])].filter((e) => !isEcho(e))) {
        if (e.when?.if === "endsPath") expect(c.text, c.id).toMatch(/ends a path of \d\+/i);
        if (e.when?.if === "endsPath") expect(c.text, c.id).toContain(`${e.when.n}+`);
        if (e.when?.if === "pathPosition")
          expect(c.text, c.id).toContain(
            `${e.when.n}${["th", "st", "nd", "rd"][e.when.n] ?? "th"}+ on the path`,
          );
        if (e.when?.if === "behind") expect(c.text, c.id).toContain("Behind:");
        if (e.when?.if === "leap") expect(c.text, c.id).toContain(`Leap ${e.when.n}+`);
        if (e.op === "search" && e.tag)
          expect(c.text.toLowerCase(), c.id).toContain(`${e.tag} card`);
        if ("target" in e && e.target.pick === "one" && e.target.side === "enemy")
          expect(c.text + (c.reversedText ?? ""), c.id).toMatch(/enemy/);
      }
      expect(Boolean(c.lost), `${c.id} lost clause`).toBe(c.text.includes("When destroyed:"));
      for (const e of c.lost ?? []) {
        // The engine only draws for a destroyed card: anything else would need its own support.
        expect(e.op, c.id).toBe("draw");
        expect(c.text, c.id).toMatch(/When destroyed: draw/);
      }
      for (const st of c.statics ?? [])
        expect(c.text, c.id).toMatch(st.type === "power" ? /power/ : /pass through/);
    }
  });

  test("effect kinds match their op and side", () => {
    for (const c of CARD_LIST)
      for (const e of [...c.effects, ...(c.reversed ?? []), ...(c.reveal ?? [])]) {
        const side =
          "target" in e
            ? e.target.pick === "self"
              ? "own"
              : e.target.side
            : "side" in e
              ? e.side
              : null;
        const expected =
          e.op === "ward"
            ? "guard"
            : e.op === "mark"
              ? "mark"
              : e.op === "destroy" || e.op === "discard"
                ? "harm"
                : e.op === "echo"
                  ? "shape"
                  : side === null
                    ? "gain"
                    : side === "enemy"
                      ? "harm"
                      : "shape";
        expect(e.kind, `${c.id} ${e.op}`).toBe(expected);
      }
  });

  test("shape of the pool", () => {
    const lesser = CARD_LIST.filter((c) => c.type === "lesser");
    const majors = CARD_LIST.filter((c) => c.type === "major");
    expect(lesser.length).toBeGreaterThanOrEqual(34);
    expect(majors.length).toBeGreaterThanOrEqual(9);
    expect(CARD_LIST.filter((c) => c.type === "greatWork")).toHaveLength(8);
    // Same-name lesser cards share art; majors and Great Works each have their own.
    const byName = new Map<string, Set<string>>();
    for (const c of lesser) byName.set(c.name, (byName.get(c.name) ?? new Set()).add(c.artId));
    for (const arts of byName.values()) expect(arts.size).toBe(1);
    const unique = CARD_LIST.filter((c) => c.type !== "lesser").map((c) => c.artId);
    expect(new Set(unique).size).toBe(unique.length);
    for (const c of CARD_LIST) {
      expect(c.tags.length, c.id).toBeGreaterThanOrEqual(1);
      expect(c.tags.length, c.id).toBeLessThanOrEqual(3);
      expect(c.name, c.id).not.toMatch(TAROT);
      expect(c.power).toBeLessThanOrEqual(2);
    }
  });
});

/** Keywords a new player has to look up, and the glossary entry that must explain each. */
const JARGON: ReadonlyArray<[RegExp, string]> = [
  [/\d(nd|rd|th)\+ on the path/i, "2nd+ on the path"],
  [/ends a path of/i, "Ends a path of N+"],
  [/reveal:/i, "Reveal"],
  [/revers|upright/i, "Reversed"],
  [/face[ -](down|up)/i, "Face down"],
  [/\bvoid\b/i, "Void"],
  [/\bward/i, "Ward"],
  [/sigil/i, "Sigil"],
  [/search/i, "Search"],
  [/power/i, "Power"],
  [/constellation/i, "Constellation"],
  [/invoke/i, "Invoke"],
  [/\b(your|enemy) [\w-]*\s?cards?\b|enemy card|of yours/i, "Your cards, enemy cards"],
  [/\bmove/i, "Move"],
  [/discard/i, "Discard"],
  [/play (one|two) more/i, "Play more"],
  [/\b(moon|dream|bone) card/i, "Tag"],
  [/\bleap/i, "Leap N+"],
  [/this (row|column)/i, "This row, this column"],
  [/\b(edge|corners?)\b/i, "Edge, corner"],
  [/\bslide/i, "Slide"],
  [/on the enemy mat/i, "Enemy mat play"],
  [/\bbehind:/i, "Behind"],
  [/\brepeat/i, "Repeat"],
  [/when destroyed/i, "When destroyed"],
];

describe("glossary", () => {
  test("every term is defined once, in one sentence", () => {
    const terms = GLOSSARY.map((g) => g.term);
    expect(new Set(terms).size).toBe(terms.length);
    for (const g of GLOSSARY)
      expect(g.text.replace(/\(.*?\)/g, ""), g.term).not.toMatch(/\. [A-Z]/);
    for (const [, term] of JARGON) expect(terms, term).toContain(term);
  });

  test("glossaryFor explains every keyword a card's text uses", () => {
    for (const c of CARD_LIST) {
      const text = `${c.text} ${c.reversedText ?? ""}`;
      const found = glossaryFor(c).map((g) => g.term);
      for (const [re, term] of JARGON)
        if (re.test(text)) expect(found, `${c.id}: ${term}`).toContain(term);
    }
  });
});

describe("decks", () => {
  test("every Great Work has a preset deck", () => {
    for (const gw of CARD_LIST.filter((c) => c.type === "greatWork"))
      expect(
        PRESET_DECKS.some((d) => d.greatWork === gw.id),
        gw.id,
      ).toBe(true);
  });

  test("presets are legal singleton decks", () => {
    for (const d of PRESET_DECKS) expect(validateDeck(d), d.id).toEqual([]);
  });

  test("validation catches duplicates, bad sizes and non-Great Works", () => {
    const d = PRESET_DECKS[0]!;
    expect(
      validateDeck({ ...d, cards: [...d.cards.slice(1), d.cards[0]!, d.cards[0]!] }).join(),
    ).toMatch(/duplicate/);
    expect(validateDeck({ ...d, cards: d.cards.slice(1) }).join()).toMatch(/needs 24/);
    expect(validateDeck({ ...d, greatWork: "wick.ember" }).join()).toMatch(/not a Great Work/);
  });
});
