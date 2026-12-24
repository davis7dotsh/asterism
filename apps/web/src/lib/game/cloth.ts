/**
 * The drawing of one mat's cloth: the wells its cards lie in, the figure embroidered on it, the
 * gold braid round it and the fringe at its ends. Everything is a pure function of a few numbers,
 * and drawn once for them: a cloth holds thousands of stitches, so a move on the table, or going
 * back to a view already seen, must never draw it again.
 */
import { type Rand, rng, starPath, stroke } from "#lib/theme/pencil.ts";

export type ClothSpec = {
  readonly side: 0 | 1;
  /** The cloth. */
  readonly w: number;
  readonly h: number;
  /** Where the first cell starts on it, the size of a cell, and the gaps between cells. */
  readonly x: number;
  readonly y: number;
  readonly cols: number;
  readonly rows: number;
  readonly cw: number;
  readonly ch: number;
  readonly gx: number;
  readonly gy: number;
};

const n = (v: number) => String(Math.round(v * 10) / 10);

/** A whole ring as path data. */
const ring = (cx: number, cy: number, r: number) =>
  `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 1 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 1 ${n(-r * 2)} 0`;

/** A moon of `lit` (0 new, 1 full), drawn as its outline and the line where the light ends. */
const moon = (cx: number, cy: number, r: number, lit: number, waning: boolean) => {
  const side = waning ? -1 : 1;
  const inner = Math.abs(1 - 2 * lit) * r;
  const bulge = lit < 0.5 ? (side > 0 ? 0 : 1) : side > 0 ? 1 : 0;
  return lit <= 0 || lit >= 1
    ? ""
    : `M${n(cx)} ${n(cy - r)}A${n(r)} ${n(r)} 0 0 ${side > 0 ? 1 : 0} ${n(cx)} ${n(cy + r)}A${n(Math.max(0.1, inner))} ${n(r)} 0 0 ${bulge} ${n(cx)} ${n(cy - r)}Z`;
};

/** Your cloth: a planisphere. Rings, the months marked off round them, and the moon's month. */
const planisphere = (r: Rand, cx: number, cy: number, R: number) => {
  let ticks = "";
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const long = i % 6 === 0;
    const [p, q] = long ? [0.84, 0.93] : [0.885, 0.93];
    ticks += `M${n(cx + Math.cos(a) * R * p)} ${n(cy + Math.sin(a) * R * p)}L${n(cx + Math.cos(a) * R * q)} ${n(cy + Math.sin(a) * R * q)}`;
  }
  let moons = "";
  let filled = "";
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const [x, y, m] = [cx + Math.cos(a) * R * 0.7, cy + Math.sin(a) * R * 0.7, R * 0.062];
    moons += ring(x, y, m);
    if (i === 4) filled += ring(x, y, m * 0.86);
    else if (i) filled += moon(x, y, m * 0.94, i < 4 ? i / 4 : (8 - i) / 4, i > 4);
  }
  // The sun at the middle: a ring with long and short flames by turns, each a curve.
  let sun = ring(cx, cy, R * 0.13);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const to = R * (i % 2 ? 0.24 : 0.33);
    const w = 0.13;
    const at = (rad: number, t: number) =>
      `${n(cx + Math.cos(t) * rad)} ${n(cy + Math.sin(t) * rad)}`;
    sun += `M${at(R * 0.155, a - w)}Q${at(to * 0.72, a - w * 0.5)} ${at(to, a + 0.05)}Q${at(to * 0.72, a + w * 0.9)} ${at(R * 0.155, a + w)}`;
  }
  // The path of the sun through the year, off centre as it is on a real one.
  const ecliptic = ring(cx + R * 0.09, cy - R * 0.07, R * 0.47);
  let seeds = "";
  for (let i = 0; i < 40; i++) {
    const a = r() * Math.PI * 2;
    const rad = R * (0.4 + r() * 0.2);
    seeds += starPath(r, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, 1.6 + r() * 1.8);
  }
  return {
    lines:
      ring(cx, cy, R) +
      ring(cx, cy, R * 0.955) +
      ring(cx, cy, R * 0.82) +
      ring(cx, cy, R * 0.59) +
      ecliptic +
      sun +
      moons,
    fine: ticks + seeds,
    filled,
  };
};

