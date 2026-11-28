/**
 * The reference kit: what a piece's `reference` function is handed to build its full-colour
 * picture and its hint layers. Everything returns SVG strings in art units. See README.md.
 */
import type { Scheme } from "../src/palette.ts";
import { flatten, taperOutline } from "../src/pencil.ts";

export type Pt = readonly [number, number];
type Rgb = readonly [number, number, number];

/** What `reference` returns: SVG bodies (no `<svg>` wrapper), all in the same art box. */
export type Reference = {
  /** The full-colour picture: no outlines, natural local colour, light and shadow. */
  readonly picture: string;
  /** Where the eye goes: white = small exact strokes, nothing = big loose ones. `k.focus`, `k.mark`. */
  readonly salience?: string;
  /** Which way strokes run where the form has a direction. `k.dir`, `k.flow`, `k.around`, `k.rays`. */
  readonly direction?: string;
  /** Edges that must stay exact (an eye, a blade, a flame tip): white. `k.mark`. */
  readonly crisp?: string;
  /**
   * Small lights that sit on top of everything: stars, sparks, glints. Each separate shape here is
   * laid last as one clean dab of its own colour. Draw them here and not in `picture`, or the big
   * brushes smear them into the background first.
   */
  readonly specks?: string;
  /**
   * Vertical band [top, bottom] of the painting that must stay visible in the art window.
   * Default: the piece's own `focus`. Set it when the reference is composed differently from
   * the drawn art (the Great Works, whose drawn art used a wide box).
   */
  readonly focus?: readonly [number, number];
};

// ---------------------------------------------------------------------------
// Colour
// ---------------------------------------------------------------------------

const rgb = (c: string): Rgb => [
  parseInt(c.slice(1, 3), 16),
  parseInt(c.slice(3, 5), 16),
  parseInt(c.slice(5, 7), 16),
];
const hex = (c: Rgb) =>
  "#" +
  c
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const mulRgb = (a: Rgb, b: Rgb): Rgb => [
  (a[0] * b[0]) / 255,
  (a[1] * b[1]) / 255,
  (a[2] * b[2]) / 255,
];
const WHITE: Rgb = [255, 255, 255];

/** A colour between two. */
export const mix = (a: string, b: string, t: number) => hex(mixRgb(rgb(a), rgb(b), t));

const toHsl = ([r, g, b]: Rgb) => {
  const [x, y, z] = [r / 255, g / 255, b / 255];
  const max = Math.max(x, y, z);
  const min = Math.min(x, y, z);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l] as const;
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === x ? ((y - z) / d + 6) % 6 : max === y ? (z - x) / d + 2 : (x - y) / d + 4;
  return [h * 60, s, l] as const;
};
const fromHsl = (h: number, s: number, l: number): Rgb => {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    hp < 1
      ? [c, x, 0]
      : hp < 2
        ? [x, c, 0]
        : hp < 3
          ? [0, c, x]
          : hp < 4
            ? [0, x, c]
            : hp < 5
              ? [x, 0, c]
              : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
};

/** Turn a colour's hue by `deg`, and scale its saturation and lightness. */
export const shift = (c: string, deg: number, sat = 1, light = 1) => {
  const [h, s, l] = toHsl(rgb(c));
  return hex(fromHsl(h + deg, Math.min(1, s * sat), Math.min(1, l * light)));
};

/**
 * Natural local colours, shared by every piece so that wax is the same wax on every card.
 * These are the colours of things in white light: never use them raw, pass them through
 * `k.tone` (or `k.shaded` / `k.ball`), which lights them with the suit.
 */
