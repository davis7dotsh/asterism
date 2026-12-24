<!--
  The reading table: a plum cloth across the whole window from here down, its far edge worked
  with moons between two gold rules, and lit candles standing on it out at the sides, where
  nothing is ever set. What is on the table goes inside.
-->
<script module lang="ts">
  import { rule, shading } from "./pencil.ts";
  import { PAL, moonPhases, starField } from "./patterns.ts";

  const CLOTH = `${starField("#e9a9ff", 460, 17)}, ${shading(
    [
      { color: "#5c1f5a", pressure: 0.3, angle: -32, length: 170, firm: 0 },
      { color: "#8a3f8c", pressure: 0.05, angle: 24, length: 120, firm: 0 },
      { color: "#1e0c30", pressure: 0.12, angle: -14, length: 150, firm: 0 },
    ],
    { size: 360, seed: 61, tooth: 0.3 },
  )}`;
  const MOONS = moonPhases(PAL.gold, 30, 4);
  const HEM = rule(PAL.gold, { pressure: 0.55, seed: 12, span: 640 });
  const HEM_2 = rule(PAL.gold, { pressure: 0.36, seed: 15, span: 520 });
</script>

<script lang="ts">
  import type { Snippet } from "svelte";
  import Candle from "./Candle.svelte";

  let { children }: { children: Snippet } = $props();
  /** Out at the sides: the page column never reaches these. `x` is from that side's edge. */
  const CANDLES = [
    { side: "left", x: 26, y: 34, w: 42, height: 92, seed: 2 },
    { side: "left", x: 84, y: 8, w: 34, height: 58, seed: 5 },
    { side: "right", x: 30, y: 40, w: 40, height: 78, seed: 3 },
    { side: "right", x: 88, y: 12, w: 36, height: 118, seed: 7 },
  ] as const;
</script>

<section class="laid" style:--cloth={CLOTH} style:--moons={MOONS} style:--hem={HEM} style:--hem-2={HEM_2}>
  <div class="cloth"></div>
  {#each CANDLES as c (c.seed)}
    <span class={["stand", c.side]} style:--x="{c.x}px" style:--y="{c.y}px" style:--w="{c.w}px">
      <Candle height={c.height} seed={c.seed} />
    </span>
  {/each}
  <div class="top">{@render children()}</div>
</section>

<style>
  .laid {
    position: relative;
    isolation: isolate;
  }
  .cloth {
    position: absolute;
    inset: 0;
    z-index: -2;
    background:
      var(--hem) 0 3px / auto 6px repeat-x,
      var(--moons) 50% 11px repeat-x,
      var(--hem-2) 0 27px / auto 6px repeat-x,
      linear-gradient(#0a0614cc, #0a061400 9px) 0 30px / 100% 9px no-repeat,
      var(--cloth),
      #3b153e;
  }
  /* The far edge of the table falls away into the dark behind it. */
  .cloth::before {
    content: "";
    position: absolute;
    inset: -26px 0 auto;
    height: 26px;
    background: linear-gradient(#0a061400, #0a0614b0);
  }
  .stand {
    position: absolute;
    z-index: -1;
    top: var(--y);
    translate: 0 -100%;
  }
  .left {
    left: calc((100vw - var(--page)) / 4 - 60px + var(--x));
  }
  .right {
    right: calc((100vw - var(--page)) / 4 - 60px + var(--x));
  }
  .top {
    max-width: var(--page);
    margin: 0 auto;
    padding: 46px var(--gutter) var(--sp-5);
  }
  /* No side margins, no candles. */
  @media (max-width: 1380px) {
    .stand {
      display: none;
    }
  }
</style>
