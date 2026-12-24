<!--
  One player's score bar: the painting of their Great Work, their name, what they hold, their
  goal, and the race to it as a chain of stars that fill. On wide windows the two bars mirror
  each other, so both chains run toward the middle, where the two scores face off. Fixed size;
  contents change, the box never does.
-->
<script lang="ts">
  import { getCard, goalOf, goalTextOn, type Seat } from "@asterism/game";
  import { paintingOf } from "#lib/paintings.ts";
  import type { Table } from "#lib/game/table.svelte.ts";
  import { terms } from "#lib/terms.svelte.ts";
  import { FOCUS, ICONS } from "#lib/game/marks.ts";
  import { ARCH, goalFor, goalPhrase, pipChain, raceOf } from "#lib/game/hud.ts";

  let {
    table,
    seat,
    width,
    height,
    compact = false,
    short = false,
    mirrored = false,
  }: {
    table: Table;
    seat: Seat;
    width: number;
    height: number;
    compact?: boolean;
    /** Little height: the goal in a few words, and the score without its chain. */
    short?: boolean;
    /** Painting on the right, score on the left. */
    mirrored?: boolean;
  } = $props();

  let view = $derived(table.shown!);
  let p = $derived(view.players[seat]);
  let greatWork = $derived(p.greatWork);
  let gw = $derived(getCard(greatWork));
  let info = $derived(table.session.seats[seat]);
  let active = $derived(view.winner === null && view.active === seat);
  let won = $derived(view.winner === seat);
  let mine = $derived(seat === table.bottom);
  let race = $derived(raceOf(view, seat));
  let current = $derived(race.current);
  let target = $derived(race.target);
  let name = $derived(table.seatName(seat));
  let card = $derived({ def: gw.id, reversed: false, faceDown: false, over: seat });
  let text = $derived(goalTextOn(view.config, greatWork));

  let art = $derived(paintingOf(greatWork));

  // The row beside the painting and the score, in the bar's own pixels.
  let mid = $derived(width - (compact ? 34 + 66 + 16 : 42 + 92 + 26));
  let chainH = $derived(compact ? 13 : 16);
  let chain = $derived(pipChain(target, mid, chainH, seat + 1));
  let filled = $derived(Math.min(current, target));

  /** The sentence is never cut off: it is set as small as it must be to fit on its line. */
  const fitted = (node: HTMLElement) => {
    void text;
    void mid;
    const span = node.firstElementChild;
    if (!(span instanceof HTMLElement)) return;
    span.style.fontSize = "";
    const w = span.offsetWidth;
    if (w > node.clientWidth && w > 0)
      span.style.fontSize = `${Math.max(9.5, (parseFloat(getComputedStyle(span).fontSize) * node.clientWidth) / w - 0.1)}px`;
  };

  const ZONES = ["Hand", "Deck", "Void"] as const;
  const TITLES = {
    Hand: "Cards in hand",
    Deck: "Cards left in the deck",
    Void: "The void: destroyed and discarded cards",
  } as const;
  /** The other side won by what lies in this void: that count is what did it. */
  let undone = $derived.by(() => {
    const by = table.victory?.seat;
    if (by === undefined || by === seat) return false;
    const { greatWork, progress } = view.players[by];
    return goalOf(greatWork).type === "opponentVoid" && progress.current >= progress.target;
  });
  let counts = $derived([p.handCount, p.deckCount, p.void.length]);
  /** Your own hand is on the table: cards fly to it, not to its count here. */
  const zoneOf = (label: (typeof ZONES)[number]) =>
    label === "Hand" && seat === table.seat ? undefined : `${label.toLowerCase()}:${seat}`;
</script>

<div
  class={["head", { compact, short, mirrored, crowned: table.victory?.seat === seat, active, won, mine, close: race.close }]}
  style:width="{width}px"
  style:height="{height}px"
  data-seat={seat}
