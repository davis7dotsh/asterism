/**
 * Frame ornament: what grows round the art window, one design per suit plus majors and Great
 * Works. Each is drawn once for the left half of the card and mirrored, in the ground between the
 * rim and the window: a crest along the top edge beside the N port, and a strip down the side.
 */
import type { Scheme } from "./palette.ts";
import { PALETTE } from "./palette.ts";
import { circle, star4 } from "./pen.ts";
import { type Rng, mix, wobble } from "./pencil.ts";

const n1 = (v: number) => Math.round(v * 10) / 10;

/** Where the ornament may go: the crest's top line, and the side strip's top and foot. */
export type OrnamentArea = {
  readonly W: number;
  readonly H: number;
  readonly top: number;
  readonly side: readonly [number, number];
};

type Drawing = {
  /** Filled shapes in the rim's own colour. */
  readonly fill?: string;
  /** Lines in the rim's own colour. */
  readonly line?: string;
  /** Pale touches where the pencil pressed: fills, then lines. */
  readonly lit?: string;
  readonly litLine?: string;
  /** Anything with colours of its own (the Great Works' stones). */
  readonly extra?: string;
};

/** A tongue of flame standing on x,y. */
const flame = (x: number, y: number, h: number, w: number, lean = 0) =>
  `M${n1(x - w)} ${n1(y)}C${n1(x - w * 1.5)} ${n1(y - h * 0.42)} ${n1(x + lean - w * 0.1)} ${n1(y - h * 0.5)} ${n1(x + lean)} ${n1(y - h)}C${n1(x + lean + w * 0.5)} ${n1(y - h * 0.58)} ${n1(x + w * 1.5)} ${n1(y - h * 0.4)} ${n1(x + w)} ${n1(y)}Z`;

/** A leaf from x,y pointing along `a` degrees. */
const leaf = (x: number, y: number, a: number, len: number, w = 0.34) => {
  const [c, s] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
  const p = (u: number, v: number) =>
    `${n1(x + (u * c - v * s) * len)} ${n1(y + (u * s + v * c) * len)}`;
  return `M${p(0, 0)}C${p(0.25, -w)} ${p(0.7, -w)} ${p(1, 0)}C${p(0.7, w)} ${p(0.25, w)} ${p(0, 0)}Z`;
};

const crescent = (x: number, y: number, r: number) =>
  `M${n1(x + r * 0.5)} ${n1(y - r)}A${r} ${r} 0 1 0 ${n1(x + r * 0.5)} ${n1(y + r)}A${n1(r * 1.15)} ${n1(r * 1.15)} 0 0 1 ${n1(x + r * 0.5)} ${n1(y - r)}Z`;

const lozenge = (x: number, y: number, a: number, b: number) =>
  `M${n1(x)} ${n1(y - b)}L${n1(x + a)} ${n1(y)}L${n1(x)} ${n1(y + b)}L${n1(x - a)} ${n1(y)}Z`;

/** Evenly spaced stops from a to b, as many as fit at about `step` apart. */
const stops = (a: number, b: number, step: number) => {
  const n = Math.max(1, Math.round(Math.abs(b - a) / step));
  return Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 0.5)) / n);
};

