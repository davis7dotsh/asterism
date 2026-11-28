import type { CardSize } from "./look.ts";
import { PALETTE, type Scheme } from "./palette.ts";
import {
  type Density,
  type Pt,
  bounds,
  edgeDistance,
  ellipsePoly,
  flatten,
  handLine,
  hashStr,
  hatch,
  makeRng,
  mix,
  taperOutline,
  topEdge,
  wobble,
} from "./pencil.ts";

export type { Pt } from "./pencil.ts";

/**
 * Drawing context for the art: a box of coloured pencils on dark paper. Every piece is drawn in a
 * 160×240 box with its subject inside the safe zone y 20..220.
 *
 * Nothing here is a flat fill or a plotted line at medium and large. Fills are a light wash with
 * directional strokes laid over it (they stop short of the outline or overshoot it a hair, and
 * each shape is hatched at its own slight angle unless you give one), lines follow the pressure
 * on the pencil (they swell, thin, taper and skip), glows are haloes of short strokes. Marks are seeded from the piece and
 * the path data, so a card renders the same every time. At tiny size everything falls back to
 * flat shapes and plain strokes, and fine lines, hatching and background stars are dropped, so
 * pieces read as clean silhouettes on the mat.
 *
 * The renderer draws a piece inside a group with `fill="none"`, so the pen's stroked marks carry
 * no fill attribute. Raw elements a piece writes itself must set their own `fill`.
 *
 * Angles are degrees from horizontal with y down: 0 is `—`, -58 is `/` (the default hand), 45 is `\`.
 * Pressure runs 0..1: 0.25 is a veil with the paper showing between strokes, 0.7 a firm lay with
 * the strokes still showing, 1 (from `pencil`) is burnished: opaque, strokes fused, no paper.
 * Keep burnish for the focal point and small bright accents.
 */
export type Pen = ReturnType<typeof makePen>;

export const ART_W = 160;
export const ART_H = 240;

const WEIGHTS: Record<CardSize, { k: number; m: number; f: number; h: number }> = {
  tiny: { k: 5, m: 3.4, f: 0, h: 0 },
  medium: { k: 2.2, m: 1.45, f: 0.85, h: 0.6 },
  large: { k: 1.9, m: 1.2, f: 0.65, h: 0.45 },
};

/**
 * Stroke pitch, how far stroke ends stray from an outline, line wobble and output precision, per
 * size. Medium is drawn at 100 to 190px wide, so its strokes are coarser and in whole units.
 */
const HAND = {
  medium: { gap: 3.2, edge: 0.9, wob: 0.28, digits: 0 },
  large: { gap: 1.9, edge: 0.7, wob: 0.3, digits: 1 },
} as const;

/**
 * A tone ramp is laid in passes, lightest first: fine, faint strokes that reach right to the
 * faint end, then wider and firmer ones kept nearer and nearer the full end. So the tone thins
 * out in weight as well as in number of strokes, the way pressure eases off a pencil.
 */
const TIERS = {
  medium: [
    { power: 0.7, cover: 0.5, alpha: 0.75, turn: 0 },
    { power: 1.9, cover: 0.84, alpha: 1.15, turn: 7 },
  ],
  large: [
    { power: 0.55, cover: 0.42, alpha: 0.62, turn: 0 },
    { power: 1.05, cover: 0.68, alpha: 0.9, turn: 8 },
    { power: 2.3, cover: 0.95, alpha: 1.2, turn: -6 },
  ],
} as const;

/** The default stroke direction: a right hand's `/`. */
export const HAND_ANGLE = -58;

/** A tone ramp: where the pencil presses and where it lifts off. Stroke density, not a gradient. */
export type Fade =
  /** Full pressure at `from`, thinning to nothing at `to`. */
  | { readonly from: Pt; readonly to: Pt }
  /** Full pressure within `hold` (a 0..1 share of `r`, default 0) of `at`, nothing beyond `r`. */
  | { readonly at: Pt; readonly r: number; readonly hold?: number }
  /** Full along the shape's own upper edge, thinning to nothing `top` units below it: waves, hills, folds. */
  | { readonly top: number }
  /** Full along the outline, thinning to nothing `rim` units inside it: turns a flat shape round. */
  | { readonly rim: number }
  /** Any density, 0..1, in art coordinates. */
  | Density;

