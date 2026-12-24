import type { Suit } from "@asterism/game";

/** Shared inks. Gold is reserved for majors and Great Works. */
export const PALETTE = {
  /** Bone ink for line art and light text on dark grounds. */
  ink: "#F3E8CF",
  inkDim: "#B9AD92",
  /** Near-black used for occluding shapes and dark outlines. */
  bg: "#0B0910",
  /** Parchment effect box and its ink. */
  paper: "#F6EBD0",
  /** The same parchment at play size, a tone darker so a mat of cards does not glare. */
  paperPlay: "#EBDDBE",
  paperInk: "#1A110A",
  /** The effect not in force: set back, but still readable at small sizes. */
  paperFaint: "#6A5C47",
  gold: "#E8BE5C",
  goldLight: "#FFEBA8",
  goldDeep: "#8C6420",
  /** App accent, used on cards only for selection highlight and the focus token. */
  accent: "#4DABF7",
} as const;

/** Everything one card family is painted with. */
export type Scheme = {
  /** Card ground gradient, top to bottom. */
  readonly ground: readonly [string, string];
  /** Art window sky gradient, centre to edge. */
  readonly sky: readonly [string, string];
  /** Dark tint for solid bodies in the art (occluders). */
  readonly body: string;
  /** Outer rim and frame lines. */
  readonly rim: string;
  /** Main art tint. */
  readonly accent: string;
  /** Pale highlight tint, also the colour of the ground pattern. */
  readonly light: string;
  /** Dark tint for bold rules text on parchment. */
  readonly deep: string;
  readonly pattern: Suit | "major" | "greatWork";
};

/** Suit schemes: each suit has its own palette and patterned ground. */
export const SUIT_SCHEMES: Readonly<Record<Suit, Scheme>> = {
  ember: {
    body: "#311309",
    ground: ["#5E2113", "#230C07"],
    sky: ["#3A140B", "#120605"],
    rim: "#E8733A",
    accent: "#F78A41",
    light: "#FFD49C",
    deep: "#A3401A",
    pattern: "ember",
  },
  tide: {
    body: "#082733",
    ground: ["#0F4150", "#061A22"],
    sky: ["#0B2D3B", "#040F15"],
    rim: "#33B9AF",
    accent: "#45D3C6",
    light: "#B9F4EA",
    deep: "#0E6A64",
    pattern: "tide",
  },
  root: {
    body: "#16250D",
    ground: ["#2A4219", "#0E1A0A"],
    sky: ["#182A10", "#070D05"],
    rim: "#93B53C",
    accent: "#AED04F",
    light: "#DDF0B4",
    deep: "#4B6814",
    pattern: "root",
  },
  veil: {
    body: "#21133A",
    ground: ["#432460", "#170B28"],
    sky: ["#28173F", "#0B0616"],
    rim: "#A67EE6",
    accent: "#A878F2",
    light: "#F6D0EE",
    deep: "#6A3BA8",
    pattern: "veil",
  },
};

export const MAJOR_SCHEME: Scheme = {
  body: "#17143A",
  ground: ["#25204A", "#0B0A1C"],
  sky: ["#1B1846", "#07061A"],
  rim: PALETTE.gold,
  accent: PALETTE.gold,
  light: PALETTE.goldLight,
  deep: "#7A5612",
  pattern: "major",
};

export const GREAT_WORK_SCHEME: Scheme = {
  body: "#2A0B17",
  ground: ["#4A1426", "#18060D"],
  sky: ["#2C0D1B", "#0C0408"],
  rim: PALETTE.gold,
  accent: PALETTE.gold,
  light: PALETTE.goldLight,
  deep: "#7A5612",
  pattern: "greatWork",
};

/** Main tint per suit (the suit mark colour). */
export const SUIT_COLORS: Readonly<Record<Suit, string>> = {
  ember: SUIT_SCHEMES.ember.accent,
  tide: SUIT_SCHEMES.tide.accent,
  root: SUIT_SCHEMES.root.accent,
  veil: SUIT_SCHEMES.veil.accent,
};

export const SUIT_NAMES: Readonly<Record<Suit, string>> = {
  ember: "Ember",
  tide: "Tide",
  root: "Root",
  veil: "Veil",
};
