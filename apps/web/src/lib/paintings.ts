import { paintedUrl } from "@asterism/card-art/CardFace.svelte";
import { paintedName } from "@asterism/card-art";
import { getCard } from "@asterism/game";

/** The painting on a card, by card id: `sm` is 480px square, `lg` 960px. */
export const paintingOf = (id: string, variant: "sm" | "lg" = "sm") => {
  const name = paintedName(getCard(id));
  return name ? paintedUrl(name, variant) : undefined;
};

/** Each Great Work's own light, taken from its painting: the ground of its deck's tile. */
const TINTS: Readonly<Record<string, string>> = {
  "grand-orrery": "#4a2416",
  "choir-of-lamps": "#183a36",
  moonwell: "#143456",
  unmaking: "#4a1a1c",
  "sealed-vault": "#2b3350",
  "pilgrims-road": "#472347",
  "unbroken-horizon": "#55281a",
  "four-winds": "#3c1f4e",
};
export const tintOf = (greatWork: string) => TINTS[greatWork] ?? "#3a1a2c";
