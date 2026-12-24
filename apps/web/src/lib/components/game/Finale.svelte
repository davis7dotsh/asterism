<!--
  The end of a game: the winner's Great Work itself, turning over in a wheel of light, then what
  was achieved, how far each side got, and what next. It stays until you choose; a click on the
  dark around it goes back to the final board, where the same choices wait on the shelf.
-->
<script lang="ts">
  import { type Seat, getCard } from "@asterism/game";
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import type { Table } from "#lib/game/table.svelte.ts";
  import type { LookConfig } from "#lib/look.ts";
  import { modal } from "#lib/ui/modal.ts";
  import { goalFor, pipChain, raceOf, wonWith } from "#lib/game/hud.ts";
  import { ringPath, sketch } from "#lib/game/marks.ts";
  import { rng, stroke } from "#lib/theme/pencil.ts";

  let {
    table,
    look,
    ratio,
    width,
    height,
    compact = false,
    ondone,
  }: {
    table: Table;
    look: LookConfig;
    ratio: number;
    width: number;
    /** Of the whole table, in its own pixels: the painting is as large as leaves room for the words. */
    height: number;
    compact?: boolean;
    ondone: () => void;
  } = $props();

  let view = $derived(table.shown!);
  let winner = $derived(view.winner);
  let seat = $derived(table.seat);
  let tone = $derived(winner === "draw" ? "draw" : seat === null || winner === seat ? "win" : "loss");
  let title = $derived(
    winner === "draw" || winner === null ? "Drawn" : winner === seat ? "You win" : `${table.seatName(winner)} wins`,
  );
  /** Little height, as on a phone on its side: the words stand beside the painting. */
  let low = $derived(!compact && height < 560);
  /** One line, however long the name. */
  let titleSize = $derived(Math.min(compact || low ? 54 : 78, (width * (low ? 0.5 : 0.92)) / (title.length * 0.47)));
  let work = $derived(winner === "draw" || winner === null ? null : getCard(view.players[winner].greatWork));
  /** The game turn as a player counts it: their own. */
  let round = $derived(Math.ceil(view.turn / 2));
  let how = $derived.by(() => {
    if (winner === "draw" || winner === null) return `No Great Work after ${round} turns each`;
    const { current, target } = view.players[winner].progress;
    if (current < target) return `${table.seatName(winner === 0 ? 1 : 0)} conceded on turn ${round}`;
    return `${wonWith(goalFor(view, winner), current, view.config)} on turn ${round}`;
  });
  let sides = $derived(
    ([table.bottom, table.opponent()] as const).map((s: Seat) => ({
      seat: s,
      name: table.seatName(s),
      work: getCard(view.players[s].greatWork).name,
      won: winner === s,
      ...raceOf(view, s),
      chain: pipChain(view.players[s].progress.target, 230, 16, s + 5),
    })),
  );
  let cardW = $derived(Math.min(236, (height * (low ? 0.62 : compact ? 0.36 : 0.43)) / ratio));

  /** Gold flecks let go from the wheel: where each starts, where it drifts, when. */
  const SPARKS = (() => {
    const r = rng(311);
    return Array.from({ length: 42 }, () => {
      const a = r() * 6.283;
      const far = 210 + r() * 330;
      return {
        x: Math.cos(a) * 96,
        y: Math.sin(a) * 96,
        dx: Math.cos(a) * far,
        dy: Math.sin(a) * far * 0.8 + 60,
        turn: (r() - 0.5) * 500,
        late: 250 + r() * 900,
        ms: 1500 + r() * 1500,
        d: stroke(r, -5 - r() * 5, 0, 5 + r() * 5, 0, 0.8, 9999),
      };
    });
  })();

  /**
   * The wheel, drawn once: rays as single pencil strokes pressed hard where they leave the
   * ring (long ones gone over twice), the rings a turn and a bit each. Its middle is left for the painting.
   */
  const WHEEL = (() => {
    const r = rng(1207);
    // Light: short strokes flying out from the ring, crowded close to it.
    const light = ["", "", ""];
    for (let i = 0; i < 520; i++) {
      const t = r() ** 2.3;
      const rad = 124 + t * 190;
      const a = r() * 6.283;
      const lean = a + (r() - 0.5) * 0.4;
      // Longest and closest together by the ring, short and few far out.
      const l = (9 + r() * 15) * (1.15 - t * 0.8);
      const [x, y] = [Math.cos(a) * rad, Math.sin(a) * rad];
      light[t < 0.12 ? 0 : t < 0.38 ? 1 : 2] += stroke(r, x, y, x + Math.cos(lean) * l, y + Math.sin(lean) * l, 0.7, 9999);
    }
    // Rays: each one a stroke that starts firm at the ring and thins to nothing, a few of the long ones burnished pale down the middle.
    const rays = ["", "", ""];
    for (let i = 0; i < 36; i++) {
      const a = (i * 10 * Math.PI) / 180 + (r() - 0.5) * 0.04;
      const long = i % 3 === 0;
      const from = 131 + r() * 4;
      const to = (long ? 210 : 168) + (r() - 0.5) * 16;
      const half = (long ? 2.1 : 1.3) * (0.85 + r() * 0.3);
      const at = (rad: number, side = 0) => [Math.sin(a) * rad + Math.cos(a) * side, -Math.cos(a) * rad + Math.sin(a) * side] as const;
      const bend = (r() - 0.5) * 1.6;
      const [l, rt, tip] = [at(from, -half), at(from, half), at(to, bend)];
      const [m1, m2] = [at(from + (to - from) * 0.55, -half * 0.55 + bend * 0.4), at(from + (to - from) * 0.55, half * 0.55 + bend * 0.4)];
      const p = (q: readonly [number, number]) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
      rays[long ? 0 : 1] += `M${p(l)}Q${p(m1)} ${p(tip)}Q${p(m2)} ${p(rt)}Z`;
      if (long && i % 2 === 0) {
        const [c1, c2] = [at(from + 3, 0.2), at(from + (to - from) * 0.5, bend * 0.3)];
        rays[2] += stroke(r, c1[0], c1[1], c2[0], c2[1], 0.3, 30);
      }
    }
    const glyphs = Array.from({ length: 12 }, (_, i) => {
      const s = (r() - 0.5) * 0.8;
      return {
        turn: i * 30 + (r() - 0.5) * 2,
        d: sketch(i + 20, [
          i % 3 === 0
            ? [[0, -6], [5, s], [s, 6], [-5, s], [0, -6]]
            : i % 3 === 1
              ? [[-4, -4], [4, 4]]
              : [[s, -6], [s, 6]],
          ...(i % 3 === 1 ? [[[4, -4], [-4, 4]] as const] : i % 3 === 2 ? [[[-6, s], [6, s]] as const] : []),
        ]).d,
      };
    });
    return {
      light,
      rays,
      rings: [ringPath(r, 0, 0, 120, 1.06, 0.012), ringPath(r, 0, 0, 108, 1.04, 0.012)],
      again: ringPath(r, 0.8, -0.6, 121.6, 0.55, 0.012),
      glyphs,
    };
  })();
