import { getCard } from "./cards.ts";
import { type Board, constellations, gapBetween, locate, resonates, spanOf } from "./geometry.ts";
import { echoedEffects, hidesItself, isBehind } from "./engine.ts";
import type { Condition, Amount, CardId, CardEffect, EffectKind, Seat, Target } from "./schema.ts";

const WORDS = ["no", "one", "two", "three"];
const count = (n: number) => WORDS[n] ?? String(n);
const plural = (n: number, word: string) =>
  `${n === 1 ? "a" : count(n)} ${word}${n === 1 ? "" : "s"}`;
const article = (rest: string) => (/^[aeiou]/i.test(rest) ? `an ${rest}` : `a ${rest}`);
const title = (tag: string) => tag[0]!.toUpperCase() + tag.slice(1);

/** The target as card text words it: "a face-down enemy card", "one of your lesser cards". */
const whose = (t: Target, showFaceUp = false, faceImplied = false) => {
  if (t.pick === "self") return "this card";
  const face = faceImplied
    ? ""
    : t.face === "down"
      ? "face-down "
      : t.face === "up" && showFaceUp
        ? "face-up "
        : "";
  const kind = `${t.lesser ? "lesser " : ""}${t.zone ? `${t.zone} ` : ""}`;
  if (t.pick === "all") {
    if (t.scope === "constellation") return "every card in this constellation";
    if (t.scope === "row" || t.scope === "column" || t.scope === "cross") {
      const who =
        t.side === "enemy"
          ? `${face}${kind}enemy card`
          : t.side === "own"
            ? `of your ${face}${kind}cards`
            : `${face}${kind}card`;
      return `each ${who} in this ${t.scope === "cross" ? "row and column" : t.scope}`;
    }
    if (t.zone && t.side === "own") return `each of your ${face}${kind}cards`;
    if (t.side === "own") return `all your ${face}${kind}cards`;
    if (t.side === "enemy") return `every ${face}${kind}enemy card`;
    return `every ${face}${kind}card`;
  }
  const tag = t.tag ? `${title(t.tag)} ` : "";
  const line = t.scope ? ` in this ${t.scope === "cross" ? "row or column" : t.scope}` : "";
  if (t.side === "own")
    return `${t.excludeSelf ? "another" : "one"} of your ${face}${kind}${tag}cards${line}`;
  if (t.side === "enemy") return `${article(`${face}${kind}${tag}enemy card`)}${line}`;
  return `any ${face}${kind}${tag}card${line}`;
};

const amountText = (a: Amount, resolved: number | null, word: string) =>
  resolved !== null
    ? plural(resolved, word)
    : typeof a === "number"
      ? plural(a, word)
      : a.per === "before"
        ? `a ${word} for each card before it on the path`
        : a.per === "columnsSpanned"
          ? `a ${word} per column this constellation spans`
          : a.per === "rowsSpanned"
            ? `a ${word} per row this constellation spans`
            : `a ${word} per ${title(a.tag)} card in this constellation`;

const within = (t: Target) =>
  t.pick === "self" || t.side === "any"
    ? "within its mat"
    : t.side === "own"
      ? "within your mat"
      : "within their mat";

/** Short plain description of one effect step, in the same words the cards use. */
export const describeEffect = (e: CardEffect, resolved: number | null = null) => {
  switch (e.op) {
    case "draw":
      return `Draw ${amountText(e.n, resolved, "card")}`;
    case "search":
      return `Search your deck for ${e.tag ? `a ${title(e.tag)}` : "any"} card${e.orDraw ? ", or draw a card" : ""}`;
    case "extraPlay":
      return `Play ${count(resolved ?? e.n)} more card${(resolved ?? e.n) === 1 ? "" : "s"}`;
    case "extendPath": {
      const n = resolved ?? e.n;
      return `The next path you invoke may be ${n} card${n === 1 ? "" : "s"} longer`;
    }
    case "move":
      return e.slide
        ? `Slide ${whose(e.target)} to the far end of its row or column`
        : `Move ${whose(e.target)} ${within(e.target)}`;
    case "hexPlay": {
      const n = resolved ?? e.n;
      return `Play ${n === 1 ? "a card" : `${count(n)} cards`} face down on the enemy mat`;
    }
    case "swap":
      return `Swap two ${e.side === "enemy" ? "enemy cards" : e.side === "own" ? "of your cards" : "cards on one mat"}`;
    case "rotate":
      return `Reverse ${whose(e.target, true)}, or turn it back upright`;
    case "flip":
      // "Flip one of your lesser cards face up": face-down is implied, as on the cards.
      return `Flip ${whose(e.target, false, e.to === "up" && e.target.pick === "one")} face ${e.to}`;
    case "destroy":
      return `Destroy ${whose(e.target)}`;
    case "bounce":
      return `Return ${whose(e.target)} to ${e.target.pick !== "self" && e.target.side === "own" ? "your" : "its owner's"} hand`;
    case "ward":
      return `Ward ${whose(e.target)}`;
    case "mark":
      return typeof e.n === "object" && e.n.per === "before" && resolved === null
        ? `Put a sigil on ${whose(e.target)} for each card before it on the path`
        : `Put ${amountText(e.n, resolved, "sigil")} on ${whose(e.target)}`;
    case "recover":
      return "Take a card from your void into your hand";
    case "echo":
      return "Repeat the card before it on the path";
    case "discard":
      return `Your opponent discards ${plural(resolved ?? e.n, "hand card")}`;
  }
};

