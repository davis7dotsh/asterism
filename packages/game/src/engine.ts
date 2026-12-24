import { Result } from "effect";
import { getCard } from "./cards.ts";
import { OFFERING_GAP, OFFERING_HAND } from "./config.ts";
import { validateDeck } from "./decks.ts";
import {
  type Board,
  cellIndex,
  connections,
  constellations,
  gapBetween,
  inBounds,
  inZone,
  indexCell,
  isConnectedPath,
  other,
  pathsFrom,
  reachOf,
  resonates,
  soloAllowed,
  settle,
  slideCells,
  spanOf,
} from "./geometry.ts";
import { goalMet } from "./goals.ts";
import { randomInt, seedFrom, shuffle } from "./rng.ts";
import type {
  Action,
  ActionError,
  Amount,
  CardDef,
  CardId,
  Cell,
  DeckList,
  CardEffect,
  Frame,
  GameEvent,
  GameState,
  PlayerState,
  Port,
  Prompt,
  RulesConfig,
  Seat,
  SkipReason,
  Slot,
  Target,
  Winner,
} from "./schema.ts";

// ---------------------------------------------------------------------------
// Drafts: applyAction clones the state once and mutates the clone locally.
// ---------------------------------------------------------------------------

type Mutable<T> = { -readonly [K in keyof T]: T[K] };
type DSlot = Mutable<Slot>;
type DPlayer = Omit<Mutable<PlayerState>, "deck" | "hand" | "void"> & {
  deck: CardId[];
  hand: CardId[];
  void: CardId[];
};
type DPending = {
  seat: Seat;
  queue: Frame[];
  current: Frame | null;
  picked: CardId | null;
  prompt: Prompt | null;
  skipRest?: boolean;
};
type Draft = {
  config: RulesConfig;
  turn: number;
  active: Seat;
  rng: number;
  cards: GameState["cards"];
  players: [DPlayer, DPlayer];
  mats: [(DSlot | null)[], (DSlot | null)[]];
  pending: DPending | null;
  winner: Winner;
};

const clonePlayer = (p: PlayerState): DPlayer => ({
  ...p,
  deck: [...p.deck],
  hand: [...p.hand],
  void: [...p.void],
});

const clone = (s: GameState): Draft => ({
  ...s,
  players: [clonePlayer(s.players[0]), clonePlayer(s.players[1])],
  mats: [s.mats[0].map((x) => x && { ...x }), s.mats[1].map((x) => x && { ...x })],
  pending: s.pending && { ...s.pending, queue: [...s.pending.queue] },
});

type Ctx = { d: Draft; ev: GameEvent[] };

const fail = (code: ActionError["code"], message: string) =>
  Result.fail<ActionError>({ _tag: "ActionError", code, message });

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

/**
 * Start a game. Decks are validated; ids are assigned randomly so they reveal neither
 * deck order nor list position. Seat 0 starts.
 */
/**
 * Instance id: seat digit then base-26 letters (`1a`..`1x`, `2a`..`2x`). Never shaped like a
 * cell (`a1`), so a bare reference is never ambiguous. Assigned after a shuffle, so an id
 * says nothing about deck order or contents.
 */
const cardId = (seat: Seat, i: number) => {
  let letters = "";
  for (let n = i; ; n = Math.floor(n / 26) - 1) {
    letters = String.fromCharCode(97 + (n % 26)) + letters;
    if (n < 26) break;
  }
  return `${seat + 1}${letters}`;
};

