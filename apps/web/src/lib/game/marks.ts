/**
 * Pencil marks only the game table uses, drawn with the same kit as the rest of the UI
 * (`#lib/theme/pencil.ts`): sight lines, rings and discs, cast shadows, the table's own
 * edges and hatches, small icons. Everything is a seeded drawing, so the same call always
 * returns the same image.
 *
 * `TABLE_VARS` is the shared set as `--tx-*` custom properties plus the per-kind marks
 * (`[data-kind]` sets `--tx-kring`, `--tx-kspark` and `--r-hit`); Game.svelte puts it in the
 * document head. Sized drawings (`castShadow`, `cardRings`, `sightLine`, `ringPath`, `sketch`)
 * are called by the components that know the size.
 */
import {
  PENCIL,
  type Rand,
  edge,
  hatch,
  rng,
  shading,
  star,
  stroke,
  svgUrl,
  tooth,
} from "#lib/theme/pencil.ts";
import { ACCENT, KIND_COLOR } from "./geo.ts";

const n = (v: number) => String(Math.round(v * 10) / 10);

/** A seed from any string, so a drawing belongs to the thing it is drawn for. */
export const seedOf = (key: string) =>
  Array.from(key, (ch) => ch.charCodeAt(0)).reduce(
    (h, c) => Math.imul(h ^ c, 16777619),
    2166136261,
  ) >>> 0;

/**
 * A line between two points drawn by hand: the firm stroke, and a lighter one going back
 * over the middle of it. Short lines stay nearly straight.
 */
export const sightLine = (
  key: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  wobble = 1.5,
) => {
  const r = rng(seedOf(key));
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const wob = Math.min(wobble, len / 28);
  const nx = (y1 - y2) / len;
  const ny = (x2 - x1) / len;
  const off = (r() < 0.5 ? -1 : 1) * 1.25;
  const a = 0.08 + r() * 0.2;
  const b = 0.66 + r() * 0.26;
  const at = (t: number) => [x1 + (x2 - x1) * t + nx * off, y1 + (y2 - y1) * t + ny * off] as const;
  const [p, q] = [at(a), at(b)];
  return {
    d: stroke(r, x1, y1, x2, y2, wob, 17, true),
    again: len > 10 ? stroke(r, p[0], p[1], q[0], q[1], wob * 0.7, 17) : "",
  };
};

/** A hand-drawn ring as path data: a turn and a bit, not quite closing on itself. */
export const ringPath = (
  r: Rand,
  cx: number,
  cy: number,
  rad: number,
  turns = 1.12,
  wob = 0.05,
) => {
  const k = Math.max(10, Math.round(rad * 0.7 + 9));
  const a0 = r() * 6.283;
  const pt = (i: number) => {
    const a = a0 + (i / k) * 6.283 * turns;
    const g = 1 - (i / k) * (turns > 1 ? 0.05 : 0) + (r() - 0.5) * wob;
    return [cx + Math.cos(a) * rad * g, cy + Math.sin(a) * rad * g] as const;
  };
  let cur = pt(0);
  let d = `M${n(cur[0])} ${n(cur[1])}`;
  cur = pt(1);
  for (let i = 2; i <= k; i++) {
    const next = pt(i);
    d += `Q${n(cur[0])} ${n(cur[1])} ${n((cur[0] + next[0]) / 2)} ${n((cur[1] + next[1]) / 2)}`;
    cur = next;
  }
  return d;
};

/** A shape that closes: the same wandering outline, for filling in. */
const blobPath = (r: Rand, cx: number, cy: number, rad: number, wob = 0.07) => {
  const k = 9;
  const pts = Array.from({ length: k }, (_, i) => {
    const a = (i / k) * 6.283;
    const g = 1 + (r() - 0.5) * wob;
    return [cx + Math.cos(a) * rad * g, cy + Math.sin(a) * rad * g] as const;
  });
  const mid = (i: number) => {
    const a = pts[i % k]!;
    const b = pts[(i + 1) % k]!;
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
  };
  const m0 = mid(k - 1);
  let d = `M${n(m0[0])} ${n(m0[1])}`;
  for (let i = 0; i < k; i++)
    d += `Q${n(pts[i]![0])} ${n(pts[i]![1])} ${n(mid(i)[0])} ${n(mid(i)[1])}`;
  return `${d}Z`;
};

/**
 * A disc coloured in by hand and ringed: number badges and step markers. `fill` is pressed
 * in solid so a numeral reads on it, `over` is a second pencil worked across it, `line` the ring.
 */
