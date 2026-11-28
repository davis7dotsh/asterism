import type { EffectKind, Suit } from "@asterism/game";
import { PALETTE, SUIT_COLORS } from "./palette.ts";
import { circle, star4, starN } from "./pen.ts";

/**
 * Reusable glyphs, each drawn in a 20×20 box centred on 0,0 and placed with
 * `glyph(name, x, y, r, color)`. Shapes are fill-heavy so they survive tiny sizes.
 */
const sigil = (c: string) =>
  `<path fill="none" stroke="${c}" stroke-width="2.2" stroke-linejoin="round" d="M0 -10L7.5 0L0 10L-7.5 0ZM0 -5V5M-3 2.5L3 2.5"/><circle cy="-2" r="1.6" fill="${c}"/>`;

const shield = (c: string) =>
  `<path fill="${c}" d="M0 -10.2L8.6 -7V0.6C8.6 5.4 4.8 8.6 0 10.4C-4.8 8.6 -8.6 5.4 -8.6 0.6V-7Z"/><path fill="${PALETTE.bg}" d="M0 -5.6L4.2 -4V0.4C4.2 2.8 2.4 4.4 0 5.4C-2.4 4.4 -4.2 2.8 -4.2 0.4V-4Z"/><circle cy="-0.2" r="1.9" fill="${c}"/>`;

const G = {
  ember: (c: string) =>
    `<path fill="${c}" fill-rule="evenodd" d="M0 -10C3 -5.5 8.5 -1.5 7.5 3.5C6.8 7.6 3.6 10 0 10C-3.6 10 -6.8 7.6 -7.5 3.5C-8.3 -0.5 -4.5 -2.5 -3.2 -6.4C-1.6 -4.6 -0.8 -2.6 -1.2 -0.4C1.2 -2.6 1.4 -6.2 0 -10ZM0 1.2C1.8 3 2.8 4.6 2.4 6.2C2 7.6 -2 7.6 -2.4 6.2C-2.8 4.6 -1.8 3 0 1.2Z"/>`,
  tide: (c: string) =>
    `<path fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" d="M-9 -5.5q2.25 -3.4 4.5 0t4.5 0t4.5 0t4.5 0M-9 1q2.25 -3.4 4.5 0t4.5 0t4.5 0t4.5 0M-9 7.5q2.25 -3.4 4.5 0t4.5 0t4.5 0t4.5 0"/>`,
  root: (c: string) =>
    `<path fill="${c}" d="M0 -1C-1 -6 -5 -9.5 -9.5 -9C-9 -4.5 -5 -1.5 0 -1ZM0 -1C1 -6 5 -9.5 9.5 -9C9 -4.5 5 -1.5 0 -1Z"/><ellipse cx="0" cy="3" rx="3.2" ry="2.6" fill="${c}"/><path fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" d="M0 5V10M-1.5 5C-3 7.5 -5.5 8.5 -8 10M1.5 5C3 7.5 5.5 8.5 8 10"/>`,
  // Veil: a domino mask, the face hidden.
  veil: (c: string) =>
    `<path transform="scale(0.9)" fill="${c}" fill-rule="evenodd" d="M-11 -6C-8 -4.5 -4 -4.5 0 -2.5C4 -4.5 8 -4.5 11 -6C11 1 8 6 3.5 5C1.8 4.6 1 2.5 0 2.5C-1 2.5 -1.8 4.6 -3.5 5C-8 6 -11 1 -11 -6ZM-8.2 -0.8C-7 -3.2 -3.6 -3.2 -2.4 -0.6C-3.6 1.4 -7 1.4 -8.2 -0.8ZM8.2 -0.8C7 -3.2 3.6 -3.2 2.4 -0.6C3.6 1.4 7 1.4 8.2 -0.8Z"/>`,
  major: (c: string) =>
    `<path fill="${c}" d="${starN(0, 0, 8, 10, 4.2)}"/><circle r="2.2" fill="${PALETTE.bg}"/>`,
  greatWork: (c: string) =>
    `<circle r="8.8" fill="none" stroke="${c}" stroke-width="1.8"/><path fill="${c}" d="${starN(0, 0, 6, 6.6, 2.8)}"/>`,
  pipStar: (c: string) => `<path fill="${c}" d="${star4(0, 0, 10, 0.3)}"/>`,
  pipOrb: (c: string) =>
    `<circle r="8.6" fill="${c}"/><path fill="${PALETTE.bg}" opacity="0.45" d="M7.4 -2.5A8 8 0 0 1 -2.5 7.4A9.5 9.5 0 0 0 7.4 -2.5Z"/>`,
  sigil,
  // Ward: a solid shield with a bone boss. The guard effect kind uses the same glyph, since it grants a ward.
  ward: (c: string) => shield(c),
  focus: (c: string) =>
    `<circle r="9" fill="none" stroke="${c}" stroke-width="2.2"/><path fill="${c}" d="M-6 0Q0 -5.2 6 0Q0 5.2 -6 0Z"/><circle r="1.7" fill="${PALETTE.bg}"/>`,
  spent: (c: string) =>
    `<path fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" d="M-6 -9.5H6M-6 9.5H6M-4.8 -9.5C-4.8 -3 4.8 3 4.8 9.5M4.8 -9.5C4.8 -3 -4.8 3 -4.8 9.5"/><path fill="${c}" d="M-3 8L0 4.5L3 8Z"/>`,
  reversed: (c: string) =>
    `<path fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M-4 7V-8M-7.5 -4.5L-4 -8L-0.5 -4.5M4 -7V8M0.5 4.5L4 8L7.5 4.5"/>`,
  gain: (c: string) =>
    `<rect x="-9" y="-8.5" width="10" height="14.5" rx="1.6" fill="none" stroke="${c}" stroke-width="2.4" transform="rotate(-16 -4 -1)"/><rect x="-1.5" y="-6" width="10.5" height="15" rx="1.6" fill="${c}" stroke="${PALETTE.bg}" stroke-width="2.2" transform="rotate(12 3.5 1.5)"/>`,
  shape: (c: string) =>
    `<path fill="none" stroke="${c}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" d="M0 -7.5V7.5M-7.5 0H7.5"/><path fill="${c}" d="M0 -10.5L-4 -6H4ZM0 10.5L-4 6H4ZM-10.5 0L-6 -4V4ZM10.5 0L6 -4V4Z"/>`,
  harm: (c: string) => `<path fill="${c}" d="M2.6 -10L-6.2 1.4H-0.6L-2.8 10L6.4 -2.2H0.8Z"/>`,
  guard: (c: string) => shield(c),
  mark: sigil,
} satisfies Record<string, (c: string) => string>;

