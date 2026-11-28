<!--
  One side's cloth, drawn at its exact size so nothing on it repeats: the paper shaded in the
  side's colour (the kit's cloth tiles), the edges worked darker by hand, strokes running a
  little past the edge, an empty slot pencilled in for every cell, the gold border, and the
  glow round the side whose turn it is. Nothing here changes while a game is played except
  two opacities (the veil over the waiting side, the glow round the active one).
-->
<script lang="ts">
  import type { Geo } from "#lib/game/geo.ts";
  import type { Box } from "#lib/game/layout.ts";
  import Frame from "#lib/theme/Frame.svelte";
  import { CLOTHS } from "#lib/theme/patterns.ts";
  import { rng, starPath, stroke, svgUrl } from "#lib/theme/pencil.ts";

  let {
    box,
    grid,
    geo,
    side,
    active,
    won,
  }: {
    box: Box;
    /** Where the grid of cells starts, in table pixels. */
    grid: Box;
    geo: Geo;
    /** 0 is your own cloth (indigo star chart), 1 the opponent's (oxblood lattice). */
    side: 0 | 1;
    active: boolean;
    won: boolean;
  } = $props();

  /** One even layer of a colour, as a background image: laid over the kit's cloth tile it quietens the hatching without hiding it. */
  const flat = (color: string, opacity: number) => svgUrl(8, 8, `<rect width='8' height='8' fill='${color}' opacity='${opacity}'/>`);

  /** The pencils each cloth is shaded with, beyond the kit's tiles: its own mid tone, a pale one, and the gold of its marks. */
  const TONES = [
    { mid: "#2a3088", deep: "#12154a", pale: "#8891ff", mark: "#f3dfa6", calm: flat("#171b52", 0.54) },
    { mid: "#6e1b2e", deep: "#3a0d18", pale: "#f07a8c", mark: "#f0cf9a", calm: flat("#3a0f1b", 0.42) },
  ] as const;

  let cloth = $derived(CLOTHS[side]);
  let tone = $derived(TONES[side]);
  let w = $derived(box.w);
  let h = $derived(box.h);

  type Pt = readonly [number, number];
  /** The four sides of a box, clockwise, each with its unit direction and outward normal. */
  const sides = (x: number, y: number, bw: number, bh: number) => {
    const c: ReadonlyArray<Pt> = [
      [x, y],
      [x + bw, y],
      [x + bw, y + bh],
      [x, y + bh],
    ];
    return c.map((a, i) => {
      const b = c[(i + 1) % 4]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const ux = (b[0] - a[0]) / len;
      const uy = (b[1] - a[1]) / len;
      return { a, b, len, ux, uy, ox: uy, oy: -ux };
    });
  };

  /** The cloth itself: fixed for a window size. */
  let art = $derived.by(() => {
    const r = rng(Math.round(w) * 31 + Math.round(h) * 7 + side * 977);
    const rad = (deg: number) => (deg * Math.PI) / 180;

    // Strokes of the cloth's own colour that cross its edge: some stop short, some run past.
    const fray = ["", ""];
    const lean = rad(-34);
    for (const s of sides(0, 0, w, h)) {
      const sign = Math.cos(lean) * s.ox + Math.sin(lean) * s.oy > 0 ? 1 : -1;
      const dx = Math.cos(lean) * sign;
      const dy = Math.sin(lean) * sign;
      for (let t = r() * 3; t < s.len; t += 2.4 + r() * 2.6) {
        const px = s.a[0] + s.ux * t;
        const py = s.a[1] + s.uy * t;
        const back = 7 + r() * 16;
        const past = r() < 0.3 ? -r() * 3 : r() ** 2 * 6;
        fray[r() < 0.6 ? 0 : 1] += stroke(r, px - dx * back, py - dy * back, px + dx * past, py + dy * past, 0.5, 9999);
      }
    }

    // The edges worked darker: hatching that thins out towards the middle.
    const dark = ["", "", ""];
    const depth = Math.min(w, h) * 0.24;
    for (let i = Math.round((w * h) / 46); i > 0; i--) {
      const x = r() * w;
      const y = r() * h;
      const p = 1 - Math.min(x, y, w - x, h - y) / depth;
      if (p <= 0 || r() > p ** 1.5) continue;
      const a = rad(-52) + (r() - 0.5) * 0.3;
      const l = (9 + r() * 20) / 2;
      dark[p > 0.72 ? 0 : p > 0.4 ? 1 : 2] += stroke(r, x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l, 0.7, 9999);
    }

    // Long strokes of the cloth's own colours right across it, none like another: they hide the repeat of the tile under them.
    const broad = ["", ""];
    for (let i = Math.round((w * h) / 5200); i > 0; i--) {
      const x = r() * w;
      const y = r() * h;
      const a = rad(-32) + (r() - 0.5) * 0.5;
      const l = 40 + r() * 110;
      const x1 = Math.max(4, x - Math.cos(a) * l);
      const x2 = Math.min(w - 4, x + Math.cos(a) * l);
      broad[i % 2] += stroke(r, x1, Math.max(4, Math.min(h - 4, y - Math.sin(a) * l)), x2, Math.max(4, Math.min(h - 4, y + Math.sin(a) * l)), 2.5, 60);
    }

    // A paler pencil laid across the open cloth in a few patches, each at its own angle.
    let pale = "";
    for (let k = 0; k < 12; k++) {
      const cx = w * (0.14 + r() * 0.72);
      const cy = h * (0.12 + r() * 0.76);
      const a = rad(-70 + r() * 80);
      for (let i = 9 + Math.floor(r() * 9); i > 0; i--) {
        const off = (r() - 0.5) * 150;
        const along = (r() - 0.5) * 60;
        const l = 26 + r() * 50;
        const x = cx - Math.sin(a) * off + Math.cos(a) * along;
        const y = cy + Math.cos(a) * off + Math.sin(a) * along;
        pale += stroke(r, x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l, 1.6, 9999);
      }
    }

    // An empty slot for every cell: a lightly ruled box, a fainter one inside it, the well
    // shaded a little, and a star (yours) or a cross (theirs) at its heart.
    let slots = "";
    let again = "";
    let inner = "";
    let wells = "";
    let marks = "";
    const x0 = grid.x - box.x;
    const y0 = grid.y - box.y;
    for (let cy = 0; cy < geo.rows; cy++)
      for (let cx = 0; cx < geo.cols; cx++) {
        const x = x0 + cx * (geo.w + geo.gx);
        const y = y0 + cy * (geo.h + geo.gy);
        for (const s of sides(x, y, geo.w, geo.h)) {
          const a = 0.6 + r() * 2.2;
          const b = 0.6 + r() * 2.2;
          slots += stroke(r, s.a[0] - s.ux * a, s.a[1] - s.uy * a, s.b[0] + s.ux * b, s.b[1] + s.uy * b, 0.55, 46);
          if (r() < 0.5) {
            const from = s.len * (0.08 + r() * 0.3);
            const to = s.len * (0.6 + r() * 0.3);
            again += stroke(r, s.a[0] + s.ux * from - s.ox * 1.1, s.a[1] + s.uy * from - s.oy * 1.1, s.a[0] + s.ux * to - s.ox * 1.1, s.a[1] + s.uy * to - s.oy * 1.1, 0.4, 46);
          }
        }
        for (const s of sides(x + 4, y + 4, geo.w - 8, geo.h - 8)) {
          const a = 2 + r() * 5;
          const b = 2 + r() * 5;
          inner += stroke(r, s.a[0] + s.ux * a, s.a[1] + s.uy * a, s.b[0] - s.ux * b, s.b[1] - s.uy * b, 0.5, 46);
        }
        // A little shade in each well, never the same twice: it falls from one end or the other, more in some than others, at its own lean.
        const fromTop = r() < 0.6;
        const lean = rad(26 + r() * 30);
        const spread = 1.2 + r() * 1.6;
        for (let i = Math.round((geo.w / 12) * (0.4 + r() * 1.4)); i > 0; i--) {
          const t = r() ** spread;
          const px = x + 6 + r() * (geo.w - 12);
          const py = y + 6 + (fromTop ? t : 1 - t) * (geo.h - 12);
          const a = lean + (r() - 0.5) * 0.3;
          const l = Math.min(geo.w * 0.2, 5 + r() * 14) * (1 - t * 0.5);
          wells += stroke(r, px - Math.cos(a) * l, py - Math.sin(a) * l, px + Math.cos(a) * l, py + Math.sin(a) * l, 0.6, 9999);
        }
        const mx = x + geo.w / 2 + (r() - 0.5);
        const my = y + geo.h / 2 + (r() - 0.5);
        const size = Math.min(7, geo.w * 0.075);
        if (side === 0) marks += starPath(r, mx, my, size, r() < 0.3 ? 8 : 4);
        else if (r() < 0.3) {
          // Now and then a small lozenge instead of the cross.
          const s2 = size * 0.8;
          const j = () => (r() - 0.5) * 0.9;
          const pts = [[mx + j(), my - s2], [mx + s2 * 0.75, my + j()], [mx + j(), my + s2], [mx - s2 * 0.75, my + j()]] as const;
          pts.forEach((p, i) => {
            const q = pts[(i + 1) % 4]!;
            marks += stroke(r, p[0], p[1], q[0], q[1], 0.3, 9999);
          });
        } else {
          const t = rad(45) + (r() - 0.5) * 0.3;
          for (const q of [t, t + Math.PI / 2 + (r() - 0.5) * 0.2]) {
            const l1 = size * (0.8 + r() * 0.3);
            const l2 = size * (0.8 + r() * 0.3);
            marks += stroke(r, mx - Math.cos(q) * l1, my - Math.sin(q) * l1, mx + Math.cos(q) * l2, my + Math.sin(q) * l2, 0.35, 9999);
          }
        }
      }
    return { fray, broad, dark, pale, slots, again, inner, wells, marks };
  });

  /**
   * The glow: one firm pale line round the cloth, gone over again in places, and light laid
   * beside it in soft strokes that follow the line, fainter the further out, with paper
   * between them. It stays within a few pixels of the frame, clear of the score line above.
   */
  let glow = $derived.by(() => {
    const r = rng(Math.round(w) * 13 + Math.round(h) * 3 + side * 331 + 5);
    let line = "";
    let again = "";
    const out = ["", "", ""];
    let inward = "";
    /** Broken strokes along one side, `off` px outside it (negative is inside). */
    const along = (s: ReturnType<typeof sides>[number], off: number, gap: number, wob: number) => {
      let d = "";
      for (let t = -off + r() * gap; t < s.len + off; ) {
        const e = Math.min(s.len + off, t + 18 + r() * 60);
        if (e - t > 6)
          d += stroke(r, s.a[0] + s.ux * t + s.ox * off, s.a[1] + s.uy * t + s.oy * off, s.a[0] + s.ux * e + s.ox * off, s.a[1] + s.uy * e + s.oy * off, wob, 40);
        t = e + gap * (0.4 + r());
      }
      return d;
    };
    for (const s of sides(-1, -1, w + 2, h + 2)) {
      const a = 1.5 + r() * 3;
      const b = 1.5 + r() * 3;
      line += stroke(r, s.a[0] - s.ux * a, s.a[1] - s.uy * a, s.b[0] + s.ux * b, s.b[1] + s.uy * b, 0.7, 90);
      const from = s.len * (0.05 + r() * 0.3);
      const to = s.len * (0.55 + r() * 0.4);
      again += stroke(r, s.a[0] + s.ux * from + s.ox * 1.6, s.a[1] + s.uy * from + s.oy * 1.6, s.a[0] + s.ux * to + s.ox * 1.6, s.a[1] + s.uy * to + s.oy * 1.6, 0.5, 90);
      out[0] += along(s, 3.2, 5, 0.6);
      out[1] += along(s, 5, 12, 0.8);
      out[2] += along(s, 6.8, 26, 1);
      inward += along(s, -3.4, 14, 0.7) + along(s, -5.6, 40, 0.9);
    }
    return { line, again, out, inward };
  });
