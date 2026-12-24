# @asterism/game

Pure rules engine, card pool and bots. No IO, no clock, no `Math.random`: the seeded RNG lives in `GameState.rng`. State, views and events are plain JSON. Everything is exported from `src/index.ts`.

## Core loop

```ts
import { Result } from "effect";
import {
  DEFAULT_RULES,
  PRESET_DECKS,
  createGame,
  applyAction,
  legalActions,
  viewFor,
  eventsFor,
  actingSeat,
} from "@asterism/game";

const game = createGame(DEFAULT_RULES, [PRESET_DECKS[0], PRESET_DECKS[1]], "seed"); // Result<GameState, ActionError>
const state = Result.getOrThrow(game);
const seat = actingSeat(state)!; // prompt owner, else active player; null when over
const options = legalActions(state, seat); // complete and exact; every entry is accepted
const r = applyAction(state, seat, options[0]!); // Result<{ state, events }, ActionError>
if (Result.isSuccess(r)) {
  viewFor(r.success.state, seat); // what that seat may see
  eventsFor(r.success.events, seat); // that seat's copy of the events
}
```

- Server: keep `GameState` private, send `viewFor` + `eventsFor` per seat. Decode client `Action`s with the `Action` schema.
- Client: render from `PlayerView`, look card definitions up with `getCard(defId)` (`CARDS`, `CARD_LIST`). Hidden cards have `def: null`.
- Geometry helpers take a `Board` (`{ config, mats }`), so they work on a `GameState` **or** a `PlayerView`: `sightlines`, `connections`, `constellations`, `reachablePaths(view, seat, startId)`, `activePorts`, `previewInvoke(view, seat, path)`.
- `describeEvent(event, nameOf?, you?)` gives one final log line per event, in card vocabulary. Lines about a seat start with `P1` / `P2` (turn lines read `Turn 3 · P2`) and never use a possessive of it, so names swap in with a plain replace; pass `you` (a seat) to get that seat in the second person ("You draw …", "Turn 3 · You"). Each `effect` event comes before the detail events it caused (headline, then results).
- `goalProgress(board, seat)` is `{ current, target }`; `goalCards(board, seat)` is the cards on that mat that count toward the Great Work now, in the order to light them (none for The Unmaking, which is won in a void).
- `GLOSSARY` is every keyword with a one-sentence definition (how-to-play); `glossaryFor(def)` is the subset a card's text uses (card inspector).
- `describeEffect` / `previewInvoke` use the same words as the cards.
- `canOffer(state, seat)` says whether an offering is open; `OFFERING_GAP` and `OFFERING_HAND` are its numbers.
- `stateFromView(view)` builds a plausible full state for lookahead (hidden cards become blank placeholders), so `legalActions(stateFromView(view), view.seat)` works client-side.

## Rules options

`RulesConfig` (see `schema.ts` for docs on each field). `DEFAULT_RULES` is v0 from `docs/DESIGN.md`; `makeRules({ ... })` overrides; `MAT_PRESETS` has 5×3, 4×4, 6×4, 8×4 (the default) and 8×5 (casual, the bounded stand-in for the unbounded canvas). `sigilCap` (default 3, 0 = none) caps sigils per card, `handLimit` (default 8, 0 = none) is the hand at which effects stop bringing cards, `resonance` (default 4) the path length whose last card resolves twice, `soloInvokes` (default 1) the single-card paths a turn, `mulligan` and `offering` switch those two rules. All of them decode with a default, so older saved states still load.

## Cards

`src/cards.ts` is data built with the effect DSL in `src/dsl.ts`. A card that flips or destroys a face-up enemy card also turns itself face down, so harm costs a play to reload; only a 5th+ position repeats for free. Power follows the ports: 0 on four, mostly 1 on two or three, up to 2 on a dead end. Text is hand written from the keyword vocabulary in `src/glossary.ts`; Great Work text is generated from the goal (`goalText`). `test/cards.test.ts` enforces length limits, checks that text names every op, condition and search tag the card performs, and that every keyword on a card is in the glossary. Lesser ids are `name.suit` (`wick.ember`), majors and Great Works are slugs (`comet-unbound`). `artId` is shared by suit variants.

