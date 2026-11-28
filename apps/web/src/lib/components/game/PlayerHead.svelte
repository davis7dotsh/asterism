<!--
  One player's score line above their mat: name, hand / deck / void counts, the Great Work's
  goal, and how close they are to it. Same shape on both sides. Fixed size; contents change,
  the box never does.
-->
<script lang="ts">
  import { getCard, type Seat } from "@asterism/game";
  import type { Table } from "#lib/game/table.svelte.ts";
  import { terms } from "#lib/terms.svelte.ts";
  import { FOCUS, ICONS } from "#lib/game/marks.ts";

  let {
    table,
    seat,
    width,
    height,
    compact = false,
  }: { table: Table; seat: Seat; width: number; height: number; compact?: boolean } = $props();

  let view = $derived(table.shown!);
  let p = $derived(view.players[seat]);
  let gw = $derived(getCard(p.greatWork));
  let info = $derived(table.session.seats[seat]);
  let active = $derived(view.winner === null && view.active === seat);
  let won = $derived(view.winner === seat);
  let pct = $derived(Math.min(1, p.progress.current / Math.max(1, p.progress.target)));
  let name = $derived(table.seatName(seat));
  let card = $derived({ def: gw.id, reversed: false, faceDown: false, over: seat });

  /** A long goal is set a little smaller so it is never cut off (wide table only; the box is fixed). */
  let goalSize = $derived(
    compact ? null : Math.max(11.5, Math.min(15, (width - 140) / (gw.text.length * 0.47))),
  );

  const ZONES = ["Hand", "Deck", "Void"] as const;
  /** A short score line keeps its room for the name: the zone icons go without their words. */
  let terse = $derived(compact || width < 540);
  let counts = $derived([p.handCount, p.deckCount, p.void.length]);
</script>

<div
  class={["head", { compact, active, won }]}
  style:width="{width}px"
  style:height="{height}px"
  data-seat={seat}
