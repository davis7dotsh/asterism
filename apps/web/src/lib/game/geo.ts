import type { Cell, EffectOp, Port } from "@asterism/game";

/** Card and gap sizes for one mat, in table pixels. */
export type Geo = {
  readonly cols: number;
  readonly rows: number;
  /** Card width and height. */
  readonly w: number;
  readonly h: number;
  readonly gx: number;
  readonly gy: number;
  /** Grid size without padding. */
  readonly width: number;
  readonly height: number;
};

/** Largest cards that fit `cols × rows` in a box, leaving room between them for sight lines. */
export const fitMat = (
  boxW: number,
  boxH: number,
  cols: number,
  rows: number,
  ratio: number,
): Geo => {
  const gyR = 0.2;
  const gxMin = 0.5;
  let h = boxH / (rows + (rows - 1) * gyR);
  let w = h / ratio;
  if (cols * w + (cols - 1) * gxMin * w > boxW) {
    w = boxW / (cols + (cols - 1) * gxMin);
    h = w * ratio;
  }
  const gy = h * gyR;
  // Spread out horizontally when there is room: longer sight lines read better.
  const gx = cols > 1 ? Math.min((boxW - cols * w) / (cols - 1), w * 1.1) : 0;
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

export const cellBox = (g: Geo, c: Cell) => ({ x: c.x * (g.w + g.gx), y: c.y * (g.h + g.gy) });

export const cellCenter = (g: Geo, c: Cell) => {
  const b = cellBox(g, c);
  return { x: b.x + g.w / 2, y: b.y + g.h / 2 };
};

/** Where a port sits on the edge of a card at `c`. */
export const portPoint = (g: Geo, c: Cell, p: Port) => {
  const b = cellBox(g, c);
  switch (p) {
    case "N":
      return { x: b.x + g.w / 2, y: b.y };
    case "S":
      return { x: b.x + g.w / 2, y: b.y + g.h };
    case "E":
      return { x: b.x + g.w, y: b.y + g.h / 2 };
    case "W":
      return { x: b.x, y: b.y + g.h / 2 };
  }
};

export const OPPOSITE: Record<Port, Port> = { N: "S", E: "W", S: "N", W: "E" };
export const STEP: Record<Port, readonly [number, number]> = {
  N: [0, -1],
  E: [1, 0],
  S: [0, 1],
  W: [-1, 0],
};

export const KIND_COLOR = {
  gain: "#74c69d",
  shape: "#e9c46a",
  harm: "#e5675f",
  guard: "#6fd0c8",
  mark: "#b892f0",
  plain: "#f4f1ea",
} as const;

export const ACCENT = "#4DABF7";

/** Verb for a prompt's effect op. */
const OPS = {
  draw: "Draw",
  search: "Search",
  extraPlay: "Play again",
  hexPlay: "Play on their mat",
  extendPath: "Longer path",
  move: "Move",
  swap: "Swap",
  rotate: "Turn",
  flip: "Flip",
  destroy: "Destroy",
  bounce: "Return to hand",
  ward: "Ward",
  mark: "Mark",
  recover: "Take back",
  echo: "Echo",
  discard: "Discard",
} satisfies Record<EffectOp, string>;
/** A prompt carries its op as plain text. */
export const OP_LABEL: Readonly<Record<string, string>> = OPS;
