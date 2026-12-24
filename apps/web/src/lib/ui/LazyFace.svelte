<!--
  A card face on a long shelf: its place is kept from the start, the drawing is made when it comes
  near the window. Drawing all 90-odd at once holds the page for seconds on a slow machine.
-->
<script module lang="ts">
  /** How far off screen a card is drawn, in pixels. */
  const NEAR = 700;
  const waiting = new WeakMap<Element, () => void>();
  const watcher =
    typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver(
          (entries) => {
            for (const e of entries) if (e.isIntersecting) waiting.get(e.target)?.();
          },
          { rootMargin: `${NEAR}px` },
        );
</script>

<script lang="ts">
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import type { CardDef } from "@asterism/game";
  import { GREAT_WORK_RATIO, type LookConfig, ratioOf } from "#lib/look.ts";

  let { card, look, width }: { card: CardDef; look: LookConfig; width: number } = $props();
  let ratio = $derived(card.type === "greatWork" ? GREAT_WORK_RATIO : ratioOf(look));
  let near = $state(false);

  /** What is in view now is drawn before the next frame, so filtering never flashes an empty shelf. */
  const watch = (node: Element) => {
    const { top, bottom } = node.getBoundingClientRect();
    if (!watcher || (bottom > -NEAR && top < innerHeight + NEAR)) return void (near = true);
    waiting.set(node, () => {
      near = true;
      watcher.unobserve(node);
    });
    watcher.observe(node);
    return () => watcher.unobserve(node);
  };
</script>

<span class="face" style:width="{width}px" style:aspect-ratio="1 / {ratio}" {@attach watch}>
  {#if near}<CardFace {card} size="medium" {look} {width} />{/if}
</span>

<style>
  .face {
    display: block;
    max-width: 100%;
  }
</style>