export type PencilOptions = {
  /** Pencil colour. Default: the suit accent. */
  readonly color?: string;
  /** Stroke direction. Follow the form: along a fold, across a cylinder, flat on water. */
  readonly angle?: number;
  /** 0..1, light to burnished. Default 0.7. */
  readonly pressure?: number;
  /** Tone ramp. With a fade there is no wash, only strokes that thin out. */
  readonly fade?: Fade;
  /** Only where also inside this shape (path data): replaces a clip path. */
  readonly within?: string;
  /** A second pencil laid over the first at another angle: a colour, or its own options. */
  readonly over?: string | Omit<PencilOptions, "over" | "within">;
};

export type LineOptions = {
  /** Default: bone ink. */
  readonly color?: string;
  /** A pen weight (`k` key, `m` medium, `f` fine) or a width in art units. Default `m`. */
  readonly weight?: "k" | "m" | "f" | number;
  readonly opacity?: number;
  /** A second, finer and fainter pass beside the first, as when a contour is gone over (large only). */
  readonly restate?: boolean;
  /**
   * The line follows the pressure on the pencil: it swells, thins, tapers at its ends and skips
   * (see `line`). On by default for lines of `m` weight and up; pass `false` for one even weight.
   */
  readonly pressed?: boolean;
  /** The line thins to a point at its end, its start or both: flames, tails, hair, rays. */
  readonly taper?: "end" | "start" | "both";
  /** Dash lengths, as for `stroke-dasharray`: a dotted flight path, a stitched seam. */
  readonly dash?: string;
};

export type ShadeOptions = {
  /** Distance between strokes. Default 2.2. */
  readonly gap?: number;
  /** Default 45. */
  readonly angle?: number;
  /** Default: bone ink. */
  readonly color?: string;
  readonly opacity?: number;
  /** Stroke width. Default: the hatching weight. */
  readonly width?: number;
  readonly fade?: Fade;
  /** Only where also inside this shape (path data). */
  readonly within?: string;
};

const r2 = (v: number) => Math.round(v * 100) / 100;
const op = (o: number, kind = "") => (o < 1 ? ` ${kind}opacity="${r2(o)}"` : "");

const densityOf = (f: Fade, d: string): Density => {
  if (typeof f === "function") return f;
  if ("top" in f) {
    const top = topEdge(flatten(d));
    return (x, y) => 1 - Math.min(1, Math.max(0, (y - top(x)) / f.top));
  }
  if ("rim" in f) {
    const dist = edgeDistance(flatten(d));
    return (x, y) => 1 - Math.min(1, dist(x, y) / f.rim);
  }
  if ("at" in f) {
    const { at, r, hold = 0 } = f;
    return (x, y) => {
      const t = Math.hypot(x - at[0], y - at[1]) / r;
      return t <= hold ? 1 : Math.max(0, 1 - (t - hold) / (1 - hold || 1));
    };
  }
  const [dx, dy] = [f.to[0] - f.from[0], f.to[1] - f.from[1]];
  const len2 = dx * dx + dy * dy || 1;
  return (x, y) =>
    1 - Math.min(1, Math.max(0, ((x - f.from[0]) * dx + (y - f.from[1]) * dy) / len2));
};

/**
 * How a pressure is split between the wash under the strokes and the strokes themselves. The
 * wash is always the lighter part, so the strokes and their direction show.
 *
 * - below 0.98: a thin wash, strokes with paper between them. See-through.
 * - `solid` (the old opaque fills, `afill(d)` and friends): an opaque lay in a deeper tone of
 *   the colour with full-colour strokes over it. It hides what is behind it, and the deeper tone
 *   between the strokes reads as the paper coming through.
 * - 0.98 and up when asked for by `pencil`: burnished. Opaque, strokes fused, almost no paper.
 */
const lay = (pressure: number, solid: boolean) => {
  const o = Math.min(1, Math.max(0, pressure));
  if (solid) return { base: 1, deep: 0.34, cover: 0.7, strokes: 1 };
  if (o >= 0.98) return { base: 1, deep: 0.07, cover: 0.9, strokes: 1 };
  return {
    base: o * (0.2 + 0.26 * o),
    deep: 0,
    cover: 0.56 + 0.3 * o,
    strokes: Math.min(1, o * 1.12),
  };
};

/**
 * `seed` picks the hand's marks (the renderer passes the card's art id); `uid` only prefixes ids,
 * so the same card drawn twice on one page gets the same strokes.
 */
