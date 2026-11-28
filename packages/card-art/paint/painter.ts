/**
 * The painter: a reference picture in, a gouache painting out. Pure and deterministic: typed
 * arrays in, typed arrays out, every random choice drawn from one seeded generator.
 *
 * How it paints, in the order a painter would:
 *  1. A toned ground in the scheme's dark colour.
 *  2. Layers from the largest brush to the smallest. A layer looks at a copy of the reference
 *     blurred to its own brush size, finds where the canvas is furthest from it, and lays
 *     strokes there, darkest first. The first layer blocks the whole picture in; every later one
 *     only works where the error is still above its threshold, and the smallest brushes only
 *     where the salience hint says the eye goes.
 *  3. A stroke starts at the worst point of its grid cell and is pulled along the form: across
 *     the reference's colour gradient, or along the direction hint, bending as the field bends.
 *     It rides over a slow change of colour and stops at a sudden one (an edge). It carries one
 *     colour, the mean of what it passed over, nudged in value and warmth as if mixed on a
 *     palette: that nudge is the broken colour of a painted form. The small brushes only work
 *     where the error is large, so a form is built by form-sized strokes and not tidied into a
 *     copy of the reference by a thousand chips.
 *  4. The footprint is a filbert: a rounded, loaded start, bristles that each carry their own
 *     amount of paint and run dry at their own point, so the tail breaks into streaks. The form
 *     brushes make a flick: set down narrow, pressed out, lifted off to a point. At an edge a
 *     stroke is narrowed up to it on that side; edges are lost and found, kept exact along some
 *     stretches and let go along others, and always kept where the `crisp` hint says.
 *  5. Every stroke also writes a height (thicker at the start and along its edges, furrowed by
 *     the bristles). At the end the height field is lit from the upper left: that is the relief.
 */

export type Layer = {
  /** Brush half-width, art units. */
  readonly r: number;
  /** Stroke length range, in brush widths. */
  readonly len: readonly [number, number];
  /** Mean error (0..1.7) in a grid cell above which a stroke is laid. 0 = always (block-in). */
  readonly thresh: number;
  /** How far the reference may drift from the stroke's colour before the stroke stops. */
  readonly tol: number;
  /** Salience below which this brush is not used at all. */
  readonly minSal: number;
  /** Threshold and tolerance multiplier where salience is 0 (looser background). */
  readonly loose: number;
  /** Grid pitch in brush half-widths. */
  readonly grid: number;
  readonly passes: number;
  /** Palette jitter: [value, chroma]. */
  readonly jitter: readonly [number, number];
  /** How dry the tail runs, 0..1. */
  readonly dry: number;
  /** 0..1: clip the footprint where the reference is a different colour (exact edges). */
  readonly clip: number;
};

export type PaintParams = {
  readonly layers: ReadonlyArray<Layer>;
  /** Relief strength: how strongly the height field is lit. */
  readonly relief: number;
  /** Width (art units) of the band at the picture's edge where the ground is left showing. */
  readonly edge: number;
  /** Default stroke angle (degrees, y down) where the reference has no form to follow. */
  readonly hand: number;
  /**
   * How far (art units) the hand wanders off the reference's exact outlines. A reference is
   * vector-perfect; nothing painted is. Every edge is bent a little before painting starts.
   */
  readonly tremor: number;
};

export const DEFAULT_PARAMS: PaintParams = {
  layers: [
    {
      r: 6.5,
      len: [1.4, 3.6],
      thresh: 0,
      tol: 0.3,
      minSal: 0,
      loose: 1.5,
      grid: 1.25,
      passes: 1,
      jitter: [0.05, 0.035],
      dry: 0.7,
      clip: 0,
    },
    {
      r: 4.3,
      len: [1.5, 5],
      thresh: 0.085,
      tol: 0.2,
      minSal: 0,
      loose: 1.5,
      grid: 1.2,
      passes: 2,
      jitter: [0.065, 0.05],
      dry: 0.65,
      clip: 0,
    },
    {
      r: 2.9,
      len: [1.5, 7],
      thresh: 0.08,
      tol: 0.17,
      minSal: 0,
      loose: 2.1,
      grid: 1.2,
      passes: 2,
      jitter: [0.085, 0.065],
      dry: 0.55,
      clip: 0.2,
    },
    {
      r: 1.9,
      len: [1.8, 10],
      thresh: 0.085,
      tol: 0.15,
      minSal: 0.2,
      loose: 2.6,
      grid: 1.2,
      passes: 2,
      jitter: [0.085, 0.065],
      dry: 0.45,
      clip: 0.5,
    },
    {
      r: 1.25,
      len: [1.6, 12],
      thresh: 0.1,
      tol: 0.13,
      minSal: 0.4,
      loose: 2.6,
      grid: 1.2,
      passes: 2,
      jitter: [0.06, 0.045],
      dry: 0.35,
      clip: 0.8,
    },
    {
      r: 0.8,
      len: [1.5, 12],
      thresh: 0.115,
      tol: 0.115,
      minSal: 0.6,
      loose: 2.6,
      grid: 1.25,
      passes: 2,
      jitter: [0.03, 0.02],
      dry: 0.28,
      clip: 1,
    },
    {
      r: 0.5,
      len: [1.5, 10],
      thresh: 0.135,
      tol: 0.11,
      minSal: 0.85,
      loose: 2.6,
      grid: 1.3,
      passes: 1,
      jitter: [0.02, 0.012],
      dry: 0.22,
      clip: 1,
    },
  ],
  relief: 1,
  edge: 7,
  hand: -58,
  tremor: 0.6,
};

export type Hints = {
  readonly w: number;
  readonly h: number;
  /** RGBA, white on transparent: where the eye goes. */
  readonly salience?: Uint8Array;
  /** RGBA: R, G = cos and sin of twice the stroke angle, alpha = how firmly. */
  readonly direction?: Uint8Array;
  /** RGBA, white on transparent: edges to keep exact. */
  readonly crisp?: Uint8Array;
  /** RGBA: small lights in their own colours on transparent, each laid last as one dab. */
  readonly specks?: Uint8Array;
};

