# Game design brief (v0)

Source of truth for intent is a recorded conversation with Jamie, the designer (the transcript is kept out of the repository). This file turns it into buildable v0 rules. Anything marked **OPEN** was left undecided in the conversation: v0 picks a default, the alternatives are real `RulesConfig` / `LookConfig` options, and the Design Lab view (`/lab`) presents them side by side.

Working title: **Asterism** (OPEN).

## What the designer said (hard constraints)

- Cards are small, atomic, individually weak. Laid out together they empower each other into larger engines.
- Every card stays on the table once played. Permanent-heavy. No play-resolve-discard.
- A card has up to four connection ports, one per side. Most cards have fewer than four. Port geometry is part of a card's balance.
- Each player builds their own spread on their own mat. You never link your cards to the opponent's. Interaction comes from effects that move, destroy or flip the opponent's cards.
- Connections are orthogonal line of sight: two face-up cards in the same row or column are connected if their facing ports point at each other and no card sits between them. They do not need to touch.
- A face-down card has no ports and no effect. It is a physical blocker. Flipping it face up can split or merge groups. Some cards have an effect when flipped face up.
- Cards can be played upright or reversed. Some cards have a reversed effect.
- A connected group of cards is a **constellation**.
- Turn baseline: draw one card, play one card. Then you may invoke each constellation in your spread.
- Invoking: put your **focus** token on a starting card of your choice and trace a line (no cycles, no revisits) to an ending card of your choice. Maximum path length is the constellation's **power**: the sum of the power symbols printed on its cards. Only the cards on the path activate. Nobody has to hold the whole table in their head.
- More, smaller constellations = more, smaller actions. One big constellation = one bigger action.
- No shared static win condition. Each deck includes one win-condition card, revealed to both players at the start. Asymmetric: achieve yours, disrupt theirs.
- Deck building is singleton. Identity is name + suit, so the same name can appear once per suit. Same-name cards share a base effect and differ by suit in some way.
- Lesser cards have suits and are the glue. Major cards have no suit, are unique, and warp the game when played.
- No hard faction lines per suit (explicitly not a colour pie). Loose associations only.
- Cards carry thematic tags (dream, water, moon, ...). Tags do nothing alone. A few cards care about them ("search your deck for a moon card").
- Effect text is very short. 90–95% of cards: one short line. Major cards: one or two sentences, never a paragraph. A character limit is enforced in code.
- Card face: mostly art. A big evocative portrait-frame art piece, a name (top or bottom), tags, a compact suit mark, compact power symbols, a 1–2 line effect box anchored at the bottom, and aggressively obvious port markers on consistent anchors on each side.
- Theme: the vibe comes from tarot but nothing is pulled from tarot directly. No tarot names, suits or imagery. Draw on mysticism, occultism, divination and invented world-building. Evocative, symbol-heavy, clean, consistent art.
- Desktop first: both spreads visible at once. Competitive play uses a fixed grid. Mobile is a stretch.
- Digital client wish list (Ben): click a card, the reachable options light up; hovering an option previews what will happen; effect kinds are colour coded (heal green, attack red, ...) with particle effects.

## v0 rules (defaults)