export const disc = (
  fill: string,
  line: string,
  o: { size?: number; seed?: number; over?: string; sep?: string } = {},
) => {
  const { size = 18, seed = 1, over, sep } = o;
  const r = rng(seed * 71 + 3);
  const c = size / 2;
  const rad = c - 1.7;
  let strokes = "";
  if (over)
    for (let y = -rad * 0.75; y < rad * 0.8; y += 1.9 + r() * 0.8) {
      const half = Math.sqrt(Math.max(0, rad * rad - y * y)) * (0.62 + r() * 0.22);
      strokes += stroke(
        r,
        c - half,
        c + y,
        c + half * (0.7 + r() * 0.3),
        c + y + (r() - 0.5),
        0.4,
        9999,
      );
    }
  return svgUrl(
    size,
    size,
    (sep
      ? `<path d='${blobPath(r, c, c, rad + 0.6)}' fill='${sep}' stroke='${sep}' stroke-width='2.4'/>`
      : "") +
      `<path d='${blobPath(r, c, c, rad - (sep ? 1 : 0))}' fill='${fill}'/>` +
      `<g fill='none' stroke-linecap='round'>` +
      (over
        ? `<path d='${strokes}' stroke='${over}' stroke-width='1.3' opacity='.4' transform='rotate(-38 ${c} ${c})'/>`
        : "") +
      `<path d='${ringPath(r, c, c, rad - (sep ? 1 : 0))}' stroke='${line}' stroke-width='${n(Math.max(1.1, size / 14))}'/></g>`,
  );
};

/** A small coloured-in dot as a mask: `background: <colour>; mask: var(--tx-blob) center / contain no-repeat`. */
const blobMask = (seed = 1) => {
  const r = rng(seed * 73 + 1);
  return svgUrl(12, 12, `<path d='${blobPath(r, 6, 6, 4.9, 0.16)}' fill='#fff'/>`);
};

/** A small lozenge coloured in by hand, as a mask: bullets. */
const lozengeMask = (seed = 1) => {
  const r = rng(seed * 79 + 5);
  const j = () => (r() - 0.5) * 1.1;
  const d = `M${n(6 + j())} ${n(0.7)}L${n(11.2)} ${n(6 + j())}L${n(6 + j())} ${n(11.3)}L${n(0.8)} ${n(6 + j())}Z`;
  return svgUrl(
    12,
    12,
    `<path d='${d}' fill='#fff' stroke='#fff' stroke-width='.8' stroke-linejoin='round'/>` +
      `<path d='${stroke(r, 3.4, 8.2, 8.4, 3.6, 0.3, 99)}' stroke='#000' stroke-width='.7' opacity='.35' fill='none'/>`,
  );
};

/** A ruled line standing up, as a mask, so it can take any colour: `mask: <this> 50% 0 / 6px auto repeat-y`. */
const barMask = (seed = 1, dash = "") => {
  const r = rng(seed * 89 + 7);
  return svgUrl(
    6,
    90,
    `<g fill='none' stroke='#fff' stroke-linecap='round'${dash ? ` stroke-dasharray='${dash}'` : ""}><path d='${stroke(r, 3, 0, 3, 90, 0.7, 15, true)}' stroke-width='2.6'/>` +
      `<path d='${stroke(r, 4.3, 12, 4.1, 60, 0.3, 15)}' stroke-width='1' opacity='.6'/></g>`,
  );
};

/**
 * The shadow a card throws, at the card's exact size: a dark line keyed round it and short
 * strokes hatched off two of its sides. On the cloth it falls under the foot and down the
 * right (`"br"`: the image is the card plus `CAST` px right and below); in the hand, where
 * each card lies on the one before, it falls up and to the left (`"tl"`: `CAST` px left and above).
 */
export const CAST = 10;
export const castShadow = (w: number, h: number, seed = 1, falls: "br" | "tl" = "br") => {
  const r = rng(seed * 83 + Math.round(w));
  const o = falls === "tl" ? CAST : 0;
  const s = falls === "tl" ? -1 : 1;
  const firm = ["", ""];
  const hatchAt = (x: number, y: number, reach: number) => {
    const l = CAST * (0.3 + 0.7 * reach);
    firm[reach > 0.45 ? 1 : 0] += stroke(
      r,
      o + x,
      o + y,
      o + x + s * l * 0.62,
      o + y + s * l * 0.78,
      0.4,
      9999,
    );
  };
  for (let x = 3 + r() * 2; x < w - 3; x += 1.9 + r() * 1.8)
    hatchAt(x, s > 0 ? h - 1.5 : 1.5, r() ** 1.6);
  for (let y = 5 + r() * 2; y < h - 3; y += 1.9 + r() * 1.8)
    hatchAt(s > 0 ? w - 1.5 : 1.5, y, r() ** 1.6);
  const key =
    stroke(r, o + 1.5, o + h + 0.6, o + w + 0.8, o + h + 0.9, 0.5, 40) +
    stroke(r, o + w + 0.7, o + 2, o + w + 0.9, o + h + 1.4, 0.5, 40) +
    stroke(r, o - 0.6, o + 1, o - 0.4, o + h, 0.4, 40) +
    stroke(r, o + 0.6, o - 0.5, o + w, o - 0.6, 0.4, 40);
  return svgUrl(
    Math.ceil(w + CAST),
    Math.ceil(h + CAST),
    `<g fill='none' stroke='${PENCIL.night}' stroke-linecap='round'><path d='${firm[1]}' stroke-width='1.5' opacity='.42'/>` +
      `<path d='${firm[0]}' stroke-width='1.8' opacity='.78'/><path d='${key}' stroke-width='1.7' opacity='.8'/></g>`,
  );
};

/** How far a card's ring image reaches past the card on every side. */
export const RING = 9;

