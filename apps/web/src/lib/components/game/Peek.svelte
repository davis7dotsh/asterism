<!-- A card read in passing: the card itself, large, beside the one the pointer rests on, and the words it uses. -->
<script lang="ts">
  import { cubicOut } from "svelte/easing";
  import { type RulesConfig, getCard } from "@asterism/game";
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import { settings } from "#lib/game/settings.svelte.ts";
  import type { PeekBox } from "#lib/game/peek.ts";
  import type { Inspect } from "#lib/game/table.svelte.ts";
  import type { LookConfig } from "#lib/look.ts";
  import Keywords from "./Keywords.svelte";

  let {
    card,
    box,
    look,
    ratio,
    rules,
  }: { card: Inspect; box: PeekBox; look: LookConfig; ratio: number; rules: RulesConfig } = $props();

  let def = $derived(card.def ? getCard(card.def) : null);
  /** It grows out of the card it shows. */
  const grow = (_: Element, from: PeekBox["from"]) => ({
    duration: settings.reduced ? 0 : 180,
    easing: cubicOut,
    css: (t: number) =>
      `opacity:${Math.min(1, t * 2.5)}; transform: translate(${from.x * (1 - t)}px, ${from.y * (1 - t)}px) scale(${from.k + (1 - from.k) * t})`,
  });
</script>

<div class="peek" style:left="{box.x}px" style:top="{box.y}px" style:width="{box.w}px" style:height="{box.w * ratio}px" in:grow|global={box.from}>
  <CardFace
    card={def}
    size="large"
    {look}
    width={box.w}
    state={{ reversed: card.reversed, reversedView: rules.reversed === "rotate" ? "readable" : "effect" }}
  />
</div>
{#if box.slips}
  <div class="slips" style:left="{box.slips.x}px" style:top="{box.slips.y}px" style:width="{box.slips.w}px">
    <Keywords def={card.def} {rules} faceDown={card.faceDown} slot={card.slot} height={box.w * ratio - 8} />
  </div>
{/if}

<style>
  .peek,
  .slips {
    position: absolute;
    z-index: 60;
    pointer-events: none;
  }
  .peek {
    filter: drop-shadow(0 12px 20px #04030cdd);
  }
  .slips {
    animation: slips 180ms ease-out 90ms both;
  }
  @keyframes slips {
    from {
      opacity: 0;
    }
  }
</style>