export const makePen = (size: CardSize, scheme: Scheme, uid: string, seed = uid) => {
  const w = WEIGHTS[size];
  const accent = scheme.accent;
  const light = scheme.light;
  const ink = PALETTE.ink;
  const tiny = size === "tiny";
  const large = size === "large";
  const hand = HAND[large ? "large" : "medium"];
  const seed0 = hashStr(seed);
  const rngFor = (d: string, salt = 0) => makeRng(hashStr(d, seed0) + salt);
  // Clip paths for `within` washes, one per distinct shape, handed to the renderer by `defs()`.
  const clips = new Map<string, string>();

  const flat = (d: string, color: string, opacity = 1) =>
    `<path fill="${color}"${op(opacity, "fill-")} d="${d}"/>`;
  const marks = (d: string, color: string, width: number, opacity: number) =>
    d === ""
      ? ""
      : `<path stroke="${color}" stroke-width="${r2(width)}" stroke-linecap="round"${op(opacity, "stroke-")} d="${d}"/>`;
  /** A flat shape clipped to `within`, when given. */
  /**
   * Tiny only: a tone ramp as one plain gradient. No stroke survives at 72px, but the ramp still
   * has to separate one layer from the next (a crest from the trough behind it), so the cheap
   * version keeps its tones. Ramps that are not a line or a circle fall back to an even tone.
   */
  const ramps: string[] = [];
  const tinyRamp = (d: string, color: string, pressure: number, fade: Fade) => {
    const id = `${uid}-pr${ramps.length}`;
    const stops = `<stop offset="0" stop-color="${color}" stop-opacity="${r2(pressure)}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/>`;
    const n = (v: number) => Math.round(v * 10) / 10;
    if (typeof fade === "function" || "rim" in fade) return flat(d, color, pressure * 0.5);
    if ("at" in fade)
      ramps.push(
        `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${n(fade.at[0])}" cy="${n(fade.at[1])}" r="${n(fade.r)}">${stops}</radialGradient>`,
      );
    else {
      const top = "top" in fade ? bounds(flatten(d))[1] : 0;
      const [from, to] =
        "top" in fade
          ? ([
              [0, top],
              [0, top + fade.top * 1.4],
            ] as const)
          : [fade.from, fade.to];
      ramps.push(
        `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(from[0])}" y1="${n(from[1])}" x2="${n(to[0])}" y2="${n(to[1])}">${stops}</linearGradient>`,
      );
    }
    return `<path fill="url(#${id})" d="${d}"/>`;
  };
  const clipped = (shape: string, within: string | undefined) => {
    if (within === undefined) return shape;
    const id = clips.get(within) ?? `${uid}-pc${clips.size}`;
    clips.set(within, id);
    return `<g clip-path="url(#${id})">${shape}</g>`;
  };

  /** Strokes only, inside `d`. */
  const strokes = (
    d: string,
    color: string,
    o: {
      angle: number;
      alpha: number;
      cover: number;
      gap?: number;
      density?: Density;
      salt?: number;
      edge?: number;
      jitter?: number;
      within?: string;
    },
  ) => {
    const gap = o.gap ?? hand.gap;
    const polys = flatten(d);
    // In a tone ramp a stroke is tried in pieces about a fifth of the shape long: short enough
    // to thin out evenly, long enough not to break into dashes.
    const [x0, y0, x1, y1] = bounds(polys);
    const piece = Math.max(7, Math.hypot(x1 - x0, y1 - y0) * 0.2);
    return marks(
      hatch(polys, rngFor(d, o.salt ?? 1), {
        angle: o.angle,
        gap,
        edge: o.edge ?? hand.edge,
        cap: gap * o.cover * 0.42,
        digits: hand.digits,
        ...(o.density ? { density: o.density, piece } : {}),
        ...(o.jitter !== undefined ? { jitter: o.jitter } : {}),
        ...(o.within !== undefined ? { within: flatten(o.within) } : {}),
      }),
      color,
      gap * o.cover,
      o.alpha,
    );
  };

  /**
   * The hand's direction for a shape with none given: the default `/`, turned up to 20 degrees
   * either way by the shape itself, so neighbouring shapes hatch differently and separate.
   */
  const ownAngle = (d: string) => HAND_ANGLE + ((hashStr(d, seed0) % 41) - 20);

  const pencilLayer = (
    d: string,
    o: Omit<PencilOptions, "over" | "within">,
    second: boolean,
    within: string | undefined,
    solid = false,
  ) => {
    const { color = accent, pressure = second ? 0.45 : 0.7, fade } = o;
    const angle = o.angle ?? ownAngle(d) + (second ? 64 : 0);
    if (tiny)
      return clipped(
        fade
          ? tinyRamp(d, color, pressure, fade)
          : flat(d, color, second ? pressure * 0.6 : pressure),
        within,
      );
    // A detail too small to hold strokes (a gem, a rivet, a spark) is laid solid, and so is a
    // small heavy shape (a star, a pip): there would be no room for strokes to show.
    const [bx0, by0, bx1, by1] = bounds(flatten(d));
    const span = Math.max(bx1 - bx0, by1 - by0);
    if (!fade && span < hand.gap * (pressure >= 0.9 && !second ? 5 : 2.4))
      return clipped(flat(d, color, second ? pressure * 0.6 : pressure), within);
    const t = lay(pressure, solid && !second);
    const clip = within === undefined ? {} : { within };
    if (fade) {
      const density = densityOf(fade, d);
      return TIERS[large ? "large" : "medium"]
        .map((tier, i) =>
          strokes(d, color, {
            angle: angle + tier.turn,
            alpha: Math.min(1, pressure * tier.alpha),
            cover: tier.cover,
            density: (x, y) => Math.max(0, density(x, y)) ** tier.power,
            salt: 10 + i,
            ...clip,
          }),
        )
        .join("");
    }
    if (second)
      return strokes(d, color, {
        angle,
        alpha: Math.min(1, pressure / t.cover),
        cover: t.cover,
        salt: 3,
        ...clip,
      });
    return (
      clipped(
        flat(
          wobble(d, hand.wob * 0.7, rngFor(d)),
          t.deep > 0 ? mix(color, scheme.body, t.deep) : color,
          t.base,
        ),
        within,
      ) + strokes(d, color, { angle, alpha: t.strokes, cover: t.cover, ...clip })
    );
  };

  /**
   * Pencil fill: a wash of `color` with directional strokes over it. Set `angle` to follow the
   * form, `pressure` for how hard, `fade` for a tone ramp (instead of a gradient), `within` to
   * keep it inside another shape (instead of a clip path) and `over` for a second colour layered
   * on top (a cooler or darker pencil for shadow, a pale one for light).
   */
  const pencil = (d: string, o: PencilOptions = {}, solid = false) => {
    const { over, within, ...first } = o;
    return (
      pencilLayer(d, first, false, within, solid) +
      (over ? pencilLayer(d, typeof over === "string" ? { color: over } : over, true, within) : "")
    );
  };

  /**
   * A drawn line. At large it is a ribbon whose weight follows the pressure on the pencil: it
   * swells and thins along its length, tapers at open ends and skips here and there. At play
   * size (where that is under a pixel) a key line is one stroke gone over with a broken, heavier
   * pass. `restate` adds a fainter second line beside it, `taper` thins it to a point.
   */
  const line = (d: string, o: LineOptions = {}) => {
    const { color = ink, weight = "m", opacity = 1, restate = false, taper, dash } = o;
    const width = typeof weight === "number" ? weight : w[weight];
    const pressed = o.pressed ?? (dash === undefined && width >= w.m);
    if (width === 0) return "";
    const dashes = dash === undefined ? "" : ` stroke-dasharray="${dash}"`;
    if (tiny)
      return `<path stroke="${color}" stroke-width="${r2(taper ? width * 0.75 : width)}"${dashes}${op(opacity, "stroke-")} d="${d}"/>`;
    const drawn = wobble(d, hand.wob, rngFor(d));
    if (taper) {
      const thin = (t: number) => {
        const u = taper === "end" ? 1 - t : taper === "start" ? t : 1 - Math.abs(2 * t - 1);
        return width * (0.12 + 0.88 * Math.sqrt(Math.max(0, u)));
      };
      return flatten(drawn, 2.5)
        .map((pts) => flat(taperOutline(pts, thin), color, opacity))
        .join("");
    }
    const one = (dd: string, sw: number, o2: number, more = "") =>
      `<path stroke="${color}" stroke-width="${r2(sw)}" stroke-linecap="round" stroke-linejoin="round"${more}${op(o2, "stroke-")} d="${dd}"/>`;
    // The second pass of a restated line: finer, fainter, and a little off the first.
    const again = () => one(wobble(d, hand.wob * 2.6, rngFor(d, 7)), width * 0.36, opacity * 0.5);
    if (pressed && large) {
      const rnd = rngFor(d, 3);
      const ribbons = flatten(drawn, 3)
        .map((pts) => {
          const closed =
            pts.length > 3 &&
            Math.hypot(pts[0]![0] - pts.at(-1)![0], pts[0]![1] - pts.at(-1)![1]) < 0.1;
          return handLine(pts, width * 1.12, rnd, { closed });
        })
        .join("");
      return flat(ribbons, color, opacity) + (restate ? again() : "");
    }
    if (pressed && width >= w.k) {
      const rnd = rngFor(d, 3);
      const lift = [11, 4, 19, 7, 6, 3, 27, 9].map((v) => r2(v * (0.6 + rnd() * 0.8))).join(" ");
      return (
        one(drawn, width * 0.78, opacity) +
        one(drawn, width * 1.15, opacity * 0.95, ` stroke-dasharray="${lift}"`)
      );
    }
    return one(drawn, width, opacity, dashes) + (restate && large ? again() : "");
  };

  /**
   * A soft-edged patch of loose strokes, densest at the centre and thinning to nothing at the
   * rim of the ellipse: skies, mist, water, haloes. No outline, no wash.
   */
  const scumble = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    o: { readonly color?: string; readonly angle?: number; readonly pressure?: number } = {},
  ) => {
    const { color = accent, angle = HAND_ANGLE, pressure = 0.4 } = o;
    if (tiny)
      return (
        `<ellipse cx="${cx}" cy="${cy}" rx="${r2(rx * 0.8)}" ry="${r2(ry * 0.8)}" fill="${color}"${op(pressure * 0.3)}/>` +
        `<ellipse cx="${cx}" cy="${cy}" rx="${r2(rx * 0.45)}" ry="${r2(ry * 0.45)}" fill="${color}"${op(pressure * 0.45)}/>`
      );
    const key = `scumble${cx},${cy},${rx},${ry}`;
    const poly = [ellipsePoly(cx, cy, rx, ry)];
    const fall = (x: number, y: number) =>
      Math.max(0, 1 - Math.hypot((x - cx) / rx, (y - cy) / ry));
    const gap = hand.gap * 0.8;
    // The same passes as a tone ramp, in short strokes, so the patch has no edge at all.
    return TIERS[large ? "large" : "medium"]
      .map((tier, i) =>
        marks(
          hatch(poly, rngFor(key, i), {
            angle: angle + tier.turn * 1.6,
            gap,
            edge: 0,
            density: (x, y) => fall(x, y) ** tier.power * 1.7,
            maxLen: 20,
            piece: 7,
            digits: hand.digits,
          }),
          color,
          gap * (0.5 + tier.cover * 0.45),
          Math.min(1, pressure * tier.alpha * 0.85),
        ),
      )
      .join("");
  };

  /**
   * Light round a source. Under it, a very soft round scumble of the same pencil; over that,
   * short light strokes radiating from the source. They are closest, widest and firmest next to
   * it and get shorter-lived, finer and fainter outward until there are none: the halo has no
   * outer boundary and no stroke long or bright enough to read as a ray.
   */
  const halo = (cx: number, cy: number, r: number, pressure: number, color: string) => {
    const rnd = rngFor(`halo${cx},${cy},${r}`);
    const q = (v: number) => (hand.digits === 0 ? Math.round(v) : Math.round(v * 10) / 10);
    const poly = [ellipsePoly(cx, cy, r * 0.82, r * 0.82)];
    const fall = (x: number, y: number) => Math.max(0, 1 - Math.hypot(x - cx, y - cy) / (r * 0.82));
    // Two passes at large; at play size one coarser pass reads the same.
    const haze = [
      { angle: HAND_ANGLE, power: 1.3, alpha: 0.34 },
      { angle: HAND_ANGLE + 61, power: 2.2, alpha: 0.5 },
    ]
      .slice(large ? 0 : 1)
      .map((pass, i) =>
        marks(
          hatch(poly, rngFor(`haze${cx},${cy},${r}`, i), {
            angle: pass.angle,
            gap: hand.gap * (large ? 0.9 : 1.15),
            edge: 0,
            density: (x, y) => fall(x, y) ** pass.power * 2,
            maxLen: 11,
            piece: 5,
            digits: hand.digits,
          }),
          color,
          hand.gap * (large ? 0.62 : 0.8),
          Math.min(1, pressure * pass.alpha),
        ),
      )
      .join("");
    // A small light (a lantern, a spark) is the scumble alone: strokes would only bristle.
    if (r < 14) return haze;
    const bands = [
      { to: 0.34, width: 0.6, alpha: 1 },
      { to: 0.6, width: 0.44, alpha: 0.6 },
      { to: 1, width: 0.3, alpha: 0.3 },
    ];
    const paths = bands.map(() => "");
    const pitch = hand.gap;
    for (let ring = pitch * 0.7; ring < r * 0.84;) {
      const t = ring / (r * 0.84);
      const band = bands.findIndex((b) => t <= b.to);
      // Short and close together next to the source, a little longer and far apart further out.
      const len = pitch * (1.1 + 1.5 * t);
      const count = Math.max(9, Math.round((Math.PI * 2 * ring) / (pitch * (0.62 + 1.6 * t))));
      const turn = rnd() * Math.PI * 2;
      // The chance of a stroke falls away to nothing at the rim, so the edge is only a thinning.
      const chance = (1 - t) ** 1.7 * 1.25;
      for (let i = 0; i < count; i++) {
        if (rnd() > chance) continue;
        const a = turn + ((i + (rnd() - 0.5) * 0.8) / count) * Math.PI * 2;
        const lean = a + (rnd() - 0.5) * 0.36;
        const r0 = ring + (rnd() - 0.5) * len * 0.7;
        const l = len * (0.4 + rnd() * 1.1);
        const [x0, y0] = [q(cx + r0 * Math.cos(a)), q(cy + r0 * Math.sin(a))];
        const [dx, dy] = [
          Math.round((q(cx + r0 * Math.cos(a) + l * Math.cos(lean)) - x0) * 10) / 10,
          Math.round((q(cy + r0 * Math.sin(a) + l * Math.sin(lean)) - y0) * 10) / 10,
        ];
        if (dx !== 0 || dy !== 0) paths[band] += `M${x0} ${y0}l${dx}${dy < 0 ? "" : " "}${dy}`;
      }
      ring += len * (0.6 + 0.25 * t);
    }
    return (
      haze +
      bands
        .map((b, i) => marks(paths[i]!, color, pitch * b.width, Math.min(1, pressure * b.alpha)))
        .join("")
    );
  };

  return {
    size,
    tiny,
    accent,
    light,
    /** The scheme's dark body tint, as a colour. */
    body: scheme.body,
    ink,
    uid,
    id: (name: string) => `${uid}-${name}`,
    /** For the renderer: definitions the piece's pencil work refers to. Call after `draw`. */
    defs: () =>
      [...clips].map(([d, id]) => `<clipPath id="${id}"><path d="${d}"/></clipPath>`).join("") +
      ramps.join(""),
    /** Weight for one-off elements. */
    weight: (kind: "k" | "m" | "f") => w[kind],
    /** Mix two `#rrggbb` colours (`t` is the share of `b`): a shadow or highlight pencil for a base. */
    mix,

    // --- Lines -----------------------------------------------------------------------------
    /** Key outline: the silhouette. Drawn, then restated. */
    k: (d: string) => line(d, { weight: "k", restate: true }),
    /** Medium detail line. */
    m: (d: string) => line(d),
    /** Fine detail, dropped at tiny. */
    f: (d: string) => line(d, { weight: "f", opacity: 0.85 }),
    /** Hatching drawn by hand as explicit lines, dropped at tiny. Prefer `shade`. */
    h: (d: string) => line(d, { weight: w.h, opacity: 0.55 }),
    /** Accent line (suit tint or gold), key weight. */
    xk: (d: string) => line(d, { color: accent, weight: "k", restate: true }),
    /** Accent line, medium weight. */
    x: (d: string) => line(d, { color: accent }),
    /** Accent fine line, dropped at tiny. */
    xf: (d: string) => line(d, { color: accent, weight: "f" }),
    /** Pale highlight tint line, medium weight. */
    l: (d: string) => line(d, { color: light }),
    /** Pale highlight tint, fine, dropped at tiny. */
    lf: (d: string) => line(d, { color: light, weight: "f" }),
    line,

    // --- Fills -----------------------------------------------------------------------------
    pencil: (d: string, o: PencilOptions = {}) => pencil(d, o),
    /**
     * Bone ink pencil fill; `opacity` is the pressure. Like `afill` and `lfill`, at 0.9 and up
     * it is an opaque lay with its strokes showing, not a burnish: ask `pencil` for pressure 1
     * when you want that.
     */
    fill: (d: string, opacity = 1) => pencil(d, { color: ink, pressure: opacity }, opacity >= 0.9),
    /** Accent pencil fill; `opacity` is the pressure. */
    afill: (d: string, opacity = 1) => pencil(d, { pressure: opacity }, opacity >= 0.9),
    /** Pale highlight pencil fill; `opacity` is the pressure. */
    lfill: (d: string, opacity = 1) =>
      pencil(d, { color: light, pressure: opacity }, opacity >= 0.9),
    /**
     * Accent laid over the body tint as one opaque tone: for creatures drawn in several
     * overlapping parts. Its strokes sit on a shared grid, so the parts join with no seams.
     */
    ablend: (d: string, opacity: number) => {
      if (tiny) return flat(d, mix(scheme.body, accent, opacity));
      return (
        flat(d, mix(scheme.body, accent, opacity * 0.62)) +
        strokes(d, mix(scheme.body, accent, Math.min(1, opacity * 1.45)), {
          angle: HAND_ANGLE,
          alpha: 0.9,
          cover: 0.6,
          edge: 0.3,
          jitter: 0.08,
        })
      );
    },
    /**
     * Body: dark paper that occludes what is behind it, in the scheme's body tint or a dark
     * `color` of your own. At large a big dark shape gets a faint lay of a slightly lighter
     * pencil, so it is not a flat hole. Lay your colour over it.
     */
    dark: (d: string, color: string = scheme.body) => {
      if (!large) return flat(d, color);
      const [x0, y0, x1, y1] = bounds(flatten(d));
      return (
        flat(d, color) +
        (Math.max(x1 - x0, y1 - y0) < 22
          ? ""
          : strokes(d, mix(color, accent, 0.2), {
              angle: ownAngle(d),
              alpha: 0.55,
              cover: 0.34,
              gap: hand.gap * 2.5,
              salt: 4,
            }))
      );
    },
    /** Background star field: small pale dots, dropped at tiny. */
    stars: (d: string) => (tiny ? "" : flat(d, light, 0.7)),

    // --- Tone and light ----------------------------------------------------------------------
    scumble,
    /**
     * Glow: a pencil halo. Short light strokes radiate from the source over a very soft scumble,
     * densest and brightest next to it and thinning to nothing, with no outer edge. `opacity` is
     * its strength; `color` defaults to the accent. Draw it before the source itself. At tiny,
     * where no stroke survives, it is a soft bloom (the renderer's `${uid}-glow` for the accent).
     */
    glow: (cx: number, cy: number, r: number, opacity = 0.55, color: string = accent) =>
      tiny
        ? color === accent
          ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${uid}-glow)"${op(opacity)}/>`
          : scumble(cx, cy, r * 0.8, r * 0.8, { color, pressure: opacity })
        : halo(cx, cy, r, opacity, color),
    /**
     * Hatching with no wash: parallel strokes at `angle` inside `shape`, for shadow and form over
     * colour that is already laid. `fade` thins it out, `within` keeps it inside another shape.
     * (`box` is unused and kept for old callers.) Dropped at tiny.
     */
    shade: (
      shape: string,
      _box?: readonly [number, number, number, number],
      opts: ShadeOptions = {},
    ) => {
      if (tiny) return "";
      const { gap = 2.2, angle = 45, color = ink, opacity = 0.5, width = w.h, fade, within } = opts;
      return marks(
        hatch(flatten(shape), rngFor(shape, 5), {
          angle,
          gap,
          edge: hand.edge * 0.6,
          digits: hand.digits,
          ...(fade ? { density: densityOf(fade, shape) } : {}),
          ...(within !== undefined ? { within: flatten(within) } : {}),
        }),
        color,
        width,
        opacity,
      );
    },
  };
};