export const LOCAL = {
  flameCore: "#FFF6D0",
  flame: "#FFC24A",
  flameEdge: "#F4741F",
  ember: "#E2452A",
  wax: "#F1E4C4",
  bone: "#E8DCC0",
  parchment: "#E9D7A8",
  linen: "#D9D2C2",
  wood: "#8E5B34",
  darkWood: "#5A3A24",
  bark: "#6B4B36",
  brass: "#D8A23C",
  gold: "#F0C24E",
  copper: "#C4703E",
  iron: "#70757F",
  silver: "#C5CED8",
  stone: "#8E8B85",
  slate: "#5C6470",
  chalk: "#EDEAE0",
  salt: "#F3F1EA",
  ash: "#A39C94",
  earth: "#7A5A3C",
  sand: "#D6BE8C",
  leaf: "#5F9E42",
  moss: "#6F8E3A",
  dryLeaf: "#C08A3A",
  thorn: "#7C6A3E",
  berry: "#B22C4A",
  water: "#2E93A8",
  deepWater: "#1C5E80",
  foam: "#EAF7F2",
  ice: "#CFE8F0",
  glass: "#A6D3DC",
  moon: "#F5F0D8",
  star: "#FFF7DC",
  skin: "#DDAA88",
  crimson: "#A8323A",
  wine: "#7A2740",
  saffron: "#E3A22E",
  indigo: "#3E44A0",
  azure: "#3F7FD0",
  violet: "#7C4FC0",
  rose: "#D9799A",
  sage: "#8FA98A",
  sailcloth: "#E6DDC8",
  rope: "#B49A6A",
  rust: "#A4502A",
  ink: "#23202C",
} as const;

/**
 * The suit's own colours for painting: `tint` is the suit's hue at full strength (what shadows
 * and backgrounds lean to), `deep` its darkest painted tone. Majors are midnight blue under gold
 * light, Great Works oxblood under gold light.
 */
const SUIT_PAINT: Readonly<
  Record<Scheme["pattern"], { tint: string; deep: string; hue: readonly [number, number] }>
> = {
  ember: { tint: "#C8481E", deep: "#2B0E08", hue: [-22, 16] },
  tide: { tint: "#1D8F92", deep: "#06222C", hue: [-26, 30] },
  root: { tint: "#5F8C2A", deep: "#101F0B", hue: [-28, 34] },
  veil: { tint: "#7A4CC6", deep: "#190D2E", hue: [-30, 32] },
  major: { tint: "#3340A8", deep: "#0C0E2C", hue: [-30, 8] },
  greatWork: { tint: "#A62C48", deep: "#22070F", hue: [-22, 20] },
};

/** A local colour under the suit's light: from the glint down to the deepest shadow. */
export type Tone = {
  readonly glint: string;
  readonly lit: string;
  readonly mid: string;
  readonly shadow: string;
  readonly deep: string;
};

type Stop = readonly [offset: number, color: string, opacity?: number];

const n = (v: number) => Math.round(v * 100) / 100;

export type RefKit = ReturnType<typeof makeKit>;

/** The painted picture covers the 160×240 art box plus this much on the left and the right. */
export const BLEED = 40;
export const VIEW = { x: -BLEED, y: 0, w: 160 + BLEED * 2, h: 240 } as const;