Vocabulary: **spread** (your board), **mat** (the grid it sits on), **constellation**, **focus**, **invoke**, **power**, **Great Work** (win-condition card, name OPEN), **lesser** / **major** cards, **the void** (each player's pile of destroyed, discarded and played-over cards). Full keyword list: `GLOSSARY` in `packages/game`.

- Two players. Deck: 24 cards plus 1 Great Work. Opening hand 4, which each player may shuffle back and redraw once, before their first action. With 8 or more cards in hand, effects bring no more; the draw that opens a turn always comes. An empty deck just means no draw.
- Mat: 8 columns × 4 rows per player (first played on 5×3; OPEN: 4×4, 6×4). Casual play uses an 8 × 5 table, the bounded stand-in for the unbounded casual canvas.
- Turn: draw 1, then a free-order main phase, then end turn.
  - Play at most one card from hand into an empty cell of your own mat: upright, reversed, or face down.
  - The offering, once a turn, only while your opponent has at least 2 more face-up cards than you: put two cards from your hand under your deck to play one more.
  - Instead of playing, you may flip one of your face-down cards face up (OPEN: flipping is free).
  - Invoke each constellation at most once per turn. A card that was part of an invoked constellation is spent until your next turn; a constellation containing any spent card cannot be invoked. Cards played this turn can be invoked this turn. Only one path a turn may be a single card.
  - Resonance: the last card of a path of 4 or more cards resolves a second time, except effects that harm the enemy. A card that turned itself face down does not.
- Reversed (OPEN): the card is rotated 180°, so its ports swap north↔south and east↔west. It uses its reversed effect if it has one, otherwise its normal effect.
- Invoke resolution (OPEN): default is every card on the path resolves in order from start to end. Alternative: only the end card resolves, and path cards contribute passive boosts.
- Path length (OPEN): default is power = maximum number of jumps, so a constellation with 0 power can still activate a single card. Alternative: power = maximum number of cards.
- Effects that need a target pause the game and prompt the acting player. Effects never target a card that cannot legally be affected; with no legal target the effect is skipped.
- Winning: Great Work conditions are checked after every resolved action. If both become true together, the active player wins.
- Full mat (OPEN): default is no play is possible until space is made.

## Card and effect design rules

- Lesser effect text ≤ 60 characters. Major ≤ 140. Great Work ≤ 120. Enforced by a test over the card pool.
- Clarity comes from a small, fixed keyword vocabulary, not longer text. Every keyword is defined once in `GLOSSARY` (`packages/game/src/glossary.ts`), which the client shows in how-to-play and the card inspector; a test checks every keyword used on a card is defined. Condition phrasing is always "2nd+ on the path: …", "Ends a path of N+: …", "Leap N+: …" or "Behind: …"; "When destroyed: …" is the one thing a card does off the path. "Your cards" are your own on your mat and "enemy cards" are your opponent's, on either mat; a card that names neither face can target either. A card that turns itself face down says so in the same sentence as what it pays for. Great Work text is generated from its goal, so the numbers cannot drift.
- Effects are built from a small set of typed primitives, so the UI can colour code and preview them: draw, search by tag, move (or slide), swap, rotate, flip, destroy, return to hand, ward, extra play, play onto the enemy mat, extend path, discard, take back from the void, repeat the card before, mark. At most one counter type exists in the whole game.
- Each effect has a `kind` for colour coding: `gain` (draw, search, extra play), `shape` (move, swap, rotate, flip own), `harm` (destroy, discard, disrupt opponent), `guard` (ward, protect), `mark` (counters).
- Suits (4, invented, not tarot): Ember, Tide, Root, Veil. A name's suit variants share the base effect and differ in ports, power, or a small twist.
- Great Works should pull decks in different directions (one wide constellation, one long path, several separate constellations, tag concentration, attrition, ...), be achievable in roughly 10–16 turns per player against a reasonable opponent, and be disruptable.

## Look

- App and table: lots of pattern, colour and life (owner direction, 2026-11-25; replaces the earlier black-and-white rule). Think an occult reading table: deep jewel-toned grounds (indigo, oxblood, teal, aubergine) with gold and bone ink, layered SVG patterns (star charts, sigil lattices, marbled paper, woven cloth, moon phases, engraved borders), each mat a patterned cloth with its own character, ornamented panels and dividers, and slow ambient motion (drifting stars, shimmer, candle-like glow) that respects `prefers-reduced-motion`. Every page gets this, not only the board. Colour must never cost legibility: cards, ports, connections, prompts and effect-kind colours stay the clearest things on screen, and nothing shifts layout.
- Card art: one consistent engraved line-art style drawn in SVG. Rich colour is welcome: each suit has its own distinct palette and patterned ground, majors and Great Works are the most lavish (gold reserved for them), while the set stays one coherent hand.
- Card proportions (OPEN): default tall 1:2-ish frame for more art space. Alternatives: poker 5:7, tarot 4:7.
- Name placement (OPEN): top or bottom. Suit (OPEN): symbol or folded into the name.

## Added during the engine build

- Removal needs a path: destroy, discard, flip-down and extra-play effects are gated on "2nd+ on the path", "ends a path of N+" or a reveal. A lone card can only draw, ward, mark, move or rotate. This is what makes connecting cards worth it.
- Sigils are the one counter. Each sigil on a face-up card adds 1 power to its constellation. A card holds at most 3 (`sigilCap`; 0 = no cap, which let a lone card reach power 28 in sims).
- Ward: stops the next opposing effect on that card, then breaks.
- Some major cards flip themselves face down after firing. Effects that flip your own cards up only work on lesser cards, and land them upright; only the flip action lets you choose reversed.
- Reveal: an effect that happens once when its owner flips the card from face down to face up (by the flip action or an effect). It is separate from the normal effect, which still needs an invoke. Playing a card face up does not reveal it.
- The void is each player's public pile of lost cards: destroyed, discarded and played-over cards go to their owner's void.
- Every prompt can be skipped, so every number of targets on a card means "up to". Skipping a discard leaves the card to chance.
- "Flip this face down" is paid for acting. A card that did nothing (every choice skipped, nothing it could touch, a full hand) stays face up; a hit stopped by a ward still pays.
- Declining a move, swap, ward or sigil also declines its repeats, by an echo or by resonance, on that path. "Skip the rest" is still there for everything else.
- Seat 0 starts and does not draw on turn 1. 30 turns per player without a winner is a draw.
- Full card list, Great Works, preset decks and every `RulesConfig` option: `packages/game/README.md` and `packages/game/src`.

## The 8×4 pass (2026-11-28)

The mat grew from 5×3 to 8×4 and was unused: 8 of 32 cells filled, links between touching cards, wins from turn 4. This pass made position matter.

- Targets: Grand Orrery 10 cards, Choir of Lamps 6 constellations of 2+, Moonwell 9 Moon cards, Unmaking 13 in the opposing void, Pilgrim's Road a path of 9, Sealed Vault 15 sigils, Unbroken Horizon 7 columns, Four Winds all 4 corners in one constellation of 9+.
- New primitives, each a small piece of the DSL:
  - Row and column scope: "each … in this row / column", the line through the card; on the enemy mat the same row or column.
  - Leap N+: the step of the path onto this card crossed N+ empty cells.
  - Play onto the enemy mat: an effect-granted extra play, face down into an empty cell of their mat. The card stays yours (your void if destroyed) and is never an enemy card to you. It is the wedge that cuts a long link.
  - Slide: a move to the far end of the card's row or column (the last empty cell in each direction).
  - Edge and corner: a target filter on the mat's border cells and its four corners.
  - Links through: The Buried Road's static, your sight lines skip your own face-down cards.
  - Corner goal (The Four Winds): progress counts corners held plus cards in the constellation holding them (up to the size asked for), so 4 corners and 9 cards read 13/13.
- Card changes: Shroud (root) and Shroud (tide) flip on 3rd+; The Salt Saint wards one card, on 2nd+; Threshold (veil) power 1; Undertow (tide) NS, draws, and moves on 2nd+; Wick (tide) shorter text; The Ninefold Gate gated on 2nd+ with ports N S; The Thousand Eyes 3rd+; Tidecall (veil) reversed returns an enemy card, then flips itself face down (a bounce every turn locked the opponent out); a card planted face down on your mat is an enemy card to your effects, and you may play a card over it (it goes to its owner's void); Dowsing Rod (tide) ES; Lodestone +3.
- The heuristic bot breaks ties with its seed (it used to open at a1 every game), values row, column, zone and leap effects by where the card sits, and holds an unused enemy-mat play as worth more while the opponent has a link to cut.


## The step-up pass (2026-12-23)

Hand play had found a fast, lonely game: wins on a player's own turn 4 to 6, half the invokes a single card, hands of ten or more dead cards, and removal that either never came or locked a player out. This pass made long paths the signature move, made harm a trade, and gave the player who is behind a way back.

New rules (the ones with a name in brackets are `RulesConfig` options):

- One path a turn may be a single card (`soloInvokes`). Resonance: the last card of a path of 4+ resolves twice, harm excepted (`resonance`).
- Redraw your opening hand once (`mulligan`).
- The offering (`offering`): two hand cards go under your deck for one more play, once a turn, only while the opponent has 2+ more face-up cards. Open to everyone, it was taken on 68% of turns and simply doubled the game's speed (median 8 turns). As a rule for whoever is behind it slows the leader, raises the loser's progress and evens out the first seat.
- Effects bring no cards into a hand of 8 (`handLimit`). Hands used to outgrow a turn's single play and stop mattering.
- The victim of a discard chooses the card. Skip the rest of a path's choices in one go.
- The Unbroken Horizon asks for every column a narrower mat has, so it can be won on all of them.

Card principles this pass settled:

- Harm is a trade. A card that flips or destroys a face-up enemy card, and The Hollow Crown when it reverses one, turns itself face down as well, so doing it again costs a play. A free flip every turn cancels the other player's one play and is a lock, whoever holds it; hand play showed this from both sides. Only a 5th+ position repeats for free.
- Raising is a trade too. The Dawnbells, Shroud (veil) reversed and The Pale Lantern go face down when they turn cards up. While they stayed up they reloaded harm for nothing: The Buried Road, a Dawnbell and Ashfall (veil) destroyed a card on eight turns running.
- An extra play is a loan. Threshold, Far Lantern (veil), Empty Chair, The Ferryman and The Ninefold Gate all turn themselves face down.
- A ward that comes back every turn needs a path. The Hedge Charms and Saltlines ward on 3rd+: from any position they kept three quarters of a spread warded, and harm did little but break wards.
- One effect touches at most two enemy cards of the player's choice (The Eclipse), and The Tidemother moves one. Each flipped card costs its owner a whole play, so a full row for one reload was no trade. The Wildfires still take a whole line, on 4th+.
- Enemy cards mostly slide instead of moving anywhere. A slide can be read off the board beforehand, and often leaves the link standing. The Tidemother still moves one freely, once per reload.
- Discards never repeat off a short path: they emptied hands faster than a turn's draw could fill them.
- Power follows ports: 0 on four, mostly 1 on two or three, up to 2 on a dead end. A wide web needs bright dead ends hung on it before one path can walk it.
- Echo (Lodestone) repeats the card before it. Recovery (Driftwood, The Ferryman) keeps the void from being final. "Behind:" (Empty Chair) and "When destroyed:" (Cinder Vow) answer being hit. "Behind" counts face-up cards, the same measure the offering uses, so being flipped down counts.
- The Choir of Lamps asks for 3 constellations of 4+, not 6 pairs. With pairs its paths were two cards long and it never resonated; now each of its lamps is a path that does.
- The Unbroken Horizon's progress counts columns and cards together (18 steps), as The Four Winds counts corners and cards, so both halves of the goal show.
- `extendPath` lives on Plumb Line (tide): invoke it alone, then take the longer walk elsewhere.

Bots are now three levels (see `packages/game/README.md`). All numbers come from Sharp against itself.

| | Before | After |
| --- | --- | --- |
| Win rate by deck | 40 to 59% | 45 to 54% |
| Median turns per player (p10, p90) | 10 (7, 17) | 13 (10, 20) |
| Fastest win | turn 4 by hand | turn 7 |
| Turn-cap draws | 3% | 2% |
| First player wins | 53% | 54% |
| Loser's progress at the end | 51% | 70% |
| Cards per path | 2.10 | 3.39 |
| Single-card paths | about half | 16% |

Before: 448 games with the old greedy bot. After: 4,032 games with Sharp (`sim --games 72`), whose first version already beat that bot 99 to 13 in mirrored games. Making raising and warding cost something added about two turns to a game.

Targets: Grand Orrery 11 cards, Choir of Lamps 3 constellations of 4+, Moonwell 9 Moon cards, Unmaking 10 in the opposing void, Pilgrim's Road a path of 10, Sealed Vault 22 sigils, Unbroken Horizon 10 cards over all 8 columns, Four Winds all 4 corners in a constellation of 10+.

Still open: the head-to-head table is lumpier than the totals (over 144 games each, The Unmaking beats the Vault 79%, the Orrery beats the Choir 76%, Winds beats Horizon 69%). The Sealed Vault fills each new card within a turn or two, so it feels faster than its win rate says.