type RingOptions = {
  color: string;
  /** Light round the line: two or three soft passes of this colour just outside it, each broken and fainter than the last. */
  glow?: string;
  /** A second firm line outside the first. */
  double?: boolean;
  /** Colour of the lighter pass that restates parts of the line; the line's own colour if not given. */
  hi?: string;
  weight?: number;
  opacity?: number;
  seed?: number;
};

/**
 * A line drawn round a card, at the card's exact size, so no part of it is a repeated piece:
 * one pass round the card turning its corners, part of it gone over again, and for a lit card
 * a glow built from light strokes that follow the line. The image is the card plus `RING` px
 * all round: `inset: -9px; background: <ring> center / 100% 100% no-repeat`.
 */
export const cardRing = (w: number, h: number, o: RingOptions) => {
  const { color, glow, double = false, hi, weight = 1, opacity = 1, seed = 1 } = o;
  const r = rng(seed * 131 + Math.round(w) * 7 + Math.round(h));
  const lifted = Math.floor(r() * 4);
  /** A round-cornered box `off` px outside the card. With `gap`, it is broken into strokes with that much bare paper between them. */
  const box = (off: number, wob: number, gap = 0) => {
    const x0 = RING - off;
    const y0 = RING - off;
    const x1 = RING + w + off;
    const y1 = RING + h + off;
    const c = 4.5 + off * 0.8;
    const sides = [
      [x0 + c, y0, x1 - c, y0, x1, y0],
      [x1, y0 + c, x1, y1 - c, x1, y1],
      [x1 - c, y1, x0 + c, y1, x0, y1],
      [x0, y1 - c, x0, y0 + c, x0, y0],
    ] as const;
    let d = "";
    sides.forEach(([ax, ay, bx, by, cx, cy], i) => {
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const at = (t: number) => [ax + ((bx - ax) * t) / len, ay + ((by - ay) * t) / len] as const;
      if (gap) {
        for (let t = r() * gap; t < len;) {
          const e = Math.min(len, t + 12 + r() * 34);
          const [p, q] = [at(t), at(e)];
          if (e - t > 4) d += stroke(r, p[0], p[1], q[0], q[1], wob, 22);
          t = e + gap * (0.5 + r());
        }
        return;
      }
      const next = sides[(i + 1) % 4]!;
      if (i === lifted) {
        // The pencil lifted at this corner: the two lines run on and cross, each a little past the other.
        const past = c + 1.5 + r() * 2;
        const e = at(len + past);
        const nl = Math.hypot(next[2] - next[0], next[3] - next[1]) || 1;
        d += stroke(r, ax, ay, e[0], e[1], wob, 30);
        d += `M${n(next[0] - ((next[2] - next[0]) / nl) * past)} ${n(next[1] - ((next[3] - next[1]) / nl) * past)}L${n(next[0])} ${n(next[1])}`;
        return;
      }
      d += stroke(r, ax, ay, bx, by, wob, 30, true);
      // Round the corner to the next side.
      d += `M${n(bx)} ${n(by)}Q${n(cx + (r() - 0.5) * 0.8)} ${n(cy + (r() - 0.5) * 0.8)} ${n(next[0])} ${n(next[1])}`;
    });
    return d;
  };
  const lw = 2.05 * weight;
  return svgUrl(
    Math.ceil(w + RING * 2),
    Math.ceil(h + RING * 2),
    `<g fill='none' stroke-linecap='round' opacity='${opacity}'>` +
      (glow
        ? `<g stroke='${glow}'><path d='${box(7.2, 1.1, 20)}' stroke-width='1.5' opacity='.2'/><path d='${box(5.4, 0.9, 11)}' stroke-width='1.7' opacity='.36'/>` +
          `<path d='${box(3.5, 0.7, 5)}' stroke-width='1.9' opacity='.6'/></g>`
        : "") +
      `<g stroke='${color}'>` +
      (double ? `<path d='${box(4.6, 0.7)}' stroke-width='${n(lw * 0.7)}' opacity='.85'/>` : "") +
      // The line itself, with the tooth of the paper breaking it here and there, then parts of it restated just outside.
      `<path d='${box(1.5, 1.1)}' stroke-width='${n(lw)}' stroke-dasharray='37 .7 19 .5 58 .9 26 .6'/><path d='${box(3.1, 0.9, 16)}' stroke='${hi ?? color}' stroke-width='${n(lw * 0.5)}' opacity='.8'/></g></g>`,
  );
};

const ringSets = new Map<string, string>();
/**
 * Every ring a card of this size can wear, as `--r-*` custom properties in one `style` string
 * (drawn once per size): white, white-glow, accent, accent-soft, accent-glow, accent-path, lone,
 * hot, lift, and one per effect kind (`--r-gain` and so on).
 */
