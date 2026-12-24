<!--
  A small static mat for the Design Lab and the rules: real card faces on a cloth, with sight
  lines, a traced path and constellation power drawn over it in pencil. The cloth is the game's,
  without its bright cross-grain and worked darker, so the drawing over it leads.
-->
<script lang="ts">
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import { type CardId, constellations, getCard, indexCell, previewInvoke, sightlines } from "@asterism/game";
  import { OPPOSITE, cellBox, cellCenter, fitMat, portPoint } from "#lib/game/geo.ts";
  import { ratioOf, reversedView, type LookConfig, DEFAULT_LOOK } from "#lib/look.ts";
  import { CLOTHS } from "#lib/theme/patterns.ts";
  import type { DemoBoard } from "./boards.ts";
  import { arrowHead, at, drawn } from "#lib/theme/pencil.ts";
  import { sketch } from "./sketch.ts";

  sketch("mat", "steps");

  let {
    board,
    width = 220,
    height = 150,
    path = [],
    look = DEFAULT_LOOK,
    cloth = 0,
  }: {
    board: DemoBoard;
    width?: number;
    height?: number;
    path?: ReadonlyArray<CardId>;
    look?: LookConfig;
    cloth?: 0 | 1;
  } = $props();

  const PAD = 12;
  /** Where this mat sits on the cloth and its star chart, so no two mats show the same patch. */
  const uid = $props.id();
  const patch = `${at(`${uid}s`)}, ${at(`${uid}p`)}, ${at(`${uid}g`)}`;
  let config = $derived(board.config);
  let geo = $derived(fitMat(width - PAD * 2, height - PAD * 2, config.cols, config.rows, ratioOf(look)));
  let slots = $derived(
    board.mats[0].flatMap((s, i) => (s ? [{ slot: s, cell: indexCell(config, i) }] : [])),
  );
  let where = $derived(new Map(slots.map((s) => [s.slot.id, s.cell])));
  let lines = $derived.by(() => {
    const seen = new Set<string>();
    return sightlines(board, 0).flatMap((l) => {
      const a = portPoint(geo, where.get(l.from)!, l.port);
      if (!l.hit) return [];
      const key = [l.from, l.hit].sort().join("|");
      if (l.connected && seen.has(key)) return [];
      seen.add(key);
      const b = portPoint(geo, where.get(l.hit)!, OPPOSITE[l.port]);
      const id = `${l.from}${l.port}`;
      return [{ key: id, connected: l.connected, ...drawn(id, a.x, a.y, b.x, b.y, 0.6) }];
    });
  });
  let groups = $derived(constellations(board, 0));
  /** Resonance: the card that ends the path and resolves twice. */
  let twice = $derived(path.length > 0 ? (previewInvoke(board, 0, path).find((c) => c.twice)?.card ?? null) : null);
  let pathPts = $derived(path.flatMap((id) => (where.has(id) ? [cellCenter(geo, where.get(id)!)] : [])));
  /** The path, one drawn stroke per jump, with an arrowhead where it shows between the cards. */
  let trace = $derived(
    pathPts.slice(1).flatMap((b, i) => {
      const a = pathPts[i];
      if (!a) return [];
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const ux = (b.x - a.x) / len;
      const uy = (b.y - a.y) / len;
      return [
        {
          key: i,
          ...drawn(`path${i}`, a.x, a.y, b.x, b.y, 0.5),
          head: arrowHead(`head${i}`, (a.x + b.x) / 2 + ux * 4, (a.y + b.y) / 2 + uy * 4, ux, uy, Math.min(7, geo.w * 0.14)),
        },
      ];
    }),
  );
  let ox = $derived((width - geo.width) / 2);
  let oy = $derived((height - geo.height) / 2);
  let c = $derived(CLOTHS[cloth]);
</script>

<div
  class={["mini", { wide: width > 300 }]}
  style:width="{width}px"
  style:height="{height}px"
  style:background="var(--sk-mat-shade{cloth ? '-2' : ''}), {c.pattern}, {c.ground}"
  style:background-position={patch}
