<!--
  One card on a mat, as an object: it turns over in depth when it is flipped, spins when it is
  reversed, wears its ward as a rim of light and its sigils as stones set in its edge. It works
  all of that out from how it was and how it is, so it is right however the change came about.
-->
<script lang="ts">
  import { type Slot, getCard } from "@asterism/game";
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import { SUIT_COLORS, SUIT_NAMES, renderSymbol } from "@asterism/card-art";
  import { backOut, cubicOut } from "svelte/easing";
  import type { Geo } from "#lib/game/geo.ts";
  import { settings } from "#lib/game/settings.svelte.ts";
  import type { LookConfig } from "#lib/look.ts";

  let {
    slot,
    geo,
    look,
    detail,
    turned,
    spent,
  }: {
    slot: Slot;
    geo: Geo;
    look: LookConfig;
    detail: "tiny" | "medium";
    /** How a reversed card is drawn (see `CardState`). */
    turned: "readable" | "effect";
    spent: boolean;
  } = $props();

  type Side = Pick<Slot, "def" | "face" | "reversed">;
  let def = $derived(slot.def ? getCard(slot.def) : null);
  let up = $derived(slot.face === "up");

  /** The side that is turning away, kept until it is out of sight. */
  let old = $state.raw<{ readonly side: Side; readonly how: "flip" | "spin" } | null>(null);
  let last: Side | null = null;
  $effect.pre(() => {
    const now: Side = { def: slot.def, face: slot.face, reversed: slot.reversed };
    const was = last;
    last = now;
    if (!was || settings.pace === 0) return;
    if (was.face !== now.face) old = { side: was, how: "flip" };
    else if (was.reversed !== now.reversed && now.face === "up") old = { side: was, how: "spin" };
  });

  const face = (s: Side) => ({ face: s.face, reversed: s.reversed, reversedView: turned });

  /** Face-down label size: up to 14% of the card, small enough that its longest word fits whole. */
  const knownSize = (name: string) => {
    const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
    return Math.max(5.5, Math.min(13, geo.w * 0.14, geo.w / (longest * 0.62)));
  };

  let sheen = $state<HTMLElement>();
  /** Light passing over the face: a card waking up, turning over, taking a ward. */
  export const shine = (delay = 0, ms = 460) => {
    if (settings.reduced || settings.pace === 0) return;
    sheen?.animate(
      [
        { transform: "translateX(-10%) skewX(-16deg)", opacity: 0 },
        { opacity: 1, offset: 0.2 },
        { opacity: 1, offset: 0.7 },
        { transform: "translateX(330%) skewX(-16deg)", opacity: 0 },
      ],
      { duration: ms * settings.pace, delay: delay * settings.pace, easing: "cubic-bezier(.4,0,.4,1)" },
    );
  };

  /** Stones set before this one, so only the new ones are waited for in turn. */
  let had = 0;
  $effect(() => {
    had = slot.sigils;
  });
  const setIn = (_: Element, i: number) => ({
    duration: settings.reduced ? 160 : 240 * settings.pace,
    delay: Math.max(0, i - had) * 80 * settings.pace,
    css: settings.reduced
      ? (t: number) => `opacity:${t}`
      : (t: number) => `opacity:${Math.min(1, t * 3)}; translate:0 ${-22 * (1 - backOut(t))}px; scale:${1.7 - 0.7 * backOut(t)}`,
  });
  /** The ward's line is drawn round the card, and lights up as it closes. */
  const bind = (_: Element) => ({
    duration: 420 * settings.pace,
    css: (t: number) =>
      settings.reduced ? `opacity:${t}` : `stroke-dashoffset:${1 - cubicOut(Math.min(1, t / 0.85))}; --flare:${t < 0.85 ? 1 : (1 - t) / 0.15}`,
  });
</script>

<span
  class={["turner", old?.how, { still: settings.reduced }]}
  style:--t="{(old?.how === 'spin' ? 320 : 380) * settings.pace}ms"
  onanimationend={(e) => {
    if (e.target === e.currentTarget) {
      if (up) shine();
      old = null;
    }
  }}
