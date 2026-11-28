<!--
  The sheet everything is drawn on: dark toned paper worked in coloured pencil. Indigo is laid
  all over in patches, the hand turning between them; teal is pressed into the lower left,
  aubergine down the right and a little oxblood into the lower right, each firm at its corner
  and giving out in ragged stroke ends. A pencilled star chart drifts slowly over it, a few
  stars twinkle along the edges and candle light is hatched into the two lower corners. Fixed behind
  every page; the middle, where pages set their text, is the most lightly worked. Only opacity
  and transform animate.
-->
<script module lang="ts">
  import { PENCIL, around, field, halo, rng, star, toothTile } from "./pencil.ts";
  import { PAL, starChart } from "./patterns.ts";

  const r = rng(77);
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  /** The indigo is drawn once at this size and scaled to cover the window. */
  const [W, H] = [1600, 1000];
  /** 0 across the reading area (the page column, down to where most pages stop), rising to 1 at the side margins and the foot. */
  const margin = (x: number, y: number) => Math.max(clamp((Math.abs(x - W / 2) - 500) / 260), clamp((y - 700) / 260));

  const sheet = {
    // All over: indigo with the side of the pencil, lightly through the reading area and firmly round it, a violet one across it in the margins.
    ground: field(
      [
        { color: "#20256f", pressure: 0.3, angle: -24, length: 150, broad: 1.7, firm: 0.3 },
        { color: "#2c3190", pressure: 0.2, angle: -34, length: 120, broad: 1.6, firm: 0.5, core: 0.62 },
        { color: "#3a2a86", pressure: 0.16, angle: 30, length: 110, broad: 1.6, firm: 0, core: 0.55 },
      ],
      { width: W, height: H, seed: 31, patch: 100, swing: 32, tooth: 0.85, weight: (x, y) => 0.5 + 0.5 * margin(x, y) },
    ),
    // The corners. Only the deep pencil of each colour reaches in under a page; the bright ones stay in the corner itself.
    teal: field(
      [
        { color: "#0b4a50", pressure: 0.4, angle: -8, length: 130, broad: 1.7, firm: 0 },
        { color: "#17938a", pressure: 0.32, angle: -40, length: 90, broad: 1.5, firm: 0.6, core: 0.5 },
        { color: "#63d6c4", pressure: 0.14, angle: -24, length: 60, broad: 1.2, firm: 1, core: 0.68 },
      ],
      { width: 760, height: 560, seed: 32, patch: 96, swing: 34, tooth: 0.85, weight: (x, y) => around(0, 560, 700, 520)(x, y) ** 1.55 },
    ),
    violet: field(
      [
        { color: "#56227a", pressure: 0.5, angle: -60, length: 120, broad: 1.7, firm: 0 },
        { color: "#8a3da6", pressure: 0.28, angle: -28, length: 90, broad: 1.5, firm: 0.6, core: 0.52 },
        { color: "#d78be6", pressure: 0.1, angle: -46, length: 60, broad: 1.2, firm: 1, core: 0.74 },
      ],
      {
        width: 760,
        height: 720,
        seed: 33,
        patch: 96,
        swing: 34,
        tooth: 0.85,
        // Kept light along the very top, where the site links sit.
        weight: (x, y) => around(760, 280, 700, 480)(x, y) ** 1.4 * (y < 70 ? 0.4 : 1),
      },
    ),
    oxblood: field(
      [
        { color: "#6a1a2c", pressure: 0.46, angle: -38, length: 110, broad: 1.7, firm: 0 },
        { color: "#b23a50", pressure: 0.2, angle: -6, length: 80, broad: 1.4, firm: 0.8, core: 0.5 },
      ],
      { width: 600, height: 440, seed: 34, patch: 90, swing: 34, tooth: 0.85, weight: (x, y) => around(600, 440, 560, 400)(x, y) ** 1.4 },
    ),
    grain: toothTile(41, 140),
    candle: halo("#f0b46c", { size: 620, seed: 9, pressure: 0.34, inner: 0.02 }),
  };

  /** Wide enough that no constellation shows twice on an ordinary screen. */
  const CHART = 1680;
  const chart = starChart(PAL.bone, CHART, 23);
  /* Stars twinkle only where nothing is ever set: down the outer edges and along the very foot of the page. */
  const marks = [
    { size: 15, image: star(PENCIL.cream, { size: 15, seed: 3, points: 8, rays: true }) },
    { size: 10, image: star("#cfe0ff", { size: 10, seed: 4 }) },
    { size: 7, image: star(PENCIL.cream, { size: 7, seed: 6 }) },
    { size: 17, image: star(PENCIL.goldHi, { size: 17, seed: 8, ring: true }) },
    { size: 12, image: star("#bfe9e0", { size: 12, seed: 11, points: 6 }) },
  ];
  const stars = Array.from({ length: 26 }, (_, i) => {
    const side = i % 3;
    const at = i % marks.length;
    const mark = { at, size: marks[at]?.size ?? 10 };
    return {
      x: side === 0 ? 2 + r() * 96 : side === 1 ? 0.3 + r() * 1.6 : 97.8 + r() * 1.6,
      y: side === 0 ? 95.5 + r() * 3.4 : r() * 94 + 2,
      mark,
      turn: (r() - 0.5) * 50,
      d: 3 + r() * 5,
      delay: -r() * 8,
    };
  });
