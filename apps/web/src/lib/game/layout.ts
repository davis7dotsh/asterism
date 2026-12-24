import type { Geo } from "./geo.ts";

/**
 * Where everything on the table goes, in logical pixels. The table is laid out once per
 * window size and mat size, then scaled to the window, so nothing moves while playing.
 *
 * Wide windows have a score bar per player on top, a stage for the mats, and a shelf along the
 * foot: what is going on (left), your hand (middle), what you can do about it (right). The stage
 * shows both mats side by side, or one mat alone as large as it goes; only the mats change
 * between views. Tall windows stack the mats, with the shelf under them.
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
  /** A phone on its side: one line of score, and everything drawn large enough for a finger. */
  readonly short: boolean;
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
  /** The dark board the dock, the hand and the main button stand on. */
  readonly shelf: Box;
  /** Whose turn, what you can do, prompts and the opponent's last move. */
  readonly dock: Box;
  /** The one main button (End turn, Invoke, Skip…) and the smaller one that goes with it. */
  readonly act: { readonly main: Box; readonly side: Box };
  /**
   * `tuck`: how much of a resting hand card hangs below the window. `rise`: how far the hand can
   * come up in this view without covering a mat. `grownW`: a card's width when read in place.
   */
  readonly hand: Box & {
    readonly cardW: number;
    readonly cardH: number;
    readonly tuck: number;
    readonly rise: number;
    readonly grownW: number;
  };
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
    // Scaled like a desktop a phone on its side would be unreadable. It gets fewer pixels of its own instead.
    const short = vh < 500;
    const scale = short
      ? Math.max(0.74, Math.min(vh / 488, vw / 1040))
      : Math.min(vw / 1280, vh / 720);
    const W = vw / scale;
    const H = vh / scale;
    // Cards are taller than wide, so the rows of a mat nearly fill a wide screen: every
    // pixel of height spent here comes straight out of the mats. Keep these tight.
    const PAD = 6;
    const HEAD = short ? 42 : 56;
    const CLOTH = 8;
    const SEAM = 12;
    const GAP = 3;
    const BOTTOM = short ? 102 : 112;
    const MENU = 40;
    const DOCK = short ? 330 : 372;
    const ACT = short ? 160 : 172;
    const SWITCH = 198;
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
    const headW = (menu.x - 10 - far0 - SWITCH - 20) / 2;
    const switcher = at(far0 + headW + 10, short ? PAD : PAD + 3, SWITCH, short ? 40 : 34);
    const side = (x: number, cx: number, head: Box): Side => ({
      col: at(x, PAD, colW, H - PAD * 2),
      cloth: at(cx, cy, clothW, clothH),
      grid: at(cx + CLOTH, cy + CLOTH, geo.width, geo.height),
      head,
    });
    const far = side(far0, clothX[0]!, at(far0, PAD, headW, HEAD));
    const near = side(near0, clothX[1]!, at(switcher.x + SWITCH + 10, PAD, headW, HEAD));
    // Hand cards are larger than mat cards at every window size: this is where you read them.
    // The band is short, so they hang below the window; the one under the pointer grows clear.
    const room = H - bottomY;
    const hw = Math.min(150, Math.max(128, 112 / scale));
    const hh = hw * ratio;
    const tuck = Math.max(0, hh - room + 8);
    const handX = far0 + DOCK + 10;
    const actX = W - PAD - ACT;
    return {
      wide,
      short,
      views: true,
      scale,
      W,
      H,
      geo,
      far,
      near,
      stage,
      switcher,
      shelf: at(0, bottomY, W, room),
      dock: at(far0 + 4, bottomY + 2, DOCK, room - 6),
      act: short
        ? { side: at(actX, bottomY + 5, ACT, 40), main: at(actX, bottomY + 49, ACT, 48) }
        : { side: at(actX, bottomY + 8, ACT, 32), main: at(actX, bottomY + 45, ACT, 58) },
      // The hand takes everything between the dock and the buttons, so a big hand still fits whole.
      hand: {
        ...at(handX, bottomY + 8, actX - 14 - handX, room - 8),
        cardW: hw,
        cardH: hh,
        tuck,
        // The bare cloth under the mats in the two-mat view, less a little air.
        rise: Math.min(tuck, Math.max(0, bottomY - (cy + clothH) - 10)),
        grownW: Math.min(236, (H * 0.47) / ratio),
      },
      menu,
    };
  }

  // Tall: far header, far mat, near mat, near header, then the shelf: dock and hand.
  // Phones scale down to fit; tablets stay near 1:1 so text keeps its size and the mats get the room.
  const scale = Math.min(vw / 440, vh / 800, 1.05);
  const W = vw / scale;
  const H = vh / scale;
  const PAD = 10;
  const HEAD = 52;
  const CALL = 6;
  const CLOTH = 10;
  const PANEL = 136;
  const ACT = 132;
  const handW = (w: number) => Math.min(104, Math.max(72, w * 1.7));
  const handStrip = (w: number) => handW(w) * ratio + 14;
  const fits = (w: number) => {
    const g = grid(cols, rows, w, ratio);
    const width = PAD * 2 + g.width + CLOTH * 2;
    const height = 6 + HEAD * 2 + (g.height + CLOTH * 2) * 2 + CALL + 4 + PANEL + handStrip(w);
    return width <= W && height <= H;
  };
  const w = solve(fits);
  const geo = grid(cols, rows, w, ratio);
  const clothW = geo.width + CLOTH * 2;
  const clothH = geo.height + CLOTH * 2;
  const used = 6 + HEAD * 2 + clothH * 2 + CALL + 4 + PANEL + handStrip(w);
  const spare = Math.max(0, H - used);
  const x = (W - clothW) / 2;
  let y = 6 + spare * 0.3;
  const farHead = at(PAD, y, W - PAD * 2 - 44, HEAD - 4);
  y += HEAD;
  const farCloth = at(x, y, clothW, clothH);
  y += clothH + CALL;
  const nearCloth = at(x, y, clothW, clothH);
  y += clothH + 4;
  const nearHead = at(PAD, y, W - PAD * 2 - 44, HEAD - 4);
  y += HEAD;
  const shelf = at(0, y, W, H - y);
  const dock = at(PAD, y + 4, W - PAD * 2, PANEL - 4);
  const act = {
    main: at(W - PAD - ACT, y + 6, ACT, 42),
    side: at(W - PAD - ACT, y + 51, ACT, 38),
  };
  y += PANEL + spare * 0.3;
  const hw = handW(w);
  const col = at(PAD, PAD, W - PAD * 2, H - PAD * 2);
  return {
    wide,
    short: false,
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
    shelf,
    dock,
    act,
    hand: {
      ...at(PAD, y, W - PAD * 2, H - y),
      cardW: hw,
      cardH: hw * ratio,
      tuck: 0,
      rise: 0,
      grownW: Math.min(210, W * 0.46),
    },
    menu: at(W - PAD - 36, farHead.y + 4, 36, 36),
  };
};