</script>

<div
  class={["cloth", { active, won }]}
  style:left="{box.x}px"
  style:top="{box.y}px"
  style:width="{w}px"
  style:height="{h}px"
  style:--ground={cloth.ground}
  style:--pattern={cloth.pattern}
  style:--weave={cloth.weave}
  style:--calm={tone.calm}
>
  <svg class="draw" width={w} height={h} viewBox="0 0 {w} {h}" aria-hidden="true">
    <g fill="none" stroke-linecap="round">
      <path d={art.fray[0]} stroke={tone.mid} stroke-width="2.6" opacity="0.85" />
      <path d={art.fray[1]} stroke={tone.deep} stroke-width="2.2" opacity="0.7" />
      <path d={art.broad[0]} stroke={tone.deep} stroke-width="7" opacity="0.2" stroke-dasharray="46 2 23 1.5 61 3" />
      <path d={art.broad[1]} stroke={tone.mid} stroke-width="6" opacity="0.22" stroke-dasharray="31 1.5 52 2.5 18 2" />
      <path d={art.pale} stroke={tone.pale} stroke-width="2.8" opacity="0.085" stroke-dasharray="17 1.5 9 1 26 2" />
      <g stroke="#05040c">
        <path d={art.dark[0]} stroke-width="2.8" opacity="0.38" />
        <path d={art.dark[1]} stroke-width="2.5" opacity="0.24" />
        <path d={art.dark[2]} stroke-width="2.2" opacity="0.13" />
        <path d={art.wells} stroke-width="2.6" opacity="0.15" />
      </g>
      <g stroke={tone.mark}>
        <path d={art.slots} stroke-width="1.2" opacity="0.62" />
        <path d={art.again} stroke-width="0.9" opacity="0.34" />
        <path d={art.inner} stroke-width="0.8" opacity="0.2" stroke-dasharray="11 2 23 3 6 2" />
        <path d={art.marks} stroke-width="1.2" opacity="0.62" />
      </g>
    </g>
  </svg>
  <div class="veil"></div>
  <Frame width={w} height={h} ink={cloth.edge} inset={4} />
  <svg class="glow" width={w} height={h} viewBox="0 0 {w} {h}" aria-hidden="true">
    <g fill="none" stroke="currentColor" stroke-linecap="round">
      <path d={glow.inward} stroke-width="1.6" opacity="0.2" />
      <path d={glow.out[2]} stroke-width="1.3" opacity="0.1" />
      <path d={glow.out[1]} stroke-width="1.5" opacity="0.2" />
      <path d={glow.out[0]} stroke-width="1.8" opacity="0.4" />
      <path d={glow.line} stroke-width="2.6" />
      <path d={glow.again} stroke-width="1.4" opacity="0.6" />
    </g>
  </svg>
</div>

<style>
  .cloth {
    position: absolute;
    border-radius: 3px;
    background: var(--pattern), var(--calm), var(--weave), var(--ground);
    /* Thousands of strokes, painted once into its own layer: nothing drawn over the cloth makes it redraw. */
    will-change: opacity;
  }
  .draw,
  .glow {
    position: absolute;
    left: 0;
    top: 0;
    overflow: visible;
    pointer-events: none;
  }
  /* The side that is not playing sits back under a dark pencil; its cards (drawn above the cloth) stay bright. */
  .veil {
    position: absolute;
    inset: 0;
    border-radius: 3px;
    background: var(--tx-veil) #07060d40;
    transition: opacity 600ms;
  }
  .active .veil,
  .won .veil {
    opacity: 0;
  }
  .glow {
    color: #f3dfa6;
    opacity: 0;
    transition: opacity 600ms;
  }
  .active .glow,
  .won .glow {
    opacity: 1;
  }
  .won .glow {
    color: #fff6d8;
  }
  @media (prefers-reduced-motion: reduce) {
    .veil,
    .glow {
      transition: none;
    }
  }
</style>