>
  <button
    type="button"
    class="work"
    aria-label="{terms.greatWork}: {gw.name}. {text}"
    onclick={() => table.pin(card)}
    onpointerenter={(e) => e.pointerType !== "touch" && table.peek(card)}
    onpointerleave={() => table.unpeek()}
  >
    {#if art}<img src={art} alt="" draggable="false" />{/if}
    <svg viewBox="0 0 38 54" aria-hidden="true"><path d={ARCH.line} class="key" /><path d={ARCH.line} /><path d={ARCH.inner} class="thin" /></svg>
  </button>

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
          <li title={TITLES[label]} class={{ cause: undone && label === "Void" }} data-zone={zoneOf(label)}>
            <svg viewBox="0 0 22 22" aria-hidden="true"><path d={ICONS[label].d} /><path d={ICONS[label].again} class="again" /></svg>
            {#key counts[i]}<b>{counts[i]}</b>{/key}
            <span class="sr">{label}</span>
          </li>
        {/each}
      </ul>
    </div>
    <p class="goal" {@attach compact ? null : fitted}><span>{compact || short ? goalPhrase(goalFor(view, seat), view.config) : text}</span></p>
    {#if !short}<svg class="chain" width={mid} height={chainH} viewBox="0 0 {mid} {chainH}" aria-hidden="true">
      {#each chain.links as d, i (i)}
        <path {d} class={["bond", { on: i + 1 < filled }]} pathLength="1" />
      {/each}
      {#each chain.pips as pip, i (i)}
        <path d={pip.d} class={["pip", { on: i < filled, next: race.close && i >= filled }]} style:transform-origin="{pip.x}px 50%" />
      {/each}
    </svg>{/if}
  </div>

  <div class="score" role="img" aria-label="{terms.greatWork} progress: {current} of {target}">
    {#key current}<span class="num">{current}</span>{/key}<small>/{target}</small>
  </div>
</div>

<style>
  .head {
    position: relative;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 8px 0 4px;
    color: var(--ink);
    /* Whose bar it is: the ground of their cloth, oxblood or indigo, ruled in gold along the foot. */
    background: var(--px-tooth), var(--tx-paper-oxblood), #220b14;
    border-radius: 6px 6px 0 0;
  }
  .mine {
    background: var(--px-tooth), var(--tx-paper-indigo), #0f1136;
  }
  .mirrored {
    flex-direction: row-reverse;
    padding: 0 4px 0 8px;
  }
  .head::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    bottom: -3px;
    height: 6px;
    background: var(--px-rule) 0 50% / auto 6px repeat-x;
    opacity: 0.75;
    pointer-events: none;
  }
  /* The active side is lit: gold laid in lightly, pressed firmer along the foot. */
  .head::before {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--tx-wash-gold) 0 100% repeat-x;
    border-radius: inherit;
    opacity: 0;
    transition: opacity 400ms;
    pointer-events: none;
  }
  .active::before {
    opacity: 0.55;
  }
  .won::before {
    opacity: 1;
  }
  .head > * {
    position: relative;
  }

  .work {
    flex: none;
    position: relative;
    width: 38px;
    height: 54px;
    padding: 0;
    border: 0;
    background: none;
    cursor: help;
  }
  .work img {
    position: absolute;
    inset: 3px 3px 3px 3px;
    width: 32px;
    height: 48px;
    object-fit: cover;
    border-radius: 16px 16px 2px 2px;
  }
  .work svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    fill: none;
    stroke: var(--gold);
    stroke-width: 1.7;
    stroke-linejoin: round;
  }
  .work .key {
    stroke: #05040c;
    stroke-width: 4;
  }
  .work .thin {
    stroke: #fff3cf;
    stroke-width: 0.6;
    opacity: 0.55;
  }
  .work:hover svg {
    stroke: var(--gold-hi);
  }
  .work::after {
    content: "";
    position: absolute;
    inset: -5px;
    border-radius: 24px 24px 8px 8px;
    box-shadow:
      0 0 10px 2px #ffb04a,
      inset 0 0 10px 1px #ffb04a88;
    opacity: 0;
    transition: opacity 500ms;
    pointer-events: none;
  }
  .close .work::after,
  .won .work::after {
    opacity: 0.8;
  }

  .main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .who {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 22px;
    white-space: nowrap;
  }
  .mirrored .who {
    flex-direction: row-reverse;
  }
  .turn {
    flex: none;
    width: 24px;
    height: 24px;
    margin: 0 -2px 0 -4px;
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
  }
  /* It turns as the turn passes, then rests: a wheel that never stops is redrawn with its glow every frame. */
  .turn.on svg {
    animation: wheel 1.6s cubic-bezier(0.2, 0.7, 0.2, 1);
  }
  @keyframes wheel {
    to {
      rotate: 360deg;
    }
  }
  .name {
    font-family: var(--font-serif);
    font-size: 24px;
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
    gap: 10px;
    color: var(--ink-soft);
  }
  .mirrored .zones {
    margin: 0 auto 0 0;
  }
  .zones li {
    display: flex;
    align-items: center;
    gap: 3px;
  }
  .zones svg {
    width: 18px;
    height: 18px;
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
  /* Two digits of room, so 9 → 10 never nudges the counts beside it. */
  .zones b {
    min-width: 2ch;
    text-align: left;
    font-size: 16px;
    font-weight: 600;
    color: #fff;
    font-variant-numeric: tabular-nums;
    animation: tick 320ms cubic-bezier(0.3, 1.6, 0.5, 1);
  }
  @keyframes tick {
    from {
      scale: 1.45;
      color: #ffe9a8;
    }
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .goal {
    margin: 0;
    height: 15px;
    font-size: 13px;
    line-height: 15px;
    color: var(--ink);
    white-space: nowrap;
  }
  .goal span {
    display: inline-block;
  }
  .mirrored .goal {
    text-align: right;
  }

  /* One star for each step; the ones done are gold, joined by a gold line. */
  .chain {
    display: block;
    margin-top: 1px;
    overflow: visible;
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .mirrored .chain {
    transform: scaleX(-1);
  }
  .bond {
    stroke: #cdbb8f;
    stroke-width: 1.1;
    opacity: 0.42;
    transition:
      opacity 300ms,
      stroke 300ms,
      stroke-width 300ms;
  }
  .bond.on {
    stroke: #ffd37a;
    stroke-width: 2;
    opacity: 1;
  }
  .pip {
    stroke: #d8c79a;
    stroke-width: 1.3;
    fill: #0b0820;
    opacity: 0.85;
    transition:
      fill 300ms,
      stroke 300ms,
      opacity 300ms;
  }
  .pip.on {
    fill: #ffd37a;
    stroke: #fff3cf;
    opacity: 1;
    animation: pop 460ms cubic-bezier(0.3, 1.7, 0.5, 1);
  }
  @keyframes pop {
    from {
      scale: 0.2;
    }
    45% {
      scale: 1.7;
    }
  }
  .close .pip.on,
  .close .bond.on {
    stroke: #ffb04a;
  }
  .close .pip.on {
    fill: #ffb04a;
  }
  /* The last steps, when that is all there is left: they breathe, and nothing else on the bar does. */
  .pip.next {
    stroke: #ffb04a;
    fill: #5a3208;
    opacity: 1;
    animation: breathe 1.8s ease-in-out infinite;
  }
  @keyframes breathe {
    50% {
      fill: #c9761a;
      scale: 1.22;
    }
  }
  .won .pip.on {
    fill: #fff3cf;
  }

  .score {
    flex: none;
    width: 92px;
    display: flex;
    align-items: baseline;
    justify-content: flex-end;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .mirrored .score {
    justify-content: flex-start;
  }
  .num {
    display: inline-block;
    font-family: var(--font-serif);
    font-variant-numeric: lining-nums tabular-nums;
    font-size: 54px;
    line-height: 0.9;
    font-weight: 700;
    color: #fff;
    letter-spacing: -0.02em;
    transform-origin: 50% 70%;
    animation: gain 520ms cubic-bezier(0.3, 1.5, 0.5, 1);
  }
  @keyframes gain {
    from {
      scale: 1.5;
      color: #ffe9a8;
    }
  }
  /* Won: the score, and the count that made it, beat a few times. */
  .crowned .num,
  .cause b {
    animation: won 520ms ease-in-out 4 alternate;
  }
  .cause {
    color: #ffc46b;
  }
  .cause b {
    font-size: 20px;
    color: #ffc46b;
    text-shadow: 0 0 10px #ff9a2ecc;
  }
  @keyframes won {
    to {
      scale: 1.35;
    }
  }
  .score small {
    font-size: 21px;
    font-weight: 500;
    color: var(--ink-dim);
    margin-left: 2px;
  }
  .close .num,
  .won .num {
    color: #ffc46b;
    text-shadow:
      0 0 14px #ff9a2ecc,
      0 0 3px #7a3a00;
  }

  .compact {
    gap: 8px;
    padding: 0 6px 0 2px;
  }
  .compact .work {
    width: 34px;
    height: 48px;
  }
  .compact .work img {
    width: 28px;
    height: 42px;
  }
  .compact .who {
    height: 20px;
    gap: 6px;
  }
  .compact .turn {
    width: 19px;
    height: 19px;
  }
  .compact .name {
    font-size: 19px;
  }
  .compact .zones {
    gap: 6px;
  }
  .compact .zones svg {
    width: 15px;
    height: 15px;
  }
  .compact .zones b {
    font-size: 14px;
  }
  .compact .goal {
    font-size: 13px;
    line-height: 14px;
    height: 14px;
  }
  .compact .score {
    width: 66px;
  }
  .compact .num {
    font-size: 36px;
  }
  .compact .score small {
    font-size: 15px;
  }
  .short {
    gap: 8px;
  }
  .short .work {
    width: 28px;
    height: 40px;
  }
  .short .work img {
    inset: 2px;
    width: 24px;
    height: 36px;
  }
  .short .name {
    font-size: 21px;
  }
  .short .goal {
    font-size: 15px;
    line-height: 18px;
    height: 18px;
  }
  .short .score {
    width: 72px;
  }
  .short .num {
    font-size: 36px;
  }
  .short .score small {
    font-size: 18px;
  }
  @media (prefers-reduced-motion: reduce) {
    .crowned .num,
    .cause b,
    .turn.on svg,
    .zones b,
    .pip.on,
    .pip.next,
    .num {
      animation: none;
    }
    .head::before,
    .name,
    .pip,
    .bond {
      transition: none;
    }
  }
</style>
