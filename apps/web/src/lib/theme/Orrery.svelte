<!--
  A brass orrery drawn in gold pencil, seen face on, with a round window at its heart. The dial
  is a band shaded in short strokes round a turning ring of signs; outside it, planets shaded
  with three pencils each go round on two faint orbits. It is drawn in depth: the orbits at the
  back, then whatever is laid `beside` the dial, then the dial and what is seen through its
  `lens`. Each turning part is its own layer, so only transforms animate. Ornament only; still
  under reduced motion.
-->
<script module lang="ts">
  import { mix, rng, stroke, tooth } from "./pencil.ts";

  const r = rng(12);
  const f = (v: number) => v.toFixed(1);
  const polar = (a: number, rad: number) => [Math.cos(a) * rad, Math.sin(a) * rad] as const;
  /* A circle drawn in one go: it wanders a little and runs past where it started. */
  const ring = (rad: number, turns = 1.06, wander = 1) => {
    const k = Math.max(14, Math.round(rad / 4));
    const a0 = r() * 6.283;
    const pt = (i: number) => {
      const a = a0 + (i / k) * 6.283 * turns;
      return polar(a, rad + (r() - 0.5) * Math.min(1.8, rad * 0.02) * wander - (i / k) * 0.8);
    };
    let cur = pt(0);
    let d = `M${f(cur[0])} ${f(cur[1])}`;
    cur = pt(1);
    for (let i = 2; i <= k; i++) {
      const next = pt(i);
      d += `Q${f(cur[0])} ${f(cur[1])} ${f((cur[0] + next[0]) / 2)} ${f((cur[1] + next[1]) / 2)}`;
      cur = next;
    }
    return d;
  };
  /* A ring as its three passes: the line, and the same ring drawn again a little off it for the soft pass. */
  const drawnRing = (rad: number, width: number, opacity = 1) => ({ d: ring(rad), under: ring(rad + 0.3, 1, 1.6), width, opacity });

  /* Short strokes side by side inside a disc of radius `rad`, at one angle: the disc of night, a planet's body. */
  const scribble = (rad: number, gap: number, angle: number, cover = 1, cx = 0, cy = 0) => {
    const [ux, uy] = polar(angle, 1);
    let d = "";
    for (let y = -rad + gap * 0.6; y < rad; y += gap * (0.8 + r() * 0.4)) {
      const half = Math.sqrt(rad * rad - y * y);
      let t = -half + r() * gap;
      while (t < half - 1) {
        const l = Math.min((rad * 0.5 + r() * rad * 0.9) * cover, half - t);
        const j = (r() - 0.5) * gap * 0.5;
        const x1 = cx + ux * t - uy * (y + j);
        const y1 = cy + uy * t + ux * (y + j);
        d += stroke(r, x1, y1, x1 + ux * l, y1 + uy * l, 0.5, 9999);
        t += l + gap * (0.3 + r());
      }
    }
    return d;
  };

  /** The drawing reaches this far from its centre, and the window in the dial this far. */
  const REACH = 224;
  const LENS = 129;
  const night = scribble(152, 5.6, -0.6) + scribble(152, 9, 0.5, 0.6);
  const rims = [drawnRing(161, 1.8), drawnRing(151, 1.2, 0.9), drawnRing(LENS + 1, 1.7)];
  /* The rim is a brass band: ochre hatched all round it, gold over that on the lit side. */
  const band = (lit: boolean) =>
    Array.from({ length: lit ? 90 : 200 }, () => {
      const a = lit ? -2.6 + r() * 2.2 : r() * 6.283;
      const [x1, y1] = polar(a, 151.5 + r() * 2.5);
      const [x2, y2] = polar(a + 0.035 + r() * 0.03, 158.5 - r() * 2.5);
      return stroke(r, x1, y1, x2, y2, 0.3, 999);
    }).join("");
  const bandDeep = band(false);
  const bandLit = band(true);

  const ticks = Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * 6.283 + (r() - 0.5) * 0.012;
    const [x1, y1] = polar(a, 160.5);
    const [x2, y2] = polar(a, (i % 6 === 0 ? 148.5 : 154) + (r() - 0.5) * 1.6);
    return stroke(r, x1, y1, x2, y2, 0.2, 999);
  }).join("");
  const GLYPHS = [
    [[0, -5, 4, 0], [4, 0, 0, 5], [0, 5, -4, 0], [-4, 0, 0, -5]],
    [[-4, -4, 4, 4], [4, -4, -4, 4]],
    [[0, -5, 0, 5], [-5, 0, 5, 0]],
    [[-4, 3, 0, -4], [0, -4, 4, 3], [4, 3, -4, 3]],
  ] as const;
  const sigils = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * 6.283;
    const [cx, cy] = polar(a - Math.PI / 2, 140.5);
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    return (GLYPHS[i % 4] ?? GLYPHS[0])
      .map(([x1, y1, x2, y2]) => {
        const j = () => (r() - 0.5) * 0.9;
        return stroke(
          r,
          cx + (x1 + j()) * cos - (y1 + j()) * sin,
          cy + (x1 + j()) * sin + (y1 + j()) * cos,
          cx + (x2 + j()) * cos - (y2 + j()) * sin,
          cy + (x2 + j()) * sin + (y2 + j()) * cos,
          0.2,
          999,
        );
      })
      .join("");
  }).join("");

  /* A planet: a small sphere scribbled in its colour, a paler pencil on the lit side, night on the other, circled, in a fringe of light. */
  const planet = (rad: number, p: number, c: string, s: number) => {
    let glow = "";
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283 + (r() - 0.5) * 0.3;
      const [x1, y1] = polar(a, p + 2.5 + r() * 1.5);
      const [x2, y2] = polar(a + (r() - 0.5) * 0.2, p + 5 + r() ** 2 * 7);
      glow += stroke(r, x1, y1, x2, y2, 0.3, 999);
    }
    return {
      rad,
      c,
      s,
      deep: mix(c, "#0a0612", 0.55),
      pale: mix(c, "#ffffff", 0.6),
      body: scribble(p, 1.7, -0.7),
      lit: scribble(p * 0.6, 1.8, -0.7, 1, -p * 0.28, -p * 0.3),
      dark: scribble(p * 0.62, 1.9, -0.7, 1, p * 0.36, p * 0.34),
      disc: ring(p, 1.1),
      glow,
    };
  };
  const ORBITS = [planet(184, 9, "#8fb7ff", 74), planet(184, 5, "#e9cd86", 51), planet(212, 11, "#e0857a", 118), planet(212, 6, "#74c69d", 88)];
  const TRACKS = [184, 212].map((rad) => drawnRing(rad, 0.95, 0.5));

  /* The window's edge is worked dark all round, so the picture sinks behind the brass; a few pale strokes up on the left are the glass. */
  const sunk = Array.from({ length: 620 }, () => {
    const a = r() * 6.283;
    const rad = LENS + 1 - r() ** 1.9 * 22;
    const long = 0.05 + r() * 0.12;
    const [x1, y1] = polar(a, rad);
    const [x2, y2] = polar(a + long, rad - 1.5 - r() * 3);
    return stroke(r, x1, y1, x2, y2, 0.6, 999);
  }).join("");
  const glass = Array.from({ length: 34 }, () => {
    const a = -2.75 + r() * 1.05;
    const rad = LENS - 6 - r() * 13;
    const [x1, y1] = polar(a, rad);
    const [x2, y2] = polar(a + 0.1 + r() * 0.12, rad + (r() - 0.5) * 2);
    return stroke(r, x1, y1, x2, y2, 0.5, 999);
  }).join("");
  const grain = tooth(rng(5), "orrery-t", 340, 340, 0.8, 96).replaceAll("x='0' y='0'", "x='-170' y='-170'").replaceAll("<rect ", "<rect x='-170' y='-170' ");