export const createGame = (
  config: RulesConfig,
  decks: readonly [DeckList, DeckList],
  seed: string | number,
) => {
  for (const seat of [0, 1] as const) {
    const problems = validateDeck(decks[seat]);
    if (problems.length > 0) return fail("BadDeck", `Seat ${seat} deck: ${problems.join("; ")}`);
  }
  let rng = seedFrom(seed);
  const cards: Record<CardId, { def: string; owner: Seat }> = {};
  const players = ([0, 1] as const).map((seat): DPlayer => {
    const [labelled, r1] = shuffle(decks[seat].cards, rng);
    const ids = labelled.map((def, i) => {
      const id = cardId(seat, i);
      cards[id] = { def, owner: seat };
      return id;
    });
    const [deck, r2] = shuffle(ids, r1);
    rng = r2;
    return {
      greatWork: decks[seat].greatWork,
      deck,
      hand: [],
      void: [],
      plays: 0,
      hexPlays: 0,
      flips: 0,
      pathBonus: 0,
      longestPath: 0,
      offered: false,
      solos: 0,
      mulligan: config.mulligan,
    };
  });
  const d: Draft = {
    config,
    turn: 1,
    active: 0,
    rng,
    cards,
    players: [players[0]!, players[1]!],
    mats: [
      Array.from({ length: config.cols * config.rows }, () => null),
      Array.from({ length: config.cols * config.rows }, () => null),
    ],
    pending: null,
    winner: null,
  };
  const ctx: Ctx = { d, ev: [] };
  for (const seat of [0, 1] as const) drawCards(ctx, seat, config.openingHand);
  startTurn(ctx, 0, config.firstPlayerDraws);
  settle(d.mats);
  return Result.succeed<GameState>(d);
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const drawCards = ({ d, ev }: Ctx, seat: Seat, n: number) => {
  const p = d.players[seat];
  let drawn = 0;
  for (let i = 0; i < n && p.deck.length > 0; i++) {
    const card = p.deck.shift()!;
    p.hand.push(card);
    ev.push({ type: "drew", seat, card, def: d.cards[card]!.def });
    drawn++;
  }
  return drawn;
};

/** Draw for an effect: it stops at a full hand. The draw that opens a turn never does. */
const drawByEffect = (ctx: Ctx, seat: Seat, n: number) => {
  const { handLimit } = ctx.d.config;
  const room = handLimit > 0 ? Math.max(0, handLimit - ctx.d.players[seat].hand.length) : n;
  return drawCards(ctx, seat, Math.min(n, room));
};

const startTurn = (ctx: Ctx, seat: Seat, draw: boolean) => {
  const { d, ev } = ctx;
  d.active = seat;
  for (const slot of d.mats[seat]) if (slot) slot.spent = false;
  const p = d.players[seat];
  p.plays = 1;
  p.hexPlays = 0;
  p.flips = d.config.flipCost === "free" ? 1 : 0;
  p.pathBonus = 0;
  p.offered = false;
  p.solos = 0;
  ev.push({ type: "turnStarted", seat, turn: d.turn });
  if (draw) drawCards(ctx, seat, 1);
};

const findSlot = (d: Draft, card: CardId) => {
  for (const mat of [0, 1] as const) {
    const index = d.mats[mat].findIndex((s) => s?.id === card);
    if (index >= 0) return { mat, index, slot: d.mats[mat][index]! };
  }
  return null;
};

const removeFromMat = (d: Draft, card: CardId) => {
  const found = findSlot(d, card);
  if (found) d.mats[found.mat][found.index] = null;
  return found;
};

const emptyCells = (d: Draft, mat: Seat) =>
  d.mats[mat].flatMap((s, i) => (s ? [] : [indexCell(d.config, i)]));

/** What a card does when a path activates it, either way up. */
export const effectsOfDef = (def: CardDef, reversed: boolean) =>
  reversed && def.reversed ? def.reversed : def.effects;

/** What a face-up card does when a path activates it. */
export const effectsOf = (slot: Slot) => effectsOfDef(getCard(slot.def), slot.reversed);

/**
 * What a card on a path does, with an echo written out as the effects of the card before it.
 * `first` marks where a copy begins.
 */
export const echoedEffects = (
  slot: Slot,
  before: Slot | null,
): ReadonlyArray<{ readonly effect: CardEffect; readonly first: boolean }> =>
  effectsOf(slot).flatMap((effect): { effect: CardEffect; first: boolean }[] => {
    if (effect.op !== "echo" || !before) return [{ effect, first: false }];
    const copied = effectsOf(before).filter((e) => e.op !== "echo");
    return copied.length === 0
      ? [{ effect, first: false }]
      : copied.map((e, i) => ({ effect: e, first: i === 0 }));
  });

const groupOf = (d: Draft, mat: Seat, card: CardId) =>
  constellations(d, mat).find((c) => c.cards.includes(card));

const amountOf = (d: Draft, frame: Frame, amount: Amount, mat: Seat) => {
  if (typeof amount === "number") return amount + Math.floor(frame.boost / 2);
  if (amount.per === "before") return Math.max(0, frame.index);
  const group = groupOf(d, mat, frame.source);
  if (!group) return 0;
  if (amount.per === "columnsSpanned") return spanOf(d, mat, group.cards).columns;
  if (amount.per === "rowsSpanned") return spanOf(d, mat, group.cards).rows;
  return group.cards.filter((id) =>
    getCard(findSlot(d, id)?.slot.def ?? null).tags.includes(amount.tag),
  ).length;
};

/** How many more face-up cards the opponent has than `seat`. */
const gapInLight = (board: Board, seat: Seat) => {
  const lit = (mat: Seat) =>
    board.mats[mat].filter((s) => s?.owner === mat && s.face === "up").length;
  return lit(other(seat)) - lit(seat);
};

/** Whether the opponent has more face-up cards than `seat`. */
export const isBehind = (board: Board, seat: Seat) => gapInLight(board, seat) > 0;

/** "Flip this face down": what a card pays for acting. */
export const hidesItself = (e: CardEffect) =>
  e.op === "flip" && e.to === "down" && e.target.pick === "self";

const conditionHolds = (d: Draft, seat: Seat, frame: Frame, effect: CardEffect) => {
  const when = effect.when;
  if (!when) return true;
  if (when.if === "behind") return isBehind(d, seat);
  if (frame.index < 0) return false;
  if (when.if === "pathPosition") return frame.index + 1 >= when.n;
  if (when.if === "leap") return frame.index > 0 && frame.gap >= when.n;
  return frame.index === frame.pathLength - 1 && frame.pathLength >= when.n;
};

/** Sigils a card can still take under the cap. */
const room = (config: RulesConfig, slot: Slot) =>
  config.sigilCap > 0 ? Math.max(0, config.sigilCap - slot.sigils) : Number.POSITIVE_INFINITY;

/** Mats an effect's side refers to, for the acting seat. */
const matsFor = (seat: Seat, side: "own" | "enemy" | "any"): ReadonlyArray<Seat> =>
  side === "own" ? [seat] : side === "enemy" ? [other(seat)] : [seat, other(seat)];

/** Where a move may put the card at `index` on `mat`. */
const moveCells = (
  d: Draft,
  effect: Extract<CardEffect, { op: "move" }>,
  mat: Seat,
  index: number,
) => (effect.slide ? slideCells(d, mat, index) : emptyCells(d, mat));

/** Whether turning a card around changes anything: where its ports point, or what it does. */
const turnMatters = (config: RulesConfig, slot: Slot) => {
  const def = getCard(slot.def);
  if (def.reversed) return true;
  const has = (p: Port) => def.ports.includes(p);
  return config.reversed === "rotate" && (has("N") !== has("S") || has("E") !== has("W"));
};

/** Whether `op` can do anything to this card. */
const affects = (d: Draft, seat: Seat, effect: CardEffect, mat: Seat, slot: DSlot) => {
  switch (effect.op) {
    case "move":
      return effect.slide
        ? moveCells(d, effect, mat, d.mats[mat].indexOf(slot)).length > 0
        : d.mats[mat].some((s) => s === null);
    case "rotate":
      return slot.face === "up" && turnMatters(d.config, slot);
    case "flip":
      return effect.to === "down"
        ? slot.face === "up"
        : slot.face === "down" && slot.owner === seat && mat === seat;
    case "ward":
      return !slot.ward;
    case "mark":
      return slot.face === "up" && room(d.config, slot) > 0;
    default:
      return true;
  }
};

/** Whether `cell` is on the row or column an effect reaches from `at`. Other scopes reach anywhere. */
export const onLine = (scope: string, at: Cell | null, cell: Cell) => {
  if (scope !== "row" && scope !== "column" && scope !== "cross") return true;
  if (!at) return false;
  return (scope !== "column" && cell.y === at.y) || (scope !== "row" && cell.x === at.x);
};

const candidates = (d: Draft, seat: Seat, frame: Frame, effect: CardEffect, target: Target) => {
  if (target.pick === "self") {
    const found = findSlot(d, frame.source);
    return found && affects(d, seat, effect, found.mat, found.slot) ? [found.slot.id] : [];
  }
  const out: CardId[] = [];
  const src = findSlot(d, frame.source);
  const at = src ? indexCell(d.config, src.index) : null;
  // "Your cards" are yours on your own mat. "Enemy cards" are theirs wherever they lie: on
  // their mat, or planted face down on yours.
  for (const mat of matsFor(seat, target.side === "own" ? "own" : "any")) {
    const scope =
      target.pick === "all" && target.scope === "constellation"
        ? new Set(mat === seat ? (groupOf(d, mat, frame.source)?.cards ?? []) : [])
        : null;
    for (const [i, slot] of d.mats[mat].entries()) {
      if (!slot) continue;
      const theirs = slot.owner !== seat;
      if (
        target.side === "own" ? theirs : target.side === "enemy" ? !theirs : mat !== seat && !theirs
      )
        continue;
      if (scope && !scope.has(slot.id)) continue;
      const cell = indexCell(d.config, i);
      if (target.scope && !onLine(target.scope, at, cell)) continue;
      if (target.zone && !inZone(d.config, cell, target.zone)) continue;
      if (target.face && slot.face !== target.face) continue;
      if (target.lesser && getCard(slot.def).type !== "lesser") continue;
      if (target.pick === "one") {
        if (target.excludeSelf && slot.id === frame.source) continue;
        if (target.tag && (slot.face !== "up" || !getCard(slot.def).tags.includes(target.tag)))
          continue;
      }
      if (affects(d, seat, effect, mat, slot)) out.push(slot.id);
    }
  }
  return out;
};

/** The card of this frame has acted, so what it pays for that, further down the queue, is due. */
const owe = ({ d }: Ctx, frame: Frame) => {
  if (!d.pending) return;
  d.pending.queue = d.pending.queue.map((f) =>
    f.source === frame.source && hidesItself(f.effect) ? { ...f, owed: true } : f,
  );
};

/**
 * The `effect` event for a resolved step. It is inserted at `at` (the event count when the
 * step began), so it reads as the headline before the detail events it caused.
 */
const emitEffect = (
  ctx: Ctx,
  seat: Seat,
  frame: Frame,
  targets: ReadonlyArray<CardId>,
  n: number,
  at: number,
) => {
  const { d, ev } = ctx;
  if (n > 0) owe(ctx, frame);
  ev.splice(at, 0, {
    type: "effect",
    seat,
    source: frame.source,
    def: d.cards[frame.source]?.def ?? "?",
    op: frame.effect.op,
    kind: frame.effect.kind,
    targets,
    n,
  });
};

const emitSkip = (ctx: Ctx, seat: Seat, frame: Frame, reason: SkipReason) => {
  const { d, ev } = ctx;
  // A hit that only broke a ward still counts as acting.
  if (reason === "warded") owe(ctx, frame);
  ev.push({
    type: "skipped",
    seat,
    source: frame.source,
    def: d.cards[frame.source]?.def ?? "?",
    op: frame.effect.op,
    kind: frame.effect.kind,
    reason,
    ...(reason === "condition" && frame.effect.when ? { when: frame.effect.when } : {}),
  });
};

const reveal = (ctx: Ctx, card: CardId, front: boolean) => {
  const { d } = ctx;
  const found = findSlot(d, card);
  if (!found) return;
  const effects = getCard(found.slot.def).reveal ?? [];
  if (effects.length === 0) return;
  const frames = effects.map((effect): Frame => ({
    source: card,
    effect,
    index: -1,
    pathLength: 0,
    boost: 0,
    gap: 0,
  }));
  if (!d.pending)
    d.pending = { seat: found.slot.owner, queue: [], current: null, picked: null, prompt: null };
  if (front) d.pending.queue.unshift(...frames);
  else d.pending.queue.push(...frames);
};

/** A destroyed card's last effect, for its owner. */
const mourn = (ctx: Ctx, owner: Seat, card: CardId) => {
  const { d, ev } = ctx;
  const def = d.cards[card]!.def;
  for (const effect of getCard(def).lost ?? []) {
    if (effect.op !== "draw" || typeof effect.n !== "number") continue;
    const at = ev.length;
    const n = drawByEffect(ctx, owner, effect.n);
    ev.splice(at, 0, {
      type: "effect",
      seat: owner,
      source: card,
      def,
      op: effect.op,
      kind: effect.kind,
      targets: [],
      n,
    });
  }
};

/**
 * Apply a single-card op once its target is known. Returns false if a ward stopped it.
 * `move` is not handled here (it needs a cell).
 */
const applyToCard = (ctx: Ctx, seat: Seat, frame: Frame, card: CardId, revealed: CardId[]) => {
  const { d, ev } = ctx;
  const found = findSlot(d, card);
  if (!found) return false;
  const { mat, slot } = found;
  const effect = frame.effect;
  const cell = indexCell(d.config, found.index);
  if (mat !== seat && slot.ward) {
    slot.ward = false;
    ev.push({ type: "wardBroken", mat, card });
    return false;
  }
  switch (effect.op) {
    case "rotate":
      slot.reversed = !slot.reversed;
      ev.push({ type: "rotated", mat, card, reversed: slot.reversed });
      return true;
    case "flip":
      slot.face = effect.to;
      // Effects flip cards face up upright; only the flip action lets you choose.
      if (effect.to === "up") slot.reversed = false;
      ev.push({
        type: "flipped",
        seat,
        card,
        def: slot.def,
        mat,
        cell,
        to: effect.to,
        reversed: slot.reversed,
      });
      if (effect.to === "up") revealed.push(card);
      return true;
    case "destroy":
      removeFromMat(d, card);
      d.players[slot.owner].void.push(card);
      ev.push({
        type: "destroyed",
        mat,
        card,
        def: d.cards[card]!.def,
        owner: slot.owner,
        cell,
        reason: "effect",
      });
      mourn(ctx, slot.owner, card);
      return true;
    case "bounce":
      removeFromMat(d, card);
      d.players[slot.owner].hand.push(card);
      ev.push({
        type: "returned",
        mat,
        card,
        def: d.cards[card]!.def,
        owner: slot.owner,
        cell,
        face: slot.face,
      });
      return true;
    case "ward":
      slot.ward = true;
      ev.push({ type: "warded", mat, card });
      return true;
    case "mark": {
      const n = Math.min(amountOf(d, frame, effect.n, seat), room(d.config, slot));
      slot.sigils += n;
      ev.push({ type: "marked", mat, card, n, total: slot.sigils });
      return true;
    }
    default:
      return false;
  }
};

// ---------------------------------------------------------------------------
// Resolution queue
// ---------------------------------------------------------------------------

const prompt = (ctx: Ctx, frame: Frame, p: Prompt) => {
  const pending = ctx.d.pending!;
  // Skipping the rest only answers for the player who chose it.
  if (pending.skipRest && p.seat === pending.seat)
    return emitSkip(ctx, pending.seat, frame, "declined");
  pending.current = frame;
  pending.prompt = p;
};

/** One entry per definition, by name, so the list says nothing about the order cards lie in. */
const choices = (d: Draft, ids: ReadonlyArray<CardId>, tag: string | null) => {
  const byDef = new Map<string, CardId>();
  for (const id of ids) {
    const def = d.cards[id]!.def;
    if (byDef.has(def) || (tag && !getCard(def).tags.some((t) => t === tag))) continue;
    byDef.set(def, id);
  }
  const label = (def: string) => `${getCard(def).name} ${getCard(def).suit ?? ""}`;
  return [...byDef]
    .map(([def, id]) => ({ id, def }))
    .sort((a, b) => label(a.def).localeCompare(label(b.def)));
};

/** Resolve one frame. May open a prompt instead of finishing. */
const resolveFrame = (ctx: Ctx, seat: Seat, frame: Frame) => {
  const { d, ev } = ctx;
  const at = ev.length;
  const effect = frame.effect;
  const source = findSlot(d, frame.source);
  if (!source || source.slot.face !== "up") return emitSkip(ctx, seat, frame, "gone");
  if (!conditionHolds(d, seat, frame, effect)) return emitSkip(ctx, seat, frame, "condition");
  if (hidesItself(effect) && !frame.owed) return emitSkip(ctx, seat, frame, "idle");
  const { handLimit } = d.config;
  const full = handLimit > 0 && d.players[seat].hand.length >= handLimit;
  if (full && (effect.op === "draw" || effect.op === "search" || effect.op === "recover"))
    return emitSkip(ctx, seat, frame, "handFull");
  const base = { seat, source: frame.source, op: effect.op, kind: effect.kind };
  switch (effect.op) {
    case "draw": {
      const n = drawByEffect(ctx, seat, amountOf(d, frame, effect.n, seat));
      return emitEffect(ctx, seat, frame, [], n, at);
    }
    case "extraPlay": {
      const n = amountOf(d, frame, effect.n, seat);
      d.players[seat].plays += n;
      ev.push({ type: "extraPlay", seat, n });
      return emitEffect(ctx, seat, frame, [], n, at);
    }
    case "hexPlay": {
      const n = amountOf(d, frame, effect.n, seat);
      d.players[seat].hexPlays += n;
      ev.push({ type: "extraPlay", seat, n, enemy: true });
      return emitEffect(ctx, seat, frame, [], n, at);
    }
    case "extendPath": {
      const n = amountOf(d, frame, effect.n, seat);
      d.players[seat].pathBonus += n;
      ev.push({ type: "pathExtended", seat, n });
      return emitEffect(ctx, seat, frame, [], n, at);
    }
    case "discard": {
      const victim = other(seat);
      const { hand } = d.players[victim];
      if (hand.length === 0) return emitSkip(ctx, seat, frame, "noTarget");
      // Several cards are asked for one at a time: the rest waits at the front of the queue.
      if (effect.n > 1)
        d.pending!.queue.unshift({ ...frame, effect: { ...effect, n: effect.n - 1 } });
      return prompt(ctx, frame, {
        type: "chooseHandCard",
        ...base,
        seat: victim,
        options: [...hand],
      });
    }
    case "recover": {
      const options = choices(d, d.players[seat].void, null);
      if (options.length === 0) return emitSkip(ctx, seat, frame, "noTarget");
      return prompt(ctx, frame, { type: "chooseDeckCard", ...base, options, from: "void" });
    }
    case "echo":
      // Echoes with something to copy were replaced by it when the path was invoked.
      return emitSkip(ctx, seat, frame, "noTarget");
    case "search": {
      const options = choices(d, d.players[seat].deck, effect.tag);
      if (options.length === 0 && effect.orDraw)
        return emitEffect(ctx, seat, frame, [], drawByEffect(ctx, seat, 1), at);
      if (options.length === 0) return emitSkip(ctx, seat, frame, "noTarget");
      return prompt(ctx, frame, { type: "chooseDeckCard", ...base, options });
    }
    case "swap": {
      const options = matsFor(seat, effect.side).flatMap((mat) => {
        const ids = d.mats[mat].flatMap((s) => (s ? [s.id] : []));
        return ids.length >= 2 ? ids : [];
      });
      if (options.length === 0) return emitSkip(ctx, seat, frame, "noTarget");
      return prompt(ctx, frame, { type: "chooseCard", ...base, options });
    }
    case "move":
    case "rotate":
    case "flip":
    case "destroy":
    case "bounce":
    case "ward":
    case "mark": {
      const targets = candidates(d, seat, frame, effect, effect.target);
      if (targets.length === 0) return emitSkip(ctx, seat, frame, "noTarget");
      if (effect.target.pick === "one")
        return prompt(ctx, frame, { type: "chooseCard", ...base, options: targets });
      if (effect.op === "move") return emitSkip(ctx, seat, frame, "noTarget");
      const revealed: CardId[] = [];
      const hit = targets.filter((t) => applyToCard(ctx, seat, frame, t, revealed));
      for (const card of [...revealed].reverse()) reveal(ctx, card, true);
      if (hit.length < targets.length) owe(ctx, frame);
      return emitEffect(ctx, seat, frame, hit, hit.length, at);
    }
  }
};

const runQueue = (ctx: Ctx) => {
  const { d, ev } = ctx;
  while (d.pending && !d.pending.prompt) {
    const frame = d.pending.queue.shift();
    if (!frame) {
      d.pending = null;
      break;
    }
    if (frame.echoes && findSlot(d, frame.source)?.slot.face === "up")
      ev.push({
        type: "echoed",
        seat: d.pending.seat,
        card: frame.source,
        def: d.cards[frame.source]!.def,
        of: frame.echoes,
      });
    if (frame.resonates) {
      // Only its own repeat is left in the queue. A card that hid itself or left has no echo.
      const slot = findSlot(d, frame.source)?.slot;
      if (slot?.face !== "up") {
        d.pending.queue = [];
        continue;
      }
      ev.push({
        type: "resonated",
        seat: d.pending.seat,
        card: frame.source,
        def: d.cards[frame.source]!.def,
      });
    }
    resolveFrame(ctx, d.pending.seat, frame);
  }
};

const closePrompt = (d: Draft) => {
  d.pending!.prompt = null;
  d.pending!.current = null;
  d.pending!.picked = null;
};

/**
 * Whoever declines a move, swap, ward or sigil declines its repeats too: an echo or a resonance
 * asking the same question again is noise. A repeat with nothing left but its own flip goes whole.
 */
const declineRepeats = (pending: DPending, frame: Frame) => {
  const { kind } = frame.effect;
  if (kind === "harm" || kind === "gain") return;
  const echo = pending.queue.find((f) => f.echoes === frame.source)?.source;
  const same = JSON.stringify(frame.effect);
  // Each repeat is a run of frames whose first one carries the mark.
  const runs = pending.queue.reduce<Frame[][]>((out, f) => {
    const last = out[out.length - 1];
    if (last && last[0]!.source === f.source && !f.echoes && !f.resonates) last.push(f);
    else out.push([f]);
    return out;
  }, []);
  pending.queue = runs.flatMap((run) => {
    const { source, echoes, resonates } = run[0]!;
    if ((!echoes && !resonates) || (source !== frame.source && source !== echo)) return run;
    const kept = run.filter((f) => JSON.stringify(f.effect) !== same);
    if (kept.every((f) => hidesItself(f.effect))) return [];
    return kept.map((f, i) =>
      i === 0 ? { ...f, ...(echoes ? { echoes } : {}), ...(resonates ? { resonates } : {}) } : f,
    );
  });
};

/** Answer the open prompt. `choice` null means skip. */
const answer = (ctx: Ctx, by: Seat, action: Action) => {
  const { d, ev } = ctx;
  const at = ev.length;
  const pending = d.pending!;
  const p = pending.prompt!;
  const frame = pending.current!;
  const effect = frame.effect;
  /** Whose effect this is. Only a forced discard is answered by the other player. */
  const seat = pending.seat;

  if (p.type === "chooseHandCard") {
    if (action.type === "skipRest" || action.type === "pickCell") return "Choose a card to discard";
    const { hand } = d.players[by];
    if (action.type === "pickCard" && !hand.includes(action.card))
      return "That card is not in your hand";
    const [card, rng] =
      action.type === "pickCard"
        ? [action.card, d.rng]
        : (([j, next]) => [hand[j]!, next] as const)(randomInt(d.rng, hand.length));
    d.rng = rng;
    d.players[by].hand = hand.filter((id) => id !== card);
    d.players[by].void.push(card);
    ev.push({ type: "discarded", seat: by, card, def: d.cards[card]!.def });
    closePrompt(d);
    return emitEffect(ctx, seat, frame, [card], 1, at);
  }

  if (action.type === "skip" || action.type === "skipRest") {
    if (action.type === "skipRest") pending.skipRest = true;
    if (p.type === "chooseDeckCard" && !p.from) reshuffle(d, seat);
    declineRepeats(pending, frame);
    closePrompt(d);
    return emitSkip(ctx, seat, frame, "declined");
  }

  if (action.type === "pickCell") {
    if (p.type !== "chooseCell") return "Expected a card, not a cell";
    if (!p.options.some((c) => c.x === action.cell.x && c.y === action.cell.y))
      return "That cell is not an option";
    const found = findSlot(d, p.card)!;
    const to = cellIndex(d.config, action.cell);
    d.mats[found.mat][found.index] = null;
    d.mats[found.mat][to] = found.slot;
    ev.push({
      type: "moved",
      mat: found.mat,
      card: p.card,
      from: indexCell(d.config, found.index),
      to: action.cell,
    });
    closePrompt(d);
    return emitEffect(ctx, seat, frame, [p.card], 1, at);
  }

  if (action.type !== "pickCard") return "Expected a choice";
  if (p.type === "chooseCell") return "Expected a cell";

  if (p.type === "chooseDeckCard") {
    if (!p.options.some((o) => o.id === action.card)) return "That card is not an option";
    const player = d.players[seat];
    player.hand.push(action.card);
    if (p.from === "void") {
      player.void = player.void.filter((id) => id !== action.card);
      ev.push({ type: "recovered", seat, card: action.card, def: d.cards[action.card]!.def });
      closePrompt(d);
      return emitEffect(ctx, seat, frame, [action.card], 1, at);
    }
    player.deck = player.deck.filter((id) => id !== action.card);
    ev.push({ type: "searched", seat, card: action.card, def: d.cards[action.card]!.def });
    reshuffle(d, seat);
    closePrompt(d);
    return emitEffect(ctx, seat, frame, [action.card], 1, at);
  }

  if (!p.options.includes(action.card)) return "That card is not an option";
  const found = findSlot(d, action.card)!;
  const wardStops = found.mat !== seat && found.slot.ward;

  if (effect.op === "swap") {
    if (wardStops) {
      found.slot.ward = false;
      ev.push({ type: "wardBroken", mat: found.mat, card: action.card });
      closePrompt(d);
      return emitSkip(ctx, seat, frame, "warded");
    }
    if (pending.picked === null) {
      pending.picked = action.card;
      pending.prompt = {
        ...p,
        options: d.mats[found.mat].flatMap((s) => (s && s.id !== action.card ? [s.id] : [])),
      };
      return;
    }
    const first = findSlot(d, pending.picked)!;
    d.mats[first.mat][first.index] = found.slot;
    d.mats[found.mat][found.index] = first.slot;
    ev.push({
      type: "swapped",
      mat: found.mat,
      a: first.slot.id,
      b: found.slot.id,
      cellA: indexCell(d.config, found.index),
      cellB: indexCell(d.config, first.index),
    });
    closePrompt(d);
    return emitEffect(ctx, seat, frame, [first.slot.id, found.slot.id], 2, at);
  }

  if (effect.op === "move") {
    if (wardStops) {
      found.slot.ward = false;
      ev.push({ type: "wardBroken", mat: found.mat, card: action.card });
      closePrompt(d);
      return emitSkip(ctx, seat, frame, "warded");
    }
    pending.prompt = {
      type: "chooseCell",
      seat,
      source: frame.source,
      op: effect.op,
      kind: effect.kind,
      card: action.card,
      mat: found.mat,
      options: moveCells(d, effect, found.mat, found.index),
    };
    return;
  }

  const revealed: CardId[] = [];
  const done = applyToCard(ctx, seat, frame, action.card, revealed);
  closePrompt(d);
  if (!done) return emitSkip(ctx, seat, frame, "warded");
  for (const card of revealed) reveal(ctx, card, true);
  return emitEffect(ctx, seat, frame, [action.card], 1, at);
};

const reshuffle = (d: Draft, seat: Seat) => {
  const [deck, rng] = shuffle(d.players[seat].deck, d.rng);
  d.players[seat].deck = deck;
  d.rng = rng;
};

// ---------------------------------------------------------------------------
// Main-phase actions
// ---------------------------------------------------------------------------

const isFull = (d: Draft, mat: Seat) => d.mats[mat].every((s) => s !== null);

const play = (ctx: Ctx, seat: Seat, action: Extract<Action, { type: "play" }>) => {
  const { d, ev } = ctx;
  const p = d.players[seat];
  const mat = action.mat ?? seat;
  // A play onto the enemy mat spends an effect-granted hex play first, else a normal play.
  const hex = mat !== seat && p.hexPlays > 0;
  if (!hex && p.plays <= 0) return fail("NoPlaysLeft", "No plays left this turn");
  if (!p.hand.includes(action.card)) return fail("NotInHand", "That card is not in your hand");
  if (!inBounds(d.config, action.cell)) return fail("BadCell", "That cell is off the mat");
  if (mat !== seat && !((hex || d.config.hexPlay) && action.placement === "down"))
    return fail("BadCell", "You can only play face down onto the enemy mat");
  const i = cellIndex(d.config, action.cell);
  const occupant = d.mats[mat][i];
  if (occupant) {
    // You may always play over a card the opponent planted on your mat; it goes to their void.
    const planted = mat === seat && occupant.owner !== seat;
    if (!planted && !(d.config.fullMat === "replace" && mat === seat && isFull(d, seat)))
      return fail("CellTaken", "That cell is taken");
    d.mats[mat][i] = null;
    d.players[occupant.owner].void.push(occupant.id);
    ev.push({
      type: "destroyed",
      mat,
      card: occupant.id,
      def: d.cards[occupant.id]!.def,
      owner: occupant.owner,
      cell: action.cell,
      reason: "replaced",
    });
  }
  p.hand = p.hand.filter((c) => c !== action.card);
  if (hex) p.hexPlays -= 1;
  else p.plays -= 1;
  d.mats[mat][i] = {
    id: action.card,
    def: d.cards[action.card]!.def,
    owner: seat,
    face: action.placement === "down" ? "down" : "up",
    reversed: action.placement === "reversed",
    spent: false,
    ward: false,
    sigils: 0,
  };
  ev.push({
    type: "played",
    seat,
    card: action.card,
    def: d.cards[action.card]!.def,
    mat,
    cell: action.cell,
    placement: action.placement,
  });
  return null;
};

const flip = (ctx: Ctx, seat: Seat, action: Extract<Action, { type: "flip" }>) => {
  const { d, ev } = ctx;
  const p = d.players[seat];
  const found = findSlot(d, action.card);
  if (!found || found.mat !== seat || found.slot.owner !== seat || found.slot.face !== "down")
    return fail("NotFlippable", "You can only flip your own face-down cards in your spread");
  if (d.config.flipCost === "free") {
    if (p.flips <= 0) return fail("NoPlaysLeft", "No flips left this turn");
    p.flips -= 1;
  } else {
    if (p.plays <= 0) return fail("NoPlaysLeft", "Flipping uses your play, and none are left");
    p.plays -= 1;
  }
  found.slot.face = "up";
  found.slot.reversed = action.reversed;
  ev.push({
    type: "flipped",
    seat,
    card: action.card,
    def: found.slot.def,
    mat: seat,
    cell: indexCell(d.config, found.index),
    to: "up",
    reversed: action.reversed,
  });
  reveal(ctx, action.card, false);
  return null;
};

const invoke = (ctx: Ctx, seat: Seat, path: ReadonlyArray<CardId>) => {
  const { d, ev } = ctx;
  if (!isConnectedPath(d, seat, path))
    return fail("BadPath", "Path must be connected face-up cards in your spread, no repeats");
  const group = groupOf(d, seat, path[0]!)!;
  if (group.spent) return fail("Spent", "That constellation is spent until your next turn");
  const p = d.players[seat];
  const reach = reachOf(d.config, group.power, p.pathBonus);
  if (path.length > reach) return fail("PathTooLong", `This constellation reaches ${reach} cards`);
  if (path.length === 1) {
    if (!soloAllowed(d.config, p.solos))
      return fail("SoloUsed", "You have no more single-card invokes this turn");
    p.solos += 1;
  }
  for (const id of group.cards) findSlot(d, id)!.slot.spent = true;
  p.pathBonus = 0;
  p.longestPath = Math.max(p.longestPath, path.length);
  ev.push({
    type: "invoked",
    seat,
    path,
    cells: path.map((id) => indexCell(d.config, findSlot(d, id)!.index)),
    constellation: group.cards,
    power: group.power,
  });
  const len = path.length;
  const cells = path.map((id) => indexCell(d.config, findSlot(d, id)!.index));
  const gapAt = (i: number) => (i > 0 ? gapBetween(d, seat, cells[i - 1]!, cells[i]!) : 0);
  const resolving =
    d.config.resolution === "path"
      ? path.map((id, index) => ({ id, index, boost: 0 }))
      : [{ id: path[len - 1]!, index: len - 1, boost: len - 1 }];
  const queue = resolving.flatMap(({ id, index, boost }) => {
    const base = { source: id, index, pathLength: len, boost, gap: gapAt(index) };
    const before = index > 0 ? findSlot(d, path[index - 1]!)!.slot : null;
    return echoedEffects(findSlot(d, id)!.slot, before).map(({ effect, first }): Frame => ({
      ...base,
      effect,
      ...(first && before ? { echoes: before.id } : {}),
    }));
  });
  if (resonates(d.config, len)) {
    const echo = queue.filter((f) => f.index === len - 1 && f.effect.kind !== "harm");
    // Nothing to hear if no clause of it held the first time.
    if (echo.some((f) => !hidesItself(f.effect) && conditionHolds(d, seat, f, f.effect)))
      queue.push(...echo.map((f, i) => (i === 0 ? { ...f, resonates: true } : f)));
  }
  d.pending = { seat, queue, current: null, picked: null, prompt: null };
  return null;
};

/** Two cards from hand go under the deck, in random order, for one more play. */
const offer = (ctx: Ctx, seat: Seat, cards: readonly [CardId, CardId]) => {
  const { d, ev } = ctx;
  const p = d.players[seat];
  if (!canOffer(d, seat))
    return fail(
      "NoOffering",
      `You may offer while the opponent has ${OFFERING_GAP}+ more face-up cards`,
    );
  if (cards[0] === cards[1] || !cards.every((c) => p.hand.includes(c)))
    return fail("NotInHand", "Offer two different cards from your hand");
  const [under, rng] = shuffle(cards, d.rng);
  d.rng = rng;
  p.hand = p.hand.filter((c) => !cards.includes(c));
  p.deck.push(...under);
  p.offered = true;
  p.plays += 1;
  ev.push({ type: "offered", seat, cards });
  ev.push({ type: "extraPlay", seat, n: 1 });
  return null;
};

/**
 * Whether `seat` may make their offering: once a turn, with a card left over to play, and only
 * while the opponent has clearly more face-up cards. It is how a player who has fallen behind, or
 * had cards turned down, gets back into the game; open to the leader, it only ends games sooner.
 */
export const canOffer = (state: GameState | Draft, seat: Seat) => {
  const p = state.players[seat];
  if (!state.config.offering || p.offered || p.hand.length < OFFERING_HAND) return false;
  return gapInLight(state, seat) >= OFFERING_GAP;
};

/** Shuffle the opening hand back into the deck and draw as many cards. */
const mulligan = (ctx: Ctx, seat: Seat) => {
  const { d, ev } = ctx;
  const p = d.players[seat];
  if (!p.mulligan) return fail("NoMulligan", "You can only redraw your hand before you act");
  const n = p.hand.length;
  const [deck, rng] = shuffle([...p.deck, ...p.hand], d.rng);
  p.deck = deck;
  p.hand = [];
  d.rng = rng;
  ev.push({ type: "mulliganed", seat, n });
  drawCards(ctx, seat, n);
  return null;
};

const endTurn = (ctx: Ctx, seat: Seat) => {
  const { d, ev } = ctx;
  const p = d.players[seat];
  p.plays = 0;
  p.hexPlays = 0;
  p.flips = 0;
  p.pathBonus = 0;
  ev.push({ type: "turnEnded", seat });
  d.turn += 1;
  if (d.config.turnLimit > 0 && d.turn > d.config.turnLimit * 2) {
    d.winner = "draw";
    ev.push({ type: "drawn", reason: "turnLimit" });
    return;
  }
  startTurn(ctx, other(seat), true);
};

const checkWin = ({ d, ev }: Ctx) => {
  if (d.winner !== null) return;
  const met = [goalMet(d, 0), goalMet(d, 1)] as const;
  const winner: Seat | null = met[0] && met[1] ? d.active : met[0] ? 0 : met[1] ? 1 : null;
  if (winner === null) return;
  d.winner = winner;
  d.pending = null;
  ev.push({ type: "won", seat: winner, reason: "greatWork" });
};

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Apply one action for `seat`. Never throws for illegal input: returns an `ActionError`.
 * On success returns the new state and every event, unredacted (see `eventsFor`).
 */
export const applyAction = (state: GameState, seat: Seat, action: Action) => {
  if (state.winner !== null) return fail("GameOver", "The game is over");
  const ctx: Ctx = { d: clone(state), ev: [] };
  const { d, ev } = ctx;

  if (action.type === "concede") {
    d.winner = other(seat);
    d.pending = null;
    ev.push({ type: "won", seat: other(seat), reason: "concede" });
    return Result.succeed({ state: d as GameState, events: ev });
  }

  const pending = d.pending;
  if (pending?.prompt) {
    if (pending.prompt.seat !== seat) return fail("NotYourTurn", "Waiting on the other player");
    if (
      action.type !== "pickCard" &&
      action.type !== "pickCell" &&
      action.type !== "skip" &&
      action.type !== "skipRest"
    )
      return fail("PromptPending", "Answer the open prompt first");
    const problem = answer(ctx, seat, action);
    if (typeof problem === "string") return fail("BadChoice", problem);
  } else {
    if (seat !== d.active) return fail("NotYourTurn", "It is not your turn");
    const problem = (() => {
      switch (action.type) {
        case "play":
          return play(ctx, seat, action);
        case "flip":
          return flip(ctx, seat, action);
        case "invoke":
          return invoke(ctx, seat, action.path);
        case "mulligan":
          return mulligan(ctx, seat);
        case "offer":
          return offer(ctx, seat, action.cards);
        case "endTurn":
          endTurn(ctx, seat);
          return null;
        case "pickCard":
        case "pickCell":
        case "skip":
        case "skipRest":
          return fail("NoPrompt", "There is nothing to answer");
      }
    })();
    if (problem) return problem;
    d.players[seat].mulligan = false;
  }
  runQueue(ctx);
  settle(d.mats, state.mats);
  checkWin(ctx);
  return Result.succeed({ state: d as GameState, events: ev });
};

/**
 * Every action `seat` may take right now, except `concede` (always allowed).
 * With a prompt open: each option plus `skip`. Every result is accepted by `applyAction`.
 */
export const legalActions = (state: GameState, seat: Seat): ReadonlyArray<Action> => {
  if (state.winner !== null) return [];
  const pending = state.pending;
  if (pending?.prompt) {
    const p = pending.prompt;
    if (p.seat !== seat) return [];
    const skip: Action = { type: "skip" };
    if (p.type === "chooseHandCard")
      return [...p.options.map((card): Action => ({ type: "pickCard", card })), skip];
    const more = pending.queue.length > 0 ? [{ type: "skipRest" } as const] : [];
    if (p.type === "chooseCell")
      return [...p.options.map((cell): Action => ({ type: "pickCell", cell })), ...more, skip];
    if (p.type === "chooseDeckCard")
      return [...p.options.map((o): Action => ({ type: "pickCard", card: o.id })), ...more, skip];
    return [...p.options.map((card): Action => ({ type: "pickCard", card })), ...more, skip];
  }
  if (seat !== state.active) return [];
  const { config } = state;
  const player = state.players[seat];
  const out: Action[] = [];
  const hexCells = (card: CardId) =>
    state.mats[other(seat)].flatMap((s, i): Action[] =>
      s
        ? []
        : [{ type: "play", card, cell: indexCell(config, i), placement: "down", mat: other(seat) }],
    );
  if (player.plays > 0) {
    const mine = state.mats[seat];
    // Empty cells, and cells holding a card the opponent planted here (played over, it is destroyed).
    const free = mine.flatMap((s, i) => (s && s.owner === seat ? [] : [indexCell(config, i)]));
    const cells =
      config.fullMat === "replace" && mine.every((s) => s !== null)
        ? mine.map((_, i) => indexCell(config, i))
        : free;
    for (const card of player.hand) {
      for (const cell of cells)
        for (const placement of ["upright", "reversed", "down"] as const)
          out.push({ type: "play", card, cell, placement });
      if (config.hexPlay || player.hexPlays > 0) out.push(...hexCells(card));
    }
  } else if (player.hexPlays > 0) for (const card of player.hand) out.push(...hexCells(card));
  const canFlip = config.flipCost === "free" ? player.flips > 0 : player.plays > 0;
  if (canFlip)
    for (const slot of state.mats[seat])
      if (slot && slot.face === "down" && slot.owner === seat)
        for (const reversed of [false, true]) out.push({ type: "flip", card: slot.id, reversed });
  const adj = connections(state, seat);
  const solo = soloAllowed(config, player.solos);
  for (const group of constellations(state, seat)) {
    if (group.spent) continue;
    const reach = reachOf(config, group.power, player.pathBonus);
    for (const start of group.cards)
      for (const path of pathsFrom(adj, start, reach))
        if (path.length > 1 || solo) out.push({ type: "invoke", path });
  }
  if (canOffer(state, seat))
    player.hand.forEach((a, i) => {
      for (const b of player.hand.slice(i + 1)) out.push({ type: "offer", cards: [a, b] });
    });
  if (player.mulligan) out.push({ type: "mulligan" });
  out.push({ type: "endTurn" });
  return out;
};

/** The seat that must act next (prompt owner or active player), or null when the game is over. */
export const actingSeat = (state: GameState): Seat | null =>
  state.winner !== null ? null : (state.pending?.prompt?.seat ?? state.active);
