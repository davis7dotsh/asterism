<!--
  Thin wrapper around `renderCard`. Reserves `cardDimensions` so state changes never shift layout.
-->
<script lang="ts" module>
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
  import type { CardSize, LookConfig } from "./look.ts";
  import { type CardState, renderCard } from "./render.ts";

  let {
    card,
    size = "medium",
    look = {},
    state = {},
    width,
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
  const svg = $derived(
    renderCard(card, { size, look, state, uid, painted: paintedUrl, ...(width !== undefined ? { width } : {}) }),
  );
</script>

<span class="card-face {className}" style="display:inline-block;line-height:0">{@html svg}</span>
