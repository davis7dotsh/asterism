<!--
  Your hand: a gentle fan along the bottom edge. When the band is short the cards hang below
  the window; hover lifts one clear (and the table shows it large). Click to select, or drag
  straight onto a lit cell.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import { cubicOut } from "svelte/easing";
  import { getCard, type CardId, type Seat } from "@asterism/game";
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import { SUIT_COLORS } from "@asterism/card-art";
  import { type Table, flightFrom } from "#lib/game/table.svelte.ts";
  import type { LookConfig } from "#lib/look.ts";
  import { CAST, cardRing, cardRings, castShadow } from "#lib/game/marks.ts";
  import { PENCIL } from "#lib/theme/pencil.ts";

  let {
    table,
    look,
    width,
    center,
    cardW,
    cardH,
    tuck = 0,
    scale,
    detail = "medium",
  }: {
    table: Table;
    look: LookConfig;
    width: number;
    /** Where a small hand is centred (under your mat), within `width`. */
    center?: number;
    cardW: number;
    cardH: number;
    /** How much of a resting card is below the window. */
    tuck?: number;
    scale: number;
    detail?: "tiny" | "medium";
  } = $props();

  let hand = $derived(table.shown?.hand ?? []);
  let view = $derived(table.shown?.config.reversed === "effectOnly" ? ("effect" as const) : ("readable" as const));
  let n = $derived(hand.length);
  /** Tilt per card from the middle of the fan, in degrees. */
  let spread = $derived(Math.min(2.4, 14 / Math.max(1, n)));
  /**
   * Room kept at each end: cards pivot about their bottom edge, so the top of the outermost
   * one swings out by this much. With it, the whole fan stays inside the window.
   */
  let edge = $derived(cardH * Math.sin((((n - 1) / 2) * spread * Math.PI) / 180) + 6);
  let gap = $derived(n <= 1 ? 0 : Math.min(cardW + 12, (width - cardW - edge * 2) / (n - 1)));
  let span = $derived(cardW + gap * Math.max(0, n - 1));
  let start = $derived(Math.max(edge, Math.min(width - span - edge, (center ?? width / 2) - span / 2)));
  /** Cards overlap so far their names hide: give each a name strip down its visible edge. */
  let crowded = $derived(n > 1 && gap < cardW * 0.82);
  let raised = $state<CardId | null>(null);
  /** The shadow each card throws on the one before it. */
  let cast = $derived(castShadow(cardW, cardH, 2, "tl"));

  let drag = $state<{ card: CardId; x: number; y: number; on: boolean } | null>(null);
  let origin = { x: 0, y: 0 };

  const selected = (id: CardId) => table.mode.t === "play" && table.mode.card === id;
  const placement = $derived(table.mode.t === "play" ? table.mode.placement : "upright");

  const fan = (i: number) => {
    const k = n <= 1 ? 0 : i - (n - 1) / 2;
    return { rot: k * spread, drop: Math.min(10, Math.abs(k) ** 1.6 * 1.6) };
  };

  const spotAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-spot]");
    const parts = el?.dataset.spot?.split(",").map(Number);
    if (!parts || parts.length !== 3) return null;
    const [mat, cx, cy] = parts as [number, number, number];
    return mat === 0 || mat === 1 ? { mat: mat as Seat, cell: { x: cx, y: cy } } : null;
  };

  const down = (e: PointerEvent, id: CardId) => {
    if (e.button !== 0 || !table.playable.has(id)) return;
    origin = { x: e.clientX, y: e.clientY };
    drag = { card: id, x: e.clientX, y: e.clientY, on: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const move = (e: PointerEvent) => {
    if (!drag) return;
    const on = drag.on || Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 7;
    if (on && !drag.on) {
      if (!selected(drag.card)) table.selectHand(drag.card);
      table.closePeek();
      raised = null;
    }
    drag = { ...drag, x: e.clientX, y: e.clientY, on };
    if (on) table.hover = spotAt(e.clientX, e.clientY);
  };

  const release = (e: PointerEvent, id: CardId) => {
    const d = drag;
    drag = null;
    if (!d) return table.selectHand(id);
    if (!d.on) return table.selectHand(id);
    table.hover = spotAt(e.clientX, e.clientY);
    const a = table.pendingPlay;
    if (a) table.act(a);
  };

  /** Render outside the scaled table so fixed positioning follows the pointer. */
  const portal = (node: HTMLElement) => {
    document.body.appendChild(node);
    return () => node.remove();
  };

  const reduced = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const drawIn = (_: Element) => ({
    duration: reduced ? 0 : 420,
    easing: cubicOut,
    css: (t: number) => `opacity:${t}; translate: ${(1 - t) * 120}px ${(1 - t) * 40}px`,
  });

  let press: ReturnType<typeof setTimeout> | null = null;
  const inspectOf = (def: string, sel: boolean, el?: HTMLElement) => ({
    def,
    ...(el ? { from: flightFrom(el) } : {}),
    reversed: sel && placement === "reversed",
    faceDown: false,
    ...(table.seat !== null ? { over: table.seat } : {}),
  });

  // Turning the picked card (R) turns its open hover card too.
  $effect(() => {
    const m = table.mode;
    if (m.t !== "play") return;
    const reversed = m.placement === "reversed";
    const def = hand.find((h) => h.id === m.card)?.def;
    untrack(() => {
      const open = table.inspect;
      if (open && !open.pinned && !open.id && def && open.def === def && open.reversed !== reversed)
        table.inspect = { ...open, reversed };
    });
  });
</script>

<div class="hand" style={cardRings(cardW, cardH)} style:width="{width}px" style:height="{cardH + 6}px" style:--lift="{tuck + 10}px" style:--cast={cast} style:--cast-by="{-CAST}px">
  {#each hand as h, i (h.id)}
    {@const def = getCard(h.def)}
    {@const sel = selected(h.id)}
    {@const lifted = raised === h.id && !drag?.on}
    {@const f = fan(i)}
    <button
      type="button"
      class={["card", { sel, up: lifted, playable: table.playable.has(h.id), dragging: drag?.on && drag.card === h.id }]}
      style:width="{cardW}px"
      style:height="{cardH}px"
      style:transform={lifted
        ? `translate(${start + i * gap}px, 0px)`
        : `translate(${start + i * gap}px, ${sel ? -3 : f.drop}px) rotate(${sel ? 0 : f.rot}deg)`}
      style:z-index={lifted ? 50 : sel ? 40 : i + 1}
      aria-label={def.name}
      aria-pressed={sel}
      data-hand={h.id}
      in:drawIn
      onpointerenter={(e) => {
        if (e.pointerType !== "touch") raised = h.id;
        table.peek(inspectOf(h.def, sel, e.currentTarget));
      }}
      onfocus={(e) => {
        if (!e.currentTarget.matches(":focus-visible")) return;
        raised = h.id;
        table.peek(inspectOf(h.def, sel, e.currentTarget));
      }}
      onblur={() => {
        if (raised === h.id) raised = null;
        table.unpeek();
      }}
      onpointerleave={() => {
        if (raised === h.id) raised = null;
        table.unpeek();
        if (press) clearTimeout(press);
      }}
      onpointerdown={(e) => {
        if (e.pointerType === "touch") press = setTimeout(() => table.pin(inspectOf(h.def, false)), 480);
        down(e, h.id);
      }}
      onpointermove={move}
      onpointerup={(e) => {
        if (press) clearTimeout(press);
        release(e, h.id);
      }}
      onpointercancel={() => (drag = null)}
      oncontextmenu={(e) => {
        e.preventDefault();
        table.pin(inspectOf(h.def, false));
      }}
    >
      <!-- Only the picture lifts on hover; the hit box stays where it was, so a lifted
           card never sits over cells of the mat above. -->
      <span class="face">
        <CardFace
          card={def}
          size={crowded && !lifted ? "tiny" : detail}
          {look}
          width={cardW}
          state={{ face: sel && placement === "down" ? "down" : "up", reversed: sel && placement === "reversed", reversedView: view }}
        />
      </span>
      {#if crowded && !lifted}
        <!-- Overlapped cards draw no printed text: this strip is the card's one name. -->
        <span class="strip" style:width="{Math.min(gap - 3, 34)}px" style:--drop="{f.drop + Math.abs(f.rot) * 1.5}px" style:--sc={def.suit ? SUIT_COLORS[def.suit] : "#e6c77e"}>
          <span>{def.name}</span>
        </span>
      {/if}
      {#if sel && placement === "reversed"}<span class="rev">Reversed</span>{/if}
    </button>
  {/each}
</div>

{#if drag?.on && !table.pendingPlay}
  {@const def = getCard(hand.find((h) => h.id === drag?.card)?.def ?? null)}
  <div
    class="drag"
    {@attach portal}
    style:width="{cardW * scale * 0.8}px"
    style:height="{cardH * scale * 0.8}px"
    style:--r-drag={cardRing(cardW * scale * 0.8, cardH * scale * 0.8, { color: PENCIL.goldHi, glow: PENCIL.goldHi, seed: 7 })}
    style:transform="translate({drag.x}px, {drag.y}px) translate(-50%, -50%) rotate(-4deg)"
  >
    <CardFace
      card={def}
      size="tiny"
      {look}
      width={cardW * scale * 0.8}
      state={{ face: placement === "down" ? "down" : "up", reversed: placement === "reversed", reversedView: view }}
    />
  </div>
{/if}

<style>
  .hand {
    position: relative;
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
    transition:
      transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1),
      opacity 150ms;
    touch-action: none;
  }
  .card.playable {
    cursor: grab;
  }
  /* A card you cannot play now sits back under a dark pencil. */
  .card::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 7px;
    background: var(--tx-veil) #07060d;
    opacity: 0;
    transition: opacity 150ms;
    pointer-events: none;
  }
  .card:not(.playable)::after {
    opacity: 0.34;
  }
  .face {
    position: relative;
    isolation: isolate;
    display: block;
    border-radius: 7px;
    pointer-events: none;
    transform-origin: 50% 100%;
    transition: transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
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
  /* Lifted or picked: a line drawn round the card with light round it (see cardRings). */
  .face::after {
    content: "";
    position: absolute;
    inset: -9px;
    background: center / 100% 100% no-repeat;
    opacity: 0;
  }
  .card.up::after {
    opacity: 0;
  }
  .card.up .face {
    transform: translateY(calc(-1 * var(--lift))) scale(1.08);
  }
  .card.up .face::after {
    background-image: var(--r-lift);
    opacity: 1;
  }
  .card.sel .face::after {
    background-image: var(--r-accent-glow);
    opacity: 1;
  }
  /* Name strip down the visible left edge of an overlapped card, read bottom to top. Long
     names wrap to a second column; the strip ends at the window's edge, so nothing clips.
     Its suit is a pencil line down the outside. */
  .strip {
    position: absolute;
    left: 0;
    top: 0;
    bottom: calc(var(--lift) - 2px + var(--drop));
    display: flex;
    align-items: center;
    justify-content: center;
    padding-left: 3px;
    border-radius: 3px 0 0 0;
    background: #0d0918f2;
    pointer-events: none;
    overflow: hidden;
  }
  .strip::before {
    content: "";
    position: absolute;
    left: -1px;
    top: 0;
    bottom: 0;
    width: 6px;
    background: var(--sc);
    mask: var(--tx-bar) 50% 0 / 6px auto repeat-y;
  }
  .strip span {
    writing-mode: vertical-rl;
    rotate: 180deg;
    max-height: calc(100% - 8px);
    font-size: 12px;
    font-weight: 600;
    line-height: 1.2;
    text-align: center;
    color: #f4ecd8;
  }
  .rev {
    position: absolute;
    left: 50%;
    top: 0;
    translate: -50% -60%;
    padding: 1px 8px;
    border: 1px solid transparent;
    border-image: var(--px-edge-gilt);
    border-radius: 3px;
    font-size: 13px;
    font-weight: 700;
    white-space: nowrap;
    color: #1a0f08;
    background: var(--px-burnish-gold) #cfaa58;
    pointer-events: none;
    z-index: 2;
  }
  .card.dragging {
    opacity: 0.3;
  }
  .drag {
    position: fixed;
    left: 0;
    top: 0;
    pointer-events: none;
    z-index: 100;
    opacity: 0.92;
  }
  .drag::after {
    content: "";
    position: absolute;
    inset: -9px;
    background: var(--r-drag) center / 100% 100% no-repeat;
  }
  @media (prefers-reduced-motion: reduce) {
    .card,
    .card::after,
    .face {
      transition: none;
    }
  }
</style>
