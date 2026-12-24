import { DEFAULT_RULES, MAT_PRESETS, type RulesConfig } from "@asterism/game";
import { CASUAL_MAT } from "#lib/rules.ts";

/** Competitive mat sizes: every engine preset but the casual table. */
const COMPETITIVE_MATS = Object.values(MAT_PRESETS).filter(
  (m) => m.cols !== CASUAL_MAT.cols || m.rows !== CASUAL_MAT.rows,
);
import type { LookConfig } from "#lib/look.ts";

/** What was said about a question. `at` is the transcript timestamp; Brief = docs/DESIGN.md. */
export type Said = {
  readonly at: string;
  readonly who: "Jamie" | "Ben" | "Brief";
  readonly text: string;
};

export type Option = {
  readonly id: string;
  readonly label: string;
  /** One short line, only when the label is not enough. */
  readonly note?: string;
  readonly rules?: Partial<RulesConfig>;
  readonly look?: Partial<LookConfig>;
  /** A client-side table setting. */
  readonly table?: { readonly mirror: boolean };
  /** Not built yet: shown, pickable, not playable. */
  readonly unbuilt?: boolean;
};

export type Demo =
  | "resolution"
  | "resonance"
  | "offering"
  | "pathLength"
  | "matSize"
  | "hex"
  | "reversed"
  | "flip"
  | "fullMat"
  | "cards"
  | "mirror"
  | "none";

export type Question = {
  readonly id: string;
  readonly title: string;
  readonly area: "Rules" | "Look" | "Naming" | "Client";
  readonly said: ReadonlyArray<Said>;
  readonly options: ReadonlyArray<Option>;
  /** Option id of what the build does today. */
  readonly current: string;
  readonly demo: Demo;
};

