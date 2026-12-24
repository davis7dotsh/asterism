<!--
  The one main button, always in the same place: End turn, Invoke, Flip, Skip, Rematch. Its look
  says whether to press it: burnished gold when it is the move, a quiet box when you may, dark
  oxblood when it is not your turn. The smaller button beside it backs out, or makes an offering.
-->
<script lang="ts">
  import { AUTO_END_MS, type Deed, type Helm } from "#lib/game/helm.svelte.ts";
  import type { Box } from "#lib/game/layout.ts";
  import { touch } from "#lib/game/table.svelte.ts";
  import { SIGNS } from "#lib/game/hud.ts";

  let { helm, main, side, compact = false }: { helm: Helm; main: Box; side: Box; compact?: boolean } = $props();

  let table = $derived(helm.table);
  let deed = $derived(helm.main);
  let extra = $derived(helm.side);

  /** When the button last came to mean something else: a press already on its way was for the old one. */
  let changed = 0;
  let lastId = "";
  $effect(() => {
    if (deed.id === lastId) return;
    lastId = deed.id;
    changed = performance.now();
  });
  const press = (d: Deed) => {
    if (performance.now() - changed > 260) d.run();
  };
</script>

{#if extra}
  <button
    type="button"
    class={["side", { compact, dim: extra.dim, lit: extra.tone === "go" }]}
    style:left="{side.x}px"
    style:top="{side.y}px"
    style:width="{side.w}px"
    style:height="{side.h}px"
    disabled={extra.disabled || table.animating}
    title={extra.title}
    onclick={extra.run}
  >
    {#if extra.id === "offering"}
      <svg viewBox="0 0 22 22" aria-hidden="true"><path d={SIGNS.offer.d} /><path d={SIGNS.offer.again} class="again" /></svg>
    {/if}
    {extra.label}{#if extra.key && !compact && !touch}<kbd>{extra.key}</kbd>{/if}
  </button>
{/if}

<button
  type="button"
  class={["main", deed.tone, { compact, ending: helm.ending, busy: table.animating }]}
  style:left="{main.x}px"
  style:top="{main.y}px"
  style:width="{main.w}px"
  style:height="{main.h}px"
  style:--auto="{AUTO_END_MS}ms"
  disabled={deed.disabled}
  aria-disabled={table.animating || undefined}
  title={deed.title}
  onclick={() => press(deed)}
>
  <span class="label">{deed.label}{#if deed.key && !deed.note && !compact && !touch}<kbd>{deed.key}</kbd>{/if}</span>
  {#if deed.note}<span class="note">{deed.note}</span>{/if}
</button>

<style>
  button {
    position: absolute;
    z-index: 28;
    box-sizing: border-box;
    font: inherit;
    border: 1px solid transparent;
    cursor: pointer;
    white-space: nowrap;
    overflow: hidden;
  }
  .side {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    padding: 0 10px;
    font-size: 15px;
    color: var(--ink);
    background: var(--px-hatch-night) #1a1030;
    border-image: var(--hx-edge-quiet);
    border-radius: var(--radius);
  }
  .side svg {
    width: 19px;
    height: 19px;
    fill: none;
    stroke: var(--gold);
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .again {
    stroke-width: 0.8;
    opacity: 0.5;
  }
  .side:hover:not(:disabled) {
    background-image: var(--px-hatch-lilac);
    border-image: var(--px-edge-gold-strong);
  }
  /* Something you can do that you mostly cannot: worth seeing. */
  .side.lit {
    color: var(--gold-hi);
    border-image: var(--px-edge-gold-strong);
  }
  .side:disabled,
  .side.dim {
    color: #8f8570;
    cursor: default;
  }
  .side.dim svg,
  .side:disabled svg {
    opacity: 0.45;
  }

  .main {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1px;
    padding: 0 8px;
    border-radius: 6px;
    transition:
      translate 90ms,
      filter 200ms;
  }
  .label {
    position: relative;
    font-family: var(--font-serif);
    font-size: 27px;
    font-variant-numeric: lining-nums;
    line-height: 1.05;
    font-weight: 700;
  }
  .note {
    position: relative;
    font-size: 13.5px;
    line-height: 1.15;
    font-weight: 600;
  }
  kbd {
    font: 500 13px/1 var(--font-sans);
    opacity: 0.6;
    margin-left: 8px;
    vertical-align: 2px;
  }
  .main:active:not(:disabled) {
    translate: 0 2px;
  }
  .quiet {
    color: var(--ink);
    background: var(--px-hatch-dusk) #0c0a20;
    border-image: var(--px-edge-gold);
  }
  .quiet:hover:not(:disabled) {
    background:
      var(--px-hatch-lilac),
      var(--px-hatch-dusk) #0c0a20;
    border-image: var(--px-edge-gold-strong);
  }
  .quiet:disabled {
    color: #8f8570;
    border-image: var(--px-edge-gold-soft);
    cursor: default;
  }
  .go {
    color: #1a0f08;
    background:
      var(--px-gild-light) left top no-repeat,
      var(--px-gild-shade) right bottom no-repeat,
      var(--px-burnish-gold),
      #d6ae56;
    border-image: var(--px-edge-gilt);
    filter: drop-shadow(0 0 9px #ffb93b66);
  }
  .go:disabled {
    filter: none;
    opacity: 0.6;
    cursor: default;
  }
  .go:hover:not(:disabled) {
    filter: brightness(1.08) drop-shadow(0 0 13px #ffb93baa);
  }
  /* A light passing over the gold now and then: this is the one to press. */
  .go:not(:disabled)::before {
    content: "";
    position: absolute;
    top: -10%;
    left: 0;
    width: 70%;
    height: 120%;
    background: var(--hx-sheen) center / 100% 100% no-repeat;
    translate: -110% 0;
    animation: sheen 4.2s ease-in-out 600ms infinite;
  }
  @keyframes sheen {
    0% {
      translate: -110% 0;
    }
    32%,
    100% {
      translate: 190% 0;
    }
  }
  .warn {
    color: #2a1204;
    background: var(--hx-hatch-amber), #f0a63f;
    border-image: var(--hx-edge-amber);
    filter: drop-shadow(0 0 12px #ff9a2e99);
  }
  .them,
  .them:disabled {
    color: #e3b9b4;
    background: var(--hx-hatch-oxblood) #2a0d17;
    border-image: var(--hx-edge-oxblood);
    cursor: default;
  }
  .them .label {
    font-size: 23px;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
  }
  .busy {
    cursor: default;
  }
  /* Nothing left to do: a dark pencil fills the button, and the turn ends with it. Any press or key stops it. */
  .ending::after {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--px-hatch-night) #5a340a66;
    transform-origin: 0 50%;
    animation: fill var(--auto) linear both;
  }
  @keyframes fill {
    from {
      transform: scaleX(0);
    }
  }
  .main:focus-visible,
  .side:focus-visible {
    outline: 2px solid #4dabf7;
    outline-offset: 2px;
  }

  .compact .label {
    font-size: 21px;
  }
  .compact.them .label {
    font-size: 18px;
  }
  .compact .note {
    font-size: 12px;
  }
  .side.compact {
    font-size: 14px;
  }
</style>