export type EffectPreview = {
  readonly op: CardEffect["op"];
  readonly kind: EffectKind;
  readonly text: string;
  /** False when it is sure to do nothing: its condition fails on this path, or there is no room. */
  readonly active: boolean;
  /** The clause it hangs on, if any (an echo brings the copied card's). */
  readonly when: Condition | null;
};

export type CardPreview = {
  readonly card: CardId;
  readonly def: string;
  /** 0-based position on the path. */
  readonly index: number;
  /** Resonance: this card ends a path long enough to resolve it twice. */
  readonly twice: boolean;
  readonly effects: ReadonlyArray<EffectPreview>;
};

/** Effects that ask for a choice, so the player may skip them. */
const asks = (e: CardEffect) =>
  e.op === "swap" ||
  e.op === "search" ||
  e.op === "recover" ||
  ("target" in e && e.target.pick === "one");

/** A `GameState` has hands, a `PlayerView` counts them; a bare board has neither. */
type Held = { readonly hand?: ReadonlyArray<CardId>; readonly handCount?: number };

/**
 * What each card on `path` would do if invoked, in resolution order. Static: targets are
 * not chosen and hidden information is not consulted. Works on a `PlayerView` too.
 */
export const previewInvoke = (
  board: Board & { readonly players?: readonly [Held, Held] },
  seat: Seat,
  path: ReadonlyArray<CardId>,
): ReadonlyArray<CardPreview> => {
  const len = path.length;
  const group = constellations(board, seat).find((c) => c.cards.includes(path[0] ?? ""));
  const slotOf = (id: CardId) => locate(board, id)?.slot ?? null;
  const tagCount = (tag: string) =>
    (group?.cards ?? []).filter((id) =>
      getCard(slotOf(id)?.def ?? null).tags.some((t) => t === tag),
    ).length;
  const cells = path.map((id) => locate(board, id)?.cell ?? null);
  const gapAt = (i: number) => {
    const a = cells[i - 1];
    const b = cells[i];
    return i > 0 && a && b ? gapBetween(board, seat, a, b) : 0;
  };
  const resolving =
    board.config.resolution === "path"
      ? path.map((card, index) => ({ card, index, boost: 0 }))
      : len > 0
        ? [{ card: path[len - 1]!, index: len - 1, boost: len - 1 }]
        : [];
  const { sigilCap, handLimit } = board.config;
  const held = board.players?.[seat].handCount ?? board.players?.[seat].hand?.length;
  /** Cards effects may still bring into the hand, counted down along the path. */
  let space = handLimit > 0 && held !== undefined ? Math.max(0, handLimit - held) : Infinity;
  return resolving.map(({ card, index, boost }) => {
    const slot = slotOf(card);
    const def = getCard(slot?.def ?? null);
    const before = index > 0 ? slotOf(path[index - 1]!) : null;
    const effects = slot ? echoedEffects(slot, before).map((x) => x.effect) : [];
    const holds = (when: Condition | undefined) =>
      !when
        ? true
        : when.if === "behind"
          ? isBehind(board, seat)
          : when.if === "pathPosition"
            ? index + 1 >= when.n
            : when.if === "leap"
              ? index > 0 && gapAt(index) >= when.n
              : index === len - 1 && len >= when.n;
    const amountOf = (amount: Amount) =>
      typeof amount === "number"
        ? amount + Math.floor(boost / 2)
        : amount.per === "before"
          ? index
          : amount.per === "columnsSpanned"
            ? spanOf(board, seat, group?.cards ?? []).columns
            : amount.per === "rowsSpanned"
              ? spanOf(board, seat, group?.cards ?? []).rows
              : tagCount(amount.tag);
    const steps = effects.map((e) => {
      const full = "n" in e ? amountOf(e.n) : null;
      const own = e.op === "mark" && e.target.pick === "self";
      const most = own && slot && sigilCap > 0 ? sigilCap - slot.sigils : Infinity;
      const brings = e.op === "draw" || e.op === "search" || e.op === "recover";
      const n = full === null ? null : Math.min(full, most, e.op === "draw" ? space : Infinity);
      const active = holds(e.when) && n !== 0 && !(brings && space === 0);
      if (active && brings) space -= n ?? 1;
      return { e, active, n: n === 0 ? full : n };
    });
    // A card pays for acting by turning itself down: not when nothing else on it can happen.
    const acts = steps.filter((s) => s.active && !hidesItself(s.e));
    const skippable = acts.every((s) => asks(s.e));
    const pays = (s: (typeof steps)[number]) => hidesItself(s.e) && s.active && acts.length > 0;
    return {
      card,
      def: def.id,
      index,
      twice:
        index === len - 1 &&
        resonates(board.config, len) &&
        acts.some((s) => s.e.kind !== "harm") &&
        !steps.some(pays),
      effects: steps.map((s) => ({
        op: s.e.op,
        kind: s.e.kind,
        text: `${describeEffect(s.e, s.n)}${pays(s) && skippable ? ", unless you skip" : ""}`,
        active: hidesItself(s.e) ? pays(s) : s.active,
        when: s.e.when ?? null,
      })),
    };
  });
};
