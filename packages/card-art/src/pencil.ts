/**
 * Stroke geometry for the coloured-pencil look. Pure functions from path data and a seeded RNG to
 * path data: no DOM, no filters. `pen.ts` and `render.ts` build every pencil mark from these.
 */

export type Pt = readonly [number, number];
export type Rng = () => number;

/** FNV-1a, for seeding from ids and path data. */
export const hashStr = (s: string, seed = 2166136261) => {
  let h = seed;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** Mulberry32: the same seed gives the same marks on server and client. */
export const makeRng = (seed: number): Rng => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const n1 = (v: number) => Math.round(v * 10) / 10;
/** "x y", without the space when the sign of y already separates them. */
const xy = (x: number, y: number) => {
  const [a, b] = [n1(x), n1(y)];
  return b < 0 ? `${a}${b}` : `${a} ${b}`;
};

// ---------------------------------------------------------------------------
// Path data: parse to absolute M L C Q A Z, flatten to polylines
// ---------------------------------------------------------------------------

type Seg = { readonly c: "M" | "L" | "C" | "Q" | "A" | "Z"; readonly v: number[] };

const ARGS: Readonly<Record<string, number>> = {
  M: 2,
  L: 2,
  H: 1,
  V: 1,
  C: 6,
  S: 4,
  Q: 4,
  T: 2,
  A: 7,
};
const TOKEN = /[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;

const parsed = new Map<string, ReadonlyArray<Seg>>();

/** Path data as absolute segments (H, V, S and T are rewritten as L, C and Q). */
export const parsePath = (d: string): ReadonlyArray<Seg> => {
  const hit = parsed.get(d);
  if (hit) return hit;
  const t = d.match(TOKEN) ?? [];
  const out: Seg[] = [];
  let i = 0;
  let cmd = "";
  let [x, y, sx, sy, qx, qy] = [0, 0, 0, 0, 0, 0];
  let prev = "";
  while (i < t.length) {
    const tok = t[i]!;
    if (/^[a-zA-Z]$/.test(tok)) {
      cmd = tok;
      i++;
      if (cmd === "Z" || cmd === "z") {
        out.push({ c: "Z", v: [] });
        [x, y] = [sx, sy];
        prev = "Z";
      }
      continue;
    }
    const up = cmd.toUpperCase();
    const n = ARGS[up];
    if (n === undefined || i + n > t.length) break;
    const a = t.slice(i, i + n).map(Number);
    i += n;
    const rel = cmd !== up;
    const [ox, oy] = rel ? [x, y] : [0, 0];
    if (up === "M") {
      [x, y] = [a[0]! + ox, a[1]! + oy];
      [sx, sy] = [x, y];
      out.push({ c: "M", v: [x, y] });
      cmd = rel ? "l" : "L";
    } else if (up === "L") {
      [x, y] = [a[0]! + ox, a[1]! + oy];
      out.push({ c: "L", v: [x, y] });
    } else if (up === "H") {
      x = a[0]! + ox;
      out.push({ c: "L", v: [x, y] });
    } else if (up === "V") {
      y = a[0]! + oy;
      out.push({ c: "L", v: [x, y] });
    } else if (up === "C" || up === "S") {
      const smooth = up === "S";
      const [x1, y1] = smooth
        ? prev === "C"
          ? [2 * x - qx, 2 * y - qy]
          : [x, y]
        : [a[0]! + ox, a[1]! + oy];
      const k = smooth ? 0 : 2;
      const [x2, y2, ex, ey] = [a[k]! + ox, a[k + 1]! + oy, a[k + 2]! + ox, a[k + 3]! + oy];
      out.push({ c: "C", v: [x1, y1, x2, y2, ex, ey] });
      [qx, qy, x, y] = [x2, y2, ex, ey];
    } else if (up === "Q" || up === "T") {
      const smooth = up === "T";
      const [x1, y1] = smooth
        ? prev === "Q"
          ? [2 * x - qx, 2 * y - qy]
          : [x, y]
        : [a[0]! + ox, a[1]! + oy];
      const k = smooth ? 0 : 2;
      const [ex, ey] = [a[k]! + ox, a[k + 1]! + oy];
      out.push({ c: "Q", v: [x1, y1, ex, ey] });
      [qx, qy, x, y] = [x1, y1, ex, ey];
    } else {
      const [ex, ey] = [a[5]! + ox, a[6]! + oy];
      out.push({ c: "A", v: [a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, ex, ey] });
      [x, y] = [ex, ey];
    }
    prev = up === "S" ? "C" : up === "T" ? "Q" : up;
  }
  if (parsed.size > 4000) parsed.clear();
  parsed.set(d, out);
  return out;
};

/** Centre form of an SVG arc from (x0, y0): centre, radii, rotation, start angle and sweep. */
const arcCentre = (x0: number, y0: number, v: ReadonlyArray<number>) => {
  const [rx0, ry0, rot, large, sweep, x1, y1] = v as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  let [rx, ry] = [Math.abs(rx0), Math.abs(ry0)];
  if (rx === 0 || ry === 0 || (x0 === x1 && y0 === y1)) return null;
  const phi = (rot * Math.PI) / 180;
  const [c, s] = [Math.cos(phi), Math.sin(phi)];
  const [dx, dy] = [(x0 - x1) / 2, (y0 - y1) / 2];
  const [xp, yp] = [c * dx + s * dy, -s * dx + c * dy];
  const lam = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
  if (lam > 1) {
    rx *= Math.sqrt(lam);
    ry *= Math.sqrt(lam);
  }
  const num = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp;
  const den = rx * rx * yp * yp + ry * ry * xp * xp;
  const f = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const [cxp, cyp] = [(f * rx * yp) / ry, (-f * ry * xp) / rx];
  const [cx, cy] = [c * cxp - s * cyp + (x0 + x1) / 2, s * cxp + c * cyp + (y0 + y1) / 2];
  const a0 = Math.atan2((yp - cyp) / ry, (xp - cxp) / rx);
  let da = Math.atan2((-yp - cyp) / ry, (-xp - cxp) / rx) - a0;
  if (sweep === 1 && da < 0) da += Math.PI * 2;
  if (sweep === 0 && da > 0) da -= Math.PI * 2;
  /** Point and derivative (per radian) at angle `a`. */
  const at = (a: number) => {
    const [ex, ey] = [rx * Math.cos(a), ry * Math.sin(a)];
    const [tx, ty] = [-rx * Math.sin(a), ry * Math.cos(a)];
    return [c * ex - s * ey + cx, s * ex + c * ey + cy, c * tx - s * ty, s * tx + c * ty] as const;
  };
  return { a0, da, at, r: Math.max(rx, ry) };
};

/** Points along an elliptical arc from (x0, y0), excluding the start. */
const arcPoints = (x0: number, y0: number, v: ReadonlyArray<number>, step: number) => {
  const arc = arcCentre(x0, y0, v);
  if (!arc) return [[v[5]!, v[6]!] as Pt];
  const n = Math.max(2, Math.min(28, Math.ceil((Math.abs(arc.da) * arc.r) / step)));
  const pts: Pt[] = [];
  for (let k = 1; k <= n; k++) {
    const [x, y] = arc.at(arc.a0 + (arc.da * k) / n);
    pts.push([x, y]);
  }
  return pts;
};

/** An arc as cubic curves of a quarter turn or less: `[x1, y1, x2, y2, x, y]` each. */
const arcCubics = (x0: number, y0: number, v: ReadonlyArray<number>) => {
  const arc = arcCentre(x0, y0, v);
  if (!arc) return [[x0, y0, v[5]!, v[6]!, v[5]!, v[6]!]];
  const n = Math.max(1, Math.ceil(Math.abs(arc.da) / (Math.PI / 2) - 1e-6));
  const step = arc.da / n;
  const k = (4 / 3) * Math.tan(step / 4);
  return Array.from({ length: n }, (_, i) => {
    const [ax, ay, atx, aty] = arc.at(arc.a0 + step * i);
    const [bx, by, btx, bty] = arc.at(arc.a0 + step * (i + 1));
    return [ax + k * atx, ay + k * aty, bx - k * btx, by - k * bty, bx, by];
  });
};

const flattened = new Map<string, ReadonlyArray<ReadonlyArray<Pt>>>();

/** Subpaths of `d` as polylines, curves cut into chords about `step` units long. */
export const flatten = (d: string, step = 3): ReadonlyArray<ReadonlyArray<Pt>> => {
  const key = step === 3 ? d : `${step}|${d}`;
  const hit = flattened.get(key);
  if (hit) return hit;
  const out: Pt[][] = [];
  let cur: Pt[] = [];
  let [x, y] = [0, 0];
  const chords = (len: number) => Math.max(2, Math.min(16, Math.ceil(len / step)));
  for (const { c, v } of parsePath(d)) {
    if (c === "M") {
      if (cur.length > 1) out.push(cur);
      cur = [[v[0]!, v[1]!]];
    } else if (c === "L") cur.push([v[0]!, v[1]!]);
    else if (c === "C") {
      const [x1, y1, x2, y2, ex, ey] = v as [number, number, number, number, number, number];
      const n = chords(
        Math.hypot(x1 - x, y1 - y) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(ex - x2, ey - y2),
      );
      for (let k = 1; k <= n; k++) {
        const t = k / n;
        const u = 1 - t;
        cur.push([
          u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * ex,
          u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * ey,
        ]);
      }
    } else if (c === "Q") {
      const [x1, y1, ex, ey] = v as [number, number, number, number];
      const n = chords(Math.hypot(x1 - x, y1 - y) + Math.hypot(ex - x1, ey - y1));
      for (let k = 1; k <= n; k++) {
        const t = k / n;
        const u = 1 - t;
        cur.push([
          u * u * x + 2 * u * t * x1 + t * t * ex,
          u * u * y + 2 * u * t * y1 + t * t * ey,
        ]);
      }
    } else if (c === "A") cur.push(...arcPoints(x, y, v, step));
    else if (cur.length > 0) {
      cur.push(cur[0]!);
      out.push(cur);
      cur = [cur[0]!];
    }
    const last = cur[cur.length - 1];
    if (last) [x, y] = last;
  }
  if (cur.length > 1) out.push(cur);
  if (flattened.size > 4000) flattened.clear();
  flattened.set(key, out);
  return out;
};

/** Bounding box [x0, y0, x1, y1] of polylines. */
export const bounds = (polys: ReadonlyArray<ReadonlyArray<Pt>>) => {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const poly of polys)
    for (const [x, y] of poly) {
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  return [x0, y0, x1, y1] as const;
};

// ---------------------------------------------------------------------------
// Hand: wobble a path, lay hatching inside a shape
// ---------------------------------------------------------------------------

/**
 * The same path as a hand would draw it: every vertex nudged by up to `amp`, control points moved
 * with their vertex so smooth joins stay smooth, long straight runs given a slight bow. Small
 * shapes are nudged less, so dots and details keep their form.
 */
export const wobble = (d: string, amp: number, rnd: Rng) => {
  // Arcs become curves first: an arc's shape swings wildly when its end points move.
  const segs: Seg[] = [];
  let [ax, ay] = [0, 0];
  let [mx, my] = [0, 0];
  for (const seg of parsePath(d)) {
    if (seg.c === "A") for (const v of arcCubics(ax, ay, seg.v)) segs.push({ c: "C", v });
    else segs.push(seg);
    if (seg.c === "M") [mx, my] = [seg.v[0]!, seg.v[1]!];
    [ax, ay] = seg.c === "Z" ? [mx, my] : [seg.v[seg.v.length - 2]!, seg.v[seg.v.length - 1]!];
  }
  if (segs.length === 0) return d;
  // Scale the nudge to the path: a 3-unit detail must not turn into a blob.
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { c, v } of segs) {
    if (c === "Z") continue;
    const [px, py] = [v[v.length - 2]!, v[v.length - 1]!];
    if (px < x0) x0 = px;
    if (px > x1) x1 = px;
    if (py < y0) y0 = py;
    if (py > y1) y1 = py;
  }
  const a = Math.min(amp, Math.hypot(x1 - x0, y1 - y0) * 0.035);
  const nudge = () => [(rnd() * 2 - 1) * a, (rnd() * 2 - 1) * a] as const;
  let out = "";
  let [px, py] = [0, 0];
  let [dx, dy] = [0, 0];
  let [sx, sy, sdx, sdy] = [0, 0, 0, 0];
  for (const { c, v } of segs) {
    if (c === "Z") {
      out += "Z";
      [px, py, dx, dy] = [sx, sy, sdx, sdy];
      continue;
    }
    const [ex, ey] = [v[v.length - 2]!, v[v.length - 1]!];
    // A path that returns to its start by coordinates closes on the same nudged point.
    const closes = c !== "M" && Math.abs(ex - sx) < 0.05 && Math.abs(ey - sy) < 0.05;
    const [ndx, ndy] = closes ? [sdx, sdy] : nudge();
    if (c === "M") {
      [sx, sy, sdx, sdy] = [ex, ey, ndx, ndy];
      out += `M${xy(ex + ndx, ey + ndy)}`;
    } else if (c === "L") {
      const len = Math.hypot(ex - px, ey - py);
      if (len > 16 && a > 0.1) {
        // One confident stroke is never ruler-straight: a short one bows a hair, a long one
        // wavers, drifting off the rule and back every 40 units or so.
        const [x0, y0, x1, y1] = [px + dx, py + dy, ex + ndx, ey + ndy];
        const [nx, ny] = [-(ey - py) / len, (ex - px) / len];
        const n = Math.max(1, Math.round(len / 40));
        const drift = n === 1 ? Math.min(0.9, len * 0.014) : a * 1.5;
        const at = (i: number) => {
          const [t, off] = [n === 1 ? 0.5 : i / n, (rnd() * 2 - 1) * drift];
          return [x0 + (x1 - x0) * t + nx * off, y0 + (y1 - y0) * t + ny * off] as const;
        };
        let via = at(1);
        for (let i = 2; i < n; i++) {
          const next = at(i);
          out += `Q${xy(via[0], via[1])} ${xy((via[0] + next[0]) / 2, (via[1] + next[1]) / 2)}`;
          via = next;
        }
        out += `Q${xy(via[0], via[1])} ${xy(x1, y1)}`;
      } else out += `L${xy(ex + ndx, ey + ndy)}`;
    } else if (c === "C")
      out += `C${xy(v[0]! + dx, v[1]! + dy)} ${xy(v[2]! + ndx, v[3]! + ndy)} ${xy(ex + ndx, ey + ndy)}`;
    else out += `Q${xy(v[0]! + (dx + ndx) / 2, v[1]! + (dy + ndy) / 2)} ${xy(ex + ndx, ey + ndy)}`;
    [px, py, dx, dy] = [ex, ey, ndx, ndy];
  }
  return out;
};

/** How much pigment a hatch lays at a point, 0..1. Strokes thin out where it falls. */
export type Density = (x: number, y: number) => number;

export type HatchOptions = {
  /** Stroke direction, degrees from horizontal (y down). */
  readonly angle: number;
  /** Distance between strokes. */
  readonly gap: number;
  /** How far stroke ends stray from the outline: mostly stopping short, sometimes overshooting. */
  readonly edge?: number;
  /** Tone ramp: each stroke is laid only where the density is above its own random threshold. */
  readonly density?: Density;
  /** Strokes longer than about this are lifted and restarted. */
  readonly maxLen?: number;
  /** Sideways scatter of each stroke, as a fraction of `gap`. 0 keeps strokes on a shared grid. */
  readonly jitter?: number;
  /**
   * Decimal places in the output, 0 or 1. Whole units halve the path data and are finer than a
   * pixel on cards drawn under about 200px wide.
   */
  readonly digits?: 0 | 1;
  /**
   * With a density: the length of the pieces a stroke is tried in. Short pieces (8) give a soft
   * stipple of flecks, long ones (20) keep whole strokes that thin out. Default 14.
   */
  readonly piece?: number;
  /** Half the stroke width: stroke ends are drawn this far in, so their round caps meet the outline. */
  readonly cap?: number;
  /** Lay strokes only where they are also inside these shapes: a clip, with ragged stroke ends. */
  readonly within?: ReadonlyArray<ReadonlyArray<Pt>>;
};

type Edge = readonly [number, number, number, number];

/** Polygon edges in (along, across) coordinates for strokes at direction (ux, uy). */
const edgesOf = (polys: ReadonlyArray<ReadonlyArray<Pt>>, ux: number, uy: number) => {
  const edges: Edge[] = [];
  let [b0, b1] = [Infinity, -Infinity];
  for (const poly of polys) {
    const n = poly.length;
    if (n < 3) continue;
    for (let i = 0; i < n; i++) {
      const [xa, ya] = poly[i]!;
      const [xb, yb] = poly[(i + 1) % n]!;
      const [ba, bb] = [-xa * uy + ya * ux, -xb * uy + yb * ux];
      if (ba === bb) continue;
      edges.push([xa * ux + ya * uy, ba, xb * ux + yb * uy, bb]);
      b0 = Math.min(b0, ba, bb);
      b1 = Math.max(b1, ba, bb);
    }
  }
  return { edges, b0, b1 };
};

/** Filled spans (non-zero winding) of the scanline at `s`, as [from, to] pairs along the stroke. */
const spansAt = (edges: ReadonlyArray<Edge>, s: number) => {
  const hits: Array<readonly [number, number]> = [];
  for (const [aa, ba, ab, bb] of edges)
    if (ba <= s !== bb <= s) hits.push([aa + ((s - ba) / (bb - ba)) * (ab - aa), bb > ba ? 1 : -1]);
  hits.sort((p, q) => p[0] - q[0]);
  const spans: Array<readonly [number, number]> = [];
  let wind = 0;
  let from = 0;
  for (const [a, w] of hits) {
    if (wind === 0) from = a;
    wind += w;
    if (wind === 0 && a - from >= 0.4) spans.push([from, a]);
  }
  return spans;
};

/**
 * Hatching inside closed shapes (non-zero winding): one straight stroke per scanline span, as
 * path data for a single stroked `<path>`. Scanlines sit on a shared grid, so two shapes hatched
 * at the same angle and gap continue each other.
 */
export const hatch = (polys: ReadonlyArray<ReadonlyArray<Pt>>, rnd: Rng, o: HatchOptions) => {
  const { angle, gap, edge = 0.8, density, maxLen = 46, jitter = 0.22, digits = 1 } = o;
  const piece = o.piece ?? 14;
  const cap = o.cap ?? 0;
  const q = digits === 0 ? Math.round : n1;
  const pair = (a: number, b: number) => (b < 0 ? `${a}${b}` : `${a} ${b}`);
  const t = (angle * Math.PI) / 180;
  const [ux, uy] = [Math.cos(t), Math.sin(t)];
  const { edges, b0, b1 } = edgesOf(polys, ux, uy);
  const clip = o.within ? edgesOf(o.within, ux, uy).edges : undefined;
  let d = "";
  const emit = (a0: number, a1: number, s: number) => {
    const [e0, e1] = [edge * (rnd() * 1.7 - 0.5), edge * (rnd() * 1.7 - 0.5)];
    // Round stroke ends reach half a width past the end point, so the end is drawn that much in.
    const [p, e] = [a0 + e0 + cap, a1 - e1 - cap];
    if (e - p < 0.7) return;
    const [j0, j1] = [(rnd() - 0.5) * 2 * jitter * gap, (rnd() - 0.5) * 2 * jitter * gap];
    const [s0, s1] = [s + j0, s + j0 + j1 * 0.5];
    const [x0, y0] = [q(p * ux - s0 * uy), q(p * uy + s0 * ux)];
    const [dx, dy] = [n1(q(e * ux - s1 * uy) - x0), n1(q(e * uy + s1 * ux) - y0)];
    if (dx !== 0 || dy !== 0) d += `M${pair(x0, y0)}l${pair(dx, dy)}`;
  };
  const lay = (a0: number, a1: number, s: number) => {
    // Lift and restart on long runs, as a wrist does.
    let p = a0;
    while (a1 - p > maxLen * 1.3) {
      const e = p + maxLen * (0.6 + rnd() * 0.5);
      emit(p, e, s);
      p = e + (rnd() * 2.2 - 1.2);
    }
    emit(p, a1, s);
  };
  for (let k = Math.ceil(b0 / gap); k * gap < b1; k++) {
    const s = k * gap + 0.001;
    let spans = spansAt(edges, s);
    if (clip) {
      const other = spansAt(clip, s);
      spans = spans.flatMap(([f, a]) =>
        other
          .map(([f2, a2]) => [Math.max(f, f2), Math.min(a, a2)] as const)
          .filter(([x, y]) => y - x >= 0.4),
      );
    }
    for (const [from, a] of spans) {
      if (!density) {
        lay(from, a, s);
        continue;
      }
      // Walk the span in short pieces, each with its own threshold: where the density is high
      // neighbouring pieces join into long strokes, where it is low they thin to a few flecks.
      let on: number | null = null;
      for (let p = from; p < a;) {
        const e = Math.min(a, p + piece * (0.5 + rnd()));
        const mid = (p + e) / 2;
        const lit = density(mid * ux - s * uy, mid * uy + s * ux) > 0.03 + rnd() * 0.94;
        if (lit && on === null) on = p;
        if (!lit && on !== null) {
          lay(on, p - rnd() * 1.5, s);
          on = null;
        }
        p = e;
      }
      if (on !== null) lay(on, a, s);
    }
  }
  return d;
};

/** Height of a shape's upper edge at x (its smallest y there), sampled every 2 units. */
export const topEdge = (polys: ReadonlyArray<ReadonlyArray<Pt>>) => {
  const [x0, , x1] = bounds(polys);
  const n = Math.max(1, Math.ceil((x1 - x0) / 2));
  const tops = Array.from({ length: n + 1 }, () => Infinity);
  for (const poly of polys)
    for (let i = 0; i < poly.length; i++) {
      const [xa, ya] = poly[i]!;
      const [xb, yb] = poly[(i + 1) % poly.length]!;
      const [lo, hi] = xa < xb ? [xa, xb] : [xb, xa];
      for (let c = Math.ceil((lo - x0) / 2); c <= Math.floor((hi - x0) / 2); c++) {
        if (c < 0 || c > n) continue;
        const x = x0 + c * 2;
        const y = xa === xb ? Math.min(ya, yb) : ya + ((x - xa) / (xb - xa)) * (yb - ya);
        if (y < tops[c]!) tops[c] = y;
      }
    }
  return (x: number) => tops[Math.min(n, Math.max(0, Math.round((x - x0) / 2)))]!;
};

/** Distance from a point to the nearest edge of the shapes. */
export const edgeDistance = (polys: ReadonlyArray<ReadonlyArray<Pt>>) => (x: number, y: number) => {
  let best = Infinity;
  for (const poly of polys)
    for (let i = 0; i < poly.length - 1; i++) {
      const [xa, ya] = poly[i]!;
      const [xb, yb] = poly[i + 1]!;
      const [dx, dy] = [xb - xa, yb - ya];
      const t = Math.min(
        1,
        Math.max(0, ((x - xa) * dx + (y - ya) * dy) / (dx * dx + dy * dy || 1)),
      );
      const dist = Math.hypot(x - xa - t * dx, y - ya - t * dy);
      if (dist < best) best = dist;
    }
  return best;
};

/**
 * A filled outline following `pts`, `width(t)` wide at fraction t of its length: a line whose
 * weight changes, which a stroked path cannot do.
 */
export const taperOutline = (pts: ReadonlyArray<Pt>, width: (t: number) => number) => {
  if (pts.length < 2) return "";
  const lens = [0];
  for (let i = 1; i < pts.length; i++)
    lens.push(lens[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  const total = lens[lens.length - 1]! || 1;
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(pts.length - 1, i + 1)]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [nx, ny] = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
    const h = width(lens[i]! / total) / 2;
    const [x, y] = pts[i]!;
    left.push(xy(x + nx * h, y + ny * h));
    right.push(xy(x - nx * h, y - ny * h));
  }
  return `M${left.join("L")}L${right.reverse().join("L")}Z`;
};

/**
 * A line as a hand draws it: filled ribbons along `pts` whose width follows the pressure on the
 * pencil. Pressure drifts along the stroke (it swells and thins every 15 to 25 units), the ends
 * of an open line taper to a point, and here and there the pencil skips for a unit and the
 * paper breaks the line. A closed outline runs on a little past its start, as a hand does when
 * it meets its own line. `width` is the weight at full pressure.
 */
export const handLine = (
  pts: ReadonlyArray<Pt>,
  width: number,
  rnd: Rng,
  o: { readonly closed?: boolean; readonly skips?: boolean } = {},
) => {
  if (pts.length < 2) return "";
  const { closed = false, skips = true } = o;
  // A closed outline is walked once round and then a few units more.
  const path = [...pts];
  if (closed) {
    let extra = 0;
    for (let i = 1; i < pts.length && extra < 3.5; i++) {
      path.push(pts[i]!);
      extra += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
    }
  }
  const lens = [0];
  for (let i = 1; i < path.length; i++)
    lens.push(
      lens[i - 1]! + Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]),
    );
  const total = lens[lens.length - 1]!;
  if (total < 0.5) return "";
  // Pressure: smooth noise through random knots along the stroke.
  const period = 15 + rnd() * 10;
  const knots = Array.from({ length: Math.ceil(total / period) + 2 }, () => rnd());
  const press = (at: number) => {
    const [i, f] = [Math.floor(at / period), (at / period) % 1];
    const t = f * f * (3 - 2 * f);
    return knots[i]! * (1 - t) + knots[i + 1]! * t;
  };
  const tip = Math.min(7, total * 0.3);
  const wide = (at: number) => {
    const ends = closed ? 1 : Math.min(1, 0.16 + at / tip, 0.16 + (total - at) / (tip * 1.3));
    return width * (0.46 + 0.8 * press(at)) * ends;
  };
  // Skips: the pencil lifts for a unit or so, more often where the pressure is light.
  const cuts: Array<readonly [number, number]> = [];
  if (skips)
    for (let at = 12 + rnd() * 40; at < total - 6; at += 22 + rnd() * 60) {
      if (press(at) > 0.62) continue;
      cuts.push([at, at + 0.7 + rnd() * 1.1]);
    }
  const point = (at: number, i: number): Pt => {
    const [a, b] = [path[i]!, path[i + 1]!];
    const t = (at - lens[i]!) / (lens[i + 1]! - lens[i]! || 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  const run = (from: number, to: number) => {
    if (to - from < 0.6) return "";
    const line: Array<readonly [Pt, number]> = [];
    for (let i = 0; i < path.length - 1; i++) {
      if (lens[i + 1]! <= from || lens[i]! >= to) continue;
      if (line.length === 0) line.push([point(from, i), from]);
      if (lens[i + 1]! < to) line.push([path[i + 1]!, lens[i + 1]!]);
      else line.push([point(to, i), to]);
    }
    const left: string[] = [];
    const right: string[] = [];
    for (let i = 0; i < line.length; i++) {
      const a = line[Math.max(0, i - 1)]![0];
      const b = line[Math.min(line.length - 1, i + 1)]![0];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const h = wide(line[i]![1]) / 2;
      const [nx, ny] = [(-(b[1] - a[1]) / len) * h, ((b[0] - a[0]) / len) * h];
      const [x, y] = line[i]![0];
      left.push(xy(x + nx, y + ny));
      right.push(xy(x - nx, y - ny));
    }
    return `M${left.join("L")}L${right.reverse().join("L")}Z`;
  };
  let d = "";
  let from = 0;
  for (const [a, b] of cuts) {
    d += run(from, a);
    from = b;
  }
  return d + run(from, total);
};

/** A closed polygon for an ellipse, for hatching soft patches. */
export const ellipsePoly = (cx: number, cy: number, rx: number, ry: number): ReadonlyArray<Pt> =>
  Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as const;
  });

/** Mix two `#rrggbb` colours; `t` is the share of `b`. */
export const mix = (a: string, b: string, t: number) => {
  const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [p, q] = [hex(a), hex(b)];
  return (
    "#" +
    p
      .map((v, i) =>
        Math.round(v * (1 - t) + q[i]! * t)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
};