const DESIGNS: Record<Scheme["pattern"], (a: OrnamentArea) => Drawing> = {
  // Ember: a hedge of flame along the top, and tongues licking up the sides from the hearth.
  ember: ({ top, side: [y0, y1] }) => {
    const y = top + 11;
    const row = [
      [14, 11, 3.2, -1],
      [23.5, 8, 2.7, 1.4],
      [32, 9.8, 2.9, -1],
      [41, 7.5, 2.6, 1.2],
      [49.5, 7.8, 2.5, -0.8],
      [58, 6, 2.2, 1],
      [66, 7, 2.1, -0.6],
      [73.5, 4.5, 1.8, 0.6],
    ] as const;
    const hearth = [
      [10.6, 15, 2.1, 0.9],
      [17.4, 18, 2.1, -1],
      [13.8, 30, 3.7, 1.7],
    ] as const;
    return {
      fill:
        row.map(([x, h, w, l]) => flame(x, y, h, w, l)).join("") +
        hearth.map(([x, h, w, l]) => flame(x, y1, h, w, l)).join(""),
      line: `M9.5 ${y + 1}H79`,
      lit:
        row.map(([x, h, w, l]) => flame(x, y - 0.4, h * 0.5, w * 0.45, l * 0.4)).join("") +
        hearth.map(([x, h, w, l]) => flame(x, y1 - 0.6, h * 0.55, w * 0.5, l * 0.5)).join("") +
        // Sparks, smaller as they rise.
        stops(y1 - 38, y0, 11)
          .map((v, i) => star4(i % 2 ? 11.4 : 15.2, v, Math.max(1.2, 2.4 - i * 0.3), 0.3))
          .join(""),
    };
  },
  // Tide: a running scroll of breakers, and bubbles rising through a double ripple.
  tide: ({ top, side: [y0, y1] }) => {
    const y = top + 11.5;
    const curl = (x: number, k: number) =>
      `M${n1(x)} ${y}C${n1(x + 2.5 * k)} ${n1(y - 9 * k)} ${n1(x + 11 * k)} ${n1(y - 11 * k)} ${n1(x + 11.5 * k)} ${n1(y - 5.2 * k)}C${n1(x + 11.6 * k)} ${n1(y - 1.6 * k)} ${n1(x + 7 * k)} ${n1(y - 1.8 * k)} ${n1(x + 7.6 * k)} ${n1(y - 5 * k)}`;
    const xs = [
      [10.5, 1.05],
      [23.5, 0.98],
      [35.5, 0.9],
      [46.5, 0.82],
      [57, 0.74],
      [66.5, 0.66],
    ] as const;
    const ripple = (x: number) => {
      let d = `M${x} ${n1(y0)}`;
      const n = Math.max(2, Math.round((y1 - y0) / 9));
      const h = (y1 - y0) / n;
      for (let i = 0; i < n; i++)
        d += `Q${n1(x + (i % 2 ? -3 : 3))} ${n1(y0 + h * (i + 0.5))} ${x} ${n1(y0 + h * (i + 1))}`;
      return d;
    };
    return {
      line: xs.map(([x, k]) => curl(x, k)).join("") + `M9.5 ${y + 1.4}H79` + ripple(10.6),
      litLine: ripple(15.2),
      lit: stops(y0 + 4, y1, 17)
        .map((v, i) => circle(i % 2 ? 13.6 : 12, n1(v), i % 3 ? 1.1 : 1.7))
        .join(""),
    };
  },
  // Root: a vine that climbs the side and runs along the top, leaves on alternate sides.
  root: ({ top, side: [y0, y1] }) => {
    const y = top + 6;
    const xs = [14, 23, 32, 41, 50, 59, 67.5, 75];
    const ys = stops(y0, y1, 8.5);
    const run = xs
      .map((x, i) => {
        const sag = (k: number) => y + (k % 2 ? 3 : -2);
        // Out of each leaf node the way it came in, so the vine never kinks.
        const out = i ? `${xs[i - 1]! + 3} ${2 * y - sag(i - 1)}` : `10 ${top + 9}`;
        return `C${out} ${n1(x - 3)} ${sag(i)} ${x} ${y}`;
      })
      .join("");
    const climb = ys
      .map((v, i) => `Q${i % 2 ? 9.6 : 16.2} ${n1(v)} 13 ${n1(v + (y1 - y0) / ys.length / 2)}`)
      .join("");
    return {
      line: `M9.5 ${top + 13}${run}M13 ${n1(y0)}${climb}`,
      fill:
        xs.map((x, i) => leaf(x, y, i % 2 ? 48 : -44, 8.2 - i * 0.45)).join("") +
        ys.map((v, i) => leaf(13, v, i % 2 ? -152 : -28, 6.4)).join(""),
      lit:
        xs
          .slice(0, -1)
          .map((x, i) => circle(x + 4.4, y + (i % 2 ? -3.4 : 4), 1))
          .join("") + ys.map((v, i) => circle(i % 2 ? 15.6 : 10.4, v + 2.6, 0.8)).join(""),
    };
  },
  // Veil: a curtain in swags from the top edge, and a chain of stars and moons down the side.
  veil: ({ top, side: [y0, y1] }) => {
    const y = top - 0.5;
    const posts = [9.5, 25, 40, 54, 67, 78.5];
    const swag = (drop: number) =>
      posts
        .slice(1)
        .map((x, i) => {
          const from = posts[i]!;
          return `M${from} ${y}Q${n1((from + x) / 2)} ${n1(y + (drop * (x - from)) / 15)} ${x} ${y}`;
        })
        .join("");
    const beads = stops(y0, y1, 11);
    return {
      fill: swag(17),
      line: `M13 ${n1(y0)}V${n1(y1 - 3)}`,
      litLine: swag(17) + swag(10),
      lit:
        posts
          .slice(1, -1)
          .map((x, i) => star4(x, y + 7.5 - i * 0.6, 3.2, 0.24))
          .join("") +
        beads
          .map((v, i) =>
            i % 3 === 1 ? crescent(13, n1(v), 3.4) : star4(13, v, i % 3 ? 2.4 : 3.6, 0.24),
          )
          .join(""),
    };
  },
  // Majors: a sun rising out of each corner, and a gilded pilaster beside the window.
  major: ({ top, side: [y0, y1] }) => {
    const [cx, cy] = [9, top];
    const ray = (deg: number, r0: number, r1: number) => {
      const a = (deg * Math.PI) / 180;
      return `M${n1(cx + Math.cos(a) * r0)} ${n1(cy + Math.sin(a) * r0)}L${n1(cx + Math.cos(a) * r1)} ${n1(cy + Math.sin(a) * r1)}`;
    };
    const quarter = (r: number) => `M${cx + r} ${cy}A${r} ${r} 0 0 1 ${cx} ${cy + r}`;
    const xs = [38, 48, 57.5, 66.5, 75];
    const ys = stops(y0 + 5, y1 - 4, 8.4);
    return {
      fill:
        `M${cx} ${cy}H${cx + 6.5}A6.5 6.5 0 0 1 ${cx} ${cy + 6.5}Z` +
        xs.map((x, i) => lozenge(x, cy + 6, 3.4 - i * 0.3, 4.6 - i * 0.5)).join(""),
      line:
        quarter(9.5) +
        Array.from({ length: 7 }, (_, i) => ray(4 + i * 13.7, 11.5, i % 2 ? 17 : 23)).join("") +
        `M31 ${cy + 6}H79M9.6 ${n1(y0)}V${n1(y1)}M16.6 ${n1(y0)}V${n1(y1)}M8.4 ${n1(y0)}H17.8M8.4 ${n1(y1)}H17.8`,
      lit: ys.map((v) => lozenge(13.1, v, 2, 3)).join(""),
      litLine: quarter(13.5),
    };
  },
  // Great Works: a ruby set in every corner, laurel along the top, a twisted column at the side.
  greatWork: ({ top, side: [y0, y1] }) => {
    const [cx, cy] = [16, top + 6.5];
    const xs = [27, 35.5, 44, 52, 59.5, 66.5, 73];
    const twist = stops(y0 + 2, y1 - 2, 6)
      .map((v) => `M9.8 ${n1(v + 2.6)}C11 ${n1(v - 1.4)} 15.4 ${n1(v + 1.4)} 16.6 ${n1(v - 2.6)}`)
      .join("");
    return {
      fill:
        xs
          .flatMap((x, i) => [
            leaf(x, cy, -38, 7.6 - i * 0.4, 0.3),
            leaf(x, cy, 38, 7.6 - i * 0.4, 0.3),
          ])
          .join("") + circle(cx, cy, 7.4),
      line: `M23 ${cy}H79M9.4 ${n1(y0)}V${n1(y1)}M17 ${n1(y0)}V${n1(y1)}M8 ${n1(y0)}H18.4M8 ${n1(y1)}H18.4`,
      litLine: twist,
      lit: star4(79, cy, 2.6, 0.3),
      extra:
        `<path d="${circle(cx, cy, 5.4)}" fill="#8E1230" stroke="${PALETTE.bg}" stroke-width="0.9"/>` +
        `<path d="${circle(cx + 0.7, cy + 0.9, 3.4)}" fill="#D6304F"/>` +
        `<path d="M${cx - 3} ${n1(cy - 0.8)}A3.4 3.4 0 0 1 ${n1(cx + 0.4)} ${n1(cy - 3.3)}" fill="none" stroke="#FFD9DE" stroke-width="1.3" stroke-linecap="round"/>`,
    };
  },
};

