<!--
  Pencil flecks over the table: what an effect looks like as it happens. One canvas, a fixed pool
  of strokes, asleep while nothing moves. Every kind of effect has its own way of moving, so it
  can be told from the others without reading or colour:
    gain   motes float up and stream to the hand         guard  dashes close in on the card's edge
    shape  strokes wheel round the card and are let go   mark   chalk spirals in to one point
    harm   slashes across the card, embers falling
-->
<script lang="ts">
  import { tick } from "svelte";
  import { type CardId, type EffectKind, type Seat } from "@asterism/game";
  import type { Cue } from "#lib/game/cues.ts";
  import { KIND_COLOR } from "#lib/game/geo.ts";
  import { type Place, cardEl, placeOf, placeOfAnchor, placeOfCard } from "#lib/game/places.ts";
  import { settings } from "#lib/game/settings.svelte.ts";
  import { linksOf, pairKey } from "#lib/game/sky.ts";
  import type { Table } from "#lib/game/table.svelte.ts";
  import { loadLook, ratioOf } from "#lib/look.ts";
  import { rng, tones } from "#lib/theme/pencil.ts";

  let { table }: { table: Table } = $props();
  const ratio = ratioOf(loadLook());

  // -------------------------------------------------------------------------
  // Marks: each colour's strokes are drawn once, with the paper's tooth in them
  // -------------------------------------------------------------------------

  const COLORS = {
    ...KIND_COLOR,
    path: "#7cc4ff",
    gold: "#f3cf72",
    ember: "#ff9a4d",
    dust: "#cdbb95",
    ash: "#8d8698",
    ghost: "#cfc6ee",
  } as const;
  type Color = keyof typeof COLORS;
  type Shape = "fleck" | "slash" | "star";
  const TAU = Math.PI * 2;
  const TAKES = 5;
  /** Drawn at this many times the size it is mostly shown at, for sharp screens. */
  const SIZE: Record<Shape, readonly [number, number]> = { fleck: [96, 20], slash: [320, 34], star: [96, 96] };

  /** One pull of the pencil from (0, 0) along x: pressed on, given out at the end. */
  const pull = (g: CanvasRenderingContext2D, r: () => number, len: number, thick: number) => {
    const bow = (r() - 0.5) * thick * 0.5;
    const n = Math.max(8, Math.round(len / 9));
    const at = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      const k = (thick / 2) * Math.min(1, t / 0.12) ** 0.6 * (1 - t ** 3) ** 0.8;
      return { x: len * t, y: bow * Math.sin(Math.PI * t) + (r() - 0.5) * 0.7, k };
    });
    g.beginPath();
    at.forEach((p, i) => (i ? g.lineTo(p.x, p.y - p.k) : g.moveTo(p.x, p.y - p.k)));
    for (const p of at.toReversed()) g.lineTo(p.x, p.y + p.k);
    g.closePath();
    g.fill();
  };

  const draw = (shape: Shape, color: Color, take: number) => {
    const [w, h] = SIZE[shape];
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    if (!g) return c;
    const r = rng(take * 131 + shape.length * 17 + color.length);
    const t = tones(COLORS[color]);
    const lay = (style: string, alpha: number, x: number, y: number, len: number, thick: number, turn = 0) => {
      g.save();
      g.translate(x, y);
      g.rotate(turn);
      g.fillStyle = style;
      g.globalAlpha = alpha;
      pull(g, r, len, thick);
      g.restore();
    };
    if (shape === "star") {
      // Four long strokes out from the middle and four short, each gone over in a paler pencil.
      for (const [style, alpha, k] of [["#07050d", 0.35, 1.5], [t.mid, 1, 1], [t.pale, 1, 0.5]] as const)
        for (let i = 0; i < 8; i++) {
          const long = i % 2 === 0;
          const reach = (long ? 0.98 : 0.46) * (0.9 + r() * 0.1) * (w / 2 - 2);
          lay(style, alpha, w / 2, h / 2, reach * (k < 1 ? 0.8 : 1), (long ? 8 : 6.5) * k, (i / 8) * TAU + (r() - 0.5) * 0.06);
        }
    } else {
      // A few pulls side by side, none quite the length of the next: a mark made by a hand in a hurry.
      const n = shape === "slash" ? 6 : 4;
      const gap = (h * 0.62) / n;
      lay("#07050d", 0.34, w * 0.03, h / 2, w * 0.92, h * 0.86);
      for (const [style, alpha, k] of [[t.deep, 0.95, 1.7], [t.mid, 1, 1.25], [t.pale, 0.9, 0.62]] as const)
        for (let i = 0; i < n; i++) {
          const y = h / 2 + (i - (n - 1) / 2) * gap + (r() - 0.5) * gap * 0.5;
          const mid = 1 - Math.abs(i - (n - 1) / 2) / n;
          const x = w * (0.02 + (1 - mid) * 0.3 * r());
          lay(style, alpha * (0.75 + 0.25 * r()), x, y, w * (0.62 + 0.34 * mid * (0.7 + 0.3 * r())) - x * 0.4, gap * k);
        }
    }
    // The tooth of the paper: the pencil skips its valleys.
    g.globalCompositeOperation = "destination-out";
    const holes = (w * h) / 22;
    for (let i = 0; i < holes; i++) {
      g.globalAlpha = 0.2 + r() * 0.45;
      g.fillRect(r() * w, r() * h, 1 + r() * 2.6, 0.8 + r() * 0.8);
    }
    return c;
  };
  const drawn = new Map<string, HTMLCanvasElement>();
  const mark = (shape: Shape, color: Color, take: number) => {
    const key = `${shape}:${color}:${take}`;
    const had = drawn.get(key);
    if (had) return had;
    const c = draw(shape, color, take);
    drawn.set(key, c);
    return c;
  };
  // Drawn ahead, one each time the page has nothing to do: the first big invoke should not wait for them.
  $effect(() => {
    const USED: Partial<Record<Shape, ReadonlyArray<Color>>> = { slash: ["harm", "plain"], star: ["plain", "gold", "guard", "ghost", "path"] };
    const wanted = (["fleck", "star", "slash"] as const).flatMap((shape) =>
      (Object.keys(COLORS) as Color[])
        .filter((c) => USED[shape]?.includes(c) ?? true)
        .flatMap((c) => Array.from({ length: TAKES }, (_, i) => () => mark(shape, c, i))),
    );
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      wanted.pop()?.();
      if (wanted.length) timer = setTimeout(next, 24);
    };
    timer = setTimeout(next, 600);
    return () => clearTimeout(timer);
  });

  // -------------------------------------------------------------------------
  // The pool
  // -------------------------------------------------------------------------

  /** Something flecks belong to: if its card moves with the view, they move with it. */
  type Hold = { readonly el: HTMLElement; readonly x: number; readonly y: number; dx: number; dy: number; seen: number };

  type Ease = (t: number) => number;
  /**
   * One stroke. Where it is follows from its age alone, so a slow frame skips ahead instead of
   * slowing down. `way` is how it moves:
   *   free   thrown from (x, y) with (vx, vy), slowed by `drag` and pulled by `fall`
   *   curve  from (x, y) past (cx, cy) to (tx, ty)
   *   wheel  round (cx, cy) from angle a0 to a1 as its distance goes r0 to r1; let go at `free`
   */
  type Fleck = {
    live: boolean;
    way: "free" | "curve" | "wheel";
    shape: Shape;
    color: Color;
    take: number;
    born: number;
    life: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    drag: number;
    fall: number;
    cx: number;
    cy: number;
    tx: number;
    ty: number;
    r0: number;
    r1: number;
    a0: number;
    a1: number;
    free: number;
    ease: Ease;
    /** Length at the start and the end, and thickness, in px. */
    len: number;
    end: number;
    thick: number;
    /** Lies along its way, or at this angle, turning by `spin` over its life. */
    along: boolean;
    turn: number;
    spin: number;
    alpha: number;
    /** Share of its life it takes to appear and to go. */
    rise: number;
    fade: number;
    /** Drawn on from one end, as a slash is. */
    pull: number;
    hold: Hold | null;
  };
  type Throw = Partial<Omit<Fleck, "live" | "born" | "take">> & { readonly delay?: number };

  const CAP = 280;
  const line: Ease = (t) => t;
  const outCubic: Ease = (t) => 1 - (1 - t) ** 3;
  const inCubic: Ease = (t) => t ** 3;
  const inOut: Ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

  const pool: Fleck[] = Array.from({ length: CAP }, () => ({
    live: false, way: "free", shape: "fleck", color: "plain", take: 0, born: 0, life: 1,
    x: 0, y: 0, vx: 0, vy: 0, drag: 0, fall: 0, cx: 0, cy: 0, tx: 0, ty: 0, r0: 0, r1: 0, a0: 0, a1: 0, free: 1,
    ease: line, len: 10, end: 5, thick: 3, along: true, turn: 0, spin: 0, alpha: 1, rise: 0.08, fade: 0.4, pull: 0, hold: null,
  }));
  /** Lengths below are of the solid of a stroke; its ends run out past that. */
  const STROKE: Record<Shape, number> = { fleck: 1.35, slash: 1.1, star: 1.15 };
  let next = 0;
  const rand = Math.random;
  const wide = (n: number) => (rand() * 2 - 1) * n;

  const add = (p: Throw) => {
    // The oldest gives way when the pool is full.
    let slot = pool[next]!;
    for (let i = 0; i < CAP && slot.live; i++) slot = pool[(next + i) % CAP]!;
    if (slot.live) slot = pool[next]!;
    next = (pool.indexOf(slot) + 1) % CAP;
    Object.assign(slot, {
      live: true, way: "free", shape: "fleck", color: "plain", take: Math.floor(rand() * TAKES),
      born: performance.now() + (p.delay ?? 0), life: 400,
      x: 0, y: 0, vx: 0, vy: 0, drag: 0, fall: 0, cx: 0, cy: 0, tx: 0, ty: 0, r0: 0, r1: 0, a0: 0, a1: 0, free: 1,
      ease: line, len: 10, end: 5, thick: 3, along: true, turn: 0, spin: 0, alpha: 1, rise: 0.08, fade: 0.4, pull: 0, hold: null,
    } satisfies Fleck, p);
    wake();
  };

  const holdOf = (card: CardId): Hold | null => {
    const el = cardEl(card);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { el, x: r.left, y: r.top, dx: 0, dy: 0, seen: 0 };
  };

  // -------------------------------------------------------------------------
  // The canvas
  // -------------------------------------------------------------------------

  let canvas = $state<HTMLCanvasElement>();
  let frame = 0;
  let last: { x0: number; y0: number; x1: number; y1: number } | null = null;

  const fit = () => {
    if (!canvas) return 1;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const [w, h] = [Math.round(canvas.clientWidth * dpr), Math.round(canvas.clientHeight * dpr)];
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      last = null;
    }
    return dpr;
  };

  const spot = { x: 0, y: 0 };
  const whereIs = (p: Fleck, t: number) => {
    if (p.way === "free") {
      const s = (t * p.life) / 1000;
      const go = p.drag ? (1 - Math.exp(-p.drag * s)) / p.drag : s;
      spot.x = p.x + p.vx * go;
      spot.y = p.y + p.vy * go + 0.5 * p.fall * s * s;
      return;
    }
    if (p.way === "curve") {
      const e = p.ease(t);
      const u = 1 - e;
      spot.x = u * u * p.x + 2 * u * e * p.cx + e * e * p.tx;
      spot.y = u * u * p.y + 2 * u * e * p.cy + e * e * p.ty;
      return;
    }
    const e = p.ease(Math.min(1, t / p.free));
    const a = p.a0 + (p.a1 - p.a0) * e;
    const rad = p.r0 + (p.r1 - p.r0) * e;
    spot.x = p.cx + Math.cos(a) * rad;
    spot.y = p.cy + Math.sin(a) * rad;
    if (t > p.free) {
      // Let go: straight on, the way it was moving.
      const go = outCubic((t - p.free) / (1 - p.free)) * p.vx;
      const way = Math.sign(p.a1 - p.a0);
      spot.x -= Math.sin(a) * go * way;
      spot.y += Math.cos(a) * go * way;
    }
  };

  const paint = (now: number) => {
    frame = 0;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    const dpr = fit();
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (last) g.clearRect(last.x0, last.y0, last.x1 - last.x0, last.y1 - last.y0);
    const box = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
    let awake = false;
    for (const p of pool) {
      if (!p.live) continue;
      awake = true;
      const t = (now - p.born) / p.life;
      if (t < 0) continue;
      if (t >= 1) {
        p.live = false;
        p.hold = null;
        continue;
      }
      let [dx, dy] = [0, 0];
      if (p.hold) {
        const h = p.hold;
        if (h.seen !== now && h.el.isConnected) {
          const r = h.el.getBoundingClientRect();
          // A step of its own (a lift, a nudge) is not the view moving.
          h.dx = Math.abs(r.left - h.x) > 12 || h.dx ? r.left - h.x : 0;
          h.dy = Math.abs(r.top - h.y) > 12 || h.dy ? r.top - h.y : 0;
          h.seen = now;
        }
        [dx, dy] = [h.dx, h.dy];
      }
      whereIs(p, t);
      const { x, y } = spot;
      let turn = p.turn + p.spin * t;
      if (p.along) {
        whereIs(p, Math.min(1, t + 0.02));
        const [ax, ay] = [spot.x - x, spot.y - y];
        if (ax || ay) turn += Math.atan2(ay, ax);
      }
      const len = (p.len + (p.end - p.len) * t) * STROKE[p.shape];
      const alpha = p.alpha * Math.min(1, t / p.rise) * Math.min(1, (1 - t) / p.fade);
      if (alpha < 0.01) continue;
      const img = mark(p.shape, p.color, p.take);
      const pulled = p.pull ? outCubic(Math.min(1, t / p.pull)) : 1;
      const high = p.shape === "star" ? len : p.thick * 1.4;
      const [cos, sin] = [Math.cos(turn) * dpr, Math.sin(turn) * dpr];
      const [px, py] = [(x + dx) * dpr, (y + dy) * dpr];
      g.setTransform(cos, sin, -sin, cos, px, py);
      g.globalAlpha = alpha;
      g.drawImage(img, 0, 0, img.width * pulled, img.height, -len / 2, -high / 2, len * pulled, high);
      const reach = (Math.max(len, high) / 2 + 2) * dpr;
      box.x0 = Math.min(box.x0, px - reach);
      box.y0 = Math.min(box.y0, py - reach);
      box.x1 = Math.max(box.x1, px + reach);
      box.y1 = Math.max(box.y1, py + reach);
    }
    last = box.x1 > box.x0 ? { x0: Math.floor(box.x0), y0: Math.floor(box.y0), x1: Math.ceil(box.x1), y1: Math.ceil(box.y1) } : null;
    if (awake) frame = requestAnimationFrame(paint);
  };
  const wake = () => {
    frame ||= requestAnimationFrame(paint);
  };

  // -------------------------------------------------------------------------
  // The language
  // -------------------------------------------------------------------------

  /** A point on the outline of a place, `u` round it from the top left, and the way the edge runs there. */
  const rim = (at: Place, u: number, off = 0) => {
    const [w, h] = [at.w, at.h];
    let d = (((u % 1) + 1) % 1) * 2 * (w + h);
    const [l, t] = [at.x - w / 2, at.y - h / 2];
    if (d < w) return { x: l + d, y: t - off, nx: 0, ny: -1, turn: 0 };
    d -= w;
    if (d < h) return { x: l + w + off, y: t + d, nx: 1, ny: 0, turn: Math.PI / 2 };
    d -= h;
    if (d < w) return { x: l + w - d, y: t + h + off, nx: 0, ny: 1, turn: 0 };
    d -= w;
    return { x: l - off, y: t + h - d, nx: -1, ny: 0, turn: Math.PI / 2 };
  };

  /** Everything scales with the card it happens to, so a small table is not buried in strokes. */
  const unit = (at: Place) => Math.max(0.6, Math.min(1.6, at.w / 92));

  /** Reduced motion: the card's edge lights in the colour and goes. Nothing travels. */
  const still = (at: Place, color: Color, delay = 0, hold: Hold | null = null) => {
    const n = 18;
    for (let i = 0; i < n; i++) {
      const p = rim(at, (i + 0.5) / n, 3);
      add({ x: p.x, y: p.y, along: false, turn: p.turn, len: (2 * (at.w + at.h)) / n, end: (2 * (at.w + at.h)) / n, thick: 7, color, life: 520, rise: 0.2, fade: 0.6, delay, hold });
    }
  };

  const gain = (at: Place, to: Place | null, k: number, ms: number, delay: number, hold: Hold | null) => {
    const s = unit(at);
    const n = Math.round(13 + 3 * k);
    // They leave by the side their way lies on, so the card is not written over.
    const side = to ? Math.sign(to.x - at.x) || 1 : 0;
    for (let i = 0; i < n; i++) {
      const u = rand();
      const x = at.x + (side ? side * at.w * (0.62 - u * 0.95) : wide(at.w * 0.55));
      const y = at.y - at.h * (0.5 - 0.2 * rand());
      const up = (56 + rand() * 60) * s;
      const end = to ? { x: to.x + wide(to.w * 0.3), y: to.y + wide(to.h * 0.12) } : { x: x + wide(30 * s), y: y - up * 1.3 };
      const bright = i % 4 === 0;
      add({
        way: "curve", x, y, cx: to ? x + side * (70 + rand() * 90) * s : x + wide(24 * s), cy: Math.min(y, end.y) - up * (to ? 2 : 1), tx: end.x, ty: end.y,
        ease: (t) => 0.62 * t + 0.38 * t ** 4, color: bright ? "plain" : "gain", shape: bright ? "star" : "fleck",
        len: (bright ? 26 : 24 + rand() * 9) * s, end: (bright ? 12 : 13) * s, thick: (6.4 + rand() * 2) * s,
        life: ms * (1.35 + rand() * 0.4), delay: delay + u * ms * 0.3, rise: 0.1, fade: 0.18, hold: to ? null : hold,
      });
    }
    flare(at, "gain", 10, 22, 300, delay, hold, 6);
  };

  const shape = (at: Place, k: number, ms: number, delay: number, hold: Hold | null) => {
    const s = unit(at);
    const n = Math.round(9 + k);
    const way = rand() < 0.5 ? -1 : 1;
    const begin = rand() * TAU;
    // Two wheels, one in the other, turning against each other until both let go.
    for (const ring of [0, 1])
      for (let i = 0; i < n; i++) {
        const a0 = begin + ((i + ring * 0.5) / n) * TAU;
        const rad = at.w * (0.72 + ring * 0.24);
        add({
          way: "wheel", cx: at.x, cy: at.y, r0: rad * (ring ? 1.3 : 0.8), r1: rad, a0, a1: a0 + (ring ? -way : way) * TAU * (ring ? 0.34 : 0.55), free: 0.68, vx: 62 * s,
          ease: inOut, color: ring ? "gold" : i % 3 ? "shape" : "plain", len: (ring ? 26 : 36) * s, end: (ring ? 12 : 16) * s, thick: (ring ? 5.4 : 7.6) * s,
          life: ms * 1.3, delay: delay + ring * 40, rise: 0.12, fade: 0.26, hold,
        });
      }
  };

  const harm = (at: Place, from: Place | null, k: number, ms: number, delay: number, hold: Hold | null) => {
    const s = unit(at);
    // The way the blow comes: from its source, or down across the card when it has none.
    const dir = from ? Math.atan2(at.y - from.y, at.x - from.x) : 0.9;
    const cut = dir + (Math.abs(Math.sin(dir)) > 0.8 ? 0.6 : 0.45);
    for (let i = 0; i < 3; i++) {
      const off = (i - 1) * at.w * 0.27;
      const len = at.w * (i === 1 ? 1.75 : 1.25) * (0.92 + rand() * 0.16);
      add({
        x: at.x - Math.sin(cut) * off, y: at.y + Math.cos(cut) * off, along: false, turn: cut + wide(0.09), shape: "slash", color: i === 1 ? "plain" : "harm",
        len, end: len * 1.04, thick: (i === 1 ? 7.5 : 9) * s, life: ms * 0.62, delay: delay + i * 26, rise: 0.02, fade: 0.62, pull: 0.2, hold,
      });
    }
    const n = Math.round(14 + 4 * k);
    for (let i = 0; i < n; i++) {
      const a = dir + wide(0.95);
      const v = (150 + rand() * 330) * s;
      add({
        x: at.x + wide(at.w * 0.3), y: at.y + wide(at.h * 0.3), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90 * s, drag: 2.4, fall: 640 * s,
        color: i % 3 === 0 ? "ember" : "harm", len: (17 + rand() * 9) * s, end: 4 * s, thick: (3.6 + rand() * 2.4) * s, life: ms * (0.7 + rand() * 0.45), delay: delay + 20, rise: 0.02, fade: 0.5, hold,
      });
    }
  };

  /** Sent back to a hand: it is torn off the table, not cut. What held it is left hanging, and drops. */
  const wrench = (at: Place, k: number, ms: number, delay: number) => {
    const s = unit(at);
    const n = Math.round(14 + 2 * k);
    for (let i = 0; i < n; i++) {
      const p = rim(at, (i + rand() * 0.6) / n, 0);
      add({
        x: p.x, y: p.y, vx: p.nx * 60 + wide(70), vy: -(190 + rand() * 170) * s, drag: 1.6, fall: 900 * s, color: i % 4 ? "harm" : "plain",
        len: 22 * s, end: 8 * s, thick: 6.4 * s, life: ms * (0.7 + rand() * 0.3), delay, rise: 0.04, fade: 0.5,
      });
    }
  };

  const guard = (at: Place, ms: number, delay: number, hold: Hold | null) => {
    const s = unit(at);
    const n = 14;
    const len = ((2 * (at.w + at.h)) / n) * 0.96;
    for (let i = 0; i < n; i++) {
      const p = rim(at, (i + 0.5) / n, 5);
      const far = (48 + rand() * 22) * s;
      // They reach the edge half way in, lie down along it, and stay lit a moment.
      add({
        way: "curve", x: p.x + p.nx * far, y: p.y + p.ny * far, cx: p.x + p.nx * far * 0.5 + wide(10), cy: p.y + p.ny * far * 0.5 + wide(10), tx: p.x, ty: p.y,
        ease: (t) => outCubic(Math.min(1, t / 0.46)), along: false, turn: p.turn + wide(0.05), color: i % 5 ? "guard" : "plain", len: len * 0.6, end: len, thick: 7.6 * s,
        life: ms * 1.4, delay: delay + (i % 4) * 14, rise: 0.12, fade: 0.36, hold,
      });
    }
    // Closed: each corner catches the light.
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const)
      star(at.x + x * (at.w / 2 + 4), at.y + y * (at.h / 2 + 4), 30 * s, "guard", 300, delay + ms * 0.56, hold);
  };

  /** Where the `i`th sigil is set: they go down the card's left edge (see MatCard). */
  const pip = (at: Place, i = 0) => {
    const size = Math.min(13, Math.max(9, at.w * 0.115));
    return { x: at.x - at.w / 2, y: at.y - at.h * 0.36 + size / 2 + i * (size + 3) };
  };
  const chalk = (at: Place, k: number, ms: number, delay: number, hold: Hold | null) => {
    const s = unit(at);
    const c = pip(at);
    const n = Math.round(12 + 2 * k);
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU + wide(0.2);
      add({
        way: "wheel", cx: c.x, cy: c.y, r0: (66 + rand() * 30) * s, r1: 1, a0, a1: a0 + 3.9, ease: (t) => t ** 1.6, color: i % 4 === 3 ? "ghost" : "mark",
        len: (27 + rand() * 8) * s, end: 7 * s, thick: 7 * s, life: ms * 0.92, delay: delay + (i % 3) * 22, rise: 0.12, fade: 0.1, hold,
      });
    }
    star(c.x, c.y, 58 * s, "ghost", 320, delay + ms * 0.84, hold);
  };

  const star = (x: number, y: number, size: number, color: Color, life: number, delay = 0, hold: Hold | null = null) =>
    add({ x, y, along: false, turn: 0.2 * wide(1), spin: 0.5, shape: "star", color, len: size * 0.7, end: size, life, delay, rise: 0.15, fade: 0.65, hold });

  /** A stroke thrown from one card to another, its tail behind it. Returns how long it takes. */
  const bolt = (from: Place, to: Place, color: Color, ms: number, delay = 0) => {
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const s = Math.max(1, unit(to));
    const life = Math.min(ms, 70 + dist * 0.28);
    const gap = 9;
    // As long as the way between two of them, so the tail is one line however fast it goes.
    const reach = Math.max(1, ((dist / life) * gap * 1.5) / 40);
    const bend = Math.min(70, dist * 0.16) * (to.x >= from.x ? -1 : 1);
    const cx = (from.x + to.x) / 2 - ((to.y - from.y) / (dist || 1)) * bend;
    const cy = (from.y + to.y) / 2 + ((to.x - from.x) / (dist || 1)) * bend;
    for (let i = 0; i < 9; i++) {
      const loose = i * 1.1 * s;
      add({
        way: "curve", x: from.x, y: from.y, cx: cx + wide(loose), cy: cy + wide(loose), tx: to.x + wide(loose), ty: to.y + wide(loose),
        ease: (t) => t ** 1.35, color: i === 0 ? "plain" : color, len: (i === 0 ? 50 : (40 - i * 2.4) * reach) * s, end: (i === 0 ? 58 : (40 - i * 2.4) * reach * 1.25) * s,
        thick: (i === 0 ? 11 : 9 - i * 0.6) * s, life, delay: delay + i * gap, alpha: i === 0 ? 1 : 0.95 - i * 0.07, rise: 0.02, fade: 0.06,
      });
    }
    return life;
  };

  /** Light running along a drawn line. */
  const run = (a: Place, b: Place, color: Color, n: number, ms: number, delay: number, s = 1) => {
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    for (let i = 0; i < n; i++)
      add({
        way: "curve", x: a.x, y: a.y, cx: (a.x + b.x) / 2 + wide(3), cy: (a.y + b.y) / 2 + wide(3), tx: b.x, ty: b.y, ease: inOut, color: i ? color : "plain",
        len: Math.min(34, dist * 0.45) * s, end: 20 * s, thick: (7.6 - i * 0.6) * s, life: ms, delay: delay + i * 16, rise: 0.05, fade: 0.15,
      });
  };

  /** Short strokes flung straight out from the edge of a card. */
  const flare = (at: Place, color: Color, n: number, far: number, life: number, delay: number, hold: Hold | null, thick = 4) => {
    const s = unit(at);
    const u = rand();
    for (let i = 0; i < n; i++) {
      const p = rim(at, u + (i + rand() * 0.5) / n, 2);
      const a = Math.atan2(p.y - at.y, p.x - at.x);
      add({
        way: "curve", x: p.x, y: p.y, cx: p.x, cy: p.y, tx: p.x + Math.cos(a) * far * s, ty: p.y + Math.sin(a) * far * s, ease: outCubic, color,
        len: 20 * s, end: 8 * s, thick: thick * 1.35 * s, life: life * (0.8 + rand() * 0.4), delay, rise: 0.04, fade: 0.6, hold,
      });
    }
  };

  const EFFECT: Record<EffectKind, (at: Place, from: Place | null, cue: Extract<Cue, { t: "impact" }>, k: number, delay: number, hold: Hold | null) => void> = {
    gain: (at, _, cue, k, delay, hold) => {
      const hand = ownerOf(cue.source);
      const goes = cue.op !== "extendPath" && hand !== null ? placeOfAnchor({ at: "hand", seat: hand }, ratio) : null;
      gain(at, goes, k, cue.ms, delay, hold);
    },
    shape: (at, _, cue, k, delay, hold) => shape(at, k, cue.ms, delay, hold),
    harm: (at, from, cue, k, delay, hold) => (cue.op === "bounce" ? wrench(at, k, cue.ms, delay) : harm(at, from, k, cue.ms, delay, hold)),
    guard: (at, _, cue, _k, delay, hold) => guard(at, cue.ms, delay, hold),
    mark: (at, _, cue, k, delay, hold) => chalk(at, k, cue.ms, delay, hold),
  };

  const ownerOf = (card: CardId): Seat | null => {
    const v = table.shown;
    for (const s of [0, 1] as const) {
      const slot = v?.mats[s].find((x) => x?.id === card);
      if (slot) return slot.owner;
    }
    return null;
  };

  const impact = (cue: Extract<Cue, { t: "impact" }>) => {
    const from = placeOfCard(cue.source);
    const touched = cue.targets.filter((t) => t !== cue.source);
    const on = touched.length ? touched : [cue.source];
    // Later on a path every effect is a little bigger.
    const k = Math.max(0, Math.min(6, cue.index)) / 2 + 1;
    if (from && touched.length) flare(from, cue.kind, 6, 16, 260, 0, holdOf(cue.source));
    // A discard strikes the hand it takes from.
    if (cue.op === "discard" && !touched.length) {
      const owner = ownerOf(cue.source);
      const hand = owner === null ? null : placeOfAnchor({ at: "hand", seat: owner === 0 ? 1 : 0 }, ratio);
      if (from && hand) {
        const t = bolt(from, hand, "harm", cue.ms * 0.4);
        harm({ ...hand, w: Math.max(40, hand.w), h: Math.max(56, hand.h) }, from, 0.6, cue.ms, t, null);
      }
      return;
    }
    // Many targets share the strokes there are.
    const few = on.length > 4 ? 0.4 : 1;
    on.slice(0, 12).forEach((card, i) => {
      const at = placeOfCard(card);
      if (!at) return;
      const hold = holdOf(card);
      const wait = touched.length && from ? bolt(from, at, cue.kind, Math.min(cue.op === "bounce" ? 130 : 190, cue.ms * 0.32), i * 18) + i * 18 : 0;
      EFFECT[cue.kind](at, from && touched.length ? from : null, cue, k * few, wait, hold);
    });
  };

  /** Whether light can run from one card to the next: an effect may have carried one of them away. */
  const linked = () => {
    const v = table.shown;
    const keys = new Set(v ? ([0, 1] as const).flatMap((mat) => linksOf(v, mat).map((l) => l.key)) : []);
    return (a: CardId | undefined, b: CardId | undefined) => !!a && !!b && keys.has(pairKey(a, b));
  };

  /** The view may still be on its way to the mat that won, longer than planned on a slow machine. */
  const atRest = async (card: CardId | undefined) => {
    const pan = card === undefined ? null : cardEl(card)?.closest(".pan");
    await Promise.allSettled(pan?.getAnimations().map((a) => a.finished) ?? []);
  };
  const crown = (cue: Extract<Cue, { t: "victory" }>) => {
    const at = cue.cards.flatMap((c) => placeOfCard(c) ?? []);
    if (!at.length) return;
    const each = Math.min(70, (cue.ms * 0.55) / at.length);
    const mid = { x: innerWidth / 2, y: innerHeight / 2 };
    const few = Math.max(6, Math.floor(180 / at.length));
    at.forEach((p, i) => {
      const s = unit(p);
      flare(p, "gold", Math.min(8, few), 20, 460, i * each, null, 4.6);
      star(p.x, p.y, 64 * s, i % 2 ? "plain" : "gold", 420, i * each);
      for (let j = 0; j < Math.min(5, few / 2); j++)
        add({ x: p.x + wide(p.w * 0.5), y: p.y - p.h * 0.2, vx: wide(24), vy: (-60 - rand() * 90) * s, drag: 0.7, color: j % 2 ? "gold" : "plain", len: 13 * s, end: 5, thick: 4, life: 800 + rand() * 500, delay: i * each + rand() * 160, fade: 0.6 });
      // Then every card gives its light to the middle, where the wheel will turn.
      for (let j = 0; j < Math.min(9, few / 2); j++) {
        const [x, y] = [p.x + wide(p.w * 0.4), p.y + wide(p.h * 0.4)];
        add({ way: "curve", x, y, cx: (x + mid.x) / 2 - (y - mid.y) * 0.35, cy: (y + mid.y) / 2 + (x - mid.x) * 0.35, tx: mid.x + wide(10), ty: mid.y + wide(10), ease: (t) => t ** 2.4, color: j % 3 ? "gold" : "plain", len: 34, end: 52, thick: 7.4, life: 430, delay: Math.max(0, cue.ms - 470) + j * 22, rise: 0.15, fade: 0.05 });
      }
    });
    star(mid.x, mid.y, 190, "gold", 620, cue.ms - 60);
    star(mid.x, mid.y, 110, "plain", 420, cue.ms - 40);
  };

  const hear = (cue: Cue) => {
    if (settings.pace === 0) return;
    if (settings.reduced) return quiet(cue);
    switch (cue.t) {
      case "impact":
        return impact(cue);
      case "fizzle": {
        const at = placeOfCard(cue.source);
        if (!at) return;
        for (let i = 0; i < 5; i++)
          add({ x: at.x + wide(at.w * 0.3), y: at.y + at.h * 0.3, vx: wide(26), vy: -30 - rand() * 20, drag: 1, fall: 260, color: "ash", len: 9, end: 4, thick: 3.2, life: 380, alpha: 0.7, delay: i * 14 });
        return;
      }
      case "charge": {
        const at = cue.path.map(placeOfCard);
        const joined = linked();
        // Light runs the path from its end to its start.
        const n = Math.max(1, at.length - 1);
        const each = (cue.ms * 0.72) / n;
        for (let i = at.length - 1; i > 0; i--) {
          const [a, b] = [at[i], at[i - 1]];
          if (a && b && joined(cue.path[i], cue.path[i - 1])) run(a, b, "path", 4, Math.max(90, each * 1.5), (at.length - 1 - i) * each, unit(a));
        }
        const start = at[0];
        if (start) {
          flare(start, "path", 10, 18, 300, cue.ms * 0.72, null);
          star(start.x, start.y, 54 * unit(start), "path", 260, cue.ms * 0.7);
        }
        return;
      }
      case "step": {
        const at = placeOfCard(cue.card);
        if (at) flare(at, cue.index >= 3 ? "gold" : "path", 6 + Math.min(8, cue.index), 12 + 2 * Math.min(8, cue.index), 300, cue.ms * 0.6, holdOf(cue.card), 3.4 + 0.2 * Math.min(6, cue.index));
        return;
      }
      case "echo": {
        const [a, b] = [placeOfCard(cue.of), placeOfCard(cue.card)];
        if (!a || !b) return;
        // Three passes, each fainter: the same thing heard again.
        for (const i of [0, 1, 2]) run(a, b, "ghost", 3, cue.ms * 0.8, i * cue.ms * 0.26, unit(b) * (1.3 - i * 0.25));
        flare(b, "ghost", 10, 20, 320, cue.ms * 0.7, holdOf(cue.card));
        return;
      }
      case "resonance": {
        const path = cue.path.filter((c) => cardEl(c, "mat"));
        const at = path.flatMap((c) => placeOfCard(c) ?? []);
        const joined = linked();
        const each = (cue.ms * 0.62) / Math.max(1, at.length - 1);
        at.forEach((p, i) => {
          const prev = at[i - 1];
          if (prev && joined(path[i - 1], path[i])) run(prev, p, "gold", 5, Math.max(80, each * 1.4), (i - 1) * each, unit(p) * 1.25);
          flare(p, i % 2 ? "gold" : "plain", 9, 16 + 3 * i, 380, i * each, null, 4.4);
        });
        const end = at.at(-1);
        if (!end) return;
        const t = cue.ms * 0.62;
        const s = unit(end);
        // The last card sounds: light thrown out from all of its edge, over the rings the mat draws.
        flare(end, "gold", 26, 120, 640, t, null, 6);
        flare(end, "plain", 14, 62, 420, t, null, 7);
        star(end.x, end.y, 110 * s, "gold", 480, t);
        return;
      }
      case "ward": {
        const at = placeOfCard(cue.card);
        if (!at) return;
        const hold = holdOf(cue.card);
        if (!cue.broke) return star(at.x + at.w * 0.42, at.y - at.h * 0.44, 30 * unit(at), "guard", 260, cue.ms * 0.8, hold);
        const from = cue.source && cue.source !== cue.card ? placeOfCard(cue.source) : null;
        // The blow stops at the edge it cannot cross.
        const edge = from ? edgeToward(at, from) : at;
        const t = from ? bolt(from, { ...edge }, "harm", cue.ms * 0.2) : 0;
        const s = unit(at);
        for (let i = 0; i < 18; i++) {
          const p = rim(at, (i + 0.5) / 18, 4);
          const a = Math.atan2(p.ny + wide(0.7), p.nx + wide(0.7));
          const v = (170 + rand() * 230) * s;
          add({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 4.5, fall: 190, along: false, turn: p.turn, spin: wide(3.4), color: i % 5 ? "guard" : "plain", len: 25 * s, end: 11 * s, thick: 5.4 * s, life: cue.ms * (0.8 + rand() * 0.35), delay: t, rise: 0.02, fade: 0.55, hold });
        }
        if (from) flare({ ...edge, w: 10, h: 10 }, "plain", 7, 20, 240, t, null);
        return;
      }
      case "sigils": {
        const at = placeOfCard(cue.card);
        if (!at) return;
        const hold = holdOf(cue.card);
        for (let i = 0; i < Math.min(5, cue.n); i++) {
          const c = pip(at, Math.min(4, Math.max(0, cue.total - cue.n) + i));
          star(c.x, c.y, 40 * unit(at), "ghost", 300, 120 + i * 80, hold);
          for (let j = 0; j < 4; j++)
            add({ x: c.x, y: c.y, vx: wide(90), vy: -30 - rand() * 60, drag: 3, fall: 240, color: "mark", len: 13, end: 5, thick: 5, life: 380, delay: 130 + i * 80, hold });
        }
        return;
      }
      case "land":
        // The board has the card after this tick, and its new lines with it.
        void tick().then(() => landed(cue));
        return;
      case "destroy": {
        const at = placeOfCard(cue.card) ?? placeOfAnchor({ at: "cell", mat: cue.mat, cell: cue.cell }, ratio);
        if (!at) return;
        const s = unit(at);
        for (let i = 0; i < 26; i++) {
          const a = rand() * TAU;
          const v = (90 + rand() * 330) * s;
          add({ x: at.x + Math.cos(a) * at.w * 0.2, y: at.y + Math.sin(a) * at.h * 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, drag: 2.6, fall: 420 * s, color: i % 3 === 0 ? "harm" : i % 3 === 1 ? "ember" : "ash", len: (12 + rand() * 12) * s, end: 4 * s, thick: (3 + rand() * 2.6) * s, life: cue.ms * (0.8 + rand() * 0.7), rise: 0.02, fade: 0.55 });
        }
        return;
      }
      case "flight": {
        if (cue.reason !== "destroy" && cue.reason !== "recover") return;
        const down = cue.reason === "destroy";
        const [a, b] = [placeOfAnchor(cue.from, ratio), placeOfAnchor(cue.to, ratio)];
        if (!a || !b) return;
        const n = down ? 9 : 12;
        for (let i = 0; i < n; i++) {
          const [x, y] = [a.x + wide(a.w * 0.45), a.y + wide(a.h * 0.4)];
          add({ way: "curve", x, y, cx: (x + b.x) / 2 + wide(60), cy: Math.min(y, b.y) - (down ? 20 : 60) - rand() * 50, tx: b.x + wide(down ? 3 : b.w * 0.3), ty: b.y + wide(3), ease: down ? (t) => 0.35 * t + 0.65 * inCubic(t) : outCubic, color: down ? (i % 2 ? "ember" : "harm") : i % 2 ? "ghost" : "mark", len: 17, end: 7, thick: 4.4, life: cue.ms * (0.9 + rand() * 0.5), delay: i * 12, rise: 0.06, fade: 0.1 });
        }
        return;
      }
      case "victory": {
        if (cue.mine) void atRest(cue.cards[0]).then(() => crown(cue));
        return;
      }
      case "progress": {
        if (cue.to <= cue.from) return;
        const el = document.querySelector<HTMLElement>(`[data-seat="${cue.seat}"] .num`);
        if (!el) return;
        const at = placeOf(el);
        flare({ ...at, w: at.w * 0.9, h: at.h }, "gold", cue.left <= 2 ? 16 : 9, cue.left <= 2 ? 30 : 18, 480, 0, null, 4);
        return;
      }
      case "turn": {
        // The gold braid of the mat that wakes catches light: from the seam outward, along its top and its foot.
        const cloth = document.querySelector(`.cell[data-spot^="${cue.seat},"]`)?.closest(".pan")?.querySelector<HTMLElement>(".cloth");
        if (!cloth) return;
        const at = placeOf(cloth);
        const r = cloth.getBoundingClientRect();
        const hold: Hold = { el: cloth, x: r.left, y: r.top, dx: 0, dy: 0, seen: 0 };
        // Your mat lies to the right of the seam, theirs to the left.
        const out = cue.seat === table.bottom ? 1 : -1;
        const [n, len] = [12, (at.w / 12) * 0.9];
        for (let i = 0; i < n; i++)
          for (const side of [-1, 1])
            add({
              x: at.x + out * at.w * ((i + 0.5) / n - 0.5) - out * 8, y: at.y + side * (at.h / 2 - 1), vx: out * 40, along: false, turn: 0,
              color: i % 4 ? "gold" : "plain", len: len * 0.5, end: len, thick: 7, life: 260, delay: (i / n) * 300, alpha: cue.mine ? 1 : 0.7, rise: 0.25, fade: 0.6, hold,
            });
        return;
      }
      case "trace":
        if (cue.shorter) return;
        void tick().then(() => {
          const m = table.mode;
          const card = m.t === "invoke" ? m.path.at(-1) : undefined;
          const at = card ? placeOfCard(card) : null;
          if (at && card) flare(at, "path", 6 + Math.min(8, cue.n), 10 + Math.min(10, cue.n), 280, 0, holdOf(card), 3.4);
        });
        return;
    }
  };

  /** The middle of the side of `at` that faces `from`. */
  const edgeToward = (at: Place, from: Place): Place => {
    const [dx, dy] = [from.x - at.x, from.y - at.y];
    const k = Math.min(at.w / 2 / Math.abs(dx || 1e-6), at.h / 2 / Math.abs(dy || 1e-6));
    return { ...at, x: at.x + dx * k, y: at.y + dy * k };
  };

  const landed = (cue: Extract<Cue, { t: "land" }>) => {
    const at = placeOfCard(cue.card);
    if (!at) return;
    const s = unit(at);
    // Dust from under the edges, low and quick. Its links are struck on the mat itself (MatFx).
    const n = 16;
    for (let i = 0; i < n; i++) {
      const p = rim(at, (i + rand()) / n, 1);
      const a = Math.atan2(p.y - at.y, p.x - at.x) + wide(0.3);
      const far = (14 + rand() * 24) * s;
      add({ way: "curve", x: p.x, y: p.y, cx: p.x, cy: p.y, tx: p.x + Math.cos(a) * far, ty: p.y + Math.sin(a) * far + 3, ease: outCubic, color: "dust", len: 18 * s, end: 8 * s, thick: 5, alpha: 0.85, life: 300 + rand() * 160, rise: 0.05, fade: 0.7 });
    }
  };

  /** Reduced motion: the same moments in the same colours, on the spot. */
  const quiet = (cue: Cue) => {
    const light = (card: CardId, color: Color, delay = 0) => {
      const at = placeOfCard(card);
      if (at) still(at, color, delay, holdOf(card));
    };
    switch (cue.t) {
      case "impact":
        return (cue.targets.length ? cue.targets : [cue.source]).slice(0, 12).forEach((c) => light(c, cue.kind));
      case "fizzle":
        return light(cue.source, "ash");
      case "ward":
        return light(cue.card, "guard");
      case "destroy":
        return light(cue.card, "harm");
      case "echo":
        return light(cue.card, "ghost");
      case "resonance":
        return cue.path.slice(-10).forEach((c) => light(c, "gold"));
      case "victory":
        return cue.cards.slice(0, 12).forEach((c, i) => light(c, "gold", i * 70));
      case "land":
        void tick().then(() => light(cue.card, "path"));
    }
  };

  $effect(() => table.cues.on(hear));
  $effect(() => () => cancelAnimationFrame(frame));
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>

<style>
  canvas {
    position: absolute;
    inset: 0;
    z-index: 41;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
</style>