</script>

<div
  class={["finale", tone, { compact, low }]}
  role="dialog"
  aria-label={title}
  aria-modal="true"
  tabindex="-1"
  {@attach modal}
  onclick={(e) => e.target instanceof Element && !e.target.closest(".words") && ondone()}
  onkeydown={(e) => e.key === "Enter" && e.target === e.currentTarget && ondone()}
>
  <div class="wash"></div>
  <div class="stage">
    <div class="centre" style:width="{cardW}px" style:height="{cardW * ratio}px">
      <svg class="wheel" viewBox="-200 -200 400 400" aria-hidden="true" style:width="{cardW * 3.12}px" style:height="{cardW * 3.12}px">
        <g class="light">
          <path d={WHEEL.light[2]} opacity="0.2" stroke-width="0.9" />
          <path d={WHEEL.light[1]} opacity="0.38" stroke-width="1.1" />
          <path d={WHEEL.light[0]} opacity="0.6" stroke-width="1.4" />
        </g>
        <g class="rays">
          <path d={WHEEL.rays[0]} class="long" />
          <path d={WHEEL.rays[1]} />
          <path d={WHEEL.rays[2]} class="core" />
        </g>
        <g class="ring">
          <path d={WHEEL.rings[0]} />
          <path d={WHEEL.again} class="thin" />
          <path d={WHEEL.rings[1]} class="thin" />
          {#each WHEEL.glyphs as g, i (i)}
            <path d={g.d} transform="rotate({g.turn}) translate(0 -114)" />
          {/each}
        </g>
        {#if tone === "win"}
          <g class="sparks">
            {#each SPARKS as s, i (i)}
              <path d={s.d} style:--x="{s.x}px" style:--y="{s.y}px" style:--dx="{s.dx}px" style:--dy="{s.dy}px" style:--turn="{s.turn}deg" style:animation-delay="{s.late}ms" style:animation-duration="{s.ms}ms" />
            {/each}
          </g>
        {/if}
      </svg>
      {#if work}
        <div class="card">
          <div class="side back"><CardFace card={null} size="medium" {look} width={cardW} /></div>
          <div class="side front"><CardFace card={work} size="large" {look} width={cardW} /></div>
        </div>
      {/if}
    </div>

    <div class="words">
      <div class="title" style:font-size="{titleSize}px">{title}</div>
      <p class="how">{how}</p>
      <div class="sides">
        {#each sides as s (s.seat)}
          <div class={["side-score", { won: s.won }]}>
            <span class="who">{s.name}</span>
            <span class="tally"><b>{s.current}</b>/{s.target}</span>
            <svg width="230" height="16" viewBox="0 0 230 16" aria-hidden="true">
              {#each s.chain.links as d, i (i)}<path {d} class={["bond", { on: i + 1 < s.current }]} />{/each}
              {#each s.chain.pips as p, i (i)}<path d={p.d} class={["pip", { on: i < s.current }]} />{/each}
            </svg>
            <span class="of">{s.work}</span>
          </div>
        {/each}
      </div>
      <div class="deeds">
        {#if seat !== null}
          <button type="button" class="ui-btn ui-primary ui-big" disabled={table.session.rematchPending} onclick={() => table.session.rematch()}>
            {table.session.rematchPending ? "Waiting for them…" : (table.session.rematchLabel ?? "Rematch")}
          </button>
          {#if table.session.changeSetup}
            <button type="button" class="ui-btn ui-big" onclick={() => table.session.changeSetup?.()}>Change deck</button>
          {/if}
        {/if}
        <button type="button" class="ui-btn ui-big" onclick={ondone}>See the board</button>
        <a href="/" class="ui-btn ui-big">Leave</a>
      </div>
    </div>
  </div>
</div>

<style>
  .finale {
    position: absolute;
    inset: 0;
    z-index: 70;
    outline: none;
    cursor: pointer;
    --c: #f3dfa6;
    --c2: #d8b66a;
    --fill: var(--tx-tint-win);
  }
  .loss {
    --c: #e9b3a6;
    --c2: #b0485a;
    --fill: var(--tx-tint-loss);
  }
  .draw {
    --c: #cfd6ff;
    --c2: #7c86c9;
    --fill: var(--tx-tint-draw);
  }
  /* The room is worked over in dark pencil. */
  .wash {
    position: absolute;
    inset: 0;
    background: var(--tx-veil) #07060dd9;
    animation: fade 500ms ease-out both;
  }
  .loss .wash {
    background-color: #07060dc4;
  }
  .stage {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 46px;
  }
  .centre {
    position: relative;
    flex: none;
  }
  .wheel {
    position: absolute;
    left: 50%;
    top: 50%;
    translate: -50% -50%;
    overflow: visible;
    fill: none;
    stroke: var(--c);
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  /* Light in the outcome's colour: short strokes flying off the ring, pressed lightly so the paper shows. */
  .light {
    stroke: var(--c2);
    stroke-dasharray: 9 1.2 5 0.8 13 1.5;
    animation: fade 900ms ease-out 250ms both;
  }
  .rays path {
    fill: var(--c2);
    stroke: var(--c2);
    stroke-width: 0.5;
    opacity: 0.8;
  }
  .rays .long {
    fill: var(--c);
    stroke: var(--c);
    opacity: 0.9;
  }
  .rays .core {
    fill: none;
    stroke: #fffaf0;
    stroke-width: 1.1;
    opacity: 0.9;
  }
  .rays {
    transform-origin: 0 0;
    animation:
      burst 900ms cubic-bezier(0.2, 0.9, 0.2, 1) 250ms both,
      spin 60s linear infinite;
  }
  .ring {
    stroke-width: 2.2;
    transform-origin: 0 0;
    animation: wheel 1100ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  .ring .thin {
    stroke-width: 1;
    opacity: 0.7;
  }
  .sparks path {
    stroke: #ffe9a8;
    stroke-width: 2.2;
    opacity: 0;
    transform-origin: 0 0;
    animation: drift 2200ms cubic-bezier(0.1, 0.6, 0.4, 1) both;
  }
  @keyframes drift {
    0% {
      opacity: 0;
      transform: translate(var(--x), var(--y));
    }
    12% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translate(var(--dx), var(--dy)) rotate(var(--turn));
    }
  }
  /* The painting comes up from the table on its back and turns over in the light. */
  .card {
    position: absolute;
    inset: 0;
    transform-style: preserve-3d;
    animation: turn 900ms cubic-bezier(0.25, 0.8, 0.25, 1) 120ms both;
  }
  .side {
    position: absolute;
    inset: 0;
    backface-visibility: hidden;
    filter: drop-shadow(0 18px 26px #000c);
  }
  .back {
    transform: rotateY(180deg);
  }
  @keyframes turn {
    from {
      opacity: 0;
      transform: perspective(1100px) translateY(190px) scale(0.5) rotateY(180deg);
    }
    25% {
      opacity: 1;
    }
    to {
      transform: perspective(1100px) rotateY(0deg);
    }
  }
  .words {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    cursor: default;
    animation: rise 700ms cubic-bezier(0.2, 0.8, 0.2, 1) 620ms both;
  }
  /* Dark pencil worked in behind the words, so they read over the rays. */
  .words::before {
    content: "";
    position: absolute;
    inset: -34px -170px -30px;
    z-index: -1;
    background: var(--tx-patch-night) center / 100% 100% no-repeat;
  }
  .title {
    font-family: var(--font-serif);
    white-space: nowrap;
    font-weight: 600;
    line-height: 0.95;
    padding-bottom: 0.06em;
    background: var(--fill) 0 50% / auto 1.2em repeat-x;
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
  .how {
    margin: 4px 0 0;
    font-size: 18px;
    color: var(--c);
  }
  .sides {
    display: flex;
    gap: 54px;
    margin: 18px 0 20px;
  }
  .side-score {
    display: grid;
    grid-template-columns: 1fr auto;
    row-gap: 3px;
    width: 230px;
    text-align: left;
    color: var(--ink-soft);
    align-items: baseline;
  }
  .side-score svg,
  .of {
    grid-column: 1 / -1;
  }
  .who {
    font-family: var(--font-serif);
    font-size: 23px;
    font-weight: 600;
    line-height: 1.1;
    color: #fff;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tally {
    font-size: 16px;
    font-variant-numeric: tabular-nums;
  }
  .tally b {
    font-size: 24px;
    color: #fff;
  }
  .of {
    font-size: 14px;
  }
  .side-score svg {
    fill: #0b0820;
    stroke: #cdbb8f;
    stroke-width: 1.1;
    stroke-linecap: round;
    stroke-linejoin: round;
    overflow: visible;
  }
  .bond,
  .pip {
    opacity: 0.5;
  }
  .bond.on,
  .pip.on {
    opacity: 1;
    stroke: #ffe9b8;
    fill: #ffd37a;
  }
  .side-score:not(.won) .on {
    stroke: #d9c79a;
    fill: #b5914c;
  }
  .deeds {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 12px;
  }
  .low .stage {
    flex-direction: row;
    gap: 110px;
  }
  .low .words::before {
    inset: -30px -40px;
  }
  .low .sides {
    gap: 34px;
    margin: 14px 0 16px;
  }
  .compact .stage {
    gap: 34px;
  }
  .compact .how {
    font-size: 16px;
  }
  .compact .sides {
    flex-direction: column;
    gap: 14px;
    margin: 14px 0;
  }
  .compact .deeds {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 9px;
    text-align: center;
  }
  .compact .deeds :global(.ui-btn) {
    padding: 10px 14px;
    font-size: 15px;
  }
  @keyframes fade {
    from {
      opacity: 0;
    }
  }
  @keyframes burst {
    from {
      scale: 0.2;
      opacity: 0;
    }
  }
  @keyframes spin {
    to {
      rotate: 360deg;
    }
  }
  @keyframes wheel {
    from {
      scale: 1.8;
      rotate: -90deg;
      opacity: 0;
    }
  }
  @keyframes rise {
    from {
      opacity: 0;
      translate: 0 30px;
    }
  }
</style>
