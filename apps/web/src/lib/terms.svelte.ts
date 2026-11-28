import { Option, Schema } from "effect";

/**
 * The open names (game title, win-condition card type, connected group, invoke token) as this
 * browser picked them in the Design Lab. Every UI string that names one of them reads from
 * here, so a pick renames it across the site.
 */
const NAMES = {
  gameName: {
    asterism: "Asterism",
    orrery: "Orrery",
    sigilwork: "Sigilwork",
    spread: "The Spread",
  },
  gwName: { greatWork: "Great Work", magnumOpus: "Magnum Opus", oath: "Oath", working: "Working" },
  groupName: {
    constellation: "constellation",
    circle: "circle",
    chain: "chain",
    working: "working",
  },
  focusName: { focus: "focus", lantern: "lantern", eye: "eye" },
} as const;

/** Lab question ids that rename something. */
export const NAMING_QUESTIONS = Object.keys(NAMES) as ReadonlyArray<keyof typeof NAMES>;

const Stored = Schema.fromJsonString(
  Schema.Struct({ picks: Schema.Record(Schema.String, Schema.String) }),
);
const decode = Schema.decodeUnknownOption(Stored);

const pick = <K extends keyof typeof NAMES>(picks: Record<string, string>, k: K) => {
  const table: Record<string, string> = NAMES[k];
  const id = picks[k];
  return (id && table[id]) || Object.values(table)[0]!;
};

const read = () => {
  const raw = typeof localStorage === "undefined" ? null : localStorage.getItem("asterism:lab");
  const picks = raw
    ? Option.match(decode(raw), { onNone: () => ({}), onSome: (s) => s.picks })
    : {};
  return {
    game: pick(picks, "gameName"),
    greatWork: pick(picks, "gwName"),
    constellation: pick(picks, "groupName"),
    focus: pick(picks, "focusName"),
  };
};

export const terms = $state(read());

/** Re-read after the Lab saves a pick. */
export const refreshTerms = () => Object.assign(terms, read());

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const plural = (s: string, n: number) => (n === 1 ? s : s.endsWith("s") ? s : `${s}s`);