</script>

<script lang="ts">
  import type { Snippet } from "svelte";

  let { lens, beside }: { lens?: Snippet; beside?: Snippet } = $props();
  const box = `${-REACH} ${-REACH} ${REACH * 2} ${REACH * 2}`;
</script>

{#snippet drawn(line: { d: string; under: string; width: number; opacity: number })}
  <path d={line.under} stroke="#96702c" stroke-width={line.width * 1.9} opacity={line.opacity * 0.55} />
  <path d={line.d} stroke-width={line.width} opacity={line.opacity} />
  <path d={line.d} stroke="#fff6d8" stroke-width={line.width * 0.45} stroke-dasharray="11 6 19 8 5 13 26 9" opacity={line.opacity * 0.8} />
{/snippet}

<!-- Fills its parent's width, square. `--lens` is the share of that width the window takes. -->
<div class="orrery" style:--lens="{(LENS / REACH) * 100}%">
  <svg class="track" viewBox={box} fill="none" stroke="#d8b66a" stroke-linecap="round" aria-hidden="true">
    {#each TRACKS as line (line.d)}
      {@render drawn(line)}
    {/each}
  </svg>
  {#each ORBITS as o, i (i)}
    <svg
      class="orbit"
      viewBox={box}
      fill="none"
      stroke-linecap="round"
      aria-hidden="true"
      style:animation-duration="{o.s}s"
      style:animation-delay="{-[62, 33, 30, 80][i]!}s"
    >
      <g transform="translate(0 {-o.rad})">
        <path d={o.glow} stroke={o.pale} stroke-width="1.1" opacity="0.5" />
        <path d={o.disc} fill="#0d0b20" stroke="none" />
        <path d={o.body} stroke={o.c} stroke-width="1.7" />
        <path d={o.dark} stroke={o.deep} stroke-width="1.6" opacity="0.85" />
        <path d={o.lit} stroke={o.pale} stroke-width="1.5" opacity="0.8" />
        <path d={o.disc} stroke="#f3dfa6" stroke-width="1.1" />
      </g>
    </svg>
  {/each}

  {@render beside?.()}

  <svg viewBox={box} fill="none" stroke="#d8b66a" stroke-linecap="round" aria-hidden="true">
    <!-- The paper's grain as a mask: markup built from constants when this module loads, never from input. -->
    <defs>{@html grain}</defs>
    <circle r="160" fill="#0b0920" stroke="none" />
    <g mask="url(#orrery-t)">
      <path d={night} stroke="#20205e" stroke-width="4" opacity="0.5" />
      <path d={bandDeep} stroke="#8a6426" stroke-width="2.6" opacity="0.8" />
      <path d={bandLit} stroke="#e9cd86" stroke-width="2" opacity="0.75" />
    </g>
  </svg>
  <div class="lens">{@render lens?.()}</div>
  <svg viewBox={box} fill="none" stroke="#d8b66a" stroke-linecap="round" aria-hidden="true">
    <path d={sunk} stroke="#0a0616" stroke-width="1.7" opacity="0.6" />
    <path d={glass} stroke="#fff6dc" stroke-width="1.3" opacity="0.3" />
    {#each rims as line (line.d)}
      {@render drawn(line)}
    {/each}
  </svg>
  <svg class="slow" viewBox={box} fill="none" stroke="#d8b66a" stroke-linecap="round" aria-hidden="true">
    <path d={ticks} stroke="#fbf0cc" stroke-width="1.2" opacity="0.8" />
    <path d={sigils} stroke="#96702c" stroke-width="2.6" opacity="0.5" />
    <path d={sigils} stroke-width="1.5" opacity="0.95" />
  </svg>
</div>

<style>
  .orrery {
    position: relative;
    width: 100%;
    aspect-ratio: 1;
  }
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
    pointer-events: none;
  }
  .lens {
    position: absolute;
    inset: calc((100% - var(--lens)) / 2);
    border-radius: 50%;
    overflow: clip;
  }
  .slow {
    animation: spin 240s linear infinite;
  }
  .orbit {
    animation: spin linear infinite;
  }
  @keyframes spin {
    to {
      rotate: 360deg;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .slow,
    .orbit {
      animation: none;
    }
  }
</style>
