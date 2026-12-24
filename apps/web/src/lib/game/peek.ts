/** Where a card read in passing opens: beside the one under the pointer, off its constellation. */
import { type PlayerView, type Seat, indexCell } from "@asterism/game";
import { cellBox } from "./geo.ts";
import type { Box, TableLayout } from "./layout.ts";
import type { Inspect } from "./table.svelte.ts";

export type PeekBox = {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  /** Where it grows from: how far off that is, and how much smaller. */
  readonly from: { readonly x: number; readonly y: number; readonly k: number };
  /** The words it uses. Null where there is no room for them (hold or right-click the card instead). */
  readonly slips: { readonly x: number; readonly y: number; readonly w: number } | null;
};

const GAP = 10;
const SLIPS = 208;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(Math.max(lo, hi), v));
const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

export const peekBox = (o: {
  L: TableLayout;
  card: Inspect;
  view: PlayerView;
  near: Seat;
  ratio: number;
  mirror: boolean;
}): PeekBox => {
  const { L, card, view, near, ratio, mirror } = o;
  const w = L.hand.grownW;
  const h = w * ratio;
  const over = card.over ?? near;
  const side = over === near ? L.near : L.far;

  // A Great Work, from a score bar: it hangs from its own painting.
  if (!card.from) {
    const x = L.wide && over === near ? side.head.x + side.head.w - w : side.head.x;
    const below = side.head.y + side.head.h + 8;
    const y = below + h < L.H ? below : side.head.y - h - 8;
    return { x, y, w, from: { x: 0, y: -h * 0.3, k: 0.5 }, slips: null };
  }

  const at = { x: card.from.x / L.scale, y: card.from.y / L.scale, w: card.from.w };
  if (!L.wide) {
    // Over the other mat, which is above or below.
    const mat = over === near ? L.far.cloth : L.near.cloth;
    const all = w + GAP + SLIPS;
    const x = clamp(at.x - all / 2, 6, L.W - all - 6);
    const y = clamp(mat.y + (mat.h - h) / 2, 6, L.H - h - 6);
    return {
      x,
      y,
      w,
      from: { x: at.x - (x + w / 2), y: at.y - (y + h / 2), k: at.w / w },
      slips: { x: x + w + GAP, y: y + 4, w: Math.min(SLIPS, L.W - x - w - GAP - 6) },
    };
  }

  const group = view.players[over].constellations.find((c) => card.id && c.cards.includes(card.id));
  const kin = view.mats[over].flatMap((s, i) => {
    if (!s || s.id === card.id || !group?.cards.includes(s.id)) return [];
    const c = indexCell(view.config, i);
    const turned = mirror && over !== near;
    const b = cellBox(
      L.geo,
      turned ? { x: view.config.cols - 1 - c.x, y: view.config.rows - 1 - c.y } : c,
    );
    return [{ x: side.grid.x + b.x, y: side.grid.y + b.y, w: L.geo.w, h: L.geo.h }];
  });

  const all = w + GAP + SLIPS;
  const y = clamp(at.y - h / 2, L.stage.y, L.stage.y + L.stage.h - h);
  const places = [
    { x: at.x + at.w / 2 + 14, right: true },
    { x: at.x - at.w / 2 - 14 - all, right: false },
  ].map((p) => {
    const box = { x: clamp(p.x, 6, L.W - all - 6), y, w: all, h };
    const hidden = kin.reduce((sum, k) => sum + overlap(box, k), 0) / (L.geo.w * L.geo.h);
    // Pushed back over the card itself it is no use at all.
    const off = Math.abs(box.x - p.x) / at.w;
    return { ...p, x: box.x, cost: hidden + off * 20 };
  });
  const [a, b] = places as [(typeof places)[0], (typeof places)[0]];
  const best = b.cost < a.cost ? b : a;
  const x = best.right ? best.x : best.x + SLIPS + GAP;
  return {
    x,
    y,
    w,
    from: { x: at.x - (x + w / 2), y: at.y - (y + h / 2), k: at.w / w },
    slips: { x: best.right ? x + w + GAP : best.x, y: y + 4, w: SLIPS },
  };
};