// ---------------------------------------------------------------------------
// Geometry helpers. All return path data strings.
// ---------------------------------------------------------------------------

const n = (v: number) => Math.round(v * 10) / 10;

export const circle = (cx: number, cy: number, r: number) =>
  `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`;

/** Arc on a circle from angle a0 to a1 (degrees, 0 = up, clockwise). */
export const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const p = (a: number) =>
    [cx + r * Math.sin((a * Math.PI) / 180), cy - r * Math.cos((a * Math.PI) / 180)] as const;
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  const sweep = a1 > a0 ? 1 : 0;
  return `M${n(x0)} ${n(y0)}A${n(r)} ${n(r)} 0 ${large} ${sweep} ${n(x1)} ${n(y1)}`;
};

/** Point on a circle (degrees, 0 = up, clockwise). */
export const polar = (cx: number, cy: number, r: number, a: number) =>
  [n(cx + r * Math.sin((a * Math.PI) / 180)), n(cy - r * Math.cos((a * Math.PI) / 180))] as const;

/** Four-pointed star. */
export const star4 = (cx: number, cy: number, r: number, waist = 0.22) => {
  const q = r * waist;
  return `M${n(cx)} ${n(cy - r)}Q${n(cx + q)} ${n(cy - q)} ${n(cx + r)} ${n(cy)}Q${n(cx + q)} ${n(cy + q)} ${n(cx)} ${n(cy + r)}Q${n(cx - q)} ${n(cy + q)} ${n(cx - r)} ${n(cy)}Q${n(cx - q)} ${n(cy - q)} ${n(cx)} ${n(cy - r)}Z`;
};