### Great Works and preset decks

One preset per Great Work (`PRESET_DECKS`), tuned on 8×4 with Sharp on both sides:

| Deck                       | Great Work           | Target                                     | Wins |
| -------------------------- | -------------------- | ------------------------------------------ | ---- |
| `orrery` Clockwork Heavens | The Grand Orrery     | a constellation of 11+                     | 51%  |
| `choir` Lamplighters       | The Choir of Lamps   | 6+ constellations of 2+                    | 47%  |
| `moonwell` Drowned Moon    | The Moonwell         | 10+ Moon cards in one constellation        | 43%  |
| `unmaking` Ash and Salt    | The Unmaking         | 10+ cards in the opposing void             | 46%  |
| `vault` Wax and Seal       | The Sealed Vault     | 23+ sigils on face-up cards                | 55%  |
| `pilgrim` Long Road        | Pilgrim's Road       | invoke a path of 10+                       | 53%  |
| `horizon` Edge to Edge     | The Unbroken Horizon | a constellation of 10+ spans all 8 columns | 54%  |
| `winds` Four Quarters      | The Four Winds       | a constellation of 10+ holds all 4 corners | 50%  |

Over 2,688 games (48 per ordered pairing): median 11 turns per player (p10 9, p90 15, never under 7), 0.2% turn-cap draws, first player 50%, loser at 73% of their goal, 3.14 cards per path, 18% single-card paths.

Spatial DSL pieces (see `schema.ts`): `all(side, "row" | "column")` (the line through the card, same index on the enemy mat), `zone: "edge" | "corner"` on targets, the `leap(n)` condition (empty cells crossed by the step onto the card, recorded as `Frame.gap`), `fx.move(target, { slide: true })`, `fx.hexPlay(n)` (face-down plays onto the enemy mat, counted in `PlayerState.hexPlays`; the planted card stays its owner's), the `linkThrough` static, and the `corners` goal. `fx.echo()` stands for the effects of the card before it on the path (`echoedEffects`), `fx.recover()` takes a card back from the void, `CardDef.lost` is what a card does when it is destroyed, and the `behind` condition holds while the opponent has more cards on their mat.

## Scripts

- `vp run sim -- --games 50` bot-vs-bot table across all preset pairings. Flags: `--bot gentle|steady|sharp|random`, `--vs <bot>` (seat 1 uses another bot), `--rules key=value,...`, `--decks a,b`, `--focus <deck>` (only pairings with that deck), `--gw deck=greatWork`, `--goals four-winds=4x9,unmaking=14` (override Great Work targets), `--log <seed>` (print one game), `--sweep` (one summary row per mat preset and per rules option).

## Bots

`botFor(level)` with `BOT_LEVELS` (`"gentle"`, `"steady"`, `"sharp"`), easiest first; `heuristicBot` is Sharp. A bot is a pure function of its own view, the legal actions and a seed, so it never sees hidden cards.

- `src/bots/sense.ts` reads a mat into flat typed arrays and scores it: distance to the Great Work, the best path through each constellation with every "Nth+", "ends a path", leap, echo and resonance clause it would meet, wards, open ports and the hand. Harm is priced by what it would really undo. Constellations searched before come from a cache.
- `src/bots/plan.ts` plans the whole turn with a beam search over plays, flips, paths and the offering, each settled by the real engine with its prompts answered.
- Sharp keeps 8 lines and looks 7 steps ahead. Steady takes the best next step and half ignores your position. Gentle only builds: no harm, no offerings, one path of at most two cards a turn.
- Strength is measured with mirrored games (same decks and seed, seats swapped), never by eye. Wider or deeper search than Sharp's gained nothing over 448 games.

- `vp test` from the repo root.
