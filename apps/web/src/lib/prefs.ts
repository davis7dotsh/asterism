import { type BotLevel, DEFAULT_RULES, type RulesConfig } from "@asterism/game";
import { botLevel, rulesFromParams, rulesToParams } from "./setup.ts";

const has = () => typeof localStorage !== "undefined";
const get = (k: string) => (has() ? localStorage.getItem(k) : null);
const set = (k: string, v: string) => has() && localStorage.setItem(k, v);

export const loadName = () => get("asterism:name") ?? "";
export const saveName = (name: string) => set("asterism:name", name.trim().slice(0, 32));

/** Deck, Great Work and rules last chosen in the lobby (or applied from the Design Lab). */
export const loadSetup = () => ({
  deck: get("asterism:deck") ?? "orrery",
  greatWork: get("asterism:gw") || null,
  vs: get("asterism:vs") ?? "choir",
  rules: (() => {
    const raw = get("asterism:rules");
    return raw === null ? DEFAULT_RULES : rulesFromParams(new URLSearchParams(raw));
  })(),
});

/** The practice bot's level, when one has been picked here. */
export const loadBot = () => botLevel(get("asterism:bot"));
export const saveBot = (level: BotLevel) => set("asterism:bot", level);

export const saveSetup = (s: {
  deck: string;
  greatWork: string | null;
  vs: string;
  rules: RulesConfig;
}) => {
  set("asterism:deck", s.deck);
  set("asterism:gw", s.greatWork ?? "");
  set("asterism:vs", s.vs);
  set("asterism:rules", rulesToParams(s.rules).toString());
};
