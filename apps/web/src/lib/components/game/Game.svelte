<!--
  The table. Laid out once per window and mat size (see `tableLayout`), then scaled to the
  window, so nothing scrolls and nothing reflows as the game changes. The mats take the whole
  width; the log, rules and room controls live in a corner menu that opens over the table.
-->
<script lang="ts">
  import { type Snippet, onMount, tick, untrack } from "svelte";
  import { getCard, heuristicBot, type Seat } from "@asterism/game";
  import CardFace, { warmPainting } from "@asterism/card-art/CardFace.svelte";
  import { modal } from "#lib/ui/modal.ts";
  import Seg from "#lib/ui/Seg.svelte";
  import ActionBox from "./ActionBox.svelte";
  import Altar from "./Altar.svelte";
  import Cloth from "./Cloth.svelte";
  import Dock from "./Dock.svelte";
  import Finale from "./Finale.svelte";
  import Flights from "./Flights.svelte";
  import Hand from "./Hand.svelte";
  import Help from "./Help.svelte";
  import Inspect from "./Inspect.svelte";
  import InvokePreview from "./InvokePreview.svelte";
  import Log from "./Log.svelte";
  import Mat from "./Mat.svelte";
  import Opening from "./Opening.svelte";
  import Particles from "./Particles.svelte";
  import Peek from "./Peek.svelte";
  import PlayerHead from "./PlayerHead.svelte";
  import SettingsPanel from "./SettingsPanel.svelte";
  import { Table, touch } from "#lib/game/table.svelte.ts";
  import { AUTO_END_MS, Helm } from "#lib/game/helm.svelte.ts";
  import { HUD_VARS } from "#lib/game/hud.ts";
  import { peekBox } from "#lib/game/peek.ts";
  import { connectSound } from "#lib/game/sound.ts";
  import { settings } from "#lib/game/settings.svelte.ts";
  import { cellBox } from "#lib/game/geo.ts";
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
  const helm = new Helm(table);
  onMount(() => {
    const silence = connectSound(table.cues);
    return () => {
      silence();
      helm.destroy();
      table.destroy();
    };
  });

  // Test hook for the browser play-through scripts: what would a decent player do now? Dev
  // builds always; production only when a test run sets localStorage["asterism:hook"].
  if (import.meta.env.DEV || localStorage.getItem("asterism:hook") === "1")
    Reflect.set(window, "__asterism", {
      table,
      hint: () => (table.shown && table.legal.length ? heuristicBot(table.shown, table.legal, Date.now() & 0xffff) : null),
    });

  let vw = $state(1280);
  let vh = $state(720);

  let help = $state(false);
  /** The corner menu: settings, log, leave. */
  let drawer = $state(false);
  let page = $state<"log" | "settings">("log");
  const PAGES = [
    { value: "log", label: "Log" },
    { value: "settings", label: "Settings" },
  ] as const;
  const mirror = loadMirror();

  let view = $derived(table.shown);
  let near = $derived(table.bottom);
  let far = $derived<Seat>(near === 0 ? 1 : 0);
  let ratio = $derived(ratioOf(look));
  let winner = $derived(view?.winner ?? null);

  // The view is a new object after every move; these are not, so a move never lays the table out again.
  let cols = $derived(view?.config.cols ?? 8);
  let rows = $derived(view?.config.rows ?? 4);

  // -- The camera ---------------------------------------------------------------------------

  /** Which mats the table shows: theirs alone, both small, or yours alone. Spectators start on both. */
  // svelte-ignore state_referenced_locally
  let camera = $state<TableView>(session.seat === null ? "both" : "near");
  /** The view you chose: where the camera comes back to. */
  // svelte-ignore state_referenced_locally
  let home = $state<TableView>(session.seat === null ? "both" : "near");
  /** You chose a view during their turn: it is left alone until the turn is over. */
  let held = $state(false);
  let L = $derived(tableLayout({ vw, vh, cols, rows, ratio, view: camera }));
  /** One mat fills the stage. */
  let alone = $derived(L.views && camera !== "both");

  const VIEWS = [
    { id: "far", label: "Theirs" },
    { id: "both", label: "Both" },
    { id: "near", label: "Yours" },
  ] as const;
  const TRAVEL_MS = 340;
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
    if (settings.reduced) return;
    const k = before.w / L.geo.w;
    for (const side of ["far", "near"] as const) {
      const a = before[side];
      const b = L[side].cloth;
      const dx = a.x + a.w / 2 - (b.x + b.w / 2) * k;
      const dy = a.y + a.h / 2 - (b.y + b.h / 2) * k;
      pans[side]?.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${k})` }, { transform: "none" }], {
        duration: TRAVEL_MS * (settings.pace || 0.6),
        easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      });
    }
  };
  const choose = (to: TableView) => {
    // During their turn it is a look around: your own view waits for your turn.
    held = table.seat !== null && !table.myTurn && winner === null;
    if (!held) home = to;
    void moveTo(to);
  };

  // Before the table plays something, it asks to have it in view.
  table.camera = (mats) => {
    if (!L.views || table.seat === null || mats.size === 0) return 0;
    const side = mats.size > 1 ? "both" : mats.has(near) ? "near" : "far";
    const over = table.shown?.winner !== null;
    // The mat that won fills the stage. Otherwise cause and effect belong in one picture.
    if (over ? camera === side : held || !settings.now.follow || camera === "both" || camera === side) return 0;
    void moveTo(over ? side : "both");
    return settings.reduced ? 60 : TRAVEL_MS;
  };
  // Only who is to move, not every new view: a choice holds until the turn passes.
  let mover = $derived(view?.active);
  $effect(() => {
    void mover;
    held = false;
  });

  /** The mats the game needs you to click on now: a prompt's targets, or your own while placing. */
  let wanted = $derived.by((): TableView | null => {
    if (!view || table.animating) return null;
    const ids = table.promptCards;
    // An upright card may also go face down onto their mat: allowed, but no reason to leave yours
    // unless a play there is waiting (Cairn).
    const m = table.mode;
    const own = m.t === "play" && m.placement !== "down" && !view.players[near].hexPlays ? table.playSpots.filter((s) => s.mat === near) : [];
    const spots = [...table.promptSpots, ...(own.length ? own : table.playSpots)];
    const has = (seat: Seat) => spots.some((s) => s.mat === seat) || view.mats[seat].some((s) => s && ids.has(s.id));
    const [f, n] = [has(far), has(near)];
    // In the middle of an invoke the path stays in the picture with what it reaches.
    if (f || n) return f && (n || view.resolving) ? "both" : f ? "far" : "near";
    // Flipping and tracing are done on your own.
    return m.t === "invoke" || m.t === "flip" ? "near" : null;
  });
  $effect(() => {
    const want = wanted;
    // A window turned from tall to wide gets its views back: look again.
    if (!L.views || !want) return;
    untrack(() => {
      if (camera === "both" || want === camera) return;
      // A prompt sends you back afterwards; a card you chose to play leaves you on your mat.
      if (!table.prompt && want === "near") home = want;
      void moveTo(want);
    });
  });
  // Nothing plays and nothing is asked: their turn is watched from above, yours from where you chose.
  $effect(() => {
    if (!L.views || !view || view.winner !== null || table.seat === null || table.animating || wanted) return;
    // An invoke that waits on a choice is not over: one move out, and one back when it is.
    if (view.resolving) return;
    if (held) return;
    const to = table.myTurn || !settings.now.follow ? home : "both";
    if (to === camera) return;
    const t = setTimeout(() => void moveTo(to), table.myTurn && view.turn > 1 ? 450 : 0);
    return () => clearTimeout(t);
  });

  // -- Where things open --------------------------------------------------------------------

  /** A pinned card: its whole text over the half of the stage it did not come from. */
  let inspectBox = $derived.by(() => {
    if (!L.wide) {
      const w = Math.min(400, L.W - 16);
      const h = Math.min(L.H - 16, Math.max(L.far.cloth.h + 80, 400));
      return { x: (L.W - w) / 2, y: table.inspect?.over === far && L.H > h * 2 ? L.H - 8 - h : 8, w, h, card: Math.min(w * 0.42, (h - 28) / ratio) };
    }
    const i = table.inspect;
    // On the half of the stage its card is not in.
    const at = view && i?.id && i.over !== undefined ? view.mats[i.over].findIndex((s) => s?.id === i.id) : -1;
    const col = i?.over === far && mirror ? cols - 1 - (at % cols) : at % cols;
    const right = at >= 0 && alone ? col < cols / 2 : i?.over !== near;
    const { y, h } = L.short ? { y: 6, h: L.H - 12 } : L.stage;
    const card = Math.min(L.W * 0.3, (h - 24) / ratio, (L.stage.w - 12) / 2 - 302);
    const w = Math.min((L.stage.w - 12) / 2, card + 330);
    return { x: right ? L.stage.x + L.stage.w - w : L.stage.x, y, w, h, card };
  });
  let peek = $derived(
    table.inspected && !table.inspected.pinned && view
      ? peekBox({ L, card: table.inspected, view, near, ratio, mirror })
      : null,
  );
  /**
   * The width a card is drawn at on screen decides how much it shows: the medium face (name and
   * effect text) from 100px, below that the text-free tiny face with a name plate.
   */
  const detailFor = (px: number) => (px >= 100 ? ("medium" as const) : ("tiny" as const));
  /** Both mats at once are an overview: condensed cards, whatever their size. Hover one to read it. */
  let matDetail = $derived.by(() => {
    if (!L.views) return detailFor(L.geo.w * L.scale);
    return camera === "both" ? ("tiny" as const) : detailFor(L.geo.w * L.scale);
  });
  let previewH = $state(0);
  /** The corner the path preview is in now. Not state: only read to stay there. */
  let corner: string | null = null;
  /**
   * Where the path preview opens: over their mat, or in the corner of yours where it hides the
   * least of the path, then of the constellation. It stays put until another corner is better.
   */
  let previewBox = $derived.by(() => {
    const m = table.mode;
    if (!alone || !view || m.t !== "invoke") {
      corner = null;
      const { x, y, w, h } = L.far.cloth;
      return { x, w, top: null, bottom: L.H - y - h, max: h };
    }
    // Beside the mat, where there is room for it.
    const bare = L.near.cloth.x - L.stage.x;
    const w = bare >= 200 ? Math.min(300, bare) : Math.min(300, L.stage.w / 3);
    const h = Math.max(previewH, 90);
    const path = new Set(table.shownPath);
    const kin = new Set(table.invokeGroup?.cards ?? []);
    const boxes = view.mats[near].flatMap((s, i) => {
      if (!s || !kin.has(s.id)) return [];
      const b = cellBox(L.geo, { x: i % cols, y: Math.floor(i / cols) });
      return [{ x: L.near.grid.x + b.x, y: L.near.grid.y + b.y, on: path.has(s.id) }];
    });
    const places = (["right bottom", "left bottom", "right top", "left top"] as const).map((id) => {
      const x = id.startsWith("left") ? L.stage.x : L.stage.x + L.stage.w - w;
      const y = id.endsWith("top") ? L.stage.y : L.stage.y + L.stage.h - h;
      const hid = boxes.filter((b) => b.x < x + w && b.x + L.geo.w > x && b.y - 16 < y + h && b.y + L.geo.h > y);
      const cost = hid.filter((b) => b.on).length * 100 + hid.length;
      return { id, x, cost };
    });
    const best = places.reduce((a, b) => (b.cost < a.cost || (b.cost === a.cost && b.id === corner) ? b : a));
    // Hiding one more card of the rest of the constellation is not worth a jump.
    const here = places.find((p) => p.id === corner);
    const at = here && here.cost - best.cost < 100 ? here : best;
    corner = at.id;
    const foot = L.H - L.stage.y - L.stage.h;
    return { x: at.x, w, ...(at.id.endsWith("top") ? { top: L.stage.y, bottom: null } : { top: null, bottom: foot }), max: L.stage.h };
  });
  /** The newest step, and what it brings, is always in view. */
  const toEnd = (node: HTMLElement) => {
    void table.shownPath;
    void previewH;
    void tick().then(() => (node.scrollTop = node.scrollHeight));
  };

  /** Your opening hand is laid out to be read, once, before your first move. */
  let opening = $derived(table.canMulligan && !helm.kept && !table.animating && winner === null);
  $effect(() => {
    if (!table.canMulligan) helm.kept = false;
  });
  /** The hand comes up whole when you must choose from it, and into the bare cloth of the two-mat view. */
  let lift = $derived(
    table.mode.t === "offer" || table.handPrompt.size > 0 ? L.hand.tuck : camera === "both" ? L.hand.rise : 0,
  );
  let altarW = $derived(L.wide ? 112 : 88);

  // -- The end of a turn --------------------------------------------------------------------

  /** You touched the table while the turn was about to end itself: it waits for you now. */
  let stay = $state(false);
  $effect(() => {
    if (!table.myTurn || !table.outOfMoves) stay = false;
  });
  $effect(() => {
    if (!settings.now.autoEnd || session.autoEnd === false || stay) return;
    if (!table.outOfMoves || table.animating || table.finale || table.mode.t !== "idle") return;
    helm.ending = true;
    const t = setTimeout(() => table.endTurn(), AUTO_END_MS);
    return () => {
      helm.ending = false;
      clearTimeout(t);
    };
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

  let deckChoice = $derived(table.prompt?.type === "chooseDeckCard" && !table.animating ? table.prompt : null);

  // -- Pointer ------------------------------------------------------------------------------

  /** Things over the table that work whatever it is doing. */
  const CHROME = ".views, .menubtn, .drawer, .scrim, .modal, .finale, .inspect, .choice, .opening";
  /** This press was used up when it went down: its release and click are not for the board. */
  let swallow = false;
  const ondown = (e: PointerEvent) => {
    swallow = false;
    if (helm.ending) stay = true;
    if (e.button !== 0 || (e.target instanceof Element && e.target.closest(CHROME))) return;
    if (table.press()) swallow = true;
    else if (table.inspect?.pinned) {
      table.inspect = null;
      swallow = true;
    }
    if (swallow) e.stopPropagation();
  };
  const onafter = (e: MouseEvent) => {
    // A click made with the keyboard is a press of its own.
    if (!swallow || (e.type === "click" && e.detail === 0)) return;
    if (e.type === "click") swallow = false;
    e.stopPropagation();
    e.preventDefault();
  };
  /** Right-click: a card answers it itself; anywhere else it is one step back. */
  const oncontext = (e: MouseEvent) => {
    if (e.defaultPrevented) return;
    e.preventDefault();
    if (!(e.target instanceof Element && e.target.closest(CHROME))) table.back();
  };
  const onwheel = (e: WheelEvent) => {
    if (e.target instanceof Element && e.target.closest(`${CHROME}, .preview`)) return;
    if (table.wheel(e.deltaY)) e.preventDefault();
  };

  // -- Keys ---------------------------------------------------------------------------------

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

  const ARROWS: Record<string, readonly [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };

  /** False when the key means nothing here. */
  const press = (key: string, shift: boolean): boolean => {
    const arrow = ARROWS[key];
    if (arrow) return (table.moveCursor(...arrow), true);
    switch (key) {
      case "1":
      case "2":
      case "3":
        if (!L.views) return false;
        choose(VIEWS[Number(key) - 1]!.id);
        return true;
      case "Escape":
      case "q":
        table.cancel();
        return true;
      case "Tab":
      case "w":
        return table.cycleRoute() || key !== "Tab";
      case "Enter":
      case " ":
        if (!table.press()) table.confirm(true);
        return true;
      case "a":
        pickHand(-1);
        return true;
      case "d":
        pickHand(1);
        return true;
      case "s":
        if (shift) table.skipRest();
        else if (table.prompt) table.act({ type: "skip" });
        return true;
      case "z":
      case "Backspace":
        table.undoStep();
        return true;
      case "e":
        // Not in the first moment of a turn: a press meant for the last turn must not end this one.
        if (performance.now() - turnBegan > 700) helm.endTurn();
        return true;
      case "r":
        // One key under the left hand: it goes ahead with a path or an offering, and turns a card being placed or flipped.
        if (table.mode.t === "invoke" || table.mode.t === "offer") table.confirm();
        else table.togglePlacement("reversed");
        return true;
      case "f":
        // F flips: it confirms a flip being set up, and sets a card being placed face down.
        if (table.mode.t === "flip") table.confirm();
        else table.togglePlacement("down");
        return true;
      case "o":
        helm.offer();
        return true;
      case "h":
        void helm.hint();
        return true;
      default:
        return false;
    }
  };

  const onkey = (e: KeyboardEvent) => {
    if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (helm.ending) stay = true;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    // Held down, a key means its first press only, unless it moves along something.
    if (e.repeat && !ARROWS[key] && key !== "a" && key !== "d") return;
    if (key === "m") return settings.set({ muted: !settings.now.muted });
    // A dialog is open: only its own keys work, never a game action behind it.
    if (help || table.finale || drawer) {
      if (key === "Escape" || (key === "?" && help)) {
        if (help) help = false;
        else if (table.finale) table.finale = false;
        else drawer = false;
        e.preventDefault();
      }
      return;
    }
    if (key === "?") {
      help = true;
      return e.preventDefault();
    }
    // Enter on a button reached with the keyboard presses that button. Anywhere else it goes
    // ahead with what is being built, even with a mat card focused from the last click.
    if (
      (key === "Enter" || key === " ") &&
      e.target instanceof HTMLElement &&
      (e.target.closest(".choice, .views") || e.target.matches("button:focus-visible:not([data-card])"))
    )
      return;
    if (opening && !table.inspect?.pinned) {
      if (key === "r") table.mulligan();
      else if (key === "Enter" || key === " " || key === "Escape") helm.kept = true;
      else return;
      return e.preventDefault();
    }
    if (press(key, e.shiftKey)) e.preventDefault();
  };

  /** The opening hand is a dialog, but the corner menu beside it still answers. */
  const openingModal = (node: HTMLElement) => {
    const close = modal(node);
    const button = node.parentElement?.querySelector<HTMLElement>(".menubtn");
    if (button) button.inert = false;
    return close;
  };
</script>

<svelte:window bind:innerWidth={vw} bind:innerHeight={vh} onkeydown={onkey} />

<svelte:head>
  <!-- The table's own pencil marks as --tx-* and --hx-* custom properties (see lib/game/marks.ts and hud.ts). -->
  <svelte:element this={"style"}>{TABLE_VARS}{HUD_VARS}</svelte:element>
</svelte:head>

<div class="viewport">
  {#if view}
    <div
      class={["table", { wide: L.wide, tall: !L.wide }]}
      style:width="{L.W}px"
      style:height="{L.H}px"
      style:transform="scale({L.scale})"
      onpointerdowncapture={ondown}
      onpointerupcapture={onafter}
      onclickcapture={onafter}
      oncontextmenu={oncontext}
      {onwheel}
      role="application"
      aria-label="Game table"
    >
      {#each [{ seat: far, box: L.far, flipped: mirror }, { seat: near, box: L.near, flipped: false }] as m (m.seat)}
        <div class="headwrap" style:left="{m.box.head.x}px" style:top="{m.box.head.y}px">
          <PlayerHead {table} seat={m.seat} width={m.box.head.w} height={m.box.head.h} compact={!L.wide} short={L.short} mirrored={L.wide && m.seat === near} />
        </div>
        <div class="pan" bind:this={pans[m.seat === near ? "near" : "far"]} inert={L.views && camera === (m.seat === near ? "far" : "near")}>
          <!-- Your side is always the blue cloth, whichever seat you hold. -->
          <Cloth
            box={m.box.cloth}
            grid={m.box.grid}
            geo={L.geo}
            side={m.seat === near ? 0 : 1}
            active={view.active === m.seat && winner === null}
            won={winner === m.seat}
          />
          <div class="matwrap" style:left="{m.box.grid.x}px" style:top="{m.box.grid.y}px">
            <Mat {table} mat={m.seat} geo={L.geo} flipped={m.flipped} {look} detail={matDetail} scale={L.scale} />
          </div>
        </div>
      {/each}

      {#if L.views}
        <div class="views" role="group" aria-label="View" style:left="{L.switcher.x}px" style:top="{L.switcher.y}px" style:width="{L.switcher.w}px" style:height="{L.switcher.h}px">
          {#each VIEWS as v, i (v.id)}
            {@const seat = v.id === "far" ? far : v.id === "near" ? near : null}
            <button
              type="button"
              class={{ on: camera === v.id, turn: winner === null && seat === view.active }}
              aria-pressed={camera === v.id}
              title="{v.label} ({i + 1})"
              onclick={() => choose(v.id)}>{v.label}</button>
          {/each}
        </div>
      {/if}

      <div class="shelf" style:top="{L.shelf.y}px" style:height="{L.shelf.h}px"></div>

      <div class="dockwrap" style:left="{L.dock.x}px" style:top="{L.dock.y}px">
        <Dock {table} {helm} width={L.dock.w} height={L.dock.h} compact={!L.wide} short={L.short} />
      </div>
      <ActionBox {helm} main={L.act.main} side={L.act.side} compact={!L.wide} />

      {#if table.seat !== null}
        <div class="handwrap" style:left="{L.hand.x}px" style:top="{L.hand.y}px">
          <Hand {table} {look} box={L.hand} W={L.W} scale={L.scale} {lift} brief={L.views && camera === "both"} detail={detailFor(L.hand.cardW * L.scale)} />
        </div>
      {/if}

      {#if table.mode.t === "offer"}
        <div class="altarwrap" style:left="{L.wide ? L.hand.x + L.hand.w / 2 : L.W / 2}px" style:bottom="{L.H - (L.wide ? L.hand.y - lift - 12 : L.near.head.y - 6)}px">
          <Altar {table} {look} cardW={altarW} {ratio} />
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

      {#if notice}
        <p class="notice" role="status">{notice}</p>
      {/if}

      {#if deckChoice}
        {@const cw = L.wide ? 150 : 104}
        <div class="overlay" style:left="0" style:width="{L.W}px" style:top="{L.stage.y}px" style:height="{L.stage.h}px">
          <div class="choice">
            <div class="choice-title">
              {deckChoice.options.length ? "Choose a card to put in your hand" : `Nothing in your ${deckChoice.from === "void" ? "void" : "deck"} matches`}
            </div>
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
          </div>
        </div>
      {/if}

      {#if opening}
        <div class="overlay opened" {@attach openingModal} style:left="0" style:width="{L.W}px" style:top="{L.wide ? L.stage.y : 0}px" style:height="{L.wide ? L.H - L.stage.y : L.H}px">
          <Opening {table} {look} width={L.W} height={L.wide ? L.H - L.stage.y : L.H} {ratio} onkeep={() => (helm.kept = true)} />
        </div>
      {/if}

      {#if table.inspected?.pinned}
        {@const card = table.inspected}
        {@const b = inspectBox}
        {#key `${card.id ?? ""}:${card.def ?? ""}`}
          <div class="inspect" style:left="{b.x}px" style:top="{b.y}px" style:width="{b.w}px">
            <Inspect {card} {look} width={b.card} height={b.h} row compact={!L.wide} rules={view.config} onclose={() => (table.inspect = null)} />
          </div>
        {/key}
      {:else if table.inspected && peek}
        {#key `${table.inspected.id ?? ""}:${table.inspected.def ?? ""}`}
          <Peek card={table.inspected} box={peek} {look} {ratio} rules={view.config} />
        {/key}
      {/if}

      {#if table.mode.t === "invoke"}
        <!-- The path preview rises from the shelf beside the path; nothing else may cover it. -->
        {@const p = previewBox}
        <div
          class={["preview", { through: alone }]}
          bind:offsetHeight={previewH}
          {@attach toEnd}
          style:left="{p.x}px"
          style:top={p.top === null ? null : `${p.top}px`}
          style:bottom={p.bottom === null ? null : `${p.bottom}px`}
          style:width="{p.w}px"
          style:max-height="{p.max}px"
        >
          <InvokePreview {table} size={L.wide ? 15 : 14} />
        </div>
      {/if}

      {#if drawer}
        <div class="behind" {@attach modal}>
          <div class="scrim" role="presentation" onpointerdown={() => (drawer = false)}></div>
          <div class="drawer" role="dialog" aria-modal="true" aria-label="Menu" tabindex="-1">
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
                  help = true;
                }}>How to play{#if !touch}<kbd>?</kbd>{/if}</button>
              <span class="turnno">Turn {Math.ceil(view.turn / 2)}</span>
            </div>
            <div class="pages"><Seg label="Page" size="sm" options={PAGES} value={page} onchange={(p) => (page = p)} /></div>
            <div class="drawer-page">
              {#if page === "log"}
                <Log lines={table.log} {near} size={15} />
              {:else}
                <SettingsPanel />
              {/if}
            </div>
          </div>
        </div>
      {/if}

      {#if table.finale && winner !== null && !help}
        <Finale {table} {look} {ratio} width={L.W} height={L.H} compact={!L.wide} ondone={() => (table.finale = false)} />
      {/if}

      {#if help}
        <div class="modal" role="presentation" {@attach modal} onclick={(e) => e.target === e.currentTarget && (help = false)}>
          <Help {view} {touch} onclose={() => (help = false)} />
        </div>
      {/if}
    </div>

    <!-- Drawn in window pixels, over the scaled table. -->
    <Flights {table} />
    <Particles {table} />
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
  .dockwrap {
    z-index: 28;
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
  /* The board under everything you hold and press. */
  .shelf {
    position: absolute;
    left: 0;
    width: 100%;
    z-index: 25;
    background: var(--hx-shelf), #120b20;
  }
  .shelf::before {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    top: -3px;
    height: 8px;
    background: var(--hx-rule);
  }
  .altarwrap {
    position: absolute;
    z-index: 29;
    translate: -50% 0;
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
  .behind {
    position: absolute;
    inset: 0;
    z-index: 74;
  }
  .drawer {
    outline: none;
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
  .pages {
    flex: none;
    --seg-cols: minmax(0, 1fr);
  }
  .drawer-page {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: #d8b66a33 transparent;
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
  .opened {
    z-index: 45;
    pointer-events: auto;
    background: var(--tx-veil) #05040ad0;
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
