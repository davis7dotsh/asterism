<!--
  The end of a game, played as an event over the whole table: the room dims, a sigil wheel
  turns in, rays break out and the title rises. It clears itself after a few seconds (or on
  a click) and leaves the result and Rematch in the panel, so the final board stays readable.
-->
<script lang="ts">
  import type { Seat } from "@asterism/game";
  import { terms } from "#lib/terms.svelte.ts";
  import { modal } from "#lib/ui/modal.ts";
  import { ringPath, sketch } from "#lib/game/marks.ts";
  import { rng, stroke } from "#lib/theme/pencil.ts";

  let {
    winner,
    seat,
    name,
    work,
    ondone,
  }: {
    winner: Seat | "draw";
    seat: Seat | null;
    name: string;
    work: string;
    ondone: () => void;
  } = $props();

  let tone = $derived(winner === "draw" ? "draw" : seat === null || winner === seat ? "win" : "loss");
  let title = $derived(
    winner === "draw" ? "Drawn" : winner === seat ? "You win" : `${name} ${name === "You" ? "win" : "wins"}`,
  );

  const done = () => {
    const t = setTimeout(ondone, 4200);
    return () => clearTimeout(t);
  };

  /**
   * The wheel, drawn once: rays as single pencil strokes pressed hard where they leave the
   * ring (long ones gone over twice), the rings a turn and a bit each, the star ruled point
   * to point and shaded inside.
   */
  const WHEEL = (() => {
    const r = rng(1207);
    // Light: short strokes flying out from the ring, crowded close to it, and a little tone inside it.
    const light = ["", "", ""];
    for (let i = 0; i < 520; i++) {
      const t = r() ** 2.3;
      const rad = 124 + t * 190;
      const a = r() * 6.283;
      const lean = a + (r() - 0.5) * 0.4;
      // Longest and closest together by the ring, short and few far out.
      const l = (9 + r() * 15) * (1.15 - t * 0.8);
      const [x, y] = [Math.cos(a) * rad, Math.sin(a) * rad];
      // Bare paper where the words are set.
      if (Math.abs(x) < 185 && y > 78 && y < 176) continue;
      light[t < 0.12 ? 0 : t < 0.38 ? 1 : 2] += stroke(r, x, y, x + Math.cos(lean) * l, y + Math.sin(lean) * l, 0.7, 9999);
    }
    let inside = "";
    for (let i = 0; i < 110; i++) {
      const rad = 70 + r() * 36;
      const a = r() * 6.283;
      const l = 5 + r() * 9;
      const [x, y] = [Math.cos(a) * rad, Math.sin(a) * rad];
      inside += stroke(r, x + Math.sin(a) * l, y - Math.cos(a) * l, x - Math.sin(a) * l, y + Math.cos(a) * l, 0.8, 9999);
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
    const tips = [[0, -58], [-34, 48], [56, -18], [-56, -18], [34, 48], [0, -58]] as const;
    const star = sketch(31, [tips], 0.9);
    let shade = "";
    for (let y = -40; y < 34; y += 3.2 + r() * 1.4) {
      const half = (26 - Math.abs(y + 2) * 0.42) * (0.75 + r() * 0.3);
      shade += stroke(r, -half, y + 8, half, y - 8 + (r() - 0.5) * 3, 1, 9999);
    }
    return {
      light,
      inside,
      rays,
      rings: [ringPath(r, 0, 0, 120, 1.06, 0.012), ringPath(r, 0, 0, 108, 1.04, 0.012), ringPath(r, 0, 0, 66, 1.05, 0.02)],
      again: ringPath(r, 0.8, -0.6, 121.6, 0.55, 0.012),
      glyphs,
      star,
      shade,
    };
  })();
</script>

<div
  class={["finale", tone]}
  role="dialog"
  aria-label={title}
  aria-modal="true"
  tabindex="-1"
  {@attach done}
  {@attach modal}
  onclick={ondone}
  onkeydown={(e) => e.key === "Enter" && ondone()}
>
  <div class="wash"></div>
  <svg class="wheel" viewBox="-200 -200 400 400" aria-hidden="true">
    <g class="light">
      <path d={WHEEL.light[2]} opacity="0.2" stroke-width="0.9" />
      <path d={WHEEL.light[1]} opacity="0.38" stroke-width="1.1" />
      <path d={WHEEL.light[0]} opacity="0.6" stroke-width="1.4" />
      <path d={WHEEL.inside} opacity="0.2" />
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
      <path d={WHEEL.rings[2]} class="thin" />
      {#each WHEEL.glyphs as g, i (i)}
        <path d={g.d} transform="rotate({g.turn}) translate(0 -114)" />
      {/each}
      <path d={WHEEL.shade} class="shade" />
      <path d={WHEEL.star.d} class="star" />
      <path d={WHEEL.star.again} class="thin" />
    </g>
  </svg>
  <div class="words">
    <div class="title">{title}</div>
    {#if work}<div class="work">{work} · {terms.greatWork}</div>{/if}
  </div>
</div>

<style>
  .finale {
    position: absolute;
    inset: 0;
    z-index: 70;
    display: grid;
    place-items: center;
    cursor: pointer;
    outline: none;
    --c: #f3dfa6;
    --c2: #d8b66a;
    --fill: var(--tx-tint-win);
    animation: out 600ms ease-in 3600ms forwards;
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
    background: var(--tx-veil) #07060dd4;
    animation: fade 500ms ease-out both;
  }
  /* Light in the outcome's colour: short strokes flying off the ring, pressed lightly so the paper shows. */
  .light {
    stroke: var(--c2);
    stroke-dasharray: 9 1.2 5 0.8 13 1.5;
    animation: fade 900ms ease-out 250ms both;
  }
  .wheel {
    position: absolute;
    width: 620px;
    height: 620px;
    left: 50%;
    top: 50%;
    translate: -50% -54%;
    overflow: visible;
    fill: none;
    stroke: var(--c);
    stroke-linecap: round;
    stroke-linejoin: round;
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
      spin 40s linear infinite;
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
  .ring .star {
    stroke-width: 1.8;
  }
  .ring .shade {
    stroke-width: 2.4;
    opacity: 0.22;
  }
  .words {
    position: relative;
    text-align: center;
    translate: 0 150px;
    animation: rise 800ms cubic-bezier(0.2, 0.8, 0.2, 1) 500ms both;
  }
  /* Dark pencil worked in behind the words, so they read over the rays. */
  .words::before {
    content: "";
    position: absolute;
    inset: -50px -120px -40px;
    z-index: -1;
    background: var(--tx-patch-night) center / 100% 100% no-repeat;
  }
  .title {
    font-family: var(--font-serif);
    font-size: 76px;
    font-weight: 600;
    line-height: 1;
    background: var(--fill) 0 50% / auto 1.2em repeat-x;
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
  .work {
    margin-top: 10px;
    font-family: var(--font-serif);
    font-size: 22px;
    color: var(--c);
  }
  @keyframes fade {
    from {
      opacity: 0;
    }
  }
  @keyframes out {
    to {
      opacity: 0;
      visibility: hidden;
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
      translate: 0 180px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .light,
    .rays,
    .ring,
    .words {
      animation: none;
    }
    .wash {
      animation: none;
    }
  }
</style>
