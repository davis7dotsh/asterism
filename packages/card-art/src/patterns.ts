import type { CardSize } from "./look.ts";
import type { Scheme } from "./palette.ts";
import { circle, star4 } from "./pen.ts";
import { hashStr, makeRng, wobble } from "./pencil.ts";

/**
 * Patterned grounds, one per suit plus majors and Great Works: a motif drawn in the scheme's
 * pale pencil, which the card lays over its ground at light pressure. Each is a `<pattern>`.
 */
type Motif = {
  readonly w: number;
  readonly h: number;
  /** Stroked lines and their width. */
  readonly lines?: string;
  readonly sw?: number;
  /** Filled shapes. */
  readonly fills?: string;
};

const TILES: Record<Scheme["pattern"], Motif> = {
  // Ember: rising sparks on a diagonal lattice.
  ember: {
    w: 18,
    h: 18,
    lines: "M0 18L18 0M-9 9L9 -9M9 27L27 9",
    sw: 0.6,
    fills:
      star4(9, 9, 2.6, 0.25) +
      star4(0, 0, 1.6, 0.3) +
      star4(18, 0, 1.6, 0.3) +
      star4(0, 18, 1.6, 0.3) +
      star4(18, 18, 1.6, 0.3),
  },
  // Tide: overlapping scale arcs, like wave crests.
  tide: {
    w: 16,
    h: 10,
    lines: "M0 10A8 8 0 0 1 16 10M-8 5A8 8 0 0 1 8 5M8 5A8 8 0 0 1 24 5M3 10A5 5 0 0 1 13 10",
    sw: 0.7,
  },
  // Root: paired leaves on a climbing vine lattice.
  root: {
    w: 20,
    h: 20,
    lines: "M0 20C6 14 4 6 10 0M10 20C16 14 14 6 20 0",
    sw: 0.6,
    fills:
      "M5 12c3 -4 7 -4 8 -2c-3 3 -6 4 -8 2ZM15 12c3 -4 7 -4 8 -2c-3 3 -6 4 -8 2Z" +
      circle(2, 4, 0.9),
  },
  // Veil: crescents and small stars scattered on a half-drop.
  veil: {
    w: 22,
    h: 22,
    fills:
      "M6 3A4 4 0 1 0 6 11A3 3 0 1 1 6 3Z" +
      star4(16, 16, 2.4, 0.25) +
      circle(17, 5, 0.8) +
      circle(5, 18, 0.8),
  },
  // Majors: a gold lozenge lattice with stars at the nodes.
  major: {
    w: 20,
    h: 20,
    lines: "M10 0L20 10L10 20L0 10Z",
    sw: 0.6,
    fills:
      star4(10, 10, 2.8, 0.22) +
      star4(0, 0, 2, 0.25) +
      star4(20, 0, 2, 0.25) +
      star4(0, 20, 2, 0.25) +
      star4(20, 20, 2, 0.25),
  },
  // Great Works: radiant rosettes.
  greatWork: {
    w: 24,
    h: 24,
    lines: circle(12, 12, 6) + "M0 12H5M19 12H24M12 0V5M12 19V24",
    sw: 0.6,
    fills:
      star4(12, 12, 4, 0.2) +
      star4(0, 0, 3, 0.2) +
      star4(24, 0, 3, 0.2) +
      star4(0, 24, 3, 0.2) +
      star4(24, 24, 3, 0.2),
  },
};

/**
 * A `<pattern>` def for this scheme, id `${uid}-pat`. Tiny cards get one plain, coarser motif.
 * Otherwise the tile holds the motif twice, each drawn by hand a little differently, so the
 * repeat does not read as a stamp.
 */
export const patternDef = (uid: string, scheme: Scheme, size: CardSize) => {
  const t = TILES[scheme.pattern];
  const c = scheme.light;
  const sw = t.sw ?? 0.6;
  // `pressed`: a second, broken pass that thickens the line where the pencil bore down (large only).
  const cell = (lines: string | undefined, fills: string | undefined, pressed = "") =>
    (lines
      ? `<path d="${lines}" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" fill="none"/>` +
        (pressed
          ? `<path d="${lines}" stroke="${c}" stroke-width="${sw * 1.7}" stroke-linecap="round" stroke-dasharray="${pressed}" fill="none" opacity="0.7"/>`
          : "")
      : "") + (fills ? `<path d="${fills}" fill="${c}"/>` : "");
  if (size === "tiny")
    return `<pattern id="${uid}-pat" patternUnits="userSpaceOnUse" width="${t.w * 2}" height="${t.h * 2}"><g transform="scale(2)">${cell(t.lines, t.fills)}</g></pattern>`;
  const rnd = makeRng(hashStr(scheme.pattern));
  let body = "";
  for (const i of [0, 1])
    body += `<g transform="translate(${i * t.w} 0)">${cell(
      t.lines && wobble(t.lines, 0.45, rnd),
      t.fills && wobble(t.fills, 0.22, rnd),
      size === "large"
        ? [5, 3, 9, 4, 3, 6].map((v) => Math.round(v * (0.6 + rnd() * 0.8) * 10) / 10).join(" ")
        : "",
    )}</g>`;
  return `<pattern id="${uid}-pat" patternUnits="userSpaceOnUse" width="${t.w * 2}" height="${t.h}">${body}</pattern>`;
};
