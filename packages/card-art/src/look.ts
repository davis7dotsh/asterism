/** Card face layout options. Every combination lays out without overflow. */
export type LookConfig = {
  /** `classic` 2:3 (default), `tall` 1:2, `tarot` 4:7, `poker` 5:7.3. */
  readonly aspect: "classic" | "tall" | "tarot" | "poker";
  readonly namePlacement: "top" | "bottom";
  /** `symbol`: corner mark. `name`: mark folded into a suit-tinted name line. */
  readonly suitStyle: "symbol" | "name";
  /** `socket`: half-disc on the edge. `beam`: lit bar along the edge with an outward chevron. */
  readonly portStyle: "socket" | "beam";
  readonly pipStyle: "star" | "orb";
};

export const DEFAULT_LOOK: LookConfig = {
  aspect: "classic",
  namePlacement: "top",
  suitStyle: "symbol",
  portStyle: "socket",
  pipStyle: "star",
};

/** Every value of every `LookConfig` field, for the Design Lab. */
export const LOOK_OPTIONS = {
  aspect: ["classic", "tall", "tarot", "poker"],
  namePlacement: ["top", "bottom"],
  suitStyle: ["symbol", "name"],
  portStyle: ["socket", "beam"],
  pipStyle: ["star", "orb"],
} as const satisfies { readonly [K in keyof LookConfig]: ReadonlyArray<LookConfig[K]> };

/** Level of detail. Picks what is drawn, not only the scale. */
export type CardSize = "tiny" | "medium" | "large";

export const CARD_SIZES: ReadonlyArray<CardSize> = ["tiny", "medium", "large"];

/** Default pixel width per size. */
export const CARD_WIDTHS: Readonly<Record<CardSize, number>> = {
  tiny: 72,
  medium: 168,
  large: 320,
};

/**
 * Card height in layout units for a 200-unit-wide card. Every height times every default width
 * is a whole pixel count, so ports on neighbouring cards line up exactly at every size.
 */
export const ASPECT_HEIGHT: Readonly<Record<LookConfig["aspect"], number>> = {
  classic: 300,
  tall: 400,
  tarot: 350,
  poker: 275,
};

/**
 * @deprecated Great Works are ordinary cards now: same size and layout as any other. This
 * returns the card width unchanged and will be removed once nothing calls it.
 */
export const plaqueWidth = (cardWidth: number) => cardWidth;

/** Pixel size of a rendered card: the same for every card type. Reserve it to avoid layout shift. */
export const cardDimensions = (
  size: CardSize,
  look: Partial<LookConfig> = {},
  /** Unused: kept so existing callers still type-check. */
  _type?: "lesser" | "major" | "greatWork",
) => {
  const width = CARD_WIDTHS[size];
  const aspect = look.aspect ?? DEFAULT_LOOK.aspect;
  return { width, height: Math.round((width * ASPECT_HEIGHT[aspect]) / 200) };
};
