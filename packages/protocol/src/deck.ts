import { type DeckList, PRESET_DECKS, validateDeck } from "@asterism/game";
import { Result } from "effect";
import { type DeckChoice, type RoomError, roomError } from "./schema.ts";

/**
 * The full list a `DeckChoice` stands for, validated with the engine's `validateDeck`.
 * Fails with `BadDeck` (unknown preset, or the list's problems joined with "; ").
 * The server uses this on every create/join/setDeck; clients can use it to check first.
 */
export const resolveDeck = (choice: DeckChoice): Result.Result<DeckList, RoomError> => {
  const deck = (() => {
    if ("custom" in choice) return choice.custom;
    const preset = PRESET_DECKS.find((d) => d.id === choice.preset);
    return preset && { greatWork: choice.greatWork ?? preset.greatWork, cards: preset.cards };
  })();
  if (!deck)
    return Result.fail(
      roomError(
        "BadDeck",
        `Unknown preset deck. Presets: ${PRESET_DECKS.map((d) => d.id).join(", ")}`,
      ),
    );
  const problems = validateDeck(deck);
  return problems.length > 0
    ? Result.fail(roomError("BadDeck", problems.join("; ")))
    : Result.succeed(deck);
};