/** Their cloth: a rose. Petals laid over one another round a dark eye, thorns between them. */
const rose = (_: Rand, cx: number, cy: number, R: number) => {
  const at = (rad: number, a: number) =>
    `${n(cx + Math.cos(a) * rad)} ${n(cy + Math.sin(a) * rad)}`;
  const petals = (count: number, from: number, to: number, wide: number, turn = 0) => {
    let d = "";
    for (let i = 0; i < count; i++) {
      const a = ((i + turn) / count) * Math.PI * 2 - Math.PI / 2;
      d += `M${at(from, a)}C${at((from + to) * 0.42, a - wide)} ${at(to * 0.92, a - wide * 0.9)} ${at(to, a)}C${at(to * 0.92, a + wide * 0.9)} ${at((from + to) * 0.42, a + wide)} ${at(from, a)}`;
    }
    return d;
  };
  let thorns = "";
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) / 24) * Math.PI * 2 - Math.PI / 2;
    thorns += `M${at(R * 0.955, a - 0.045)}Q${at(R * 0.9, a)} ${at(R * 0.86, a + 0.035)}Q${at(R * 0.93, a + 0.03)} ${at(R * 0.955, a + 0.05)}`;
  }
  let beads = "";
  for (let i = 0; i < 12; i++)
    beads += ring(
      cx + Math.cos((i / 6) * Math.PI) * R * 0.75,
      cy + Math.sin((i / 6) * Math.PI) * R * 0.75,
      R * 0.018,
    );
  return {
    lines:
      ring(cx, cy, R) +
      ring(cx, cy, R * 0.955) +
      petals(12, R * 0.3, R * 0.8, 0.3) +
      petals(12, R * 0.2, R * 0.58, 0.28, 0.5) +
      petals(6, R * 0.08, R * 0.34, 0.42) +
      ring(cx, cy, R * 0.08),
    fine: petals(12, R * 0.4, R * 0.68, 0.14) + beads,
    filled: thorns,
  };
};

