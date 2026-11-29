<!--
  The table. Laid out once per window and mat size (see `tableLayout`), then scaled to the
  window, so nothing scrolls and nothing reflows as the game changes. The mats take the whole
  width; the log, rules and room controls live in a corner menu that opens over the table.
-->
<script lang="ts">
  import { type Snippet, tick, untrack } from "svelte";
  import { getCard, heuristicBot, type Seat } from "@asterism/game";
  import CardFace, { warmPainting } from "@asterism/card-art/CardFace.svelte";
  import HowTo from "#lib/components/HowTo.svelte";
  import { modal } from "#lib/ui/modal.ts";
  import Cloth from "./Cloth.svelte";
  import Dock from "./Dock.svelte";
  import Finale from "./Finale.svelte";
  import Hand from "./Hand.svelte";
  import Inspect from "./Inspect.svelte";
  import InvokePreview from "./InvokePreview.svelte";
  import Log from "./Log.svelte";
  import Mat from "./Mat.svelte";
  import PlayerHead from "./PlayerHead.svelte";
  import { Table } from "#lib/game/table.svelte.ts";
  import { type TableView, tableLayout } from "#lib/game/layout.ts";
  import { loadMirror, ratioOf, type LookConfig } from "#lib/look.ts";
  import { ICONS, TABLE_VARS, cardRings } from "#lib/game/marks.ts";
  import type { GameSession } from "#lib/session/types.ts";

  let {
    session,
    look,
    menu,
    notice = "",
  }: {
    session: GameSession;
    look: LookConfig;
    /** Room code, leave link and the like, drawn at the top of the corner menu. */
    menu?: Snippet;
    /** Something the player must know now (the connection dropped), shown over the table. */
    notice?: string;
  } = $props();

  // svelte-ignore state_referenced_locally
  const table = new Table(session);
  $effect(() => () => table.destroy());

  // Test hook for the browser play-through scripts: what would a decent player do now? Dev
  // builds always; production only when a test run sets localStorage["asterism:hook"].
  if (import.meta.env.DEV || localStorage.getItem("asterism:hook") === "1")
    Reflect.set(window, "__asterism", {
      table,
      hint: () => (table.shown && table.legal.length ? heuristicBot(table.shown, table.legal, Date.now() & 0xffff) : null),
    });

  let vw = $state(1280);
  let vh = $state(720);

  let howto = $state(false);
  /** The corner menu: log, rules, leave. */
  let drawer = $state(false);
  const mirror = loadMirror();

  let view = $derived(table.shown);
  let near = $derived(table.bottom);
  let far = $derived<Seat>(near === 0 ? 1 : 0);
  let ratio = $derived(ratioOf(look));

  /** Which mats the table shows: theirs alone, both small, or yours alone. Spectators start on both. */
  // svelte-ignore state_referenced_locally
  let camera = $state<TableView>(session.seat === null ? "both" : "near");
  let L = $derived(
    tableLayout({ vw, vh, cols: view?.config.cols ?? 8, rows: view?.config.rows ?? 4, ratio, view: camera }),
  );
  /** One mat fills the stage. */
  let alone = $derived(L.views && camera !== "both");
  let invoking = $derived(table.mode.t === "invoke");

  const VIEWS = [
    { id: "far", label: "Theirs" },
    { id: "both", label: "Both" },
    { id: "near", label: "Yours" },
  ] as const;
  const pans: { far?: HTMLElement; near?: HTMLElement } = $state({});
  /**
   * Change view. Each mat starts where it was, at the size its cards were, and travels to its
   * new place, so the three views read as one table seen from nearer or further.
   */
  const moveTo = async (to: TableView) => {
    if (to === camera || !L.views) return;
    const before = { far: L.far.cloth, near: L.near.cloth, w: L.geo.w };
    table.closePeek();
    camera = to;
    await tick();
    if (reduced) return;
    const k = before.w / L.geo.w;
    for (const side of ["far", "near"] as const) {
      const a = before[side];
      const b = L[side].cloth;
      const dx = a.x + a.w / 2 - (b.x + b.w / 2) * k;
      const dy = a.y + a.h / 2 - (b.y + b.h / 2) * k;
      pans[side]?.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${k})` }, { transform: "none" }], {
        duration: 340,
        easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      });
    }
  };

  /** The mats the game needs you to click on now: a prompt's targets, or your own while placing. */
  let wanted = $derived.by(() => {
    if (!view) return "";
    const ids = table.promptCards;
    const sides = new Set<"far" | "near">();
    for (const s of table.promptSpots) sides.add(s.mat === near ? "near" : "far");
    for (const seat of [near, far]) if (view.mats[seat].some((s) => s && ids.has(s.id))) sides.add(seat === near ? "near" : "far");
    // Placing a card: wherever it may go (a blocker may go on their mat). Flipping and tracing are on yours.
    for (const s of table.playSpots) sides.add(s.mat === near ? "near" : "far");
    if (table.mode.t !== "idle" && !sides.size) sides.add("near");
    return [...sides].sort().join("+");
  });
  /** The view you chose, to come back to once the game has stopped needing another. */
  let back: TableView | null = null;
  $effect(() => {
    const want = wanted;
    // A window turned from tall to wide gets its views back: look again.
    const views = L.views;
    untrack(() => {
      if (!views) return;
      if (!want) {
        if (back) void moveTo(back);
        back = null;
        return;
      }
      if (camera === "both" || want === camera) return;
      // Only a prompt sends you back after: a card you chose to play leaves you on your mat.
      if (table.prompt) back ??= camera;
      void moveTo(want === "far" || want === "near" ? want : "both");
    });
  });
  const choose = (to: TableView) => {
    back = null;
    void moveTo(to);
  };
  /**
   * The large card opens over the other player's column, against the seam: it never covers
   * the card under the pointer or the mat you are about to click. Fixed boxes, so nothing moves.
   */
  let inspectBox = $derived.by(() => {
    // With one mat on the stage it opens on the half the pointer is not in.
    const from = table.inspect?.from;
    const on = alone ? ((from?.x ?? vw) > vw / 2 ? near : far) : (table.inspect?.over ?? near);
    if (!L.wide) {
      const c = on === near ? L.far.cloth : L.near.cloth;
      const w = Math.min(400, L.W - 16);
      const h = Math.min(L.H - 16, Math.max(c.h + 80, 380));
      const y = on === near ? 8 : L.H - 8 - h;
      return { x: (L.W - w) / 2, y, w, h, card: Math.min(w * 0.42, (h - 28) / ratio), row: true };
    }
    // Over the far column it stops above the dock, so End turn and the placement stay in reach.
    const col = on === near ? L.far.col : L.near.col;
    // With one mat on the stage it keeps to the stage: the score lines, the view switch and the hand stay in sight.
    const top = alone ? L.stage.y : col.y;
    const h = alone ? L.stage.h : on === near ? L.dock.y - col.y - 4 : col.h;
    // As large as the height allows, but never so wide that the text beside it has under 260px.
    const card = Math.min(L.W * 0.3, (h - 24) / ratio, col.w - 302);
    const w = Math.min(col.w, card + 330);
    return { x: on === near ? col.x + col.w - w : col.x, y: top, w, h, card, row: true };
  });
  /**
   * The width a card is drawn at on screen decides how much it shows: the medium face (name and
   * effect text) from 100px, where the text still reads (a 2:3 card on a 1280×720 window is
   * 107px); below that the text-free tiny face with a name plate.
   */
  const detailFor = (px: number) => (px >= 100 ? ("medium" as const) : ("tiny" as const));
  /** Both mats at once are an overview: condensed cards, whatever their size. Hover one to read it. */
  let matDetail = $derived.by(() => {
    if (!L.views) return detailFor(L.geo.w * L.scale);
    // A mat alone is the close look: full faces from 76px, smaller than text is set for elsewhere.
    return camera !== "both" && L.geo.w * L.scale >= 76 ? ("medium" as const) : ("tiny" as const);
  });
  /** Where the path preview opens: over their mat, or beside the path when yours has the stage. */
  let previewBox = $derived.by(() => {
    const m = table.mode;
    if (!alone || !view || m.t !== "invoke") return { x: L.far.cloth.x, w: L.far.cloth.w, bottom: L.H - L.far.cloth.y - L.far.cloth.h, max: L.far.cloth.h };
    // On the side the constellation is not on. On the right it stands on the foot of the window, over the hand, which a trace does not need.
    const cards = new Set(table.invokeGroup?.cards ?? m.path);
    const xs = view.mats[near].flatMap((s, i) => (s && cards.has(s.id) ? [i % view.config.cols] : []));
    const left = xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length) >= (view.config.cols - 1) / 2;
    const w = Math.min(430, L.stage.w / 3);
    return left
      ? { x: L.stage.x, w, bottom: L.H - L.stage.y - L.stage.h, max: L.stage.h }
      : { x: L.stage.x + L.stage.w - w, w, bottom: 4, max: L.H - L.stage.y - 8 };
  });

  // Nothing left to play, flip or invoke: the turn ends itself, a beat after the last move lands.
  $effect(() => {
    if (!table.outOfMoves || table.animating || table.finale || table.mode.t !== "idle") return;
    const t = setTimeout(() => table.endTurn(), 700);
    return () => clearTimeout(t);
  });

  // Every card in sight has its large painting fetched ahead, so its large face opens whole.
  $effect(() => {
    if (!view) return;
    const defs = [
      ...view.hand.map((h) => h.def),
      ...view.mats.flatMap((m) => m.flatMap((s) => (s?.def ? [s.def] : []))),
      ...view.players.map((p) => p.greatWork),
    ];
    for (const d of defs) warmPainting(getCard(d));
  });

  const reduced = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** A new large card covers the last at once, and the last stays whole under it until it has. */
  const cover = (_: Element) => ({ duration: reduced ? 0 : 120, css: (t: number) => `opacity:${t}` });
  const uncover = (_: Element) => ({ duration: reduced ? 0 : 170, css: (t: number) => `opacity:${Math.min(1, t * 2.2)}` });
  /**
   * The large card leaves the card it was hovered on like its spirit: it starts there at that
   * size, flies to its place in the large view and gives way to the real face as it lands.
   */
  const fly = (from: { x: number; y: number; w: number }) => (node: HTMLElement) => {
    const stage = node.offsetParent;
    if (!(stage instanceof HTMLElement)) return;
    const r = stage.getBoundingClientRect();
    const k = r.width / stage.offsetWidth || 1;
    const [w, h] = [node.offsetWidth, node.offsetHeight];
    const dx = (from.x - r.left) / k - (node.offsetLeft + w / 2);
    const dy = (from.y - r.top) / k - (node.offsetTop + h / 2);
    const a = node.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${from.w / w})`, opacity: 0.5 },
        { opacity: 1, offset: 0.3 },
        { opacity: 1, offset: 0.72 },
        { transform: "none", opacity: 0 },
      ],
      { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "both" },
    );
    return () => a.cancel();
  };

  let winner = $derived(view?.winner ?? null);
  let deckChoice = $derived(table.prompt?.type === "chooseDeckCard" ? table.prompt : null);

  const typing = (e: KeyboardEvent) =>
    e.target instanceof HTMLElement && !!e.target.closest("input, textarea, select, [contenteditable]");

  let turnBegan = 0;
  $effect(() => {
    if (table.myTurn) turnBegan = performance.now();
  });

  /** Take the next (or last) playable card in hand, for the mouse to place. */
  const pickHand = (step: 1 | -1) => {
    if (!view || table.prompt || table.animating) return;
    const hand = view.hand.filter((h) => table.playable.has(h.id));
    const m = table.mode;
    const at = m.t === "play" ? hand.findIndex((h) => h.id === m.card) : step > 0 ? -1 : 0;
    const next = hand[(at + step + hand.length) % hand.length];
    if (next && !(m.t === "play" && m.card === next.id)) table.selectHand(next.id);
  };

  const onkey = (e: KeyboardEvent) => {
    if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    // A dialog is open: only its own keys work, never a game action behind it.
    if (howto || table.finale || drawer) {
      if (e.key === "Escape" || (e.key === "?" && howto)) {
        if (howto) howto = false;
        else if (table.finale) table.finale = false;
        else drawer = false;
        e.preventDefault();
      }
      return;
    }
    // Enter on a focused card in the deck search picks that card. Everywhere else Enter
    // confirms the pending flip or invoke, even with a mat card focused from the last click.
    if (
      (e.key === "Enter" || e.key === " ") &&
      e.target instanceof HTMLElement &&
      e.target.closest(".choice, .views")
    )
      return;
    switch (e.key) {
      case "1":
      case "2":
      case "3":
        if (!L.views) return;
        choose(VIEWS[Number(e.key) - 1]!.id);
        break;
      case "Escape":
      case "q":
      case "Q":
        table.cancel();
        break;
      case "Tab":
      case "w":
      case "W":
        if (!table.cycleRoute() && e.key === "Tab") return;
        break;
      case "Enter":
      case " ":
        table.confirm();
        break;
      case "a":
      case "A":
        pickHand(-1);
        break;
      case "d":
      case "D":
        pickHand(1);
        break;
      case "s":
      case "S":
        if (table.prompt) table.act({ type: "skip" });
        break;
      case "z":
      case "Z":
        table.undoStep();
        break;
      case "e":
      case "E":
        // Not in the first moment of a turn: a press meant for the last turn must not end this one.
        if (performance.now() - turnBegan > 700) table.endTurn();
        break;
      case "r":
      case "R":
        // One key under the left hand: it invokes the traced path, and reverses a card being placed or flipped.
        if (table.mode.t === "invoke") table.confirm();
        else table.togglePlacement("reversed");
        break;
      case "f":
      case "F":
        // F flips: it confirms a flip being set up, and sets a card being placed face down.
        if (table.mode.t === "flip") table.confirm();
        else table.togglePlacement("down");
        break;
      case "Backspace":
        table.undoStep();
        break;
      case "?":
        howto = !howto;
        break;
      default:
        return;
    }
    e.preventDefault();
  };
