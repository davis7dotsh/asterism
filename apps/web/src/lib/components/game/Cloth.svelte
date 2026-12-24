<!--
  One side's cloth, drawn at its exact size so nothing on it repeats: velvet in the side's
  colour, darker towards its edges, a figure embroidered in its own thread, a well sunk for every
  cell, a gold braid round it and a candle over the side whose turn it is. It is quiet on
  purpose: gold and bone in the middle of a mat belong to the cards and their links. Nothing here
  changes while a game is played except opacities, and the drawing is kept (see `clothArt`), so a
  move on the table never draws it again.
-->
<script lang="ts">
  import { clothArt } from "#lib/game/cloth.ts";
  import type { Geo } from "#lib/game/geo.ts";
  import type { Box } from "#lib/game/layout.ts";
  import { settings } from "#lib/game/settings.svelte.ts";
  import { CLOTHS } from "#lib/theme/patterns.ts";

  let {
    box,
    grid,
    geo,
    side,
    active,
    won,
  }: {
    box: Box;
    /** Where the grid of cells starts, in table pixels. */
    grid: Box;
    geo: Geo;
    /** 0 is your own cloth (indigo planisphere), 1 the opponent's (oxblood rose). */
    side: 0 | 1;
    active: boolean;
    won: boolean;
  } = $props();

  /**
   * The threads each cloth is worked with: the figure's three tones, and the well and its lower lip;
   * then what candle light makes of its dye. Orange laid over blue is only grey.
   */
  const TONES = [
    { thread: "#4a53c8", pale: "#8b93ff", deep: "#0a0c30", well: "#090b2b", lip: "#7a82f0", fringe: "#3a41a8", flame: "#c07ac8", warm: "#6a48c8", rise: "8%", glim: "15%" },
    { thread: "#a4384e", pale: "#f0899a", deep: "#1c050b", well: "#16040a", lip: "#e06a80", fringe: "#8a2a40", flame: "#ffb070", warm: "#e0604a", rise: "20%", glim: "20%" },
  ] as const;

  let cloth = $derived(CLOTHS[side]);
  let tone = $derived(TONES[side]);
  // The layout is a new object after every move. Its numbers are not: only they may redraw the cloth.
  let w = $derived(box.w);
  let h = $derived(box.h);
  let x = $derived(grid.x - box.x);
  let y = $derived(grid.y - box.y);
  let cols = $derived(geo.cols);
  let rows = $derived(geo.rows);
  let cw = $derived(geo.w);
  let ch = $derived(geo.h);
  let gx = $derived(geo.gx);
  let gy = $derived(geo.gy);
  let art = $derived(clothArt({ side, w, h, x, y, cols, rows, cw, ch, gx, gy }));
</script>

