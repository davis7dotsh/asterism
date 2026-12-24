<!--
  The offering: a small altar by the deck with two places on it. Cards picked in the hand lie
  down here; click one to take it back. What to press is in the main button beside it.
-->
<script lang="ts">
  import { getCard } from "@asterism/game";
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import type { Table } from "#lib/game/table.svelte.ts";
  import { settings } from "#lib/game/settings.svelte.ts";
  import type { LookConfig } from "#lib/look.ts";
  import { PENCIL, box } from "#lib/theme/pencil.ts";

  let { table, look, cardW, ratio }: { table: Table; look: LookConfig; cardW: number; ratio: number } = $props();

  let cards = $derived(table.mode.t === "offer" ? table.mode.cards : []);
  let defs = $derived(new Map((table.shown?.hand ?? []).map((h) => [h.id, h.def])));
  const PLACES = [0, 1] as const;
  let places = $derived(PLACES.map((i) => box(PENCIL.gold, { w: cardW, h: cardW * ratio, rad: 6, seed: 31 + i, pressure: 0.6, dash: true })));
  const lie = (_: Element) => ({
    duration: settings.reduced ? 0 : 200,
    css: (t: number) => `opacity:${t}; translate: 0 ${(1 - t) * 26}px; scale: ${1.12 - 0.12 * t}`,
  });
</script>

<div class="altar" role="group" aria-label="Your offering">
  {#each PLACES as i (i)}
    {@const id = cards[i]}
    <div class="place" style:width="{cardW}px" style:height="{cardW * ratio}px" style:background-image={places[i]}>
      {#if id}
        {#key id}
          <button type="button" data-held={id} in:lie aria-label="Take back {getCard(defs.get(id) ?? null).name}" onclick={() => table.offerCard(id)}>
            <CardFace card={getCard(defs.get(id) ?? null)} size="medium" {look} width={cardW} />
          </button>
        {/key}
      {/if}
    </div>
  {/each}
</div>

<style>
  .altar {
    display: flex;
    gap: 12px;
    padding: 14px 16px;
    background: var(--tx-panel-aubergine), #130b1c;
    border: 1px solid transparent;
    border-image: var(--px-frame-gold);
    border-radius: var(--radius);
    animation: rise 220ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  .place {
    position: relative;
    background: center / 100% 100% no-repeat;
  }
  button {
    display: block;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
  }
  @keyframes rise {
    from {
      opacity: 0;
      translate: 0 24px;
    }
  }
</style>
