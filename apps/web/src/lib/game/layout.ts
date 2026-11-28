import type { Geo } from "./geo.ts";

/**
 * Where everything on the table goes, in logical pixels. The table is laid out once per
 * window size and mat size, then scaled to the window, so nothing moves while playing.
 *
 * Wide windows have a score line per player on top, a stage for the mats, and a bottom band
 * with the turn dock (left) and your hand (right). The stage shows both mats side by side, or
 * one mat alone as large as it goes; only the mats change between views. Tall windows stack
 * the mats.
 */
export type Box = {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
};

type Side = { readonly grid: Box; readonly cloth: Box; readonly head: Box; readonly col: Box };

/** What the table shows: the opponent's mat alone, both mats small, or yours alone. */
export type TableView = "far" | "both" | "near";

export type TableLayout = {
  readonly wide: boolean;
  /** Whether one mat can be looked at alone. Tall windows always show both. */
  readonly views: boolean;
  /** Everything between the score lines and the bottom band. */
  readonly stage: Box;
  /** The view switch. */
  readonly switcher: Box;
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
 * 2:3 by default, so a row of them is what limits two mats side by side; a tight gap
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
  view?: TableView;
}): TableLayout => {
  const { cols, rows, ratio, view = "both" } = o;
  const vw = Math.max(1, o.vw);
  const vh = Math.max(1, o.vh);
  const wide = vh <= vw * 1.08;

  if (wide) {
    const scale = Math.min(vw / 1280, vh / 720);
    const W = vw / scale;
    const H = vh / scale;
    // Cards are taller than wide, so the rows of a mat nearly fill a wide screen: every
    // pixel of height spent here comes straight out of the mats. Keep these tight.
    const PAD = 6;
    const HEAD = 50;
    const CLOTH = 8;
    const SEAM = 12;
    const GAP = 4;
    const BOTTOM = 112;
    const MENU = 40;
    const DOCK = 470;
    const SWITCH = 210;
    const colW = (W - PAD * 2 - SEAM) / 2;
    const clothY = PAD + HEAD + GAP;
    const bottomY = H - BOTTOM;
    const stage = at(PAD, clothY, W - PAD * 2, bottomY - GAP - clothY);
    const tallest = stage.h - CLOTH * 2;
    /** The mat that fits a box this wide, cards as large as the stage allows. */
    const fit = (boxW: number, gxMax: number) => {
      const w = solve((w) => {
        const g = grid(cols, rows, w, ratio);
        return g.width + CLOTH * 2 <= boxW && g.height <= tallest;
      });
      // Spare width goes between the cards, up to a share of their width.
      const gx = cols > 1 ? Math.min((boxW - CLOTH * 2 - cols * w) / (cols - 1), w * gxMax) : 0;
      // Where the width is what limits the cards there is height to spare: rows get the same
      // gap as columns, never more.
      const h = w * ratio;
      const gy = rows > 1 ? Math.max(h * GY, Math.min(gx, (tallest - rows * h) / (rows - 1))) : 0;
      return grid(cols, rows, w, ratio, gx, gy);
    };
    const both = fit(colW, GX_MAX);
    // One mat alone takes the stage. Its gaps stay modest, so it still reads as one grid.
    const geo = view === "both" ? both : fit(stage.w, 0.5);
    const clothW = geo.width + CLOTH * 2;
    const clothH = geo.height + CLOTH * 2;
    const cy = clothY + (stage.h - clothH) / 2;
    // The far mat is always to the left of the near one. Looking at one alone, the other is a
    // screen away on its own side, so going between views is one move of the eye.
    const far0 = PAD;
    const near0 = PAD + colW + SEAM;
    const mid = (W - clothW) / 2;
    const clothX = {
      both: [far0 + (colW - clothW) / 2, near0 + (colW - clothW) / 2],
      far: [mid, mid + W],
      near: [mid - W, mid],
    }[view];
    const menu = at(W - PAD - MENU, PAD, MENU, MENU);
    // The view switch sits between the two score lines, which are the same width.
    const headW = (menu.x - 10 - far0 - SWITCH - 24) / 2;
    const switcher = at(far0 + headW + 12, PAD + 2, SWITCH, 34);
    const side = (x: number, cx: number, head: Box): Side => ({
      col: at(x, PAD, colW, H - PAD * 2),
      cloth: at(cx, cy, clothW, clothH),
      grid: at(cx + CLOTH, cy + CLOTH, geo.width, geo.height),
      head,
    });
    const far = side(far0, clothX[0]!, at(far0, PAD, headW, HEAD));
    const near = side(near0, clothX[1]!, at(switcher.x + SWITCH + 12, PAD, headW, HEAD));
    // Hand cards are larger than mat cards and wide enough on screen to show their names.
    // The band is short, so they hang below the window; hovering lifts one clear. Sized from
    // the two-mat view, so the hand is the same in every view.
    const room = H - bottomY;
    const hw = Math.min(132, Math.max(both.w * 1.3, 122 / scale), (room - 6) / 0.42 / ratio);
    const hh = hw * ratio;
    return {
      wide,
      views: true,
      scale,
      W,
      H,
      geo,
      far,
      near,
      stage,
      switcher,
      dock: at(far.col.x, bottomY, DOCK, room - PAD),
      // The hand takes everything to the right of the dock, so a big hand still fits whole.
      hand: {
        ...at(far.col.x + DOCK + 10, bottomY + 6, W - PAD - (far.col.x + DOCK + 10), room - 6),
        cardW: hw,
        cardH: hh,
        tuck: Math.max(0, hh - room + 6),
      },
      menu,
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
    views: false,
    stage: at(x, farCloth.y, clothW, nearCloth.y + clothH - farCloth.y),
    switcher: at(0, 0, 0, 0),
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
