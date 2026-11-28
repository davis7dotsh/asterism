import type { Geo } from "./geo.ts";

/**
 * Where everything on the table goes, in logical pixels. The table is laid out once per
 * window size and mat size, then scaled to the window, so nothing moves while playing.
 *
 * Wide windows split into two equal columns, one per player: a score line on top, the mat
 * under it as large as the height allows, and a bottom band with the turn dock (left) and
 * your hand (right). Nothing takes permanent width beside the mats. Tall windows stack the mats.
 */
export type Box = {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
};

type Side = { readonly grid: Box; readonly cloth: Box; readonly head: Box; readonly col: Box };

export type TableLayout = {
  readonly wide: boolean;
  readonly scale: number;
  readonly W: number;
  readonly H: number;
  readonly geo: Geo;
  /** The far (opponent) and near (you) mats, their score lines, and the column each owns. */
  readonly far: Side;
  readonly near: Side;
  /** Whose turn, what you can do, prompts and the opponent's last move. */
  readonly dock: Box;
  /** `tuck`: how much of a resting hand card hangs below the window; hover lifts it clear. */
  readonly hand: Box & { readonly cardW: number; readonly cardH: number; readonly tuck: number };
  /** The corner menu button. */
  readonly menu: Box;
};

/**
 * Smallest column gap, as a share of the card width: room for a link and its wall. Cards are
 * 2:3 by default, so five of them across is what limits a mat in most windows; a tight gap
 * here is what keeps them large enough to read.
 */
const GX = 0.17;
/** Widest: past this a mat reads as loose cards, not a grid. */
const GX_MAX = 1.25;
const GY = 0.11;

const grid = (
  cols: number,
  rows: number,
  w: number,
  ratio: number,
  gx = w * GX,
  gy = w * ratio * GY,
): Geo => {
  const h = w * ratio;
  return {
    cols,
    rows,
    w,
    h,
    gx,
    gy,
    width: cols * w + (cols - 1) * gx,
    height: rows * h + (rows - 1) * gy,
  };
};

/** Largest card width (to 0.5px) for which `fits` holds. */
const solve = (fits: (w: number) => boolean, max = 240) => {
  let lo = 8;
  let hi = max;
  while (hi - lo > 0.5) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
};

const at = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });

