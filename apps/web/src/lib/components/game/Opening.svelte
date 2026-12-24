<!-- The first look at your hand, laid out to be read, and the one chance to trade all of it. -->
<script lang="ts">
  import { cubicOut } from "svelte/easing";
  import { getCard } from "@asterism/game";
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import { type Table, touch } from "#lib/game/table.svelte.ts";
  import { settings } from "#lib/game/settings.svelte.ts";
  import type { LookConfig } from "#lib/look.ts";

  let {
    table,
    look,
    width,
    height,
    ratio,
    onkeep,
  }: { table: Table; look: LookConfig; width: number; height: number; ratio: number; onkeep: () => void } = $props();

  let keys = $derived(width > 560 && !touch);
  let hand = $derived(table.shown?.hand ?? []);
  let cols = $derived(width < 560 ? Math.min(3, hand.length) : hand.length);
  let rows = $derived(Math.ceil(hand.length / Math.max(1, cols)));
  let cardW = $derived(Math.min(212, (width - 40 - 16 * (cols - 1)) / Math.max(1, cols), (height - 170 - 14 * (rows - 1)) / rows / ratio));
  const deal = (_: Element, i: number) => ({
    delay: settings.reduced ? 0 : i * 80,
    duration: settings.reduced ? 0 : 380,
    easing: cubicOut,
    css: (t: number) => `opacity:${Math.min(1, t * 2)}; transform: translate(${(1 - t) * 220}px, ${(1 - t) * 180}px) rotate(${(1 - t) * 14}deg)`,
  });
  /** Kept: the cards go down to the hand. */
  const down = (_: Element) => ({
    duration: settings.reduced ? 0 : 260,
    css: (t: number) => `opacity:${t}; transform: translateY(${(1 - t) * 180}px) scale(${0.72 + 0.28 * t})`,
  });
</script>

<div class="opening" role="dialog" aria-modal="true" aria-label="Your opening hand" tabindex="-1" out:down>
  <h2>Your opening hand</h2>
  <div class="cards" style:grid-template-columns="repeat({cols}, {cardW}px)">
    {#each hand as h, i (h.id)}
      <button
        type="button"
        class="card"
        data-held={h.id}
        aria-label={getCard(h.def).name}
        in:deal|global={i}
        oncontextmenu={(e) => {
          e.preventDefault();
          table.pin({ def: h.def, reversed: false, faceDown: false });
        }}
        onclick={() => table.pin({ def: h.def, reversed: false, faceDown: false })}
      >
        <CardFace card={getCard(h.def)} size={cardW > 150 ? "large" : "medium"} {look} width={cardW} />
      </button>
    {/each}
  </div>
  <div class="deeds">
    <button type="button" class="ui-btn ui-big" onclick={() => table.mulligan()}>Redraw all{#if keys}<kbd>R</kbd>{/if}</button>
    <button type="button" class="ui-btn ui-primary ui-big" onclick={onkeep}>Keep{#if keys}<kbd>Enter</kbd>{/if}</button>
  </div>
</div>

<style>
  .opening {
    position: absolute;
    inset: 0;
    outline: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 20px;
  }
  h2 {
    margin: 0;
    font-family: var(--font-serif);
    font-size: 38px;
    line-height: 1;
    font-weight: 600;
    color: #fff;
  }
  .cards {
    display: grid;
    gap: 14px 16px;
    justify-content: center;
  }
  .card {
    padding: 0;
    border: 0;
    background: none;
    cursor: help;
    filter: drop-shadow(0 12px 14px #04030ccc);
    transition: translate 160ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .card:hover {
    translate: 0 -6px;
  }
  .deeds {
    display: flex;
    gap: 14px;
  }
  .deeds :global(.ui-btn) {
    min-width: 172px;
  }
  kbd {
    font: inherit;
    font-size: 13px;
    font-weight: 500;
    opacity: 0.6;
  }
</style>
