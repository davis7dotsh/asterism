/**
 * Where things are on screen, for everything drawn over the table: cards, cells, hands, decks and
 * voids, in window pixels, measured from the live page.
 */
import type { CardId } from "@asterism/game";
import type { Anchor } from "./cues.ts";

/** The middle of something, its size as drawn, and how far it is turned. */
export type Place = {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Degrees. */
  readonly turn: number;
};

const first = (selector: string) => {
  for (const el of document.querySelectorAll<HTMLElement>(selector)) if (el.offsetParent) return el;
  return null;
};

/** A card on a mat or in your hand; wherever it lies, when not told which. */
export const cardEl = (card: CardId, where?: "mat" | "hand") =>
  (where !== "hand" ? first(`[data-card="${card}"]`) : null) ??
  (where !== "mat" ? first(`[data-hand="${card}"]`) : null);

/** A hand card laid out larger over the table: the opening hand, the offering. */
export const heldEl = (card: CardId) => first(`[data-held="${card}"]`);

/** Size and turn of an element that may itself be tilted: the box round a tilted card is too big. */
export const placeOf = (el: HTMLElement): Place => {
  const r = el.getBoundingClientRect();
  const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
  const turn = (Math.atan2(m.b, m.a) * 180) / Math.PI;
  const at = { x: r.left + r.width / 2, y: r.top + r.height / 2, turn };
  if (Math.abs(turn) < 0.05) return { ...at, w: r.width, h: r.height };
  const [w, h] = [el.offsetWidth || 1, el.offsetHeight || 1];
  const [c, s] = [Math.abs(m.a), Math.abs(m.b)];
  const k = r.width / ((w * c + h * s) / Math.hypot(m.a, m.b) || 1);
  return { ...at, w: w * k, h: h * k };
};

export const placeOfCard = (card: CardId): Place | null => {
  const el = cardEl(card);
  return el ? placeOf(el) : null;
};

/** A count by a name is an icon and a number: a card flying to it shrinks to about its height. */
const ICON_CARD = 1.25;

/** Where a flight starts or ends when its card is not on the table to be measured. */
export const placeOfAnchor = (a: Anchor, ratio: number): Place | null => {
  switch (a.at) {
    case "point":
      return { x: a.x, y: a.y, w: 0, h: 0, turn: 0 };
    case "cell": {
      const el = first(`[data-spot="${a.mat},${a.cell.x},${a.cell.y}"]`);
      return el ? placeOf(el) : null;
    }
    default: {
      const el = first(`[data-zone="${a.at}:${a.seat}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      // Your own hand is a wide band: a card joins it where its last card is.
      if (r.height > 60) {
        const cards = el.querySelectorAll<HTMLElement>("[data-hand]");
        const last = cards[cards.length - 1];
        if (last) return placeOf(last);
        return {
          x: r.left + r.width / 2,
          y: r.top + r.height / 2,
          w: r.height / ratio,
          h: r.height,
          turn: 0,
        };
      }
      const h = r.height * ICON_CARD;
      return { x: r.left + h * 0.4, y: r.top + r.height / 2, w: h / ratio, h, turn: 0 };
    }
  }
};
