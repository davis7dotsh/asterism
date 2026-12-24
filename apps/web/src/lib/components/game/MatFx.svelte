<!--
  Moments on a mat: light and marks that come, do one thing and go. Each is a plain record (see
  `Moment`) the mat adds and takes away again; everything here is drawn once and moved with
  transform, opacity and stroke offsets. `under` is drawn below the cards, on the cloth; `over`
  above them.
-->
<script lang="ts" module>
  import type { CardDef, EffectKind } from "@asterism/game";

  type Pt = { readonly x: number; readonly y: number };
  export type Seg = { readonly a: Pt; readonly b: Pt };

  export type Moment = { readonly id: number; readonly wait: number; readonly ms: number } & (
    | /** A link catches light: a scratch from the card just laid down, then a flame where the ports meet. */ {
        readonly t: "strike";
        readonly seg: Seg;
        readonly color: string;
        readonly k: number;
      }
    /** A link gives way: its two halves spring back into their cards. */
    | { readonly t: "snap"; readonly seg: Seg; readonly color: string }
    /** An effect goes off behind a card. */
    | { readonly t: "flash"; readonly at: Pt; readonly color: string; readonly k: number }
    /** What it did, in words, on the card itself. `line` 1 is under line 0. `cut`: another card speaks now. */
    | {
        readonly t: "label";
        readonly at: Pt;
        readonly line: 0 | 1;
        readonly cut?: boolean;
        readonly kind: EffectKind | null;
        readonly color: string;
        readonly text: string;
        readonly k: number;
      }
    /** The path lights up from its end to its start. */
    | { readonly t: "sweep"; readonly segs: ReadonlyArray<Seg> }
    /** A figure takes new light: it passes through every link it already had, `step` ms a link. */
    | {
        readonly t: "wave";
        readonly segs: ReadonlyArray<Seg & { readonly depth: number }>;
        readonly color: string;
        readonly step: number;
      }
    /** The link the focus just came through. */
    | { readonly t: "surge"; readonly seg: Seg }
    /** The last card rings like a bell and every string of the path sounds with it. */
    | { readonly t: "resonance"; readonly at: Pt; readonly segs: ReadonlyArray<Seg>; readonly color: string }
    /** The card before it on the path steps across, as an echo of itself. */
    | { readonly t: "echo"; readonly from: Pt; readonly to: Pt; readonly def: CardDef | null }
    /** A ward stops something and flies apart. */
    | { readonly t: "wardbreak"; readonly at: Pt }
  );
</script>

<script lang="ts">
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import { renderSymbol } from "@asterism/card-art";
  import type { Geo } from "#lib/game/geo.ts";
  import type { LookConfig } from "#lib/look.ts";

  let {
    moments,
    layer,
    geo,
    flipped,
    look,
    detail,
    reduced,
  }: {
    moments: ReadonlyArray<Moment>;
    layer: "under" | "over";
    geo: Geo;
    /** The mat is turned round: what is up on it is down on screen. */
    flipped: boolean;
    look: LookConfig;
    detail: "tiny" | "medium";
    reduced: boolean;
  } = $props();

  const len = (s: Seg) => Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
  /** Put something drawn along x from 0 onto a segment. */
  const along = (s: Seg) =>
    `translate(${s.a.x}px, ${s.a.y}px) rotate(${(Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x) * 180) / Math.PI}deg)`;
  /** Spark directions: thrown on past the joint, the way the match was struck. */
  const sparks = (m: { id: number; k: number }) =>
    Array.from({ length: 9 }, (_, i) => {
      const a = ((i / 9) * 2 - 1) * 2.3 + Math.sin(m.id * 7 + i * 13) * 0.35;
      const r = (20 + ((m.id * 17 + i * 29) % 26)) * (0.8 + m.k * 0.5);
      return { a: (a * 180) / Math.PI, r, d: ((i * 37) % 50) };
    });
  /** Words near the side of a mat move in until all of them lie on the cloth. */
  const inside = (x: number) => (node: HTMLElement) => {
    const half = (node.firstElementChild instanceof HTMLElement ? node.firstElementChild.offsetWidth : 0) / 2 - 6;
    node.style.left = `${half * 2 > geo.width ? geo.width / 2 : Math.max(half, Math.min(geo.width - half, x))}px`;
  };
  const shards = Array.from({ length: 14 }, (_, i) => (i / 14) * Math.PI * 2);
