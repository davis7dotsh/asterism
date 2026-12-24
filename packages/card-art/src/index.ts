/**
 * Card faces, card back, symbols and art for Asterism, as plain SVG strings.
 * See README.md for the API and level-of-detail rules.
 */
export { ART, ART_IDS, type ArtPiece } from "./art/index.ts";
export {
  CARD_SIZES,
  CARD_WIDTHS,
  type CardSize,
  DEFAULT_LOOK,
  LOOK_OPTIONS,
  type LookConfig,
  cardDimensions,
  plaqueWidth,
} from "./look.ts";
export {
  GREAT_WORK_SCHEME,
  MAJOR_SCHEME,
  PALETTE,
  SUIT_COLORS,
  SUIT_NAMES,
  SUIT_SCHEMES,
  type Scheme,
} from "./palette.ts";
export { PAINTED, type Painted } from "./painted.ts";
export {
  type CardState,
  type PaintedResolver,
  type RenderOptions,
  cardKey,
  cardLayers,
  paintedName,
  renderArt,
  renderCard,
  schemeOf,
} from "./render.ts";
export { FONT } from "./text.ts";
export { SYMBOL_NAMES, type SymbolName, renderSymbol } from "./symbols.ts";
