import { Option, Result, Schema } from "effect";
import { CARDS, DECK_SIZE, PRESET_DECKS, validateDeck } from "@asterism/game";
import { type DeckChoice, resolveDeck } from "@asterism/protocol";

/** A deck built in the deck builder, kept in this browser. */
export const SavedDeck = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  greatWork: Schema.String,
  cards: Schema.Array(Schema.String),
});
export type SavedDeck = typeof SavedDeck.Type;

const KEY = "asterism:decks";
const decode = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Array(SavedDeck)));

export const loadDecks = (): ReadonlyArray<SavedDeck> => {
  const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(KEY);
  return raw ? Option.getOrElse(decode(raw), () => []) : [];
};

export const saveDecks = (decks: ReadonlyArray<SavedDeck>) =>
  localStorage.setItem(KEY, JSON.stringify(decks));

/** A deck pick in the lobby is a preset id, or `custom:<id>` for a built deck. */
export const CUSTOM = "custom:";
export const customId = (pick: string) =>
  pick.startsWith(CUSTOM) ? pick.slice(CUSTOM.length) : null;

/** Problems with a built deck, worded by the engine; empty when it can be played. */
export const deckProblems = (d: Pick<SavedDeck, "greatWork" | "cards">) =>
  validateDeck({ greatWork: d.greatWork, cards: d.cards });

export const isPlayable = (d: Pick<SavedDeck, "greatWork" | "cards">) =>
  d.cards.length === DECK_SIZE && deckProblems(d).length === 0;

/**
 * What a seat submits for a lobby pick, or why that pick cannot be played. Never a different
 * deck: an unfinished, broken or missing built deck is a failure the lobby must show.
 */
export const deckChoice = (
  pick: string,
  greatWork: string | null,
): Result.Result<DeckChoice, string> => {
  const id = customId(pick);
  if (id !== null) {
    const built = loadDecks().find((d) => d.id === id);
    if (!built) return Result.fail("That deck is no longer in this browser. Pick another.");
    const problems = deckProblems(built);
    if (built.cards.length !== DECK_SIZE)
      return Result.fail(
        `${built.name} is unfinished (${built.cards.length} of ${DECK_SIZE} cards). Finish it or pick another deck.`,
      );
    if (problems.length > 0) return Result.fail(`${built.name} can't be played: ${problems[0]}`);
    return Result.succeed({ custom: { greatWork: built.greatWork, cards: [...built.cards] } });
  }
  const preset = PRESET_DECKS.find((d) => d.id === pick);
  if (!preset) return Result.fail("Pick a deck.");
  return Result.succeed({ preset: preset.id, ...(greatWork ? { greatWork } : {}) });
};

/** The full list for a pick, for practice games, or why it cannot be played. */
export const deckListOf = (pick: string, greatWork: string | null) =>
  Result.flatMap(deckChoice(pick, greatWork), (c) =>
    Result.mapError(resolveDeck(c), (e) => e.message),
  );

export const newDeckId = () => Math.random().toString(36).slice(2, 9);

/** A pick's name, Great Work and cards, playable or not; null when there is no such deck. */
export const deckOf = (pick: string, greatWork: string | null) => {
  const id = customId(pick);
  if (id !== null) return loadDecks().find((d) => d.id === id) ?? null;
  const preset = PRESET_DECKS.find((d) => d.id === pick);
  return preset ? { ...preset, greatWork: greatWork ?? preset.greatWork } : null;
};

/** The cards a deck is known by: its majors, then lesser cards when it has too few. */
export const showpieces = (cards: ReadonlyArray<string>, n: number) => {
  const major = (id: string) => CARDS[id]?.type === "major";
  return [...cards.filter(major), ...cards.filter((id) => !major(id))].slice(0, n);
};

/** Sort key for a card in a list: majors first, then name, then suit. */
export const cardOrder = (a: string, b: string) => {
  const x = CARDS[a];
  const y = CARDS[b];
  if (!x || !y) return a.localeCompare(b);
  if (x.type !== y.type) return x.type === "major" ? -1 : 1;
  return x.name.localeCompare(y.name) || (x.suit ?? "").localeCompare(y.suit ?? "");
};

/** How each preset plays, in one plain sentence. The lobby follows it with the win condition. */
export const PRESET_PLAYS: Readonly<Record<string, string>> = {
  orrery: "Link everything into one huge constellation, then ward it.",
  choir: "Build several separate constellations and flip their big cards face down.",
  moonwell: "Search out Moon cards and link them up, hiding some face down until you are ready.",
  unmaking: "Flip their cards face down, then destroy them and burn their hand.",
  vault: "Pile sigils onto a warded core of cards.",
  pilgrim: "Lay one long winding line of cards, then invoke its whole length.",
  horizon: "Stretch one constellation across the mat, using long links over empty cells.",
  winds: "Claim the corners early, then link them through the middle.",
};