export const cardRings = (w: number, h: number) => {
  const key = `${Math.round(w * 10)}x${Math.round(h * 10)}`;
  const known = ringSets.get(key);
  if (known) return known;
  const SKY = "#9fd0ff";
  const set = {
    white: cardRing(w, h, { color: "#ffffff", seed: 1, opacity: 0.85 }),
    "white-glow": cardRing(w, h, { color: "#ffffff", glow: "#fff6d8", seed: 2 }),
    accent: cardRing(w, h, { color: ACCENT, hi: "#d6ecff", weight: 1.1, seed: 3 }),
    "accent-soft": cardRing(w, h, { color: ACCENT, weight: 0.7, seed: 4, opacity: 0.8 }),
    "accent-glow": cardRing(w, h, {
      color: "#6cbcff",
      hi: "#e4f3ff",
      glow: SKY,
      weight: 1.25,
      seed: 5,
    }),
    "accent-path": cardRing(w, h, {
      color: "#6cbcff",
      hi: "#e4f3ff",
      glow: SKY,
      weight: 1.15,
      double: true,
      seed: 6,
    }),
    // A placement that links nothing: the salmon of a line that is refused, and still.
    lone: cardRing(w, h, { color: "#f0a394", hi: "#ffd9cf", weight: 1.4, seed: 21 }),
    // The card the path is about to take, and a placement that links: the brightest blue.
    hot: cardRing(w, h, {
      color: "#8fd4ff",
      hi: "#ffffff",
      glow: "#4dabf7",
      weight: 1.7,
      double: true,
      seed: 22,
    }),
    lift: cardRing(w, h, { color: PENCIL.goldHi, hi: PENCIL.cream, glow: PENCIL.goldHi, seed: 7 }),
    ...Object.fromEntries(
      Object.entries(KIND_COLOR).map(([kind, color], i) => [
        kind,
        cardRing(w, h, { color, glow: color, weight: 1.1, seed: 8 + i }),
      ]),
    ),
  };
  const css = Object.entries(set)
    .map(([k, v]) => `--r-${k}:${v}`)
    .join(";");
  ringSets.set(key, css);
  return css;
};

/** A burst ring for an effect landing: the ring gone round twice, with short strokes flying off it. */
const burst = (color: string, seed = 1) => {
  const r = rng(seed * 97 + 11);
  const size = 120;
  const c = size / 2;
  const rad = 44;
  let rays = "";
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.283 + (r() - 0.5) * 0.2;
    const from = rad + 3 + r() * 3;
    const to = from + 3 + r() ** 2 * 10;
    rays += stroke(
      r,
      c + Math.cos(a) * from,
      c + Math.sin(a) * from,
      c + Math.cos(a + 0.05) * to,
      c + Math.sin(a + 0.05) * to,
      0.4,
      9999,
    );
  }
  return svgUrl(
    size,
    size,
    `<g fill='none' stroke='${color}' stroke-linecap='round'><path d='${ringPath(r, c, c, rad, 1.1, 0.04)}' stroke-width='3'/>` +
      `<path d='${ringPath(r, c, c, rad - 2.5, 0.8, 0.05)}' stroke-width='1.4' opacity='.6'/><path d='${rays}' stroke-width='1.6' opacity='.55'/></g>`,
  );
};

/** Colouring-in along a bar: close upright strokes in `base`, a paler pencil over the top of them. Repeats along x. */
const scribble = (
  base: string,
  pale: string,
  o: { pressure?: number; seed?: number; h?: number; ruled?: boolean } = {},
) => {
  const { pressure = 1, seed = 1, h = 8, ruled = false } = o;
  const r = rng(seed * 101 + 9);
  const w = 96;
  let low = "";
  let high = "";
  const gap = 2.9 - 1.3 * pressure;
  for (let x = r(); x < w; x += gap * (0.7 + r() * 0.6)) {
    const top = 0.8 + r() * (1.6 - pressure);
    const foot = h - 0.8 - r() * (1.6 - pressure);
    low += stroke(r, x, foot, x + 2.6, top, 0.3, 9999);
    if (r() < 0.4) high += stroke(r, x + 1.4, h * 0.5, x + 2.8, top + 0.2, 0.3, 9999);
  }
  const copies = (d: string, attrs: string) =>
    [-1, 0, 1].map((k) => `<path d='${d}' ${attrs} transform='translate(${k * w})'/>`).join("");
  return svgUrl(
    w,
    h,
    `<g fill='none' stroke-linecap='round'>${copies(low, `stroke='${base}' stroke-width='${n(1.5 + pressure * 0.7)}' opacity='${(0.3 + 0.7 * pressure).toFixed(2)}'`)}` +
      copies(
        high,
        `stroke='${pale}' stroke-width='1.1' opacity='${(0.75 * pressure).toFixed(2)}'`,
      ) +
      // The bar itself: a ruled line above and below.
      (ruled
        ? `<path d='${stroke(r, 0, 0.9, w, 0.9, 0.3, 30, true)}${stroke(r, 0, h - 0.9, w, h - 0.9, 0.3, 30, true)}' stroke='${pale}' stroke-width='1.2' opacity='.95'/>`
        : "") +
      `</g>`,
  );
};

/**
 * Light laid in behind a strip: strokes of `color` crowded along its foot and thinning out
 * upwards to bare paper, a paler pencil over the lowest of them. Repeats along x; anchor it
 * to the bottom (`0 100% repeat-x`).
 */