export const makeKit = (scheme: Scheme, seed: number) => {
  const suit = SUIT_PAINT[scheme.pattern];
  const L = rgb(scheme.light);
  const T = rgb(suit.tint);
  const D = rgb(suit.deep);
  const softLight = mixRgb(L, WHITE, 0.5);
  const ground = mix(suit.deep, scheme.body, 0.5);
  let ids = 0;
  const defs: string[] = [];
  let state = seed >>> 0 || 1;
  const rnd = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };

  const stopsOf = (stops: ReadonlyArray<Stop>) =>
    stops
      .map(
        ([o, c, a]) =>
          `<stop offset="${n(o)}" stop-color="${c}"${a === undefined ? "" : ` stop-opacity="${n(a)}"`}/>`,
      )
      .join("");

  /** Linear gradient paint from one point to another. */
  const lin = (from: Pt, to: Pt, stops: ReadonlyArray<Stop>) => {
    const id = `g${ids++}`;
    defs.push(
      `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(from[0])}" y1="${n(from[1])}" x2="${n(to[0])}" y2="${n(to[1])}">${stopsOf(stops)}</linearGradient>`,
    );
    return `url(#${id})`;
  };

  /** Radial gradient paint: `at` is the centre, `hot` (optional) where the first stop sits. */
  const rad = (at: Pt, r: number, stops: ReadonlyArray<Stop>, hot: Pt = at) => {
    const id = `g${ids++}`;
    defs.push(
      `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${n(at[0])}" cy="${n(at[1])}" r="${n(r)}" fx="${n(hot[0])}" fy="${n(hot[1])}">${stopsOf(stops)}</radialGradient>`,
    );
    return `url(#${id})`;
  };

  /**
   * Light a local colour with the suit. `lit` keeps the thing's own colour (wax stays cream on a
   * purple card), `mid` leans to the suit, `shadow` and `deep` belong to the suit almost
   * entirely: that is what keeps a colourful picture primarily purple, red, teal or green.
   */
  const tone = (local: string): Tone => {
    const c = rgb(local);
    const lit = mixRgb(mulRgb(c, softLight), L, 0.06);
    const mid = mixRgb(mixRgb(c, T, 0.24), D, 0.3);
    const shadow = mixRgb(mulRgb(c, mixRgb(T, WHITE, 0.25)), D, 0.58);
    return {
      glint: hex(mixRgb(lit, mixRgb(L, WHITE, 0.6), 0.62)),
      lit: hex(lit),
      mid: hex(mid),
      shadow: hex(shadow),
      deep: hex(mixRgb(shadow, D, 0.6)),
    };
  };
  const toneOf = (c: string | Tone) => (typeof c === "string" ? tone(c) : c);

  /**
   * As `tone`, for pale things (bone, salt, chalk, linen, white cloth, the moon as an object):
   * their shadows stay a clear step lighter than the suit's dark, so a white robe in shadow is
   * still a white robe and never sinks into a night sky. `shadow` is a tinted half-tone of the
   * local colour, `deep` about where `tone` puts `mid`. `keep` (0..1, default 1) is how far
   * from `tone` to go: 0 is `tone` itself.
   */
  const pale = (local: string, keep = 1): Tone => {
    const c = rgb(local);
    const base = tone(local);
    const shadow = mixRgb(mulRgb(c, mixRgb(T, WHITE, 0.5)), D, 0.22);
    const to = (a: string, b: Rgb) => hex(mixRgb(rgb(a), b, keep));
    return {
      glint: base.glint,
      lit: base.lit,
      mid: to(base.mid, mixRgb(mixRgb(c, T, 0.16), D, 0.1)),
      shadow: to(base.shadow, shadow),
      deep: to(base.deep, mixRgb(shadow, D, 0.4)),
    };
  };

  /**
   * Skin under any suit's light. `tone` multiplies by the light's colour, which under the gold of
   * majors and Great Works turns skin yellow and its shadows olive. Here the lights stay the
   * skin's own colour with a breath of warmth, and the shadows pass through a rose-brown before
   * they lean to the suit.
   */
  const skin = (local: string = LOCAL.skin): Tone => {
    const c = rgb(local);
    const shadow = mixRgb(mixRgb(mulRgb(c, [176, 122, 118]), T, 0.28), D, 0.24);
    return {
      glint: hex(mixRgb(c, [255, 240, 228], 0.6)),
      lit: hex(mixRgb(c, [255, 236, 224], 0.08)),
      mid: hex(mixRgb(mulRgb(c, [232, 196, 188]), T, 0.12)),
      shadow: hex(shadow),
      deep: hex(mixRgb(shadow, D, 0.5)),
    };
  };

  /** Paint for a form turning from the light: lit at `from`, shadow at `to`. */
  const shaded = (local: string | Tone, from: Pt, to: Pt) => {
    const t = toneOf(local);
    return lin(from, to, [
      [0, t.lit],
      [0.5, t.mid],
      [1, t.shadow],
    ]);
  };

  /** Paint for a round form: glint at `hot`, falling to shadow at the rim of radius `r` round `at`. */
  const ball = (
    local: string | Tone,
    at: Pt,
    r: number,
    hot: Pt = [at[0] - r * 0.35, at[1] - r * 0.4],
  ) => {
    const t = toneOf(local);
    return rad(
      at,
      r,
      [
        [0, t.glint],
        [0.22, t.lit],
        [0.62, t.mid],
        [1, t.shadow],
      ],
      hot,
    );
  };

  const fill = (d: string, paint: string, opacity = 1) =>
    `<path d="${d}" fill="${paint}"${opacity < 1 ? ` opacity="${n(opacity)}"` : ""}/>`;

  /** A stroked path: for thin things that are not worth an outline shape (a wick, a mast, a ray). */
  const line = (d: string, paint: string, width: number, opacity = 1) =>
    `<path d="${d}" fill="none" stroke="${paint}" stroke-width="${n(width)}" stroke-linecap="round" stroke-linejoin="round"${opacity < 1 ? ` opacity="${n(opacity)}"` : ""}/>`;

  /** Blur a group: soft shadows, haze, anything out of focus. */
  const soft = (svg: string, sigma: number) => {
    const id = `b${ids++}`;
    defs.push(
      `<filter id="${id}" filterUnits="userSpaceOnUse" x="${VIEW.x - 60}" y="${VIEW.y - 60}" width="${VIEW.w + 120}" height="${VIEW.h + 120}"><feGaussianBlur stdDeviation="${n(sigma)}"/></filter>`,
    );
    return `<g filter="url(#${id})">${svg}</g>`;
  };

  /** Keep `svg` inside the shape `d`: shading that must not leave its body. */
  const clip = (d: string, svg: string) => {
    const id = `c${ids++}`;
    defs.push(`<clipPath id="${id}"><path d="${d}"/></clipPath>`);
    return `<g clip-path="url(#${id})">${svg}</g>`;
  };

  /**
   * A pool of light with no edge. Light is added to what is under it (a screen blend), so a warm
   * glow on a cool ground brightens it instead of turning it to mud.
   */
  const glow = (cx: number, cy: number, r: number, color: string, opacity = 0.6) =>
    `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" style="mix-blend-mode:screen" fill="${rad(
      [cx, cy],
      r,
      [
        [0, color, opacity],
        [0.45, color, opacity * 0.42],
        [1, color, 0],
      ],
    )}"/>`;

  /** Suit colours for backgrounds, darkest to lightest. */
  const suitTones = {
    deep: suit.deep,
    dark: hex(mixRgb(D, T, 0.28)),
    mid: hex(mixRgb(D, T, 0.55)),
    bright: hex(mixRgb(T, L, 0.12)),
    haze: hex(mixRgb(T, L, 0.45)),
    /** The suit's neighbours on the colour wheel, for variety that stays in the family. */
    cool: shift(hex(mixRgb(D, T, 0.5)), suit.hue[0]),
    warm: shift(hex(mixRgb(D, T, 0.5)), suit.hue[1]),
  };

  /**
   * The standard background: the suit's dark at the top easing to its mid tone at `horizon`,
   * broken with soft patches of the neighbouring hues (so the big background strokes come out
   * in several colours of the same family), and an optional pool of light.
   */
  const sky = (
    o: {
      /** Where the lighter band sits (art y). Default 150. */
      readonly horizon?: number;
      /** 0..1: how light the whole background is. Default 0.5. */
      readonly lift?: number;
      /** Number of soft colour patches. Default 12. */
      readonly patches?: number;
      readonly glow?: {
        readonly at: Pt;
        readonly r: number;
        readonly color?: string;
        readonly strength?: number;
      };
    } = {},
  ) => {
    const lift = o.lift ?? 0.5;
    const horizon = o.horizon ?? 150;
    const top = hex(mixRgb(D, T, 0.12 + 0.3 * lift));
    const low = hex(mixRgb(D, T, 0.3 + 0.5 * lift));
    const foot = hex(mixRgb(D, T, 0.1 + 0.3 * lift));
    const hy = Math.max(0.05, Math.min(0.95, horizon / VIEW.h));
    let out = `<rect x="${VIEW.x}" y="${VIEW.y}" width="${VIEW.w}" height="${VIEW.h}" fill="${lin(
      [0, 0],
      [0, VIEW.h],
      [
        [0, top],
        [hy, low],
        [1, foot],
      ],
    )}"/>`;
    const choices = [
      suitTones.cool,
      suitTones.warm,
      suitTones.bright,
      suitTones.deep,
      suitTones.cool,
      suitTones.warm,
    ];
    let blobs = "";
    const count = o.patches ?? 12;
    for (let i = 0; i < count; i++) {
      const cx = VIEW.x + rnd() * VIEW.w;
      const cy = VIEW.y + rnd() * VIEW.h;
      const rx = 22 + rnd() * 34;
      const ry = 14 + rnd() * 26;
      const c = choices[Math.floor(rnd() * choices.length)]!;
      blobs += `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" transform="rotate(${n(rnd() * 180)} ${n(cx)} ${n(cy)})" fill="${c}" opacity="${n(0.22 + rnd() * 0.3 * (0.6 + lift))}"/>`;
    }
    out += soft(blobs, 9);
    if (o.glow) {
      const g = o.glow;
      out += glow(g.at[0], g.at[1], g.r, g.color ?? suitTones.haze, g.strength ?? 0.55);
    }
    return out;
  };

  // --- Hints -----------------------------------------------------------------

  /** Salience: a soft white ellipse, strongest at its centre. */
  const focus = (cx: number, cy: number, rx: number, ry: number, v = 1) => {
    const id = `g${ids++}`;
    defs.push(
      `<radialGradient id="${id}"><stop offset="0" stop-color="#fff" stop-opacity="${n(v)}"/><stop offset="0.55" stop-color="#fff" stop-opacity="${n(v * 0.8)}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`,
    );
    return `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#${id})"/>`;
  };

  /** Salience or crisp: a shape at strength `v` (optionally grown by a stroke of `grow` units). */
  const mark = (d: string, v = 1, grow = 0) =>
    `<path d="${d}" fill="#fff" opacity="${n(v)}"${grow > 0 ? ` stroke="#fff" stroke-width="${n(grow * 2)}" stroke-linejoin="round"` : ""}/>`;

  // The turn and flip of the `at` groups being built, so direction hints inside them come out in
  // card space: a stroke at `deg` inside the group lies at `turn + flip * deg` on the card.
  let turn = 0;
  let flip = 1;

  /**
   * Move, turn and scale a group: `translate(x y) rotate(deg) scale(scale)`, with `scale` a number
   * or `[sx, sy]` (a negative one mirrors). Use the same call in the picture and in every hint
   * layer, so they can never drift apart. Pass the content as a function wherever it holds
   * direction hints (`dir`, `flow`, `around`, `rays`): their angles are then given in the
   * group's own space and turn with it.
   */
  const at = (
    x: number,
    y: number,
    deg: number,
    scale: number | readonly [number, number],
    content: string | (() => string),
  ) => {
    const [sx, sy] = typeof scale === "number" ? [scale, scale] : scale;
    const before = [turn, flip] as const;
    turn += flip * deg;
    flip *= Math.sign(sx * sy) || 1;
    const svg = typeof content === "string" ? content : content();
    [turn, flip] = before;
    return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(deg)}) scale(${n(sx)} ${n(sy)})">${svg}</g>`;
  };

  /**
   * Path data for a stroke that changes width along `d`: `widths` are spread evenly along its
   * length (`[0.4, 2.4, 0.8]` starts fine, swells in the middle, ends fine). A brush mark, a blade
   * of grass, a hair, a ray, a fold: anything a constant-width `line` would make look ruled. Use
   * it with `fill`, or with `mark` for the hint layers.
   */
  const taperPath = (d: string, widths: number | ReadonlyArray<number>) => {
    const ws =
      typeof widths === "number"
        ? [widths, widths]
        : widths.length === 1
          ? [widths[0]!, widths[0]!]
          : widths;
    const width = (t: number) => {
      const f = Math.min(ws.length - 1.0001, Math.max(0, t * (ws.length - 1)));
      const i = Math.floor(f);
      return ws[i]! + (ws[i + 1]! - ws[i]!) * (f - i);
    };
    return flatten(d, 2)
      .map((pts) => taperOutline(pts, width))
      .join("");
  };

  /** A tapered stroke along `d`, filled: see `taperPath`. */
  const taper = (d: string, widths: number | ReadonlyArray<number>, paint: string, opacity = 1) =>
    fill(taperPath(d, widths), paint, opacity);

  const dirColor = (local: number) => {
    const deg = turn + flip * local;
    const a = (deg * Math.PI) / 90;
    return `rgb(${Math.round(127.5 + 127.5 * Math.cos(a))},${Math.round(127.5 + 127.5 * Math.sin(a))},255)`;
  };

  /**
   * Direction: strokes inside `d` run at `deg` (degrees from horizontal, y down, as in the pen:
   * 0 is —, -58 is /, 45 is \, 90 is |).
   */
  const dir = (d: string, deg: number, strength = 1) =>
    `<path d="${d}" fill="${dirColor(deg)}"${strength < 1 ? ` opacity="${n(strength)}"` : ""}/>`;

  /** Direction: strokes follow the polyline `pts` within `width` of it (hair, cloth folds, waves). */
  const flow = (pts: ReadonlyArray<Pt>, width: number, strength = 1) => {
    let out = "";
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i]!, pts[i + 1]!];
      const deg = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
      out += `<path d="M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}" stroke="${dirColor(deg)}" stroke-width="${n(width)}" stroke-linecap="round" fill="none"${strength < 1 ? ` opacity="${n(strength)}"` : ""}/>`;
    }
    return out;
  };

  const wedges = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    turn: number,
    strength: number,
  ) => {
    let out = "";
    const N = 40;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2;
      const a1 = ((i + 1.08) / N) * Math.PI * 2;
      const am = (a0 + a1) / 2;
      const deg = (Math.atan2(Math.sin(am) * ry, Math.cos(am) * rx) * 180) / Math.PI + turn;
      out += `<path d="M${n(cx)} ${n(cy)}L${n(cx + Math.cos(a0) * rx)} ${n(cy + Math.sin(a0) * ry)}L${n(cx + Math.cos(a1) * rx)} ${n(cy + Math.sin(a1) * ry)}Z" fill="${dirColor(deg)}"${strength < 1 ? ` opacity="${n(strength)}"` : ""}/>`;
    }
    return out;
  };

  /** Direction: strokes circle the point (a halo, a round form, ripples). */
  const around = (cx: number, cy: number, rx: number, ry = rx, strength = 1) =>
    wedges(cx, cy, rx, ry, 90, strength);

  /** Direction: strokes run out from the point (rays, a burst, petals). */
  const rays = (cx: number, cy: number, rx: number, ry = rx, strength = 1) =>
    wedges(cx, cy, rx, ry, 0, strength);

  return {
    scheme,
    /** The rectangle the picture must cover, in art units: the art box plus the bleed. */
    view: VIEW,
    /** The colour of the key light, and of the lightest lights. */
    light: scheme.light,
    /** The suit's hue at full strength. */
    tint: suit.tint,
    /** The toned ground the painter starts from. */
    ground,
    suit: suitTones,
    /** Natural local colours (`LOCAL`): light them with `tone`, `shaded` or `ball`. */
    local: LOCAL,
    rnd,
    mix,
    shift,
    tone,
    pale,
    skin,
    at,
    taperPath,
    taper,
    lin,
    rad,
    shaded,
    ball,
    fill,
    line,
    soft,
    clip,
    glow,
    sky,
    focus,
    mark,
    dir,
    flow,
    around,
    rays,
    /** Gradient, filter and clip definitions made so far (the painter adds them to every layer). */
    defs: () => defs.join(""),
  };
};