{#snippet embroidered(d: string, width: number, dash: string)}
  <!-- Raised thread: its shadow, the thread in short stitches, and the light along the top of it. -->
  <path {d} stroke={tone.deep} stroke-width={width + 1.1} opacity="0.55" transform="translate(.5 1)" />
  <path {d} stroke={tone.thread} stroke-width={width} stroke-dasharray={dash} />
  <path {d} stroke={tone.pale} stroke-width={width * 0.36} stroke-dasharray={dash} opacity="0.6" transform="translate(-.3 -.5)" />
{/snippet}

<div
  class={["cloth", { active, won, still: settings.reduced }]}
  style:left="{box.x}px"
  style:top="{box.y}px"
  style:width="{w}px"
  style:height="{h}px"
  style:--ground={cloth.ground}
  style:--pattern={cloth.pattern}
  style:--weave={cloth.weave}
  style:--deep={tone.deep}
  style:--lit={tone.thread}
  style:--flame={tone.flame}
  style:--warm={tone.warm}
  style:--rise={tone.rise}
  style:--glim={tone.glim}
>
  <svg class="draw" width={w} height={h} viewBox="0 0 {w} {h}" aria-hidden="true">
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d={art.fringe[0]} stroke={tone.fringe} stroke-width="1.5" opacity="0.9" />
      <path d={art.fringe[1]} stroke="#b08a45" stroke-width="1.2" opacity="0.7" />
      <path d={art.nap[0]} stroke={tone.deep} stroke-width="7" opacity="0.14" />
      <path d={art.nap[1]} stroke={tone.thread} stroke-width="6" opacity="0.07" />
      <g opacity="0.7">
        {@render embroidered(art.wings, 1.7, "5 1.3")}
        {@render embroidered(art.figure.lines, 1.9, "6 1.4")}
        {@render embroidered(art.figure.fine, 1.3, "4 1.2")}
        <path d={art.figure.filled} fill={tone.thread} stroke={tone.pale} stroke-width="0.7" opacity="0.8" />
      </g>
      <path d={art.wells} fill={tone.well} opacity="0.44" />
      <path d={art.shade} stroke="#03030c" stroke-width="2" opacity="0.5" />
      <path d={art.lip} stroke={tone.lip} stroke-width="1" opacity="0.26" />
      <path d={art.tacks} stroke="#f3dfa6" stroke-width="1.15" opacity="0.4" />
      <path d={art.hearts} stroke={tone.pale} stroke-width="1.1" opacity="0.26" />
      <path d={art.cord} stroke="#2a1b0a" stroke-width="7.4" />
      <path d={art.braid[0]} stroke="#8a6629" stroke-width="1.7" />
      <path d={art.braid[1]} stroke="#c39b4c" stroke-width="1.6" />
      <path d={art.braid[2]} stroke="#f0d797" stroke-width="1.4" />
      <path d={art.line} stroke="#c39b4c" stroke-width="0.8" opacity="0.45" />
      <path d={art.knots} fill="#8a6629" stroke="#f0d797" stroke-width="1.2" />
    </g>
  </svg>
  <div class="veil"></div>
  <div class="candle"><i></i></div>
  <svg class="glow" width={w} height={h} viewBox="0 0 {w} {h}" aria-hidden="true">
    <g fill="none" stroke="currentColor" stroke-linecap="round">
      <path d={art.braid[1]} stroke-width="1.7" />
      <path d={art.braid[2]} stroke="#fffaf0" stroke-width="1.6" />
      <path d={art.line} stroke-width="1" opacity="0.7" />
    </g>
  </svg>
</div>

<style>
  .cloth {
    position: absolute;
    border-radius: 4px;
    /* The room is dark: the cloth is lightest a little above its middle and sinks towards its edges. */
    background:
      radial-gradient(72% 88% at 50% 42%, color-mix(in srgb, var(--lit) var(--rise), transparent), transparent 64%),
      radial-gradient(82% 92% at 50% 44%, transparent 40%, color-mix(in srgb, var(--deep) 86%, transparent) 100%),
      linear-gradient(101deg, transparent 18%, #ffffff08 24%, #00000022 29%, transparent 37%),
      linear-gradient(82deg, transparent 61%, #ffffff07 67%, #00000026 73%, transparent 82%),
      var(--pattern), var(--weave), var(--ground);
    box-shadow: 0 6px 22px #02020ab3;
    /* Thousands of stitches, painted once into its own layer: nothing drawn over the cloth makes it redraw. */
    will-change: opacity;
  }
  .draw,
  .glow {
    position: absolute;
    left: 0;
    top: 0;
    overflow: visible;
    pointer-events: none;
  }
  /* The side that is not playing sits back in the dark; its cards (drawn above the cloth) stay bright. */
  .veil {
    position: absolute;
    inset: 0;
    border-radius: 4px;
    background: #05040c66;
    transition: opacity 700ms;
  }
  .active .veil,
  .won .veil {
    opacity: 0;
  }
  /* A candle set down over the middle of the side whose turn it is. */
  .candle {
    position: absolute;
    inset: 0;
    opacity: 0;
    transition: opacity 900ms;
    pointer-events: none;
  }
  .candle i {
    position: absolute;
    inset: 0;
    background:
      radial-gradient(26% 44% at 50% 40%, color-mix(in srgb, var(--flame) 13%, transparent), transparent),
      radial-gradient(58% 80% at 50% 42%, color-mix(in srgb, var(--warm) var(--glim), transparent), color-mix(in srgb, var(--warm) 7%, transparent) 50%, transparent);
    /* In steps too small to see: the whole mat need not be drawn again for every frame of it. */
    animation: breathe 7s steps(9) infinite;
  }
  .active .candle,
  .won .candle {
    opacity: 1;
  }
  /* A flame never repeats itself evenly: two dips of different depth in one breath. */
  @keyframes breathe {
    0%,
    100% {
      opacity: 0.92;
    }
    22% {
      opacity: 0.66;
    }
    34% {
      opacity: 0.8;
    }
    41% {
      opacity: 0.72;
    }
    68% {
      opacity: 1;
    }
    81% {
      opacity: 0.84;
    }
  }
  .glow {
    color: #ffe2a0;
    border-radius: 4px;
    box-shadow:
      0 0 0 1px #ffe2a040,
      0 0 16px #ffc76a59;
    opacity: 0;
    transition: opacity 700ms;
  }
  .active .glow {
    opacity: 0.5;
  }
  .won .glow {
    opacity: 1;
    color: #fff6d8;
  }
  .still .candle i {
    animation: none;
  }
  .still :is(.veil, .glow, .candle) {
    transition: none;
  }
</style>