const footWash = (color: string, pale: string, seed = 1) => {
  const r = rng(seed * 113 + 7);
  const w = 280;
  const h = 76;
  const bands = ["", "", ""];
  let top = "";
  for (let i = 0; i < 330; i++) {
    const t = r() ** 3;
    const x = r() * w;
    const y = h - 2 - t * (h - 6);
    const a = -0.2 + (r() - 0.5) * 0.24;
    const l = (8 + r() * 14) / 2;
    const d = stroke(
      r,
      x - Math.cos(a) * l,
      y - Math.sin(a) * l,
      x + Math.cos(a) * l,
      y + Math.sin(a) * l,
      0.6,
      9999,
    );
    bands[t < 0.13 ? 0 : t < 0.4 ? 1 : 2] += d;
    if (t < 0.08 && r() < 0.5)
      top += stroke(
        r,
        x + 2 - Math.cos(a) * l * 0.7,
        y - Math.sin(a) * l * 0.7,
        x + 2 + Math.cos(a) * l * 0.7,
        y + Math.sin(a) * l * 0.7,
        0.4,
        9999,
      );
  }
  const drawn =
    bands
      .map(
        (d, i) =>
          `<path d='${d}' stroke='${color}' stroke-width='${[2.6, 2.3, 2][i]}' opacity='${[0.36, 0.14, 0.07][i]}'/>`,
      )
      .join("") + `<path d='${top}' stroke='${pale}' stroke-width='1.1' opacity='.28'/>`;
  return svgUrl(
    w,
    h,
    `<defs>${tooth(r, "t", w, h, 0.45)}<g id='w' fill='none' stroke-linecap='round'>${drawn}</g></defs>` +
      `<g mask='url(#t)'>${[-1, 0, 1].map((x) => `<use href='#w' x='${x * w}'/>`).join("")}</g>`,
  );
};

/**
 * A fill for `background-clip: text` in any three pencils: an even mid tone, a pale pencil
 * worked along the top and a deep one low down (the kit's `gilt` in other colours).
 */
const tinted = (mid: string, pale: string, deep: string, seed = 1) => {
  const r = rng(seed * 103 + 1);
  const w = 90;
  const h = 100;
  const layer = (color: string, count: number, y0: number, y1: number) => {
    let d = "";
    for (let i = 0; i < count; i++) {
      const x = r() * w;
      const y = y0 + (y1 - y0) * (r() + r()) * 0.5;
      const l = 7 + r() * 9;
      const a = -1.05 + (r() - 0.5) * 0.25;
      d += stroke(
        r,
        x - Math.cos(a) * l,
        y - Math.sin(a) * l,
        x + Math.cos(a) * l,
        y + Math.sin(a) * l,
        0.8,
        9999,
      );
    }
    return `<path d='${d}' stroke='${color}' stroke-width='2.6' opacity='.34'/>`;
  };
  return svgUrl(
    w,
    h,
    `<rect width='${w}' height='${h}' fill='${mid}'/><defs><g id='g' fill='none' stroke-linecap='round'>${layer(pale, 60, -6, 52)}${layer(deep, 60, 56, 108)}</g></defs>` +
      [-1, 0, 1].map((x) => `<use href='#g' x='${x * w}'/>`).join(""),
  );
};

/**
 * Shading worked in along one edge of a panel: strokes crowded against that edge and thinning
 * out a little way in, so the middle (where the text is set) stays quiet paper. Repeats along
 * the edge it belongs to.
 */
const rim = (color: string, pale: string, side: "l" | "r" | "t" | "b", seed = 1) => {
  const r = rng(seed * 137 + side.charCodeAt(0));
  const depth = 34;
  const run = 190;
  const upright = side === "l" || side === "r";
  const [w, h] = upright ? [depth, run] : [run, depth];
  const bands = ["", "", ""];
  let light = "";
  for (let i = 0; i < 150; i++) {
    const t = r() ** 1.9;
    const along = r() * run;
    const inn = 1 + t * (depth - 6);
    const x = upright ? (side === "l" ? inn : depth - inn) : along;
    const y = upright ? along : side === "t" ? inn : depth - inn;
    const a = (upright ? -1.05 : -0.5) + (r() - 0.5) * 0.4;
    const l = (6 + r() * 12) * (1 - t * 0.4) * 0.5;
    const d = stroke(
      r,
      x - Math.cos(a) * l,
      y - Math.sin(a) * l,
      x + Math.cos(a) * l,
      y + Math.sin(a) * l,
      0.6,
      9999,
    );
    bands[t < 0.2 ? 0 : t < 0.5 ? 1 : 2] += d;
    if (t < 0.25 && r() < 0.22) light += d;
  }
  const drawn =
    bands
      .map(
        (d, i) =>
          `<path d='${d}' stroke='${color}' stroke-width='${[3, 2.6, 2.2][i]}' opacity='${[0.55, 0.34, 0.16][i]}'/>`,
      )
      .join("") + `<path d='${light}' stroke='${pale}' stroke-width='1.3' opacity='.3'/>`;
  // Drawn three times along its run, so strokes that cross the seam carry on.
  const copies = [-1, 0, 1]
    .map((k) => `<use href='#m' ${upright ? "y" : "x"}='${k * run}'/>`)
    .join("");
  return svgUrl(
    w,
    h,
    `<defs><g id='m' fill='none' stroke-linecap='round'>${drawn}</g></defs>${copies}`,
  );
};