</script>

<div
  class="backdrop"
  aria-hidden="true"
  style:--ground={sheet.ground}
  style:--teal={sheet.teal}
  style:--violet={sheet.violet}
  style:--oxblood={sheet.oxblood}
  style:--grain={sheet.grain}
  style:--candle={sheet.candle}
  style:--chart={chart}
  style:--chart-size="{CHART}px"
  style={marks.map((m, i) => `--star-${i}:${m.image}`).join(";")}
>
  <div class="sheet"></div>
  <div class="chart"></div>
  {#each stars as s, i (i)}
    <i
      class="star"
      style:left="{s.x}%"
      style:top="{s.y}%"
      style:width="{s.mark.size}px"
      style:height="{s.mark.size}px"
      style:rotate="{s.turn}deg"
      style:background-image="var(--star-{s.mark.at})"
      style:animation-duration="{s.d}s"
      style:animation-delay="{s.delay}s"
    ></i>
  {/each}
  <div class="glow a"></div>
  <div class="glow b"></div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: -1;
    overflow: clip;
    background: #0e0c26;
    contain: strict;
  }
  /* One still layer: the grain of the paper over the three corners over the indigo. Each corner keeps its drawn size on an ordinary screen, grows with a very wide one and shrinks with a short one; the indigo is one drawing scaled to cover the window. */
  .sheet {
    position: absolute;
    inset: 0;
    background:
      var(--grain),
      var(--teal) left bottom / min(max(760px, 48vw), 78vh) auto no-repeat,
      var(--violet) right top / min(max(760px, 48vw), 100vh) auto no-repeat,
      var(--oxblood) right bottom / min(max(600px, 38vw), 76vh) auto no-repeat,
      var(--ground) center / cover no-repeat;
  }
  /* Faint everywhere, so it stays quiet behind content. No mask: a mask over a moving layer is composited every frame. */
  .chart {
    position: absolute;
    inset: 0 0 0 calc(-1 * var(--chart-size));
    background-image: var(--chart);
    opacity: 0.36;
    will-change: transform;
    animation: drift 420s linear infinite;
  }
  .star {
    position: absolute;
    background: center / contain no-repeat;
    opacity: 0.2;
    will-change: opacity;
    animation: twinkle ease-in-out infinite alternate;
  }
  .glow {
    position: absolute;
    width: 46vmax;
    height: 46vmax;
    background: var(--candle) center / contain no-repeat;
    will-change: opacity, transform;
    animation: breathe 7s ease-in-out infinite alternate;
  }
  .glow.a {
    left: -22vmax;
    bottom: -25vmax;
  }
  /* The second candle is at the foot of the page too: nothing bright behind the site links. */
  .glow.b {
    right: -23vmax;
    bottom: -27vmax;
    rotate: 140deg;
    animation-delay: -3s;
  }
  @keyframes drift {
    to {
      transform: translateX(var(--chart-size));
    }
  }
  @keyframes twinkle {
    to {
      opacity: 0.85;
    }
  }
  @keyframes breathe {
    from {
      opacity: 0.5;
      transform: scale(0.97);
    }
    to {
      opacity: 0.9;
      transform: scale(1.03);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .chart,
    .glow,
    .star {
      animation: none;
    }
    .star {
      opacity: 0.5;
    }
  }
</style>
