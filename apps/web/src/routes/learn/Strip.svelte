<!--
  What to do in this lesson, over the opponent's score line: nobody sits there. The goal, one
  short line, one button, and the seven lessons as a constellation that links up as they are
  finished. A fixed box laid out with the table and drawn inside it, so it scales
  with the table, keeps under its dialogs and never covers a card, the hand or the dock.
-->
<script lang="ts">
  import { goto } from "$app/navigation";
  import { tableLayout } from "#lib/game/layout.ts";
  import { settings } from "#lib/game/settings.svelte.ts";
  import { lessonsDone } from "#lib/lessons/done.svelte.ts";
  import { LESSONS } from "#lib/lessons/lessons.ts";
  import type { LessonSession } from "#lib/lessons/session.svelte.ts";
  import { ratioOf, type LookConfig } from "#lib/look.ts";
  import { rng, stroke } from "#lib/theme/pencil.ts";

  let { session, look }: { session: LessonSession; look: LookConfig } = $props();

  const PRACTICE = "/practice?deck=orrery&vs=choir&bot=gentle";

  let vw = $state(1280);
  let vh = $state(720);
  /** The opponent's score line, stretched to the free room around it. */
  let box = $derived.by(() => {
    const { cols, rows } = session.view.config;
    const L = tableLayout({ vw, vh, cols, rows, ratio: ratioOf(look), view: "both" });
    const { x, y, w, h } = L.far.head;
    return L.wide
      ? { x: x - 2, y: y - 4, w: w + 4, h: h + 2, wide: true }
      : { x: x - 6, y: y - 8, w: w + 8, h: h + 10, wide: false };
  });

  let lesson = $derived(session.lesson);
  let verdict = $derived(session.verdict);
  let line = $derived(
    verdict === "done" ? lesson.learned : verdict === "missed" || session.helped ? lesson.hint : lesson.line,
  );

  const next = () => session.go(session.at + 1);
  /** The one button, and what Enter does once the lesson has an outcome. */
  const press = () => {
    if (verdict === "missed") session.retry();
    else if (!session.last) next();
    else void goto(PRACTICE);
  };
  const label = $derived(
    verdict === "missed" ? "Try again" : verdict === "playing" ? "Skip" : session.last ? "Practice" : "Next",
  );

  let node: HTMLElement | undefined = $state();
  /** Drawn inside the table: it scales with it and lies under its menu, dialogs and finale. */
  const seat = (el: HTMLElement) => {
    document.querySelector('[aria-label="Game table"]')?.append(el);
    node = el;
  };

  // The constellation: a small star per lesson, with a pencil line from each to the next.
  const STEP = 15;
  const stars = (() => {
    const r = rng(41);
    const wob = () => 1 + (r() - 0.5) * 0.3;
    return LESSONS.map((l, i) => {
      const [x, y] = [7 + i * STEP, 7 + (i % 2 ? -1.5 : 1.5)];
      const points = Array.from({ length: 8 }, (_, k) => {
        const a = (k * Math.PI) / 4;
        const d = (k % 2 ? 1.9 : 5) * wob();
        return `${(Math.sin(a) * d).toFixed(1)} ${(-Math.cos(a) * d).toFixed(1)}`;
      });
      return { id: l.id, x, y, d: `M${points.join("L")}Z`, link: stroke(r, x + 4, y, x + STEP - 4, 14 - y, 0.4, 9999) };
    });
  })();
</script>

<svelte:window
  bind:innerWidth={vw}
  bind:innerHeight={vh}
  onkeydown={(e) => {
    // Enter goes on once there is something to go on from; held over from an invoke it does nothing.
    if (e.key !== "Enter" || e.repeat || verdict === "playing") return;
    if (e.target instanceof Element && (node?.contains(e.target) || e.target.closest("[role=dialog], aside"))) return;
    press();
  }}
/>

<section
  class={["strip", verdict, { wide: box.wide, still: settings.reduced }]}
  aria-label="Lesson {session.at + 1} of {LESSONS.length}"
  style:left="{box.x}px"
  style:top="{box.y}px"
  style:width="{box.w}px"
  style:height="{box.h}px"
  {@attach seat}
>
  <div class="say" aria-live="polite">
    <h1>{lesson.goal}</h1>
    <p>{line}</p>
  </div>
  <div class="on">
    <button type="button" class={["ui-btn", { "ui-primary": verdict !== "playing" }]} onclick={press}>{label}</button>
    <svg class="stars" width="104" height="14" aria-hidden="true">
      {#each stars as s, i (s.id)}
        {#if i < stars.length - 1}<path class={["link", { on: lessonsDone.has(s.id) }]} d={s.link} />{/if}
        <g transform="translate({s.x} {s.y})">
          <path class={["star", { on: lessonsDone.has(s.id), now: i === session.at }]} d={s.d} />
        </g>
      {/each}
    </svg>
  </div>
</section>

<style>
  .strip {
    position: absolute;
    z-index: 28;
    box-sizing: border-box;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 104px;
    align-items: center;
    column-gap: 8px;
    padding: 0 8px 0 11px;
    color: var(--ink);
    background:
      var(--px-paper-tl) left top no-repeat,
      var(--px-paper-br) right bottom no-repeat,
      var(--px-tooth),
      #17103a;
    border: 1px solid transparent;
    border-image: var(--px-edge-gold);
    border-radius: var(--radius);
  }
  .say {
    min-width: 0;
  }
  h1,
  p {
    margin: 0;
    white-space: nowrap;
  }
  h1 {
    font-family: var(--font-serif);
    font-size: 21px;
    font-weight: 600;
    font-variant-numeric: lining-nums;
    line-height: 22px;
    color: var(--gold-hi);
  }
  p {
    font-size: 14px;
    line-height: 18px;
    color: var(--ink);
  }
  .wide h1 {
    font-size: 25px;
    line-height: 25px;
  }
  .wide p {
    font-size: 15px;
    line-height: 19px;
  }
  .missed p {
    color: #ffc9b8;
  }
  .done p {
    color: #c9f0d2;
  }
  .on {
    display: grid;
    row-gap: 1px;
  }
  .ui-btn.ui-btn {
    position: relative;
    height: 30px;
    padding: 0;
  }
  /* The stars under it press it too: a taller target for a thumb. */
  .ui-btn.ui-btn::after {
    content: "";
    position: absolute;
    inset: -8px -8px -16px;
  }
  .stars {
    overflow: visible;
    pointer-events: none;
  }
  .link {
    fill: none;
    stroke: #d8b66a;
    stroke-width: 1.3;
    stroke-linecap: round;
    opacity: 0;
    transition: opacity 500ms;
  }
  .link.on {
    opacity: 1;
  }
  .star {
    fill: #241a4a;
    stroke: #b39c69;
    stroke-width: 1;
    transition:
      fill 300ms,
      scale 300ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .star.now {
    fill: #9cc8ff;
    stroke: #eaf3ff;
    scale: 1.35;
  }
  .star.on {
    fill: #ffd76e;
    stroke: #fff3c8;
  }
  .missed .star.now {
    fill: #ef8f78;
  }
  /* Just finished: its star flares once, and the way on is lit. */
  .done .star.now {
    animation: flare 700ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  @keyframes flare {
    30% {
      scale: 2.4;
    }
  }
  .still :is(.star, .link) {
    animation: none;
    transition: none;
  }
</style>