/** A panel's whole surface as background layers: tooth, shading along all four edges, then quiet paper through the middle. */
const panel = (color: string, pale: string, paper: string, seed: number) =>
  `var(--px-tooth), ${rim(color, pale, "l", seed)} 0 0 repeat-y, ${rim(color, pale, "r", seed + 1)} 100% 40px repeat-y, ` +
  `${rim(color, pale, "t", seed + 2)} 0 0 repeat-x, ${rim(color, pale, "b", seed + 3)} 60px 100% repeat-x, ${paper}`;

/** A patch of shading with no edge: strokes of `color` crowded in the middle and thinning out to nothing. */
const patch = (color: string, w: number, h: number, seed = 1) => {
  const r = rng(seed * 127 + 3);
  const bands = ["", "", ""];
  for (let i = Math.round((w * h) / 70); i > 0; i--) {
    const u = (r() + r() + r()) / 3 - 0.5;
    const v = (r() + r() + r()) / 3 - 0.5;
    const far = Math.hypot(u, v) * 2.6;
    const a = -0.6 + (r() - 0.5) * 0.3;
    const l = (12 + r() * 22) / 2;
    const x = w / 2 + u * w * 0.94;
    const y = h / 2 + v * h * 0.94;
    bands[far < 0.3 ? 0 : far < 0.55 ? 1 : 2] += stroke(
      r,
      x - Math.cos(a) * l,
      y - Math.sin(a) * l,
      x + Math.cos(a) * l,
      y + Math.sin(a) * l,
      0.8,
      9999,
    );
  }
  return svgUrl(
    w,
    h,
    `<path d='${blobPath(r, w / 2, h / 2, 1, 0.1)}' transform='translate(${w / 2} ${h / 2}) scale(${n(w * 0.36)} ${n(h * 0.34)}) translate(${-w / 2} ${-h / 2})' fill='${color}' opacity='.5'/>` +
      `<path d='${blobPath(r, w / 2, h / 2, 1, 0.14)}' transform='translate(${w / 2} ${h / 2}) scale(${n(w * 0.27)} ${n(h * 0.24)}) translate(${-w / 2} ${-h / 2})' fill='${color}' opacity='.5'/>` +
      `<g fill='none' stroke='${color}' stroke-linecap='round'>${bands.map((d, i) => `<path d='${d}' stroke-width='${[4.2, 3.6, 3][i]}' opacity='${[0.85, 0.6, 0.3][i]}'/>`).join("")}</g>`,
  );
};

/**
 * An icon redrawn by hand from its corner points: each side its own stroke, running a hair
 * past the corner, and a lighter pass over some of them. `d` is the firm line, `again` the light one.
 */
export const sketch = (
  seed: number,
  shapes: ReadonlyArray<ReadonlyArray<readonly [number, number]>>,
  wobble = 0.3,
) => {
  const r = rng(seed * 107 + 3);
  let d = "";
  let again = "";
  for (const pts of shapes)
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x1, y1] = pts[i]!;
      const [x2, y2] = pts[i + 1]!;
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const ux = (x2 - x1) / len;
      const uy = (y2 - y1) / len;
      const a = 0.2 + r() * 0.5;
      const b = 0.2 + r() * 0.5;
      d += stroke(r, x1 - ux * a, y1 - uy * a, x2 + ux * b, y2 + uy * b, wobble, 9999);
      if (r() < 0.55)
        again += stroke(
          r,
          x1 + ux * len * 0.15 + uy * 0.7,
          y1 + uy * len * 0.15 - ux * 0.7,
          x2 - ux * len * 0.2 + uy * 0.7,
          y2 - uy * len * 0.2 - ux * 0.7,
          wobble,
          9999,
        );
    }
  return { d, again };
};

const arcIcon = (seed: number, arcs: ReadonlyArray<readonly [number, number, number]>) => {
  const r = rng(seed * 109 + 5);
  const arc = ([cx, cy, rad]: readonly [number, number, number], wob: number, shrink = 1) => {
    // Three quarters of a turn, anticlockwise from the top: the same sweep as the old icon.
    const k = 8;
    const pt = (i: number) => {
      const a = -Math.PI / 2 - (i / k) * Math.PI * 1.5 * shrink;
      const g = 1 + (r() - 0.5) * wob;
      return [cx + Math.cos(a) * rad * g, cy + Math.sin(a) * rad * g] as const;
    };
    let cur = pt(0);
    let d = `M${n(cur[0])} ${n(cur[1])}`;
    cur = pt(1);
    for (let i = 2; i <= k; i++) {
      const next = pt(i);
      const end = i === k ? next : ([(cur[0] + next[0]) / 2, (cur[1] + next[1]) / 2] as const);
      d += `Q${n(cur[0])} ${n(cur[1])} ${n(end[0])} ${n(end[1])}`;
      cur = next;
    }
    return d;
  };
  return {
    d: arcs.map((a) => arc(a, 0.1)).join(""),
    again: arcs.map((a) => arc([a[0] + 0.5, a[1] + 0.4, a[2] - 0.9], 0.08, 0.55)).join(""),
  };
};

