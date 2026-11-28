import { Option, Schema } from "effect";
import { DEFAULT_LOOK, LOOK_OPTIONS, type LookConfig, cardDimensions } from "@asterism/card-art";

export { DEFAULT_LOOK, LOOK_OPTIONS, type LookConfig };

/**
 * How a reversed card is drawn under the rules in play: turned with its ports, or (effect-only
 * reversal) upright with printed ports and its reversed effect emphasised. Same everywhere a
 * card shows, so face, inspector and preview never disagree about the active effect.
 */
export const reversedView = (rules: { readonly reversed: "rotate" | "effectOnly" }) =>
  rules.reversed === "rotate" ? ("table" as const) : ("effect" as const);

/** Height / width of a lesser or major card in this look. */
export const ratioOf = (look: LookConfig) => {
  const d = cardDimensions("medium", look);
  return d.height / d.width;
};

/** Height / width of a Great Work plaque. */
export const GREAT_WORK_RATIO = (() => {
  const d = cardDimensions("medium", {}, "greatWork");
  return d.height / d.width;
})();

const LookSchema = Schema.Struct({
  aspect: Schema.Literals(LOOK_OPTIONS.aspect),
  namePlacement: Schema.Literals(LOOK_OPTIONS.namePlacement),
  suitStyle: Schema.Literals(LOOK_OPTIONS.suitStyle),
  portStyle: Schema.Literals(LOOK_OPTIONS.portStyle),
  pipStyle: Schema.Literals(LOOK_OPTIONS.pipStyle),
});
const decodeLook = Schema.decodeUnknownOption(Schema.fromJsonString(LookSchema));

const KEY = "asterism:look";

/** The look this browser plays with (set from the Design Lab). */
export const loadLook = (): LookConfig => {
  const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(KEY);
  return raw ? Option.getOrElse(decodeLook(raw), () => DEFAULT_LOOK) : DEFAULT_LOOK;
};

export const saveLook = (look: LookConfig) => localStorage.setItem(KEY, JSON.stringify(look));

/**
 * Whether the opponent's mat is turned 180°, as across a table. Off unless picked in the
 * Design Lab: the mats sit side by side, so "across" no longer matches where they are.
 */
export const loadMirror = () =>
  typeof localStorage !== "undefined" && localStorage.getItem("asterism:mirror") === "true";

export const saveMirror = (mirror: boolean) =>
  localStorage.setItem("asterism:mirror", String(mirror));