/** N-pointed star polygon. */
export const starN = (
  cx: number,
  cy: number,
  points: number,
  r: number,
  inner: number,
  rot = 0,
) => {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const [x, y] = polar(cx, cy, i % 2 === 0 ? r : inner, rot + (i * 180) / points);
    pts.push(`${x} ${y}`);
  }
  return `M${pts.join("L")}Z`;
};

/** Regular polygon. */
export const poly = (cx: number, cy: number, sides: number, r: number, rot = 0) => {
  const pts: string[] = [];
  for (let i = 0; i < sides; i++) {
    const [x, y] = polar(cx, cy, r, rot + (i * 360) / sides);
    pts.push(`${x} ${y}`);
  }
  return `M${pts.join("L")}Z`;
};

/** Rays from radius r0 to r1 around a centre. */
export const rays = (
  cx: number,
  cy: number,
  count: number,
  r0: number,
  r1: number,
  rot = 0,
  span = 360,
) => {
  let d = "";
  const step = span === 360 ? span / count : span / (count - 1);
  for (let i = 0; i < count; i++) {
    const a = rot + i * step;
    const [x0, y0] = polar(cx, cy, r0, a);
    const [x1, y1] = polar(cx, cy, r1, a);
    d += `M${x0} ${y0}L${x1} ${y1}`;
  }
  return d;
};

