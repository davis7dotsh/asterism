<!--
  The name, set in serif and shaded with three gold pencils, with a hand-drawn star: burnished,
  outlined in three passes, in a fringe of light.
-->
<script module lang="ts">
  import { rng, stroke } from "#lib/theme/pencil.ts";

  const r = rng(40);
  const TIPS = [
    [20, 2],
    [23, 16],
    [37, 20],
    [23, 24],
    [20, 38],
    [17, 24],
    [3, 20],
    [17, 16],
  ] as const;
  const shape = `M${TIPS.map((p) => p.join(" ")).join("L")}Z`;
  /* Each side is its own stroke and runs a hair past the tip. */
  const sides = (wob: number, off = 0) =>
    TIPS.map(([x1, y1], i) => {
      const [x2, y2] = TIPS[(i + 1) % TIPS.length] ?? TIPS[0];
      const len = Math.hypot(x2 - x1, y2 - y1);
      const over = (0.4 + r() * 1.1) / len;
      return stroke(r, x1 - (x2 - x1) * over + off, y1 - (y2 - y1) * over + off, x2 + (x2 - x1) * over + off, y2 + (y2 - y1) * over + off, wob, 999);
    }).join("");
  const outline = sides(0.25);
  const under = sides(0.5, 0.4);
  /* Short strokes down the star: pale where the light falls, ochre in the lower right. */
  const fill = (x0: number, y0: number, w: number, h: number, count: number) =>
    Array.from({ length: count }, () => {
      const x = x0 + r() * w;
      const y = y0 + r() * h;
      return stroke(r, x - 1.6, y + 3, x + 1.6, y - 3, 0.3, 999);
    }).join("");
  const pale = fill(4, 2, 18, 20, 30);
  const deep = fill(18, 18, 18, 20, 30);
  /* Light off the star: short strokes between its points, longer ones off the points. */
  const rays = Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * 6.283 + (r() - 0.5) * 0.16;
    const onPoint = Math.abs(Math.cos(a * 2)) > 0.9;
    const from = onPoint ? 20.5 : 9 + r() * 4;
    const to = from + (onPoint ? 2 + r() * 4 : 3 + r() ** 2 * 9);
    return stroke(r, 20 + Math.cos(a) * from, 20 + Math.sin(a) * from, 20 + Math.cos(a) * to, 20 + Math.sin(a) * to, 0.3, 999);
  }).join("");
</script>

<script lang="ts">
  import { terms } from "#lib/terms.svelte.ts";
  let { size = 64 }: { size?: number } = $props();
</script>

<span class="mark" style:font-size="min({size}px, 13vw)">
  <svg viewBox="0 0 40 40" width="0.55em" height="0.55em" aria-hidden="true">
    <clipPath id="wm-star"><path d={shape} /></clipPath>
    <path d={rays} fill="none" stroke="#e9cd86" stroke-width="1.1" stroke-linecap="round" opacity="0.5" />
    <path d={shape} fill="#cfa650" />
    <g clip-path="url(#wm-star)" fill="none" stroke-linecap="round" stroke-width="1.6">
      <path d={deep} stroke="#8a6426" opacity="0.75" />
      <path d={pale} stroke="#fff6dc" opacity="0.75" />
    </g>
    <g fill="none" stroke-linecap="round">
      <path d={under} stroke="#8a6426" stroke-width="2.2" opacity="0.6" />
      <path d={outline} stroke="#f6e2a8" stroke-width="1.1" />
    </g>
    <path d="M18.6 19.2q1.6-1.5 2.9.2q.6 1.9-1.2 2.4q-2 .1-1.9-1.9q.6-1 1.5-.3" fill="none" stroke="#4dabf7" stroke-width="1.7" stroke-linecap="round" />
  </svg>
  <span class="word px-gilt">{terms.game}</span>
</span>

<style>
  .mark {
    display: inline-flex;
    align-items: center;
    gap: 0.22em;
    line-height: 1;
  }
  svg {
    overflow: visible;
  }
  .word {
    font-family: var(--font-serif);
    font-weight: 500;
    letter-spacing: 0.02em;
  }
</style>
