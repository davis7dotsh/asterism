import { paintedName } from "@asterism/card-art";
import { getCard } from "@asterism/game";

/** The same files the card faces use, so the same fetched images. */
const urls = import.meta.glob<string>("../../../../packages/card-art/painted/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

/** The painting on a card, by card id: `sm` is 480px square, `lg` 960px. */
export const paintingOf = (id: string, variant: "sm" | "lg" = "sm") => {
  const name = paintedName(getCard(id));
  const file = `${name}${variant === "sm" ? ".sm" : ""}.webp`;
  return name ? urls[`../../../../packages/card-art/painted/${file}`] : undefined;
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

const warm = new Map<string, Promise<unknown>>();
/**
 * Fetch and decode paintings before they are shown. Settles once all are ready, or after
 * `patience` ms: a slow line never holds a pick back for long.
 */
export const warmPaintings = (ids: ReadonlyArray<string>, patience = 600) =>
  Promise.race([
    Promise.all(
      ids.flatMap((id) => {
        // The size each is shown at: a Great Work fills the orrery, a card is a card.
        const src = paintingOf(id, getCard(id).type === "greatWork" ? "lg" : "sm");
        if (!src) return [];
        const known = warm.get(src);
        if (known) return [known];
        const img = new Image();
        img.src = src;
        const ready = img.decode().catch(() => undefined);
        warm.set(src, ready);
        return [ready];
      }),
    ),
    new Promise((done) => setTimeout(done, patience)),
  ]);
