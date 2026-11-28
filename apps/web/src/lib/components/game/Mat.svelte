<!--
  One player's mat: cells, cards, sight lines, constellation badges, the focus token and
  effect bursts. All in mat pixels; the opponent's mat is turned 180° as a whole so it
  reads as across a table.
-->
<script lang="ts">
  import { cap, terms } from "#lib/terms.svelte.ts";
  import { cubicOut } from "svelte/easing";
  import {
    type CardId,
    type Cell,
    type Seat,
    type Slot,
    activePorts,
    constellations,
    getCard,
    indexCell,
    sightlines,
    type Port,
  } from "@asterism/game";
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import { SUIT_COLORS, SUIT_NAMES, renderSymbol } from "@asterism/card-art";
  import { type Table, flightFrom } from "#lib/game/table.svelte.ts";
  import {
    ACCENT,
    KIND_COLOR,
    type Geo,
    OPPOSITE,
    STEP,
    cellBox,
    cellCenter,
    portPoint,
  } from "#lib/game/geo.ts";
  import type { LookConfig } from "#lib/look.ts";
  import { cardRings, castShadow, ringPath, seedOf, sightLine } from "#lib/game/marks.ts";
  import { rng, stroke } from "#lib/theme/pencil.ts";

  let {
    table,
    mat,
    geo,
    flipped,
    look,
    detail = "tiny",
  }: {
    table: Table;
    mat: Seat;
    geo: Geo;
    flipped: boolean;
    look: LookConfig;
    /** Card detail: `medium` draws names and text once cards are big enough to read. */
    detail?: "tiny" | "medium";
  } = $props();

  /** Face-down label size: up to 14% of the card, small enough that its longest word fits whole. */
  const knownSize = (name: string) => {
    const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
    return Math.max(5.5, Math.min(13, geo.w * 0.14, geo.w / (longest * 0.62)));
  };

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

  let cells = $derived(
    Array.from({ length: config.cols * config.rows }, (_, i) => indexCell(config, i)),
  );
  let slots = $derived(
    view.mats[mat].flatMap((slot, i) => (slot ? [{ slot, cell: indexCell(config, i) }] : [])),
  );
  let where = $derived(new Map(slots.map((s) => [s.slot.id, s.cell])));
  /** Cells by card id on the drawn board (ghost included). */
  let boardWhere = $derived(
    new Map(
      board.mats[mat].flatMap((s, i) => (s ? [[s.id, indexCell(config, i)] as const] : [])),
    ),
  );

  const pairKey = (a: CardId, b: CardId) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const linkSet = (b: typeof board) =>
    new Set(sightlines(b, mat).flatMap((l) => (l.connected && l.hit ? [pairKey(l.from, l.hit)] : [])));
  let before = $derived(ghost ? linkSet(view) : null);

  let groups = $derived(constellations(board, mat));
  let groupOf = $derived(new Map(groups.flatMap((g, i) => g.cards.map((c) => [c, i] as const))));
  /** Constellation highlighted by hover or by the invoke being built. */
  let focusGroup = $derived.by(() => {
    const m = table.mode;
    const id = m.t === "invoke" ? m.path[0] : table.hoverCard;
    return id !== undefined && id !== null ? groupOf.get(id) ?? null : null;
  });

  /** A wall sits just short of the card that does not answer: half the gap, at most 8px off it. */
  const wallAt = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const back = Math.min(len / 2, 8) / len;
    return { x: b.x - (b.x - a.x) * back, y: b.y - (b.y - a.y) * back };
  };

  type Line = {
    key: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    state: "link" | "new" | "lost" | "blocked" | "open";
    group: number | null;
    spent: boolean;
  };
  /** Each line is drawn by hand once, from its key: it does not redraw itself as the game goes on. */
  const drawn = (l: Line) => ({ ...l, ...sightLine(l.key, l.x1, l.y1, l.x2, l.y2) });

  let lines = $derived.by(() => {
    const out: Line[] = [];
    const seen = new Set<string>();
    const after = new Set<string>();
    for (const l of sightlines(board, mat)) {
      const from = boardWhere.get(l.from)!;
      const p1 = portPoint(geo, from, l.port);
      const group = groupOf.get(l.from) ?? null;
      const spent = showSpent && group !== null && groups[group]!.spent;
      if (l.hit && l.connected) {
        const key = pairKey(l.from, l.hit);
        after.add(key);
        if (seen.has(key)) continue;
        seen.add(key);
        const p2 = portPoint(geo, boardWhere.get(l.hit)!, OPPOSITE[l.port]);
        const fresh = before !== null && !before.has(key);
        out.push({ key, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, state: fresh ? "new" : "link", group, spent });
      } else if (l.hit) {
        // A port facing a card with no port back: it reaches halfway and meets a wall.
        const w = wallAt(p1, portPoint(geo, boardWhere.get(l.hit)!, OPPOSITE[l.port]));
        out.push({ key: `${l.from}:${l.port}`, x1: p1.x, y1: p1.y, x2: w.x, y2: w.y, state: "blocked", group, spent });
      } else {
        const len = Math.min(l.port === "N" || l.port === "S" ? geo.gy * 0.7 : geo.gx * 0.45, 22);
        const d = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] }[l.port] as [number, number];
        out.push({
          key: `${l.from}:${l.port}`,
          x1: p1.x,
          y1: p1.y,
          x2: p1.x + d[0] * len,
          y2: p1.y + d[1] * len,
          state: "open",
          group,
          spent,
        });
      }
    }
    // Links the hovered play would break.
    if (before)
      for (const l of sightlines(view, mat)) {
        if (!l.connected || !l.hit) continue;
        const key = pairKey(l.from, l.hit);
        if (after.has(key) || seen.has(`lost:${key}`)) continue;
        seen.add(`lost:${key}`);
        const a = where.get(l.from)!;
        const b = where.get(l.hit)!;
        const p1 = portPoint(geo, a, l.port);
        const p2 = portPoint(geo, b, OPPOSITE[l.port]);
        out.push({ key: `lost:${key}`, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, state: "lost", group: null, spent: false });
      }
    return out.map(drawn);
  });

  /**
   * Where two face-up cards see each other but are not linked: a wall halfway between them.
   * Drawn for every port that meets no port back, and, for the hovered card, also where
   * neither side has a port, labelled so the reason is on the board.
   */
  let walls = $derived.by(() => {
    const out: { key: string; x: number; y: number; port: Port; lit: boolean; label: string | null }[] = [];
    // While tracing, the step numbers own the gaps: no hover labels then.
    const hov = table.mode.t === "invoke" ? null : table.hoverCard;
    const slotOf = new Map(board.mats[mat].flatMap((s) => (s ? [[s.id, s] as const] : [])));
    const facing = new Set<string>();
    for (const l of sightlines(board, mat)) {
      if (!l.hit || l.connected) continue;
      const a = portPoint(geo, boardWhere.get(l.from)!, l.port);
      const b = portPoint(geo, boardWhere.get(l.hit)!, OPPOSITE[l.port]);
      facing.add(pairKey(l.from, l.hit));
      const lit = hov === l.from || hov === l.hit;
      const down = slotOf.get(l.hit)?.face === "down";
      out.push({ key: `w:${l.from}:${l.port}`, ...wallAt(a, b), port: l.port, lit, label: lit ? (down ? "face down: blocks" : "no port back") : null });
    }
    const h = hov ? slotOf.get(hov) : undefined;
    const at = hov ? boardWhere.get(hov) : undefined;
    if (h && at && h.face === "up") {
      const open = activePorts(h, config);
      for (const port of ["N", "E", "S", "W"] as const) {
        if (open.includes(port)) continue;
        const [dx, dy] = STEP[port];
        let x = at.x + dx;
        let y = at.y + dy;
        while (x >= 0 && y >= 0 && x < config.cols && y < config.rows) {
          const o = board.mats[mat][y * config.cols + x];
          if (o) {
            // Their port facing us is drawn above; here neither side has one.
            if (o.face === "up" && !facing.has(pairKey(h.id, o.id))) {
              const a = portPoint(geo, at, port);
              const b = portPoint(geo, { x, y }, OPPOSITE[port]);
              // Beside the hovered card (half a gap out), not in an empty cell halfway to the other.
              const reach = Math.min(0.5, ((dx ? geo.gx : geo.gy) / 2) / (Math.hypot(b.x - a.x, b.y - a.y) || 1));
              out.push({ key: `c:${h.id}:${port}`, x: a.x + (b.x - a.x) * reach, y: a.y + (b.y - a.y) * reach, port, lit: true, label: "no ports" });
            }
            break;
          }
          x += dx;
          y += dy;
        }
      }
    }
    const r = Math.min(9, geo.w * 0.16);
    return out.map((w) => {
      const v = w.port === "N" || w.port === "S";
      return { ...w, ...sightLine(w.key, v ? w.x - r : w.x, v ? w.y : w.y - r, v ? w.x + r : w.x, v ? w.y : w.y + r) };
    });
  });

  /** One badge per constellation, at its first card. */
  let badges = $derived(
    groups.map((g, i) => {
      const c = boardWhere.get(g.cards[0]!)!;
      const b = cellBox(geo, c);
      return { i, x: b.x, y: b.y, power: g.power, size: g.cards.length, spent: showSpent && g.spent };
    }),
  );

  let ghostCell = $derived(ghost ? (table.pendingPlay?.cell ?? null) : null);
  /**
   * The hovered play would link to nothing although you have face-up cards here it could have
   * joined: still allowed, but said loudly. A face-down blocker never links, so it is not one.
   */
  let lone = $derived.by(() => {
    const m = table.mode;
    if (!ghost || !mine || m.t !== "play" || m.placement === "down") return false;
    const s = table.ghostSummary;
    return !!s && s.gained === 0 && s.size === 1 && view.mats[mat].some((x) => x?.face === "up");
  });

  /** A drag that traces a path: the card it began on, and whether it has changed the path yet. */
  let pull: { from: CardId; moved: boolean } | null = null;
  /** The click that ends such a drag is part of the drag, not a click on the card. */
  let swallow = false;
  /** The pointer in mat pixels while tracing, for the line that follows it. */
  let pointer = $state.raw<{ x: number; y: number } | null>(null);
  let linesEl = $state<SVGSVGElement>();

  const pullStart = (e: PointerEvent, slot: Slot) => {
    swallow = false;
    if (e.button !== 0 || !mine) return;
    const m = table.mode;
    if (!table.invokable.has(slot.id) && !(m.t === "invoke" && m.path.includes(slot.id))) return;
    pull = { from: slot.id, moved: false };
    // Touch holds the pointer on the card it went down on: let it reach the others.
    const el = e.currentTarget as HTMLElement;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
  };
  const pullOver = (e: PointerEvent, slot: Slot) => {
    if (!pull) return;
    if (!(e.buttons & 1)) return (pull = null);
    if (slot.id === pull.from && !pull.moved) return;
    if (!table.dragFrom(pull.from)) return (pull = null);
    if (table.dragTo(slot.id)) {
      pull.moved = true;
      touchEnd();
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
  let ghostDef = $derived.by(() => {
    const m = table.mode;
    if (!ghost || m.t !== "play") return null;
    return view.hand.find((h) => h.id === m.card)?.def ?? null;
  });

  let path = $derived.by(() => {
    const p = table.animating ? table.fxPath : table.mode.t === "invoke" ? table.shownPath : table.fxPath;
    if (!p || p.length === 0 || !p.every((id) => where.has(id))) return null;
    const pts = p.map((id) => cellCenter(geo, where.get(id)!));
    return pts.slice(1).map((b, i) => sightLine(`path:${p[i]}>${p[i + 1]}`, pts[i]!.x, pts[i]!.y, b.x, b.y));
  });
  /** While an invoke plays, the trail runs only as far as the focus has travelled. */
  let trail = $derived.by(() => {
    const p = table.fxPath;
    if (!table.animating || !p || !p.every((id) => where.has(id))) return [];
    const upto = table.focus ? p.indexOf(table.focus) : 0;
    const pts = p.slice(0, Math.max(0, upto) + 1).map((id) => cellCenter(geo, where.get(id)!));
    return pts.slice(1).map((b, i) => {
      const a = pts[i]!;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const key = `${p[i]}>${p[i + 1]}`;
      // Drawn along x from the card it leaves, then turned into place, so it can be drawn in by scaling.
      return { key, a, turn: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI, ...sightLine(`trail:${key}`, 0, 0, len, 0) };
    });
  });
  /** The shadow every card on this mat throws, and the lines drawn round them, at their size. */
  let cast = $derived(castShadow(geo.w, geo.h));
  let rings = $derived(cardRings(geo.w, geo.h));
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

  let focusAt = $derived.by(() => {
    const m = table.mode;
    const id = table.focus ?? (m.t === "invoke" && !table.animating ? m.path[m.path.length - 1] : null);
    const c = id ? where.get(id) : undefined;
    return c ? cellCenter(geo, c) : null;
  });

  let pulses = $derived(
    table.pulses.flatMap((p) => {
      const c = where.get(p.card);
      return c ? [{ ...p, at: cellCenter(geo, c) }] : [];
    }),
  );

  const spotClass = (cell: Cell) => ({
    invite,
    target: table.isSpot(table.playSpots, mat, cell) || table.isSpot(table.promptSpots, mat, cell),
    hovered: table.hover?.mat === mat && table.hover.cell.x === cell.x && table.hover.cell.y === cell.y,
  });

  const cardState = (slot: Slot) => {
    const m = table.mode;
    const id = slot.id;
    const p = table.prompt;
    const g = groupOf.get(id);
    return {
      spent: showSpent && slot.spent,
      fresh: table.fresh.has(id),
      onpath: m.t === "invoke" && table.shownPath.includes(id),
      trying: m.t === "invoke" && table.hoverCard === id && !m.path.includes(id),
      next: m.t === "invoke" && table.nextSteps.has(id) && !table.shownPath.includes(id),
      end: m.t === "invoke" && table.pathEnds.has(id) && !table.nextSteps.has(id) && !table.shownPath.includes(id),
      ready: m.t === "idle" && !p && mine && (table.invokable.has(id) || table.flippable.has(id)),
      pick: !!p && table.promptCards.has(id),
      dim:
        (!!p && p.type === "chooseCard" && !table.promptCards.has(id)) ||
        (m.t === "invoke" && g !== focusGroup) ||
        (m.t === "idle" && !p && focusGroup !== null && g !== focusGroup && mine),
      picked: view.resolving?.picked === id,
      hit: table.hits.has(id),
      ghosted: ghost !== null && ghostCell !== null && where.get(id)?.x === ghostCell.x && where.get(id)?.y === ghostCell.y,
    };
  };

  const reduced = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  const arrive = (_: Element) => ({
    duration: reduced ? 0 : 320,
    easing: cubicOut,
    css: (t: number) => `opacity:${t}; scale:${1.18 - 0.18 * t}`,
  });
  const leave = (_: Element) => ({
    duration: reduced ? 0 : 380,
    easing: cubicOut,
    css: (t: number) => `opacity:${t}; scale:${0.8 + 0.2 * t}`,
  });

  /** The focus token: a ring gone round twice with a little shading inside, and a four-pointed star cut by hand. */
  const FOCUS = (() => {
    const r = rng(404);
    const j = () => (r() - 0.5) * 1.3;
    const tips = [0, 1, 2, 3].map((i) => (i * Math.PI) / 2 - Math.PI / 2);
    const star = tips
      .map((a, i) => {
        const tip = 14.2 + r() * 1.6;
        const b = a + Math.PI / 4;
        return `${i ? "L" : "M"}${(Math.cos(a) * tip + j() * 0.4).toFixed(1)} ${(Math.sin(a) * tip + j() * 0.4).toFixed(1)}L${(Math.cos(b) * 4.5 + j() * 0.5).toFixed(1)} ${(Math.sin(b) * 4.5 + j() * 0.5).toFixed(1)}`;
      })
      .join("");
    let shade = "";
    for (let y = -9; y < 10; y += 2.6) {
      const half = Math.sqrt(144 - y * y) * (0.7 + r() * 0.2);
      shade += stroke(r, -half, y + j() * 0.4, half * (0.6 + r() * 0.4), y + j() * 0.4, 0.5, 9999);
    }
    // Its light: short rays leaving the ring, each thinning to a point, long and short by turns.
    let rays = "";
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283 + (r() - 0.5) * 0.14;
      const from = 15.2 + r() * 1.2;
      const to = from + (i % 2 ? 3.5 : 7.5) * (0.8 + r() * 0.5);
      const half = 0.85;
      const at = (rad: number, side: number) => `${(Math.cos(a) * rad - Math.sin(a) * side).toFixed(1)} ${(Math.sin(a) * rad + Math.cos(a) * side).toFixed(1)}`;
      rays += `M${at(from, -half)}L${at(to, j() * 0.4)}L${at(from, half)}Z`;
    }
    return { ring: ringPath(r, 0, 0, 13, 1.1, 0.06), again: ringPath(r, 0.4, -0.3, 11.6, 0.7, 0.06), shade, rays, star: `${star}Z` };
  })();

  let press: ReturnType<typeof setTimeout> | null = null;
  const inspectOf = (slot: Slot) => ({
    def: slot.def,
    reversed: slot.reversed,
    id: slot.id,
    faceDown: slot.face === "down",
    over: mat,
    slot: { spent: showSpent && slot.spent, ward: slot.ward, sigils: slot.sigils, mine },
  });
  const touchStart = (e: PointerEvent, slot: Slot) => {
    if (e.pointerType !== "touch") return;
    press = setTimeout(() => table.pin(inspectOf(slot)), 450);
  };
  const touchEnd = () => {
    if (press) clearTimeout(press);
    press = null;
  };
</script>

<svelte:window onpointerup={pullEnd} onpointercancel={() => (pull = null)} />

<div
  class="mat"
  class:flipped
  style={rings}
  style:width="{geo.width}px"
  style:height="{geo.height}px"
  style:--w="{geo.w}px"
  style:--h="{geo.h}px"
  style:--ring="{Math.max(36, geo.w * 0.95)}px"
  style:--cast={cast}
  onpointermove={track}
  onpointerleave={() => (pointer = null)}
  role="presentation"
>
  {#each cells as cell (cell.y * config.cols + cell.x)}
    {@const b = cellBox(geo, cell)}
    <div
      class={["cell", spotClass(cell)]}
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
    ></div>
  {/each}

  <svg class="lines" width={geo.width} height={geo.height} aria-hidden="true" bind:this={linesEl}>
    {#each lines as l (l.key)}
      <g class={[l.state, { spent: l.spent, lit: focusGroup !== null && l.group === focusGroup }]}>
        <path d={l.d} class="case" />
        <path d={l.d} class="ink" />
        {#if l.again}<path d={l.again} class="again" />{/if}
        {#if l.state === "lost"}
          {@const mx = (l.x1 + l.x2) / 2}
          {@const my = (l.y1 + l.y2) / 2}
          {@const x = sightLine(`x:${l.key}`, mx - 4.5, my - 4.5, mx + 4.5, my + 4.5).d + sightLine(`y:${l.key}`, mx + 4.5, my - 4.5, mx - 4.5, my + 4.5).d}
          <path d={x} class="case" />
          <path d={x} class="lost-x" />
        {/if}
      </g>
    {/each}
    {#each walls as w (w.key)}
      <g class={["wall", { lit: w.lit }]}>
        <path d={w.d} class="case" />
        <path d={w.d} class="ink" />
        {#if w.again}<path d={w.again} class="again" />{/if}
      </g>
    {/each}
    {#if table.animating}
      {#each trail as seg (seg.key)}
        <g transform="translate({seg.a.x} {seg.a.y}) rotate({seg.turn})">
          <g class="trail">
            <path d={seg.d} class="case" />
            <path d={seg.d} class="ink" />
            {#if seg.again}<path d={seg.again} class="again" />{/if}
          </g>
        </g>
      {/each}
    {:else if path && path.length > 0}
      <g class="path">
        {#each path as seg, i (i)}
          <path d={seg.d} class="case" />
          <path d={seg.d} class="ink" />
          {#if seg.again}<path d={seg.again} class="again" />{/if}
        {/each}
      </g>
    {/if}
    {#if tether}
      <g class="tether">
        <line x1={tether.a.x} y1={tether.a.y} x2={tether.b.x} y2={tether.b.y} class="case" />
        <line x1={tether.a.x} y1={tether.a.y} x2={tether.b.x} y2={tether.b.y} class="ink" />
        <circle cx={tether.b.x} cy={tether.b.y} r="4.5" class="tip" />
      </g>
    {/if}
  </svg>

  {#each slots as { slot, cell } (slot.id)}
    {@const b = cellBox(geo, cell)}
    {@const def = slot.def ? getCard(slot.def) : null}
    <button
      type="button"
      class={["card", cardState(slot)]}
      style:transform="translate({b.x}px, {b.y}px)"
      data-kind={table.hits.get(slot.id) ?? null}
      data-spot="{mat},{cell.x},{cell.y}"
      data-card={slot.id}
      aria-label={slot.face === "down" ? "Face-down card" : (def?.name ?? "Card")}
      in:arrive
      out:leave
      onclick={() => (swallow ? (swallow = false) : table.clickCard(slot.id, { mat, cell }))}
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
        table.pin(inspectOf(slot));
      }}
    >
      <CardFace
        card={def}
        size={detail}
        {look}
        width={geo.w}
        state={{
          face: slot.face,
          reversed: slot.reversed,
          reversedView: turned,
          spent: showSpent && slot.spent,
          ward: slot.ward,
          sigils: slot.sigils,
        }}
      />
      {#if slot.face === "down" && def}
        {@const suit = def.suit ? SUIT_NAMES[def.suit] : null}
        <span
          class="known"
          style:font-size="{knownSize(def.name)}px"
          title="Face down{suit ? `, ${suit}` : ''}: only you can see it"
        >
          {#if def.suit}<i class="smark" aria-label={suit}>{@html renderSymbol(def.suit, { color: SUIT_COLORS[def.suit] })}</i>{/if}{def.name}
        </span>
      {/if}
      {#if slot.face === "up" && def && detail === "tiny"}
        <span class="known nm" style:font-size="{knownSize(def.name) * 0.9}px">{def.name}</span>
      {/if}
      {#if slot.face === "up" && slot.reversed}
        <span class="rev" style:font-size="{geo.w >= 84 ? 11 : 9.5}px">{geo.w >= 60 ? "Reversed" : "Rev"}</span>
      {/if}
      {#if table.mode.t === "invoke" && table.shownPath.includes(slot.id)}
        {@const at = table.shownPath.indexOf(slot.id)}
        <span class={["step", { pending: at >= table.mode.path.length, aside: slot.face === "up" && slot.reversed }]}>{at + 1}</span>
      {/if}
    </button>
  {/each}

  {#if ghostCell && ghost}
    {@const b = cellBox(geo, ghostCell)}
    {@const m = table.mode}
    <div class={["ghost", { lone }]} style:transform="translate({b.x}px, {b.y}px)">
      {#if lone}
        <!-- Red running round the cell and washing over it: nothing here would link. -->
        <svg class="alarm" viewBox="0 0 {geo.w} {geo.h}" aria-hidden="true">
          <rect x="1.5" y="1.5" width={geo.w - 3} height={geo.h - 3} rx="6" class="wash" />
          <rect x="1.5" y="1.5" width={geo.w - 3} height={geo.h - 3} rx="6" class="case" />
          <rect x="1.5" y="1.5" width={geo.w - 3} height={geo.h - 3} rx="6" class="run" />
        </svg>
        <span class="nolink loud">no link here</span>
      {/if}
      <CardFace
        card={ghostDef ? getCard(ghostDef) : null}
        size={detail}
        {look}
        width={geo.w}
        state={{
          face: m.t === "play" && m.placement === "down" ? "down" : "up",
          reversed: m.t === "play" && m.placement === "reversed",
          reversedView: turned,
        }}
      />
    </div>
  {/if}

  {#each walls.filter((w) => w.label) as w (w.key)}
    <span class="nolink" style:left="{w.x}px" style:top="{w.y}px">{w.label}</span>
  {/each}

  {#each badges as g (g.i)}
    <span
      class={["badge", { spent: g.spent, lit: focusGroup === g.i }]}
      style:left="{g.x - 9}px"
      style:top="{g.y - 9}px"
      title="{cap(terms.constellation)} of {g.size}, power {g.power}"
    >{g.power}</span>
  {/each}

  {#if focusAt}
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
  {/if}

  {#each pulses as p (p.id)}
    <span
      class={["pulse", { source: p.source, faint: p.faint }]}
      style:--c={KIND_COLOR[p.kind]}
      data-kind={p.kind}
      style:transform="translate({p.at.x}px, {p.at.y}px)"
    >
      <i class="ring"></i>
      {#if p.label}<b class="fxlabel">{p.label}</b>{/if}
      {#if !p.faint}
        {#each Array.from({ length: p.source ? 10 : 6 }, (_, i) => i) as i (i)}
          {@const a = (i / (p.source ? 10 : 6)) * Math.PI * 2 + p.id}
          {@const r = (p.source ? 34 : 24) + ((p.id * 7 + i * 13) % 14)}
          <i class="spark" style:--dx="{Math.cos(a) * r}px" style:--dy="{Math.sin(a) * r}px"></i>
        {/each}
      {/if}
    </span>
  {/each}
</div>

<style>
  .mat {
    position: relative;
    --accent: #4dabf7;
  }
  .flipped {
    rotate: 180deg;
  }
  .flipped :is(.badge, .step, .known, .nolink, .rev) {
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
  /* The empty slot itself is pencilled on the cloth (see Cloth); a cell only shows its state. */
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
    transition: opacity 150ms;
  }
  /* Every mark is drawn over a dark pass of its own, so it reads on cloth and card alike. */
  .case {
    stroke: #05040c;
    stroke-width: 6.5;
    opacity: 0.62;
  }
  .link {
    opacity: 0.94;
  }
  .link .ink {
    stroke: #f6ecd4;
    stroke-width: 2.6;
  }
  .link .again {
    stroke: #fff;
    stroke-width: 1.4;
    opacity: 0.75;
  }
  .link.lit {
    opacity: 1;
  }
  .link.lit .ink {
    stroke: #fff;
    stroke-width: 3.2;
  }
  .link.spent {
    opacity: 0.3;
  }
  /* The link a hovered play would make: the brightest line on the mat, with light running along it. */
  .new .case {
    stroke: #2f9bff;
    stroke-width: 13;
    opacity: 0.5;
    animation: throb 700ms ease-in-out infinite alternate;
  }
  .new .ink {
    stroke: #ffffff;
    stroke-width: 4.6;
  }
  .new .again {
    stroke: #6cc4ff;
    stroke-width: 2.6;
    opacity: 1;
    stroke-dasharray: 5 6;
    animation: run 420ms linear infinite;
  }
  @keyframes throb {
    to {
      opacity: 0.85;
    }
  }
  @keyframes run {
    to {
      stroke-dashoffset: -11;
    }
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
    animation: run 380ms linear infinite reverse;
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
    stroke-width: 5.5;
    opacity: 0.55;
  }
  .lost .again,
  .blocked .again,
  .open .again {
    display: none;
  }
  .lost-x {
    stroke: #fff;
    stroke-width: 1.9;
  }
  .blocked {
    opacity: 1;
  }
  .blocked .ink {
    stroke: #f4bcae;
    stroke-width: 2.3;
    stroke-dasharray: 4 3 2.8 3.4;
  }
  .wall {
    opacity: 0.95;
  }
  .wall .ink {
    stroke: #ef9486;
    stroke-width: 3.2;
  }
  .wall .again {
    stroke: #ffc9bd;
    stroke-width: 1;
    opacity: 0.6;
  }
  .wall.lit {
    opacity: 1;
  }
  .wall.lit .ink {
    stroke: #ffb3a3;
    stroke-width: 3.3;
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
  .open {
    opacity: 0.85;
  }
  .open .ink {
    stroke: #f1e4c2;
    stroke-width: 1.9;
    stroke-dasharray: 1.3 3.2;
  }
  /* The invoke as it plays: a white line drawn in from the card it leaves, a pale blue pencil under it for light. */
  .trail {
    transform-box: fill-box;
    transform-origin: 0 50%;
    animation: draw 260ms ease-out both;
  }
  .trail .case {
    stroke: #6cbcff;
    stroke-width: 9;
    opacity: 0.5;
  }
  .trail .ink {
    stroke: #fff;
    stroke-width: 3.4;
  }
  .trail .again {
    stroke: #d6ecff;
    stroke-width: 1.4;
  }
  @keyframes draw {
    from {
      transform: scaleX(0);
    }
  }
  .path .case {
    stroke-width: 8;
    opacity: 0.7;
  }
  .path .ink {
    stroke: var(--accent);
    stroke-width: 3.3;
  }
  .path .again {
    stroke: #d6ecff;
    stroke-width: 1.2;
    opacity: 0.85;
  }

  .card {
    padding: 0;
    border: 0;
    background: none;
    cursor: default;
    border-radius: 6px;
    transition:
      transform 420ms cubic-bezier(0.2, 0.8, 0.2, 1),
      opacity 160ms;
    /* Each card is painted once into its own layer: dimming, moving and the marks drawn round it never redraw it. */
    will-change: opacity;
  }
  /* The shadow a card throws: dark hatching under its foot and down its right side. */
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
  }
  /* A card's state is a line drawn round it at its own size (see cardRings); the ones that
     glowed carry light: soft strokes following the line, fainter further out. */
  .card::after,
  .ghost::after {
    content: "";
    position: absolute;
    inset: -9px;
    background: center / 100% 100% no-repeat;
    opacity: 0;
    pointer-events: none;
  }
  .card.dim {
    opacity: 0.45;
  }
  .card.ready {
    cursor: pointer;
  }
  .card.ready:hover::after {
    background-image: var(--r-white);
    opacity: 1;
  }
  .card.fresh::after {
    background-image: var(--r-white-glow);
    opacity: 1;
  }
  .card.onpath {
    cursor: pointer;
  }
  .card.onpath::after {
    background-image: var(--r-accent-path);
    opacity: 1;
  }
  /* The card the pointer is on while tracing: the step it would add, as bright as it gets. */
  .card.onpath.trying::after,
  .card.next:hover::after {
    background-image: var(--r-hot);
    animation: none;
  }
  .card.ready {
    touch-action: none;
  }
  .card.next {
    cursor: pointer;
  }
  .card.next::after {
    background-image: var(--r-accent-glow);
    opacity: 1;
    animation: beckon 1.3s ease-in-out infinite;
  }
  .card.end {
    cursor: pointer;
  }
  .card.end::after {
    background-image: var(--r-accent-soft);
    opacity: 1;
  }
  .card.pick {
    cursor: pointer;
  }
  .card.pick::after {
    background-image: var(--r-accent-glow);
    opacity: 1;
    animation: beckon 1s ease-in-out infinite;
  }
  .card.picked::after {
    background-image: var(--r-white);
    opacity: 1;
    animation: none;
  }
  .card.ghosted {
    opacity: 0.25;
  }
  .card.hit {
    z-index: 3;
    animation: hit 520ms ease-out;
  }
  .card.hit::after {
    background-image: var(--r-hit);
    opacity: 1;
    animation: none;
  }
  @keyframes hit {
    20% {
      translate: -3px 0;
    }
    40% {
      translate: 3px 0;
    }
    60% {
      translate: -2px 0;
    }
    80% {
      translate: 1px 0;
    }
  }
  @keyframes beckon {
    50% {
      opacity: 0.7;
    }
  }
  /* Your own face-down card: its name on a dark plate across the middle of the back. */
  .known {
    position: absolute;
    left: 50%;
    top: 50%;
    translate: -50% -50%;
    /* Card width, or a little wider on tiny cards so a long word never breaks. */
    box-sizing: border-box;
    width: max-content;
    min-width: calc(var(--w) - 6px);
    max-width: calc(var(--w) + 8px);
    padding: 3px 2px;
    border: 1px solid transparent;
    border-image: var(--tx-edge-sky);
    border-radius: 3px;
    background: var(--px-tooth), #0d0918e6;
    font-weight: 600;
    line-height: 1.15;
    text-align: center;
    color: #f4ecd8;
    /* Whole words only: the size is chosen so the longest word fits (see knownSize). */
    overflow-wrap: normal;
    hyphens: manual;
    pointer-events: none;
  }

  /* A reversed card reads upright, so say it is reversed: a tab on its top edge. */
  .rev {
    position: absolute;
    left: 50%;
    top: 0;
    translate: -50% -55%;
    /* Above the line drawn round the card: a state label is never crossed by a highlight. */
    z-index: 2;
    padding: 0 5px 1px;
    border: 1px solid transparent;
    border-image: var(--px-edge-gilt);
    border-radius: 3px;
    font-weight: 700;
    line-height: 1.2;
    white-space: nowrap;
    color: #1a0f08;
    background: var(--px-burnish-gold) #cfaa58;
    pointer-events: none;
  }

  /* Face-up name plate where the printed name cannot be read: text-free small cards. */
  .nm {
    top: 71%;
    min-width: 0;
    max-width: calc(var(--w) + 10px);
    padding: 1px 4px;
    border-image: var(--tx-edge-night);
    background: var(--px-tooth), #0d0918d9;
  }

  /* Owner-only suit mark, so same-name variants of different suits stay apart. */
  .smark {
    display: block;
    margin: 0 0 2px;
    line-height: 0;
  }
  .smark :global(svg) {
    width: 1.1em;
    height: 1.1em;
  }
  /* Path numbers: a blue disc coloured in by hand. */
  .step {
    --d: clamp(26px, calc(var(--w) * 0.3), 38px);
    position: absolute;
    left: 50%;
    top: calc(var(--d) * -0.66);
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
  /* A reversed card wears its tab at the top centre: its number moves to the top right corner. */
  .step.aside {
    left: calc(100% - 9px);
  }
  .flipped .step {
    top: auto;
    bottom: calc(var(--d) * -0.66);
  }
  .ghost {
    pointer-events: none;
    opacity: 0.78;
    border-radius: 6px;
  }
  .ghost::after {
    background-image: var(--r-hot);
    opacity: 1;
  }
  .ghost.lone::after {
    background-image: var(--r-danger);
    animation: alarm 300ms ease-in-out infinite alternate;
  }
  .alarm {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
    fill: none;
  }
  .alarm .wash {
    fill: #ff2a2a;
    animation: wash 300ms ease-in-out infinite alternate;
  }
  .alarm .case {
    stroke: #2a0206;
    stroke-width: 6;
  }
  .alarm .run {
    stroke: #ff5a4d;
    stroke-width: 3.6;
    stroke-linecap: round;
    stroke-dasharray: 10 8;
    animation: march 320ms linear infinite;
  }
  @keyframes march {
    to {
      stroke-dashoffset: -18;
    }
  }
  @keyframes wash {
    from {
      opacity: 0.12;
    }
    to {
      opacity: 0.42;
    }
  }
  @keyframes alarm {
    from {
      opacity: 0.6;
    }
    to {
      opacity: 1;
    }
  }
  .nolink.loud {
    left: 50%;
    top: 50%;
    padding: 3px 9px;
    background: #b3121c;
    border-image: none;
    border-color: #ffd2c8;
    color: #fff;
    font-size: 13px;
    font-weight: 700;
    line-height: 17px;
  }
  .badge {
    position: absolute;
    left: 0;
    top: 0;
    width: 18px;
    height: 18px;
    background: var(--tx-disc-badge) center / 22px 22px no-repeat;
    color: #fff3cf;
    font-size: 11px;
    font-weight: 700;
    line-height: 18px;
    text-align: center;
    pointer-events: none;
    z-index: 2;
  }
  .badge.spent {
    background-image: var(--tx-disc-badge-spent);
    color: #b3a37c;
  }
  .badge.lit {
    background-image: var(--tx-disc-badge-lit);
    color: #120b1a;
  }
  .focus {
    position: absolute;
    left: -22px;
    top: -22px;
    width: 44px;
    height: 44px;
    pointer-events: none;
    z-index: 5;
    transition: transform 300ms cubic-bezier(0.3, 0.7, 0.2, 1);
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
    fill: #bfe0ff;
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
  .fxlabel {
    position: absolute;
    left: 0;
    top: -16px;
    translate: -50% 0;
    white-space: nowrap;
    font-family: var(--font-serif);
    font-size: 17px;
    font-weight: 700;
    color: var(--c);
    -webkit-text-stroke: 3.5px #0a0714;
    paint-order: stroke fill;
    animation: float 1150ms cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
  }
  .flipped .fxlabel {
    rotate: 180deg;
  }
  @keyframes float {
    0% {
      opacity: 0;
      translate: -50% 10px;
      scale: 0.7;
    }
    18% {
      opacity: 1;
      scale: 1.1;
    }
    75% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      translate: -50% calc(var(--h) / -2 - 10px);
      scale: 1;
    }
  }
  .pulse {
    position: absolute;
    left: 0;
    top: 0;
    pointer-events: none;
    z-index: 4;
  }
  /* An effect landing: a ring in its kind's colour, gone round twice, strokes flying off it. */
  .ring {
    position: absolute;
    left: calc(var(--ring) / -2);
    top: calc(var(--ring) / -2);
    width: var(--ring);
    height: var(--ring);
    background: var(--tx-kring) center / 100% 100% no-repeat;
    animation: ring 700ms ease-out forwards;
  }
  .faint .ring {
    opacity: 0.4;
    animation-duration: 400ms;
  }
  .spark {
    position: absolute;
    left: -6px;
    top: -6px;
    width: 12px;
    height: 12px;
    background: var(--tx-kspark) center / contain no-repeat;
    animation: spark 800ms cubic-bezier(0.1, 0.7, 0.3, 1) forwards;
  }
  @keyframes glowfade {
    from {
      opacity: 1;
      scale: 1.3;
    }
    to {
      opacity: 0;
      scale: 1.3;
    }
  }
  @keyframes fadeonly {
    0%,
    70% {
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  }
  @keyframes ring {
    from {
      scale: 0.4;
      opacity: 1;
    }
    to {
      scale: 1.9;
      opacity: 0;
    }
  }
  @keyframes spark {
    from {
      translate: 0 0;
      opacity: 1;
    }
    to {
      translate: var(--dx) var(--dy);
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .card,
    .focus {
      transition: none;
    }
    .card.next::after,
    .card.pick::after,
    .card.hit,
    .cell.invite::after,
    .focus svg,
    .trail,
    .new .case,
    .new .again,
    .tether .ink,
    .step.pending,
    .ghost.lone::after,
    .alarm .wash,
    .alarm .run {
      animation: none;
    }
    .cell.invite::after {
      opacity: 1;
    }
    .spark {
      display: none;
    }
    .ring {
      animation: glowfade 900ms ease-out forwards;
    }
    .fxlabel {
      animation: fadeonly 1150ms ease-out forwards;
      translate: -50% calc(var(--h) / -2 + 6px);
    }
  }
</style>
