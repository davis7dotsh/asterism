<!--
  One player's mat: cells, cards and the light between them. Links are bands of light in their
  constellation's own colour, brighter the larger it is; making one strikes a match. What stays
  is read from the table's state; what passes (a landing, an effect, a ward breaking) answers the
  table's cues. All in mat pixels; with the mirror option the opponent's mat is turned 180° as a
  whole, so it reads as across a table.
-->
<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { SvelteMap } from "svelte/reactivity";
  import { cap, terms } from "#lib/terms.svelte.ts";
  import {
    type CardId,
    type Cell,
    type EffectKind,
    type Seat,
    type Slot,
    constellations,
    getCard,
    indexCell,
  } from "@asterism/game";
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import type { Cue } from "#lib/game/cues.ts";
  import { type Table, flightFrom } from "#lib/game/table.svelte.ts";
  import { KIND_COLOR, type Geo, cellBox, cellCenter } from "#lib/game/geo.ts";
  import type { LookConfig } from "#lib/look.ts";
  import { FOCUS, cardRings, castShadow, seedOf, sightLine } from "#lib/game/marks.ts";
  import { settings } from "#lib/game/settings.svelte.ts";
  import {
    STAR,
    STAR_COLORS,
    brightness,
    flow,
    linesOf,
    linksOf,
    pairKey,
    sightsFrom,
    starColors,
    wallsOf,
  } from "#lib/game/sky.ts";
  import { rng } from "#lib/theme/pencil.ts";
  import MatCard from "./MatCard.svelte";
  import MatFx, { type Moment, type Seg } from "./MatFx.svelte";

  let {
    table,
    mat,
    geo,
    flipped,
    look,
    detail = "tiny",
    scale = 1,
  }: {
    table: Table;
    mat: Seat;
    geo: Geo;
    flipped: boolean;
    look: LookConfig;
    /** Card detail: `medium` draws names and text once cards are big enough to read. */
    detail?: "tiny" | "medium";
    /** Window pixels to one of the mat's. */
    scale?: number;
  } = $props();

  let view = $derived(table.shown!);
  let config = $derived(view.config);
  /** Reversed cards stay upright so they can be read: ports drawn where they now work. */
  let turned = $derived(config.reversed === "rotate" ? ("readable" as const) : ("effect" as const));
  let mine = $derived(mat === table.seat);
  /** Spent only matters on its owner's turn: the other mat never looks spent. */
  let showSpent = $derived(view.active === mat && view.winner === null);
  let ghost = $derived(table.ghost?.mat === mat ? table.ghost : null);
  /** Board used for lines and groups: the hypothetical one while a play is hovered. */
  let board = $derived(ghost ?? view);
  let reduced = $derived(settings.reduced);
  /** Light and marks are drawn for a card of 105px; other sizes scale them a little. */
  let unit = $derived(Math.min(1.25, Math.max(0.72, geo.w / 105)));

  let cells = $derived(
    Array.from({ length: config.cols * config.rows }, (_, i) => indexCell(config, i)),
  );
  let slots = $derived(
    view.mats[mat].flatMap((slot, i) => (slot ? [{ slot, cell: indexCell(config, i) }] : [])),
  );
  let where = $derived(new Map(slots.map((s) => [s.slot.id, s.cell])));

  // ---------------------------------------------------------------------------
  // Constellations and their light
  // ---------------------------------------------------------------------------

  let groups = $derived(constellations(board, mat));
  let groupOf = $derived(new Map(groups.flatMap((g, i) => g.cards.map((c) => [c, i] as const))));
  /** The colour each card's constellation had on the board as it last stood. Not state: only read to stay the same. */
  let colorWas = new Map<CardId, number>();
  let colors = $derived(starColors(groups, colorWas));
  $effect(() => {
    if (ghost) return;
    colorWas = new Map(groups.flatMap((g, i) => {
      const c = colors.get(i);
      return c === undefined ? [] : g.cards.map((id) => [id, c] as const);
    }));
  });
  const colorAt = (group: number | null | undefined) => {
    const c = group === null || group === undefined ? undefined : colors.get(group);
    return c === undefined ? null : STAR_COLORS[c]!;
  };

  /** Constellation highlighted by hover or by the invoke being built. */
  let focusGroup = $derived.by(() => {
    const m = table.mode;
    const id = m.t === "invoke" ? m.path[0] : table.hoverCard;
    return id !== undefined && id !== null ? groupOf.get(id) ?? null : null;
  });

  let isSpent = $derived((slot: Slot) => showSpent && table.looksSpent(slot));
  let spentIds = $derived(new Set(slots.flatMap((s) => (isSpent(s.slot) ? [s.slot.id] : []))));

  let lines = $derived(
    linesOf(board, mat, geo, ghost ? view : null).map((l) => {
      const group = groupOf.get(l.from) ?? null;
      return {
        ...l,
        group,
        color: l.state === "lost" ? null : colorAt(group),
        bright: group === null ? 0 : brightness(groups[group]!.cards.length),
        spent: spentIds.has(l.from) && (l.to === null || spentIds.has(l.to)),
        // Drawn by hand once, from its key: it does not redraw itself as the game goes on. Light is pulled taut.
        ...sightLine(l.key, l.a.x, l.a.y, l.b.x, l.b.y, l.state === "link" || l.state === "new" ? 0.6 : 1.5),
      };
    }),
  );
  let links = $derived(lines.filter((l) => l.state === "link" || l.state === "new"));

  /** The light each constellation throws on the cloth along its links. */
  let auras = $derived.by(() => {
    const at = (id: CardId | null) => {
      const c = id === null ? undefined : (where.get(id) ?? (ghost ? table.pendingPlay?.cell : undefined));
      return c ? cellCenter(geo, c) : null;
    };
    const paths = new Map<number, { d: string; spent: boolean }>();
    for (const l of links) {
      const [a, b] = [at(l.from), at(l.to)];
      if (l.group === null || !a || !b) continue;
      const p = paths.get(l.group);
      paths.set(l.group, { d: `${p?.d ?? ""}M${a.x} ${a.y}L${b.x} ${b.y}`, spent: l.spent });
    }
    return [...paths].map(([i, p]) => ({ i, ...p, color: colorAt(i), bright: brightness(groups[i]!.cards.length) }));
  });

  /** Light runs through what can still be invoked, from its first card outwards. */
  let running = $derived.by(() => {
    if (reduced || ghost || view.active !== mat || view.winner !== null || table.animating) return [];
    const order = flow(groups, linksOf(board, mat));
    return links.flatMap((l) => {
      const f = order.get(l.key);
      if (l.spent || !f || l.group === null) return [];
      const [a, b] = f.back ? [l.b, l.a] : [l.a, l.b];
      return [
        {
          key: l.key,
          a,
          length: Math.hypot(b.x - a.x, b.y - a.y),
          turn: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
          wait: f.depth * 0.36 + l.group * 0.8,
        },
      ];
    });
  });

  /**
   * Whether a hovered card says what it fails to link to. Not while tracing, when the step numbers
   * own the gaps, nor for a card about to be turned, nor while something else is going on.
   */
  let tells = $derived(
    table.mode.t !== "invoke" && table.mode.t !== "flip" && !table.prompt && !table.animating && view.waitingOn === null && view.winner === null,
  );
  let walls = $derived(
    wallsOf(board, mat, geo, tells ? table.hoverCard : null).map((w) => {
      const r = Math.min(9, geo.w * 0.16);
      const v = w.port === "N" || w.port === "S";
      const { x, y } = w.at;
      return { ...w, ...sightLine(w.key, v ? x - r : x, v ? y : y - r, v ? x + r : x, v ? y : y + r) };
    }),
  );

  /** One badge per constellation, at its first card. */
  let badges = $derived(
    groups.flatMap((g, i) => {
      const c = where.get(g.cards[0]!) ?? (ghost ? table.pendingPlay?.cell : undefined);
      if (!c) return [];
      const b = cellBox(geo, c);
      return [{ i, x: b.x, y: b.y, power: g.power, size: g.cards.length, spent: spentIds.has(g.cards[0]!), color: colorAt(i) }];
    }),
  );

  // ---------------------------------------------------------------------------
  // Placing a card
  // ---------------------------------------------------------------------------

  let ghostCell = $derived(ghost ? (table.pendingPlay?.cell ?? null) : null);
  /**
   * The hovered play would link to nothing although you have face-up cards here it could have
   * joined: still allowed, but said. A face-down blocker never links, so it is not one.
   */
  let lone = $derived.by(() => {
    if (!ghost || !mine || table.pendingPlay?.placement === "down") return false;
    const s = table.ghostSummary;
    return !!s && s.gained === 0 && s.size === 1 && view.mats[mat].some((x) => x?.face === "up");
  });
  let ghostDef = $derived.by(() => {
    const m = table.mode;
    if (!ghost || m.t !== "play") return null;
    return view.hand.find((h) => h.id === m.card)?.def ?? null;
  });
  /** What the cell under the held card can see. */
  let sights = $derived(
    ghostCell && table.mode.t === "play" && table.mode.placement !== "down" ? sightsFrom(view, mat, geo, ghostCell) : [],
  );
  const gainAt = (cell: Cell) => table.linkGains.get(`${mat},${cell.x},${cell.y}`) ?? 0;

  /** Where a cell's shading starts in its tile, so no two cells show the same strokes. */
  const patchOf = (cell: Cell) => {
    const r = rng(seedOf(`${mat}:${cell.x}:${cell.y}`));
    return `${-Math.round(r() * 240)}px ${-Math.round(r() * 240)}px`;
  };
  let mineEmpty = $derived(view.mats[mat].every((s) => s === null));
  /** First moves: make the empty mat ask to be played on. */
  let invite = $derived(
    mine && table.myTurn && !table.prompt && table.mode.t === "idle" && table.playable.size > 0 && mineEmpty,
  );
  const spotClass = (cell: Cell) => {
    const play = table.isSpot(table.playSpots, mat, cell);
    const ask = table.isSpot(table.promptSpots, mat, cell);
    return {
      invite,
      target: play || ask,
      // Legal, but it would link to nothing: said quietly.
      bare: play && !ask && mine && !mineEmpty && gainAt(cell) === 0,
      ask,
      hovered: table.hover?.mat === mat && table.hover.cell.x === cell.x && table.hover.cell.y === cell.y,
    };
  };

  // ---------------------------------------------------------------------------
  // Tracing a path
  // ---------------------------------------------------------------------------

  /** A drag that traces a path: the card it began on, and whether it has changed the path yet. */
  let pull: { from: CardId; moved: boolean } | null = null;
  /** Where the pointer last went down. */
  let from = { x: 0, y: 0 };
  /** The click that ends such a drag is part of the drag, not a click on the card. */
  let swallow = false;
  /** The pointer in mat pixels while tracing, for the line that follows it. */
  let pointer = $state.raw<{ x: number; y: number } | null>(null);
  let linesEl = $state<SVGSVGElement>();

  const pullStart = (e: PointerEvent, slot: Slot) => {
    swallow = false;
    from = { x: e.clientX, y: e.clientY };
    // Touch holds the pointer on what it went down on: let it reach the other cards.
    if (e.target instanceof Element && e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
    if (e.button !== 0 || !mine) return;
    const m = table.mode;
    if (!table.invokable.has(slot.id) && !(m.t === "invoke" && m.path.includes(slot.id))) return;
    pull = { from: slot.id, moved: false };
  };
  const pullOver = (e: PointerEvent, slot: Slot) => {
    if (!pull) return;
    if (!(e.buttons & 1)) return (pull = null);
    if (slot.id === pull.from && !pull.moved) return;
    touchEnd();
    if (!table.dragFrom(pull.from)) return (pull = null);
    if (table.dragTo(slot.id)) {
      pull.moved = true;
    }
  };
  const pullEnd = (e: PointerEvent) => {
    const p = pull;
    pull = null;
    if (!p?.moved) return;
    swallow = true;
    const m = table.mode;
    const on = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-card]")?.dataset.card;
    // Let go on the card the path ends on: that is the invoke. Anywhere else keeps the path.
    if (m.t === "invoke" && m.path.length > 1 && on === m.path[m.path.length - 1]) table.confirm();
  };
  const track = (e: PointerEvent) => {
    // A finger that travels is not holding a card to read it.
    if (press && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 8) touchEnd();
    const m = linesEl?.getScreenCTM();
    if (!mine || table.mode.t !== "invoke" || !m) return (pointer = null);
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    pointer = { x: p.x, y: p.y };
  };
  /** From the card the path ends on to the pointer. */
  let tether = $derived.by(() => {
    const m = table.mode;
    if (!pointer || m.t !== "invoke" || table.animating) return null;
    const last = m.path[m.path.length - 1]!;
    const c = where.get(last);
    if (!c || table.hoverCard === last) return null;
    return { a: cellCenter(geo, c), b: pointer };
  });

  const segsOf = (path: ReadonlyArray<CardId>): ReadonlyArray<Seg> =>
    path.slice(1).flatMap((id, i) => {
      const [a, b] = [where.get(path[i]!), where.get(id)];
      return a && b ? [{ a: cellCenter(geo, a), b: cellCenter(geo, b) }] : [];
    });

  /** The path an invoke is walking, while it plays or waits on a choice. */
  let walked = $derived.by(() => {
    const p = table.fxPath;
    return p?.length && p.every((id) => where.has(id)) ? p : null;
  });
  let tracing = $derived(table.mode.t === "invoke" && !table.animating);
  /** The links an invoke runs along. The others step back while it does. */
  let along = $derived(walked && !tracing ? new Set(walked.slice(1).map((id, i) => pairKey(walked[i]!, id))) : null);
  /** The path being built. */
  let path = $derived.by(() => {
    if (!tracing || !mine) return [];
    const p = table.shownPath;
    return segsOf(p).map((s, i) => sightLine(`path:${p[i]}>${p[i + 1]}`, s.a.x, s.a.y, s.b.x, s.b.y));
  });
  /** How far along the path the focus has come. */
  let reached = $derived(walked && table.focus ? walked.indexOf(table.focus) : -1);
  let trail = $derived.by(() => {
    if (!walked || tracing || reached < 1) return [];
    const linked = new Set(links.map((l) => l.key));
    return segsOf(walked.slice(0, reached + 1)).flatMap((s, i) => {
      const [a, b] = [walked![i]!, walked![i + 1]!];
      const key = `${a}>${b}`;
      // An effect can carry a card of the path away: the light does not follow it across the mat.
      if (!linked.has(pairKey(a, b))) return [];
      // Drawn along x from the card it leaves, then turned into place, so it can be drawn in by scaling.
      return [
        {
          key,
          a: s.a,
          turn: (Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x) * 180) / Math.PI,
          ...sightLine(`trail:${key}`, 0, 0, Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y), 0, 0.6),
        },
      ];
    });
  });

  let focusAt = $derived.by(() => {
    const m = table.mode;
    const id = table.focus ?? (m.t === "invoke" && !table.animating ? m.path[m.path.length - 1] : null);
    const c = id ? where.get(id) : undefined;
    return c ? cellCenter(geo, c) : null;
  });
  /** Each invoke has a token of its own: it forms on the first card instead of sliding back to it. */
  let charge = $state(0);

  /** The number a card wears on the path, and whether it has been passed. */
  const stepOf = (id: CardId) => {
    const m = table.mode;
    if (tracing && mine && m.t === "invoke") {
      const at = table.shownPath.indexOf(id);
      return at < 0 ? null : { n: at + 1, pending: at >= m.path.length, done: false, ahead: false };
    }
    const at = walked?.indexOf(id) ?? -1;
    return at < 0 ? null : { n: at + 1, pending: false, done: at <= reached, ahead: at > reached };
  };

  /** Whether a path number sits on this port of a card: the number is what matters then. */
  const covered = (id: CardId | null, p: { readonly y: number }) => {
    const c = id === null ? undefined : where.get(id);
    return !!id && !!c && stepOf(id) !== null && Math.abs(p.y - cellBox(geo, c).y - (flipped ? geo.h : 0)) < 1;
  };

  // ---------------------------------------------------------------------------
  // How each card stands
  // ---------------------------------------------------------------------------

  /** The shadow every card on this mat throws, and the lines drawn round them, at their size. */
  let cast = $derived(castShadow(geo.w, geo.h));
  let rings = $derived(cardRings(geo.w, geo.h));

  const cardState = (slot: Slot) => {
    const m = table.mode;
    const id = slot.id;
    const p = table.prompt;
    const g = groupOf.get(id);
    const at = where.get(id);
    const won = glory?.order.get(id);
    return {
      spent: isSpent(slot),
      fresh: table.fresh.has(id),
      crowned: glory === null && !!table.victory?.cards.includes(id),
      // The card a flip is being set up for is marked like a card on a path.
      onpath: (m.t === "invoke" && table.shownPath.includes(id)) || (m.t === "flip" && m.card === id),
      trying: m.t === "invoke" && table.hoverCard === id && !m.path.includes(id),
      next: m.t === "invoke" && table.nextSteps.has(id) && !table.shownPath.includes(id),
      end: m.t === "invoke" && table.pathEnds.has(id) && !table.nextSteps.has(id) && !table.shownPath.includes(id),
      ready: m.t === "idle" && !p && mine && !table.animating && (table.invokable.has(id) || table.flippable.has(id)),
      // A card the opponent planted here lights like a cell while you place a card: it can be played over.
      pick: (!!p && table.promptCards.has(id)) || (m.t === "play" && !!at && table.isSpot(table.playSpots, mat, at)),
      dim:
        (glory !== null && won === undefined) ||
        (!!p && p.type === "chooseCard" && !table.promptCards.has(id)) ||
        (m.t === "invoke" && g !== focusGroup),
      // Not part of what is going on: a shade back, still easy to read.
      hush:
        // The opponent thinking over a choice is still the same invoke.
        ((table.animating || !table.myTurn) && walked !== null && !walked.includes(id) && !table.hits.has(id)) ||
        (m.t === "idle" && !p && !table.animating && focusGroup !== null && g !== focusGroup && mine),
      picked: view.resolving?.picked === id,
      hit: table.hits.has(id),
      ghosted: ghostCell !== null && at?.x === ghostCell.x && at.y === ghostCell.y,
      glory: won !== undefined,
    };
  };

  // ---------------------------------------------------------------------------
  // Motion
  // ---------------------------------------------------------------------------

  /** Moments on show, in the order they were added. */
  let moments = $state.raw<ReadonlyArray<Moment>>([]);
  let ids = 0;
  const show = (m: Moment extends infer M ? (M extends Moment ? Omit<M, "id"> : never) : never) => {
    if (settings.pace === 0) return;
    const id = ++ids;
    // A card says one thing at a time in each place: its newest word takes over from the last.
    const said = (x: Moment) =>
      m.t === "label" && x.t === "label" && x.line === m.line && x.at.x === m.at.x && x.at.y === m.at.y;
    moments = [...moments.filter((x) => !said(x)), { ...m, id } as Moment];
    setTimeout(() => (moments = moments.filter((x) => x.id !== id)), m.wait + m.ms * 2 + 120);
  };

  /** Another card speaks now: what the others said goes, so no two words are up at once. */
  const hushAll = (but: CardId) => {
    const at = centerOf(but);
    if (moments.some((m) => m.t === "label" && !m.cut))
      moments = moments.map((m) => (m.t === "label" && (m.at.x !== at?.x || m.at.y !== at.y) ? { ...m, cut: true } : m));
  };

  /** Links that have just caught light: drawn out from the card that made them, after `wait` ms. */
  const born = new SvelteMap<string, { readonly from: CardId; readonly wait: number }>();
  /** The winning cards and their place in the order they light in. */
  let glory = $state.raw<{ readonly order: ReadonlyMap<CardId, number>; readonly gap: number } | null>(null);

  const cards = new Map<CardId, HTMLElement>();
  const faces: Record<CardId, MatCard | undefined> = {};
  const hold = (id: CardId) => (el: HTMLElement) => {
    cards.set(id, el);
    return () => {
      if (cards.get(id) === el) cards.delete(id);
    };
  };
  const bodyOf = (id: CardId) => cards.get(id)?.querySelector<HTMLElement>(".body") ?? null;
  const raise = (id: CardId, ms: number, z = 6) =>
    cards.get(id)?.animate([{ zIndex: z }, { zIndex: z }], { duration: ms });
  const stir = (id: CardId, frames: Keyframe[], ms: number, easing = "ease-out") => {
    if (reduced || ms <= 0) return;
    raise(id, ms);
    bodyOf(id)?.animate(frames, { duration: ms, easing });
  };

  /** Comes down on the cloth: gives a little, and settles. */
  const LAND: Keyframe[] = [
    { transform: "scale(1.07)" },
    { transform: "scale(1.035, 0.95)", offset: 0.34, easing: "ease-out" },
    { transform: "scale(0.99, 1.02)", offset: 0.68 },
    { transform: "none" },
  ];

  /** What the cues of this tick said about cards the next board has moved, added or lost. */
  const told = { landed: new Set<CardId>(), gone: new Set<CardId>(), move: 0, turn: 0 };
  /** The board the mat last drew: what moved, arrived or linked is what differs from it. */
  let was: { cells: Map<CardId, Cell>; links: Map<string, Seg & { color: string | null }>; geo: Geo; game: number } | null = null;

  $effect.pre(() => {
    // Before the page changes: which links are new must be known when they are first drawn.
    const nowCells = where;
    const list = linksOf(view, mat);
    const g = geo;
    const turn = view.turn;
    untrack(() => {
      const before = was;
      const pace = settings.pace;
      const at = new Map(lines.map((l) => [l.key, l] as const));
      const next = new Map(
        list.flatMap((l) => {
          const line = at.get(l.key);
          return line ? [[l.key, { a: line.a, b: line.b, color: line.color }] as const] : [];
        }),
      );
      // While a play is held over the mat the lines are not the board's: keep what was known.
      was = { cells: nowCells, links: ghost && before ? before.links : next, geo: g, game: turn };
      if (!before || pace === 0 || ghost) return;
      const sized = before.geo.w !== g.w || before.geo.gx !== g.gx || before.geo.gy !== g.gy || before.geo.cols !== g.cols;
      const moved = [...nowCells].filter(([id, c]) => {
        const o = before.cells.get(id);
        return o && (o.x !== c.x || o.y !== c.y);
      });
      const fresh = [...nowCells.keys()].filter((id) => !before.cells.has(id));
      // Another game, or a view caught up with after a while away: nothing travelled.
      if (sized || turn < before.game || fresh.length + moved.length > 6) return;

      const travel = moved.length ? (told.move || 460 * pace) : 0;
      const drop = fresh.some((id) => !told.landed.has(id)) ? 200 * pace : 0;
      const wait = Math.max(travel * 0.86, drop, told.turn * 0.92) + 40 * pace;
      const stirred = new Set([...moved.map(([id]) => id), ...fresh]);
      let nth = 0;
      for (const l of list) {
        if (before.links.has(l.key)) continue;
        const line = next.get(l.key);
        if (!line) continue;
        const from = stirred.has(l.from) ? l.from : stirred.has(l.to) ? l.to : l.from;
        const later = wait + nth++ * 90 * pace;
        born.set(l.key, { from, wait: later });
        setTimeout(() => born.delete(l.key), later + 900 * pace);
        const seg = from === l.from ? { a: line.a, b: line.b } : { a: line.b, b: line.a };
        show({ t: "strike", seg, color: line.color ?? STAR_COLORS[0], k: brightness(groups[groupOf.get(l.from) ?? 0]?.cards.length ?? 2), wait: later, ms: 900 * pace });
      }
      // What was already there takes the new light and passes it on, link by link, from the card that brought it.
      const spark = fresh[0] ?? moved[0]?.[0];
      if (nth > 0 && spark !== undefined && !reduced) {
        const order = flow(groups, list, spark);
        const segs = list.flatMap((l) => {
          const [line, f] = [next.get(l.key), order.get(l.key)];
          if (!line || !f || !before.links.has(l.key) || groupOf.get(l.from) !== groupOf.get(spark)) return [];
          return [{ ...(f.back ? { a: line.b, b: line.a } : { a: line.a, b: line.b }), depth: f.depth }];
        });
        const color = colorAt(groupOf.get(spark)) ?? STAR_COLORS[0];
        if (segs.length) show({ t: "wave", segs, color, wait: wait + 150 * pace, ms: (400 + 70 * segs.length) * pace, step: 70 * pace });
      }
      for (const [key, seg] of before.links)
        if (!next.has(key)) show({ t: "snap", seg, color: seg.color ?? "#efe6d2", wait: 0, ms: 220 * pace });

      // The cards themselves can only be moved once the page has them where they now are.
      const landed = new Set(told.landed);
      queueMicrotask(() =>
        requestAnimationFrame(() => {
          for (const id of fresh) if (landed.has(id)) faces[id]?.shine(120);
        }),
      );
      arriving = { fresh: fresh.map((id) => ({ id, landed: landed.has(id) })), moved: moved.map(([id, c]) => ({ id, from: before.cells.get(id)!, to: c })), travel };
      told.landed.clear();
      told.move = 0;
      told.turn = 0;
    });
  });

  let arriving = $state.raw<{
    readonly fresh: ReadonlyArray<{ readonly id: CardId; readonly landed: boolean }>;
    readonly moved: ReadonlyArray<{ readonly id: CardId; readonly from: Cell; readonly to: Cell }>;
    readonly travel: number;
  } | null>(null);
  $effect(() => {
    const now = arriving;
    if (!now) return;
    untrack(() => {
      const pace = settings.pace;
      for (const { id, landed } of now.fresh) {
        const el = cards.get(id);
        if (!el) continue;
        if (reduced) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
        else if (landed) stir(id, LAND, 220 * pace);
        else {
          // Nobody carried it here: it drops from just above the table.
          raise(id, 420 * pace);
          bodyOf(id)?.animate(
            [
              { transform: "translateY(-26px) scale(1.35)", opacity: 0, easing: "ease-in" },
              { transform: "scale(1.07)", opacity: 1, offset: 0.45 },
              { transform: "scale(1.035, 0.95)", offset: 0.62, easing: "ease-out" },
              { transform: "scale(0.99, 1.02)", offset: 0.82 },
              { transform: "none" },
            ],
            { duration: 420 * pace },
          );
        }
      }
      now.moved.forEach(({ id, from, to }, i) => {
        const el = cards.get(id);
        if (!el) return;
        const [a, b] = [cellBox(geo, from), cellBox(geo, to)];
        if (reduced) return void el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        // Two that change places go round each other; one alone barely leaves its line.
        const bow = now.moved.length > 1 ? 28 * (i % 2 ? -1 : 1) : 9;
        const [nx, ny] = [((a.y - b.y) / len) * bow, ((b.x - a.x) / len) * bow];
        const at = (t: number) => {
          const go = Math.min(1, Math.max(0, (t - 0.16) / 0.64));
          const e = go < 0.5 ? 4 * go ** 3 : 1 - (-2 * go + 2) ** 3 / 2;
          const side = Math.sin(Math.PI * e);
          return `translate(${a.x + (b.x - a.x) * e + nx * side}px, ${a.y + (b.y - a.y) * e + ny * side}px)`;
        };
        el.animate(Array.from({ length: 17 }, (_, k) => ({ transform: at(k / 16) })), { duration: now.travel });
        raise(id, now.travel, i ? 6 : 7);
        bodyOf(id)?.animate(
          [
            { transform: "none", easing: "cubic-bezier(.2,.8,.3,1)" },
            { transform: "translateY(-9px) scale(1.1)", offset: 0.18 },
            { transform: "translateY(-9px) scale(1.1)", offset: 0.76, easing: "cubic-bezier(.5,0,.9,.5)" },
            { transform: "scale(1.035, 0.95)", offset: 0.88 },
            { transform: "none" },
          ],
          { duration: now.travel },
        );
      });
    });
  });

  /** A small knock of the whole mat, away from what hit it. */
  let matEl = $state<HTMLElement>();
  const nudge = (px: number, ms: number) => {
    if (reduced || !settings.now.nudge) return;
    matEl?.animate(
      [{ translate: "0 0" }, { translate: `${px * 0.6}px ${px}px`, offset: 0.2 }, { translate: `${-px * 0.4}px ${-px * 0.5}px`, offset: 0.55 }, { translate: "0 0" }],
      { duration: ms, easing: "ease-out" },
    );
  };

  const centerOf = (id: CardId) => {
    const c = where.get(id);
    return c ? cellCenter(geo, c) : null;
  };
  /** Later steps of a path hit harder. */
  const force = (index: number) => 1 + 0.08 * Math.min(8, Math.max(0, index));

  const answer = (cue: Cue) => {
    const pace = settings.pace;
    switch (cue.t) {
      case "turn":
        glory = null;
        if (cue.seat === mat && cue.ms > 0) slots.forEach(({ slot }, i) => faces[slot.id]?.shine(140 + i * 40, 420));
        return;
      case "land":
        if (cue.mat === mat) told.landed.add(cue.card);
        return;
      case "move":
        told.move = cue.ms;
        return;
      case "flip":
      case "rotate":
        // Its new links wait until it lies flat again.
        told.turn = cue.ms;
        return;
      case "flight":
        if (cue.from.at === "cell" && cue.from.mat === mat) told.gone.add(cue.card);
        return;
      case "destroy":
        if (cue.mat !== mat) return;
        told.gone.add(cue.card);
        if (cue.ms > 0) nudge(4, 180 * pace);
        return;
      case "charge": {
        if (cue.mat !== mat) return;
        charge++;
        if (cue.ms === 0) return;
        const segs = segsOf(cue.path);
        if (segs.length) show({ t: "sweep", segs, wait: 0, ms: cue.ms * 0.75 });
        return;
      }
      case "step": {
        if (!where.has(cue.card) || cue.ms === 0) return;
        const seg = walked && cue.index > 0 && links.some((l) => l.key === pairKey(walked[cue.index - 1]!, cue.card)) ? segsOf(walked.slice(cue.index - 1, cue.index + 1))[0] : undefined;
        if (seg) show({ t: "surge", seg, wait: 0, ms: 420 * pace });
        // The focus steps on: the card gives under it.
        stir(cue.card, [{ transform: "none" }, { transform: "translateY(-3px) scale(1.04)", offset: 0.4 }, { transform: "none" }], 240 * pace);
        return;
      }
      case "impact": {
        if (cue.ms === 0) return;
        hushAll(cue.source);
        const color = KIND_COLOR[cue.kind];
        const k = force(cue.index);
        const at = centerOf(cue.source);
        if (at) {
          show({ t: "flash", at, color, k, wait: 0, ms: 460 * pace });
          show({ t: "label", at, line: 0, kind: cue.kind, color, text: cue.label, k: 0.92 + (k - 1) * 0.5, wait: 0, ms: 980 * pace });
          stir(
            cue.source,
            [
              { transform: "none", easing: "cubic-bezier(.2,.9,.3,1)" },
              { transform: `translateY(${-8 * k}px) scale(${1 + 0.1 * k})`, offset: 0.34, easing: "cubic-bezier(.5,0,.9,.5)" },
              { transform: "scale(1.03, 0.965)", offset: 0.76 },
              { transform: "none" },
            ],
            340 * pace,
          );
          if (cue.index >= 4) nudge(2, 90 * pace);
        }
        for (const id of cue.targets) {
          const to = id === cue.source ? null : centerOf(id);
          if (!to) continue;
          show({ t: "flash", at: to, color, k: 0.9, wait: 60 * pace, ms: 420 * pace });
          // About to be broken: it draws in on itself before the blow lands.
          if (cue.op === "destroy")
            stir(id, [{ transform: "none", filter: "brightness(1)" }, { transform: "scale(0.94)", filter: "brightness(1.55)" }], 150 * pace, "ease-in");
          else if (cue.kind === "harm")
            stir(id, [{ transform: "none" }, { transform: "translateX(-4px) rotate(-1deg)", offset: 0.25 }, { transform: "translateX(4px) rotate(1deg)", offset: 0.55 }, { transform: "none" }], 300 * pace);
        }
        return;
      }
      case "fizzle": {
        if (cue.ms === 0) return;
        const at = centerOf(cue.source);
        if (cue.label) hushAll(cue.source);
        if (!at) return;
        // Nothing came of it: the card sinks a little, as if let down.
        stir(cue.source, [{ transform: "none" }, { transform: "translateY(3px) scale(0.98)", offset: 0.4 }, { transform: "none" }], 260 * pace);
        if (cue.label)
          show({ t: "label", at, line: 0, kind: null, color: "#b9ad94", text: cue.label, k: 0.78, wait: 0, ms: 760 * pace });
        return;
      }
      case "ward": {
        const at = centerOf(cue.card);
        if (!at || cue.ms === 0) return;
        if (!cue.broke) return void faces[cue.card]?.shine(300, 300);
        show({ t: "wardbreak", at, wait: 0, ms: 560 * pace });
        show({ t: "label", at, line: 0, kind: "guard", color: KIND_COLOR.guard, text: "Ward broke", k: 0.9, wait: 120 * pace, ms: 860 * pace });
        stir(cue.card, [{ transform: "none" }, { transform: "scale(0.965)", offset: 0.2 }, { transform: "scale(1.03)", offset: 0.5 }, { transform: "none" }], 360 * pace);
        return;
      }
      case "resonance": {
        const at = centerOf(cue.card);
        if (cue.ms > 0) hushAll(cue.card);
        if (!at || cue.ms === 0) return;
        const color = colorAt(groupOf.get(cue.card)) ?? STAR_COLORS[0];
        // An effect may have carried a card of the path away: nothing sounds where no link is.
        const strings = cue.path.slice(1).flatMap((id, i) =>
          links.some((l) => l.key === pairKey(cue.path[i]!, id)) ? segsOf([cue.path[i]!, id]) : [],
        );
        const back = strings.toReversed();
        if (!reduced && back.length)
          show({ t: "wave", segs: back.map((s, i) => ({ a: s.b, b: s.a, depth: i })), color, wait: 0, ms: cue.ms * 1.5, step: 55 * pace });
        show({ t: "resonance", at, segs: strings, color, wait: 0, ms: cue.ms * 1.5 });
        // Said a line lower: what it does again is said over it.
        show({ t: "label", at, line: 1, kind: null, color, text: "Resonance", k: 1.12, wait: 0, ms: 1100 * pace });
        // The strings carry it back through every card they pass, last to first.
        cue.path.toReversed().forEach((id, i) => {
          faces[id]?.shine(i * 55, 380);
          if (i === 0)
            stir(id, [{ transform: "none" }, { transform: "translateY(-10px) scale(1.16)", offset: 0.22 }, { transform: "translateY(-4px) scale(1.06)", offset: 0.5 }, { transform: "translateY(-7px) scale(1.1)", offset: 0.68 }, { transform: "none" }], cue.ms * 1.5);
        });
        return;
      }
      case "echo": {
        const [from, to] = [centerOf(cue.of), centerOf(cue.card)];
        if (cue.ms > 0) hushAll(cue.card);
        if (!from || !to || cue.ms === 0) return;
        const def = slots.find((s) => s.slot.id === cue.of)?.slot.def;
        show({ t: "echo", from, to, def: def ? getCard(def) : null, wait: 0, ms: Math.max(cue.ms, 260 * pace) });
        show({ t: "label", at: to, line: 1, kind: null, color: "#e6dcff", text: "Echo", k: 1, wait: 180 * pace, ms: 760 * pace });
        return;
      }
      case "refuse":
        if (cue.card && where.has(cue.card))
          stir(cue.card, [{ transform: "none" }, { transform: "translateX(-3px)" }, { transform: "translateX(3px)" }, { transform: "translateX(-2px)" }, { transform: "none" }], 180);
        return;
      case "victory": {
        const held = cue.cards.filter((id) => where.has(id));
        const gap = Math.min(90 * pace, (cue.ms * 0.6) / Math.max(1, held.length));
        // Won by what a void holds: no card did it, and the board stays as it was (see PlayerHead).
        glory = cue.cards.length ? { order: new Map(held.map((id, i) => [id, i])), gap } : null;
        held.forEach((id, i) => faces[id]?.shine((i * gap) / (pace || 1), 420));
        // Once the last has caught, the whole figure answers together.
        const lit = new Set(held);
        const segs = links.flatMap((l) => (lit.has(l.from) && l.to && lit.has(l.to) ? [{ a: l.a, b: l.b, depth: 0 }] : []));
        if (segs.length && !reduced && cue.ms > 0)
          show({ t: "wave", segs, color: "#ffc65c", wait: held.length * gap + 180 * pace, ms: 900 * pace, step: 110 * pace });
        return;
      }
      default:
        return;
    }
  };
  onMount(() => table.cues.on(answer));
  // Back at the board after the finale: it is there to be read again. The winning cards keep their ring.
  let veiled = false;
  $effect(() => {
    if (veiled && !table.finale) untrack(() => (glory = null));
    veiled = table.finale;
  });
  // A new game on the same table starts dark.
  $effect(() => {
    if (view.winner === null) untrack(() => (glory = null));
  });

  /** A card that leaves: carried off or broken by something drawn above the mat, or else it sinks into the cloth. */
  const leave = (_: Element, id: CardId) => {
    const taken = told.gone.delete(id);
    return {
      duration: taken ? 0 : (reduced ? 160 : 260) * settings.pace,
      css: (t: number) => (reduced ? `opacity:${t}` : `opacity:${t}; scale:${0.86 + 0.14 * t}`),
    };
  };

  // ---------------------------------------------------------------------------
  // Pointer
  // ---------------------------------------------------------------------------

  let press: ReturnType<typeof setTimeout> | null = null;
  const inspectOf = (slot: Slot) => ({
    def: slot.def,
    reversed: slot.reversed,
    id: slot.id,
    faceDown: slot.face === "down",
    over: mat,
    slot: { spent: isSpent(slot), ward: slot.ward, sigils: slot.sigils, mine },
  });
  let finger = false;
  /** Held down long enough to read it, as the timer or the browser says: the click that ends it is part of that. */
  const holdDown = (slot: Slot) => {
    touchEnd();
    pull = null;
    swallow = true;
    table.pin(inspectOf(slot), true);
  };
  const touchStart = (e: PointerEvent, slot: Slot) => {
    finger = e.pointerType === "touch";
    if (finger) press = setTimeout(() => holdDown(slot), 520);
  };
  const click = (slot: Slot, cell: Cell) => {
    if (swallow) return (swallow = false);
    // A finger has no hover: a card with nothing to do now is tapped to be read.
    const idle = table.mode.t === "idle" && !table.prompt && !table.animating;
    if (finger && idle && !(mine && (table.invokable.has(slot.id) || table.flippable.has(slot.id)))) return table.pin(inspectOf(slot));
    table.clickCard(slot.id, { mat, cell });
  };
  const touchEnd = () => {
    if (press) clearTimeout(press);
    press = null;
  };
  const labelOf = (slot: Slot) => {
    const name = slot.def ? getCard(slot.def).name : null;
    if (slot.face === "down") return "Face-down card";
    return [
      name ?? "Card",
      slot.reversed && "reversed",
      isSpent(slot) && "spent",
      slot.ward && "warded",
      slot.sigils > 0 && `${slot.sigils} sigil${slot.sigils > 1 ? "s" : ""}`,
    ]
      .filter(Boolean)
      .join(", ");
  };

  let askKind = $derived<EffectKind>(table.prompt?.kind ?? "shape");
