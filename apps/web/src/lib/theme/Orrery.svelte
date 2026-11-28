<!--
  A brass orrery drawn in gold pencil on a disc of night: every ring is three passes (ochre
  under, gold, a white-gold pencil pressed on in places), the rim is a band shaded in short
  strokes, the hub is a burnished star in a halo of rays, and the planets are small spheres
  shaded with three pencils each. Each turning part is its own layer, so only transforms
  animate. Ornament only; stills under reduced motion.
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

  const night = scribble(149, 5.6, -0.6) + scribble(149, 9, 0.5, 0.6);
  const rims = [drawnRing(160, 1.7), drawnRing(150, 1.2, 0.85), drawnRing(30, 1.1, 0.8)];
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
    const [x2, y2] = polar(a, (i % 6 === 0 ? 147.5 : 154) + (r() - 0.5) * 1.6);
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
    const [cx, cy] = polar(a - Math.PI / 2, 139);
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
      orbit: drawnRing(rad, 1.05, 0.75),
      body: scribble(p, 1.7, -0.7),
      lit: scribble(p * 0.6, 1.8, -0.7, 1, -p * 0.28, -p * 0.3),
      dark: scribble(p * 0.62, 1.9, -0.7, 1, p * 0.36, p * 0.34),
      disc: ring(p, 1.1),
      glow,
    };
  };
  const ORBITS = [planet(58, 6, "#8fb7ff", 26), planet(92, 5, "#e0857a", 41), planet(126, 7, "#74c69d", 63)];

  const hubShape = "M0 -25L4.4 -4.4L25 0L4.4 4.4L0 25L-4.4 4.4L-25 0L-4.4 -4.4Z";
  const hubTips = [[0, -25], [4.4, -4.4], [25, 0], [4.4, 4.4], [0, 25], [-4.4, 4.4], [-25, 0], [-4.4, -4.4]] as const;
  /* Each side of the star is its own stroke and runs a hair past the tip. */
  const hubLine = (wob: number) =>
    hubTips
      .map(([x1, y1], i) => {
        const [x2, y2] = hubTips[(i + 1) % hubTips.length] ?? hubTips[0];
        const over = (0.5 + r() * 1.2) / Math.hypot(x2 - x1, y2 - y1);
        return stroke(r, x1 - (x2 - x1) * over, y1 - (y2 - y1) * over, x2 + (x2 - x1) * over, y2 + (y2 - y1) * over, wob, 999);
      })
      .join("");
  const hubOutline = hubLine(0.25);
  const hubUnder = hubLine(0.5);
  const hubFill = (x0: number, y0: number, w: number, h: number, count: number) =>
    Array.from({ length: count }, () => {
      const x = x0 + r() * w;
      const y = y0 + r() * h;
      return stroke(r, x - 2, y + 3.5, x + 2, y - 3.5, 0.4, 999);
    }).join("");
  const hubLight = hubFill(-20, -24, 24, 28, 34);
  const hubDeep = hubFill(-4, -2, 26, 26, 30);
  const hubRays = Array.from({ length: 46 }, (_, i) => {
    const a = (i / 46) * 6.283 + (r() - 0.5) * 0.12;
    const [x1, y1] = polar(a, 9 + r() * 9);
    const [x2, y2] = polar(a + (r() - 0.5) * 0.2, 19 + r() ** 2 * 26);
    return stroke(r, x1, y1, x2, y2, 0.8, 999);
  }).join("");
  const grain = tooth(rng(5), "orrery-t", 340, 340, 0.8, 96).replaceAll("x='0' y='0'", "x='-170' y='-170'").replaceAll("<rect ", "<rect x='-170' y='-170' ");
</script>

<script lang="ts">
  let { size = 320, hub = true }: { size?: number; hub?: boolean } = $props();
</script>

{#snippet drawn(line: { d: string; under: string; width: number; opacity: number })}
  <path d={line.under} stroke="#96702c" stroke-width={line.width * 1.9} opacity={line.opacity * 0.55} />
  <path d={line.d} stroke-width={line.width} opacity={line.opacity} />
  <path d={line.d} stroke="#fff6d8" stroke-width={line.width * 0.45} stroke-dasharray="11 6 19 8 5 13 26 9" opacity={line.opacity * 0.8} />
{/snippet}

<span class="orrery" style:width="{size}px" style:height="{size}px">
  <svg viewBox="-170 -170 340 340" fill="none" stroke="#d8b66a" stroke-linecap="round">
    <!-- The paper's grain as a mask: markup built from constants when this module loads, never from input. -->
    <defs>{@html grain}</defs>
    <g mask="url(#orrery-t)">
      <path d={night} stroke="#06051a" stroke-width="5" opacity="0.5" />
      <path d={bandDeep} stroke="#8a6426" stroke-width="2.2" opacity="0.55" />
      <path d={bandLit} stroke="#e9cd86" stroke-width="1.8" opacity="0.6" />
      {#each rims as line (line.d)}
        {@render drawn(line)}
      {/each}
      {#each ORBITS as o (o.rad)}
        {@render drawn(o.orbit)}
      {/each}
      {#if hub}
        <path d={hubRays} stroke="#e9cd86" stroke-width="1.5" opacity="0.38" />
        <clipPath id="orrery-hub"><path d={hubShape} /></clipPath>
        <path d={hubShape} fill="#cfa650" stroke="none" />
        <g clip-path="url(#orrery-hub)" stroke-width="2">
          <path d={hubDeep} stroke="#8f6a26" opacity="0.7" />
          <path d={hubLight} stroke="#fff6dc" opacity="0.75" />
        </g>
        <path d={hubUnder} stroke="#8a6426" stroke-width="2.4" opacity="0.6" />
        <path d={hubOutline} stroke="#f6e2a8" stroke-width="1.2" />
      {/if}
    </g>
  </svg>
  <svg class="slow" viewBox="-170 -170 340 340" fill="none" stroke="#d8b66a" stroke-linecap="round">
    <path d={ticks} stroke="#fbf0cc" stroke-width="1.2" opacity="0.8" />
    <path d={sigils} stroke="#96702c" stroke-width="2.6" opacity="0.5" />
    <path d={sigils} stroke-width="1.4" opacity="0.9" />
  </svg>
  {#each ORBITS as o, i (o.rad)}
    <svg
      class="orbit"
      viewBox="-170 -170 340 340"
      fill="none"
      stroke-linecap="round"
      style:animation-duration="{o.s}s"
      style:animation-delay="{-i * 7}s"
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
</span>

<style>
  .orrery {
    position: relative;
    display: block;
  }
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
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