export const tableLayout = (o: {
  vw: number;
  vh: number;
  cols: number;
  rows: number;
  ratio: number;
}): TableLayout => {
  const { cols, rows, ratio } = o;
  const vw = Math.max(1, o.vw);
  const vh = Math.max(1, o.vh);
  const wide = vh <= vw * 1.08;

  if (wide) {
    const scale = Math.min(vw / 1280, vh / 720);
    const W = vw / scale;
    const H = vh / scale;
    // Cards are twice as tall as wide, so three rows of them nearly fill a wide screen: every
    // pixel of height spent here comes straight out of the mats. Keep these tight.
    const PAD = 6;
    const HEAD = 50;
    const CLOTH = 8;
    const SEAM = 12;
    const GAP = 4;
    const BOTTOM = 112;
    const MENU = 40;
    const DOCK = 470;
    const colW = (W - PAD * 2 - SEAM) / 2;
    const fits = (w: number) => {
      const g = grid(cols, rows, w, ratio);
      return (
        g.width + CLOTH * 2 <= colW && PAD + HEAD + GAP + g.height + CLOTH * 2 + GAP + BOTTOM <= H
      );
    };
    const w = solve(fits);
    // Cards as large as the height allows; spare width goes between them, so the mats span the window.
    const gx = cols > 1 ? Math.min((colW - CLOTH * 2 - cols * w) / (cols - 1), w * GX_MAX) : 0;
    // Where the width is what limits the cards there is height to spare: rows get the same gap
    // as columns (never more), and the rest goes to the hand below, which then shows more of itself.
    const h = w * ratio;
    const tallest = H - (PAD + HEAD + GAP + CLOTH * 2 + GAP + BOTTOM);
    const gy = rows > 1 ? Math.max(h * GY, Math.min(gx, (tallest - rows * h) / (rows - 1))) : 0;
    const geo = grid(cols, rows, w, ratio, gx, gy);
    const clothW = geo.width + CLOTH * 2;
    const clothH = geo.height + CLOTH * 2;
    const clothY = PAD + HEAD + GAP;
    const bottomY = clothY + clothH + GAP;
    const side = (x: number): Side => {
      const cx = x + (colW - clothW) / 2;
      return {
        col: at(x, PAD, colW, H - PAD * 2),
        cloth: at(cx, clothY, clothW, clothH),
        grid: at(cx + CLOTH, clothY + CLOTH, geo.width, geo.height),
        head: at(x, PAD, colW - MENU - 10, HEAD),
      };
    };
    const far = side(PAD);
    const near = side(PAD + colW + SEAM);
    // Hand cards are larger than mat cards and wide enough on screen to show their names.
    // The band is short, so they hang below the window; hovering lifts one clear.
    const room = H - bottomY;
    const hw = Math.min(132, Math.max(w * 1.3, 122 / scale), (room - 6) / 0.42 / ratio);
    const hh = hw * ratio;
    return {
      wide,
      scale,
      W,
      H,
      geo,
      far,
      near,
      dock: at(far.col.x, bottomY, DOCK, room - PAD),
      // The hand takes everything to the right of the dock, so a big hand still fits whole.
      hand: {
        ...at(far.col.x + DOCK + 10, bottomY + 6, W - PAD - (far.col.x + DOCK + 10), room - 6),
        cardW: hw,
        cardH: hh,
        tuck: Math.max(0, hh - room + 6),
      },
      menu: at(W - PAD - MENU, PAD, MENU, MENU),
    };
  }

  // Tall: menu row, far header, far mat, near mat, near header, dock, hand.
  // Phones scale down to fit; tablets stay near 1:1 so text keeps its size and the mats get the room.
  const scale = Math.min(vw / 440, vh / 800, 1.05);
  const W = vw / scale;
  const H = vh / scale;
  const PAD = 10;
  const HEAD = 44;
  const CALL = 8;
  const CLOTH = 10;
  const PANEL = 132;
  const handW = (w: number) => Math.min(96, Math.max(58, w * 1.25));
  const handStrip = (w: number) => handW(w) * ratio + 8;
  const fits = (w: number) => {
    const g = grid(cols, rows, w, ratio);
    const width = PAD * 2 + g.width + CLOTH * 2;
    const height = PAD + HEAD * 2 + (g.height + CLOTH * 2) * 2 + CALL + PANEL + handStrip(w) + PAD;
    return width <= W && height <= H;
  };
  const w = solve(fits);
  const geo = grid(cols, rows, w, ratio);
  const clothW = geo.width + CLOTH * 2;
  const clothH = geo.height + CLOTH * 2;
  const used = HEAD * 2 + clothH * 2 + CALL + PANEL + handStrip(w);
  const spare = Math.max(0, H - PAD * 2 - used);
  const x = (W - clothW) / 2;
  let y = PAD + spare * 0.3;
  const farHead = at(PAD, y, W - PAD * 2 - 44, HEAD - 6);
  y += HEAD;
  const farCloth = at(x, y, clothW, clothH);
  y += clothH + CALL;
  const nearCloth = at(x, y, clothW, clothH);
  y += clothH + 6;
  const nearHead = at(PAD, y, W - PAD * 2 - 44, HEAD - 6);
  y += HEAD - 6;
  const dock = at(PAD, y, W - PAD * 2, PANEL);
  y += PANEL;
  const hw = handW(w);
  const col = at(PAD, PAD, W - PAD * 2, H - PAD * 2);
  return {
    wide,
    scale,
    W,
    H,
    geo,
    far: {
      col,
      cloth: farCloth,
      grid: at(farCloth.x + CLOTH, farCloth.y + CLOTH, geo.width, geo.height),
      head: farHead,
    },
    near: {
      col,
      cloth: nearCloth,
      grid: at(nearCloth.x + CLOTH, nearCloth.y + CLOTH, geo.width, geo.height),
      head: nearHead,
    },
    dock,
    hand: { ...at(PAD, y, W - PAD * 2, H - y), cardW: hw, cardH: hw * ratio, tuck: 0 },
    menu: at(W - PAD - 36, farHead.y, 36, 36),
  };
};