</script>

<svelte:window onpointerup={pullEnd} onpointercancel={() => (pull = null)} />

<div
  class={["mat", { flipped, still: reduced, asking: !!table.prompt }]}
  bind:this={matEl}
  style={rings}
  style:width="{geo.width}px"
  style:height="{geo.height}px"
  style:--w="{geo.w}px"
  style:--h="{geo.h}px"
  style:--u={unit}
  style:--pace={settings.pace}
  style:--cast={cast}
  style:--pick="var(--r-{askKind})"
  style:--ask={KIND_COLOR[askKind]}
  onpointermove={track}
  onpointerleave={() => (pointer = null)}
  role="presentation"
>
  {#each cells as cell (cell.y * config.cols + cell.x)}
    {@const b = cellBox(geo, cell)}
    {@const s = spotClass(cell)}
    <div
      class={["cell", s]}
      style:transform="translate({b.x}px, {b.y}px)"
      style:--d="{(cell.x + cell.y) * 0.12}s"
      style:--at={patchOf(cell)}
      data-spot="{mat},{cell.x},{cell.y}"
      role="presentation"
      onpointerenter={() => (table.hover = { mat, cell })}
      onpointerleave={() => {
        if (table.hover?.mat === mat && table.hover.cell.x === cell.x && table.hover.cell.y === cell.y)
          table.hover = null;
      }}
      onclick={() => table.clickSpot({ mat, cell })}
    >
      {#if s.target && !s.ask}
        <!-- One stone for every link this cell would make. -->
        <span class="gains">
          {#each Array.from({ length: gainAt(cell) }, (_, i) => i) as i (i)}<i></i>{/each}
        </span>
      {/if}
    </div>
  {/each}

  <!-- When the game is won everything but the winning figure goes dark. -->
  <div class={["pall", { on: glory }]}></div>

  <svg class="lines" width={geo.width} height={geo.height} aria-hidden="true" bind:this={linesEl}>
    {#each auras as f (f.i)}
      <g class={["aura", { spent: f.spent, dark: glory }]} style:--c={f.color} style:--g={f.bright}>
        {#each [0.72, 0.58, 0.46, 0.34, 0.24] as k (k)}<path d={f.d} stroke-width={geo.w * k} />{/each}
      </g>
    {/each}
    {#each sights as s (s.port)}
      <line x1={s.a.x} y1={s.a.y} x2={s.b.x} y2={s.b.y} class={["sight", { met: s.met }]} />
    {/each}
    {#each lines as l (l.key)}
      {@const b = born.get(l.key)}
      {@const place = glory && l.to ? Math.max(glory.order.get(l.from) ?? NaN, glory.order.get(l.to) ?? NaN) : NaN}
      <g
        class={[
          l.state,
          {
            spent: l.spent,
            lit: focusGroup !== null && l.group === focusGroup && l.state === "link",
            born: b,
            back: b && b.from !== l.from,
            glory: !Number.isNaN(place),
            dark: glory && Number.isNaN(place),
            aside: along && l.state === "link" && !along.has(l.key),
          },
        ]}
        style:--c={l.color}
        style:--g={l.bright}
        style:--wait="{b ? b.wait : Number.isNaN(place) ? 0 : place * glory!.gap}ms"
      >
        {#if l.state === "link" || l.state === "new"}
          <path d={l.d} class="case" pathLength="1" />
          <path d={l.d} class="glow" pathLength="1" />
          <path d={l.d} class="core" pathLength="1" />
          <path d={l.d} class="hot" pathLength="1" />
          {#if l.state === "new"}<path d={l.d} class="march" />{/if}
        {:else}
          <path d={l.d} class="case" />
          <path d={l.d} class="ink" />
        {/if}
        {#if l.state === "lost"}
          {@const mx = (l.a.x + l.b.x) / 2}
          {@const my = (l.a.y + l.b.y) / 2}
          {@const x = sightLine(`x:${l.key}`, mx - 4.5, my - 4.5, mx + 4.5, my + 4.5).d + sightLine(`y:${l.key}`, mx + 4.5, my - 4.5, mx - 4.5, my + 4.5).d}
          <path d={x} class="case" />
          <path d={x} class="lost-x" />
        {/if}
      </g>
    {/each}
    {#each walls as w (w.key)}
      <g class={["wall", { lit: w.lit, dark: glory }]}>
        <path d={w.d} class="case" />
        <path d={w.d} class="ink" />
      </g>
    {/each}
    {#if path.length > 0}
      <g class="path">
        {#each path as seg, i (i)}
          <path d={seg.d} class="case" />
          <path d={seg.d} class="ink" />
          {#if seg.again}<path d={seg.again} class="again" />{/if}
        {/each}
      </g>
    {/if}
    {#each trail as seg (seg.key)}
      <g transform="translate({seg.a.x} {seg.a.y}) rotate({seg.turn})">
        <g class="trail">
          <path d={seg.d} class="case" />
          <path d={seg.d} class="ink" />
          <path d={seg.d} class="again" />
        </g>
      </g>
    {/each}
    {#if tether}
      <g class="tether">
        <line x1={tether.a.x} y1={tether.a.y} x2={tether.b.x} y2={tether.b.y} class="case" />
        <line x1={tether.a.x} y1={tether.a.y} x2={tether.b.x} y2={tether.b.y} class="ink" />
        <circle cx={tether.b.x} cy={tether.b.y} r="4.5" class="tip" />
      </g>
    {/if}
  </svg>

  {#each running as r (r.key)}
    <span class="running" style:transform="translate({r.a.x}px, {r.a.y}px) rotate({r.turn}deg)" style:width="{r.length}px"
      ><i style:animation-delay="{r.wait}s" style:--to="{r.length}px"></i></span
    >
  {/each}

  <MatFx {moments} layer="under" {geo} {flipped} {look} {detail} {reduced} />

  {#each slots as { slot, cell } (slot.id)}
    {@const b = cellBox(geo, cell)}
    {@const g = groupOf.get(slot.id)}
    {@const color = colorAt(g)}
    {@const step = stepOf(slot.id)}
    <button
      type="button"
      class={["card", cardState(slot), { starry: color && !ghost }]}
      style:transform="translate({b.x}px, {b.y}px)"
      style:--c={color}
      style:--g={g === undefined ? 0 : brightness(groups[g]!.cards.length)}
      style:--wait="{(glory?.order.get(slot.id) ?? 0) * (glory?.gap ?? 0)}ms"
      data-kind={table.hits.get(slot.id) ?? null}
      data-spot="{mat},{cell.x},{cell.y}"
      data-card={slot.id}
      aria-label={labelOf(slot)}
      {@attach hold(slot.id)}
      out:leave={slot.id}
      onclick={() => click(slot, cell)}
      onpointerenter={(e) => {
        table.hover = { mat, cell };
        table.hoverCard = slot.id;
        pullOver(e, slot);
        table.peek({ ...inspectOf(slot), from: flightFrom(e.currentTarget) });
      }}
      onpointerleave={() => {
        if (table.hoverCard === slot.id) table.hoverCard = null;
        table.unpeek();
        touchEnd();
      }}
      onfocus={(e) => {
        if (e.currentTarget.matches(":focus-visible")) table.peek(inspectOf(slot));
      }}
      onblur={() => table.unpeek()}
      onpointerdown={(e) => {
        touchStart(e, slot);
        pullStart(e, slot);
      }}
      onpointerup={touchEnd}
      oncontextmenu={(e) => {
        e.preventDefault();
        if (finger) holdDown(slot);
        else table.pin(inspectOf(slot));
      }}
    >
      <span class="body">
        <MatCard bind:this={faces[slot.id]} {slot} {geo} {look} {detail} {turned} plate={geo.w * scale >= 55} spent={isSpent(slot)} />
      </span>
      {#if step}
        <span class={["step", { pending: step.pending, done: step.done, ahead: step.ahead }]}>{step.n}</span>
      {/if}
    </button>
  {/each}

  <!-- Where a link meets a card: a star in the constellation's colour, over the port. -->
  <svg class="lines plugs" width={geo.width} height={geo.height} aria-hidden="true">
    {#each links as l (l.key)}
      {@const b = born.get(l.key)}
      <g class={[l.state, { spent: l.spent, born: b, dark: glory && !(glory.order.has(l.from) && l.to && glory.order.has(l.to)) }]} style:--c={l.color} style:--g={l.bright} style:--wait="{b?.wait ?? 0}ms">
        {#each [l.a, l.b] as p, i (i)}
          <g class={{ covered: covered(i ? l.to : l.from, p) }} transform="translate({p.x} {p.y}) scale({unit * (l.spent ? 0.74 : 0.9 + 0.3 * l.bright)})">
            <path d={STAR} class="plug" />
            <circle r="2.3" class="pin" />
          </g>
        {/each}
      </g>
    {/each}
  </svg>

  {#if ghostCell && ghost}
    {@const b = cellBox(geo, ghostCell)}
    {@const lies = table.pendingPlay?.placement}
    <div class={["ghost", { lone }]} style:transform="translate({b.x}px, {b.y}px)">
      <span class="body">
        <CardFace
          card={ghostDef ? getCard(ghostDef) : null}
          size={detail}
          {look}
          width={geo.w}
          state={{
            face: lies === "down" ? "down" : "up",
            reversed: lies === "reversed",
            reversedView: turned,
          }}
        />
      </span>
      {#if lone}<span class="nolink foot">no link here</span>{/if}
    </div>
  {/if}

  {#each walls.filter((w) => w.label) as w (w.key)}
    <span class="nolink" style:left="{w.at.x}px" style:top="{w.at.y}px">{w.label}</span>
  {/each}

  {#each badges as g (g.i)}
    <span
      class={["badge", { spent: g.spent, lit: focusGroup === g.i }]}
      style:left="{g.x - 9}px"
      style:top="{g.y - 10}px"
      style:--c={g.color}
      title="{cap(terms.constellation)} of {g.size}, power {g.power}"
    >{g.power}</span>
  {/each}

  <MatFx {moments} layer="over" {geo} {flipped} {look} {detail} {reduced} />

  {#if focusAt}
    {#key charge}
      <span class={["focus", { moving: table.animating }]} style:transform="translate({focusAt.x}px, {focusAt.y}px)">
        <svg viewBox="-20 -20 40 40" aria-hidden="true">
          <path d={FOCUS.rays} class="rays" />
          <path d={FOCUS.shade} class="shade" />
          <path d={FOCUS.ring} class="halo" />
          <path d={FOCUS.again} class="halo again" />
          <path d={FOCUS.star} class="star" />
          <circle r="2.4" class="core" />
        </svg>
      </span>
    {/key}
  {/if}
</div>

<style>
  .mat {
    position: relative;
    --accent: #4dabf7;
  }
  .flipped {
    rotate: 180deg;
  }
  .flipped :is(.badge, .step, .nolink),
  .flipped :global(:is(.known, .label)) {
    rotate: 180deg;
  }
  .cell,
  .card,
  .ghost {
    position: absolute;
    left: 0;
    top: 0;
    width: var(--w);
    height: var(--h);
  }

  /* The well itself is sewn into the cloth (see Cloth); a cell only shows its state. */
  .cell {
    box-sizing: border-box;
    border: 2px solid transparent;
    border-radius: 3px;
  }
  /* First moves: a blue outline and a little blue shading come and go on every cell. */
  .cell::after {
    content: "";
    position: absolute;
    inset: -2px;
    border: 2px solid transparent;
    border-image: var(--tx-edge-accent-soft);
    border-radius: 3px;
    background: var(--tx-hatch-accent-light) var(--at);
    opacity: 0;
    pointer-events: none;
  }
  .cell.invite::after {
    animation: invite 2.6s ease-in-out var(--d) infinite;
  }
  @keyframes invite {
    50% {
      opacity: 1;
    }
  }
  .cell.target {
    border-image: var(--tx-edge-accent);
    background: var(--tx-hatch-accent) var(--at);
    cursor: pointer;
  }
  .cell.target::after {
    animation: none;
  }
  .cell.target.hovered {
    background-image: var(--tx-hatch-accent-heavy);
  }
  /* It may go here, and would link to nothing: only the corners answer. */
  .cell.bare {
    --k: 13px;
    --q: linear-gradient(#7fb6ff, #7fb6ff);
    border-image: none;
    background:
      var(--q) 0 0 / var(--k) 1.5px,
      var(--q) 0 0 / 1.5px var(--k),
      var(--q) 100% 0 / var(--k) 1.5px,
      var(--q) 100% 0 / 1.5px var(--k),
      var(--q) 0 100% / var(--k) 1.5px,
      var(--q) 0 100% / 1.5px var(--k),
      var(--q) 100% 100% / var(--k) 1.5px,
      var(--q) 100% 100% / 1.5px var(--k);
    background-repeat: no-repeat;
    background-origin: border-box;
    opacity: 0.5;
  }
  /* A cell an effect asks for wears the colour of that kind of effect: blue is for placing. */
  .cell.ask {
    border: 2px solid var(--ask);
    border-image: none;
    background: color-mix(in srgb, var(--ask) 7%, transparent);
    box-shadow:
      0 0 10px color-mix(in srgb, var(--ask) 50%, transparent),
      inset 0 0 16px color-mix(in srgb, var(--ask) 26%, transparent);
  }
  .cell.ask.hovered {
    background: color-mix(in srgb, var(--ask) 30%, transparent);
  }
  .gains {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 7px;
    display: flex;
    justify-content: center;
    gap: 6px;
  }
  .gains i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #dff0ff;
    box-shadow:
      0 0 0 1.5px #0a1230,
      0 0 7px 1px #4dabf7;
  }

  .pall {
    position: absolute;
    inset: -7px;
    background: radial-gradient(70% 90% at 50% 45%, #04031270, #040312d0);
    opacity: 0;
    transition: opacity 420ms;
    pointer-events: none;
  }
  .pall.on {
    opacity: 1;
  }

  /* ------------------------------------------------------------------ light */
  .lines {
    position: absolute;
    left: 0;
    top: 0;
    overflow: visible;
    pointer-events: none;
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .lines g {
    transition: opacity 220ms;
  }
  .sight {
    stroke: #fff;
    stroke-width: 1.2;
    stroke-dasharray: 2 6;
    opacity: 0.2;
  }
  .sight.met {
    opacity: 0.5;
  }
  /* Every mark is drawn over a dark pass of its own, so it reads on cloth and card alike. */
  .case {
    stroke: #05040c;
    stroke-width: 6.5;
    opacity: 0.62;
  }
  /*
   * A link: a band of light in its constellation's colour. `--g` runs from 0 for a pair to 1 for
   * ten cards, and the light widens and whitens with it.
   */
  .link .case,
  .new .case {
    stroke-width: calc(11px * var(--u));
    opacity: 0.7;
  }
  .glow {
    stroke: var(--c);
    stroke-width: calc((10px + 9px * var(--g)) * var(--u));
    opacity: calc(0.32 + 0.24 * var(--g));
    transition: opacity 200ms;
  }
  .core {
    stroke: color-mix(in srgb, var(--c), #fff3cf 34%);
    stroke-width: calc((4.8px + 1.8px * var(--g)) * var(--u));
    transition: stroke-width 200ms;
  }
  .hot {
    stroke: #fff;
    stroke-width: calc((1.6px + 1.2px * var(--g)) * var(--u));
    opacity: 0.95;
  }
  .link.lit .glow {
    opacity: 0.72;
  }
  .link.lit .core {
    stroke-width: calc((6px + 1.8px * var(--g)) * var(--u));
  }
  /* Burned down: the colour stays, so the figure can still be read; the light has gone out of it. */
  .link.spent .glow,
  .link.spent .hot {
    opacity: 0;
  }
  .link.spent .core {
    stroke: var(--c);
    stroke-width: calc(3.2px * var(--u));
    opacity: 0.66;
  }
  /* Over every card, the raised ones of a winning figure included. */
  .plugs {
    z-index: 5;
  }
  .plugs .plug {
    fill: color-mix(in srgb, var(--c), #fff 22%);
    stroke: #05040c;
    stroke-width: 2.6;
    stroke-linejoin: round;
    paint-order: stroke fill;
  }
  .plugs .pin {
    fill: #fff;
  }
  .plugs .covered {
    opacity: 0;
  }
  .plugs .spent .pin {
    opacity: 0;
  }
  .plugs .spent .plug {
    fill: color-mix(in srgb, var(--c), #0a0a20 22%);
  }
  /* Laid in wide and thin a few times over: soft at its edge without a filter to redraw. */
  .aura path {
    stroke: var(--c);
    opacity: calc(0.05 + 0.045 * var(--g));
    transition: opacity 500ms;
  }
  .aura.spent path {
    opacity: 0.016;
  }
  /* Just made: it runs out from the card that made it, on the heels of the match. */
  .lines:not(.plugs) .born path {
    stroke-dasharray: 1 1.2;
    animation: catch calc(220ms * var(--pace)) ease-out var(--wait) both;
  }
  .lines:not(.plugs) .born.back path {
    animation-name: catch-back;
  }
  @keyframes catch {
    from {
      stroke-dashoffset: 1;
      opacity: 0;
    }
    1% {
      stroke-dashoffset: 1;
    }
  }
  @keyframes catch-back {
    from {
      stroke-dashoffset: -1;
      opacity: 0;
    }
    1% {
      stroke-dashoffset: -1;
    }
  }
  .plugs .born {
    animation: plug calc(200ms * var(--pace)) ease-out calc(var(--wait) + 100ms * var(--pace)) both;
  }
  @keyframes plug {
    from {
      opacity: 0;
    }
  }
  /* The link a hovered play would make: its light is there already, not yet still. */
  .new .glow {
    opacity: 0.6;
    animation: throb 700ms ease-in-out infinite alternate;
  }
  .new .march {
    stroke: #fff;
    stroke-width: calc(3px * var(--u));
    stroke-dasharray: 5 7;
    animation: march 460ms linear infinite;
  }
  .new .hot {
    opacity: 0;
  }
  @keyframes throb {
    to {
      opacity: 0.95;
    }
  }
  @keyframes march {
    to {
      stroke-dashoffset: -12;
    }
  }
  /* A spark that runs along a link that can still be invoked. */
  .running {
    position: absolute;
    left: 0;
    top: -4px;
    height: 8px;
    transform-origin: 0 4px;
    overflow: hidden;
    pointer-events: none;
  }
  .running i {
    position: absolute;
    left: -22px;
    top: 0;
    width: 22px;
    height: 8px;
    background: radial-gradient(60% 50% at 70% 50%, #fff 30%, #fff8 60%, transparent);
    opacity: 0;
    animation: run-on 6.2s linear infinite;
  }
  @keyframes run-on {
    0% {
      transform: none;
      opacity: 1;
    }
    7% {
      transform: translateX(calc(var(--to) + 22px));
      opacity: 1;
    }
    7.1%,
    100% {
      transform: translateX(calc(var(--to) + 22px));
      opacity: 0;
    }
  }
  /* The figure that won: its links turn gold one after another and stay lit. */
  .link.glory .glow {
    stroke: #ffc65c;
    animation: glory-glow calc(420ms * var(--pace)) ease-out var(--wait) both;
  }
  .link.glory .hot {
    animation: glory-hot calc(420ms * var(--pace)) ease-out var(--wait) both;
  }
  @keyframes glory-hot {
    from {
      opacity: 0;
    }
  }
  .link.glory .core {
    stroke: #ffe9a8;
    opacity: 1;
    animation: glory-core calc(420ms * var(--pace)) ease-out var(--wait) both;
  }
  @keyframes glory-glow {
    from {
      opacity: 0.1;
      stroke-width: 6px;
    }
    40% {
      opacity: 1;
      stroke-width: 26px;
    }
    to {
      opacity: 0.55;
      stroke-width: 19px;
    }
  }
  @keyframes glory-core {
    from {
      stroke-width: 3px;
      opacity: 0.4;
    }
    40% {
      stroke-width: 10px;
    }
    to {
      stroke-width: 7px;
      opacity: 1;
    }
  }
  .dark {
    opacity: 0.14;
  }
  .aside {
    opacity: 0.45;
  }

  /* Tracing: a line from the end of the path to the pointer. */
  .tether .case {
    stroke-width: 7;
    opacity: 0.6;
  }
  .tether .ink {
    stroke: #bfe3ff;
    stroke-width: 2.8;
    stroke-dasharray: 7 6;
    animation: tug 380ms linear infinite;
  }
  @keyframes tug {
    to {
      stroke-dashoffset: -13;
    }
  }
  .tether .tip {
    fill: #ffffff;
    stroke: var(--accent);
    stroke-width: 2.2;
  }
  .lost {
    opacity: 0.62;
  }
  .lost .ink {
    stroke: #efe6d2;
    stroke-width: 1.7;
    stroke-dasharray: 4 3.5 2.6 4;
  }
  .lost .case,
  .blocked .case,
  .open .case {
    stroke-width: 5;
    opacity: 0.5;
  }
  .lost-x {
    stroke: #fff;
    stroke-width: 1.9;
  }
  /* Failures stay legible and never outshine a link. */
  .blocked .ink {
    stroke: #e8a294;
    stroke-width: 1.8;
    stroke-dasharray: 4 3 2.8 3.4;
  }
  .blocked {
    opacity: 0.72;
  }
  .wall {
    opacity: 0.8;
  }
  .wall .ink {
    stroke: #ef9486;
    stroke-width: 3;
  }
  .wall.lit {
    opacity: 1;
  }
  .wall.lit .ink {
    stroke: #ffb3a3;
    stroke-width: 3.4;
  }
  .nolink {
    position: absolute;
    translate: -50% -50%;
    z-index: 6;
    padding: 1px 6px;
    border-radius: 3px;
    background: var(--px-tooth), #2a0f18;
    border: 1px solid transparent;
    border-image: var(--tx-edge-salmon-firm);
    color: #ffd9cf;
    font-size: 10px;
    line-height: 14px;
    white-space: nowrap;
    pointer-events: none;
  }
  .nolink.foot {
    left: 50%;
    top: 100%;
    font-size: 12px;
    font-weight: 600;
    line-height: 17px;
  }
  .open {
    opacity: 0.85;
  }
  .open .ink {
    stroke: #f1e4c2;
    stroke-width: 1.9;
    stroke-dasharray: 1.3 3.2;
  }

  /* The path: blue while you draw it, gold once the focus has walked it. */
  .path .case {
    stroke-width: 11;
    opacity: 0.7;
  }
  .path .ink {
    stroke: var(--accent);
    stroke-width: 5;
  }
  .path .again {
    stroke: #e4f3ff;
    stroke-width: 1.8;
    opacity: 0.9;
  }
  .trail {
    transform-box: fill-box;
    transform-origin: 0 50%;
    animation: draw calc(200ms * var(--pace)) ease-in-out both;
  }
  .trail .case {
    stroke: #ffb545;
    stroke-width: 15;
    opacity: 0.4;
  }
  .trail .ink {
    stroke: #ffd98a;
    stroke-width: 6;
  }
  .trail .again {
    stroke: #fff;
    stroke-width: 2.4;
  }
  @keyframes draw {
    from {
      transform: scaleX(0);
    }
  }

  /* ------------------------------------------------------------------ cards */
  .card {
    --tint: transparent;
    padding: 0;
    border: 0;
    background: none;
    cursor: default;
    touch-action: none;
    border-radius: 6px;
    /* It lies on the cloth, and the light of its constellation falls round it. */
    box-shadow:
      0 7px 12px -1px #04030cb8,
      0 0 0 0 transparent;
    transition: box-shadow 260ms;
    /* Each card is painted once into its own layer: dimming, moving and the marks drawn round it never redraw it. */
    will-change: opacity;
  }
  .card.starry {
    --tint: color-mix(in srgb, var(--c) calc(30% + 34% * var(--g)), transparent);
    box-shadow:
      0 7px 12px -1px #04030cb8,
      0 0 calc(9px + 15px * var(--g)) calc(1px + 2px * var(--g)) var(--tint);
  }
  /* The hatched shadow a card throws under its foot and down its right side. */
  .card::before {
    content: "";
    position: absolute;
    left: 0;
    top: 0;
    width: calc(var(--w) + 10px);
    height: calc(var(--h) + 10px);
    z-index: -1;
    background: var(--cast) no-repeat;
    pointer-events: none;
    transition: opacity 260ms;
  }
  .body {
    position: absolute;
    inset: 0;
    border-radius: 6px;
    transition:
      scale 220ms cubic-bezier(0.2, 0.8, 0.2, 1),
      translate 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  /* A card's state is a line drawn round it at its own size (see cardRings); the ones that
     glowed carry light: soft strokes following the line, fainter further out. */
  .body::before {
    content: "";
    position: absolute;
    inset: -9px;
    background: center / 100% 100% no-repeat;
    opacity: 0;
    pointer-events: none;
    z-index: 1;
  }
  /* A ring lies on the cloth: it waits for a card that is going over. */
  .card:has(:global(.turner.flip)) .body::before {
    opacity: 0;
  }
  /* Set back by a dark glaze, never by letting the cloth show through it. */
  .body::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 1;
    border-radius: 6px;
    background: #07071c;
    opacity: 0;
    transition: opacity 160ms;
    pointer-events: none;
  }
  .hush .body::after {
    opacity: 0.3;
  }
  .dim .body::after {
    opacity: 0.54;
  }
  .card.dim {
    --tint: transparent;
  }
  /* What stands proud of a card goes back with it. */
  .card.dim :global(:is(.ward, .rev, .sigils)) {
    opacity: 0.4;
  }
  .card.ready {
    cursor: pointer;
  }
  .card.ready:hover .body {
    translate: 0 -3px;
    scale: 1.025;
  }
  .card.ready:hover .body::before {
    background-image: var(--r-white);
    opacity: 1;
  }
  .card:is(.ready, .pick, .next, .onpath):active .body {
    translate: 0 0;
    scale: 0.975;
    transition-duration: 60ms;
  }
  .card.fresh .body::before {
    background-image: var(--r-white-glow);
    opacity: 1;
  }

  /* Spent: it has burned down. It lies flat, no light round it, an ember left along its edge. */
  .card.spent {
    box-shadow: 0 1px 2px #04030c80;
    transition-duration: 260ms;
  }
  .card.spent::before {
    opacity: 0;
  }
  .card.spent .body {
    scale: 0.955;
    transition-duration: 260ms;
  }

  .card.onpath,
  .card.next,
  .card.end,
  .card.pick {
    cursor: pointer;
  }
  .card.onpath .body::before {
    background-image: var(--r-accent-path);
    opacity: 1;
  }
  .asking .card.onpath .body::before {
    opacity: 0;
  }
  .card.next .body::before {
    background-image: var(--r-accent-glow);
    opacity: 1;
    animation: beckon 1.3s ease-in-out infinite;
  }
  .card.end .body::before {
    background-image: var(--r-accent-soft);
    opacity: 1;
  }
  /* The card the pointer is on while tracing: the step it would add, as bright as it gets. */
  .card.onpath.trying .body::before,
  .card.next:hover .body::before {
    background-image: var(--r-hot);
    animation: none;
  }
  .card.pick .body::before {
    background-image: var(--r-accent-glow);
    opacity: 1;
    animation: beckon 1s ease-in-out infinite;
  }
  .asking .card.pick {
    box-shadow:
      0 7px 12px -1px #04030cb8,
      0 0 18px 3px color-mix(in srgb, var(--ask) 62%, transparent);
  }
  .asking .card.pick .body::before {
    background-image: var(--pick);
  }
  .card.pick:hover .body {
    scale: 1.04;
    translate: 0 -3px;
  }
  .card.pick:hover .body::before {
    animation: none;
    outline: 2px solid var(--ask);
    outline-offset: -2px;
    border-radius: 12px;
  }
  .card.picked .body::before {
    background-image: var(--r-white);
    opacity: 1;
    animation: none;
  }
  .card.ghosted .body::after {
    opacity: 0.8;
  }
  .card.hit {
    z-index: 3;
  }
  .card.hit .body::before {
    background-image: var(--r-hit);
    opacity: 1;
    animation: none;
  }
  @keyframes beckon {
    50% {
      opacity: 0.62;
    }
  }
  .card.crowned .body::before {
    background-image: var(--r-lift);
    opacity: 1;
  }
  .card.glory {
    z-index: 4;
  }
  .card.glory .body {
    animation: glory calc(520ms * var(--pace)) cubic-bezier(0.2, 0.9, 0.3, 1) var(--wait) both;
  }
  .card.glory .body::before {
    background-image: var(--r-lift);
    animation: glory-ring calc(520ms * var(--pace)) ease-out var(--wait) both;
  }
  .card.glory .body::after {
    animation: glory-lift calc(420ms * var(--pace)) ease-out var(--wait) both;
  }
  @keyframes glory-lift {
    from {
      opacity: 0.62;
    }
    to {
      opacity: 0;
    }
  }
  @keyframes glory {
    from {
      transform: none;
    }
    35% {
      transform: translateY(-9px) scale(1.12);
    }
    to {
      transform: translateY(-4px) scale(1.045);
    }
  }
  @keyframes glory-ring {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  /* Path numbers: a blue disc coloured in by hand. */
  .step {
    --d: clamp(26px, calc(var(--w) * 0.3), 38px);
    position: absolute;
    left: 50%;
    top: calc(var(--d) * -0.62);
    translate: -50% 0;
    z-index: 4;
    width: var(--d);
    height: var(--d);
    /* The disc is drawn a little larger than its box, with a dark key round it. */
    background: var(--tx-disc-accent) center / 122% 122% no-repeat;
    color: #04101f;
    font-size: calc(var(--d) * 0.68);
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    line-height: var(--d);
    text-align: center;
    pointer-events: none;
  }
  /* The step a click would add: gold and beating. */
  .step.pending {
    background-image: var(--tx-disc-pending);
    color: #2a1500;
    animation: beat 560ms ease-in-out infinite alternate;
  }
  @keyframes beat {
    from {
      scale: 0.94;
    }
    to {
      scale: 1.16;
    }
  }
  /* While the invoke plays: gold as the focus reaches it, waiting until then. */
  .step.done {
    background-image: var(--tx-disc-pending);
    color: #2a1500;
    animation: reach calc(260ms * var(--pace)) cubic-bezier(0.3, 1.6, 0.5, 1);
  }
  @keyframes reach {
    from {
      scale: 0.7;
    }
    50% {
      scale: 1.32;
    }
  }
  .step.ahead {
    opacity: 0.55;
    scale: 0.86;
  }
  .flipped .step {
    top: auto;
    bottom: calc(var(--d) * -0.62);
  }

  .ghost {
    pointer-events: none;
    border-radius: 6px;
    box-shadow: 0 14px 20px -2px #04030cc0;
  }
  .ghost .body {
    translate: 0 -4px;
    opacity: 0.9;
  }
  .ghost .body::before {
    background-image: var(--r-hot);
    opacity: 1;
  }
  .ghost.lone .body::before {
    background-image: var(--r-lone);
  }

  .badge {
    position: absolute;
    left: 0;
    top: 0;
    width: 20px;
    height: 20px;
    box-sizing: border-box;
    border-radius: 50%;
    border: 1.8px solid var(--c, #cdbf9c);
    background: #0a0612;
    box-shadow: 0 0 0 1.5px #05040c;
    color: #fff6df;
    font-size: 11.5px;
    font-weight: 700;
    line-height: 16.4px;
    text-align: center;
    pointer-events: none;
    z-index: 2;
  }
  .badge.spent {
    border-color: color-mix(in srgb, var(--c, #cdbf9c) 55%, #0a0612);
    color: #c9bb9a;
  }
  .badge.lit {
    background: var(--c, #dcb968);
    color: #120b1a;
  }

  .focus {
    --s: calc(44px * var(--u));
    position: absolute;
    left: calc(var(--s) / -2);
    top: calc(var(--s) / -2);
    width: var(--s);
    height: var(--s);
    pointer-events: none;
    z-index: 5;
    transition: transform calc(200ms * var(--pace)) cubic-bezier(0.45, 0, 0.2, 1);
    animation: form calc(260ms * var(--pace)) cubic-bezier(0.3, 1.5, 0.5, 1) both;
  }
  @keyframes form {
    from {
      scale: 0;
      opacity: 0;
    }
    60% {
      scale: 1.35;
      opacity: 1;
    }
  }
  .focus svg {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: visible;
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
    animation: turn 6s linear infinite;
  }
  .focus .rays {
    fill: #ffe9b0;
    stroke: #05040c;
    stroke-width: 0.5;
    paint-order: stroke fill;
  }
  .focus .shade {
    stroke: var(--accent);
    stroke-width: 1.6;
    opacity: 0.4;
  }
  .focus .halo {
    stroke: #8fc8ff;
    stroke-width: 1.8;
  }
  .focus .halo.again {
    stroke-width: 1;
    opacity: 0.6;
  }
  .focus .star {
    fill: #fff;
    stroke: #05040c;
    stroke-width: 0.8;
  }
  .focus .core {
    fill: var(--accent);
  }
  .focus.moving svg {
    animation-duration: 1.2s;
  }
  @keyframes turn {
    to {
      rotate: 360deg;
    }
  }

  .still :is(.body, .focus) {
    transition: none;
  }
  /* Not inside :is(): it takes no pseudo-elements. */
  .still .card .body::before,
  .still .cell.invite::after {
    animation: none;
  }
  .still :is(.focus, .focus svg, .trail, .glow, .march, .tether .ink, .step) {
    animation: none;
  }
  .still .cell.invite::after {
    opacity: 1;
  }
  .still .lines:not(.plugs) .born path {
    stroke-dasharray: none;
    animation: none;
  }
  .still .card.glory .body {
    animation: none;
  }
</style>
