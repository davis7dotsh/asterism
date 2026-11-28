<!--
  A drawn border: a double gold rule ruled by hand (each side its own stroke, crossing at the
  corners) with corner flourishes and small lozenges, at an exact pixel size so it never
  stretches. The outer rule is three passes like every line in the kit: a soft wide one in the
  deeper pencil, the line, a pale one pressed over it in places. Purely decorative; place it
  absolutely over a box.
-->
<script lang="ts">
  import { rng, stroke, tones } from "./pencil.ts";

  let {
    width,
    height,
    ink = "#d8b66a",
    inset = 6,
    corner = 14,
  }: { width: number; height: number; ink?: string; inset?: number; corner?: number } = $props();

  let tone = $derived(tones(ink));
  let w = $derived(Math.max(0, width));
  let h = $derived(Math.max(0, height));

  /* The four sides of a box set in by `i`; `over` is how far each stroke runs past the corner. */
  const box = (r: () => number, i: number, over: number) => {
    const c = [
      [i, i],
      [w - i, i],
      [w - i, h - i],
      [i, h - i],
    ] as const;
    return c
      .map(([x1, y1], k) => {
        const [x2, y2] = c[(k + 1) % 4] ?? c[0];
        const len = Math.hypot(x2 - x1, y2 - y1) || 1;
        const a = (over * (0.5 + r())) / len;
        const b = (over * (0.5 + r())) / len;
        return stroke(r, x1 - (x2 - x1) * a, y1 - (y2 - y1) * a, x2 + (x2 - x1) * b, y2 + (y2 - y1) * b, 0.45, 60);
      })
      .join("");
  };
  const lozenge = (r: () => number, x: number, y: number, s: number) =>
    `M${x + (r() - 0.5)} ${y - s}L${x + s * 1.2} ${y + (r() - 0.5)}L${x + (r() - 0.5)} ${y + s}L${x - s * 1.2} ${y + (r() - 0.5)}Z`;

  let art = $derived.by(() => {
    const r = rng(Math.round(w) * 31 + Math.round(h));
    const corners = [
      [inset, inset, 1, 1],
      [w - inset, inset, -1, 1],
      [inset, h - inset, 1, -1],
      [w - inset, h - inset, -1, -1],
    ] as const;
    return {
      outer: box(r, inset, 2.2),
      under: box(r, inset + 0.3, 0.6),
      again: box(r, inset + 0.9, -8),
      inner: box(r, inset + 4, -1.5),
      flourish: corners
        .map(([x, y, sx, sy]) => {
          const j = () => (r() - 0.5) * 1.2;
          return (
            `M${x + j()} ${y + sy * corner + j()}Q${x + j()} ${y + j()} ${x + sx * corner + j()} ${y + j()}` +
            `M${x + sx * 3 + j()} ${y + sy * (corner + 6)}Q${x + sx * 3 + j()} ${y + sy * 3 + j()} ${x + sx * (corner + 6)} ${y + sy * 3 + j()}`
          );
        })
        .join(""),
      marks:
        corners.map(([x, y]) => lozenge(r, x, y, 3.2)).join("") +
        lozenge(r, w / 2, inset, 3.6) +
        lozenge(r, w / 2, h - inset, 3.6),
    };
  });
</script>

<svg class="frame" width={w} height={h} viewBox="0 0 {w} {h}" aria-hidden="true">
  <g fill="none" stroke={ink} stroke-linecap="round" stroke-linejoin="round">
    <path d={art.under} stroke={tone.deep} stroke-width="2.8" opacity="0.5" />
    <path d={art.outer} stroke-width="1.4" opacity="0.9" />
    <path d={art.again} stroke-width="0.9" opacity="0.4" />
    <path d={art.outer} stroke={tone.pale} stroke-width="0.6" stroke-dasharray="11 6 19 8 5 13 26 9" opacity="0.75" />
    <path d={art.inner} stroke-width="0.8" opacity="0.55" />
    <path d={art.flourish} stroke={tone.deep} stroke-width="2.8" opacity="0.45" />
    <path d={art.flourish} stroke-width="1.4" opacity="0.9" />
    <path d={art.marks} fill={ink} stroke-width="0.8" />
  </g>
</svg>

<style>
  .frame {
    position: absolute;
    left: 0;
    top: 0;
    pointer-events: none;
    overflow: visible;
  }
</style>
