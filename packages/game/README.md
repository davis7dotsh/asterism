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
- `GLOSSARY` is every keyword with a one-sentence definition (how-to-play); `glossaryFor(def)` is the subset a card's text uses (card inspector).
- `describeEffect` / `previewInvoke` use the same words as the cards.
- `stateFromView(view)` builds a plausible full state for lookahead (hidden cards become blank placeholders), so `legalActions(stateFromView(view), view.seat)` works client-side.

## Rules options

`RulesConfig` (see `schema.ts` for docs on each field). `DEFAULT_RULES` is v0 from `docs/DESIGN.md`; `makeRules({ ... })` overrides; `MAT_PRESETS` has 5×3, 4×4, 6×4, 8×4 (the default) and 8×5 (casual, the bounded stand-in for the unbounded canvas). `sigilCap` (default 3, 0 = none) caps sigils per card; it decodes with a default so older saved states still load.

## Cards

`src/cards.ts` is data built with the effect DSL in `src/dsl.ts`. Text is hand written from the keyword vocabulary in `src/glossary.ts`; Great Work text is generated from the goal (`goalText`). `test/cards.test.ts` enforces length limits, checks that text names every op, condition and search tag the card performs, and that every keyword on a card is in the glossary. Lesser ids are `name.suit` (`wick.ember`), majors and Great Works are slugs (`comet-unbound`). `artId` is shared by suit variants.

### Great Works and preset decks

One preset per Great Work (`PRESET_DECKS`), tuned on 8×4 with `vp run sim -- --games 12`:

| Deck                       | Great Work           | Target                                      |
| -------------------------- | -------------------- | ------------------------------------------- |
| `orrery` Clockwork Heavens | The Grand Orrery     | a constellation of 10+                      |
| `choir` Lamplighters       | The Choir of Lamps   | 6+ constellations of 2+                     |
| `moonwell` Drowned Moon    | The Moonwell         | 9+ Moon cards in one constellation          |
| `unmaking` Ash and Salt    | The Unmaking         | 13+ cards in the opposing void              |
| `vault` Wax and Seal       | The Sealed Vault     | 15+ sigils on face-up cards                 |
| `pilgrim` Long Road        | Pilgrim's Road       | invoke a path of 9+                         |
| `horizon` Edge to Edge     | The Unbroken Horizon | one constellation spans 7+ columns          |
| `winds` Four Quarters      | The Four Winds       | one constellation of 9+ holds all 4 corners |

Spatial DSL pieces (see `schema.ts`): `all(side, "row" | "column")` (the line through the card, same index on the enemy mat), `zone: "edge" | "corner"` on targets, the `leap(n)` condition (empty cells crossed by the step onto the card, recorded as `Frame.gap`), `fx.move(target, { slide: true })`, `fx.hexPlay(n)` (face-down plays onto the enemy mat, counted in `PlayerState.hexPlays`; the planted card stays its owner's), the `linkThrough` static, and the `corners` goal.

## Scripts

- `vp run sim -- --games 50` bot-vs-bot table across all preset pairings. Flags: `--bot random|rush`, `--vs <bot>` (seat 1 uses another bot; `rush` only builds its own Great Work), `--rules key=value,...`, `--decks a,b`, `--focus <deck>` (only pairings with that deck), `--gw deck=greatWork`, `--goals four-winds=4x9,unmaking=14` (override Great Work targets), `--log <seed>` (print one game), `--sweep` (one summary row per mat preset and per rules option).

## Bots

`heuristicBot` is the practice opponent: greedy one-step lookahead on `stateFromView`, so it never sees hidden cards. `createHeuristicBot({ threat })` builds variants (`threat: 0` is a pure rush). Every candidate it considers spends a play, a flip or a constellation, so a turn always ends.

- `vp test` from the repo root.