const draw = (s: ClothSpec) => {
  const { w, h, side } = s;
  const r = rng(Math.round(w) * 31 + Math.round(h) * 7 + side * 977);
  const rad = (deg: number) => (deg * Math.PI) / 180;

  // Threads run out at the two ends of the cloth.
  const fringe = ["", ""];
  for (const [edge, out] of [
    [0, -1],
    [w, 1],
  ] as const)
    for (let y = 3; y < h - 2; y += 1.7 + r() * 1.3) {
      const l = 3.5 + r() * 3.5;
      fringe[r() < 0.6 ? 0 : 1] += stroke(
        r,
        edge - out * 2,
        y,
        edge + out * l,
        y + (r() - 0.5) * 3.4,
        0.6,
        9999,
      );
    }

  // The nap of the cloth: long soft strokes, none like another, so the tile under them is not seen.
  const nap = ["", ""];
  for (let i = Math.round((w * h) / 7000); i > 0; i--) {
    const x = r() * w;
    const y = r() * h;
    const a = rad(-32) + (r() - 0.5) * 0.5;
    const l = 40 + r() * 110;
    const [dx, dy] = [Math.cos(a) * l, Math.sin(a) * l];
    const cx = (v: number) => Math.max(6, Math.min(w - 6, v));
    const cy = (v: number) => Math.max(6, Math.min(h - 6, v));
    nap[i % 2] += stroke(r, cx(x - dx), cy(y - dy), cx(x + dx), cy(y + dy), 2.5, 60);
  }

  // A well for every cell: sunk into the cloth, its corners tacked down with a stitch each way.
  let wells = "";
  let shade = "";
  let lip = "";
  let tacks = "";
  let hearts = "";
  const c = 5;
  for (let row = 0; row < s.rows; row++)
    for (let col = 0; col < s.cols; col++) {
      const x = s.x + col * (s.cw + s.gx);
      const y = s.y + row * (s.ch + s.gy);
      const [x2, y2] = [x + s.cw, y + s.ch];
      wells += `M${n(x + c)} ${n(y)}H${n(x2 - c)}Q${n(x2)} ${n(y)} ${n(x2)} ${n(y + c)}V${n(y2 - c)}Q${n(x2)} ${n(y2)} ${n(x2 - c)} ${n(y2)}H${n(x + c)}Q${n(x)} ${n(y2)} ${n(x)} ${n(y2 - c)}V${n(y + c)}Q${n(x)} ${n(y)} ${n(x + c)} ${n(y)}Z`;
      shade += `M${n(x + 0.8)} ${n(y2 - c)}V${n(y + c)}Q${n(x + 0.8)} ${n(y + 0.8)} ${n(x + c)} ${n(y + 0.8)}H${n(x2 - c)}`;
      lip += `M${n(x2)} ${n(y + c)}V${n(y2 - c)}Q${n(x2)} ${n(y2 + 0.3)} ${n(x2 - c)} ${n(y2 + 0.3)}H${n(x + c)}`;
      const l = Math.min(11, s.cw * 0.13);
      for (const [px, py, sx, sy] of [
        [x, y, 1, 1],
        [x2, y, -1, 1],
        [x2, y2, -1, -1],
        [x, y2, 1, -1],
      ] as const)
        tacks +=
          stroke(r, px + sx * 2.5, py + sy * 2.5, px + sx * (2.5 + l), py + sy * 2.5, 0.35, 9999) +
          stroke(r, px + sx * 2.5, py + sy * 2.5, px + sx * 2.5, py + sy * (2.5 + l), 0.35, 9999);
      hearts += starPath(r, x + s.cw / 2, y + s.ch / 2, Math.min(6, s.cw * 0.065), 4);
    }

  const R = Math.min(h * 0.46, w * 0.46);
  const figure = (side === 0 ? planisphere : rose)(r, w / 2, h / 2, R);
  // A wide cloth has a small companion either side, so the figure sits in the middle of something.
  const spare = w / 2 - R;
  let wings = "";
  if (spare > R * 0.45)
    for (const k of [-1, 1]) {
      const x = w / 2 + k * (R + spare * 0.5);
      const q = Math.min(spare * 0.36, h * 0.24);
      wings += ring(x, h / 2, q) + ring(x, h / 2, q * 0.9);
      wings +=
        side === 0 ? moon(x, h / 2, q * 0.66, 0.24, k > 0) : rose(r, x, h / 2, q * 0.86).lines;
    }

  // The braid: two rows of slanted satin stitches laid against each other over a dark cord.
  let cord = "";
  const braid = ["", "", ""];
  const mid = 3.4;
  const half = 2.7;
  for (const [ax, ay, bx, by] of [
    [mid, mid, w - mid, mid],
    [w - mid, mid, w - mid, h - mid],
    [w - mid, h - mid, mid, h - mid],
    [mid, h - mid, mid, mid],
  ] as const) {
    const len = Math.hypot(bx - ax, by - ay);
    const [ux, uy] = [(bx - ax) / len, (by - ay) / len];
    cord += `M${n(ax)} ${n(ay)}L${n(bx)} ${n(by)}`;
    for (let t = 1; t < len - 1; t += 2.7 + r() * 0.3)
      for (const k of [-1, 1]) {
        const [px, py] = [ax + ux * t, ay + uy * t];
        // Light falls from above: stitches on the upper half of the cord catch it.
        const pick = r();
        const tone = pick < 0.2 ? 2 : pick < 0.62 ? 1 : 0;
        braid[tone] +=
          `M${n(px)} ${n(py)}l${n(ux * 2.4 + uy * half * k)} ${n(uy * 2.4 - ux * half * k)}`;
      }
  }
  // A knot at each corner.
  const knots = [
    [mid, mid],
    [w - mid, mid],
    [w - mid, h - mid],
    [mid, h - mid],
  ]
    .map(([x, y]) => ring(x!, y!, 4.2) + ring(x!, y!, 1.6))
    .join("");
  const line = `M${n(mid * 2.3)} ${n(mid * 2.3)}H${n(w - mid * 2.3)}V${n(h - mid * 2.3)}H${n(mid * 2.3)}Z`;

  return { fringe, nap, wells, shade, lip, tacks, hearts, figure, wings, cord, braid, knots, line };
};

export type ClothArt = ReturnType<typeof draw>;

const kept = new Map<string, ClothArt>();
/** The cloth for these numbers: drawn the first time, handed back after that. */
export const clothArt = (s: ClothSpec): ClothArt => {
  const key = Object.values(s)
    .map((v) => Math.round(v * 10))
    .join();
  const known = kept.get(key);
  if (known) return known;
  // A window being dragged makes a new size every frame: keep only the last few.
  if (kept.size > 24) kept.delete(kept.keys().next().value!);
  const art = draw(s);
  kept.set(key, art);
  return art;
};