/** Open questions, ordered by how much they change the game. */
export const QUESTIONS: ReadonlyArray<Question> = [
  {
    id: "resolution",
    title: "What happens along an invoked path?",
    area: "Rules",
    said: [
      {
        at: "05:30",
        who: "Jamie",
        text: "And then you trace a path to your ending card… and the ending card does a thing, right?",
      },
      {
        at: "06:17",
        who: "Jamie",
        text: "Only the cards that you go through in that path are the ones that you're activating.",
      },
    ],
    options: [
      {
        id: "path",
        label: "Every card on the path resolves, in order",
        rules: { resolution: "path" },
      },
      {
        id: "end",
        label: "Only the end card resolves, boosted by the rest",
        rules: { resolution: "end" },
      },
    ],
    current: "path",
    demo: "resolution",
  },
  {
    id: "pathLength",
    title: "Does power count jumps or cards?",
    area: "Rules",
    said: [
      {
        at: "05:35",
        who: "Jamie",
        text: "How many nodes you can jump is going to be based on a power value for that connected component…",
      },
      {
        at: "05:54",
        who: "Jamie",
        text: "So the sum of all of them in the group is how far you can travel, how long… the maximum length of the path that you can go through in that.",
      },
    ],
    options: [
      {
        id: "jumps",
        label: "Jumps: power 2 reaches 3 cards",
        note: "A 0-power card can still invoke itself.",
        rules: { pathLength: "jumps" },
      },
      {
        id: "cards",
        label: "Cards: power 2 reaches 2 cards",
        note: "0-power constellations do nothing.",
        rules: { pathLength: "cards" },
      },
    ],
    current: "jumps",
    demo: "pathLength",
  },
  {
    id: "resonance",
    title: "Should a long path pay extra?",
    area: "Rules",
    said: [
      {
        at: "Brief",
        who: "Brief",
        text: "In 448 bot games an invoked path held 2.1 cards on average: two short paths beat one long one, so tracing a long line, the signature move, hardly happened.",
      },
    ],
    options: [
      { id: "off", label: "No: every card resolves once", rules: { resonance: 0 } },
      {
        id: "four",
        label: "The last card of 4 or more resolves twice",
        note: "Harm never repeats.",
        rules: { resonance: 4 },
      },
      {
        id: "five",
        label: "The last card of 5 or more resolves twice",
        note: "Harm never repeats.",
        rules: { resonance: 5 },
      },
    ],
    current: "four",
    demo: "resonance",
  },
  {
    id: "soloInvokes",
    title: "How often may a card act alone?",
    area: "Rules",
    said: [
      {
        at: "Brief",
        who: "Brief",
        text: "Play-testers got some of the strongest effects from single cards standing in corners, linked to nothing, one after another each turn. That skips the connection game.",
      },
    ],
    options: [
      {
        id: "one",
        label: "One path a turn may be a single card",
        rules: { soloInvokes: 1 },
      },
      { id: "any", label: "As often as you like", rules: { soloInvokes: 0 } },
    ],
    current: "one",
    demo: "none",
  },
  {
    id: "offering",
    title: "What are spare hand cards for?",
    area: "Rules",
    said: [
      {
        at: "Brief",
        who: "Brief",
        text: "Cards are cheap to draw and plays are scarce, so hands filled with cards that stopped mattering after the first few turns.",
      },
    ],
    options: [
      {
        id: "offer",
        label: "Offer two under your deck to play one more",
        note: "Once a turn, while they have 2 more cards face up than you.",
        rules: { offering: true },
      },
      { id: "keep", label: "Nothing: they wait in hand", rules: { offering: false } },
    ],
    current: "offer",
    demo: "offering",
  },
  {
    id: "mulligan",
    title: "May you redraw your opening hand?",
    area: "Rules",
    said: [
      {
        at: "Brief",
        who: "Brief",
        text: "Decks are singleton, so an opening hand can hold no two cards that link.",
      },
    ],
    options: [
      { id: "once", label: "Once, before your first action", rules: { mulligan: true } },
      { id: "no", label: "No: play what you drew", rules: { mulligan: false } },
    ],
    current: "once",
    demo: "none",
  },
  {
    id: "matSize",
    title: "How big is the competitive mat?",
    area: "Rules",
    said: [
      {
        at: "01:10",
        who: "Jamie",
        text: "For casual play, you just do whatever. For like competitive play, probably have like a fixed grid… that you can play on.",
      },
      { at: "15:58", who: "Ben", text: "Especially if you have a constrained play space." },
    ],
    options: COMPETITIVE_MATS.map((m) => ({
      id: `${m.cols}x${m.rows}`,
      label: `${m.cols} × ${m.rows}`,
      rules: { cols: m.cols, rows: m.rows },
    })),
    current: "8x4",
    demo: "matSize",
  },
  {
    id: "interference",
    title: "How should you interfere with the other spread?",
    area: "Rules",
    said: [
      {
        at: "03:30",
        who: "Jamie",
        text: "I think that there's probably an interesting design space for interfering with an opponent's spread, so playing cards into their spread… but I haven't thought through that entirely.",
      },
      {
        at: "03:38",
        who: "Jamie",
        text: "I think for at least initial interaction stuff, it would be more like you have cards that let you do things to your opponent's spread, like move their cards or destroy their cards… or flip their cards, or whatever.",
      },
      {
        at: "08:21",
        who: "Ben",
        text: "That would be a crazy offensive tactic on the opponent board to just drop a blocker in…",
      },
    ],
    options: [
      { id: "effects", label: "Only through card effects", rules: { hexPlay: false } },
      {
        id: "hex",
        label: "You may also play a card face down onto their mat",
        note: "It blocks their sight lines but stays yours: they cannot flip it, and destroyed it goes to your void.",
        rules: { hexPlay: true },
      },
    ],
    current: "effects",
    demo: "hex",
  },
  {
    id: "reversed",
    title: "What does playing a card reversed change?",
    area: "Rules",
    said: [
      { at: "08:40", who: "Jamie", text: "You can play cards face up or upside down." },
      {
        at: "09:01",
        who: "Jamie",
        text: "Depending on which orientation you play it in, you'll get a modified effect or something.",
      },
    ],
    options: [
      {
        id: "rotate",
        label: "The whole card turns: ports swap sides, reversed effect",
        rules: { reversed: "rotate" },
      },
      {
        id: "effectOnly",
        label: "Only the effect changes, ports stay put",
        rules: { reversed: "effectOnly" },
      },
    ],
    current: "rotate",
    demo: "reversed",
  },
  {
    id: "flipCost",
    title: "What does flipping your face-down card cost?",
    area: "Rules",
    said: [
      {
        at: "08:11",
        who: "Jamie",
        text: "But if you flip it, it might have connections now, so that is also a way that you could maybe split and merge things on your board or on the opponent's board.",
      },
      {
        at: "08:32",
        who: "Jamie",
        text: "Maybe there are some cards where when you flip them face up, they have an effect…",
      },
    ],
    options: [
      { id: "play", label: "It replaces your play for the turn", rules: { flipCost: "play" } },
      { id: "free", label: "One free flip each turn", rules: { flipCost: "free" } },
    ],
    current: "play",
    demo: "flip",
  },
  {
    id: "fullMat",
    title: "What happens when your mat is full?",
    area: "Rules",
    said: [
      {
        at: "Brief",
        who: "Brief",
        text: "Left open in the conversation; v0 picked: no play is possible until space is made.",
      },
    ],
    options: [
      { id: "blocked", label: "No more plays until space opens", rules: { fullMat: "blocked" } },
      {
        id: "replace",
        label: "Play over one of your cards, voiding it",
        rules: { fullMat: "replace" },
      },
    ],
    current: "blocked",
    demo: "fullMat",
  },
  {
    id: "sigilCap",
    title: "Should sigils be capped?",
    area: "Rules",
    said: [
      {
        at: "Brief",
        who: "Brief",
        text: "Sigils are the one counter. Each sigil on a face-up card adds 1 power to its constellation (OPEN: cap).",
      },
    ],
    options: [
      { id: "card3", label: "At most 3 on a card", rules: { sigilCap: 3 } },
      { id: "none", label: "No cap", rules: { sigilCap: 0 } },
      { id: "group5", label: "At most +5 power per constellation", unbuilt: true },
    ],
    current: DEFAULT_RULES.sigilCap === 0 ? "none" : "card3",
    demo: "none",
  },
  {
    id: "firstDraw",
    title: "Does the first player draw on turn one?",
    area: "Rules",
    said: [
      {
        at: "Brief",
        who: "Brief",
        text: "Added during the engine build: seat 0 starts and does not draw on turn 1.",
      },
    ],
    options: [
      { id: "no", label: "No", rules: { firstPlayerDraws: false } },
      { id: "yes", label: "Yes", rules: { firstPlayerDraws: true } },
    ],
    current: "no",
    demo: "none",
  },
  {
    id: "casual",
    title: "How should casual play differ from the competitive grid?",
    area: "Rules",
    said: [
      {
        at: "01:06",
        who: "Ben",
        text: "No, I think like an infinite canvas thing though, like the mobile would actually feel really good just swiping.",
      },
      {
        at: "01:10",
        who: "Jamie",
        text: "You ideally I feel like would want to see the entire board state at once. So like having an infinite canvas and having to scroll and everything like that, it's going to slow down turns a lot…",
      },
      {
        at: "01:10",
        who: "Jamie",
        text: "For casual play, you just do whatever. For like competitive play, probably have like a fixed grid…",
      },
    ],
    options: [
      {
        id: "same",
        label: "Same fixed grid everywhere",
        note: "Practice games use your competitive mat.",
      },
      {
        id: "bigger",
        label: `Casual uses a big table (${CASUAL_MAT.cols} × ${CASUAL_MAT.rows})`,
        note: "Practice games against the bot use it.",
        rules: { cols: CASUAL_MAT.cols, rows: CASUAL_MAT.rows },
      },
      { id: "canvas", label: "Casual is an unbounded canvas", unbuilt: true },
    ],
    current: "same",
    demo: "none",
  },
  {
    id: "removalPace",
    title: "Does removal outpace building?",
    area: "Rules",
    said: [
      {
        at: "Brief",
        who: "Brief",
        text: "Early play-testers found a Shroud flipping the same key card face down every turn, so each turn became repair, then break again. On the larger mat the removal deck, Ash and Salt, won 46% of its bot games, and most games between building decks lost no card at all.",
      },
    ],
    options: [
      { id: "keep", label: "Leave it: disruption should bite", note: "What the build does." },
      { id: "longer", label: "Flip-down and destroy need a longer path (3rd+)", unbuilt: true },
      {
        id: "cooldown",
        label: "A card flipped down this way is warded once it is flipped back",
        unbuilt: true,
      },
      { id: "target", label: "Raise The Unmaking's target instead", unbuilt: true },
    ],
    current: "keep",
    demo: "none",
  },
  {
    id: "handLimit",
    title: "Should there be a hand limit?",
    area: "Rules",
    said: [
      {
        at: "Brief",
        who: "Brief",
        text: "There is no hand limit and an empty deck just means no draw. Draw engines reached 15 cards in hand with an empty deck by turn 13 in play-tests.",
      },
    ],
    options: [
      { id: "none", label: "No limit", note: "What the build does." },
      { id: "eight", label: "Discard down to 8 at end of turn", unbuilt: true },
      { id: "deckout", label: "No limit, but an empty deck costs you something", unbuilt: true },
    ],
    current: "none",
    demo: "none",
  },
  {
    id: "spending",
    title: "Does invoking spend the whole constellation, or only the cards on the path?",
    area: "Rules",
    said: [
      {
        at: "Brief",
        who: "Brief",
        text: "Each constellation is invoked at most once a turn, so tracing 2 cards through a group of 5 spends all 5. Play-testers expected the 3 untouched cards to stay usable.",
      },
    ],
    options: [
      { id: "whole", label: "The whole constellation is spent", note: "What the build does." },
      { id: "path", label: "Only the cards on the path are spent", unbuilt: true },
    ],
    current: "whole",
    demo: "none",
  },
  {
    id: "reversedOnTable",
    title: "How should a reversed card look on the table?",
    area: "Look",
    said: [
      {
        at: "Brief",
        who: "Brief",
        text: "A reversed card is turned 180°, which puts its name and text upside down. Every play-tester asked for readable text, so the table now draws it upright with its ports on the turned sides and a Reversed tab.",
      },
    ],
    options: [
      {
        id: "upright",
        label: "Upright text, turned ports, a Reversed tab",
        note: "What the build does.",
      },
      { id: "turned", label: "The whole card turned 180°, as on a real table", unbuilt: true },
    ],
    current: "upright",
    demo: "none",
  },
  {
    id: "zeroPower",
    title: "Can a constellation with no power still link two cards?",
    area: "Rules",
    said: [
      {
        at: "Brief",
        who: "Brief",
        text: "Power is the number of jumps, so a connected pair with 0 power can only fire one card. New players read two linked cards and expected both to fire.",
      },
    ],
    options: [
      { id: "strict", label: "No: power 0 fires one card", note: "What the build does." },
      { id: "floor", label: "Every constellation gets at least 1 jump", unbuilt: true },
    ],
    current: "strict",
    demo: "none",
  },
  {
    id: "suits",
    title: "Are the four suits too close to the classical elements?",
    area: "Naming",
    said: [
      {
        at: "14:39",
        who: "Jamie",
        text: "I don't want to actually pull directly from tarot in anything like on the cards themselves.",
      },
      {
        at: "Brief",
        who: "Brief",
        text: "Ember, Tide, Root and Veil were invented for the build. A reviewer noted that three of them map onto fire, water and earth, which is also where tarot's suits come from.",
      },
    ],
    options: [
      { id: "keep", label: "Ember, Tide, Root, Veil", note: "What the build does." },
      { id: "craft", label: "Tools of divination: Bone, Smoke, Glass, Salt" },
      { id: "sky", label: "The sky: Dusk, Eclipse, Comet, Tide" },
    ],
    current: "keep",
    demo: "none",
  },
  {
    id: "aspect",
    title: "Card proportions",
    area: "Look",
    said: [
      {
        at: "16:01",
        who: "Jamie",
        text: "I think the easy default is to just go playing card size because there's tons of aftermarket support for that already…",
      },
      {
        at: "16:36",
        who: "Jamie",
        text: "Maybe going for like this type of ratio or something like a little similar, but like skinnier and taller or something, like because I think having more height would allow more art space.",
      },
      {
        at: "15:36",
        who: "Jamie",
        text: "So you've got playing card, which has a very specific ratio, and then you've got a standard tarot, which has a very specific ratio.",
      },
    ],
    options: [
      { id: "tall", label: "Tall 1 : 2", look: { aspect: "tall" } },
      { id: "tarot", label: "Tarot 4 : 7", look: { aspect: "tarot" } },
      { id: "poker", label: "Poker 5 : 7", look: { aspect: "poker" } },
    ],
    current: "tall",
    demo: "cards",
  },
  {
    id: "namePlacement",
    title: "Where does the name sit?",
    area: "Look",
    said: [
      {
        at: "18:08",
        who: "Jamie",
        text: "The name of the card, which you could have at the bottom or the top…",
      },
      { at: "18:55", who: "Jamie", text: "A name, either on bottom or on top." },
    ],
    options: [
      { id: "top", label: "Top", look: { namePlacement: "top" } },
      { id: "bottom", label: "Bottom", look: { namePlacement: "bottom" } },
    ],
    current: "top",
    demo: "cards",
  },
  {
    id: "suitStyle",
    title: "How is the suit shown?",
    area: "Look",
    said: [
      {
        at: "18:15",
        who: "Jamie",
        text: "Suit you could fold into the name of the card. Um, I think having a symbol though would probably maybe be more... I don't know, you could… you could go either way there.",
      },
    ],
    options: [
      { id: "symbol", label: "A corner symbol", look: { suitStyle: "symbol" } },
      { id: "name", label: "Folded into the name line", look: { suitStyle: "name" } },
    ],
    current: "symbol",
    demo: "cards",
  },
  {
    id: "portStyle",
    title: "How do ports look?",
    area: "Look",
    said: [
      { at: "01:52", who: "Ben", text: "The design needs to be aggressively obvious." },
      {
        at: "19:00",
        who: "Ben",
        text: "And then really nice like visual… visualizations of the connection points on the right, left, top, bottom.",
      },
      { at: "19:18", who: "Jamie", text: "Just have consistent anchors there…" },
    ],
    options: [
      { id: "socket", label: "Sockets: half-discs on the edge", look: { portStyle: "socket" } },
      { id: "beam", label: "Beams: lit bars with a chevron", look: { portStyle: "beam" } },
    ],
    current: "socket",
    demo: "cards",
  },
  {
    id: "pipStyle",
    title: "How are power symbols drawn?",
    area: "Look",
    said: [
      {
        at: "05:54",
        who: "Jamie",
        text: "Some cards might be printed and they have like one power symbol or two power symbols…",
      },
    ],
    options: [
      { id: "star", label: "Stars", look: { pipStyle: "star" } },
      { id: "orb", label: "Orbs", look: { pipStyle: "orb" } },
    ],
    current: "star",
    demo: "cards",
  },
  {
    id: "mirror",
    title: "Which way does the opponent's mat face?",
    area: "Client",
    said: [
      {
        at: "07:05",
        who: "Jamie",
        text: "You can just have the whole… both players' uh spreads on the screen and you're good to go.",
      },
    ],
    options: [
      { id: "across", label: "Turned 180°, as across a table", table: { mirror: true } },
      {
        id: "same",
        label: "Same way up as yours",
        note: "The mats now sit side by side, so cell a1 is top-left on both.",
        table: { mirror: false },
      },
    ],
    current: "same",
    demo: "mirror",
  },
  {
    id: "mobile",
    title: "What should mobile be?",
    area: "Client",
    said: [
      {
        at: "00:55",
        who: "Jamie",
        text: "I think it would be a horrible client for like mobile or anything like that, but like on a desktop… you could probably do it.",
      },
      {
        at: "07:12",
        who: "Jamie",
        text: "I think it's going to get very crowded and very hard to read.",
      },
      { at: "07:20", who: "Ben", text: "I think this phone would be dope for it." },
    ],
    options: [
      {
        id: "scaled",
        label: "The same table, scaled, hand overlaid",
        note: "What the build does: open any room on a phone.",
      },
      { id: "canvas", label: "A swipeable canvas per spread", unbuilt: true },
      { id: "desktop", label: "Desktop and tablet only" },
    ],
    current: "scaled",
    demo: "none",
  },
  {
    id: "gameName",
    title: "Name of the game",
    area: "Naming",
    said: [{ at: "Brief", who: "Brief", text: "Working title: Asterism (OPEN)." }],
    options: [
      { id: "asterism", label: "Asterism" },
      { id: "orrery", label: "Orrery" },
      { id: "sigilwork", label: "Sigilwork" },
      { id: "spread", label: "The Spread" },
    ],
    current: "asterism",
    demo: "none",
  },
  {
    id: "gwName",
    title: "Name of the win-condition card type",
    area: "Naming",
    said: [
      {
        at: "02:09",
        who: "Jamie",
        text: "You have a card that has your win condition. So it's a card type, be called like, I don't know, something pulled from occultism probably…",
      },
    ],
    options: [
      { id: "greatWork", label: "Great Work" },
      { id: "magnumOpus", label: "Magnum Opus" },
      { id: "oath", label: "Oath" },
      { id: "working", label: "Working" },
    ],
    current: "greatWork",
    demo: "none",
  },
  {
    id: "groupName",
    title: "Name for a connected group",
    area: "Naming",
    said: [
      {
        at: "03:50",
        who: "Jamie",
        text: "A connected component, which is, you know, a set of cards that are all connected to each other… give it an occult name… like a constellation or something.",
      },
    ],
    options: [
      { id: "constellation", label: "Constellation" },
      { id: "circle", label: "Circle" },
      { id: "chain", label: "Chain" },
      { id: "working", label: "Working" },
    ],
    current: "constellation",
    demo: "none",
  },
  {
    id: "focusName",
    title: "Name for the invoke token",
    area: "Naming",
    said: [
      {
        at: "05:12",
        who: "Jamie",
        text: "Each player will have a little token—it can be whatever—that represents like their focus.",
      },
    ],
    options: [
      { id: "focus", label: "Focus" },
      { id: "lantern", label: "Lantern" },
      { id: "eye", label: "Eye" },
    ],
    current: "focus",
    demo: "none",
  },
];