</script>

<svelte:window bind:innerWidth={vw} bind:innerHeight={vh} onkeydown={onkey} />

<svelte:head>
  <!-- The table's own pencil marks as --tx-* custom properties (see lib/game/marks.ts). -->
  <svelte:element this={"style"}>{TABLE_VARS}</svelte:element>
</svelte:head>

<div class="viewport">
  {#if view}
    <div
      class={["table", { wide: L.wide, tall: !L.wide }]}
      style:width="{L.W}px"
      style:height="{L.H}px"
      style:transform="scale({L.scale})"
      onpointerdowncapture={() => table.animating && table.skipAnimation()}
      role="application"
      aria-label="Game table"
    >
      {#each [{ seat: far, box: L.far, flipped: mirror }, { seat: near, box: L.near, flipped: false }] as m (m.seat)}
        <div class="headwrap" style:left="{m.box.head.x}px" style:top="{m.box.head.y}px">
          <PlayerHead {table} seat={m.seat} width={m.box.head.w} height={m.box.head.h} compact={!L.wide} />
        </div>
        <div class="pan" bind:this={pans[m.seat === near ? "near" : "far"]} inert={L.views && camera === (m.seat === near ? "far" : "near")}>
          <!-- Your side is always the blue cloth, whichever seat you hold. -->
          <Cloth
            box={m.box.cloth}
            grid={m.box.grid}
            geo={L.geo}
            side={m.seat === near ? 0 : 1}
            active={view.active === m.seat && !winner}
            won={winner === m.seat}
          />
          <div class="matwrap" style:left="{m.box.grid.x}px" style:top="{m.box.grid.y}px">
            <Mat {table} mat={m.seat} geo={L.geo} flipped={m.flipped} {look} detail={matDetail} />
          </div>
        </div>
      {/each}

      {#if L.views}
        <div class="views" role="group" aria-label="View" style:left="{L.switcher.x}px" style:top="{L.switcher.y}px" style:width="{L.switcher.w}px" style:height="{L.switcher.h}px">
          {#each VIEWS as v, i (v.id)}
            {@const seat = v.id === "far" ? far : v.id === "near" ? near : null}
            <button
              type="button"
              class={{ on: camera === v.id, turn: !winner && seat === view.active }}
              aria-pressed={camera === v.id}
              title="{v.label} ({i + 1})"
              onclick={() => choose(v.id)}>{v.label}</button>
          {/each}
        </div>
      {/if}

      <div class="dockwrap" style:left="{L.dock.x}px" style:top="{L.dock.y}px">
        <Dock {table} width={L.dock.w} height={L.dock.h} compact={!L.wide} />
      </div>

      {#if table.seat !== null}
        <div class="handwrap" style:left="{L.hand.x}px" style:top="{L.hand.y}px">
          <Hand
            {table}
            {look}
            width={L.hand.w}
            center={L.near.col.x + L.near.col.w / 2 - L.hand.x}
            cardW={L.hand.cardW}
            cardH={L.hand.cardH}
            tuck={L.hand.tuck}
            scale={L.scale}
            detail={detailFor(L.hand.cardW * L.scale)}
          />
        </div>
      {/if}

      <button
        type="button"
        class="menubtn"
        style:left="{L.menu.x}px"
        style:top="{L.menu.y}px"
        style:width="{L.menu.w}px"
        style:height="{L.menu.h}px"
        aria-label="Menu"
        aria-expanded={drawer}
        onclick={() => (drawer = !drawer)}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d={ICONS.menu.d} /><path d={ICONS.menu.again} class="again" /></svg>
      </button>

      {#if table.myTurn && table.recap.length && table.mode.t === "idle" && !table.prompt}
        <!-- What they did on their turn, until you make your first move. Over the foot of their mat. -->
        {@const recapLines = [...table.recap].sort((x, y) => Number(y.includes(" your ")) - Number(x.includes(" your ")))}
        <ul class="recap" style:left="{L.dock.x}px" style:bottom="{L.H - L.dock.y + 2}px" style:max-width="{L.far.col.w}px" aria-live="polite">
          {#each recapLines.slice(0, recapLines.length > 4 ? 3 : 4) as line, i (i)}
            <li>{line}</li>
          {/each}
          {#if recapLines.length > 4}<li class="more">and {recapLines.length - 3} more (see the log)</li>{/if}
        </ul>
      {/if}

      {#if notice}
        <p class="notice" role="status">{notice}</p>
      {/if}

      {#if deckChoice}
        {@const cw = L.wide ? 150 : 104}
        <div class="overlay" style:left="{L.far.col.x}px" style:width="{L.near.col.x + L.near.col.w - L.far.col.x}px" style:top="{L.stage.y}px" style:height="{L.stage.h}px">
          <div class="choice">
            <div class="choice-title">{deckChoice.options.length ? "Choose a card to put in your hand" : "Nothing in your deck matches"}</div>
            <div class="choice-cards" style={cardRings(cw, cw * ratio)}>
              {#each deckChoice.options as o (o.id)}
                <button
                  type="button"
                  class="choice-card"
                  style:width="{cw}px"
                  style:height="{cw * ratio}px"
                  aria-label={getCard(o.def).name}
                  onclick={() => table.act({ type: "pickCard", card: o.id })}
                  oncontextmenu={(e) => {
                    e.preventDefault();
                    table.pin({ def: o.def, reversed: false, faceDown: false });
                  }}
                >
                  <CardFace card={getCard(o.def)} size="medium" {look} width={cw} />
                </button>
              {/each}
            </div>
            <button type="button" class="ui-btn" onclick={() => table.act({ type: "skip" })}>Skip <kbd>S</kbd></button>
          </div>
        </div>
      {/if}

      {#if table.inspected}
        {@const card = table.inspected}
        <!-- One large view per card: the next covers the last, so going from card to card never shows the table between. -->
        {#key `${card.id ?? ""}:${card.def ?? ""}:${card.over ?? ""}`}
          {@const b = inspectBox}
          {@const flies = !!card.from && !reduced}
          <div class="inspect" style:left="{b.x}px" style:top="{b.y}px" style:width="{b.w}px" in:cover|global out:uncover|global>
            <Inspect {card} {look} width={b.card} height={b.h} row={b.row} compact={!L.wide} rules={view.config} {flies} onclose={() => (table.inspect = null)} />
          </div>
          {#if flies && card.from}
            <div class="spirit" style:left="{b.x + 13}px" style:top="{b.y + (b.h - b.card * ratio) / 2}px" style:width="{b.card}px" style:height="{b.card * ratio}px" {@attach fly(card.from)}>
              <CardFace
                card={card.def && !card.faceDown ? getCard(card.def) : null}
                size="medium"
                {look}
                width={b.card}
                state={{ reversed: card.reversed, reversedView: view.config.reversed === "rotate" ? "readable" : "effect" }}
              />
            </div>
          {/if}
        {/key}
      {/if}

      {#if invoking}
        <!-- The path preview rises from the dock over the far mat; nothing else may cover it. -->
        {@const p = previewBox}
        <div class={["preview", { through: alone }]} style:left="{p.x}px" style:bottom="{p.bottom}px" style:width="{p.w}px" style:max-height="{p.max}px">
          <InvokePreview {table} size={L.wide ? 15 : 14} />
        </div>
      {/if}

      {#if drawer}
        <div class="scrim" role="presentation" onpointerdown={() => (drawer = false)}></div>
        <aside class="drawer" aria-label="Menu">
          <div class="drawer-top">
            {@render menu?.()}
            <button type="button" class="close" aria-label="Close menu" onclick={() => (drawer = false)}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d={ICONS.close.d} /><path d={ICONS.close.again} class="again" /></svg>
            </button>
          </div>
          <div class="drawer-actions">
            <button
              type="button"
              class="ui-btn"
              onclick={() => {
                drawer = false;
                howto = true;
              }}>How to play <kbd>?</kbd></button>
            <span class="turnno">Turn {view.turn}</span>
          </div>
          <div class="drawer-log">
            <Log lines={table.log} {near} size={15} />
          </div>
        </aside>
      {/if}

      {#if table.finale && winner !== null && !howto}
        <Finale
          {winner}
          seat={table.seat}
          name={winner === "draw" ? "" : table.seatName(winner)}
          work={winner === "draw" ? "" : getCard(view.players[winner].greatWork).name}
          ondone={() => (table.finale = false)}
        />
      {/if}

      {#if howto}
        <div class="modal" role="presentation" {@attach modal} onclick={(e) => e.target === e.currentTarget && (howto = false)}>
          <HowTo rules={view.config} onclose={() => (howto = false)} />
        </div>
      {/if}
    </div>
  {:else}
    <p class="loading">Shuffling…</p>
  {/if}
</div>

<style>
  .viewport {
    position: fixed;
    inset: 0;
    overflow: clip;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    /* The table is darker than the sheet around it: worked over in dark pencil, so text and cards sit on quiet ground. */
    background: var(--tx-veil) #07060d70;
  }
  .table {
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
  }
  .headwrap,
  .matwrap,
  .dockwrap {
    position: absolute;
  }
  /* One side's cloth and mat, moved as one when the view changes. No size of its own. */
  .pan {
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
  }
  .views {
    position: absolute;
    z-index: 28;
    box-sizing: border-box;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    background: var(--px-hatch-gold-light) #0c081466;
    border: 1px solid transparent;
    border-image: var(--px-edge-gold);
    border-radius: var(--radius);
  }
  .views button {
    position: relative;
    padding: 0;
    font: inherit;
    font-size: 15px;
    color: var(--ink-soft);
    background: none;
    border: 0;
    cursor: pointer;
  }
  .views button:hover {
    color: var(--ink);
    background: var(--px-hatch-gold);
  }
  .views button.on {
    color: #1a0f08;
    background: var(--px-burnish-gold) #cfaa58;
  }
  .views button:focus-visible {
    outline: 1px solid #f3dfa6;
    outline-offset: -3px;
  }
  /* Whose turn it is: a lit mark under that side's name. */
  .views button.turn::after {
    content: "";
    position: absolute;
    left: 50%;
    bottom: 2px;
    width: 18px;
    height: 3px;
    translate: -50% 0;
    border-radius: 2px;
    background: #ffd66b;
    box-shadow: 0 0 8px #ffb93b;
  }
  .views button.on.turn::after {
    background: #4a2c06;
    box-shadow: none;
  }
  .menubtn {
    position: absolute;
    z-index: 28;
    display: grid;
    place-items: center;
    padding: 0;
    color: var(--ink);
    background: var(--px-hatch-gold-light) #0c081466;
    border: 1px solid transparent;
    border-image: var(--px-edge-gold);
    border-radius: var(--radius);
    cursor: pointer;
  }
  .menubtn:hover {
    background-image: var(--px-hatch-gold);
    border-image: var(--px-edge-gold-strong);
  }
  .menubtn:focus-visible {
    outline: none;
    border-image: var(--px-edge-gold-keys);
  }
  .menubtn svg,
  .close svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linecap: round;
  }
  .again {
    stroke-width: 0.9;
    opacity: 0.5;
  }
  /* What they did, on a scrap of their own oxblood paper. */
  .recap {
    position: absolute;
    z-index: 29;
    margin: 0;
    padding: 8px 14px 8px 12px;
    list-style: none;
    font-size: 15px;
    line-height: 1.35;
    color: #f6ded6;
    background: var(--px-tooth), var(--tx-paper-oxblood), #1c0a12;
    border: 1px solid transparent;
    border-image: var(--tx-edge-salmon);
    border-radius: var(--radius);
    pointer-events: none;
    /* It covers the foot of a mat, so it does not stay: read, then gone (the log keeps it). */
    animation:
      recap 300ms cubic-bezier(0.2, 0.8, 0.2, 1),
      recap-out 600ms ease-in 7s forwards;
  }
  @keyframes recap-out {
    to {
      opacity: 0;
    }
  }
  .recap li {
    padding-left: 16px;
    position: relative;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .recap li::before {
    content: "";
    position: absolute;
    left: -1px;
    top: calc(0.675em - 5px);
    width: 11px;
    height: 11px;
    background: #e0857a;
    mask: var(--tx-lozenge) center / contain no-repeat;
  }
  .recap .more {
    color: var(--ink-soft);
  }
  .recap .more::before {
    display: none;
  }
  @keyframes recap {
    from {
      opacity: 0;
      translate: 0 8px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .recap {
      animation: none;
    }
  }
  .notice {
    position: absolute;
    left: 50%;
    top: 10px;
    translate: -50% 0;
    z-index: 70;
    margin: 0;
    padding: 5px 15px;
    font-size: 15px;
    color: #1a0f08;
    background: var(--px-burnish-gold) #cfaa58;
    border: 1px solid transparent;
    border-image: var(--px-edge-gilt);
    border-radius: var(--radius);
  }
  /* The table behind the menu is worked over in dark pencil. */
  .scrim {
    position: absolute;
    inset: 0;
    z-index: 74;
    background: var(--tx-veil) #05040a66;
  }
  .drawer {
    position: absolute;
    right: 0;
    top: 0;
    bottom: 0;
    width: min(380px, 100%);
    z-index: 75;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 12px 14px 12px 20px;
    background: var(--tx-panel-indigo), #0c091a;
    animation: slide 200ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  /* Its edge: a ruled gold line down the left, gone over twice. */
  .drawer::before {
    content: "";
    position: absolute;
    left: -3px;
    top: 0;
    bottom: 0;
    width: 8px;
    background:
      var(--px-rule-v-gilt) 0 0 / 6px auto repeat-y,
      var(--px-rule-v) 3px 40px / 6px auto repeat-y;
    pointer-events: none;
  }
  @keyframes slide {
    from {
      translate: 40px 0;
      opacity: 0;
    }
  }
  .drawer-top {
    display: flex;
    align-items: center;
    gap: 16px;
    height: 36px;
    flex: none;
    font-size: 15px;
    white-space: nowrap;
  }
  .close {
    margin-left: auto;
    order: 20;
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 0;
    color: var(--ink);
    background: none;
    border: 0;
    border-radius: var(--radius);
    cursor: pointer;
  }
  .close:hover {
    background: var(--px-hatch-gold-light);
  }
  .drawer-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex: none;
  }
  .turnno {
    font-size: 15px;
    color: var(--ink-soft);
    font-variant-numeric: tabular-nums;
  }
  kbd {
    font: inherit;
    font-size: 13px;
    opacity: 0.6;
  }
  .drawer-log {
    flex: 1;
    min-height: 0;
    border-top: 1px solid transparent;
    border-image: var(--px-rule-t);
    padding-top: 10px;
  }
  /* Above the mats: a lifted hand card rises over the bottom of yours. */
  .handwrap {
    position: absolute;
    z-index: 27;
  }
  /* The mats behind the deck search are worked over in dark pencil (it takes no clicks: the table under it works as before). */
  .overlay {
    position: absolute;
    display: grid;
    place-items: center;
    z-index: 30;
    pointer-events: none;
    background: var(--tx-veil) #05040a80;
  }
  .choice {
    pointer-events: auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    padding: 22px 28px;
    background: var(--tx-panel-aubergine), #130b1c;
    border: 1px solid transparent;
    border-image: var(--px-frame-gold);
    border-radius: var(--radius);
  }
  .choice-title {
    font-family: var(--font-serif);
    font-size: 26px;
    color: #f4ead4;
  }
  .choice-cards {
    display: flex;
    gap: 14px;
    flex-wrap: wrap;
    justify-content: center;
    max-width: 1000px;
  }
  .choice-card {
    position: relative;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    border-radius: 7px;
    transition: transform 150ms;
  }
  .choice-card::after {
    content: "";
    position: absolute;
    inset: -9px;
    background: var(--r-accent-glow) center / 100% 100% no-repeat;
    opacity: 0;
    pointer-events: none;
  }
  .choice-card:hover {
    transform: translateY(-6px);
  }
  .choice-card:hover::after {
    opacity: 1;
  }
  .inspect {
    position: absolute;
    z-index: 60;
    pointer-events: none;
  }
  /* The card on its way to the large view: lit from within, never in the way of the pointer. */
  .spirit {
    position: absolute;
    z-index: 61;
    opacity: 0;
    pointer-events: none;
    will-change: transform, opacity;
    filter: brightness(1.22) saturate(1.15) drop-shadow(0 0 14px #9fd0ffcc);
  }
  .preview {
    position: absolute;
    z-index: 62;
    box-sizing: border-box;
    padding: 12px 16px;
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: #d8b66a44 transparent;
    border-radius: var(--radius);
    background: var(--tx-panel-indigo), #0b0818;
    border: 1px solid transparent;
    border-image: var(--px-frame-gold);
  }
  /* Over your own mat it takes no clicks: the cards under it are still there to trace through. */
  .preview.through {
    pointer-events: none;
    opacity: 0.94;
  }
  .modal {
    position: absolute;
    inset: 0;
    z-index: 80;
    display: grid;
    /* One track the size of the table, so the dialog's max sizes resolve against it. */
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    place-items: center;
    background: var(--tx-veil) #000000a0;
  }
  .loading {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: var(--ink-dim);
    font-size: 24px;
    font-family: var(--font-serif);
  }
</style>
