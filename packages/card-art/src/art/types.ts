import type { RefKit, Reference } from "../../paint/kit.ts";
import type { Pen } from "../pen.ts";

/**
 * One art piece. Drawn in a 160×240 box (subject inside y 20..220) unless `box` is set,
 * in which case the whole box is the safe zone (Great Works use 216×172).
 */
export type ArtPiece = {
  readonly box?: { readonly w: number; readonly h: number };
  /**
   * Vertical band [top, bottom] (art units) that must stay visible. Wide windows (poker, tarot)
   * crop to it and scale the piece up instead of shrinking the whole safe zone into the slot.
   */
  readonly focus?: readonly [number, number];
  readonly draw: (p: Pen) => string;
  /**
   * The same piece as a full-colour, outline-free picture for the painter, with optional hint
   * layers (see paint/README.md). The painter turns it into the painted image that fills the art
   * window; a piece without one, or not yet painted, keeps its drawn art.
   */
  readonly reference?: (k: RefKit) => Reference;
};
