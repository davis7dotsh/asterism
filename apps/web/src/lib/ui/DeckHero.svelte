<!--
  The chosen deck, held up over the table: its Great Work's painting seen through the orrery's
  window, four of its cards fanned out from behind the dial. Another deck turns the picture over
  and deals the new cards while the old ones slide back in. Ornament, in a box of fixed shape.
-->
<script lang="ts">
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import { getCard } from "@asterism/game";
  import { cubicInOut, cubicOut } from "svelte/easing";
  import { fade } from "svelte/transition";
  import { showpieces } from "#lib/decks.ts";
  import { settings } from "#lib/game/settings.svelte.ts";
  import { loadLook } from "#lib/look.ts";
  import { paintingOf, warmPaintings } from "#lib/paintings.ts";
  import Orrery from "#lib/theme/Orrery.svelte";
  import { need } from "#lib/theme/pencil.ts";

  need("shadows");

  let { greatWork, cards }: { greatWork: string; cards: ReadonlyArray<string> } = $props();
  let front = $derived(showpieces(cards, 4));
  /** What is up: follows the pick once its paintings are here, so nothing is dealt with a hole in it. */
  // svelte-ignore state_referenced_locally
  let up = $state.raw({ greatWork, front });
  $effect(() => {
    const next = { greatWork, front };
    let stale = false;
    void warmPaintings([greatWork, ...front]).then(() => {
      if (!stale) up = next;
    });
    return () => (stale = true);
  });
  const look = loadLook();

  /** Where the cards of the fan lie, front to back: offsets in card widths, turn in degrees. */
  const FAN = [
    { x: -1.36, y: 0.02, turn: -11 },
    { x: 1.36, y: 0.02, turn: 11 },
    { x: -2.02, y: 0.3, turn: -21 },
    { x: 2.02, y: 0.3, turn: 21 },
  ] as const;
  /** In drawing order: the best cards are laid last, in front. */
  let fan = $derived(
    up.front
      .flatMap((id, i) => (FAN[i] ? [{ id, i, spot: FAN[i] }] : []))
      .toReversed(),
  );
  let deal = $derived(up.front.join());

  /** A card slides out from behind the dial (and, played backwards, in again). */
  const slide = (_: Element, { x, y, turn, delay }: { x: number; y: number; turn: number; delay: number }) => ({
    duration: settings.reduced ? 0 : 520,
    delay: settings.reduced ? 0 : delay,
    easing: cubicOut,
    css: (t: number) =>
      `transform: translate(${x * t * 100}%, ${(y * t * 100) / 2 + (1 - t) * 6}%) rotate(${turn * t}deg) scale(${0.86 + 0.14 * t})`,
  });
  const turnIn = (_: Element) => ({
    duration: settings.reduced ? 0 : 520,
    easing: cubicInOut,
    css: (t: number) => `transform: rotate(${(1 - t) * -70}deg) scale(${1.25 - 0.25 * t}); opacity: ${Math.min(1, t * 1.6)}`,
  });
</script>

<div class="hero" aria-hidden="true">
  <Orrery>
    {#snippet beside()}
      <!-- Keyed by the deal: another deck is four new cards, even where it shares one. -->
      {#each fan as { id, i, spot } (deal + id)}
        <span
          class="card"
          style:transform="translate({spot.x * 100}%, {(spot.y * 100) / 2}%) rotate({spot.turn}deg)"
          in:slide={{ ...spot, delay: 160 + i * 45 }}
          out:slide={{ ...spot, delay: 0 }}
        >
          <CardFace card={getCard(id)} size="medium" {look} width={190} />
        </span>
      {/each}
    {/snippet}
    {#snippet lens()}
      {#key up.greatWork}
        <span class="view" in:turnIn out:fade={{ duration: settings.reduced ? 0 : 520 }}>
          <img
            src={paintingOf(up.greatWork, "lg")}
            alt=""
            fetchpriority="high"
          />
        </span>
      {/key}
    {/snippet}
  </Orrery>
</div>

<style>
  .hero {
    width: 100%;
    pointer-events: none;
    user-select: none;
  }
  .card {
    position: absolute;
    left: 38%;
    top: 26%;
    width: 24%;
  }
  .card::before {
    content: "";
    position: absolute;
    inset: -5% -10%;
    background: var(--px-shadow-2) center / 100% 100% no-repeat;
  }
  .card :global(.card-face) {
    position: relative;
    display: block !important;
  }
  .card :global(svg) {
    display: block;
    width: 100%;
    height: auto;
  }
  .view {
    position: absolute;
    inset: 0;
  }
  /* The picture is a little larger than its window and drifts behind it. */
  img {
    position: absolute;
    inset: -5%;
    width: 110%;
    max-width: none;
    height: 110%;
    object-fit: cover;
    animation: drift 26s ease-in-out infinite alternate;
  }
  /* The glass is darker toward its rim. */
  .view::after {
    content: "";
    position: absolute;
    inset: 0;
    background: radial-gradient(circle closest-side, #0a061600 72%, #0a0616b0 100%);
  }
  @keyframes drift {
    from {
      transform: translate(-2.4%, 1.6%) scale(1.02);
    }
    to {
      transform: translate(2.4%, -1.8%) scale(1.1);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    img {
      animation: none;
    }
  }
</style>