>
  <span class="side now">
    <CardFace card={def} size={detail} {look} width={geo.w} state={{ ...face(slot), spent, ward: slot.ward }} />
    {#if !up && def}
      {@const suit = def.suit ? SUIT_NAMES[def.suit] : null}
      <span class="known" style:font-size="{knownSize(def.name)}px" title="Face down{suit ? `, ${suit}` : ''}: only you can see it">
        {#if def.suit}<i class="smark" aria-label={suit}>{@html renderSymbol(def.suit, { color: SUIT_COLORS[def.suit] })}</i>{/if}{def.name}
      </span>
    {/if}
    {#if up && def && detail === "tiny"}
      <span class="known nm" style:font-size="{knownSize(def.name) * 0.9}px">{def.name}</span>
    {/if}
  </span>
  {#if old}
    <span class="side was">
      <CardFace card={old.side.def ? getCard(old.side.def) : null} size={detail} {look} width={geo.w} state={face(old.side)} />
    </span>
  {/if}
</span>

<!-- Burned down: a shade over it, and an ember left along its foot. -->
<span class={["ember", { on: spent }]}></span>

<span class={["sheenbox", { major: up && def && !def.suit && !settings.reduced }]}><i bind:this={sheen}></i></span>

{#if slot.ward}
  <svg class="ward" viewBox="0 0 {geo.w + 8} {geo.h + 8}" aria-hidden="true" in:bind|local out:bind|local>
    <rect x="1.8" y="1.8" width={geo.w + 4.4} height={geo.h + 4.4} rx="8" pathLength="1" class="air" />
    <rect x="1.8" y="1.8" width={geo.w + 4.4} height={geo.h + 4.4} rx="8" pathLength="1" class="line" />
  </svg>
{/if}

{#if up && slot.reversed}
  <span class="rev" aria-hidden="true"><svg viewBox="0 0 18 18"><path d="M6.3 13.2V5M3.9 7.4L6.3 4.8L8.7 7.4M11.7 4.8V13M9.3 10.6L11.7 13.2L14.1 10.6" /></svg></span>
{/if}

{#if slot.sigils > 0}
  <span class="sigils" aria-hidden="true">
    {#each Array.from({ length: Math.min(slot.sigils, 5) }, (_, i) => i) as i (i)}
      <i in:setIn|local={i}></i>
    {/each}
  </span>
{/if}

<style>
  .turner,
  .side {
    display: block;
    width: 100%;
    height: 100%;
  }
  .was {
    position: absolute;
    inset: 0;
  }
  /* Over: the card lifts off the cloth, goes round on its long axis and comes down on its other side. */
  .flip {
    transform-style: preserve-3d;
    animation: over var(--t) cubic-bezier(0.45, 0, 0.2, 1);
  }
  .flip .side {
    backface-visibility: hidden;
  }
  .flip .was {
    transform: rotateY(180deg);
  }
  @keyframes over {
    from {
      transform: perspective(900px) rotateY(-180deg);
    }
    50% {
      transform: perspective(900px) translateY(-14px) scale(1.1) rotateY(-90deg);
    }
    to {
      transform: perspective(900px) rotateY(0deg);
    }
  }
  /* Round: turned end for end where it lies. Both drawings spin as one card; one gives way to the other half way. */
  .spin {
    animation: round var(--t) cubic-bezier(0.45, 0, 0.2, 1);
  }
  .spin .was {
    transform: rotate(180deg);
    animation: giveway var(--t) linear both;
  }
  @keyframes round {
    from {
      transform: rotate(-180deg);
    }
    50% {
      transform: translateY(-10px) scale(1.08) rotate(-90deg);
    }
    to {
      transform: rotate(0deg);
    }
  }
  @keyframes giveway {
    0%,
    42% {
      opacity: 1;
    }
    58%,
    100% {
      opacity: 0;
    }
  }
  .still:is(.flip, .spin) {
    transform-style: flat;
    animation: held 160ms linear;
  }
  .still .was {
    transform: none;
    backface-visibility: visible;
    animation: away 160ms linear both;
  }
  @keyframes held {
    from {
      outline-color: transparent;
    }
  }
  @keyframes away {
    to {
      opacity: 0;
    }
  }

  .ember {
    position: absolute;
    inset: 0;
    border-radius: 6px;
    background: #07071c38;
    box-shadow:
      inset 0 0 0 1.4px #b0683088,
      inset 0 -7px 9px -5px #ff8a3aa6;
    opacity: 0;
    transition: opacity 260ms;
    pointer-events: none;
  }
  .ember.on {
    opacity: 1;
  }

  .sheenbox {
    position: absolute;
    inset: 1px;
    overflow: hidden;
    border-radius: 6px;
    pointer-events: none;
  }
  .sheenbox i,
  .major::after {
    content: "";
    position: absolute;
    top: 0;
    bottom: 0;
    left: -40%;
    width: 42%;
    opacity: 0;
    background: linear-gradient(90deg, transparent, #ffe9b055 35%, #fffaf0a0 50%, #ffe9b055 65%, transparent);
  }
  /* A major card's gilding catches the candle now and then. */
  .major::after {
    animation: gild 9s ease-in-out infinite;
    opacity: 0.55;
  }
  @keyframes gild {
    0%,
    84% {
      transform: translateX(-20%) skewX(-16deg);
    }
    100% {
      transform: translateX(340%) skewX(-16deg);
    }
  }

  /* Warded: a rim of cool light that stands just off the card. */
  .ward {
    --flare: 0;
    position: absolute;
    left: -4px;
    top: -4px;
    width: calc(100% + 8px);
    height: calc(100% + 8px);
    overflow: visible;
    fill: none;
    pointer-events: none;
    stroke-dasharray: 1;
    stroke-linecap: round;
  }
  .ward .air {
    stroke: #6fd0c8;
    stroke-width: calc(5px + var(--flare) * 5px);
    opacity: calc(0.2 + var(--flare) * 0.4);
  }
  .ward .line {
    stroke: color-mix(in srgb, #8ff0e6, #fff calc(var(--flare) * 100%));
    stroke-width: calc(1.5px + var(--flare) * 1.8px);
    opacity: 0.9;
  }

  /* Reversed: a gilt stud on the shoulder, across from the power. The ports stay clear. */
  .rev {
    position: absolute;
    left: calc(100% - 10px);
    top: -8px;
    z-index: 2;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--px-burnish-gold) #d8b66a;
    box-shadow:
      0 0 0 1.6px #0a0612,
      0 2px 4px #0008;
    pointer-events: none;
  }
  .rev svg {
    display: block;
    width: 18px;
    height: 18px;
    fill: none;
    stroke: #1a0f08;
    stroke-width: 1.7;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  /* Sigils: stones set down the card's left edge, clear of the port below them. */
  .sigils {
    --s: clamp(9px, calc(var(--w) * 0.115), 13px);
    position: absolute;
    left: calc(var(--s) * -0.5);
    top: 14%;
    display: grid;
    gap: 3px;
    pointer-events: none;
  }
  .sigils i {
    width: var(--s);
    height: var(--s);
    background: linear-gradient(135deg, #f3e6ff 12%, #b892f0 46%, #7a48c8);
    clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
    filter: none;
  }
  .sigils::before {
    /* A dark setting behind the stones, so they read on any card. */
    content: "";
    position: absolute;
    inset: 1px calc(var(--s) * 0.5 - 2.5px);
    border-radius: 3px;
    background: #0a0612;
  }

  /* Your own face-down card: its name on a dark plate across the middle of the back. */
  .known {
    position: absolute;
    left: 50%;
    top: 50%;
    translate: -50% -50%;
    /* Card width, or a little wider on tiny cards so a long word never breaks. */
    box-sizing: border-box;
    width: max-content;
    min-width: calc(var(--w) - 6px);
    max-width: calc(var(--w) + 8px);
    padding: 3px 2px;
    border-radius: 3px;
    background: #0d0918ec;
    box-shadow: 0 0 0 1px #c9c0e659;
    font-weight: 600;
    line-height: 1.15;
    text-align: center;
    color: #f4ecd8;
    /* Whole words only: the size is chosen so the longest word fits (see knownSize). */
    overflow-wrap: normal;
    hyphens: manual;
    pointer-events: none;
  }
  /* Face-up name plate where the printed name cannot be read: text-free small cards. */
  .nm {
    top: 71%;
    min-width: 0;
    max-width: calc(var(--w) + 2px);
    padding: 1px 4px;
    background: #0d0918d9;
    box-shadow: 0 0 0 1px #05040c80;
  }
  /* Owner-only suit mark, so same-name variants of different suits stay apart. */
  .smark {
    display: block;
    margin: 0 0 2px;
    line-height: 0;
  }
  .smark :global(svg) {
    width: 1.1em;
    height: 1.1em;
  }
  @media (prefers-reduced-motion: reduce) {
    .major::after {
      animation: none;
      opacity: 0;
    }
  }
</style>