export type PaintJob = {
  /** Size of the working canvas in pixels. */
  readonly w: number;
  readonly h: number;
  /** Working pixels per art unit. */
  readonly unit: number;
  /** The reference, RGBA, w×h. */
  readonly ref: Uint8Array;
  readonly hints?: Hints;
  /** Toned ground, 0..255. */
  readonly ground: readonly [number, number, number];
  readonly seed: number;
  /** Centre and radii (pixels) of the default focal area, used when there is no salience hint. */
  readonly focus: {
    readonly cx: number;
    readonly cy: number;
    readonly rx: number;
    readonly ry: number;
  };
  readonly params?: PaintParams;
};

export type Painting = {
  readonly w: number;
  readonly h: number;
  /** Planar colour, 0..1, relief already applied. */
  readonly r: Float32Array;
  readonly g: Float32Array;
  readonly b: Float32Array;
  readonly strokes: number;
};

// ---------------------------------------------------------------------------
// Small maths
// ---------------------------------------------------------------------------

export const makeRandom = (seed: number) => {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const hashString = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** One horizontal box pass with clamped edges. */
const boxPass = (
  src: Float32Array,
  dst: Float32Array,
  w: number,
  h: number,
  rad: number,
  vertical: boolean,
) => {
  const n = vertical ? h : w;
  const lines = vertical ? w : h;
  const step = vertical ? w : 1;
  const span = rad * 2 + 1;
  for (let l = 0; l < lines; l++) {
    const base = vertical ? l : l * w;
    let sum = 0;
    for (let i = -rad; i <= rad; i++) sum += src[base + (i < 0 ? 0 : i >= n ? n - 1 : i) * step]!;
    for (let i = 0; i < n; i++) {
      dst[base + i * step] = sum / span;
      const out = i - rad;
      const inn = i + rad + 1;
      sum += src[base + (inn >= n ? n - 1 : inn) * step]! - src[base + (out < 0 ? 0 : out) * step]!;
    }
  }
};

/** Gaussian blur as three box passes each way. Returns a new plane. */
export const blur = (src: Float32Array, w: number, h: number, sigma: number) => {
  const out = new Float32Array(src);
  if (sigma < 0.35) return out;
  const tmp = new Float32Array(src.length);
  const rad = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
  for (let i = 0; i < 3; i++) {
    boxPass(out, tmp, w, h, rad, false);
    boxPass(tmp, out, w, h, rad, true);
  }
  return out;
};

/** Smooth value noise, 0..1, from an integer lattice hash. */
const lattice = (x: number, y: number, seed: number) => {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const noise = (x: number, y: number, seed: number) => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = lattice(xi, yi, seed);
  const b = lattice(xi + 1, yi, seed);
  const c = lattice(xi, yi + 1, seed);
  const d = lattice(xi + 1, yi + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
};

/** Hint plane (value × alpha, 0..1) resampled to the working size. */
const hintPlane = (data: Uint8Array | undefined, hw: number, hh: number, w: number, h: number) => {
  if (!data) return undefined;
  const small = new Float32Array(hw * hh);
  for (let i = 0; i < hw * hh; i++) small[i] = (data[i * 4]! * data[i * 4 + 3]!) / 65025;
  return resample(small, hw, hh, w, h);
};

/** Bilinear resample of a plane. */
const resample = (src: Float32Array, sw: number, sh: number, w: number, h: number) => {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const fy = Math.min(sh - 1, ((y + 0.5) * sh) / h - 0.5);
    const y0 = Math.max(0, Math.floor(fy));
    const y1 = Math.min(sh - 1, y0 + 1);
    const ty = Math.max(0, fy - y0);
    for (let x = 0; x < w; x++) {
      const fx = Math.min(sw - 1, ((x + 0.5) * sw) / w - 0.5);
      const x0 = Math.max(0, Math.floor(fx));
      const x1 = Math.min(sw - 1, x0 + 1);
      const tx = Math.max(0, fx - x0);
      const a = src[y0 * sw + x0]! * (1 - tx) + src[y0 * sw + x1]! * tx;
      const b = src[y1 * sw + x0]! * (1 - tx) + src[y1 * sw + x1]! * tx;
      out[y * w + x] = a * (1 - ty) + b * ty;
    }
  }
  return out;
};

/** Box downsample by a whole factor. */
const shrink = (src: Float32Array, w: number, h: number, f: number) => {
  const ow = Math.floor(w / f);
  const oh = Math.floor(h / f);
  const out = new Float32Array(ow * oh);
  for (let y = 0; y < oh; y++)
    for (let x = 0; x < ow; x++) {
      let sum = 0;
      for (let j = 0; j < f; j++)
        for (let i = 0; i < f; i++) sum += src[(y * f + j) * w + x * f + i]!;
      out[y * ow + x] = sum / (f * f);
    }
  return out;
};

// ---------------------------------------------------------------------------
// Paint
// ---------------------------------------------------------------------------

const FIELD_DIV = 4;
const BRISTLE_STEPS = 24;

export const paint = (job: PaintJob): Painting => {
  const { w, h, unit } = job;
  const P = job.params ?? DEFAULT_PARAMS;
  const n = w * h;
  const rnd = makeRandom(job.seed);
  const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 0.85;

  // Reference, planar.
  const refR = new Float32Array(n);
  const refG = new Float32Array(n);
  const refB = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    refR[i] = job.ref[i * 4]! / 255;
    refG[i] = job.ref[i * 4 + 1]! / 255;
    refB[i] = job.ref[i * 4 + 2]! / 255;
  }

  // The hand's tremor: the whole reference (and its hints) bent by a slow, small displacement.
  const tremor = P.tremor * unit;
  const wave = 10 * unit;
  const tseed = job.seed ^ 0x7e3;
  const warpX = new Float32Array(n);
  const warpY = new Float32Array(n);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      warpX[i] = x + (noise(x / wave, y / wave, tseed) - 0.5) * 2 * tremor;
      warpY[i] = y + (noise(x / wave + 31.7, y / wave + 11.3, tseed) - 0.5) * 2 * tremor;
    }
  const warp = (src: Float32Array) => {
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const fx = Math.min(w - 1.001, Math.max(0, warpX[i]!));
      const fy = Math.min(h - 1.001, Math.max(0, warpY[i]!));
      const x0 = fx | 0;
      const y0 = fy | 0;
      const tx = fx - x0;
      const ty = fy - y0;
      const j = y0 * w + x0;
      out[i] =
        (src[j]! * (1 - tx) + src[j + 1]! * tx) * (1 - ty) +
        (src[j + w]! * (1 - tx) + src[j + w + 1]! * tx) * ty;
    }
    return out;
  };
  if (tremor > 0) {
    refR.set(warp(refR));
    refG.set(warp(refG));
    refB.set(warp(refB));
  }

  // Small copies for the direction field and the default salience.
  const fw = Math.floor(w / FIELD_DIV);
  const fh = Math.floor(h / FIELD_DIV);
  const fn = fw * fh;
  const smR = shrink(refR, w, h, FIELD_DIV);
  const smG = shrink(refG, w, h, FIELD_DIV);
  const smB = shrink(refB, w, h, FIELD_DIV);
  const funit = unit / FIELD_DIV;

  // Salience: the hint where there is one, and always a share of "where the detail is".
  const detail = new Float32Array(fn);
  {
    const s = 0.6 * funit;
    const [bR, bG, bB] = [blur(smR, fw, fh, s), blur(smG, fw, fh, s), blur(smB, fw, fh, s)];
    for (let y = 1; y < fh - 1; y++)
      for (let x = 1; x < fw - 1; x++) {
        const i = y * fw + x;
        let m = 0;
        for (const p of [bR, bG, bB]) {
          const gx = p[i + 1]! - p[i - 1]!;
          const gy = p[i + fw]! - p[i - fw]!;
          m += gx * gx + gy * gy;
        }
        detail[i] = Math.sqrt(m);
      }
  }
  const detailSoft = blur(detail, fw, fh, 3.5 * funit);
  let dmax = 1e-6;
  for (let i = 0; i < fn; i++) if (detailSoft[i]! > dmax) dmax = detailSoft[i]!;
  const salSmall = new Float32Array(fn);
  const f = job.focus;
  for (let y = 0; y < fh; y++)
    for (let x = 0; x < fw; x++) {
      const i = y * fw + x;
      const dx = (x * FIELD_DIV - f.cx) / f.rx;
      const dy = (y * FIELD_DIV - f.cy) / f.ry;
      const blob = Math.exp(-(dx * dx + dy * dy) * 1.2);
      const d = Math.min(1, (detailSoft[i]! / dmax) * 1.6);
      salSmall[i] = clamp01(0.12 + 0.5 * blob + 0.75 * d * (0.35 + 0.65 * blob));
    }
  const sal = resample(salSmall, fw, fh, w, h);
  const hw = job.hints?.w ?? 0;
  const hh = job.hints?.h ?? 0;
  const bent = (p: Float32Array | undefined) => (p && tremor > 0 ? warp(p) : p);
  const salHint = bent(hintPlane(job.hints?.salience, hw, hh, w, h));
  if (salHint) for (let i = 0; i < n; i++) sal[i] = Math.max(salHint[i]!, 0.4 * sal[i]!);
  const crisp = bent(hintPlane(job.hints?.crisp, hw, hh, w, h));

  // Direction hint, as a double-angle vector field at field resolution.
  const dirX = new Float32Array(fn);
  const dirY = new Float32Array(fn);
  const dirA = new Float32Array(fn);
  if (job.hints?.direction) {
    const d = job.hints.direction;
    const [px, py, pa] = [
      new Float32Array(hw * hh),
      new Float32Array(hw * hh),
      new Float32Array(hw * hh),
    ];
    for (let i = 0; i < hw * hh; i++) {
      const a = d[i * 4 + 3]! / 255;
      pa[i] = a;
      px[i] = (d[i * 4]! / 127.5 - 1) * a;
      py[i] = (d[i * 4 + 1]! / 127.5 - 1) * a;
    }
    dirX.set(resample(px, hw, hh, fw, fh));
    dirY.set(resample(py, hw, hh, fw, fh));
    dirA.set(resample(pa, hw, hh, fw, fh));
  }

  // Canvas: toned ground with a breath of variation; height: the faint tooth of the board.
  const cR = new Float32Array(n);
  const cG = new Float32Array(n);
  const cB = new Float32Array(n);
  const H = new Float32Array(n);
  const gseed = job.seed ^ 0x51ed;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const v = 1 + (noise(x / (unit * 9), y / (unit * 9), gseed) - 0.5) * 0.16;
      cR[i] = (job.ground[0] / 255) * v;
      cG[i] = (job.ground[1] / 255) * v;
      cB[i] = (job.ground[2] / 255) * v;
      H[i] = (noise(x / 2.3, y / 2.3, gseed + 7) - 0.5) * 0.05;
    }

  // Stroke scratch: nearest distance to the centreline, arc position, signed lateral offset.
  const sD = new Float32Array(n).fill(1e9);
  const sS = new Float32Array(n);
  const sT = new Float32Array(n);

  const edgePx = P.edge * unit;
  const handRad = (P.hand * Math.PI) / 180;
  const nseed = job.seed ^ 0x9e37;
  let strokes = 0;

  const bStart = new Float32Array(40);
  const bEnd = new Float32Array(40);
  const bLoad = new Float32Array(40);
  const bTint = new Float32Array(40);
  const bThick = new Float32Array(40);
  const bDry = new Float32Array(40 * BRISTLE_STEPS);

  const MAXPTS = 96;
  const ptX = new Float32Array(MAXPTS * 2);
  const ptY = new Float32Array(MAXPTS * 2);

  /**
   * Lay one stroke along the path in ptX/ptY[first .. first + count - 1]: `rr` its half-width in
   * pixels, `size` the brush's half-width in art units (big brushes streak and furrow differently
   * from small ones), `exact` 0..1 with the two side widths for a touch held back from an edge.
   */
  const lay = (
    first: number,
    count: number,
    rr: number,
    colR: number,
    colG: number,
    colB: number,
    size: number,
    dryness: number,
    exact: number,
    sideNeg: number,
    sidePos: number,
  ) => {
    // Load the brush: every bristle its own paint, its own start and its own end.
    let total = 0;
    for (let k = 1; k < count; k++)
      total += Math.hypot(
        ptX[first + k]! - ptX[first + k - 1]!,
        ptY[first + k]! - ptY[first + k - 1]!,
      );
    // Bristle tracks no finer than four and a half pixels: finer ones vanish when the picture is
    // saved at half the working size, and the paint looks flat.
    const NB = Math.max(3, Math.min(36, Math.round((rr * 2) / Math.max(4.5, rr * 0.1))));
    const tip = 1 - 0.5 * exact;
    // No two swipes alike: some end almost clean, some trail off into a few bristles; some
    // are laid smooth, some furrowed. Broad strokes are furrowed least.
    const trail = rnd() < 0.4 ? 0.25 : 0.6 + 0.9 * rnd();
    const groove = (0.35 + 0.65 * rnd()) * (size >= 4 ? 0.6 : 1);
    const clump = rnd() * 10;
    // A small touch is one flat colour; the streaks belong to the big brushes.
    const streak = 0.3 + 0.7 * Math.min(1, size / 3);
    const sseed = (rnd() * 1e9) | 0;
    for (let b = 0; b < NB; b++) {
      const x = (2 * b) / (NB - 1) - 1;
      const arch = Math.sqrt(Math.max(0, 1 - x * x));
      const cl = noise(b * 0.45 + clump, 0.5, sseed);
      bLoad[b] = 0.62 + 0.5 * cl + 0.18 * rnd() - 0.22 * (1 - arch);
      bStart[b] = (-rr * (0.25 + 0.5 * arch) + rr * 0.22 * (rnd() - 0.5)) * tip;
      bEnd[b] = total + (rr * (0.75 * arch - 0.1) - rr * 1.5 * trail * rnd() * rnd()) * tip;
      bTint[b] = ((cl - 0.5) * 0.14 + (rnd() - 0.5) * 0.12) * streak;
      // Bristles clump: most of the furrow is two or three tracks wide, which survives being
      // seen small, with the single tracks riding on it.
      bThick[b] = 0.62 * cl + 0.38 * rnd();
      for (let k = 0; k < BRISTLE_STEPS; k++) bDry[b * BRISTLE_STEPS + k] = rnd();
    }
    const dry = dryness * (0.55 + 0.9 * rnd()) * Math.min(1.2, 0.5 + trail * 0.6);
    // The edges of the footprint waver: two slow noises, one per side.
    // The form brushes make a flick: set down narrow, pressed out, lifted off to a point. The
    // broad ones are laid flat. A dab too short to be a flick stays round.
    const flick = size < 3.5 ? Math.min(1, total / (5 * rr)) : 0;
    const head = 0.82 - 0.3 * flick;
    const taper = 0.2 + 0.45 * rnd() + 0.2 * flick;
    const e0 = rnd() * 50;
    const e1 = rnd() * 50;
    // A small touch carries little paint: laid as thick as a broad stroke it would stand up
    // like a button, and its cast shadow would read as a dark line round every small shape.
    const body = Math.min(1, 0.35 + size / 3.2);
    const thick = (0.78 + 0.16 * rnd()) * body;
    const lip = size >= 4 ? 0.16 : size >= 1.5 ? 0.34 : 0.12;
    const gob = size >= 4 ? 0.16 : 0.3 * body;
    const capLen = rr * 0.95;
    const reach = rr * 1.06 + 1.5;

    // Footprint: nearest centreline point for every pixel near the path.
    let bx0 = w;
    let by0 = h;
    let bx1 = 0;
    let by1 = 0;
    let arc = 0;
    for (let k = 0; k < count - 1; k++) {
      const ax = ptX[first + k]!;
      const ay = ptY[first + k]!;
      const qx = ptX[first + k + 1]!;
      const qy = ptY[first + k + 1]!;
      const sl = Math.hypot(qx - ax, qy - ay) || 1e-6;
      const ux = (qx - ax) / sl;
      const uy = (qy - ay) / sl;
      const isFirst = k === 0;
      const isLast = k === count - 2;
      const ext = reach + capLen;
      const x0 = Math.max(0, Math.floor(Math.min(ax, qx) - ext));
      const x1 = Math.min(w - 1, Math.ceil(Math.max(ax, qx) + ext));
      const y0 = Math.max(0, Math.floor(Math.min(ay, qy) - ext));
      const y1 = Math.min(h - 1, Math.ceil(Math.max(ay, qy) + ext));
      if (x0 < bx0) bx0 = x0;
      if (y0 < by0) by0 = y0;
      if (x1 > bx1) bx1 = x1;
      if (y1 > by1) by1 = y1;
      for (let y = y0; y <= y1; y++) {
        const ry = y - ay;
        for (let x = x0; x <= x1; x++) {
          const rx = x - ax;
          const proj = rx * ux + ry * uy;
          const lat = rx * uy - ry * ux;
          let d: number;
          let s: number;
          if (proj < 0) {
            if (isFirst) {
              if (proj < -capLen) continue;
              d = Math.abs(lat);
              s = proj;
            } else {
              d = Math.hypot(rx, ry);
              s = arc;
            }
          } else if (proj > sl) {
            if (isLast) {
              if (proj > sl + capLen) continue;
              d = Math.abs(lat);
              s = arc + proj;
            } else {
              d = Math.hypot(rx - ux * sl, ry - uy * sl);
              s = arc + sl;
            }
          } else {
            d = Math.abs(lat);
            s = arc + proj;
          }
          if (d > reach) continue;
          const i = y * w + x;
          if (d < sD[i]!) {
            sD[i] = d;
            sS[i] = s;
            sT[i] = lat < 0 ? -d : d;
          }
        }
      }
      arc += sl;
    }

    // Lay the paint.
    const invTotal = 1 / Math.max(total, 1e-3);
    for (let y = by0; y <= by1; y++)
      for (let x = bx0; x <= bx1; x++) {
        const i = y * w + x;
        if (sD[i]! > 1e8) continue;
        const s = sS[i]!;
        const t = sT[i]!;
        sD[i] = 1e9;
        const q = clamp01(s * invTotal);
        // Pressure: on quickly, then lifting, so the stroke thins toward its tail.
        const wprof =
          (head + (1 - head) * smooth(0, 0.18 + 0.1 * flick, q)) * (1 - taper * smooth(0.4, 1, q));
        const ek = (s / rr) * 0.9;
        const rw =
          rr *
          wprof *
          (1 + 0.2 * (noise(ek, t < 0 ? e0 : e1, sseed) - 0.5)) *
          (t < 0 ? sideNeg : sidePos);
        const tn = t / rw;
        const at = tn < 0 ? -tn : tn;
        if (at >= 1 + 0.5 / rw) continue;
        const u = (tn * 0.5 + 0.5) * (NB - 1);
        const b0 = u <= 0 ? 0 : u >= NB - 1 ? NB - 2 : u | 0;
        const fb = clamp01(u - b0);
        const st = bStart[b0]! + (bStart[b0 + 1]! - bStart[b0]!) * fb;
        const en = bEnd[b0]! + (bEnd[b0 + 1]! - bEnd[b0]!) * fb;
        const covS = clamp01(s - st + 0.5) * clamp01(en - s + 0.5);
        if (covS <= 0) continue;
        const covT = clamp01((1 - at) * rw + 0.5);
        const load = bLoad[b0]! + (bLoad[b0 + 1]! - bLoad[b0]!) * fb;
        const kq = q * (BRISTLE_STEPS - 1);
        const k0 = Math.min(BRISTLE_STEPS - 2, kq | 0);
        const kf = kq - k0;
        const n0 =
          bDry[b0 * BRISTLE_STEPS + k0]! * (1 - kf) + bDry[b0 * BRISTLE_STEPS + k0 + 1]! * kf;
        const n1 =
          bDry[(b0 + 1) * BRISTLE_STEPS + k0]! * (1 - kf) +
          bDry[(b0 + 1) * BRISTLE_STEPS + k0 + 1]! * kf;
        const nz = n0 + (n1 - n0) * fb;
        const pres = load + 0.3 * (nz - 0.5) - dry * q * Math.sqrt(q);
        const alpha = covS * covT * smooth(0.2, 0.36, pres) * 0.97;
        if (alpha <= 0.003) continue;
        const tint = 1 + bTint[b0]! + (bTint[b0 + 1]! - bTint[b0]!) * fb;
        cR[i] = cR[i]! + (colR * tint - cR[i]!) * alpha;
        cG[i] = cG[i]! + (colG * tint - cG[i]!) * alpha;
        cB[i] = cB[i]! + (colB * tint - cB[i]!) * alpha;
        const th = bThick[b0]! + (bThick[b0 + 1]! - bThick[b0]!) * fb;
        // Furrows: most of a stroke lies flat and matte. Here and there a clump of bristles
        // leaves a deep track, which comes and goes along its length.
        const fur = (1 - th) ** 3 * smooth(0.25, 0.7, nz + 0.2);
        const edgeW = rw * 0.06 + 1.5;
        const ed = ((1 - at) * rw) / edgeW;
        const blob = (s - st) / (rr * 0.55);
        const hgt =
          thick *
          ((1 - 0.9 * groove * fur) * (1.12 - 0.5 * q) +
            lip * Math.exp(-ed * ed) +
            gob * Math.exp(-blob * blob));
        H[i] = H[i]! + (hgt + 0.3 * H[i]! - H[i]!) * alpha;
      }
    strokes++;
  };

  for (let li = 0; li < P.layers.length; li++) {
    const L = P.layers[li]!;
    const R = L.r * unit;

    // This layer's view of the reference: blurred to the brush.
    const sig = Math.max(0, R * 0.42 - 0.6);
    const lR = blur(refR, w, h, sig);
    const lG = blur(refG, w, h, sig);
    const lB = blur(refB, w, h, sig);

    // Direction field for this brush: along the form (across the gradient) where the reference
    // has one, the hand's own wandering angle where it is flat, the hint wherever it is given.
    const oX = new Float32Array(fn);
    const oY = new Float32Array(fn);
    {
      const s1 = Math.max(0.8, (R / FIELD_DIV) * 0.55);
      const [bR, bG, bB] = [blur(smR, fw, fh, s1), blur(smG, fw, fh, s1), blur(smB, fw, fh, s1)];
      const jxx = new Float32Array(fn);
      const jxy = new Float32Array(fn);
      const jyy = new Float32Array(fn);
      for (let y = 1; y < fh - 1; y++)
        for (let x = 1; x < fw - 1; x++) {
          const i = y * fw + x;
          let xx = 0;
          let xy = 0;
          let yy = 0;
          for (const p of [bR, bG, bB]) {
            const gx = p[i + 1]! - p[i - 1]!;
            const gy = p[i + fw]! - p[i - fw]!;
            xx += gx * gx;
            xy += gx * gy;
            yy += gy * gy;
          }
          jxx[i] = xx;
          jxy[i] = xy;
          jyy[i] = yy;
        }
      // How far an edge's pull reaches. For the form brushes: only as far as a stroke that will
      // touch the edge. Further out the paint is free, or every silhouette grows a second
      // outline of background strokes laid round it.
      const s2 = Math.max(1.5, (R / FIELD_DIV) * (li < 2 ? 1.3 : 0.7));
      const [sxx, sxy, syy] = [blur(jxx, fw, fh, s2), blur(jxy, fw, fh, s2), blur(jyy, fw, fh, s2)];
      const wander = 34 * funit;
      for (let y = 0; y < fh; y++)
        for (let x = 0; x < fw; x++) {
          const i = y * fw + x;
          const dxx = sxx[i]! - syy[i]!;
          const dxy = 2 * sxy[i]!;
          const m = Math.hypot(dxx, dxy);
          const tr = sxx[i]! + syy[i]!;
          // The big brushes only half obey the form: laid strictly round every glow they would
          // draw a second shape about the light.
          // A faint gradient (the falloff of a glow) steers nothing: only shading with some
          // strength to it is a form.
          const obey = li < 2 ? 0.4 : 1;
          const strength = Math.sqrt(tr) * funit;
          const conf =
            tr > 1e-12
              ? (m / tr) *
                (li < 2 ? smooth(0.004, 0.02, strength) : smooth(0.011, 0.045, strength)) *
                obey
              : 0;
          const an = handRad + (noise(x / wander, y / wander, nseed + li * 13) - 0.5) * 2.6;
          let vx = Math.cos(2 * an) * (1 - conf);
          let vy = Math.sin(2 * an) * (1 - conf);
          if (m > 1e-12) {
            vx -= (dxx / m) * conf;
            vy -= (dxy / m) * conf;
          }
          // A hint says how a form runs; its outline still wants a stroke along it. The fine
          // brushes let a strong edge win over the hint, so edges are made by the sides of
          // strokes and not by their chopped-off ends.
          const edge =
            li >= 3 && tr > 1e-12 ? 0.75 * (m / tr) * smooth(0.06, 0.2, Math.sqrt(tr) * funit) : 0;
          const a = dirA[i]! * (1 - edge);
          oX[i] = vx * (1 - a) + dirX[i]! * (1 - edge);
          oY[i] = vy * (1 - a) + dirY[i]! * (1 - edge);
        }
    }
    // The hand's own angle, which a stroke uses when it is not following anything.
    const freeAngleAt = (x: number, y: number) =>
      handRad + (noise(x / (34 * unit), y / (34 * unit), nseed + li * 13) - 0.5) * 2.6;
    const angleAt = (x: number, y: number) => {
      const xi = Math.min(fw - 1, Math.max(0, (x / FIELD_DIV) | 0));
      const yi = Math.min(fh - 1, Math.max(0, (y / FIELD_DIV) | 0));
      const i = yi * fw + xi;
      return 0.5 * Math.atan2(oY[i]!, oX[i]!);
    };

    const cell = Math.max(3, Math.round(R * L.grid));
    const gw = Math.ceil(w / cell);
    const gh = Math.ceil(h / cell);
    const step = Math.max(1.5, R * 0.5);
    const minLen = L.len[0] * 2 * R;
    const maxLen = L.len[1] * 2 * R;

    for (let pass = 0; pass < L.passes; pass++) {
      // Candidates: the worst pixel of each grid cell whose mean error is over the threshold.
      const cand: Array<{ x: number; y: number; lum: number }> = [];
      const ox = Math.floor(rnd() * cell);
      const oy = Math.floor(rnd() * cell);
      for (let gy = -1; gy < gh; gy++)
        for (let gx = -1; gx < gw; gx++) {
          const x0 = Math.max(0, gx * cell + ox);
          const y0 = Math.max(0, gy * cell + oy);
          const x1 = Math.min(w, (gx + 1) * cell + ox);
          const y1 = Math.min(h, (gy + 1) * cell + oy);
          if (x1 <= x0 || y1 <= y0) continue;
          let sum = 0;
          let best = -1;
          let bi = 0;
          let salMax = 0;
          for (let y = y0; y < y1; y += 2)
            for (let x = x0; x < x1; x += 2) {
              const i = y * w + x;
              const dr = cR[i]! - lR[i]!;
              const dg = cG[i]! - lG[i]!;
              const db = cB[i]! - lB[i]!;
              const e = Math.sqrt(dr * dr + dg * dg + db * db);
              sum += e;
              if (e > best) {
                best = e;
                bi = i;
              }
              if (sal[i]! > salMax) salMax = sal[i]!;
            }
          const count = Math.ceil((y1 - y0) / 2) * Math.ceil((x1 - x0) / 2);
          const s = salMax;
          if (s < L.minSal) continue;
          const loose = 1 + (L.loose - 1) * (1 - s) * (1 - s);
          // A thin thing (a rope, a rim) fills little of its cell: let the worst pixel speak too.
          if (L.thresh > 0 && Math.max(sum / count, best * 0.5) < L.thresh * loose) continue;
          let x = bi % w;
          let y = (bi / w) | 0;
          if (L.thresh === 0) {
            // Block-in: anywhere in the cell, so the lay does not sit on a grid.
            x = x0 + Math.floor(rnd() * (x1 - x0));
            y = y0 + Math.floor(rnd() * (y1 - y0));
          }
          // Leave the ground showing between strokes at the picture's edge.
          const border = Math.min(x, y, w - 1 - x, h - 1 - y);
          if (border < edgePx) {
            const keep = li === 0 ? 0.25 + 0.75 * (border / edgePx) : (border / edgePx) ** 2;
            if (rnd() > keep) continue;
          }
          const i = y * w + x;
          const lum = 0.3 * lR[i]! + 0.59 * lG[i]! + 0.11 * lB[i]!;
          cand.push({ x, y, lum: lum + (rnd() - 0.5) * 0.3 });
        }
      // Dark to light, loosely.
      cand.sort((a, b) => a.lum - b.lum);

      for (const c of cand) {
        const i0 = c.y * w + c.x;
        const s0 = sal[i0]!;
        const looseHere = 1 + (L.loose - 1) * (1 - s0) * (1 - s0);
        const tol = L.tol * looseHere;
        const kR = lR[i0]!;
        const kG = lG[i0]!;
        const kB = lB[i0]!;
        // The canvas may have changed since the candidates were listed.
        if (L.thresh > 0) {
          const e = Math.hypot(cR[i0]! - kR, cG[i0]! - kG, cB[i0]! - kB);
          if (e < L.thresh * looseHere * 0.7) continue;
        }

        // Trace the path: back a little, then forward, following the field.
        const size = 1 + (rnd() - 0.5) * 0.36;
        const rr = R * size;
        // Some of the looser strokes go their own way instead of following the form. Laid
        // strictly along every edge, the paint round a moon or a figure closes into a ring.
        const loosely = L.clip * s0 < 0.24 && (crisp ? crisp[i0]! : 0) < 0.3;
        // Never where the author gave a direction: a floor stays stroked along the floor.
        const hinted =
          dirA[
            Math.min(fh - 1, (c.y / FIELD_DIV) | 0) * fw + Math.min(fw - 1, (c.x / FIELD_DIV) | 0)
          ]! > 0.3;
        const free = li >= 1 && li <= 3 && loosely && !hinted && rnd() < 0.5;
        const dirAt = free ? freeAngleAt : angleAt;
        let a0 = dirAt(c.x, c.y);
        // Pulled mostly downward, as a right hand does.
        if (Math.sin(a0) < 0 !== rnd() < 0.3) a0 += Math.PI;
        const want = minLen + (maxLen - minLen) * rnd();
        let count = 0;
        // The colour the stroke will carry is the mean of what it passes over.
        let sumR = kR;
        let sumG = kG;
        let sumB = kB;
        let seen = 1;
        const traceFrom = (dir0: number, limit: number, into: number, sign: number) => {
          let x = c.x;
          let y = c.y;
          let pR = kR;
          let pG = kG;
          let pB = kB;
          let dx = Math.cos(dir0);
          let dy = Math.sin(dir0);
          let len = 0;
          let k = 0;
          while (len < limit && k < MAXPTS - 1) {
            const nx = x + dx * step;
            const ny = y + dy * step;
            if (nx < 1 || ny < 1 || nx >= w - 1 || ny >= h - 1) break;
            const i = (ny | 0) * w + (nx | 0);
            const er = Math.hypot(lR[i]! - kR, lG[i]! - kG, lB[i]! - kB);
            // A stroke rides over a slow change of colour (it is one colour; the next stroke
            // will be another) and stops at a sudden one, which is an edge.
            const jump = Math.hypot(lR[i]! - pR, lG[i]! - pG, lB[i]! - pB);
            if (er > tol * 1.3 || jump > tol * 0.5) break;
            pR = lR[i]!;
            pG = lG[i]!;
            pB = lB[i]!;
            sumR += pR;
            sumG += pG;
            sumB += pB;
            seen++;
            // Stop where the canvas is already closer to the reference than this colour would be.
            if (L.thresh > 0 && len > rr) {
              const ec = Math.hypot(lR[i]! - cR[i]!, lG[i]! - cG[i]!, lB[i]! - cB[i]!);
              if (ec < er * 0.45) break;
            }
            x = nx;
            y = ny;
            len += step;
            k++;
            ptX[into + sign * k] = x;
            ptY[into + sign * k] = y;
            const a = dirAt(x, y);
            let ex = Math.cos(a);
            let ey = Math.sin(a);
            if (ex * dx + ey * dy < 0) {
              ex = -ex;
              ey = -ey;
            }
            // The wrist does not turn on the spot.
            dx = dx * 0.55 + ex * 0.45;
            dy = dy * 0.55 + ey * 0.45;
            const dl = Math.hypot(dx, dy) || 1;
            dx /= dl;
            dy /= dl;
          }
          return k;
        };
        const mid = MAXPTS;
        ptX[mid] = c.x;
        ptY[mid] = c.y;
        // Where along its length a stroke began varies, so neighbouring tips do not line up in rows.
        const back = traceFrom(a0 + Math.PI, want * (0.1 + 0.5 * rnd()), mid, -1);
        const fwd = traceFrom(a0, want - back * step, mid, 1);
        let first = mid - back;
        count = back + fwd + 1;
        if (count < 2) {
          // A dab: one short touch along the field.
          const half = Math.max(1, rr * 0.5);
          ptX[mid] = c.x - Math.cos(a0) * half;
          ptY[mid] = c.y - Math.sin(a0) * half;
          ptX[mid + 1] = c.x + Math.cos(a0) * half;
          ptY[mid + 1] = c.y + Math.sin(a0) * half;
          first = mid;
          count = 2;
        }

        // Exact edges where it matters. Not by cutting the paint along the reference's outline
        // (that leaves a vector edge), but as a painter does it: a narrower touch, held back on
        // the side where a different colour begins, with a shorter tip.
        // Edges are lost and found: along any outline there are stretches where the hand is
        // exact and stretches where it lets the paint run over. Only a `crisp` mark is always kept.
        const marked = crisp ? crisp[i0]! : 0;
        const found =
          marked > 0.5
            ? 1
            : 0.25 +
              0.75 * smooth(0.32, 0.5, noise(c.x / (15 * unit), c.y / (15 * unit), nseed + 77));
        const exact = Math.min(1, 1.3 * Math.max(L.clip * s0, marked)) * found;
        let sideNeg = 1;
        let sidePos = 1;
        // Whether the stroke lies against an edge is worked out for every form brush; whether it
        // then gives way to that edge depends on `exact`.
        let against = 1;
        if (exact > 0.3 || li >= 2) {
          for (let k = 0; k < count; k++) {
            const a = first + Math.max(0, k - 1);
            const b = first + Math.min(count - 1, k + 1);
            const tl = Math.hypot(ptX[b]! - ptX[a]!, ptY[b]! - ptY[a]!) || 1;
            const nx = (ptY[b]! - ptY[a]!) / tl;
            const ny = -(ptX[b]! - ptX[a]!) / tl;
            const ci = (ptY[first + k]! | 0) * w + (ptX[first + k]! | 0);
            const cenR = lR[ci]!;
            const cenG = lG[ci]!;
            const cenB = lB[ci]!;
            for (const side of [-1, 1]) {
              let reach = 1;
              for (let d = 0.25; d <= 1.001; d += 0.25) {
                const sx = Math.round(ptX[first + k]! + nx * rr * d * side);
                const sy = Math.round(ptY[first + k]! + ny * rr * d * side);
                if (sx < 0 || sy < 0 || sx >= w || sy >= h) break;
                const j = sy * w + sx;
                if (Math.hypot(refR[j]! - cenR, refG[j]! - cenG, refB[j]! - cenB) > tol * 1.15) {
                  // Up to the edge and a hair over it: paint meets paint, with no gap between
                  // for the layer beneath to show through as a dark line.
                  reach = d - 0.02;
                  break;
                }
              }
              if (side < 0) sideNeg = Math.min(sideNeg, reach);
              else sidePos = Math.min(sidePos, reach);
            }
          }
          against = Math.min(sideNeg, sidePos);
          const give = exact > 0.3 ? exact : 0;
          sideNeg = 1 + (Math.max(0.35, sideNeg) - 1) * give;
          sidePos = 1 + (Math.max(0.35, sidePos) - 1) * give;
        }
        // Mix the colour: the reference's along the stroke, nudged in value and hue. The nudge is
        // what makes a form a dozen oranges and not one.
        const mR = sumR / seen;
        const mG = sumG / seen;
        const mB = sumB / seen;
        const lum = 0.3 * mR + 0.59 * mG + 0.11 * mB;
        // Most in the middle tones; the darks stay dark and the lights stay clean. In hue the
        // nudge is mainly warmer or cooler, with only a breath toward green or rose.
        // A stroke laid along an edge is mixed true: nudged like the rest, it would show as a band
        // of its own colour round every small light and every silhouette.
        const calm = against < 0.95 ? 0.3 : 1;
        const amount = (lum < 0.5 ? 0.3 + lum : 0.8 - 0.6 * (lum - 0.5)) * calm;
        const jv = gauss() * L.jitter[0] * amount;
        const j1 = gauss() * L.jitter[1] * amount;
        const j2 = gauss() * L.jitter[1] * amount * 0.35;
        const colR = clamp01(mR + jv + j1 - 0.5 * j2);
        const colG = clamp01(mG + jv + j2);
        const colB = clamp01(mB + jv - j1 - 0.5 * j2);
        lay(first, count, rr, colR, colG, colB, L.r, L.dry, exact, sideNeg, sidePos);
      }
    }
  }

  // Specks: stars, sparks and glints go on last, each one clean dab over the finished paint.
  if (job.hints?.specks) {
    const d = job.hints.specks;
    const seen = new Uint8Array(hw * hh);
    const stack: number[] = [];
    const up = w / hw;
    for (let start = 0; start < hw * hh; start++) {
      if (seen[start] || d[start * 4 + 3]! < 100) continue;
      let [sx, sy, sr, sg, sb, area] = [0, 0, 0, 0, 0, 0];
      stack.push(start);
      seen[start] = 1;
      while (stack.length > 0) {
        const p = stack.pop()!;
        const [px, py] = [p % hw, (p / hw) | 0];
        sx += px;
        sy += py;
        sr += d[p * 4]!;
        sg += d[p * 4 + 1]!;
        sb += d[p * 4 + 2]!;
        area++;
        for (const q of [p - 1, p + 1, p - hw, p + hw]) {
          if (q < 0 || q >= hw * hh || seen[q] || d[q * 4 + 3]! < 100) continue;
          if (Math.abs((q % hw) - px) > 1) continue;
          seen[q] = 1;
          stack.push(q);
        }
      }
      if (area < 2) continue;
      const cx = (sx / area + 0.5) * up;
      const cy = (sy / area + 0.5) * up;
      // No two alike: bigger and smaller, most a round touch, some a short flick of the tip.
      const rr = Math.max(0.45 * unit, Math.sqrt(area / Math.PI) * up * (0.8 + 0.6 * rnd()));
      const a = handRad + (rnd() - 0.5) * 3;
      const half = rr * (rnd() < 0.25 ? 0.7 + 0.4 * rnd() : 0.3 + 0.3 * rnd());
      ptX[0] = cx - Math.cos(a) * half;
      ptY[0] = cy - Math.sin(a) * half;
      ptX[1] = cx + Math.cos(a) * half;
      ptY[1] = cy + Math.sin(a) * half;
      lay(0, 2, rr, sr / area / 255, sg / area / 255, sb / area / 255, 1, 0.1, 0.6, 1, 1);
    }
  }

  // Relief: light the height field from the upper left.
  const Hs = blur(H, w, h, Math.max(0.45, unit * 0.06));
  const k = (P.relief * 1.05) / Math.max(1, unit / 6);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = Hs[i + 1]! - Hs[i - 1]!;
      const gy = Hs[i + w]! - Hs[i - w]!;
      let sh = (gx * 0.64 + gy * 0.77) * k;
      sh = sh > 0.3 ? 0.3 : sh < -0.24 ? -0.24 : sh;
      if (sh >= 0) {
        // Matte paint: a raised edge catches more of its own colour, and only a little white.
        cR[i] = cR[i]! * (1 + sh * 0.8) + sh * 0.1;
        cG[i] = cG[i]! * (1 + sh * 0.8) + sh * 0.1;
        cB[i] = cB[i]! * (1 + sh * 0.8) + sh * 0.1;
      } else {
        cR[i] = cR[i]! * (1 + sh * 0.8) + sh * 0.1;
        cG[i] = cG[i]! * (1 + sh * 0.8) + sh * 0.1;
        cB[i] = cB[i]! * (1 + sh * 0.8) + sh * 0.1;
      }
    }

  return { w, h, r: cR, g: cG, b: cB, strokes };
};

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