/** The ornament of a scheme's frame, both halves, each mark on a thin shadow of itself. */
export const ornament = (uid: string, s: Scheme, a: OrnamentArea, rnd: Rng) => {
  const o = DESIGNS[s.pattern](a);
  const gold = s.rim === PALETTE.gold;
  const own = gold ? PALETTE.gold : mix(s.rim, s.ground[0], 0.12);
  const pale = gold ? PALETTE.goldLight : s.light;
  const hand = (d: string | undefined, amp: number) => (d ? wobble(d, amp, rnd) : "");
  const [fill, line, lit, litLine] = [
    hand(o.fill, 0.18),
    hand(o.line, 0.3),
    hand(o.lit, 0.12),
    hand(o.litLine, 0.25),
  ];
  const strokes = (d: string, color: string, w: number, rest = "") =>
    d === ""
      ? ""
      : `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${rest}/>`;
  const half =
    // The shadow: the same marks a little lower, so the ornament stands off the ground.
    `<g transform="translate(0.5 1.1)" opacity="0.6"><path d="${fill}${lit}" fill="${PALETTE.bg}"/>${strokes(line + litLine, PALETTE.bg, 1.7)}</g>` +
    `<path d="${fill}" fill="${s.pattern === "veil" ? mix(s.rim, s.ground[0], 0.55) : own}"/>` +
    strokes(line, own, 1.15) +
    strokes(litLine, pale, 0.8, ' opacity="0.85"') +
    (lit ? `<path d="${lit}" fill="${pale}"/>` : "") +
    (o.extra ?? "");
  return `<g id="${uid}-orn">${half}</g><use href="#${uid}-orn" transform="matrix(-1 0 0 1 ${a.W} 0)"/>`;
};
