<!--
  Your hand: a fan along the foot of the window. The cards you can play stand a little higher,
  rimmed in gold. The one under the pointer grows where it lies until it can be read; nothing is
  drawn a second time over the board. Click to pick up, or drag straight onto a lit cell. The
  same fan is where you choose the cards of an offering, and the one you must discard.
-->
<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import { cubicOut } from "svelte/easing";
  import { type CardDef, type CardId, type Port, type Seat, activePorts, getCard } from "@asterism/game";
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import { SUIT_COLORS, renderSymbol } from "@asterism/card-art";
  import type { Table } from "#lib/game/table.svelte.ts";
  import type { TableLayout } from "#lib/game/layout.ts";
  import { settings } from "#lib/game/settings.svelte.ts";
  import type { LookConfig } from "#lib/look.ts";
  import { CAST, cardRing, cardRings, castShadow } from "#lib/game/marks.ts";
  import { PENCIL } from "#lib/theme/pencil.ts";
  import Keywords from "./Keywords.svelte";

  let {
    table,
    look,
    box,
    W,
    scale,
    lift = 0,
    brief = false,
    detail = "medium",
  }: {
    table: Table;
    look: LookConfig;
    box: TableLayout["hand"];
    /** Width of the whole table, so a card read at the end of the fan stays inside it. */
    W: number;
    scale: number;
    /** How far the hand has come up from its place: over bare cloth, or to be chosen from. */
    lift?: number;
    /** Both mats lie above the hand: a card read there stays small and keeps its words to itself. */
    brief?: boolean;
    detail?: "tiny" | "medium";
  } = $props();

  let cardW = $derived(box.cardW);
  let cardH = $derived(box.cardH);
  let ratio = $derived(cardH / cardW);
  let hand = $derived(table.shown?.hand ?? []);
  let rules = $derived(table.shown?.config);
  let view = $derived(rules?.reversed === "effectOnly" ? ("effect" as const) : ("readable" as const));
  let n = $derived(hand.length);

  /** Tilt from one card to the next, in degrees. */
  let spread = $derived(Math.min(3, 17 / Math.max(1, n)));
  /** Cards pivot about their foot, so the top of the outermost one swings out by this much: keep it inside. */
  let edge = $derived(cardH * Math.sin((((n - 1) / 2) * spread * Math.PI) / 180) + 4);
  let gap = $derived(n <= 1 ? 0 : Math.min(cardW * 0.95, (box.w - cardW - edge * 2) / (n - 1)));
  let span = $derived(cardW + gap * Math.max(0, n - 1));
  let start = $derived(Math.max(edge, Math.min(box.w - span - edge, W / 2 - box.x - span / 2)));
  /** Overlapped so far that printed names are cut: each card gets its name set in the part that shows. */
  let crowded = $derived(n > 1 && gap < cardW * 0.8);
  let tagW = $derived(Math.max(40, gap - 4));
  /** Names are set in whole words, as large as the longest one allows. */
  const nameSize = (name: string) => Math.min(15, (tagW - 10) / (Math.max(...name.split(/\s+/).map((w) => w.length)) * 0.5));
  /** Too little shows for a level name: it runs up the edge instead. */
  let thin = $derived(crowded && (gap < 58 || hand.some((h) => nameSize(getCard(h.def).name) < 11.5)));
  /** On a spine a name has one line, about as tall as what shows of the card. */
  const spine = (name: string) => name.replace(/^The /, "");
  const spineSize = (name: string) => Math.min(14.5, 78 / (spine(name).length * 0.47));

  let alive = $derived(cardRing(cardW, cardH, { color: PENCIL.goldHi, hi: "#fffbe8", glow: "#ffc75a", weight: 0.95, seed: 27 }));
  /** The shadow each card throws on the one before it. */
  let cast = $derived(castShadow(cardW, cardH, 2, "tl"));

  let drag = $state<{ card: CardId; x: number; y: number; on: boolean } | null>(null);
  let origin = { x: 0, y: 0 };

  let mode = $derived(table.mode);
  let offering = $derived(mode.t === "offer" ? mode.cards : null);
  let losing = $derived(table.handPrompt.size > 0);
  const selected = (id: CardId) => mode.t === "play" && mode.card === id;
  let placement = $derived(mode.t === "play" ? mode.placement : "upright");
  /** Cards that answer a click right now. */
  const live = (id: CardId) => (losing ? table.handPrompt.has(id) : offering ? true : table.playable.has(id));

  const fan = (i: number) => {
    const k = n <= 1 ? 0 : i - (n - 1) / 2;
    return { rot: k * spread, drop: Math.min(18, Math.abs(k) ** 1.7 * (n > 7 ? 0.7 : 1.9)) };
  };

  // -- Reading a card ----------------------------------------------------------------------

  /** The card read in place, and whether its words are out beside it. */
  let grown = $state.raw<CardId | null>(null);
  let words = $state(false);
  let growTimer: ReturnType<typeof setTimeout> | null = null;
  let wordsTimer: ReturnType<typeof setTimeout> | null = null;
  const clear = () => {
    if (growTimer) clearTimeout(growTimer);
    if (wordsTimer) clearTimeout(wordsTimer);
    growTimer = wordsTimer = null;
  };
  onDestroy(clear);

  /** Something else is going on: a card opens only for a pointer that comes to it on purpose, and without its words. */
  let watching = $derived(!table.myTurn || table.animating);
  /** The card waiting to open, and one that was just taken up: that one waits until the pointer has left it. */
  let coming: CardId | null = null;
  let shut: CardId | null = null;
  /** Where the pointer last really was. */
  let at = { x: -1, y: -1 };

  const grow = (id: CardId) => {
    clear();
    coming = id;
    if (grown !== id) words = false;
    // Straight from one card to the next; a beat first when the pointer has only just come in.
    if (grown) grown = id;
    else growTimer = setTimeout(() => (grown = id), watching ? 300 : 50);
    if (!brief && !watching && !words) wordsTimer = setTimeout(() => (words = true), 420);
    table.closePeek();
    table.cues.emit({ t: "hover" });
  };
  /** The pointer is on a card. A hand that moves under a resting pointer opens nothing. */
  const hover = (e: PointerEvent, id: CardId) => {
    if (e.pointerType === "touch" || drag || (e.clientX === at.x && e.clientY === at.y)) return;
    if (id !== coming && id !== shut) grow(id);
  };
  const shrink = () => {
    clear();
    coming = shut = null;
    growTimer = setTimeout(() => {
      grown = null;
      words = false;
    }, 40);
  };

  const stopReading = () => {
    clear();
    coming = null;
    grown = null;
    words = false;
  };

  // What happens on the mats is worth more than what lies open over them.
  $effect(() => {
    if (table.animating) untrack(stopReading);
  });
  $effect(() => {
    void table.myTurn;
    void table.shown?.winner;
    untrack(stopReading);
  });

  let reading = $derived.by(() => {
    if (!grown || drag?.on) return null;
    const i = hand.findIndex((h) => h.id === grown);
    const h = hand[i];
    if (!h) return null;
    const def = getCard(h.def);
    const w = brief ? Math.min(180, box.grownW) : box.grownW;
    const tall = w * ratio;
    const mid = start + i * gap + cardW / 2;
    // Between the dock and the buttons, so neither is ever covered.
    const x = Math.max(0, Math.min(box.w - w, mid - w / 2));
    // Its foot stands on the edge of the window, wherever the hand itself has come up to.
    const foot = cardH - box.tuck + lift - 5;
    const f = fan(i);
    const right = x + w + 10 + 208 <= box.w;
    return { id: h.id, def, x, y: foot - tall, w, tall, from: { x: mid - (x + w / 2), y: cardH + f.drop - foot, k: cardW / w, rot: f.rot }, slips: right ? x + w + 10 : x - 10 - 208 };
  });

  const rise = (_: Element, from: { x: number; y: number; k: number; rot: number }) => ({
    duration: settings.reduced ? 0 : 170,
    easing: cubicOut,
    css: (t: number) =>
      `transform: translate(${from.x * (1 - t)}px, ${from.y * (1 - t)}px) rotate(${from.rot * (1 - t)}deg) scale(${from.k + (1 - from.k) * t})`,
  });
  const settle = (_: Element) => ({ duration: settings.reduced ? 0 : 90, css: (t: number) => `opacity:${t}` });

  let tilted: HTMLElement | null = $state(null);
  /** The card leans to the pointer, like something held. */
  const lean = (e: PointerEvent) => {
    if (!tilted || settings.reduced || e.pointerType === "touch") return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - r.top) / Math.max(1, Math.min(r.height, window.innerHeight - r.top))));
    tilted.style.setProperty("--ry", `${(nx - 0.5) * 13}deg`);
    tilted.style.setProperty("--rx", `${(0.5 - ny) * 9}deg`);
    tilted.style.setProperty("--mx", `${nx * 100}%`);
    tilted.style.setProperty("--my", `${ny * 100}%`);
  };

  /** How far a card stands aside for the one being read. */
  const aside = (i: number) => {
    if (!reading) return 0;
    const at = hand.findIndex((h) => h.id === reading?.id);
    const d = i - at;
    return d === 0 ? 0 : Math.sign(d) * Math.max(0, 26 - (Math.abs(d) - 1) * 9);
  };

  // -- Picking up, dragging, letting go ------------------------------------------------------

  const spotAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-spot]");
    const parts = el?.dataset.spot?.split(",").map(Number);
    if (!parts || parts.length !== 3) return null;
    const [mat, cx, cy] = parts as [number, number, number];
    return mat === 0 || mat === 1 ? { mat: mat as Seat, cell: { x: cx, y: cy } } : null;
  };

  const inspectOf = (def: string, sel = false) => ({
    def,
    reversed: sel && placement === "reversed",
    faceDown: false,
    ...(table.seat !== null ? { over: table.seat } : {}),
  });

  /** A click, a tap or a key on a card, whatever the hand is being used for. */
  const choose = (id: CardId, def: string, touch = false) => {
    // A finger has no hover: the second tap on a card, or a tap on one you cannot play, reads it.
    if (touch && !losing && !offering && (selected(id) || !table.playable.has(id))) return table.pin(inspectOf(def, selected(id)));
    // Taken up: the reading is over, and the mat is what matters now.
    stopReading();
    shut = id;
    return table.selectHand(id);
  };

  let press: ReturnType<typeof setTimeout> | null = null;
  let held = false;
  let finger = false;
  /** Held down long enough to read it, as the timer or the browser says: the press is used up. */
  const hold = (def: string) => {
    if (press) clearTimeout(press);
    held = true;
    drag = null;
    table.pin(inspectOf(def), true);
  };
  const down = (e: PointerEvent, id: CardId, def: string) => {
    finger = e.pointerType === "touch";
    if (e.button !== 0) return;
    held = false;
    if (finger) press = setTimeout(() => hold(def), 480);
    if (offering || losing || !table.playable.has(id)) return;
    origin = { x: e.clientX, y: e.clientY };
    drag = { card: id, x: e.clientX, y: e.clientY, on: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  let dragged: HTMLElement | null = $state(null);
  let last = { x: 0, t: 0 };
  let upright: ReturnType<typeof setTimeout> | null = null;
  /** The card hangs back from the way it is pulled, and swings straight when it stops. */
  const swing = (e: PointerEvent) => {
    const dt = Math.max(8, e.timeStamp - last.t);
    const v = (e.clientX - last.x) / dt;
    last = { x: e.clientX, t: e.timeStamp };
    if (!dragged || settings.reduced) return;
    dragged.style.setProperty("--lean", `${Math.max(-12, Math.min(12, v * 9))}deg`);
    if (upright) clearTimeout(upright);
    upright = setTimeout(() => dragged?.style.setProperty("--lean", "0deg"), 70);
  };

  const move = (e: PointerEvent) => {
    lean(e);
    if (!drag) return;
    const on = drag.on || Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 7;
    if (on && !drag.on) {
      if (press) clearTimeout(press);
      if (!selected(drag.card)) table.selectHand(drag.card);
      stopReading();
      last = { x: e.clientX, t: e.timeStamp };
    }
    drag = { ...drag, x: e.clientX, y: e.clientY, on };
    if (on) {
      swing(e);
      table.hover = spotAt(e.clientX, e.clientY);
    }
  };

  const release = (e: PointerEvent, id: CardId, def: string) => {
    if (press) clearTimeout(press);
    const d = drag;
    drag = null;
    if (held || e.button !== 0) return;
    if (!d?.on) return choose(id, def, e.pointerType === "touch");
    table.hover = spotAt(e.clientX, e.clientY);
    const a = table.pendingPlay;
    if (a) table.act(a, { x: e.clientX, y: e.clientY });
  };

  /** Render outside the scaled table so fixed positioning follows the pointer. */
  const portal = (node: HTMLElement) => {
    document.body.appendChild(node);
    return () => node.remove();
  };

  const arrive = (_: Element) => ({
    duration: settings.reduced ? 0 : 200,
    easing: cubicOut,
    css: (t: number) => `opacity:${t}`,
  });

  /** Which sides connect, as four ticks: readable while the foot of the card is below the window. */
  const rose = (def: CardDef, reversed: boolean): ReadonlySet<Port> =>
    new Set(
      rules
        ? activePorts({ id: "", def: def.id, owner: 0, face: "up", reversed, spent: false, ward: false, sigils: 0 }, rules)
        : def.ports,
    );
  const TICKS: ReadonlyArray<[Port, string]> = [
    ["N", "M9 1.6V6"],
    ["E", "M16.4 9H12"],
    ["S", "M9 16.4V12"],
    ["W", "M1.6 9H6"],
  ];
</script>

<svelte:window onpointermove={(e) => (at = { x: e.clientX, y: e.clientY })} />

<div
  class={["hand", { still: settings.reduced, losing, offering: !!offering, busy: table.mode.t === "invoke" || table.mode.t === "flip" }]}
  style="{cardRings(cardW, cardH)};--r-alive:{alive}"
  style:width="{box.w}px"
  style:height="{cardH}px"
  style:transform="translateY({-lift}px)"
  style:--cast={cast}
  style:--cast-by="{-CAST}px"
  data-zone={table.seat === null ? undefined : `hand:${table.seat}`}
>
  {#each hand as h, i (h.id)}
    {@const def = getCard(h.def)}
    {@const sel = selected(h.id)}
    {@const given = offering?.includes(h.id) ?? false}
    {@const f = fan(i)}
    {@const on = live(h.id)}
    <button
      type="button"
      class={["card", { sel, on, given, reading: reading?.id === h.id, dragging: drag?.on && drag.card === h.id, mine: table.myTurn }]}
      style:width="{cardW}px"
      style:height="{cardH}px"
      style:transform={sel
        ? `translate(${start + i * gap}px, ${box.tuck ? -Math.min(30, 12 + box.tuck * 0.2) : 2}px)`
        : `translate(${start + i * gap}px, ${f.drop + (on || !table.myTurn ? 0 : 9)}px) rotate(${f.rot}deg)`}
      style:z-index={sel ? 40 : i + 1}
      style:--late="{(i * 0.73) % 5}s"
      aria-label={def.name}
      aria-pressed={sel || given}
      data-hand={h.id}
      in:arrive
      onpointerenter={(e) => hover(e, h.id)}
      onpointerleave={() => {
        shrink();
        if (press) clearTimeout(press);
      }}
      onfocus={(e) => e.currentTarget.matches(":focus-visible") && grow(h.id)}
      onblur={shrink}
      onpointerdown={(e) => down(e, h.id, h.def)}
      onpointermove={(e) => {
        hover(e, h.id);
        move(e);
      }}
      onpointerup={(e) => release(e, h.id, h.def)}
      onkeydown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        e.stopPropagation();
        choose(h.id, h.def);
      }}
      onpointercancel={() => {
        drag = null;
        if (press) clearTimeout(press);
      }}
      oncontextmenu={(e) => {
        e.preventDefault();
        if (finger) hold(h.def);
        else table.pin(inspectOf(h.def, sel));
      }}
    >
      <span class="face" style:translate="{aside(i)}px 0">
        <span class="bob">
          <CardFace
            card={def}
            size={crowded ? "tiny" : detail}
            {look}
            width={cardW}
            state={{ face: sel && placement === "down" ? "down" : "up", reversed: sel && placement === "reversed", reversedView: view }}
          />
          {#if !(sel && placement === "down")}
            {@const ports = rose(def, sel && placement === "reversed")}
            <span class={["tag", { thin, plain: !crowded }]} style:--sc={def.suit ? SUIT_COLORS[def.suit] : "#e6c77e"} style:width={thin ? "26px" : crowded ? `${tagW}px` : null}>
              {#if crowded}
                <span class="name" style:font-size="{(thin ? spineSize : nameSize)(def.name)}px">{thin ? spine(def.name) : def.name}</span>
              {/if}
              {#if crowded || detail === "tiny" || box.tuck > 20}
                <svg class="rose" viewBox="0 0 18 18" aria-hidden="true">
                  <circle cx="9" cy="9" r="8.6" />
                  {#each TICKS as [p, d] (p)}<path {d} class={{ open: ports.has(p) }} />{/each}
                </svg>
              {/if}
              {#if crowded}
                <i class="suit">{@html renderSymbol(def.suit ?? "major", { size: 15, color: def.suit ? SUIT_COLORS[def.suit] : "#e6c77e" })}</i>
              {/if}
            </span>
          {/if}
        </span>
      </span>
    </button>
  {/each}

  {#if reading && rules}
    {#key reading.id}
      {@const sel = selected(reading.id)}
      <div class="grown" style:left="{reading.x}px" style:top="{reading.y}px" style:width="{reading.w}px" style:height="{reading.tall}px" in:rise|global={reading.from} out:settle|global>
        <div class={["tilt", { on: live(reading.id) }]} bind:this={tilted} style={cardRings(reading.w, reading.tall)}>
          <CardFace card={reading.def} size="large" {look} width={reading.w} state={{ reversed: sel && placement === "reversed", reversedView: view }} />
          <span class="sheen"></span>
        </div>
      </div>
      {#if words}
        <div class="slips" style:left="{reading.slips}px" style:top="{reading.y + 6}px">
          <Keywords def={reading.def.id} {rules} height={reading.tall - 12} />
        </div>
      {/if}
    {/key}
  {/if}
</div>

{#if drag?.on && !table.pendingPlay}
  {@const def = getCard(hand.find((h) => h.id === drag?.card)?.def ?? null)}
  {@const w = cardW * scale * 0.86}
  <div class="drag" {@attach portal} style:width="{w}px" style:height="{w * ratio}px" style:transform="translate({drag.x}px, {drag.y}px) translate(-50%, -50%)">
    <div class="swing" bind:this={dragged} style:--r-drag={cardRing(w, w * ratio, { color: PENCIL.goldHi, glow: PENCIL.goldHi, seed: 7 })}>
      <CardFace
        card={def}
        size="medium"
        {look}
        width={w}
        state={{ face: placement === "down" ? "down" : "up", reversed: placement === "reversed", reversedView: view }}
      />
    </div>
  </div>
{/if}

<style>
  .hand {
    position: relative;
    transition: transform 340ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .card {
    position: absolute;
    left: 0;
    top: 0;
    padding: 0;
    border: 0;
    background: none;
    border-radius: 7px;
    transform-origin: 50% 100%;
    transition: transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
    touch-action: none;
    cursor: default;
  }
  .card.on {
    cursor: grab;
  }
  .losing .card.on,
  .offering .card.on {
    cursor: pointer;
  }
  .face,
  .bob {
    position: relative;
    display: block;
    border-radius: 7px;
    pointer-events: none;
  }
  .face {
    isolation: isolate;
    transition: translate 200ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  /* Dark hatching up and to the left of each card, where it lies on the one before. */
  .face::before {
    content: "";
    position: absolute;
    left: var(--cast-by);
    top: var(--cast-by);
    right: 0;
    bottom: 0;
    z-index: -1;
    background: var(--cast) no-repeat;
  }
  /* A card you can play is rimmed in gold and never quite still. */
  .bob::before {
    content: "";
    position: absolute;
    inset: -9px;
    z-index: 1;
    background: var(--r-alive) center / 100% 100% no-repeat;
    opacity: 0;
    transition: opacity 260ms;
  }
  .card.on .bob::before {
    opacity: 0.9;
  }
  .card.on .bob {
    animation: bob 4.6s ease-in-out calc(var(--late) * -1) infinite;
  }
  .still .card.on .bob {
    animation: none;
  }
  @keyframes bob {
    50% {
      translate: 0 -2.5px;
    }
  }
  /* A card you cannot play now sits back under a dark pencil. */
  .bob::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 7px;
    background: var(--tx-veil) #07060d;
    opacity: 0;
    transition: opacity 200ms;
  }
  .card.mine:not(.on) .bob::after {
    opacity: 0.42;
  }
  .busy .card .bob::after {
    opacity: 0.42;
  }
  .card.sel .bob::before {
    background-image: var(--r-accent-glow);
    opacity: 1;
  }
  .losing .card.on .bob::before {
    background-image: var(--r-harm);
  }
  .card.reading .face,
  .card.dragging .face {
    opacity: 0;
  }
  /* Given to the altar: only its place is left. */
  .card.given .face {
    opacity: 0.22;
  }

  /* Its name, ports and suit, set in the part of the card that shows. */
  .tag {
    position: absolute;
    left: 0;
    top: 0;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 5px;
    padding: 6px 0 12px 6px;
    box-sizing: border-box;
    border-radius: 7px 0 0 0;
  }
  .tag:not(.plain)::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    border-radius: inherit;
    background: linear-gradient(#0d0918f0 0 58%, #0d091800);
  }
  /* A narrow strip is the spine of a book: its suit's own cloth, lettered up the side. */
  .tag.thin::before {
    background: linear-gradient(
      90deg,
      color-mix(in srgb, var(--sc) 20%, #0d0918),
      color-mix(in srgb, var(--sc) 34%, #120c20) 60%,
      color-mix(in srgb, var(--sc) 14%, #0d0918)
    );
    box-shadow: inset -1px 0 color-mix(in srgb, var(--sc) 60%, #0d0918);
    mask: linear-gradient(#000 78%, #0000);
  }
  .tag.plain {
    left: 5px;
    top: 58px;
    padding: 0;
  }
  .name {
    font-family: var(--font-serif);
    line-height: 0.98;
    font-weight: 700;
    text-align: left;
    color: color-mix(in srgb, var(--sc) 12%, #fffaf0);
  }
  .thin {
    padding: 7px 0 10px 4px;
    align-items: center;
  }
  .thin .name {
    writing-mode: vertical-rl;
    rotate: 180deg;
    white-space: nowrap;
    line-height: 1;
  }
  .rose {
    width: 18px;
    height: 18px;
    fill: none;
    stroke-linecap: round;
  }
  .rose circle {
    fill: #0d0918e6;
    stroke: #d8b66a80;
    stroke-width: 0.8;
  }
  .rose path {
    stroke: #6c6250;
    stroke-width: 1.1;
    opacity: 0.55;
  }
  .rose .open {
    stroke: #fff6df;
    stroke-width: 3.2;
    opacity: 1;
  }
  .suit {
    display: block;
    width: 15px;
    height: 15px;
  }

  .grown,
  .slips {
    position: absolute;
    z-index: 60;
    pointer-events: none;
  }
  .grown {
    transform-origin: 50% 100%;
  }
  .tilt {
    position: relative;
    width: 100%;
    height: 100%;
    border-radius: 11px;
    transform-origin: 50% 70%;
    transform: perspective(900px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg));
    transition: transform 110ms ease-out;
    filter: drop-shadow(0 10px 18px #04030ccc);
  }
  .tilt::after {
    content: "";
    position: absolute;
    inset: -9px;
    background: var(--r-white) center / 100% 100% no-repeat;
  }
  .tilt.on::after {
    background-image: var(--r-lift);
  }
  .losing .tilt.on::after {
    background-image: var(--r-harm);
  }
  .sheen {
    position: absolute;
    inset: 0;
    border-radius: 11px;
    background: radial-gradient(circle at var(--mx, 50%) var(--my, 20%), #ffffff2e, #ffffff00 46%);
    mix-blend-mode: screen;
  }
  .slips {
    width: 208px;
    animation: slips 160ms ease-out both;
  }
  @keyframes slips {
    from {
      opacity: 0;
    }
  }

  .drag {
    position: fixed;
    left: 0;
    top: 0;
    pointer-events: none;
    z-index: 100;
  }
  .swing {
    transform: rotate(var(--lean, 0deg));
    transform-origin: 50% 20%;
    transition: transform 160ms cubic-bezier(0.3, 1.5, 0.5, 1);
    filter: drop-shadow(0 14px 16px #04030ccc);
  }
  .swing::after {
    content: "";
    position: absolute;
    inset: -9px;
    background: var(--r-drag) center / 100% 100% no-repeat;
  }
</style>