const TO_LINEAR = Float32Array.from({ length: 1025 }, (_, i) => {
  const v = i / 1024;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});
const toSrgb = (v: number) =>
  Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));

/** Box-downsample a painting by a whole factor, averaging in linear light, to RGBA bytes. */
export const toRgba = (p: Painting, factor: number) => {
  const ow = Math.floor(p.w / factor);
  const oh = Math.floor(p.h / factor);
  const out = new Uint8Array(ow * oh * 4);
  const inv = 1 / (factor * factor);
  for (let y = 0; y < oh; y++)
    for (let x = 0; x < ow; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let j = 0; j < factor; j++) {
        const row = (y * factor + j) * p.w + x * factor;
        for (let i = 0; i < factor; i++) {
          r += TO_LINEAR[(clamp01(p.r[row + i]!) * 1024) | 0]!;
          g += TO_LINEAR[(clamp01(p.g[row + i]!) * 1024) | 0]!;
          b += TO_LINEAR[(clamp01(p.b[row + i]!) * 1024) | 0]!;
        }
      }
      const o = (y * ow + x) * 4;
      out[o] = toSrgb(r * inv);
      out[o + 1] = toSrgb(g * inv);
      out[o + 2] = toSrgb(b * inv);
      out[o + 3] = 255;
    }
  return { w: ow, h: oh, data: out };
};
