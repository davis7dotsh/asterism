/**
 * Paper and pencil paints shared by the card frame and the card back: the paper tooth, hatch
 * tiles for large grounds, and layered drawn lines. Everything is a `<pattern>` or plain geometry,
 * so nothing here costs a filter.
 */
import { type Rng, flatten, hatch, makeRng, mix, wobble } from "./pencil.ts";

const n1 = (v: number) => Math.round(v * 10) / 10;
const n2 = (v: number) => Math.round(v * 100) / 100;

// ---------------------------------------------------------------------------
// Paper tooth: a small grain tile, built once
// ---------------------------------------------------------------------------

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

const crc32 = (bytes: ReadonlyArray<number>) => {
  let c = 0xffffffff;
  for (const b of bytes) c = crcTable[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const u32 = (v: number) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];

const chunk = (type: string, data: ReadonlyArray<number>) => {
  const body = Array.from({ length: type.length }, (_, i) => type.charCodeAt(i)).concat(data);
  return [...u32(data.length), ...body, ...u32(crc32(body))];
};

/**
 * The grain: a tileable N×N four-level alpha map (a 2-bit palette PNG: 1.5 KB as a data URI at
 * 64px, 0.5 KB at 32px). Dark specks in soft clumps: laid over pigment they read as the paper's
 * valleys showing through, and on bare dark paper they vanish.
 */
const buildTooth = (N: number) => {
  const rnd = makeRng(0x7007);
  const white = Array.from({ length: N * N }, () => rnd());
  const at = (x: number, y: number) => white[((y + N) % N) * N + ((x + N) % N)]!;
  const rows: number[] = [];
  for (let y = 0; y < N; y++) {
    rows.push(0);
    for (let x = 0; x < N; x += 4) {
      let byte = 0;
      for (let k = 0; k < 4; k++) {
        const px = x + k;
        // White noise pulled toward its neighbours, so specks gather into small clumps.
        const near =
          (at(px - 1, y) + at(px + 1, y) + at(px, y - 1) + at(px, y + 1) + at(px + 1, y + 1)) / 5;
        const v = at(px, y) * 0.74 + near * 0.26;
        const level = v > 0.68 ? 3 : v > 0.58 ? 2 : v > 0.5 ? 1 : 0;
        byte = (byte << 2) | level;
      }
      rows.push(byte);
    }
  }
  // zlib, stored (uncompressed) block.
  let [a, b] = [1, 0];
  for (const v of rows) {
    a = (a + v) % 65521;
    b = (b + a) % 65521;
  }
  const len = rows.length;
  const idat = [
    0x78,
    0x01,
    1,
    len & 255,
    len >>> 8,
    ~len & 255,
    (~len >>> 8) & 255,
    ...rows,
    ...u32(((b << 16) | a) >>> 0),
  ];
  const png = [
    137,
    80,
    78,
    71,
    13,
    10,
    26,
    10,
    ...chunk("IHDR", [...u32(N), ...u32(N), 2, 3, 0, 0, 0]),
    ...chunk("PLTE", [10, 7, 9, 10, 7, 9, 10, 7, 9, 10, 7, 9]),
    ...chunk("tRNS", [0, 70, 135, 200]),
    ...chunk("IDAT", idat),
    ...chunk("IEND", []),
  ];
  return "data:image/png;base64," + btoa(String.fromCharCode(...png));
};

const toothUris = new Map<number, string>();

/**
 * `<pattern id>` of paper tooth, and `TOOTH`, the attributes to lay it with. Fill a shape with it
 * over pencil work, blended as soft light: the pigment deepens where the paper's valleys are.
 * Soft light is what makes it behave like pressure. Mid and dark tones (light pressure over dark
 * paper) break up strongly; bright burnished colour only deepens a little and stays clean; white
 * and bare black paper do not change at all. One blended element a card is the budget.
 *
 * The grain is fine, about a pixel a speck at the size the card is drawn. `fine` is for large
 * renders; play-size cards are drawn under 200px wide and get a 32px tile.
 */
export const TOOTH = 'style="mix-blend-mode:soft-light"';

export const toothDef = (id: string, fine: boolean) => {
  // A large render gets a bigger tile, so the grain does not visibly repeat; both are turned off
  // the card's axes, which hides what repeat is left.
  const [px, u] = fine ? [96, 40] : [32, 24];
  const toothUri = toothUris.get(px) ?? buildTooth(px);
  toothUris.set(px, toothUri);
  return `<pattern id="${id}" width="${u}" height="${u}" patternUnits="userSpaceOnUse" patternTransform="rotate(23)"><image width="${u}" height="${u}" href="${toothUri}"/></pattern>`;
};

// ---------------------------------------------------------------------------
// Hatch tiles: a lay of strokes over a large ground, as a pattern
// ---------------------------------------------------------------------------

export type LayOptions = {
  readonly color: string;
  /** Stroke direction, degrees from horizontal. */
  readonly angle: number;
  readonly gap: number;
  /** Stroke width as a share of `gap`. */
  readonly cover?: number;
  readonly opacity?: number;
  /** Tile size along and across the strokes. Two lays with different tiles never repeat together. */
  readonly tile?: readonly [number, number];
  /** Shortest and longest stroke. Default 14 to 40: long, even strokes. */
  readonly len?: readonly [number, number];
  /** A solid colour under the strokes: the tile is then an opaque, pencilled paint. */
  readonly ground?: string;
  readonly seed?: number;
};

/**
 * `<pattern id>` of loose parallel strokes that tiles without a seam: an even lay of pencil over
 * a ground too large to hatch stroke by stroke. The tile holds level strokes and is turned to
 * `angle` as a whole.
 */
export const layDef = (id: string, o: LayOptions) => {
  const { color, angle, gap, cover = 0.8, opacity = 1, tile = [67, 53], seed = 1 } = o;
  const [short, long] = o.len ?? [14, 40];
  const rnd = makeRng(seed);
  const rows = Math.max(1, Math.round(tile[1] / gap));
  const [tw, th] = [tile[0], n2(rows * gap)];
  let d = "";
  for (let i = 0; i < rows; i++) {
    const y = (i + 0.5) * gap;
    // Strokes run on round the tile; one that crosses the right edge is repeated at the left.
    let x = rnd() * 20;
    const end = x + tw;
    while (x < end - 3) {
      const len = Math.min(short + rnd() * (long - short), end - x - 1.5);
      const [y0, y1] = [y + (rnd() - 0.5) * gap * 0.5, y + (rnd() - 0.5) * gap * 0.5];
      const mark = (x0: number) => `M${n1(x0)} ${n1(y0)}l${n1(len)} ${n1(y1 - y0)}`;
      d += mark(x);
      if (x + len > tw) d += mark(x - tw);
      x += len + 1.5 + rnd() * Math.min(4, short * 0.4);
    }
  }
  const ground = o.ground
    ? `<rect x="-1" y="-1" width="${tw + 2}" height="${th + 2}" fill="${o.ground}"/>`
    : "";
  return `<pattern id="${id}" width="${tw}" height="${th}" patternUnits="userSpaceOnUse" patternTransform="rotate(${angle})">${ground}<path stroke="${color}" stroke-width="${n2(gap * cover)}" stroke-linecap="round" fill="none"${opacity < 1 ? ` stroke-opacity="${n2(opacity)}"` : ""} d="${d}"/></pattern>`;
};

// ---------------------------------------------------------------------------
// Shapes and drawn lines
// ---------------------------------------------------------------------------

/**
 * `<pattern id>` of one colour laid in pencil: the colour itself, solid, with short strokes of a
 * slightly deeper tone over it. A paint for marks that must keep their exact shape and contrast
 * (symbols, pips, ports, the selection ring) but should not look pasted on.
 */
export const inkDef = (id: string, color: string, seed = 3) =>
  layDef(id, {
    color: mix(color, "#0B0910", 0.2),
    ground: color,
    angle: -58,
    gap: 2.3,
    cover: 0.4,
    opacity: 0.7,
    tile: [7.5, 4.6],
    len: [3.5, 7],
    seed,
  });

/** Rounded rectangle, clockwise. */
export const rrect = (x: number, y: number, w: number, h: number, rx: number) => {
  const [x1, y1] = [x + w, y + h];
  return `M${n1(x + rx)} ${n1(y)}H${n1(x1 - rx)}A${rx} ${rx} 0 0 1 ${n1(x1)} ${n1(y + rx)}V${n1(y1 - rx)}A${rx} ${rx} 0 0 1 ${n1(x1 - rx)} ${n1(y1)}H${n1(x + rx)}A${rx} ${rx} 0 0 1 ${n1(x)} ${n1(y1 - rx)}V${n1(y + rx)}A${rx} ${rx} 0 0 1 ${n1(x + rx)} ${n1(y)}Z`;
};

/** The same rounded rectangle, counter-clockwise: a hole when added to a clockwise one. */
export const rrectHole = (x: number, y: number, w: number, h: number, rx: number) => {
  const [x1, y1] = [x + w, y + h];
  return `M${n1(x + rx)} ${n1(y)}A${rx} ${rx} 0 0 0 ${n1(x)} ${n1(y + rx)}V${n1(y1 - rx)}A${rx} ${rx} 0 0 0 ${n1(x + rx)} ${n1(y1)}H${n1(x1 - rx)}A${rx} ${rx} 0 0 0 ${n1(x1)} ${n1(y1 - rx)}V${n1(y + rx)}A${rx} ${rx} 0 0 0 ${n1(x1 - rx)} ${n1(y)}Z`;
};

/** Three pencils for one colour: the shadow under it, the colour itself, and the pale one over it. */
export type Tones = { readonly deep: string; readonly mid: string; readonly pale: string };

/** Gold is ochre, then yellow, then a white-gold burnish: never a metallic gradient. */
export const goldTones = (gold: string, deep: string, pale: string): Tones => ({
  deep: mix(deep, gold, 0.42),
  mid: gold,
  pale,
});

export const tintTones = (color: string, shadow: string, pale: string): Tones => ({
  deep: mix(color, shadow, 0.5),
  mid: color,
  pale: mix(color, pale, 0.62),
});

/**
 * A frame line drawn in three layers: a soft wide pass in the deep tone, the line itself, and a
 * broken pale pass over it where the pencil pressed. `plain` keeps the line itself only (tiny).
 */
export const drawnLine = (
  d: string,
  tones: Tones,
  width: number,
  rnd: Rng,
  o: { readonly amp?: number; readonly plain?: boolean } = {},
) => {
  const { amp = 0.4, plain = false } = o;
  if (plain) return `<path d="${d}" fill="none" stroke="${tones.mid}" stroke-width="${width}"/>`;
  const a = wobble(d, amp, rnd);
  const b = wobble(d, amp * 1.6, rnd);
  // Dash lengths that never line up twice, so the pale pass reads as pressure, not a pattern.
  const dash = [7, 3, 15, 5, 4, 9, 22, 6].map((v) => n1(v * (0.7 + rnd() * 0.6))).join(" ");
  return (
    `<g fill="none" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="${b}" stroke="${tones.deep}" stroke-width="${n2(width * 1.25)}" opacity="0.8"/>` +
    `<path d="${a}" stroke="${tones.mid}" stroke-width="${n2(width * 0.82)}"/>` +
    `<path d="${b}" stroke="${tones.pale}" stroke-width="${n2(Math.max(0.35, width * 0.3))}" stroke-dasharray="${dash}" opacity="0.85"/>` +
    `</g>`
  );
};

/** Strokes inside a closed shape, as one stroked path. For frame areas hatched stroke by stroke. */
export const hatched = (
  d: string,
  color: string,
  rnd: Rng,
  o: {
    readonly angle: number;
    readonly gap: number;
    readonly cover?: number;
    readonly opacity?: number;
    readonly edge?: number;
    readonly density?: (x: number, y: number) => number;
    readonly maxLen?: number;
    readonly piece?: number;
    readonly digits?: 0 | 1;
  },
) => {
  const { cover = 0.8, opacity = 1 } = o;
  const marks = hatch(flatten(d), rnd, {
    angle: o.angle,
    gap: o.gap,
    edge: o.edge ?? 0.6,
    ...(o.density ? { density: o.density } : {}),
    ...(o.maxLen !== undefined ? { maxLen: o.maxLen } : {}),
    ...(o.piece !== undefined ? { piece: o.piece } : {}),
    cap: o.gap * cover * 0.4,
    digits: o.digits ?? 1,
  });
  return marks === ""
    ? ""
    : `<path stroke="${color}" stroke-width="${n2(o.gap * cover)}" stroke-linecap="round" fill="none"${opacity < 1 ? ` stroke-opacity="${n2(opacity)}"` : ""} d="${marks}"/>`;
};