>
  <div class="main">
    <div class="who">
      <!-- Whose turn it is: a lit star by the name of the player to move. Its place is kept on both sides. -->
      <span class={["turn", { on: active }]} aria-hidden="true">
        <svg viewBox="-24 -24 48 48">
          <path d={FOCUS.rays} class="rays" />
          <path d={FOCUS.ring} class="halo" />
          <path d={FOCUS.star} class="star" />
        </svg>
      </span>
      <span class="name">{name}</span>
      {#if !info.present}<span class="away">Away</span>{/if}
      <ul class="zones">
        {#each ZONES as label, i (label)}
          <li title={label === "Void" ? "The void: destroyed and discarded cards" : label}>
            <svg viewBox="0 0 22 22" aria-hidden="true"><path d={ICONS[label].d} /><path d={ICONS[label].again} class="again" /></svg>
            <b>{counts[i]}</b>
            <span class={{ hide: terse }}>{label}</span>
            {#if terse}<span class="sr">{label}</span>{/if}
          </li>
        {/each}
      </ul>
    </div>
    <button
      type="button"
      class="goal"
      style:font-size={goalSize ? `${goalSize}px` : null}
      aria-label="{terms.greatWork}: {gw.name}. {gw.text}"
      onclick={() => table.pin(card)}
      onpointerenter={() => table.peek(card)}
      onpointerleave={() => table.unpeek()}
    >
      {gw.text}
    </button>
  </div>

  <div class="score" role="img" aria-label="{terms.greatWork} progress: {p.progress.current} of {p.progress.target}">
    <span class="num">{p.progress.current}<small>/{p.progress.target}</small></span>
    <span class="meter"><i style:transform="translateX({(pct - 1) * 100}%)"></i></span>
  </div>
</div>

<style>
  .head {
    position: relative;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 18px;
    padding: 0 4px 4px 6px;
    color: var(--ink);
  }
  /* The active side is lit: gold laid in lightly behind it, pressed firmer along the foot,
     where it runs into the glowing edge of the mat under it. */
  .head::before {
    content: "";
    position: absolute;
    /* It stops short of the score, which keeps quiet dark paper round its bar. */
    inset: -6px 118px -4px -6px;
    z-index: -1;
    background: var(--tx-wash-gold) 0 100% repeat-x;
    opacity: 0;
    transition: opacity 400ms;
  }
  .active::before,
  .won::before {
    opacity: 1;
  }
  .main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0;
  }
  .who {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 24px;
    white-space: nowrap;
  }
  .turn {
    flex: none;
    width: 26px;
    height: 26px;
    margin: -2px -2px 0 -4px;
    opacity: 0.16;
    filter: grayscale(1);
    transition:
      opacity 400ms,
      filter 400ms;
  }
  .turn svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .turn .rays {
    fill: #ffe9a8;
  }
  .turn .halo {
    stroke: #f3cf72;
    stroke-width: 1.8;
  }
  .turn .star {
    fill: #fff8e0;
    stroke: #2a1a05;
    stroke-width: 0.8;
  }
  .turn.on {
    opacity: 1;
    filter: drop-shadow(0 0 5px #ffd66b) drop-shadow(0 0 12px #ffb93bcc);
    animation: lit 2.2s ease-in-out infinite;
  }
  .turn.on svg {
    animation: wheel 9s linear infinite;
  }
  @keyframes lit {
    50% {
      scale: 1.22;
      filter: drop-shadow(0 0 8px #ffe08a) drop-shadow(0 0 20px #ffb93b);
    }
  }
  @keyframes wheel {
    to {
      rotate: 360deg;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .turn.on,
    .turn.on svg {
      animation: none;
    }
  }
  .compact .turn {
    width: 20px;
    height: 20px;
  }
  .name {
    font-family: var(--font-serif);
    font-size: 25px;
    line-height: 1;
    font-weight: 600;
    color: var(--ink);
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
    transition: color 400ms;
  }
  .active .name,
  .won .name {
    color: #fff;
  }
  .away {
    flex: none;
    font-size: 14px;
    color: var(--bad);
  }
  .zones {
    flex: none;
    margin: 0 0 0 auto;
    padding: 0;
    list-style: none;
    display: flex;
    gap: 14px;
    font-size: 14px;
    color: var(--ink-soft);
  }
  .zones li {
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .zones svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: var(--gold);
    stroke-width: 1.5;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .zones .again {
    stroke-width: 0.9;
    opacity: 0.5;
  }
  /* Two digits of room, so 9 → 10 never nudges the chips beside it. */
  .zones b {
    min-width: 2ch;
    text-align: right;
    font-size: 17px;
    font-weight: 600;
    color: #fff;
    font-variant-numeric: tabular-nums;
  }
  .hide {
    display: none;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  /* One line on both sides, always: just the goal. The Great Work's name and card are a hover away. */
  .goal {
    font: inherit;
    font-size: 15px;
    line-height: 20px;
    text-align: left;
    color: var(--ink);
    background: none;
    border: 0;
    padding: 0;
    cursor: help;
    height: 20px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .score {
    flex: none;
    width: 104px;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 6px;
  }
  .num {
    font-size: 36px;
    line-height: 0.9;
    font-weight: 700;
    color: #fff;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.02em;
  }
  .num small {
    font-size: 22px;
    font-weight: 500;
    color: var(--ink-dim);
    margin-left: 2px;
  }
  /* Progress is gold coloured in along a bar: a few light strokes where it is still to come. */
  .meter {
    display: block;
    width: 100%;
    height: 7px;
    /* A dark ground of its own, a little wider than the bar, so the lit score line never runs into it. */
    background: var(--tx-meter-track) 0 50% / auto 100% repeat-x #0b0820;
    outline: 3px solid #0b0820;
    overflow: hidden;
  }
  .meter i {
    display: block;
    width: 100%;
    height: 100%;
    background: var(--tx-meter-fill) 0 50% / auto 100% repeat-x #d9b662;
    transition: transform 500ms ease;
  }
  .won .meter i {
    background: var(--tx-meter-won) 0 50% / auto 100% repeat-x #f6e6b4;
  }

  .compact {
    gap: 10px;
    padding: 0 2px 4px;
  }
  .compact::before {
    right: 70px;
  }
  .compact .main {
    gap: 1px;
  }
  .compact .who {
    height: 20px;
    gap: 6px;
  }
  .compact .name {
    font-size: 18px;
  }
  .compact .zones {
    gap: 7px;
    font-size: 13px;
  }
  .compact .zones svg {
    width: 15px;
    height: 15px;
  }
  .compact .zones b {
    font-size: 14px;
    min-width: 0;
  }
  .compact .goal {
    font-size: 13px;
    line-height: 16px;
    height: 16px;
  }
  .compact .score {
    width: 62px;
    gap: 3px;
  }
  .compact .num {
    font-size: 24px;
  }
  .compact .num small {
    font-size: 14px;
  }
  .compact .meter {
    height: 4px;
  }
  @media (prefers-reduced-motion: reduce) {
    .meter i,
    .name,
    .head::before {
      transition: none;
    }
  }
</style>