/** Horizontal hatch lines across a band, each line from xa to xb, inset by a per-line function. */
export const hatchBand = (
  y0: number,
  y1: number,
  gap: number,
  span: (y: number) => readonly [number, number] | null,
) => {
  let d = "";
  for (let y = y0; y <= y1; y += gap) {
    const s = span(y);
    if (s && s[1] - s[0] > 0.5) d += `M${n(s[0])} ${n(y)}H${n(s[1])}`;
  }
  return d;
};

/** Small scattered stars from a fixed list of [x, y, r]. Tiny dots stay, crosses for larger. */
export const starField = (pts: ReadonlyArray<readonly [number, number, number]>) =>
  pts.map(([x, y, r]) => (r >= 2 ? star4(x, y, r, 0.18) : circle(x, y, r))).join("");

/** Polyline through points. */
export const pl = (...pts: ReadonlyArray<readonly [number, number]>) =>
  "M" + pts.map(([x, y]) => `${n(x)} ${n(y)}`).join("L");

/** Crescent with its horns to the right, thick on the left. `flat` > 1 sets the inner curve (bigger = thicker). */
export const crescent = (cx: number, cy: number, r: number, flat = 1.5) =>
  `M${n(cx)} ${n(cy - r)}A${n(r)} ${n(r)} 0 0 0 ${n(cx)} ${n(cy + r)}A${n(r * flat)} ${n(r * flat)} 0 0 1 ${n(cx)} ${n(cy - r)}Z`;