/** The score line's zone icons and the menu button's bars, in a 22 and a 20 box. */
export const ICONS = {
  Hand: sketch(1, [
    [
      [5, 6.5],
      [11, 5],
      [14, 16],
      [8, 17.5],
      [5, 6.5],
    ],
    [
      [12.5, 5.2],
      [16, 6],
      [14.4, 14],
    ],
  ]),
  Deck: sketch(2, [
    [
      [5, 4],
      [13, 4],
      [13, 14],
      [5, 14],
      [5, 4],
    ],
    [
      [7.5, 16.5],
      [15.5, 16.5],
      [15.5, 6.5],
    ],
    [
      [10, 19],
      [18, 19],
      [18, 9],
    ],
  ]),
  Void: arcIcon(3, [
    [11, 11, 7],
    [11, 11, 3],
  ]),
  menu: sketch(
    4,
    [
      [
        [3, 5.5],
        [17, 5.5],
      ],
      [
        [3, 10],
        [17, 10],
      ],
      [
        [3, 14.5],
        [17, 14.5],
      ],
    ],
    0.45,
  ),
  close: sketch(
    5,
    [
      [
        [3, 3.4],
        [13, 12.8],
      ],
      [
        [12.6, 3],
        [3.4, 13],
      ],
    ],
    0.5,
  ),
} as const;

const SALMON = "#e0857a";

const kinds = Object.entries(KIND_COLOR);

/** Every shared table image, by custom property name. Built once when this module loads. */
const TABLE_KIT = {
  // Selection and state rings: bold clean lines, a fringe of light strokes where the old ring glowed.
  "--tx-edge-accent": edge(ACCENT, { pressure: 1, weight: 1.6, seed: 31 }),
  "--tx-edge-accent-soft": edge(ACCENT, { pressure: 0.6, seed: 34 }),
  "--tx-edge-salmon": edge(SALMON, { pressure: 0.75, seed: 38, span: 200 }),
  "--tx-edge-salmon-firm": edge("#f0a394", { pressure: 1, seed: 40 }),
  "--tx-edge-sky": edge("#8fc8ff", { pressure: 0.6, seed: 41 }),
  "--tx-edge-night": edge(PENCIL.night, { pressure: 1, weight: 1.4, seed: 42 }),

  // Fills.
  // Dark laid over a whole area with the side of the pencil: the waiting mat, the table behind a panel.
  "--tx-veil": shading(
    [
      { color: PENCIL.night, pressure: 0.22, angle: -34, length: 60, broad: 1.3, firm: 0.05 },
      { color: PENCIL.night, pressure: 0.14, angle: 12, length: 50, broad: 1.2, firm: 0 },
    ],
    { size: 220, seed: 50, tooth: 0.5 },
  ),
  "--tx-hatch-accent-light": hatch(ACCENT, {
    pressure: 0.08,
    seed: 49,
    angle: -40,
    length: 18,
    broad: 0.7,
    firm: 0.3,
    size: 240,
  }),
  "--tx-hatch-accent": hatch(ACCENT, {
    pressure: 0.15,
    seed: 51,
    angle: -40,
    length: 22,
    broad: 0.75,
    firm: 0.45,
    size: 240,
  }),
  "--tx-hatch-accent-heavy": hatch("#6cbcff", {
    pressure: 0.36,
    seed: 52,
    angle: -40,
    cross: 26,
    length: 22,
    broad: 0.75,
    firm: 0.5,
    size: 240,
  }),
  "--tx-paper-oxblood": shading(
    [
      { color: "#5a1626", pressure: 0.1, angle: -28, length: 34, broad: 0.9, firm: 0.05 },
      { color: "#3a0e19", pressure: 0.08, angle: 38, length: 26, broad: 0.9, firm: 0 },
      { color: "#c2485a", pressure: 0.008, angle: -44, length: 30, firm: 0.2 },
    ],
    { size: 170, seed: 53, tooth: 0.5 },
  ),
  "--tx-paper-aubergine": shading(
    [
      { color: "#351846", pressure: 0.07, angle: -62, length: 36, broad: 0.9, firm: 0.03 },
      { color: "#241030", pressure: 0.07, angle: 8, length: 28, broad: 0.9, firm: 0 },
      { color: "#a868c8", pressure: 0.004, angle: -40, length: 30, firm: 0.15 },
    ],
    { size: 190, seed: 54, tooth: 0.5 },
  ),
  "--tx-paper-indigo": shading(
    [
      { color: "#1e2262", pressure: 0.07, angle: -14, length: 36, broad: 0.9, firm: 0.03 },
      { color: "#141748", pressure: 0.07, angle: -72, length: 28, broad: 0.9, firm: 0 },
      { color: "#6f78e8", pressure: 0.004, angle: -34, length: 30, firm: 0.15 },
    ],
    { size: 180, seed: 55, tooth: 0.5 },
  ),

  // Gold laid in under the lit score line.
  "--tx-wash-gold": footWash("#d8b66a", PENCIL.cream, 1),

  // Progress: gold coloured in along the bar, over a few light strokes where it is still to come.
  "--tx-meter-fill": scribble("#e3c274", "#fff3cf", { seed: 1 }),
  "--tx-meter-won": scribble("#fff3cf", "#ffffff", { seed: 2 }),
  "--tx-meter-track": scribble("#8a733c", "#d8b66a", { seed: 3, pressure: 0.12, ruled: true }),

  // Small marks.
  // Path numbers: a pale sky disc for a dark numeral, ringed in blue, keyed with dark so it stands clear of the card's edge.
  "--tx-disc-accent": disc("#dff0ff", "#2f93ea", {
    seed: 1,
    sep: "#05040c",
    size: 20,
    over: "#8fc4f2",
  }),
  // The step a click would add: gold, so it stands apart from the steps already traced.
  "--tx-disc-pending": disc("#ffe9a3", "#ffffff", {
    seed: 2,
    sep: "#05040c",
    size: 20,
    over: "#f2b93f",
  }),
  "--tx-disc-badge": disc("#090511", "#ecd08a", { seed: 3, sep: "#05040c", size: 20 }),
  // Spent: the same badge with the gold gone dull, still solid so the frame under it never shows through.
  "--tx-disc-badge-spent": disc("#0b0715", "#8a7646", { seed: 5, sep: "#05040c", size: 20 }),
  "--tx-disc-badge-lit": disc("#dcb968", "#fff3cf", {
    seed: 4,
    over: "#fbf0cc",
    sep: "#05040c",
    size: 20,
  }),
  "--tx-blob": blobMask(1),
  "--tx-lozenge": lozengeMask(1),
  "--tx-bar": barMask(1),
  "--tx-bar-dash": barMask(2, "5 4.5 3.5 5"),

  // The finale: dark worked in behind the words, then the title's fill by outcome.
  "--tx-patch-night": patch(PENCIL.night, 520, 190, 1),
  "--tx-tint-win": tinted("#f3dfa6", "#fffaf0", "#d8b66a", 1),
  "--tx-tint-loss": tinted("#e9b3a6", "#fff0ea", "#b0485a", 2),
  "--tx-tint-draw": tinted("#cfd6ff", "#ffffff", "#7c86c9", 3),

  ...Object.fromEntries(
    kinds.flatMap(([kind, color], i) => [
      [`--tx-ring-${kind}`, burst(color, i + 1)],
      [`--tx-spark-${kind}`, star(color, { size: 12, seed: i + 11 })],
    ]),
  ),
};

