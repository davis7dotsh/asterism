/**
 * Asterism rules engine. Pure, deterministic, JSON state.
 *
 * - `createGame` → `GameState`; `applyAction` → new state + events, or an `ActionError` value.
 * - `legalActions` enumerates every legal action; `viewFor` / `eventsFor` redact hidden info.
 * - Geometry helpers work on a `GameState` or a `PlayerView` alike.
 */
export * from "./schema.ts";
export { DEFAULT_RULES, MAT_PRESETS, OFFERING_GAP, OFFERING_HAND, makeRules } from "./config.ts";
export { CARDS, CARD_LIST, UNKNOWN_CARD, getCard } from "./cards.ts";
export { DECK_SIZE, PRESET_DECKS, type PresetDeck, validateDeck } from "./decks.ts";
export {
  actingSeat,
  applyAction,
  canOffer,
  effectsOf,
  isBehind,
  createGame,
  legalActions,
} from "./engine.ts";
export { describeEvent } from "./log.ts";
export { GLOSSARY, type GlossaryEntry, glossaryFor } from "./glossary.ts";
export { eventsFor, stateFromView, viewFor } from "./view.ts";
export { type CardPreview, type EffectPreview, describeEffect, previewInvoke } from "./preview.ts";
export { goalCards, goalMet, goalOf, goalProgress, goalTextOn } from "./goals.ts";
export {
  type Board,
  type BoardWithBonus,
  type Constellation,
  type Sightline,
  activePorts,
  cellIndex,
  connections,
  constellations,
  indexCell,
  isConnectedPath,
  locate,
  longestPath,
  other,
  pathsFrom,
  reachOf,
  reachablePaths,
  resonates,
  soloAllowed,
  sightlines,
} from "./geometry.ts";
export {
  BOT_LEVELS,
  type Bot,
  type BotLevel,
  botFor,
  heuristicBot,
  randomBot,
} from "./bots/index.ts";
