<!--
  A lit candle in pencil: a wax pillar shaded down one side with a few runs, in a brass dish, and
  a flame that leans and gutters. `--w` is its width; the wax is as tall as `height` says. Ornament.
-->
<script module lang="ts">
  import { halo, rng, stroke } from "./pencil.ts";

  /** Candle light on the paper round a flame. */
  const LIGHT = halo("#ffb968", { size: 420, seed: 21, pressure: 0.3, inner: 0.03 });

  const FLAME = "M20 2C24 11 30 17 29.4 26C29 33 25 37 20 37C15 37 11 33 10.6 26C10 18 17 13 20 2Z";
  const HEART = "M20 14C22 20 25.4 23 25 28.4C24.7 33 22.6 35 20 35C17.4 35 15.3 33 15 28.4C14.6 23 18.4 20 20 14Z";

  /** One candle's strokes: wax `h` tall and 40 wide, under a 40-tall flame. */
  const candle = (h: number, seed: number) => {
    const r = rng(seed * 61 + 3);
    const top = 46;
    const foot = top + h;
    const fill = (x0: number, x1: number, n: number, lean = 1.5) =>
      Array.from({ length: n }, () => {
        const x = x0 + r() * (x1 - x0);
        const y = top + 2 + r() * (h - 14);
        return stroke(r, x, y, x + (r() - 0.5) * lean, Math.min(foot - 1, y + 8 + r() * 24), 0.5, 999);
      }).join("");
    // Wax that ran down and set: a rounded drop on a short stem.
    const runs = Array.from({ length: 3 }, (_, i) => {
      const x = [9, 27, 18][i]! + r() * 4;
      const l = 12 + r() * Math.min(46, h * 0.5);
      return `M${x - 2.6} ${top}L${x - 2.2} ${top + l}a2.6 3.4 0 0 0 5 0L${x + 3} ${top}Z`;
    }).join("");
    const line = (off: number) =>
      stroke(r, 5 + off, top, 5 + off, foot, 0.6, 40) + stroke(r, 35 - off, top, 35 - off, foot, 0.6, 40);
    return {
      h,
      foot,
      box: foot + 16,
      runs,
      shade: fill(24, 34, Math.round(h / 2.4)),
      warm: fill(6, 30, Math.round(h / 4)),
      // The top of the wax glows from the flame above it.
      lit: Array.from({ length: 22 }, () => {
        const x = 7 + r() * 26;
        return stroke(r, x, top + 1 + r() * 4, x + (r() - 0.5) * 2, top + 6 + r() * 16, 0.4, 999);
      }).join(""),
      edges: line(0),
      again: line(0.8),
      rim: `M5 ${top}Q20 ${top - 6} 35 ${top}Q20 ${top + 6} 5 ${top}Z`,
      dish: `M-7 ${foot - 1}Q20 ${foot + 7} 47 ${foot - 1}Q43 ${foot + 12} 20 ${foot + 13}Q-3 ${foot + 12} -7 ${foot - 1}Z`,
      dishShade: Array.from({ length: 34 }, () => {
        const x = -3 + r() * 46;
        return stroke(r, x, foot + 3 + r() * 3, x + 3, foot + 8 + r() * 3, 0.3, 999);
      }).join(""),
    };
  };
</script>

<script lang="ts">
  let { height = 110, seed = 1 }: { height?: number; seed?: number } = $props();
  let c = $derived(candle(height, seed));
</script>

<span class="candle" aria-hidden="true" style:--t="{-(seed * 1.37) % 5}s" style:--light={LIGHT}>
  <i class="light"></i>
  <svg viewBox="-8 0 56 {c.box}" fill="none" stroke-linecap="round">
    <path d="M5 46V{c.foot}Q20 {c.foot + 5} 35 {c.foot}V46Z" fill="#c9b283" />
    <path d={c.shade} stroke="#6d4a35" stroke-width="2" opacity="0.6" />
    <path d={c.warm} stroke="#f7e8c0" stroke-width="1.7" opacity="0.6" />
    <path d={c.runs} fill="#e6d2a2" stroke="#8a6a45" stroke-width="0.7" />
    <path d={c.rim} fill="#ffdf9a" stroke="#fff3cf" stroke-width="0.8" />
    <path d={c.lit} stroke="#ffd37f" stroke-width="2" opacity="0.75" />
    <path d={c.edges} stroke="#5b3d2c" stroke-width="1.3" opacity="0.75" />
    <path d={c.again} stroke="#fbeecb" stroke-width="0.6" opacity="0.7" />
    <path d={c.dish} fill="#a37a34" stroke="#f3dfa6" stroke-width="1.1" />
    <path d={c.dishShade} stroke="#5e3f17" stroke-width="1.6" opacity="0.7" />
    <path d="M20 46C20.6 42 19.4 39 20.4 35" stroke="#1a0d08" stroke-width="1.8" />
    <g class="flame">
      <path d={FLAME} fill="#f58a2c" opacity="0.9" />
      <path d={HEART} fill="#ffe08a" />
      <path d="M20 23C21.4 26 22.6 28 22.3 30.6C22 33 21 34 20 34C19 34 18 33 17.7 30.6C17.4 28 19 26 20 23Z" fill="#fffbe8" />
      <path d="M19.6 4.5C22.6 12 28.6 18 28.2 26M12.2 26C12 20 16 15 18.6 9" stroke="#ffcf73" stroke-width="1.1" opacity="0.9" />
      <path d="M14.6 32Q17 36.4 20 36.4Q23.4 36.4 25.6 32" stroke="#5a7fe0" stroke-width="1.4" opacity="0.7" />
    </g>
  </svg>
</span>

<style>
  .candle {
    position: relative;
    display: block;
    width: var(--w, 44px);
  }
  svg {
    position: relative;
    display: block;
    width: 100%;
    overflow: visible;
  }
  .light {
    position: absolute;
    left: 50%;
    top: calc(var(--w, 44px) * 0.42);
    width: calc(var(--w, 44px) * 8.5);
    aspect-ratio: 1;
    translate: -50% -50%;
    background: var(--light) center / contain no-repeat;
    pointer-events: none;
    animation: glow 5.2s ease-in-out var(--t) infinite;
  }
  .flame {
    transform-origin: 20px 37px;
    animation: lick 3.7s ease-in-out var(--t) infinite;
  }
  @keyframes lick {
    0%,
    100% {
      transform: none;
    }
    14% {
      transform: skewX(-3deg) scaleY(1.05);
    }
    29% {
      transform: skewX(2deg) scaleY(0.96);
    }
    43% {
      transform: skewX(4deg) scaleY(1.07);
    }
    52% {
      transform: skewX(-1deg) scale(1.04, 0.92);
    }
    71% {
      transform: skewX(-5deg) scaleY(1.03);
    }
    86% {
      transform: skewX(1deg) scaleY(1.08);
    }
  }
  @keyframes glow {
    0%,
    100% {
      opacity: 0.62;
    }
    22% {
      opacity: 0.8;
    }
    41% {
      opacity: 0.66;
    }
    63% {
      opacity: 0.9;
    }
    80% {
      opacity: 0.7;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .light,
    .flame {
      animation: none;
    }
    .light {
      opacity: 0.7;
    }
  }
</style>