/** The table's marks as CSS, for the document head. */
/** Panel surfaces, as whole `background` layer lists (follow with the panel's ground colour). */
const PANELS = {
  "--tx-panel-indigo": panel("#2c318c", "#7f88f0", "var(--tx-paper-indigo)", 1),
  "--tx-panel-aubergine": panel("#4c2364", "#b478d2", "var(--tx-paper-aubergine)", 5),
};

export const TABLE_VARS =
  `:root{${Object.entries({ ...TABLE_KIT, ...PANELS })
    .map(([k, v]) => `${k}:${v}`)
    .join(";")}}` +
  kinds
    .map(
      ([kind]) =>
        `[data-kind="${kind}"]{--tx-kring:var(--tx-ring-${kind});--tx-kspark:var(--tx-spark-${kind});--r-hit:var(--r-${kind})}`,
    )
    .join("");

/** The focus token, and the mark of whose turn it is: a ring gone round twice with a little shading inside, and a four-pointed star cut by hand. */
export const FOCUS = (() => {
  const r = rng(404);
  const j = () => (r() - 0.5) * 1.3;
  const tips = [0, 1, 2, 3].map((i) => (i * Math.PI) / 2 - Math.PI / 2);
  const star = tips
    .map((a, i) => {
      const tip = 14.2 + r() * 1.6;
      const b = a + Math.PI / 4;
      return `${i ? "L" : "M"}${(Math.cos(a) * tip + j() * 0.4).toFixed(1)} ${(Math.sin(a) * tip + j() * 0.4).toFixed(1)}L${(Math.cos(b) * 4.5 + j() * 0.5).toFixed(1)} ${(Math.sin(b) * 4.5 + j() * 0.5).toFixed(1)}`;
    })
    .join("");
  let shade = "";
  for (let y = -9; y < 10; y += 2.6) {
    const half = Math.sqrt(144 - y * y) * (0.7 + r() * 0.2);
    shade += stroke(r, -half, y + j() * 0.4, half * (0.6 + r() * 0.4), y + j() * 0.4, 0.5, 9999);
  }
  // Its light: short rays leaving the ring, each thinning to a point, long and short by turns.
  let rays = "";
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.283 + (r() - 0.5) * 0.14;
    const from = 15.2 + r() * 1.2;
    const to = from + (i % 2 ? 3.5 : 7.5) * (0.8 + r() * 0.5);
    const half = 0.85;
    const at = (rad: number, side: number) =>
      `${(Math.cos(a) * rad - Math.sin(a) * side).toFixed(1)} ${(Math.sin(a) * rad + Math.cos(a) * side).toFixed(1)}`;
    rays += `M${at(from, -half)}L${at(to, j() * 0.4)}L${at(from, half)}Z`;
  }
  return {
    ring: ringPath(r, 0, 0, 13, 1.1, 0.06),
    again: ringPath(r, 0.4, -0.3, 11.6, 0.7, 0.06),
    shade,
    rays,
    star: `${star}Z`,
  };
})();
