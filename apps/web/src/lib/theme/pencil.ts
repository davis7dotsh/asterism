/**
 * The coloured-pencil kit: everything the UI needs to look drawn on dark toned paper, as plain
 * strings. Strokes are geometry from a seeded RNG and the paper's tooth is one tiny grain image,
 * so the same call always returns the same picture and nothing here needs a live SVG filter: the
 * browser rasterises each image once and reuses it.
 *
 *   hatch(colour, opts)      seamless tile of hatching: rows of parallel strokes (fills, hover, cloth)
 *   shading(layers, opts)    the same with several colours layered, for burnished areas
 *   field(layers, opts)      a big area shaded in patches, the hand turning between them, with
 *                            pressure that varies across it (a backdrop, a panel);
 *                            around(cx, cy, rx, ry) is a weight that is firm at one point
 *   strip(colour, opts)      shading that is firmest along one side of a box and gives out a few
 *                            px in: the light on a button's top, the shadow at its foot
 *   edge(colour, opts)       a hand-drawn box as a full `border-image` value
 *   rule / ruleEdge / ruleV  a hand-drawn rule (background, `border-image`, vertical);
 *   ruleDrawn, tick          one whole rule with drawn ends, stretched to its box; a short
 *                            upright stroke between two cells
 *   underline, loop          scribbled underline and a hand-drawn ring, for selection marks
 *   halo(colour, opts)       pencil glow round a point: strokes radiating from and circling it
 *   star(colour, opts)       one hand-drawn star;  chevron(colour)  a drawn select arrow
 *   dot(colour, opts)        a small disc scribbled in, for status lights
 *   disc(colour, opts)       a bigger scribbled disc: bullets, step numbers, badges, masks
 *   ring(colour, opts)       a hand-drawn circle, for round buttons
 *   box(colour, opts)        a hand-drawn outline that stretches to its element; dashed for an empty place
 *   fringe(colour, opts)     glow round a card: its edge followed round in light strokes
 *   shadow(seed)             a card's cast shadow, hatched in dark pencil
 *   meter(layers)            a bar filled with hatching
 *   gilt()                   layered gold for `background-clip: text`
 *   toothTile()              paper grain to lay over a painted surface
 *   tooth(r, id, w, h, bite) the same grain as an SVG mask, for your own drawings
 *   at(key), seedOf(key)     a background offset, so neighbouring fills differ; a seed from a string
 *   stroke(r, …), starPath   one hand-drawn line / star as path data (the primitives)
 *   drawn, arrowHead         a restated line and a drawn arrowhead as path data, for inline SVG
 *   rounded, outline, circle, contour, shadowBand
 *                            a rounded box to walk round, lengths of its outline as wandering
 *                            lines, a wobbling circle: what the shapes above are built from
 *   mix(a, b, t), tones(c)   colour between two pencils; the three pencils one line is drawn in
 *   coarse(d)                path data in whole numbers, for a haze of soft strokes only
 *
 * Every line is three passes, the way the cards' frames are drawn: a soft wide one in a deeper
 * pencil, the line itself, then a pale one pressed on in places.
 *
 * Images reach the page as `--px-*` custom properties, in two ways (the list is at the top of
 * `routes/layout.css`):
 *   `PENCIL_KIT` / `PENCIL_VARS`  the site-wide set, built once when this module loads; the root
 *                                 layout puts it in the document head.
 *   `need("rows", "shade")`       the sets only some pages show. A component asks in its script
 *                                 for the ones it uses and they are drawn and put on :root then,
 *                                 once (`need.within(selector, …)` for one wanted after the page
 *                                 is up). `onDemand` makes such a set of sets for a page's own images.
 *
 * Bytes: all of this is text in every page that asks for it, so the drawings are written
 * tightly (whole-number strokes started from where the last one stopped, a path used twice
 * through `<use>`, the smallest grain tile whose repeat cannot be seen). Keep new ones the same.
 */

export type Rand = () => number;

/** Deterministic pseudo-random numbers in [0, 1). */
export const rng = (seed: number): Rand => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const n = (v: number) => String(Math.round(v * 10) / 10);
const n0 = (v: number) => String(Math.round(v));
/** One decimal place with no leading zero, for attributes. */
const nz = (v: number) => n(v).replace(/^(-?)0\./, "$1.");
/** An opacity attribute to two places, in as few characters as say it; none at all for full strength. */
const opac = (v: number) => {
  const s = v
    .toFixed(2)
    .replace(/\.?0+$/, "")
    .replace(/^0\./, ".");
  return s === "1" ? "" : ` opacity='${s}'`;
};
/** Path data with the spare characters squeezed out. */
const pack = (d: string) => d.replace(/ -/g, "-").replace(/(^|[^\d.])0\./g, "$1.");
/**
 * Path data rounded to whole numbers: a third shorter. Only for short soft strokes laid in by
 * the hundred (a tone, a haze), where half a pixel either way cannot be seen; never for a line,
 * nor for a stroke of several curves (each is written from the end of the last, so rounding adds up).
 */
export const coarse = (d: string) =>
  pack(
    d.replace(/-?\d*\.?\d+/g, (v) => {
      const whole = n0(Number(v));
      // A minus sign may have been all that parted this number from the one before.
      return v.startsWith("-") && !whole.startsWith("-") ? ` ${whole}` : whole;
    }),
  );