export type SymbolName = keyof typeof G;

/** Every reusable symbol name: suits, pips, counters, tokens and effect kinds. */
export const SYMBOL_NAMES = Object.keys(G) as ReadonlyArray<SymbolName>;

/** A glyph centred at x,y with radius r (the glyph box is 2r wide). */
export const glyph = (name: SymbolName, x: number, y: number, r: number, color: string) =>
  `<g transform="translate(${x} ${y}) scale(${Math.round((r / 10) * 1000) / 1000})">${G[name](color)}</g>`;

/**
 * The same glyph as it is drawn on medium and large cards: the same shape, filled with `paint`
 * (a pencilled paint such as `url(#…-ink)`) and given a hair of soft, round-cornered edge, so it
 * reads as drawn with the rest of the card instead of pasted on. Dark cut-outs keep their edge.
 */
export const drawnGlyph = (name: SymbolName, x: number, y: number, r: number, paint: string) =>
  `<g transform="translate(${x} ${y}) scale(${Math.round((r / 10) * 1000) / 1000})" stroke="${paint}" stroke-width="0.5" stroke-linejoin="round">${G[
    name
  ](paint).replace(/<\w+ [^>]*>/g, (el) =>
    el.includes(`fill="${PALETTE.bg}"`) && !el.includes("stroke=")
      ? el.replace(/\/?>$/, (end) => ` stroke="none"${end}`)
      : el,
  )}</g>`;

/**
 * Glyph on a dark disc, for badges that sit on top of art. With `paint` (medium and large) the
 * glyph is pencilled and the disc's ring is drawn by hand: `ringD` is the wavering ring path.
 */
export const badge = (
  name: SymbolName,
  x: number,
  y: number,
  r: number,
  color: string,
  ring = color,
  drawn?: { readonly paint: string; readonly ringD: string },
) =>
  `<g><path d="${drawn?.ringD ?? circle(x, y, r)}" fill="${PALETTE.bg}" stroke="${drawn ? drawn.paint : ring}" stroke-width="${Math.max(1.2, r * 0.1)}"/>${drawn ? drawnGlyph(name, x, y, r * 0.62, drawn.paint) : glyph(name, x, y, r * 0.62, color)}</g>`;

/** Standalone SVG for one symbol, e.g. for app chrome. Defaults to bone ink. */
export const renderSymbol = (
  name: SymbolName,
  o: { readonly size?: number; readonly color?: string } = {},
) => {
  const s = o.size ?? 20;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-11 -11 22 22" width="${s}" height="${s}">${G[name](o.color ?? PALETTE.ink)}</svg>`;
};

export const suitGlyph = (suit: Suit, x: number, y: number, r: number) =>
  glyph(suit, x, y, r, SUIT_COLORS[suit]);

export const kindGlyph = (kind: EffectKind, x: number, y: number, r: number, color: string) =>
  glyph(kind, x, y, r, color);