/** Decisions taken on the designer's behalf while building. Each can be challenged. */
export const DECIDED: ReadonlyArray<{
  readonly id: string;
  readonly text: string;
  readonly source: string;
}> = [
  {
    id: "removalGated",
    text: "Removal needs a path: destroy, discard and flipping enemy cards down only fire 2nd+ on a path, at the end of a long path, or on reveal; so do the lesser cards' extra plays. A lone card can still draw, search, ward, mark, move, swap, return, reverse or flip your own cards up.",
    source: "DESIGN.md",
  },
  {
    id: "sigils",
    text: "Sigils are the only counter. Each one on a face-up card adds 1 power to its constellation.",
    source: "DESIGN.md",
  },
  {
    id: "ward",
    text: "A ward stops the next opposing effect on that card, then breaks.",
    source: "DESIGN.md",
  },
  {
    id: "majorsFlip",
    text: "Some major cards flip themselves face down after firing. Effects that flip your own cards up only work on lesser cards.",
    source: "DESIGN.md",
  },
  { id: "skip", text: "Every prompt can be skipped.", source: "DESIGN.md" },
  {
    id: "discard",
    text: "Whoever discards chooses the card. A random discard was the least liked disruption for both players.",
    source: "packages/game",
  },
  {
    id: "echo",
    text: "Lodestone repeats the card before it on the path. A repeat never copies a repeat.",
    source: "packages/game",
  },
  {
    id: "firstTurn",
    text: "Seat 0 starts and does not draw on turn 1. After 30 turns each without a winner the game is drawn.",
    source: "DESIGN.md",
  },
  {
    id: "deck",
    text: "Decks are 24 cards plus one Great Work. Opening hand 4, no hand limit, an empty deck just means no draw.",
    source: "DESIGN.md",
  },
  {
    id: "spent",
    text: "Each constellation invokes at most once per turn. Its cards stay spent until your next turn; a constellation with any spent card cannot be invoked. Cards played this turn can be invoked.",
    source: "DESIGN.md",
  },
  {
    id: "legalTargets",
    text: "Effects never target a card they cannot affect. With no legal target the effect is skipped.",
    source: "DESIGN.md",
  },
  {
    id: "bothWin",
    text: "If both Great Works are met at once, the active player wins.",
    source: "DESIGN.md",
  },
  {
    id: "suits",
    text: "Four invented suits: Ember, Tide, Root, Veil. Suit variants share a name and base effect and differ in ports, power or a small twist.",
    source: "DESIGN.md",
  },
  {
    id: "kinds",
    text: "Effects are colour coded by kind: gain (draw, search, extra play), shape (move, swap, rotate, own flips), harm (destroy, discard, enemy flips), guard (ward), mark (sigils).",
    source: "DESIGN.md",
  },
  {
    id: "textLimits",
    text: "Effect text limits: lesser 60 characters, major 140, Great Work 120. Enforced by a test.",
    source: "DESIGN.md",
  },
  {
    id: "statics",
    text: "Two majors change power while face up: The Astrolabe gives your constellations +1, The Hollow Crown gives enemy constellations -1.",
    source: "packages/game",
  },
  {
    id: "endBoost",
    text: "With end-card resolution, the end card's numbers grow by half the number of other cards on the path, rounded down.",
    source: "packages/game",
  },
  {
    id: "decks",
    text: "Eight preset decks, one per Great Work: one huge constellation, many small ones, Moon concentration, attrition, sigils, one long path, one line across the mat, all four corners. Any deck can be rebuilt card by card in the deck builder.",
    source: "packages/game",
  },
];
