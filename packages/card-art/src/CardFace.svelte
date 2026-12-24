<!--
  A card in the page, drawn by `cardLayers`. It is drawn again only when something visible on it
  changes, and even then the frame and the picture stay mounted. Its size depends on `width`,
  `size` and `look` alone, so no state ever shifts layout.
-->
<script lang="ts" module>
  import "./fonts.css";
  import type { CardDef as Def } from "@asterism/game";
  import { type PaintedResolver, paintedName } from "./render.ts";

  // The painted art, as fingerprinted static assets: Vite copies each image into the app's
  // immutable assets and hands back its URL, so they are cached for good and never go stale.
  const urls = import.meta.glob<string>("../painted/*.webp", {
    eager: true,
    query: "?url",
    import: "default",
  });

  /** URL of a painted image in a Vite-built app. Pass it as `painted` when calling `renderCard` directly. */
  export const paintedUrl: PaintedResolver = (name, variant) =>
    urls[`../painted/${name}${variant === "sm" ? ".sm" : ""}.webp`];

  const warm = new Map<string, HTMLImageElement>();
  /** Fetch a card's large painting ahead of time, so its large face opens with the picture in it. */
  export const warmPainting = (def: Def) => {
    const name = paintedName(def);
    const url = name ? paintedUrl(name, "lg") : undefined;
    if (!url || warm.has(url) || typeof Image === "undefined") return;
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    warm.set(url, img);
  };
</script>

<script lang="ts">
  import type { CardDef } from "@asterism/game";
  import { untrack } from "svelte";
  import { ASPECT_HEIGHT, CARD_WIDTHS, type CardSize, DEFAULT_LOOK, type LookConfig } from "./look.ts";
  import { type CardState, cardKey, cardLayers } from "./render.ts";
  import { FONT } from "./text.ts";

  let {
    card,
    size = "medium",
    look = {},
    state = {},
    width = CARD_WIDTHS[size],
    class: className = "",
  }: {
    card: CardDef | null;
    size?: CardSize;
    look?: Partial<LookConfig>;
    state?: CardState;
    width?: number;
    class?: string;
  } = $props();

  const uid = $props.id();
  // Parents pass new objects on every update of the table. The key is a plain string, so an
  // update that changes nothing on this card stops at it.
  const key = $derived(cardKey(card, { size, look, state, width, painted: paintedUrl }));
  const draw = (_key: string) =>
    untrack(() => cardLayers(card, { size, look, state, width, uid, painted: paintedUrl }));
  const face = $derived(draw(key));
  const height = $derived(Math.round((width * ASPECT_HEIGHT[look.aspect ?? DEFAULT_LOOK.aspect]) / 200));
</script>

<span class="card-face {className}" style="display:inline-block;line-height:0"
  ><svg xmlns="http://www.w3.org/2000/svg" viewBox={face.viewBox} {width} {height} font-family={FONT} text-rendering="geometricPrecision"
    ><g transform={face.turn}>{@html face.ground}</g>{@html face.marks}</svg
  ></span
>
