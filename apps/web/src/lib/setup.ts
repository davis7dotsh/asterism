import { Option, Schema } from "effect";
import {
  BOT_LEVELS,
  type BotLevel,
  CARD_LIST,
  DEFAULT_RULES,
  GameEvent,
  GameState,
  RulesConfig,
  DeckList as DeckListSchema,
  Seat,
} from "@asterism/game";

export const GREAT_WORKS = CARD_LIST.filter((c) => c.type === "greatWork");

export const PracticeSetup = Schema.Struct({
  rules: RulesConfig,
  decks: Schema.Tuple([DeckListSchema, DeckListSchema]),
  seat: Seat,
  name: Schema.String,
  /** How well the bot plays. Absent in games saved before there was a choice. */
  level: Schema.optionalKey(Schema.Literals(BOT_LEVELS)),
});
export type PracticeSetup = typeof PracticeSetup.Type;

export const SavedPractice = Schema.Struct({
  setup: PracticeSetup,
  state: GameState,
  /** Your redacted events so far, to rebuild the log on resume. */
  history: Schema.optionalKey(Schema.Array(GameEvent)),
});
export const decodeSavedPractice = Schema.decodeUnknownOption(Schema.fromJsonString(SavedPractice));

const decodeRules = Schema.decodeUnknownOption(RulesConfig);

type RuleKey = keyof RulesConfig;
const RULE_KEYS = Object.keys(DEFAULT_RULES) as RuleKey[];

/** Only the rules that differ from v0, as URL params. */
export const rulesToParams = (rules: RulesConfig, params = new URLSearchParams()) => {
  for (const k of RULE_KEYS) if (rules[k] !== DEFAULT_RULES[k]) params.set(k, String(rules[k]));
  return params;
};

/** Rules from URL params on top of v0. Invalid values fall back to v0. */
export const rulesFromParams = (params: { get(key: string): string | null }) => {
  const raw: Record<string, unknown> = { ...DEFAULT_RULES };
  for (const k of RULE_KEYS) {
    const v = params.get(k);
    if (v === null) continue;
    const base = DEFAULT_RULES[k];
    raw[k] = typeof base === "number" ? Number(v) : typeof base === "boolean" ? v === "true" : v;
  }
  return Option.getOrElse(decodeRules(raw), () => DEFAULT_RULES);
};

export type PracticeParams = {
  readonly deck: string;
  readonly vs: string;
  readonly gw: string | null;
  readonly rules: RulesConfig;
  readonly bot?: BotLevel | undefined;
};

/** The practice bot's levels, as they are offered. */
export const BOT_OPTIONS = BOT_LEVELS.map((value) => ({
  value,
  label: value.charAt(0).toUpperCase() + value.slice(1),
}));
export const botLabel = (level: BotLevel) =>
  BOT_OPTIONS.find((o) => o.value === level)?.label ?? level;
/** A level from a URL or storage; undefined when there is none or it is not one of ours. */
export const botLevel = (raw: string | null) => BOT_LEVELS.find((l) => l === raw);

export const practiceHref = (p: PracticeParams) => {
  const params = rulesToParams(p.rules);
  params.set("deck", p.deck);
  params.set("vs", p.vs);
  if (p.gw) params.set("gw", p.gw);
  if (p.bot) params.set("bot", p.bot);
  return `/practice?${params}`;
};