</script>

{#if layer === "under"}
  {#each moments as m (m.id)}
    {#if m.t === "flash"}
      <span class="flash" style:--k={m.k} style:--c={m.color} style:--ms="{m.ms}ms" style:--wait="{m.wait}ms" style:left="{m.at.x}px" style:top="{m.at.y}px"></span>
    {:else if m.t === "sweep" && !reduced}
      {#each m.segs as s, i (i)}
        <!-- End to start: the last step lights first, and the light runs back along it. -->
        <span class="run" style:transform={along({ a: s.b, b: s.a })} style:width="{len(s)}px"
          ><i style:--ms="{(m.ms / m.segs.length) * 1.6}ms" style:--wait="{(m.ms / m.segs.length) * (m.segs.length - 1 - i)}ms"></i></span
        >
      {/each}
    {:else if m.t === "wave"}
      {#each m.segs as s, i (i)}
        <span class="run wave" style:transform={along(s)} style:width="{len(s)}px" style:--c={m.color}
          ><i style:--ms="{m.step * 6}ms" style:--wait="{m.wait + s.depth * m.step}ms"></i></span
        >
      {/each}
    {:else if m.t === "surge"}
      <span class="run surge" style:transform={along(m.seg)} style:width="{len(m.seg)}px"><i style:--ms="{m.ms}ms" style:--wait="0ms"></i></span>
    {:else if m.t === "resonance" && !reduced}
      {#each m.segs as s, i (i)}
        {@const l = len(s)}
        <svg class="string" style:transform={along(s)} width={l} height="2" aria-hidden="true">
          {#each [1, -0.62] as amp, j (j)}
            <path d="M0 0Q{l / 2} {amp * Math.min(26, 8 + l * 0.08)} {l} 0" style:--c={m.color} style:--ms="{m.ms * 1.5}ms" style:--wait="{(m.segs.length - 1 - i) * 26}ms" />
          {/each}
        </svg>
      {/each}
    {/if}
  {/each}
{:else}
  {#each moments as m (m.id)}
    {#if m.t === "strike"}
      {@const l = len(m.seg)}
      <span class="strike" style:transform={along(m.seg)} style:--c={m.color} style:--k={0.85 + m.k * 0.6} style:--ms="{m.ms}ms" style:--wait="{m.wait}ms">
        {#if !reduced}<i class="scratch" style:width="{l}px"></i>{/if}
        <span class="joint" style:left="{l > 40 ? l : l / 2}px">
          <i class="pool"></i>
          {#if !reduced}
            <i class="flame"></i>
            {#each sparks(m) as s, i (i)}
              <i class="spark" style:rotate="{s.a}deg" style:--r="{s.r}px" style:--d="{s.d}ms"></i>
            {/each}
          {/if}
        </span>
      </span>
    {:else if m.t === "snap" && !reduced}
      {@const l = len(m.seg)}
      <span class="snap" style:transform={along(m.seg)} style:--c={m.color} style:--ms="{m.ms}ms" style:--wait="{m.wait}ms">
        <i style:width="{l / 2}px"></i><i class="far" style:width="{l / 2}px" style:left="{l / 2}px"></i>
      </span>
    {:else if m.t === "label"}
      <b class={["label", { cut: m.cut, still: reduced }]} {@attach inside(m.at.x)} style:left="{m.at.x}px" style:top="{m.at.y + (flipped ? -1 : 1) * geo.h * (m.line ? 0.14 : -0.12)}px" style:--c={m.color} style:--k={m.k} style:--ms="{m.ms}ms" style:--wait="{m.wait}ms">
        <span>{#if m.kind}{@html renderSymbol(m.kind, { color: m.color, size: 24 })}{/if}{m.text}</span>
      </b>
    {:else if m.t === "resonance"}
      <!-- Struck twice: the first ring is the card's, the second is the figure's. -->
      {#each reduced ? [0] : [0, 1, 2] as i (i)}
        <i class={["bell", { still: reduced }]} style:left="{m.at.x}px" style:top="{m.at.y}px" style:--c={i === 1 ? "#fffaf0" : m.color} style:--ms="{m.ms * 1.7}ms" style:--wait="{i * m.ms * 0.24}ms" style:--to={2.1 + i * 0.5}></i>
      {/each}
    {:else if m.t === "echo"}
      {#if !reduced}
        {#each [1, 2, 3, 4] as i (i)}
          <i class="after" style:left="{m.from.x + (m.to.x - m.from.x) * (i / 5)}px" style:top="{m.from.y + (m.to.y - m.from.y) * (i / 5)}px" style:--ms="{m.ms * 1.3}ms" style:--wait="{i * m.ms * 0.16}ms"></i>
        {/each}
      {/if}
      <span class={["shade", { still: reduced }]} style:left="{reduced ? m.to.x : m.from.x}px" style:top="{reduced ? m.to.y : m.from.y}px" style:--dx="{m.to.x - m.from.x}px" style:--dy="{m.to.y - m.from.y}px" style:--ms="{m.ms * 1.9}ms">
        <CardFace card={m.def} size={detail} {look} width={geo.w} state={{ face: "up" }} />
      </span>
    {:else if m.t === "wardbreak"}
      <span class="wardbreak" style:left="{m.at.x}px" style:top="{m.at.y}px" style:--ms="{m.ms}ms">
        <i class={["flare", { still: reduced }]}></i>
        {#if !reduced}
          {#each shards as a, i (i)}
            {@const ex = Math.max(-1, Math.min(1, Math.cos(a) * 1.42)) * (geo.w / 2 + 3)}
            {@const ey = Math.max(-1, Math.min(1, Math.sin(a) * 1.42)) * (geo.h / 2 + 3)}
            {@const out = 26 + ((i * 41) % 32)}
            <i
              class="shard"
              style:--x="{ex}px"
              style:--y="{ey}px"
              style:--dx="{ex + Math.cos(a) * out}px"
              style:--dy="{ey + Math.sin(a) * out}px"
              style:--a="{(a * 180) / Math.PI + 90}deg"
              style:--s="{(i % 2 ? 1 : -1) * (60 + ((i * 53) % 120))}deg"
            ></i>
          {/each}
        {/if}
      </span>
    {/if}
  {/each}
{/if}

<style>
  span,
  i,
  b,
  svg {
    position: absolute;
    pointer-events: none;
  }
  .flash {
    width: calc(var(--w) * 2.5);
    height: calc(var(--h) * 1.9);
    translate: -50% -50%;
    background: radial-gradient(closest-side, #fff8, var(--c) 34%, color-mix(in srgb, var(--c) 40%, transparent) 62%, transparent);
    opacity: 0;
    animation: flash var(--ms) ease-out var(--wait) both;
  }
  @keyframes flash {
    0% {
      opacity: 0;
      scale: 0.5;
    }
    16% {
      opacity: calc(0.62 * var(--k));
      scale: calc(0.8 * var(--k));
    }
    100% {
      opacity: 0;
      scale: calc(1.12 * var(--k));
    }
  }

  .run,
  .strike,
  .snap,
  .string {
    left: 0;
    top: 0;
    transform-origin: 0 0;
  }
  .run i {
    left: 0;
    top: -6px;
    width: 100%;
    height: 12px;
    border-radius: 6px;
    background: linear-gradient(transparent, #8fd4ff 30%, #fff 42% 58%, #8fd4ff 70%, transparent);
    transform-origin: 0 50%;
    opacity: 0;
    animation: run var(--ms) ease-out var(--wait) both;
  }
  .surge i {
    background: linear-gradient(transparent, #ffd98a 26%, #fff 40% 60%, #ffd98a 74%, transparent);
    animation-name: surge;
  }
  .wave i {
    background: linear-gradient(transparent, var(--c) 28%, #fff 42% 58%, var(--c) 72%, transparent);
  }
  @keyframes run {
    0% {
      transform: scaleX(0);
      opacity: 1;
    }
    45% {
      transform: scaleX(1);
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  }
  @keyframes surge {
    0% {
      transform: scaleX(0) scaleY(1.5);
      opacity: 1;
    }
    30% {
      transform: scaleX(1) scaleY(1.7);
      opacity: 1;
    }
    100% {
      transform: scaleX(1) scaleY(0.6);
      opacity: 0;
    }
  }

  /* A match struck: the scratch, the flare, and the steady light it leaves. */
  .scratch {
    left: 0;
    top: -3px;
    height: 6px;
    border-radius: 3px;
    background: linear-gradient(90deg, transparent, #ff9d3c 40%, #fff6d8 92%);
    transform-origin: 0 50%;
    opacity: 0;
    animation: scratch calc(var(--ms) * 0.5) linear var(--wait) both;
  }
  @keyframes scratch {
    0% {
      transform: scaleX(0);
      opacity: 1;
      animation-timing-function: cubic-bezier(0.5, 0, 0.9, 0.6);
    }
    34% {
      transform: scaleX(1);
      opacity: 1;
    }
    100% {
      transform: scaleX(1);
      opacity: 0;
    }
  }
  .joint {
    top: 0;
  }
  .pool {
    width: 260px;
    height: 260px;
    left: -130px;
    top: -130px;
    background: radial-gradient(closest-side, #ffcf8052, #ff9a3c22 42%, transparent);
    opacity: 0;
    animation: pool var(--ms) ease-out calc(var(--wait) + var(--ms) * 0.13) both;
  }
  @keyframes pool {
    12% {
      opacity: 1;
      scale: var(--k);
    }
    26% {
      opacity: 0.6;
    }
    34% {
      opacity: 0.74;
    }
    60% {
      opacity: 0.2;
    }
    100% {
      opacity: 0;
      scale: calc(var(--k) * 1.12);
    }
  }
  .flame {
    width: 56px;
    height: 56px;
    left: -28px;
    top: -28px;
    background:
      radial-gradient(closest-side, #fff 14%, #fff3c4 26%, transparent 46%),
      conic-gradient(from 8deg, transparent 0 5%, #ffe7a8 9%, transparent 13% 30%, #ffd37a 34%, transparent 38% 55%, #ffe7a8 59%, transparent 63% 80%, #ffd37a 84%, transparent 88%),
      radial-gradient(closest-side, #ffb545 22%, #ff7a2a70 48%, transparent 76%);
    -webkit-mask: radial-gradient(closest-side, #000 52%, transparent);
    mask: radial-gradient(closest-side, #000 52%, transparent);
    opacity: 0;
    animation: flame calc(var(--ms) * 0.72) ease-out calc(var(--wait) + var(--ms) * 0.12) both;
  }
  @keyframes flame {
    0% {
      opacity: 0;
      scale: 0.15;
      rotate: -30deg;
    }
    14% {
      opacity: 1;
      scale: calc(1.5 * var(--k));
    }
    34% {
      opacity: 0.95;
      scale: calc(0.82 * var(--k));
    }
    46% {
      opacity: 1;
      scale: calc(1.02 * var(--k));
    }
    100% {
      opacity: 0;
      scale: calc(0.5 * var(--k));
      rotate: 24deg;
    }
  }
  .spark {
    left: 0;
    top: -1px;
    width: 11px;
    height: 2.2px;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--c), #fff);
    transform-origin: 0 50%;
    opacity: 0;
    animation: spark calc(var(--ms) * 0.55) cubic-bezier(0.1, 0.7, 0.3, 1) calc(var(--wait) + var(--ms) * 0.13 + var(--d)) both;
  }
  @keyframes spark {
    0% {
      transform: translateX(3px) scaleX(0.4);
      opacity: 1;
    }
    60% {
      opacity: 1;
    }
    100% {
      transform: translateX(var(--r)) scaleX(0.3);
      opacity: 0;
    }
  }

  .snap i {
    left: 0;
    top: -3px;
    height: 6px;
    border-radius: 3px;
    background: linear-gradient(var(--c), #fff, var(--c));
    transform-origin: 0 50%;
    animation: recoil var(--ms) cubic-bezier(0.5, 0, 0.8, 0.4) var(--wait) both;
  }
  .snap .far {
    transform-origin: 100% 50%;
  }
  @keyframes recoil {
    0% {
      transform: scaleY(1.7);
      opacity: 1;
    }
    30% {
      transform: scaleX(0.82) scaleY(1);
    }
    100% {
      transform: scaleX(0);
      opacity: 0.4;
    }
  }

  .label {
    z-index: 8;
    font-family: var(--font-serif);
    font-size: clamp(17px, calc(var(--w) * 0.26), 30px);
    line-height: 1;
    white-space: nowrap;
    font-variant-numeric: lining-nums;
    color: #fff6df;
  }
  .label span {
    display: flex;
    align-items: center;
    gap: 5px;
    transform: translate(-50%, -50%);
    padding: 3px 11px 5px 7px;
    border-radius: 6px;
    background: radial-gradient(closest-side, #0a0714eb 55%, #0a0714b8 80%, #0a071400);
    text-shadow:
      0 0 3px #0a0714,
      0 0 5px #0a0714,
      0 1px 8px #0a0714;
    opacity: 0;
    animation: say var(--ms) cubic-bezier(0.2, 0.8, 0.2, 1) var(--wait) both;
  }
  .label.cut {
    opacity: 0;
    transition: opacity calc(110ms * var(--pace));
  }
  .label :global(svg) {
    width: 0.92em;
    height: 0.92em;
    flex: none;
    filter: drop-shadow(0 0 2px #0a0714) drop-shadow(0 0 5px var(--c));
  }
  @keyframes say {
    0% {
      opacity: 0;
      translate: 0 12px;
      scale: 0.7;
    }
    14% {
      opacity: 1;
      translate: 0 0;
      scale: calc(1.1 * var(--k));
    }
    24% {
      scale: var(--k);
    }
    76% {
      opacity: 1;
      translate: 0 -3px;
    }
    100% {
      opacity: 0;
      translate: 0 -10px;
      scale: var(--k);
    }
  }

  /* Resonance: the strings of the path, plucked. */
  .string {
    overflow: visible;
  }
  .string path {
    fill: none;
    stroke: var(--c);
    stroke-width: 3;
    stroke-linecap: round;
    opacity: 0;
    animation: pluck var(--ms) linear var(--wait) both;
  }
  .string path + path {
    stroke: #fffaf0;
    stroke-width: 1.5;
  }
  @keyframes pluck {
    0% {
      transform: scaleY(0);
      opacity: 1;
    }
    7% {
      transform: scaleY(1);
      opacity: 1;
    }
    16% {
      transform: scaleY(-0.9);
    }
    25% {
      transform: scaleY(0.78);
    }
    34% {
      transform: scaleY(-0.66);
    }
    43% {
      transform: scaleY(0.54);
    }
    52% {
      transform: scaleY(-0.42);
      opacity: 0.9;
    }
    61% {
      transform: scaleY(0.31);
    }
    70% {
      transform: scaleY(-0.21);
    }
    80% {
      transform: scaleY(0.12);
      opacity: 0.6;
    }
    100% {
      transform: scaleY(0);
      opacity: 0;
    }
  }
  .bell {
    width: var(--w);
    height: var(--h);
    translate: -50% -50%;
    border: 2.5px solid var(--c);
    border-radius: 10px;
    box-shadow:
      0 0 14px var(--c),
      inset 0 0 14px var(--c);
    opacity: 0;
    animation: bell var(--ms) cubic-bezier(0.12, 0.7, 0.3, 1) var(--wait) both;
  }
  @keyframes bell {
    0% {
      scale: 0.96;
      opacity: 0;
    }
    8% {
      opacity: 1;
    }
    100% {
      scale: var(--to);
      opacity: 0;
    }
  }

  /* Echo: the card before it, stepping across in outline, and its likeness settling on the next. */
  .after {
    width: var(--w);
    height: var(--h);
    translate: -50% -50%;
    border: 1.8px solid #e6dcff;
    border-radius: 7px;
    background: #cdbcff1f;
    opacity: 0;
    animation: after var(--ms) ease-out var(--wait) both;
  }
  @keyframes after {
    0% {
      opacity: 0;
      scale: 0.94;
    }
    20% {
      opacity: 0.85;
      scale: 1;
    }
    100% {
      opacity: 0;
      scale: 1.03;
    }
  }
  .shade {
    width: var(--w);
    height: var(--h);
    margin: calc(var(--h) / -2) 0 0 calc(var(--w) / -2);
    border-radius: 6px;
    outline: 2px solid #e6dcff;
    animation: step-across var(--ms) cubic-bezier(0.4, 0, 0.2, 1) both;
  }
  .shade :global(.card-face) {
    position: static;
  }
  @keyframes step-across {
    0% {
      transform: none;
      opacity: 0;
    }
    12% {
      opacity: 0.8;
    }
    52% {
      transform: translate(var(--dx), var(--dy)) scale(1.03);
      opacity: 0.74;
    }
    70% {
      transform: translate(var(--dx), var(--dy));
      opacity: 0.6;
    }
    100% {
      transform: translate(var(--dx), var(--dy)) scale(1.16);
      opacity: 0;
    }
  }

  .flare {
    width: calc(var(--w) + 12px);
    height: calc(var(--h) + 12px);
    translate: -50% -50%;
    border: 5px solid #bffaf3;
    border-radius: 11px;
    box-shadow:
      0 0 22px #6fd0c8,
      inset 0 0 26px #6fd0c8cc;
    opacity: 0;
    animation: flare calc(var(--ms) * 0.62) ease-out both;
  }
  @keyframes flare {
    0% {
      opacity: 0;
      scale: 1.06;
    }
    18% {
      opacity: 1;
      scale: 1;
    }
    34% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      scale: 1.1;
    }
  }
  /* Less motion: the same marks, in place, coming and going. */
  .label.still span,
  .still:is(.bell, .shade, .flare) {
    animation-name: appear;
  }
  .still.bell {
    scale: 1.12;
  }
  @keyframes appear {
    0%,
    100% {
      opacity: 0;
    }
    18%,
    64% {
      opacity: 0.9;
    }
  }
  .shard {
    left: -8px;
    top: -2px;
    width: 17px;
    height: 4px;
    border-radius: 2px;
    background: linear-gradient(90deg, #6fd0c8, #eafffc, #6fd0c8);
    opacity: 0;
    animation: shard calc(var(--ms) * 0.82) cubic-bezier(0.1, 0.7, 0.3, 1) calc(var(--ms) * 0.2) both;
  }
  @keyframes shard {
    0% {
      transform: translate(var(--x), var(--y)) rotate(var(--a));
      opacity: 1;
    }
    55% {
      opacity: 1;
    }
    100% {
      transform: translate(var(--dx), var(--dy)) rotate(calc(var(--a) + var(--s))) scale(0.5);
      opacity: 0;
    }
  }
</style>