/** Only what would end or break a URL inside a quoted CSS `url()` is escaped; markup stays as it is. */
const enc = (s: string) => s.replace(/[#%]/g, (c) => (c === "#" ? "%23" : "%25"));
const rad = (deg: number) => (deg * Math.PI) / 180;

const rgb = (c: string) => {
  const h = c.length < 7 ? Array.from(c.slice(1, 4), (x) => x + x).join("") : c.slice(1, 7);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};
/** The colour `t` of the way from `a` to `b` (both `#rgb` or `#rrggbb`). */
export const mix = (a: string, b: string, t: number) => {
  const to = rgb(b);
  return `#${rgb(a)
    .map((v, i) =>
      Math.round(v + ((to[i] ?? v) - v) * t)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
};

/** Three pencils for one line: the deeper one under it, the colour itself, the pale one over it. */
export type Tones = { readonly deep: string; readonly mid: string; readonly pale: string };
/** Gold is ochre, then yellow, then a white-gold burnish; any other colour gets its own shadow and tint. */
export const tones = (color: string): Tones =>
  /^#(d8b66a|f3dfa6|dcb968|e6cb84)$/i.test(color)
    ? { deep: "#96702c", mid: color, pale: "#fff6d8" }
    : { deep: mix(color, "#0a0612", 0.5), mid: color, pale: mix(color, "#ffffff", 0.55) };

/** SVG markup as a CSS `url()` image. `stretch` lets it scale unevenly to fill its box. */
export const svgUrl = (w: number, h: number, body: string, stretch = false) =>
  `url("data:image/svg+xml,${enc(
    `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'${stretch ? " preserveAspectRatio='none'" : ""}>${body}</svg>`,
  )}")`;

/**
 * One hand-drawn line as path data: a smooth curve through points nudged off the straight
 * path by up to `wobble` px. `step` is the distance between nudges; `pin` keeps both ends
 * exact (for lines that must meet across a tile seam).
 */
export const stroke = (
  r: Rand,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  wobble = 0.7,
  step = 40,
  pin = false,
) => {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const k = Math.max(1, Math.round(len / step));
  const nx = ((y1 - y2) / len) * wobble * 2;
  const ny = ((x2 - x1) / len) * wobble * 2;
  const at = (t: number, o: number) =>
    [x1 + (x2 - x1) * t + nx * o, y1 + (y2 - y1) * t + ny * o] as const;
  if (k === 1) {
    const c = at(0.35 + r() * 0.3, r() - 0.5);
    return pack(`M${n(x1)} ${n(y1)}q${n(c[0] - x1)} ${n(c[1] - y1)} ${n(x2 - x1)} ${n(y2 - y1)}`);
  }
  // Points are kept in tenths of a px, so a curve can be written from where the last one ended
  // (fewer characters) and still land on exactly the same points.
  const tenths = (q: readonly [number, number]) =>
    [Math.round(q[0] * 10), Math.round(q[1] * 10)] as const;
  let from = tenths(at(0, pin ? 0 : r() - 0.5));
  let d = `M${from[0] / 10} ${from[1] / 10}q`;
  let cur = at(1 / k, r() - 0.5);
  for (let i = 2; i <= k; i++) {
    const next = at(i / k, pin && i === k ? 0 : r() - 0.5);
    const [c, e] = [
      tenths(cur),
      tenths(i === k ? next : [(cur[0] + next[0]) / 2, (cur[1] + next[1]) / 2]),
    ];
    d += `${i > 2 ? " " : ""}${(c[0] - from[0]) / 10} ${(c[1] - from[1]) / 10} ${(e[0] - from[0]) / 10} ${(e[1] - from[1]) / 10}`;
    from = e;
    cur = next;
  }
  return pack(d);
};

const CRC = Array.from({ length: 256 }, (_, k) => {
  let c = k;
  for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const u32 = (v: number) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
const chunk = (type: string, data: ReadonlyArray<number>) => {
  const body = Array.from(type, (ch) => ch.charCodeAt(0)).concat(data);
  const crc = body.reduce((c, b) => (CRC[(c ^ b) & 255] ?? 0) ^ (c >>> 8), 0xffffffff) ^ 0xffffffff;
  return [...u32(data.length), ...body, ...u32(crc >>> 0)];
};

const grains = new Map<number, string>();
/**
 * The paper's grain: a tileable N×N greyscale image (a 2-bit PNG, under 1 KB at 48px) as a data
 * URI. White is where pigment catches on the peaks of the paper, dark the valleys the pencil
 * skips, gathered in small clumps. Real specks a pixel across: this is what breaks a stroke up.
 */
const grain = (N: number) => {
  const hit = grains.get(N);
  if (hit) return hit;
  const r = rng(0x7007 + N);
  const white = Array.from({ length: N * N }, r);
  const px = (x: number, y: number) => white[((y + N) % N) * N + ((x + N) % N)] ?? 0;
  const rows: number[] = [];
  for (let y = 0; y < N; y++) {
    rows.push(0);
    for (let x = 0; x < N; x += 4) {
      let byte = 0;
      for (let k = x; k < x + 4; k++) {
        // White noise pulled toward its neighbours, so the specks gather.
        const near =
          (px(k - 1, y) + px(k + 1, y) + px(k, y - 1) + px(k, y + 1) + px(k + 1, y + 1)) / 5;
        const v = px(k, y) * 0.74 + near * 0.26;
        byte = (byte << 2) | (v < 0.2 ? 0 : v < 0.3 ? 1 : v < 0.43 ? 2 : 3);
      }
      rows.push(byte);
    }
  }
  // zlib with one stored (uncompressed) block.
  const [a, b] = rows.reduce(
    ([a, b], v) => [(a + v) % 65521, (b + ((a + v) % 65521)) % 65521],
    [1, 0],
  );
  const len = rows.length;
  const png = [
    137,
    80,
    78,
    71,
    13,
    10,
    26,
    10,
    ...chunk("IHDR", [...u32(N), ...u32(N), 2, 0, 0, 0, 0]),
    ...chunk("IDAT", [
      0x78,
      0x01,
      1,
      len & 255,
      len >>> 8,
      ~len & 255,
      (~len >>> 8) & 255,
      ...rows,
      ...u32(((b << 16) | a) >>> 0),
    ]),
    ...chunk("IEND", []),
  ];
  const uri = `data:image/png;base64,${btoa(String.fromCharCode(...png))}`;
  grains.set(N, uri);
  return uri;
};

/**
 * Paper tooth as SVG mask markup: the grain, turned off the axes so its repeat never shows. Put
 * it in `<defs>` and draw under `mask='url(#id)'`. `bite` 0..1 is how much paper shows (light
 * pressure shows a lot, burnished almost none). `size` is the grain tile: 48 for controls, 96
 * for anything large (24 only for a line or a strip a few px deep).
 */
export const tooth = (
  r: Rand,
  id: string,
  w: number,
  h: number,
  bite: number,
  size = 48,
  whole = false,
) => {
  const rect = `<rect width='${w}' height='${h}' fill=`;
  // `whole`: the mask is for the whole image, untransformed, so its box need not be spelt out (the default is the image and a margin).
  return (
    `<pattern id='${id}p' width='${size}' height='${size}' patternUnits='userSpaceOnUse' patternTransform='rotate(${Math.round(9 + r() * 60)})'>` +
    `<image width='${size}' height='${size}' href='${grain(size)}'/></pattern>` +
    `<mask id='${id}' maskUnits='userSpaceOnUse'${whole ? "" : ` x='0' y='0' width='${w}' height='${h}'`}>${rect}'#fff'/>${rect}'url(#${id}p)'${opac(Math.min(1, bite))}/></mask>`
  );
};

export type Layer = {
  color: string;
  /** Stroke direction in degrees; 0 is horizontal, negative leans up to the right. */
  angle?: number;
  /** 0 (a whisper, lots of paper) to 1 (burnished, nearly solid). */
  pressure?: number;
  /** Typical stroke length in px. */
  length?: number;
  /** Stroke width multiplier: above 1 for the side of the pencil on a big area. */
  broad?: number;
  /** Strength of the few firmer strokes that show the direction; 0 leaves only soft tone. */
  firm?: number;
  /** In a `field`, lay this pencil only where the weight is above this (0..1): a highlight kept to the heart of a patch. */
  core?: number;
};

/** Directions (run, rise) whose rows of strokes close up on themselves across a square tile. */
const CLOSING = [
  [1, 0],
  [4, 1],
  [3, 1],
  [2, 1],
  [3, 2],
  [1, 1],
  [2, 3],
  [1, 2],
  [1, 3],
  [1, 4],
  [0, 1],
] as const;
const closing = (angle: number) => {
  const a = ((((angle + 90) % 180) + 180) % 180) - 90;
  const off = (d: readonly [number, number]) => Math.abs(Math.atan2(d[1], d[0]) - rad(Math.abs(a)));
  const best = CLOSING.reduce<readonly [number, number]>(
    (b, d) => (off(d) < off(b) ? d : b),
    CLOSING[0],
  );
  return [best[0], a < 0 ? -best[1] : best[1]] as const;
};

/** One short stroke: where it starts and how far it goes (whole px), and the bend it takes on the way. */
type Dash = readonly [x: number, y: number, bend: string, dx: number, dy: number];

/** One short stroke from (x, y), `l` long in direction (ux, uy), bowed a little the way a wrist turns. */
const dash = (
  r: Rand,
  x: number,
  y: number,
  ux: number,
  uy: number,
  l: number,
  bow = 1.2,
): Dash => {
  const b = (r() - 0.5) * bow;
  return [
    Math.round(x),
    Math.round(y),
    `${n0((ux * l) / 2 - uy * b)} ${n0((uy * l) / 2 + ux * b)}`,
    Math.round(ux * l),
    Math.round(uy * l),
  ];
};

const digits = (x: number, y: number) => String(x).length + String(y).length - (y < 0 ? 1 : 0);
/**
 * Short strokes gathered into one path. Each starts from where the last one stopped when that
 * takes fewer characters to say; starts and lengths are whole numbers, so it is the same line.
 */
const strokes = () => {
  let d = "";
  let [px, py] = [0, 0];
  return {
    add: ([x, y, bend, dx, dy]: Dash) => {
      const [rx, ry] = [x - px, y - py];
      d += `${d && digits(rx, ry) < digits(x, y) ? `m${rx} ${ry}` : `M${x} ${y}`}q${bend} ${dx} ${dy}`;
      [px, py] = [x + dx, y + dy];
    },
    path: () => pack(d),
  };
};
/**
 * The same drawing 3 by 3 times over, which is what makes it meet itself across a tile's edges:
 * one column of three, drawn in place, and that column again to its left and right.
 */
const tiled = (id: string, w: number, h: number) =>
  `<use href='#${id}c' x='${-w}'/><g id='${id}c'>${[-h, 0, h].map((y) => `<use href='#${id}'${y ? ` y='${y}'` : ""}/>`).join("")}</g><use href='#${id}c' x='${w}'/>`;

/**
 * One layer of hatching for a seamless tile: rows of strokes side by side, each row laid in
 * several strokes with the pencil lifted between them. Pressure changes from stroke to stroke,
 * and a few are gone over again firmly with the point.
 */
const hatchLayer = (
  r: Rand,
  s: number,
  { color, angle = -38, pressure = 0.5, length, broad = 1, firm = 1 }: Layer,
) => {
  const [q, p] = closing(angle);
  const norm = Math.hypot(q, p);
  const rows = Math.max(1, Math.round(s / ((5 - 2.4 * pressure) * broad * norm)));
  /** Distance between rows, and how far one row runs before it meets itself. */
  const gap = s / (rows * norm);
  const run = s * norm;
  const [ux, uy] = [q / norm, p / norm];
  const len = length ?? Math.min(s * 0.45, 46);
  const wrap = (v: number) => ((v % s) + s) % s;
  const bucket = [strokes(), strokes(), strokes(), strokes()];
  for (let i = 0; i < rows; i++) {
    const across = (i + (r() - 0.5) * 0.5) * gap;
    let t = r() * len;
    const end = t + run;
    while (t < end) {
      const l = len * (0.55 + r() * 0.9);
      const j = across + (r() - 0.5) * gap * 1.1;
      // Each stroke is its own flick: it leans a few degrees off the row and overlaps the one before.
      const lean = (r() - 0.5) * 0.16;
      const d = dash(
        r,
        wrap(-uy * j + ux * t),
        wrap(ux * j + uy * t),
        ux - uy * lean,
        uy + ux * lean,
        l,
      );
      bucket[Math.floor(r() * 3)]?.add(d);
      if (r() < 0.12) bucket[3]?.add(d);
      t += l * (0.7 + r() * 0.55);
    }
  }
  const w = gap * (0.52 + 0.42 * pressure);
  const op = 0.16 + 0.7 * pressure;
  const pass = [
    [w * 1.2, op * 0.5],
    [w, op * 0.78],
    [w * 0.8, op],
    [Math.max(0.7, w * 0.32), Math.min(1, op * 1.5) * Math.min(1, firm)],
  ] as const;
  return (
    `<g stroke='${color}'>` +
    pass
      .map(([sw, o], i) =>
        o < 0.01 ? "" : `<path d='${bucket[i]?.path() ?? ""}' stroke-width='${nz(sw)}'${opac(o)}/>`,
      )
      .join("") +
    `</g>`
  );
};

export type TileOptions = {
  /** Tile edge in px. Bigger repeats less visibly; 96 suits controls, 160+ suits large areas. */
  size?: number;
  seed?: number;
  /** How much paper shows through, 0..1. Defaults from the heaviest layer's pressure. */
  tooth?: number;
  /** A solid colour worked in under the strokes, for burnished areas with no bare paper. */
  ground?: string;
};

/**
 * A seamless tile of pencil shading: one or more layers of hatching, each its own colour,
 * angle and pressure, with paper tooth showing through. Later layers sit on top. (Angles snap
 * to the nearest direction that lets the rows meet across the tile's edge.)
 */
export const shading = (layers: ReadonlyArray<Layer>, o: TileOptions = {}) => {
  const s = o.size ?? 96;
  const r = rng(o.seed ?? 1);
  const bite = o.tooth ?? 0.95 - 0.7 * Math.max(...layers.map((l) => l.pressure ?? 0.5));
  const drawn = layers.map((l) => hatchLayer(r, s, l)).join("");
  return svgUrl(
    s,
    s,
    `<defs>${tooth(r, "t", s, s, bite, 48, true)}<g id='h' fill='none' stroke-linecap='round'>${drawn}</g></defs>` +
      (o.ground ? `<rect width='${s}' height='${s}' fill='${o.ground}'/>` : "") +
      `<g mask='url(#t)'>${tiled("h", s, s)}</g>`,
  );
};

/** Pencil hatching in one colour. `cross` adds a lighter second layer that many degrees off. */
export const hatch = (
  color: string,
  o: Omit<Layer, "color"> & TileOptions & { cross?: number } = {},
) =>
  shading(
    [
      { ...o, color },
      ...(o.cross === undefined
        ? []
        : [
            {
              color,
              angle: (o.angle ?? -38) + o.cross,
              pressure: (o.pressure ?? 0.5) * 0.6,
              length: o.length,
              broad: o.broad,
              firm: 0,
            },
          ]),
    ],
    o,
  );

export type FieldOptions = {
  width: number;
  height: number;
  seed?: number;
  /** How much paper shows through, 0..1. */
  tooth?: number;
  /** Pressure wanted at a point, 0..1: strokes thin out, shorten and stop as it falls to 0. Default 1 everywhere. */
  weight?: (x: number, y: number) => number;
  /** Repeat seamlessly as a tile. */
  wrap?: boolean;
  /** How far across its strokes one patch runs before the hand moves on, px. */
  patch?: number;
  /** How far the stroke direction swings from one patch to the next, degrees. */
  swing?: number;
  /** Size of the paper grain's tile, px: 96 for a sheet, 48 for a drawing too small for the repeat to show. */
  grain?: number;
};

/** A `weight` for `field`: full pressure at (cx, cy), gone `rx` across and `ry` up or down from it. */
export const around = (cx: number, cy: number, rx: number, ry: number) => (x: number, y: number) =>
  Math.max(0, 1 - Math.hypot((x - cx) / rx, (y - cy) / ry)) ** 0.85;

/**
 * A large area shaded the way a hand covers one: in patches of side-by-side strokes, the wrist
 * turning a little between patches and pressing harder in some than others, so the direction
 * visibly changes across the sheet and patches overlap in darker seams. `weight` makes it a
 * shape: colour that is firm in one corner and gives out in ragged stroke ends, with no
 * gradient anywhere. Each layer is a pencil; later layers sit on top.
 */
export const field = (layers: ReadonlyArray<Layer>, o: FieldOptions) => {
  const { width: W, height: H, seed = 1, wrap = false, patch = 90, swing = 26 } = o;
  const r = rng(seed * 101 + 7);
  const weight = o.weight ?? (() => 1);
  const drawn = layers
    .map(({ color, angle = -30, pressure = 0.4, length = 120, broad = 1, firm = 1, core = 0 }) => {
      const gap = (5.2 - 2.4 * pressure) * broad;
      const cols = Math.max(1, Math.round(W / (length * 0.72)));
      const rows = Math.max(1, Math.round(H / (patch * 0.78)));
      const bucket = [strokes(), strokes(), strokes(), strokes()];
      for (let gy = 0; gy < rows; gy++)
        for (let gx = 0; gx < cols; gx++) {
          const cx = ((gx + r()) * W) / cols;
          const cy = ((gy + r()) * H) / rows;
          const a = rad(angle + (r() - 0.5) * swing);
          const [ux, uy] = [Math.cos(a), Math.sin(a)];
          const bow = (r() - 0.5) * 0.14;
          // This patch's pressure: the hand is never even.
          const wgt = ((weight(cx, cy) - core) / (1 - core)) * (0.6 + r() * 0.7);
          const k = Math.round((patch * (0.9 + r() * 0.5)) / gap);
          if (wgt <= 0.03) continue;
          for (let i = 0; i < k; i++) {
            const tone = r();
            if (r() > 0.18 + wgt * 1.1) continue;
            const across = (i - k / 2 + (r() - 0.5) * 0.6) * gap;
            const l = length * (0.55 + r() * 0.7) * (0.55 + 0.45 * Math.min(1, wgt));
            const along = (r() - 0.5) * length * 0.3 - l / 2;
            const d = [
              Math.round(cx - uy * across + ux * along),
              Math.round(cy + ux * across + uy * along),
              `${n0((ux * l) / 2 - uy * bow * l)} ${n0((uy * l) / 2 + ux * bow * l)}`,
              Math.round(ux * l),
              Math.round(uy * l),
            ] as const;
            bucket[Math.min(2, Math.floor(Math.min(1, wgt) * (0.8 + tone * 1.7)))]?.add(d);
            if (tone < 0.09 * firm) bucket[3]?.add(d);
          }
        }
      const w = gap * (0.55 + 0.4 * pressure);
      const op = 0.14 + 0.7 * pressure;
      const pass = [
        [w, op * 0.45],
        [w, op * 0.72],
        [w * 0.92, op],
        [Math.max(0.8, w * 0.3), Math.min(1, op * 1.6)],
      ] as const;
      return (
        `<g stroke='${color}'>` +
        pass
          .map(([sw, a], i) => [bucket[i]?.path() ?? "", sw, a] as const)
          .map(([d, sw, a]) => (d ? `<path d='${d}' stroke-width='${nz(sw)}'${opac(a)}/>` : ""))
          .join("") +
        `</g>`
      );
    })
    .join("");
  return svgUrl(
    W,
    H,
    `<defs>${tooth(r, "t", W, H, o.tooth ?? 0.8, o.grain ?? 96, true)}<g id='h' fill='none' stroke-linecap='round'>${drawn}</g></defs>` +
      `<g mask='url(#t)'>${wrap ? tiled("h", W, H) : `<use href='#h'/>`}</g>`,
  );
};

export type StripOptions = {
  /** The side of the box the shading is pressed against. */
  side?: "top" | "bottom" | "left" | "right";
  /** How far in from that side it reaches, px: the image is this deep. */
  depth?: number;
  /** Length in px before it repeats along the side. */
  span?: number;
  pressure?: number;
  angle?: number;
  seed?: number;
  /** Typical stroke length in px. */
  length?: number;
  /** How hard the strokes crowd against the side: 1 thins out evenly across the depth, 2 (default) packs them against it. */
  crowd?: number;
  /** 0..1: how unevenly it is laid along the side. At 1 whole stretches are left bare, so two boxes showing different parts of it catch the light in different places. */
  broken?: number;
  /** Size of the paper grain's tile, px: 48, or 24 for a strip only a few px deep. */
  grain?: number;
};

/**
 * Shading pressed along one side of a box: short strokes crowded against that side, thinning
 * out to nothing `depth` px in. It repeats along the side. Lay a pale one along the top of a
 * fill and a dark one along its foot and the fill has form, with no gradient:
 *
 *   background: <strip top> 0 0 / auto 10px repeat-x, <strip bottom> 0 100% / auto 12px repeat-x, <fill>;
 *
 * (`left` and `right` strips are `auto` tall and repeat-y: `0 0 / 10px auto repeat-y`.)
 */
export const strip = (color: string, o: StripOptions = {}) => {
  const {
    side = "top",
    depth = 12,
    span = 150,
    pressure = 0.5,
    angle = -32,
    seed = 1,
    length = 9,
    crowd = 2,
    broken = 0,
  } = o;
  const r = rng(seed * 71 + 29);
  const bucket = [strokes(), strokes(), strokes()];
  // Three slow waves that close up over the span: where they dip, the pencil was lifted.
  const waves = [1, 2, 3].map((k) => [k, r() * 6.283, 0.5 + r() * 0.5] as const);
  const laid = (x: number) =>
    0.5 +
    waves.reduce((v, [k, ph, amp]) => v + Math.sin((x / span) * 6.283 * k + ph) * amp, 0) * 0.42;
  for (let i = Math.round((span * depth) / (26 - 12 * pressure)); i > 0; i--) {
    const x = r() * span;
    const y = depth * r() ** crowd;
    if (r() * broken > laid(x)) {
      r();
      continue;
    }
    const l = length * (0.6 + r() * 0.8) * (1 - (0.6 * y) / depth);
    const a = rad(angle + (r() - 0.5) * 18);
    const [ux, uy] = [Math.cos(a), Math.sin(a)];
    const g = y / depth + (r() - 0.5) * 0.3;
    bucket[g < 0.22 ? 2 : g < 0.55 ? 1 : 0]?.add(
      dash(r, x - (ux * l) / 2, y - (uy * l) / 2, ux, uy, l, 0.8),
    );
  }
  const w = 2.2 + 1.6 * pressure;
  const op = 0.2 + 0.75 * pressure;
  const drawn = bucket
    .map(
      (b, i) =>
        `<path d='${b.path()}' stroke-width='${nz(w * (0.8 + i * 0.1))}'${opac(op * [0.4, 0.7, 1][i]!)}/>`,
    )
    .join("");
  const flat = side === "top" || side === "bottom";
  const turn = {
    top: "",
    bottom: `matrix(1 0 0 -1 0 ${depth})`,
    left: "matrix(0 1 1 0 0 0)",
    right: `matrix(0 1 -1 0 ${depth} 0)`,
  }[side];
  return svgUrl(
    flat ? span : depth,
    flat ? depth : span,
    `<defs>${tooth(r, "t", span, depth, 0.75 - 0.4 * pressure, o.grain)}<g id='s' fill='none' stroke='${color}' stroke-linecap='round'>${drawn}</g></defs>` +
      `<g mask='url(#t)'${turn ? ` transform='${turn}'` : ""}>${[-1, 0, 1].map((x) => `<use href='#s' x='${x * span}'/>`).join("")}</g>`,
  );
};

/** Paper grain on its own: dark valleys and a few pale fibres, to lay over a painted surface. */
export const toothTile = (seed = 5, size = 96) => {
  const r = rng(seed);
  let pale = "";
  for (let i = Math.round(size * size * 0.006); i > 0; i--)
    pale += `M${n(r() * size)} ${n(r() * size)}l${n((r() - 0.5) * 5)} ${n((r() - 0.5) * 3)}`;
  // The valleys are the grain itself, dark where it is pale: a dark sheet seen through its negative.
  return svgUrl(
    size,
    size,
    `<defs>${tooth(r, "t", size, size, 1, 96)}<mask id='v'><rect width='${size}' height='${size}' fill='#fff'/><rect width='${size}' height='${size}' fill='#000' mask='url(#t)'/></mask></defs>` +
      `<rect width='${size}' height='${size}' fill='#04030a' opacity='.5' mask='url(#v)'/>` +
      `<path d='${pack(pale)}' fill='none' stroke='#efe6d2' stroke-width='.8' stroke-linecap='round' opacity='.08'/>`,
  );
};

export type EdgeOptions = {
  /** 0 (faint guide line) to 1 (firm). */
  pressure?: number;
  seed?: number;
  /** Length in px of the repeating part of the top and bottom. ~180 for controls, ~300 for panels. */
  span?: number;
  /** The same for the left and right sides: 40 for controls, 200 or so for a tall panel, so its sides are one long line and not a short one repeated. */
  rise?: number;
  /** A second, lighter line just inside the first. */
  double?: boolean;
  /** A second firm line drawn clear of the box on the outside, in this colour: a keyboard focus ring. */
  ring?: string;
  /** Colour of a fringe of short light strokes radiating from the box: glow. */
  halo?: string;
  /** Line weight multiplier. */
  weight?: number;
  /** Which corner the pencil lifted at (0 top left, clockwise). Defaults from the seed. */
  lift?: number;
};

/** Wraps drawn lines so the paper's grain breaks them up, the way it breaks up every stroke. One per image. */
const grained = (r: Rand, w: number, h: number, body: string, bite = 0.55) =>
  `<defs>${tooth(r, "gr", w, h, bite, 24, true)}</defs><g mask='url(#gr)'>${body}</g>`;

/** Dash lengths that never line up twice, so a pale pass over a line reads as pressure, not a pattern. */
const pressed = (r: Rand) =>
  [9, 4, 17, 6, 5, 11, 24, 7].map((v) => n(v * (0.7 + r() * 0.6))).join(" ");

/**
 * A hand-drawn box as a complete `border-image` value, in three passes: a soft wide one in the
 * deeper pencil all the way round, the line itself, and a pale one pressed over it in places.
 * The pencil goes round most corners without lifting, in a small tight turn; at one corner (two
 * on a firm box) it lifted, and the lines cross there with one running past. Sides wander a
 * little and are gone over again for part of their length. They repeat at their drawn scale
 * instead of stretching, so a wide box keeps the same line as a small one. Use it on an element
 * that keeps a (transparent) border of any width, so it never changes layout:
 *
 *   border: 1px solid transparent; border-image: var(--px-edge-gold);
 *
 * The drawing sits on the element's border line and spills a few px outside it. Pair it with
 * `border-radius: var(--radius)` so a fill stays inside the turned corners.
 */
export const edge = (color: string, o: EdgeOptions = {}) => {
  const {
    pressure = 0.5,
    seed = 1,
    span = 180,
    rise = 40,
    double = false,
    ring,
    halo,
    weight = 1,
  } = o;
  const r = rng(seed * 7919 + 13);
  const t = tones(color);
  const out = halo ? 12 : ring ? 9 : 4;
  const c = out + 11;
  const w = c * 2 + span;
  const h = c * 2 + rise;
  const a = out + 0.5;
  /** From a corner of the box to where the repeating part of a side begins. */
  const k = c - a;
  const corners = [
    [a, a],
    [w - a, a],
    [w - a, h - a],
    [a, h - a],
  ] as const;
  const lifted = [o.lift ?? Math.floor(r() * 4), pressure > 0.6 ? Math.floor(r() * 4) : -1];
  const past = corners.map(() => r() < 0.5);
  let main = "";
  let under = "";
  let again = "";
  let inner = "";
  let outer = "";
  let outerFar = "";
  let outerAgain = "";
  const fringe = ["", ""];
  corners.forEach(([x1, y1], i) => {
    const next = (i + 1) % 4;
    const [x2, y2] = corners[next] ?? corners[0];
    const len = Math.hypot(x2 - x1, y2 - y1);
    const mid = len - k * 2;
    const ux = (x2 - x1) / len;
    const uy = (y2 - y1) / len;
    // Outward normal for a clockwise box.
    const ox = uy;
    const oy = -ux;
    const along = (t: number, off: number) =>
      [x1 + ux * t + ox * off, y1 + uy * t + oy * off] as const;
    const seg = (t0: number, t1: number, off: number, wob: number, step: number) => {
      const p = along(t0, off);
      const q = along(t1, off);
      return stroke(r, p[0], p[1], q[0], q[1], wob, step, true);
    };
    /**
     * One side of a box set `off` px out from the border line, in three strokes that meet
     * exactly where the side starts and stops repeating, so it tiles. `turn` is the radius
     * of its corners. At a lifted corner the lines cross, one running past the other; `gap`
     * leaves that corner open instead, `closed` turns every corner and "crossed" lifts at every one.
     */
    const line = (
      off: number,
      turn: number,
      wob: number,
      gap = 0,
      closed: boolean | "crossed" = false,
    ) => {
      const open = (corner: number) => closed === "crossed" || (!closed && lifted.includes(corner));
      const end = (corner: number, incoming: boolean) =>
        open(corner)
          ? gap
            ? -gap
            : past[corner] === incoming
              ? 1 + r() * 1.6
              : -0.2 + r() * 0.4
          : -turn;
      const t0 = -off - end(i, false);
      const t1 = len + off + end(next, true);
      let d =
        seg(t0, k, off, wob * 0.4, 6) +
        seg(k, len - k, off, wob, 26) +
        seg(len - k, t1, off, wob * 0.4, 6);
      if (!open(i)) {
        // Round the corner this side starts from, carrying on from the side before.
        const p = along(-off, off - turn);
        const q = along(-off + (r() - 0.5) * 0.5, off + (r() - 0.5) * 0.5);
        const e = along(-off + turn, off);
        d += `M${n(p[0])} ${n(p[1])}Q${n(q[0])} ${n(q[1])} ${n(e[0])} ${n(e[1])}`;
      }
      return d;
    };
    main += line(0, 2.6 + r(), 0.95);
    under += line(0.3, 3 + r(), 1.2, 0, true);
    // Pressure comes and goes along the line.
    const from = k + mid * (0.1 + r() * 0.5);
    again += seg(from, from + mid * (0.18 + r() * 0.16), 0.3, 0.4, 22);
    if (lifted[0] === i) again += seg(-0.6, k - 2, -0.9, 0.3, 6);
    if (double) inner += line(-3.2, 1.4, 0.7, 1 + r() * 1.5);
    if (ring) {
      // Each side of the ring is its own stroke, crossing the next at the corner; a lighter one is drawn round outside it.
      outer += line(4.4, 0, 1, 0, "crossed");
      outerFar += line(6.6, 0, 1.3, 1.5 + r() * 2, "crossed");
      // Gone over again along part of each side: the ring thickens and thins.
      const at = k + mid * r() * 0.35;
      outerAgain += seg(at, at + mid * (0.3 + r() * 0.3), 4.9, 0.5, 22);
    }
    if (halo) {
      // Short light strokes off the side, each leaning its own way, closest together by the line.
      for (let t = r() * 3; t < len; t += 2.2 + r() * 3.4) {
        const lean = 0.2 + r() * 1.2;
        const dx = ox * Math.cos(lean) + ux * Math.sin(lean);
        const dy = oy * Math.cos(lean) + uy * Math.sin(lean);
        const reach = r() ** 2;
        const l = 2.2 + reach * 5.5;
        const [px, py] = along(t, 1.8 + r() * 2.6);
        const d = stroke(r, px, py, px + dx * l, py + dy * l, 0.4, 9999);
        const g = reach > 0.4 ? 1 : 0;
        fringe[g] += d;
        // A stroke that leans across the end of the repeating part carries on in the next tile.
        if (t >= k && t < len - k && t + Math.sin(lean) * l > len - k)
          fringe[g] += stroke(
            r,
            px - ux * mid,
            py - uy * mid,
            px - ux * mid + dx * l,
            py - uy * mid + dy * l,
            0.4,
            9999,
          );
      }
      // And round the corner this side starts from.
      const a0 = Math.atan2(-uy, -ux);
      for (let j = 0; j < 5; j++) {
        const ang = a0 + ((j + r()) / 5) * (Math.PI / 2);
        const d0 = 2 + r() * 2;
        const l = 2.6 + r() ** 1.8 * 5.5;
        fringe[j % 2] += stroke(
          r,
          x1 + Math.cos(ang) * d0,
          y1 + Math.sin(ang) * d0,
          x1 + Math.cos(ang + 0.3) * (d0 + l),
          y1 + Math.sin(ang + 0.3) * (d0 + l),
          0.4,
          9999,
        );
      }
    }
  });
  const lw = (1.05 + 0.75 * pressure) * weight;
  const op = 0.45 + 0.55 * pressure;
  const body =
    `<g fill='none' stroke='${color}' stroke-linecap='round'>` +
    (halo
      ? `<g stroke='${halo}'><path d='${fringe[0]}' stroke-width='1.6' opacity='.3'/><path d='${fringe[1]}' stroke-width='1.2' opacity='.18'/></g>`
      : "") +
    (ring
      ? `<defs><path id='o' d='${outer}'/></defs><g stroke='${ring}'><use href='#o' stroke='${mix(ring, "#0a0612", 0.45)}' stroke-width='3.2' opacity='.5'/>` +
        `<path d='${outerFar}' stroke='${mix(ring, "#ffffff", 0.35)}' stroke-width='1' opacity='.55'/><use href='#o' stroke-width='1.6'/>` +
        `<path d='${outerAgain}' stroke-width='2' opacity='.9'/>` +
        `<use href='#o' stroke='${mix(ring, "#ffffff", 0.75)}' stroke-width='.8' stroke-dasharray='${pressed(r)}' opacity='.95'/></g>`
      : "") +
    `<defs><path id='m' d='${main}'/></defs>` +
    `<path d='${under}' stroke='${t.deep}' stroke-width='${nz(lw * 1.9)}'${opac(0.3 + 0.35 * pressure)}/>` +
    `<use href='#m' stroke-width='${nz(lw)}'${opac(op)}/>` +
    `<path d='${again}' stroke-width='${nz(lw * 0.8)}'${opac(op * 0.5)}/>` +
    `<use href='#m' stroke='${t.pale}' stroke-width='${nz(Math.max(0.6, lw * 0.42))}' stroke-dasharray='${pressed(r)}'${opac(0.3 + 0.55 * pressure)}/>` +
    (inner ? `<path d='${inner}' stroke-width='${nz(lw * 0.65)}'${opac(op * 0.6)}/>` : "") +
    `</g>`;
  return `${svgUrl(w, h, grained(r, w, h, body, ring ? 0.7 : 0.55))} ${c} / ${c}px / ${out}px round`;
};

/** A stable seed from any string or number, so a drawing belongs to the thing it is drawn for. */
export const seedOf = (key: string | number) =>
  Array.from(String(key)).reduce(
    (h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619),
    2166136261,
  ) >>> 0;

/** A background offset from any string or number, so neighbouring fills never show the same patch of a tile: `style:--px-at={at(id)}`. */
export const at = (key: string | number) => {
  const r = rng(seedOf(key));
  return `${Math.round(r() * 120)}px ${Math.round(r() * 120)}px`;
};

export type RuleOptions = { pressure?: number; seed?: number; span?: number };

/** A line in its three passes: `d` is the line, `soft` the same line drawn again a little off it. */
const passes = (
  r: Rand,
  d: string,
  soft: string,
  color: string,
  lw: number,
  op: number,
  extra = "",
) => {
  const t = tones(color);
  // An image may hold several lines; each needs its own id.
  const id = `l${Math.floor(r() * 1e6).toString(36)}`;
  return (
    `<g fill='none' stroke='${color}' stroke-linecap='round'><defs><path id='${id}' d='${d}'/></defs>` +
    `<path d='${soft}' stroke='${t.deep}' stroke-width='${nz(lw * 1.9)}'${opac(op * 0.55)}/>` +
    `<use href='#${id}' stroke-width='${nz(lw)}'${opac(op)}/>` +
    extra +
    `<use href='#${id}' stroke='${t.pale}' stroke-width='${nz(Math.max(0.6, lw * 0.42))}' stroke-dasharray='${pressed(r)}'${opac(op * 0.8)}/>` +
    `</g>`
  );
};

/** One length of a ruled line from x1 to x2 that joins itself when repeated, gone over again for part of it. */
const ruleLine = (
  r: Rand,
  x1: number,
  y: number,
  x2: number,
  pressure: number,
  color: string,
  step = 44,
) => {
  const len = x2 - x1;
  const s = x1 + (0.08 + r() * 0.25) * len;
  const e = x1 + (0.55 + r() * 0.35) * len;
  const off = (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.4);
  const lw = 1 + 0.7 * pressure;
  const op = 0.4 + 0.6 * pressure;
  return passes(
    r,
    stroke(r, x1, y, x2, y, 1.5, step, true),
    stroke(r, x1, y + 0.2, x2, y + 0.2, 1.7, step * 0.8, true),
    color,
    lw,
    op,
    `<path d='${stroke(r, s, y + off, e, y + off, 0.4, 38)}' stroke-width='${nz(lw * 0.7)}'${opac(op * 0.55)}/>`,
  );
};

/** Where a ruled line starts or stops: it comes in light and stops a little short of the end. */
const ruleEnd = (r: Rand, x: number, y: number, dir: 1 | -1, pressure: number, color: string) => {
  const lw = 1 + 0.7 * pressure;
  const op = 0.4 + 0.6 * pressure;
  const tip = x - dir * (15 + r() * 4);
  return (
    `<g fill='none' stroke='${color}' stroke-linecap='round'>` +
    `<path d='${stroke(r, tip, y + (r() - 0.5), x, y, 0.4, 10, true)}' stroke-width='${nz(lw * 0.6)}'${opac(op * 0.8)}/>` +
    `<path d='${stroke(r, tip + dir * (4 + r() * 4), y, x, y, 0.3, 10, true)}' stroke-width='${nz(lw)}'${opac(op)}/>` +
    `<path d='${stroke(r, tip + dir * (7 + r() * 3), y + 0.2, x, y + 0.2, 0.3, 10, true)}' stroke='${tones(color).deep}' stroke-width='${nz(lw * 1.9)}'${opac(op * 0.5)}/></g>`
  );
};

/** A hand-drawn horizontal rule that repeats along x: `background: <rule> 0 50% / auto 6px repeat-x`. */
export const rule = (color: string, { pressure = 0.4, seed = 1, span = 420 }: RuleOptions = {}) =>
  svgUrl(
    span,
    6,
    grained(rng(seed), span, 6, ruleLine(rng(seed * 31 + 7), 0, 3, span, pressure, color)),
  );

/**
 * One whole rule with both its ends drawn, that stretches to the width it is given:
 * `background: <ruleDrawn> center / 100% 6px no-repeat`.
 */
export const ruleDrawn = (
  color: string,
  { pressure = 0.4, seed = 1, span = 420 }: RuleOptions = {},
) => {
  const r = rng(seed * 79 + 3);
  return svgUrl(
    span + 40,
    6,
    grained(
      r,
      span + 40,
      6,
      ruleEnd(r, 20, 3, 1, pressure, color) +
        ruleLine(r, 20, 3, 20 + span, pressure, color) +
        ruleEnd(r, 20 + span, 3, -1, pressure, color),
    ),
    true,
  );
};

/** The same rule standing up: `background: <ruleV> 50% 0 / 6px auto repeat-y`. */
export const ruleV = (color: string, { pressure = 0.4, seed = 1, span = 80 }: RuleOptions = {}) =>
  svgUrl(
    6,
    span,
    grained(
      rng(seed),
      6,
      span,
      `<g transform='matrix(0 1 1 0 0 0)'>${ruleLine(rng(seed * 37 + 3), 0, 3, span, pressure, color, 13)}</g>`,
    ),
  );

/**
 * A short upright stroke that stretches to the height it is given: the mark between two cells.
 * It leans a little, starts and stops short of the ends and is pressed hardest in the middle.
 * `background: <tick> center / 6px 100% no-repeat`.
 */
export const tick = (color: string, { pressure = 0.5, seed = 1 }: RuleOptions = {}) => {
  const r = rng(seed * 83 + 5);
  const lean = (r() < 0.5 ? -1 : 1) * (1.2 + r() * 1.4);
  const [top, foot] = [1 + r() * 4, 39 - r() * 4];
  const d = stroke(r, 3 - lean / 2, top, 3 + lean / 2, foot, 0.5, 14);
  const lw = 1 + 0.7 * pressure;
  const fixed = `vector-effect='non-scaling-stroke'`;
  return svgUrl(
    6,
    40,
    grained(
      r,
      6,
      40,
      `<g fill='none' stroke='${color}' stroke-linecap='round'><path d='${d}' ${fixed} stroke='${tones(color).deep}' stroke-width='${nz(lw * 1.9)}' opacity='.5'/>` +
        `<path d='${d}' ${fixed} stroke-width='${nz(lw * 0.7)}' opacity='.8'/>` +
        `<path d='${stroke(r, 3 - lean / 4, top + 7 + r() * 4, 3 + lean / 4, foot - 8 - r() * 5, 0.3, 14)}' ${fixed} stroke-width='${nz(lw * 1.2)}'/></g>`,
    ),
    true,
  );
};

/**
 * Hand-drawn rules along an element's top, bottom or both, as a `border-image` value: the
 * line repeats at its drawn scale and has drawn ends. The element keeps a transparent border
 * on those sides (`border-top: 1px solid transparent`).
 */
export const ruleEdge = (color: string, sides: "top" | "bottom" | "both", o: RuleOptions = {}) => {
  const { pressure = 0.4, seed = 1, span = 420 } = o;
  const r = rng(seed * 41 + 11);
  const cap = 20;
  const w = span + cap * 2;
  const body = [3.5, 26.5]
    .filter((_, i) => sides === "both" || (sides === "top") === (i === 0))
    .map(
      (y) =>
        ruleEnd(r, cap, y, 1, pressure, color) +
        ruleLine(r, cap, y, cap + span, pressure, color) +
        ruleEnd(r, cap + span, y, -1, pressure, color),
    )
    .join("");
  const t = sides === "bottom" ? 0 : 6;
  const b = sides === "top" ? 0 : 6;
  return `${svgUrl(w, 30, grained(r, w, 30, body))} ${t} ${cap} ${b} ${cap} / ${t}px ${cap}px ${b}px ${cap}px / ${t / 2}px 0 ${b / 2}px 0 round`;
};

/** A scribbled underline that repeats along x: `background: <underline> 0 100% / auto 6px repeat-x`. */
export const underline = (color: string, { pressure = 0.5, seed = 1 }: RuleOptions = {}) => {
  const r = rng(seed * 43 + 5);
  const w = 168;
  const lw = 1.1 + 0.7 * pressure;
  const op = 0.4 + 0.6 * pressure;
  return svgUrl(
    w,
    6,
    grained(
      rng(seed),
      w,
      6,
      passes(
        r,
        stroke(r, 0, 2.7, w, 2.7, 0.55, 28, true),
        stroke(r, 0, 3, w, 3, 0.7, 24, true),
        color,
        lw,
        op,
        `<path d='${stroke(r, 14 + r() * 20, 4.2, 70 + r() * 50, 4, 0.4, 28)}' stroke-width='${nz(lw * 0.7)}'${opac(op * 0.5)}/>`,
      ),
    ),
  );
};

/** A hand-drawn ring, a turn and a bit, that stretches to its box: a selection mark. */
export const loop = (color: string, { pressure = 0.6, seed = 1 }: RuleOptions = {}) => {
  const r = rng(seed * 47 + 9);
  const w = 120;
  const h = 48;
  const k = 22;
  const a0 = -2.4 + r() * 0.5;
  const pt = (i: number) => {
    const a = a0 + (i / k) * Math.PI * 2.28;
    const grow = 1 - (i / k) * 0.035 + (r() - 0.5) * 0.03;
    return [
      w / 2 + Math.cos(a) * (w / 2 - 4) * grow,
      h / 2 + Math.sin(a) * (h / 2 - 4) * grow,
    ] as const;
  };
  let cur = pt(0);
  let d = `M${n(cur[0])} ${n(cur[1])}`;
  cur = pt(1);
  for (let i = 2; i <= k; i++) {
    const next = pt(i);
    d += `Q${n(cur[0])} ${n(cur[1])} ${n((cur[0] + next[0]) / 2)} ${n((cur[1] + next[1]) / 2)}`;
    cur = next;
  }
  const lw = 1.1 + pressure * 0.7;
  const fixed = `fill='none' stroke-linecap='round' vector-effect='non-scaling-stroke'`;
  return svgUrl(
    w,
    h,
    `<path d='${d}' ${fixed} stroke='${tones(color).deep}' stroke-width='${nz(lw * 1.9)}'${opac(0.2 + 0.3 * pressure)}/>` +
      `<path d='${d}' ${fixed} stroke='${color}' stroke-width='${nz(lw)}'${opac(0.4 + 0.6 * pressure)}/>`,
    true,
  );
};

export type HaloOptions = {
  /** Size in px it will be shown at; stroke weight is tuned for this. */
  size?: number;
  seed?: number;
  pressure?: number;
  /** Radius, as a fraction, left clear in the middle for the thing that glows. */
  inner?: number;
};

/**
 * Pencil glow: short strokes circling a source, crowded near it and thinning out to bare
 * paper, with rays of uneven length through them and a paler pencil close in.
 * `background: <halo> center / contain no-repeat`.
 */
export const halo = (color: string, o: HaloOptions = {}) => {
  const { size = 160, seed = 1, pressure = 0.55, inner = 0.12 } = o;
  const r = rng(seed * 53 + 17);
  const R = size / 2;
  const groups = ["", "", ""];
  let core = "";
  const at = (a: number, rad: number) => [R + Math.cos(a) * rad, R + Math.sin(a) * rad] as const;
  // Soft tone first: broad strokes round the source, crowded near it.
  for (let i = Math.round(24 + size * 0.9); i > 0; i--) {
    const t = r() ** 1.7;
    const a = r() * 6.283;
    // Close in the strokes go round the source; further out they point away from it.
    const lean = a + (t < 0.3 ? Math.PI / 2 : 0) + (r() - 0.5) * 0.7;
    const l = (2 + r() * (2 + size * 0.05)) * (0.6 + t);
    const [x, y] = at(a, R * (inner + (0.9 - inner) * t));
    const d = stroke(
      r,
      x - Math.cos(lean) * l,
      y - Math.sin(lean) * l,
      x + Math.cos(lean) * l,
      y + Math.sin(lean) * l,
      1 + size * 0.008,
      9999,
    );
    groups[t < 0.22 ? 0 : t < 0.52 ? 1 : 2] += d;
    if (t < 0.1) core += d;
  }
  // Then rays, most of them short, a few long.
  let rays = "";
  const count = Math.round(10 + size * 0.14);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * 6.283 + (r() - 0.5) * 0.4;
    const [x1, y1] = at(a, R * (inner + 0.04 + r() * 0.1));
    const [x2, y2] = at(a + (r() - 0.5) * 0.08, R * (inner + 0.18 + r() ** 2.4 * (0.76 - inner)));
    rays += stroke(r, x1, y1, x2, y2, 0.6, 9999);
  }
  const w = 1.6 + size * 0.012;
  // A big halo's strokes are several px wide: whole numbers place them.
  const fit = size >= 300 ? coarse : (d: string) => d;
  return svgUrl(
    size,
    size,
    `<defs>${tooth(r, "t", size, size, 0.7, size > 200 ? 96 : 48, true)}</defs><g mask='url(#t)' fill='none' stroke='${color}' stroke-linecap='round'>` +
      groups
        .map(
          (d, g) =>
            `<path d='${fit(d)}' stroke-width='${nz(w * (1 - g * 0.12))}'${opac(pressure * (0.62 - g * 0.2))}/>`,
        )
        .join("") +
      `<path d='${fit(core)}' stroke='${tones(color).pale}' stroke-width='${nz(w * 0.5)}'${opac(pressure * 0.7)}/>` +
      `<path d='${fit(rays)}' stroke-width='${nz(0.9 + size * 0.003)}'${opac(pressure * 0.6)}/></g>`,
  );
};

/** Path data for one hand-drawn star at (x, y): a few crossed strokes of uneven length. */
export const starPath = (r: Rand, x: number, y: number, size: number, points = 4) => {
  let d = "";
  const tilt = (r() - 0.5) * 0.5;
  for (let i = 0; i < points / 2; i++) {
    const a = tilt + (i / (points / 2)) * Math.PI + Math.PI / 2;
    const l1 = size * (i === 0 ? 1 : 0.62) * (0.85 + r() * 0.3);
    const l2 = size * (i === 0 ? 1 : 0.62) * (0.85 + r() * 0.3);
    d += stroke(
      r,
      x - Math.cos(a) * l1,
      y - Math.sin(a) * l1,
      x + Math.cos(a) * l2,
      y + Math.sin(a) * l2,
      size * 0.05,
      9999,
    );
  }
  return d;
};

export type StarOptions = {
  size?: number;
  seed?: number;
  points?: number;
  /** Circle it: a star someone marked on the chart. */
  ring?: boolean;
  /** Short strokes of light between its points. */
  rays?: boolean;
};

/** One hand-drawn star as an image, for twinkles and markers: crossed strokes over a deeper pass, pressed white at the heart. */
export const star = (
  color: string,
  { size = 24, seed = 1, points = 4, ring = false, rays = false }: StarOptions = {},
) => {
  const r = rng(seed * 59 + 3);
  const c = size / 2;
  const t = tones(color);
  const arm = c * (ring ? 0.62 : 0.86);
  const body = starPath(r, c, c, arm, points);
  const lw = Math.max(1, size / 15);
  let extra = "";
  if (ring) {
    const k = 9;
    const a0 = r() * 6.283;
    const pt = (i: number) => {
      const a = a0 + (i / k) * 6.283 * 1.12;
      const q = c * 0.84 * (1 - (i / k) * 0.06 + (r() - 0.5) * 0.06);
      return [c + Math.cos(a) * q, c + Math.sin(a) * q] as const;
    };
    let cur = pt(0);
    let d = `M${n(cur[0])} ${n(cur[1])}`;
    cur = pt(1);
    for (let i = 2; i <= k; i++) {
      const next = pt(i);
      d += `Q${n(cur[0])} ${n(cur[1])} ${n((cur[0] + next[0]) / 2)} ${n((cur[1] + next[1]) / 2)}`;
      cur = next;
    }
    extra += `<path d='${d}' stroke-width='${nz(lw * 0.7)}' opacity='.6'/>`;
  }
  if (rays) {
    let d = "";
    for (let i = 0; i < points * 2; i++) {
      const a = (i / (points * 2)) * 6.283 + 0.4 + (r() - 0.5) * 0.3;
      const from = arm * (0.42 + r() * 0.1);
      const to = arm * (0.62 + r() * 0.3);
      d += stroke(
        r,
        c + Math.cos(a) * from,
        c + Math.sin(a) * from,
        c + Math.cos(a) * to,
        c + Math.sin(a) * to,
        0.2,
        9999,
      );
    }
    extra += `<path d='${d}' stroke-width='${nz(lw * 0.6)}' opacity='.55'/>`;
  }
  return svgUrl(
    size,
    size,
    `<g fill='none' stroke='${color}' stroke-linecap='round'><path d='${starPath(rng(seed * 59 + 4), c + 0.3, c + 0.3, arm, points)}' stroke='${t.deep}' stroke-width='${nz(lw * 2)}' opacity='.5'/>` +
      `<path d='${body}' stroke-width='${nz(lw)}'/>${extra}` +
      `<path d='${starPath(rng(seed + 9), c + 0.3, c - 0.2, arm * 0.34, 4)}' stroke='${t.pale}' stroke-width='${nz(Math.max(1.2, size / 9))}'/></g>`,
  );
};

/** A small disc scribbled in with the point and circled: a status light. `background: <dot> center / contain no-repeat`. */
export const dot = (
  color: string,
  { size = 12, seed = 1, hollow = false }: { size?: number; seed?: number; hollow?: boolean } = {},
) => {
  const r = rng(seed * 73 + 11);
  const c = size / 2;
  const R = c - 1.4;
  const t = tones(color);
  let fill = "";
  for (let y = -R + 0.9; y < R; y += 1.5) {
    const half = Math.sqrt(R * R - y * y) * (0.82 + r() * 0.2);
    fill += stroke(r, c - half, c + y + half * 0.25, c + half, c + y - half * 0.25, 0.3, 9999);
  }
  const k = 8;
  const a0 = r() * 6.283;
  const pt = (i: number) => {
    const a = a0 + (i / k) * 6.283 * 1.1;
    const q = R * (1 + (r() - 0.5) * 0.12);
    return [c + Math.cos(a) * q, c + Math.sin(a) * q] as const;
  };
  let cur = pt(0);
  let ringD = `M${n(cur[0])} ${n(cur[1])}`;
  cur = pt(1);
  for (let i = 2; i <= k; i++) {
    const next = pt(i);
    ringD += `Q${n(cur[0])} ${n(cur[1])} ${n((cur[0] + next[0]) / 2)} ${n((cur[1] + next[1]) / 2)}`;
    cur = next;
  }
  return svgUrl(
    size,
    size,
    `<g fill='none' stroke='${color}' stroke-linecap='round'>` +
      (hollow
        ? ""
        : `<path d='${ringD}' fill='${t.deep}' stroke='none'/><path d='${fill}' stroke-width='1.2'/>`) +
      `<path d='${ringD}' stroke-width='${hollow ? 1.5 : 1.1}'/>` +
      (hollow
        ? ""
        : `<path d='${stroke(r, c - R * 0.45, c - R * 0.2, c - R * 0.05, c - R * 0.55, 0.2, 99)}' stroke='${t.pale}' stroke-width='1.1'/>`) +
      `</g>`,
  );
};

/**
 * Gold for `background-clip: text`, shaded the way a letter is filled in by hand: an even ochre
 * gold all through, a white-gold pencil pressed in along the top, yellow through the middle and
 * ochre and umber low down, all in short steep strokes. `background: <gilt> 0 50% / auto 1.2em repeat-x`.
 */
export const gilt = (seed = 3) => {
  const r = rng(seed * 61 + 1);
  const w = 90;
  const h = 100;
  const layer = (
    color: string,
    count: number,
    y0: number,
    y1: number,
    width: number,
    opacity: number,
  ) => {
    let d = "";
    for (let i = 0; i < count; i++) {
      const x = r() * w;
      const y = y0 + (y1 - y0) * (r() + r()) * 0.5;
      const l = 5 + r() * 8;
      const a = -1.08 + (r() - 0.5) * 0.3;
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
    // Whole numbers are fine enough: the tile is shown at about half its drawn size.
    return `<path d='${coarse(d)}' stroke='${color}' stroke-width='${width}'${opac(opacity)}/>`;
  };
  const drawn =
    layer("#a47c2e", 60, 64, 106, 2.1, 0.55) +
    layer("#f8e29a", 96, 22, 70, 2.1, 0.66) +
    layer("#fffbe8", 96, -6, 46, 2.1, 0.85);
  return svgUrl(
    w,
    h,
    `<rect width='${w}' height='${h}' fill='#e2c373'/><defs>${tooth(r, "t", w, h, 0.8, 48, true)}<g id='g' fill='none' stroke-linecap='round'>${drawn}</g></defs>` +
      `<g mask='url(#t)'>${[-1, 0, 1].map((x) => `<use href='#g' x='${x * w}'/>`).join("")}</g>`,
  );
};

/** A small hand-drawn chevron, for selects: two strokes that do not quite meet, one gone over again. */
export const chevron = (color: string, seed = 1) => {
  const r = rng(seed * 67 + 5);
  const j = () => (r() - 0.5) * 0.8;
  // Two strokes that cross a hair at the foot.
  const d = `${stroke(r, 1.3 + j(), 1.5 + j(), 6.9, 7, 0.6, 99)}${stroke(r, 10.9 + j(), 1.2 + j(), 5.1, 6.7, 0.6, 99)}`;
  return svgUrl(
    12,
    8,
    grained(
      r,
      12,
      8,
      `<g fill='none' stroke='${color}' stroke-linecap='round'><path d='${d}' stroke='${tones(color).deep}' stroke-width='2.6' opacity='.55'/><path d='${d}' stroke-width='1.2'/>` +
        `<path d='${stroke(r, 1.8, 2, 4.6, 4.8, 0.2, 99)}${stroke(r, 10.4, 1.8, 8, 4.2, 0.2, 99)}' stroke-width='1.8' opacity='.9'/></g>`,
      0.6,
    ),
  );
};

/** The pencils in the box. Page colours stay as the tokens in layout.css; these are for strokes. */
export const PENCIL = {
  gold: "#d8b66a",
  goldHi: "#f3dfa6",
  cream: "#fbf0cc",
  ochre: "#a9843c",
  umber: "#6b4a1e",
  bone: "#efe6d2",
  night: "#05040c",
  indigo: "#3a3f9c",
  violet: "#7a3f96",
  teal: "#1f8a86",
  oxblood: "#8a2a3c",
  good: "#8fe3a8",
  moss: "#2f7a4e",
  bad: "#f0a8a0",
  accent: "#4dabf7",
} as const;

const P = PENCIL;

type Pt = readonly [number, number];

/** Path data for one smooth line through three or more points. */
const through = (pts: ReadonlyArray<Pt>) =>
  pts.reduce((d, [x, y], i) => {
    if (i === 0) return `M${n(x)} ${n(y)}`;
    const next = pts[i + 1];
    if (!next) return d;
    const end = i === pts.length - 2;
    return `${d}Q${n(x)} ${n(y)} ${n(end ? next[0] : (x + next[0]) / 2)} ${n(end ? next[1] : (y + next[1]) / 2)}`;
  }, "");

/** Each side of a box, clockwise from the top: its heading, and the corner it starts from. */
const STARTS = [
  [1, 0, 0, 0],
  [0, 1, 1, 0],
  [-1, 0, 1, 1],
  [0, -1, 0, 1],
] as const;

/** A rounded rectangle to walk round: the point and outward normal at distance `t`, clockwise from the top left. */
export const rounded = (x: number, y: number, w: number, h: number, rad: number) => {
  const sides = [w - 2 * rad, h - 2 * rad];
  const arc = (Math.PI / 2) * rad;
  const total = 2 * (w + h - 4 * rad) + 4 * arc;
  const at = (t: number) => {
    let d = ((t % total) + total) % total;
    for (const [i, [ux, uy, fx, fy]] of STARTS.entries()) {
      const side = sides[i % 2] ?? 0;
      const nx = uy;
      const ny = -ux;
      // Where this side starts: a corner of the box, moved along the side by the corner radius.
      const px = x + fx * w + ux * rad;
      const py = y + fy * h + uy * rad;
      if (d <= side) return { x: px + ux * d, y: py + uy * d, nx, ny, corner: false };
      d -= side;
      if (d <= arc) {
        const th = Math.atan2(ny, nx) + d / rad;
        return {
          x: px + ux * side - nx * rad + Math.cos(th) * rad,
          y: py + uy * side - ny * rad + Math.sin(th) * rad,
          nx: Math.cos(th),
          ny: Math.sin(th),
          corner: true,
        };
      }
      d -= arc;
    }
    return { x: x + rad, y, nx: 0, ny: -1, corner: false };
  };
  return { total, at };
};
export type Shape = ReturnType<typeof rounded>;

/** Part of a shape's outline as one wandering line: `length` of it, starting `from` along it. */
export const outline = (
  r: Rand,
  shape: Shape,
  wobble: number,
  step: number,
  from: number,
  length: number,
) => {
  const k = Math.max(3, Math.round(length / step));
  return through(
    Array.from({ length: k + 1 }, (_, i) => {
      const p = shape.at(from + (i / k) * length);
      const o = (r() - 0.5) * 2 * wobble;
      return [p.x + p.nx * o, p.y + p.ny * o] as const;
    }),
  );
};

/** A wobbling circle of `turns` turns round (cx, cy), as path data. */
export const circle = (r: Rand, cx: number, cy: number, rad: number, wobble: number, turns = 1) => {
  const k = Math.round(14 * turns);
  const a0 = r() * 6.283;
  return through(
    Array.from({ length: k + 1 }, (_, i) => {
      const a = a0 + (i / k) * 6.283 * turns;
      const g = rad * (1 - (turns > 1 ? (i / k) * 0.05 : 0)) + (r() - 0.5) * 2 * wobble;
      return [cx + Math.cos(a) * g, cy + Math.sin(a) * g] as const;
    }),
  );
};

export type BoxOptions = {
  w?: number;
  h?: number;
  rad?: number;
  seed?: number;
  pressure?: number;
  dash?: boolean;
};

/**
 * A hand-drawn outline that stretches to its element: `background: <box> center / 100% 100% no-repeat`.
 * Draw it at about the size it is shown (`w`, `h`), so the line wanders the same amount on every
 * side. `dash` draws it in dashes, each its own length: an empty place.
 */
export const box = (color: string, o: BoxOptions = {}) => {
  const { w = 120, h = 80, rad = 4, seed = 1, pressure = 0.4, dash = false } = o;
  const r = rng(seed * 71 + 3);
  const shape = rounded(2.5, 2.5, w - 5, h - 5, rad);
  const from = r() * shape.total;
  const lw = 1 + 0.6 * pressure;
  const op = 0.35 + 0.65 * pressure;
  const line = (d: string, width: number, opacity: number) =>
    `<path d='${pack(d)}' stroke-width='${nz(width)}'${opac(opacity)} vector-effect='non-scaling-stroke'/>`;
  // Dashes are drawn one at a time: each its own length, a little off the line, some pressed harder.
  const dashes = ["", ""];
  if (dash)
    for (let t = from; t < from + shape.total - 4;) {
      const l = 5 + r() * 8;
      dashes[r() < 0.35 ? 1 : 0] += outline(r, shape, 0.9, 5, t, l);
      t += l + 3.5 + r() * 3.5;
    }
  return svgUrl(
    w,
    h,
    `<g fill='none' stroke='${color}' stroke-linecap='round'>` +
      (dash
        ? line(dashes[0] ?? "", lw, op) + line(dashes[1] ?? "", lw * 1.25, Math.min(1, op * 1.5))
        : line(outline(r, shape, 0.5, 13, from, shape.total + 4), lw, op) +
          line(
            outline(r, shape, 0.35, 13, from + shape.total * (0.2 + r() * 0.4), shape.total * 0.2),
            lw * 0.7,
            op * 0.5,
          )) +
      `</g>`,
    true,
  );
};

export type DiscOptions = {
  seed?: number;
  /** The pencil it is circled with; defaults to `dark`, then to the colour. */
  ring?: string;
  /** The lighter pencil gone over the fill. */
  lit?: string;
  /** A darker one crossed over that. */
  dark?: string;
  /** A solid backing a little bigger than the disc, so it reads over a busy ground. */
  back?: string;
  /** Opacity of the fill; below 1 the strokes over it are full strength (for masks). */
  soft?: number;
};

/**
 * A scribbled disc, 24px drawn, bigger than the status `dot`: filled, gone over with a lighter
 * pencil and outlined by hand (bullets, step numbers, badges). In black with `soft` it is a
 * mask for any colour, lighter between its strokes: `mask: <disc> center / contain no-repeat`.
 */
export const disc = (
  color: string,
  { seed = 1, ring, lit = "#fff", dark, back, soft = 1 }: DiscOptions = {},
) => {
  const r = rng(seed * 73 + 7);
  const hatch = (count: number, gap: number, lean: number) => {
    let d = "";
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * gap + (r() - 0.5);
      const half = Math.sqrt(Math.max(4, 64 - x * x)) * (0.55 + r() * 0.35);
      d += stroke(
        r,
        12 + x - half * lean,
        12 + half * 0.8,
        12 + x + half * lean,
        12 - half * 0.8,
        0.5,
        9999,
      );
    }
    return d;
  };
  // A lopsided outline, gone round a turn and a bit, and the fill worked over in two pencils.
  return svgUrl(
    24,
    24,
    (back ? `<path d='${pack(circle(r, 12, 12, 11.4, 0.4))}Z' fill='${back}'/>` : "") +
      `<path d='${pack(circle(r, 12 + (r() - 0.5), 12 + (r() - 0.5), back ? 8.8 : 9.4, 0.8))}Z' fill='${color}'${opac(soft)}/>` +
      `<g fill='none' stroke-linecap='round'><path d='${hatch(5, 3.2, 0.5)}' stroke='${lit}' stroke-width='1.6'${opac(soft < 1 ? 1 : 0.45)}/>` +
      (dark
        ? `<path d='${hatch(3, 4.6, -0.3)}' stroke='${dark}' stroke-width='1.3' opacity='.3'/>`
        : "") +
      `<path d='${pack(circle(r, 12, 12, back ? 9.5 : 10.1, 0.7, 1.2))}' stroke='${ring ?? dark ?? color}' stroke-width='${ring ? 1.6 : 1.3}'/></g>`,
  );
};

/**
 * A hand-drawn circle, a turn and a bit, drawn for `size` px: a round button.
 * `background: <ring> center / 100% 100% no-repeat`. (`loop` is the one that stretches to an oval.)
 */
export const ring = (
  color: string,
  {
    size = 52,
    seed = 1,
    pressure = 0.5,
    wobble = 0.6,
  }: { size?: number; seed?: number; pressure?: number; wobble?: number } = {},
) => {
  const r = rng(seed * 79 + 1);
  const c = size / 2;
  const lw = 1 + 0.7 * pressure;
  const op = 0.4 + 0.6 * pressure;
  return svgUrl(
    size,
    size,
    `<g fill='none' stroke='${color}' stroke-linecap='round'><path d='${pack(circle(r, c, c, c - 2.4, wobble, 1.16 + r() * 0.1))}' stroke-width='${nz(lw)}'${opac(op)}/>` +
      `<path d='${pack(circle(r, c + 0.5, c + 0.3, c - 3.6, wobble * 1.1, size > 20 ? 0.9 : 0.3))}' stroke-width='${nz(lw * 0.7)}'${opac(op * 0.6)}/></g>`,
  );
};

/**
 * Lengths of a rounded box's outline gone round at a little distance: overlapping passes with
 * gaps, each drifting in and out, as when a glow is built up by following an edge again and again.
 */
export const contour = (
  r: Rand,
  x: number,
  y: number,
  w: number,
  h: number,
  rad: number,
  off: number,
  drift: number,
  lengths: readonly [number, number],
  cover: number,
) => {
  let d = "";
  const total = rounded(x, y, w, h, rad).total;
  for (let t = r() * lengths[0]; t < total;) {
    const o = off + (r() - 0.5) * drift;
    const l = lengths[0] + r() * (lengths[1] - lengths[0]);
    d += outline(
      r,
      rounded(x - o, y - o, w + o * 2, h + o * 2, rad + o),
      drift * 0.4,
      Math.max(8, l / 5),
      t,
      l,
    );
    t += l / cover;
  }
  return d;
};

export type FringeOptions = {
  /** The card's size in the drawing; the image is that plus `m` on every side and stretches to fit. */
  w?: number;
  h?: number;
  rad?: number;
  m?: number;
  /** How far from the card the glow reaches before it has given out. */
  reach?: number;
  seed?: number;
  /** Pressure of a line drawn round the card as well, 0 for none. */
  line?: number;
  /** The paler pencil for the outer layer. Defaults to the colour worked toward cream. */
  pale?: string;
};

/**
 * Glow round a card, built the way the cards' own glows are: the edge followed round in
 * three layers, firm and coloured against the frame and paler and lighter further out, with
 * short strokes leaning one way worked across them in uneven bunches. Shown on an element
 * `m / w` wider and `m / h` taller than the card on every side, at `100% 100%`.
 */
export const fringe = (color: string, o: FringeOptions = {}) => {
  const {
    w = 120,
    h = 240,
    rad = 7,
    m = 12,
    reach = 6,
    seed = 1,
    line = 0,
    pale = mix(color, "#fff6dc", 0.55),
  } = o;
  const r = rng(seed * 83 + 11);
  const shape = rounded(m, m, w, h, rad);
  const layer = (at: number, cover: number) =>
    pack(contour(r, m, m, w, h, rad, reach * at, reach * 0.22, [w * 0.25, w * 0.8], cover));
  let band = "";
  const ph = [r() * 6.283, r() * 6.283];
  for (let t = r() * 2; t < shape.total; t += 1.3 + r() * 1.7) {
    const p = shape.at(t);
    // Strokes come in bunches: crowded where this is high, none where it is low.
    const bunch = 0.5 + 0.3 * Math.sin(t * 0.083 + ph[0]!) + 0.2 * Math.sin(t * 0.21 + ph[1]!);
    if (r() > bunch ** 1.8 * 0.9) continue;
    const lean = 0.75 + (r() - 0.5) * 0.5;
    const dx = p.nx * Math.cos(lean) - p.ny * Math.sin(lean);
    const dy = p.ny * Math.cos(lean) + p.nx * Math.sin(lean);
    const d0 = reach * (0.08 + r() * 0.3);
    const l = reach * (0.25 + r() * 0.4);
    band += stroke(
      r,
      p.x + p.nx * d0,
      p.y + p.ny * d0,
      p.x + p.nx * d0 + dx * l,
      p.y + p.ny * d0 + dy * l,
      0.3,
      9999,
    );
  }
  const from = r() * shape.total;
  // The line round a chosen card is drawn twice, the passes drifting apart and crossing.
  const firm = line
    ? `<path d='${pack(outline(r, shape, 0.9, 14, from, shape.total + 7))}' stroke='${pale}' stroke-width='${nz(1.2 + line * 0.7)}'${opac(0.4 + 0.6 * line)}/>` +
      `<path d='${pack(outline(r, rounded(m - 1.2, m - 1.2, w + 2.4, h + 2.4, rad + 1), 1.1, 14, from + shape.total * 0.4, shape.total * 0.85))}' stroke-width='1.1'${opac(0.3 + 0.4 * line)}/>`
    : "";
  return svgUrl(
    w + m * 2,
    h + m * 2,
    `<g fill='none' stroke='${color}' stroke-linecap='round'><path d='${layer(0.18, 1.5)}' stroke-width='1.7' opacity='.6'/>` +
      `<path d='${layer(0.48, 1.05)}' stroke-width='1.3' opacity='.36'/><path d='${band}' stroke-width='1.3' opacity='.4'/>` +
      `<path d='${layer(0.85, 0.7)}' stroke='${pale}' stroke-width='1' opacity='.24'/>` +
      firm +
      `</g>`,
    true,
  );
};

/** Strokes of a hatched cast shadow as markup: a band round the edge of a shape (what casts it hides the middle). `unit` scales it. */
export const shadowBand = (r: Rand, shape: Shape, unit: number) => {
  const groups = ["", ""];
  for (let t = r() * 2; t < shape.total; t += (2.1 + r() * 1.9) * unit) {
    const p = shape.at(t);
    const inset = (r() * 5 - 1.6) * unit;
    const a = -0.7 + (r() - 0.5) * 0.25;
    const l = (2.6 + r() * 3.6) * unit;
    const x = p.x - p.nx * inset;
    const y = p.y - p.ny * inset;
    groups[r() < 0.6 ? 0 : 1] += stroke(
      r,
      x - Math.cos(a) * l,
      y - Math.sin(a) * l,
      x + Math.cos(a) * l,
      y + Math.sin(a) * l,
      0.4,
      9999,
    );
  }
  return `<g stroke='${P.night}'><path d='${groups[0]}' stroke-width='${nz(3.3 * unit)}' opacity='.52'/><path d='${groups[1]}' stroke-width='${nz(1.5 * unit)}' opacity='.64'/></g>`;
};

/**
 * A card's cast shadow, hatched in dark pencil, falling down and a little right. Goes on an
 * element 10% wider and 5% taller than the card on every side, at `100% 100%`.
 */
export const shadow = (seed = 1) => {
  const r = rng(seed * 87 + 13);
  return svgUrl(
    144,
    264,
    `<g fill='none' stroke-linecap='round'>${shadowBand(r, rounded(12 + 2.5, 12 + 6.5, 120, 240, 8), 1)}</g>`,
    true,
  );
};

/** One pass of hatching along a bar: `[colour, stroke width, opacity, gap between strokes]`. */
export type MeterLayer = readonly [string, number, number, number];

/** A bar filled with slanted hatching, each layer its own pencil: `background: <meter> 0 50% / 100% 100% no-repeat`. */
export const meter = (layers: ReadonlyArray<MeterLayer>, seed = 1, w = 360, h = 12) => {
  const r = rng(seed * 97 + 3);
  return svgUrl(
    w,
    h,
    `<g fill='none' stroke-linecap='round'>${layers
      .map(([color, width, opacity, gap]) => {
        let d = "";
        for (let x = r() * gap; x < w; x += gap * (0.7 + r() * 0.6))
          d += stroke(
            r,
            x - 2.3 + r(),
            h - 1.2 - r() * 1.6,
            x + 2.3 + r(),
            1.2 + r() * 1.6,
            0.3,
            9999,
          );
        return `<path d='${d}' stroke='${color}' stroke-width='${nz(width)}'${opac(opacity)}/>`;
      })
      .join("")}</g>`,
    true,
  );
};

/** One hand-drawn line with a lighter second pass over part of it, as path data for inline SVG: `{ main, again }`. */
export const drawn = (
  key: string | number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  wobble = 1.3,
) => {
  const r = rng(seedOf(key));
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const s = len * (0.03 + r() * 0.12);
  const e = len * (0.8 + r() * 0.17);
  const o = (r() < 0.5 ? -1 : 1) * (1.3 + r() * 0.5);
  const step = Math.max(9, len / 3);
  return {
    main: stroke(r, x1, y1, x2, y2, wobble, step),
    // The second pass starts beside the first and crosses it on the way.
    again: stroke(
      r,
      x1 + ux * s - uy * o,
      y1 + uy * s + ux * o,
      x1 + ux * e + uy * o * 0.7,
      y1 + uy * e - ux * o * 0.7,
      wobble * 0.7,
      step,
    ),
  };
};

/** A drawn arrowhead with its point at (x, y), heading (ux, uy), as path data: two strokes that almost meet. */
export const arrowHead = (
  key: string | number,
  x: number,
  y: number,
  ux: number,
  uy: number,
  size = 6,
) => {
  const r = rng(seedOf(key) + 7);
  const wing = (side: 1 | -1) => {
    const a = 0.5 + r() * 0.16;
    const bx = -ux * Math.cos(a) + side * uy * Math.sin(a);
    const by = -uy * Math.cos(a) - side * ux * Math.sin(a);
    const l = size * (0.9 + r() * 0.25);
    return stroke(
      r,
      x + bx * l,
      y + by * l,
      x + (r() - 0.5) * 0.6,
      y + (r() - 0.5) * 0.6,
      0.3,
      9999,
    );
  };
  return wing(1) + wing(-1);
};

/** One corner of a burnished fill worked with a second pencil: firm at corner (cx, cy as 0 or 1), gone by the middle. */
const corner = (color: string, cx: 0 | 1, cy: 0 | 1, seed: number, pressure = 0.5) =>
  field([{ color, pressure, angle: cx === cy ? -52 : 52, length: 16, broad: 0.7, firm: 0.5 }], {
    width: 150,
    height: 46,
    seed: seed * 7 + 60,
    patch: 26,
    swing: 28,
    tooth: 0.9,
    grain: 48,
    weight: (x, y) => around(cx * 150, cy * 46, 146, 50)(x, y) ** 2,
  });

/** Burnished gold: ochre laid in first, gold pressed hard across it, a white-gold pencil over the top. */
const burnishGold = (seed: number) =>
  shading(
    [
      { color: "#b58b36", pressure: 0.4, angle: 27, length: 26, broad: 0.8, firm: 0 },
      { color: "#dfbe68", pressure: 0.6, angle: -56, length: 36, broad: 0.8, firm: 0 },
      { color: "#fff4cf", pressure: 0.05, angle: -45, length: 16, firm: 0.5 },
    ],
    { size: 96, seed, tooth: 0.5, ground: "#cfa750" },
  );

/** Every site-wide image, by custom property name. Built once when this module loads. */
export const PENCIL_KIT = {
  "--px-tooth": toothTile(),

  // Tone laid in tightly with a dull gold, for behind pale text: hover, selected, pressed.
  "--px-hatch-gold-light": shading(
    [{ color: "#6a5630", pressure: 0.34, angle: -34, length: 30, firm: 0 }],
    { seed: 2 },
  ),
  "--px-hatch-gold": shading(
    [
      { color: "#8a6c30", pressure: 0.5, angle: -34, length: 26, firm: 0.3 },
      { color: "#b08a42", pressure: 0.16, angle: 18, length: 20, firm: 0.5 },
    ],
    { seed: 3 },
  ),
  // Wells are shaded the other way from the paper around them, night with an indigo pencil across it.
  "--px-hatch-night": shading(
    [
      { color: P.night, pressure: 0.6, angle: 34, length: 30, firm: 0.5 },
      { color: "#1d1a56", pressure: 0.1, angle: 45, length: 26, firm: 0 },
    ],
    { seed: 6, size: 112 },
  ),
  "--px-hatch-night-heavy": shading(
    [
      { color: P.night, pressure: 0.9, angle: -56, length: 60 },
      { color: P.night, pressure: 0.6, angle: 27, length: 46 },
    ],
    { seed: 7, size: 112 },
  ),
  // The face of a drawn control: dusk indigo hatched over the paper, a violet pencil across it.
  "--px-hatch-dusk": shading(
    [
      { color: "#25246c", pressure: 0.44, angle: -34, length: 38, firm: 0.4 },
      { color: "#4b3792", pressure: 0.12, angle: 18, length: 30, firm: 0.5 },
    ],
    { seed: 9, size: 112 },
  ),
  // A paler pencil worked lightly over a dusk face: hover on tiles and rows that must not turn gold.
  "--px-hatch-lilac": shading(
    [{ color: "#3f3b96", pressure: 0.3, angle: -45, length: 30, firm: 0 }],
    { seed: 11 },
  ),

  "--px-burnish-gold": burnishGold(13),
  // A pale pencil over a burnished fill: its hover.
  "--px-hatch-cream": shading(
    [{ color: "#fff8e2", pressure: 0.26, angle: -45, length: 24, firm: 0.6 }],
    { seed: 15 },
  ),

  // Form: light pressed along the top of a fill, shadow along its foot (see strip()).
  // Burnished fills have no bevel. A white-gold pencil is worked into one top corner and umber into the opposite foot, in fine dry strokes that give out toward the middle.
  "--px-gild-light": corner("#fff8dc", 0, 0, 1),
  "--px-gild-light-2": corner("#fff8dc", 1, 0, 2),
  "--px-gild-shade": corner("#8a6020", 1, 1, 3, 0.4),
  "--px-gild-shade-2": corner("#8a6020", 0, 1, 4, 0.4),
  "--px-lift-dusk": strip("#7d76e0", {
    side: "top",
    depth: 10,
    pressure: 0.16,
    seed: 3,
    crowd: 1.3,
    length: 11,
    grain: 24,
  }),
  "--px-sink-night": strip(P.night, {
    side: "bottom",
    depth: 12,
    pressure: 0.72,
    seed: 4,
    angle: 28,
    grain: 24,
  }),
  "--px-well-night": strip(P.night, {
    side: "top",
    depth: 13,
    pressure: 0.85,
    seed: 5,
    angle: 28,
    grain: 24,
  }),

  // A panel's corners: indigo and aubergine worked firmly into the top left and bottom right, giving out toward the middle.
  "--px-paper-tl": field(
    [
      { color: "#2a2e8a", pressure: 0.34, angle: -32, length: 60, broad: 1.4, firm: 0 },
      { color: "#5b2f88", pressure: 0.2, angle: 26, length: 46, broad: 1.3, firm: 0, core: 0.45 },
    ],
    {
      width: 230,
      height: 150,
      seed: 51,
      patch: 50,
      swing: 30,
      grain: 48,
      weight: (x, y) => around(0, 0, 222, 144)(x, y) ** 1.8,
    },
  ),
  "--px-paper-br": field(
    [
      { color: "#2a2e8a", pressure: 0.34, angle: -40, length: 60, broad: 1.4, firm: 0 },
      { color: "#5b2f88", pressure: 0.2, angle: 18, length: 46, broad: 1.3, firm: 0, core: 0.45 },
    ],
    {
      width: 230,
      height: 150,
      seed: 52,
      patch: 50,
      swing: 30,
      grain: 48,
      weight: (x, y) => around(230, 150, 222, 144)(x, y) ** 1.8,
    },
  ),

  "--px-edge-gold-soft": edge(P.gold, { pressure: 0.15, seed: 1, lift: 0 }),
  "--px-edge-gold": edge(P.gold, { pressure: 0.45, seed: 2, lift: 1 }),
  "--px-edge-gold-2": edge(P.gold, { pressure: 0.45, seed: 22, lift: 3 }),
  "--px-edge-gold-3": edge(P.gold, { pressure: 0.45, seed: 24, lift: 0 }),
  "--px-edge-gold-4": edge(P.gold, { pressure: 0.45, seed: 26, lift: 2 }),
  "--px-edge-gold-strong": edge(P.goldHi, { pressure: 0.9, seed: 3 }),
  "--px-edge-gold-focus": edge("#fff0c4", { pressure: 1, seed: 4, weight: 1.25 }),
  "--px-edge-gilt": edge(P.goldHi, { pressure: 0.8, seed: 5 }),
  "--px-frame-gold": edge(P.gold, { pressure: 0.6, seed: 9, span: 300, rise: 230, double: true }),

  "--px-rule": rule(P.gold, { pressure: 0.25, seed: 1 }),
  "--px-rule-v": ruleV(P.gold, { pressure: 0.35, seed: 3 }),
  "--px-rule-v-gilt": ruleV(P.goldHi, { pressure: 0.5, seed: 5 }),
  "--px-tick-v": tick(P.gold, { seed: 1, pressure: 0.9 }),
  "--px-tick-v-2": tick(P.gold, { seed: 2, pressure: 0.9 }),
  "--px-tick-v-3": tick(P.gold, { seed: 3, pressure: 0.9 }),
  "--px-rule-ends": ruleDrawn(P.gold, { pressure: 0.4, seed: 1 }),
  "--px-rule-ends-2": ruleDrawn(P.gold, { pressure: 0.4, seed: 2 }),
  "--px-rule-t": ruleEdge(P.gold, "top", { pressure: 0.35, seed: 4 }),
  "--px-rule-b": ruleEdge(P.gold, "bottom", { pressure: 0.35, seed: 5 }),
  "--px-rule-y": ruleEdge(P.gold, "both", { pressure: 0.35, seed: 6 }),

  "--px-underline-gold-soft": underline(P.gold, { pressure: 0.3, seed: 1 }),
  "--px-underline-gold": underline(P.goldHi, { pressure: 0.85, seed: 2 }),

  "--px-star-gold": star(P.goldHi, { seed: 1 }),
  "--px-star-gold-rays": star(P.goldHi, { seed: 2, size: 32, points: 8, rays: true }),
  "--px-dot-good": dot(P.good, { seed: 1 }),
  "--px-dot-warn": dot("#e9c46a", { seed: 2 }),
  "--px-dot-off": dot("#857a66", { seed: 3 }),
  "--px-chevron": chevron(P.bone),

  "--px-gilt": gilt(),
} as const;

/** A set of images as one CSS rule that puts them on :root, or on whatever `where` selects. */
const vars = (set: Readonly<Record<string, string>>, where = ":root") =>
  `${where}{${Object.entries(set)
    .map(([k, v]) => `${k}:${v}`)
    .join(";")}}`;

/** The site-wide set as one CSS rule, for the document head. */
export const PENCIL_VARS = vars(PENCIL_KIT);

/**
 * Sets of images that are made, and put on :root as custom properties, only when something
 * asks: `const need = onDemand({ name: () => ({ "--x": image }) })`, then `need("name")` in the
 * script of every component that shows one. Asking again costs nothing. A set is in place
 * before the component that asked is painted, so nothing pops in. Client only.
 *
 * Ask as the page is set up. A new property on :root makes the browser restyle every element,
 * which is free while a page is being built and a dropped frame or three (50 ms on a page full
 * of cards) once it is up. For a set first wanted later (a state, a view opened over the page)
 * use `need.within(selector, "name")`: it goes on the elements the selector matches, they and
 * their children can use it, and nothing else is restyled.
 */
export const onDemand = <K extends string>(
  sets: Readonly<Record<K, () => Readonly<Record<string, string>>>>,
) => {
  const placed = new Set<string>();
  const place = (where: string, names: ReadonlyArray<K>) => {
    if (typeof document === "undefined") return;
    const css = names
      .filter((k) => !placed.has(`${where} ${k}`))
      .map((k) => (placed.add(`${where} ${k}`), vars(sets[k](), where)))
      .join("");
    if (css)
      document.head.append(Object.assign(document.createElement("style"), { textContent: css }));
  };
  return Object.assign((...names: ReadonlyArray<K>) => place(":root", names), {
    within: (where: string, ...names: ReadonlyArray<K>) => place(where, names),
  });
};

/** `name-1`, `name-2`, ... for drawings made several times over so neighbours are not copies. */
export const numbered = (name: string, images: ReadonlyArray<string>) =>
  Object.fromEntries(images.map((v, i) => [`${name}-${i + 1}`, v]));
const three = <T>(f: (seed: number) => T) => [f(1), f(2), f(3)] as const;

/**
 * The rest of the kit: images only some pages show, so they are not in the site-wide set.
 * `need("rows", "shade")` in a component's script puts those sets on :root (see `onDemand`).
 */
export const need = onDemand({
  // Keyboard focus: a box with a blue ring drawn round it. The root layout puts these on whatever has :focus-visible, the first time a key is pressed.
  keys: () => ({
    "--px-edge-gold-keys": edge(P.goldHi, { pressure: 0.9, seed: 16, ring: P.accent }),
    "--px-edge-gilt-keys": edge(P.goldHi, { pressure: 0.8, seed: 17, ring: P.accent }),
  }),
  // The chosen one of a set: a firm double line.
  select: () => ({
    "--px-edge-gold-select": edge(P.goldHi, { pressure: 1, seed: 11, double: true }),
  }),
  // Ready, connected: the green of the pre-game room.
  good: () => ({
    "--px-hatch-good": shading(
      [{ color: "#3f9a68", pressure: 0.36, angle: -34, length: 24, firm: 0.5 }],
      { seed: 10 },
    ),
    "--px-burnish-good": shading(
      [
        { color: "#174a34", pressure: 0.4, angle: 27, length: 26, broad: 0.8, firm: 0 },
        { color: "#2c7a52", pressure: 0.55, angle: -56, length: 36, broad: 0.8, firm: 0 },
      ],
      { size: 96, seed: 14, tooth: 0.5, ground: "#215a3c" },
    ),
    "--px-good-light": corner("#b9f3c8", 0, 0, 5, 0.34),
    "--px-good-shade": corner("#0a2418", 1, 1, 6),
    "--px-edge-good": edge("#84d49f", { pressure: 0.6, seed: 6 }),
    "--px-halo-good": halo(P.good, { seed: 2, size: 34, inner: 0.3, pressure: 0.75 }),
  }),
  // A tile picked from a set: pencil pressed down its left side under the pointer and when chosen, and the chosen one's lit box.
  pick: () => ({
    "--px-lift-lilac": strip("#9a93ee", {
      side: "left",
      depth: 74,
      span: 97,
      pressure: 0.34,
      seed: 8,
      length: 17,
      crowd: 1.6,
      broken: 0.6,
    }),
    "--px-lift-gold": strip(P.gold, {
      side: "left",
      depth: 60,
      span: 80,
      pressure: 0.4,
      seed: 6,
      length: 16,
      crowd: 1.6,
    }),
    "--px-edge-gold-chosen": edge(P.goldHi, { pressure: 1, seed: 19, double: true, halo: P.gold }),
  }),
  // A quiet frame for a wide panel.
  frame: () => ({
    "--px-frame-gold-soft": edge(P.gold, { pressure: 0.2, seed: 10, span: 300, rise: 230 }),
  }),
  // A dark pencil worked under a column of small text, so the page's colour stays out of it.
  shade: () => ({
    "--px-shade": shading(
      [
        { color: "#0b0a22", pressure: 0.62, angle: 22, length: 60, broad: 1.5, firm: 0.1 },
        { color: P.night, pressure: 0.3, angle: -48, length: 50, broad: 1.3, firm: 0.15 },
      ],
      { size: 180, seed: 33, tooth: 0.3 },
    ),
  }),
  // Rules under the rows of a list, each drawn again so a list is not one line repeated.
  rows: () =>
    numbered(
      "--px-row",
      [0, 1, 2, 3, 4, 5].map((i) =>
        ruleEdge("#b8a472", "bottom", {
          pressure: 0.06 + (i % 3) * 0.04,
          seed: 30 + i * 5,
          span: 250 + i * 47,
        }),
      ),
    ),
  // Scribbled discs as masks: give the element a background colour.
  blobs: () =>
    numbered(
      "--px-blob",
      three((s) => disc("#000", { seed: s, lit: "#000", soft: 0.8 })),
    ),
  // Round buttons: the ring at rest and under the pointer.
  rings: () => ({
    ...numbered(
      "--px-ring",
      three((s) => ring(P.gold, { seed: s, pressure: 0.75, wobble: 0.9 })),
    ),
    ...numbered(
      "--px-ring-hi",
      three((s) => ring(P.goldHi, { seed: s, pressure: 1, wobble: 0.9 })),
    ),
  }),
  // Cast shadows under cards laid on the page.
  shadows: () =>
    numbered(
      "--px-shadow",
      three((s) => shadow(s)),
    ),
});