/** Catmull-Rom sample through the given points. */
export const sample = (pts: ReadonlyArray<Pt>, per: number) => {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[Math.min(pts.length - 1, i + 2)]!;
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const c = (a: number, b: number, c2: number, d: number) =>
        0.5 *
        (2 * b +
          (-a + c2) * t +
          (2 * a - 5 * b + 4 * c2 - d) * t2 +
          (-a + 3 * b - 3 * c2 + d) * t3);
      out.push([c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]!);
  return out;
};

/** A tapering ribbon along `pts`, width from w0 to w1, plus belly chevrons. */
export const ribbon = (pts: ReadonlyArray<Pt>, w0: number, w1: number) => {
  const left: string[] = [];
  const right: string[] = [];
  const marks: string[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(pts.length - 1, i + 1)]!;
    const [x, y] = pts[i]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const tx = (b[0] - a[0]) / len;
    const ty = (b[1] - a[1]) / len;
    const w = w0 + ((w1 - w0) * i) / (pts.length - 1);
    left.push(`${n(x - ty * w)} ${n(y + tx * w)}`);
    right.push(`${n(x + ty * w)} ${n(y - tx * w)}`);
    if (i % 4 === 2 && w > 3)
      marks.push(
        `M${n(x - ty * w * 0.7 - tx * 2)} ${n(y + tx * w * 0.7 - ty * 2)}L${n(x + tx * 2)} ${n(y + ty * 2)}L${n(x + ty * w * 0.7 - tx * 2)} ${n(y - tx * w * 0.7 - ty * 2)}`,
      );
  }
  const rails = `M${left.join("L")}M${right.join("L")}`;
  return {
    outline: `M${left.join("L")}L${[...right].reverse().join("L")}Z`,
    rails,
    marks: marks.join(""),
  };
};