>
  <div class="grid" style:left="{ox}px" style:top="{oy}px" style:width="{geo.width}px" style:height="{geo.height}px">
    {#each Array.from({ length: config.cols * config.rows }, (_, i) => indexCell(config, i)) as cell (cell.y * config.cols + cell.x)}
      {@const b = cellBox(geo, cell)}
      <span class="cell" style:left="{b.x}px" style:top="{b.y}px" style:width="{geo.w}px" style:height="{geo.h}px"></span>
    {/each}
    <svg width={geo.width} height={geo.height} class="lines" aria-hidden="true">
      {#each lines as l (l.key)}
        <g class={l.connected ? "on" : "off"}>
          <path class="under" d={l.main} />
          <path d={l.main} />
          {#if l.connected}<path class="again" d={l.again} />{/if}
        </g>
      {/each}
      {#each trace as t (t.key)}
        <g class="path">
          <path class="under" d={t.main + t.head} />
          <path d={t.main} />
          <path class="again" d={t.again} />
          <path class="head" d={t.head} />
        </g>
      {/each}
    </svg>
    {#each slots as { slot, cell } (slot.id)}
      {@const b = cellBox(geo, cell)}
      <span class={["card", { traced: path.includes(slot.id) }]} style:left="{b.x}px" style:top="{b.y}px">
        <CardFace
          card={getCard(slot.def)}
          size="tiny"
          {look}
          width={geo.w}
          state={{ face: slot.face, reversed: slot.reversed, reversedView: reversedView(config) }}
        />
        {#if path.includes(slot.id)}<i class="step">{path.indexOf(slot.id) + 1}</i>{/if}
        {#if slot.id === twice}<i class="twice">×2</i>{/if}
      </span>
    {/each}
    {#each groups as g (g.cards[0])}
      {@const b = cellBox(geo, where.get(g.cards[0]!)!)}
      <span class="badge" style:left="{b.x - 8}px" style:top="{b.y - 8}px">{g.power}</span>
    {/each}
  </div>
</div>

<style>
  .mini {
    position: relative;
    border-radius: var(--radius);
  }
  /* The cloth's border, drawn round it. */
  .mini::after {
    content: "";
    position: absolute;
    inset: 0;
    border: 1px solid transparent;
    border-image: var(--px-edge-gold);
    pointer-events: none;
  }
  .wide::after {
    border-image: var(--px-frame-gold);
  }
  .grid {
    position: absolute;
  }
  /* An empty place: a faint dashed outline, no two neighbours the same drawing. */
  .cell {
    position: absolute;
    background: var(--sk-cell-1) center / 100% 100% no-repeat;
  }
  .cell:nth-child(3n + 2) {
    background-image: var(--sk-cell-2);
  }
  .cell:nth-child(3n) {
    background-image: var(--sk-cell-3);
  }
  .lines {
    position: absolute;
    left: 0;
    top: 0;
    overflow: visible;
  }
  path {
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  /* Every line is laid over a dark pass of the same stroke, so it reads on any cloth. */
  .under {
    stroke: #0a0d26;
    stroke-width: 5.5;
    opacity: 0.85;
  }
  /* A link: warm ivory, drawn twice, the pencil skipping here and there. */
  .on path:not(.under) {
    stroke: #f6ecd4;
    stroke-width: 1.9;
    stroke-dasharray: 13 0.6 7 0.5 19 0.7;
    stroke-linecap: butt;
  }
  .on .again {
    stroke-width: 1.3;
    stroke-dasharray: 8 1.2 15 0.8 5 1;
    opacity: 0.85;
  }
  /* A line of sight that does not connect: short dashes ticked in by hand, no two alike. */
  .off .under {
    stroke-width: 4.4;
    opacity: 0.7;
  }
  .off path:not(.under) {
    stroke: #dfd6dc;
    stroke-width: 1.6;
    stroke-dasharray: 3.4 3 2 3.8 4.4 3.2 2.6 3.4;
  }
  /* The traced path: sky blue over dark indigo, with a pale pass crossing it. */
  .path .under {
    stroke-width: 7;
  }
  .path path:not(.under) {
    stroke: #58b4ff;
    stroke-width: 2.7;
    stroke-dasharray: 15 0.7 9 0.6 21 0.8;
    stroke-linecap: butt;
  }
  .path .again {
    stroke: #c4e6ff;
    stroke-width: 1.3;
    stroke-dasharray: 7 2 12 2.5 5 1.5;
    opacity: 0.95;
  }
  .path .head {
    stroke-width: 2.3;
    stroke-dasharray: none;
    stroke-linecap: round;
  }
  .card {
    position: absolute;
    line-height: 0;
  }
  /* A card on the traced path: a blue line round it with a fringe of light strokes. */
  .traced::after {
    content: "";
    position: absolute;
    inset: -8.4% -16.7%;
    background: var(--sk-glow-path) center / 100% 100% no-repeat;
    pointer-events: none;
  }
  .step {
    position: absolute;
    z-index: 1;
    left: 50%;
    top: -9px;
    translate: -50% 0;
    width: 18px;
    height: 18px;
    background: var(--sk-step-1) center / contain no-repeat;
    color: #03101c;
    font-size: 10px;
    font-style: normal;
    font-weight: 700;
    line-height: 18px;
    text-align: center;
  }
  .card:nth-of-type(2n) .step {
    background-image: var(--sk-step-2);
  }
  .card:nth-of-type(3n) .step {
    background-image: var(--sk-step-3);
  }
  .twice {
    position: absolute;
    z-index: 1;
    left: 50%;
    bottom: -9px;
    translate: -50% 0;
    padding: 0 7px;
    background: var(--px-burnish-gold) #cfa750;
    border: 1px solid transparent;
    border-image: var(--px-edge-gilt);
    border-radius: 3px;
    color: #1a0f08;
    font-size: 13px;
    font-style: normal;
    font-weight: 700;
    line-height: 17px;
  }
  .badge {
    position: absolute;
    width: 18px;
    height: 18px;
    margin: -1px;
    background: var(--sk-badge-1) center / contain no-repeat;
    color: #f3dfa6;
    font-size: 10px;
    font-weight: 600;
    line-height: 18px;
    text-align: center;
  }
  .badge:nth-of-type(2n) {
    background-image: var(--sk-badge-2);
  }
</style>
