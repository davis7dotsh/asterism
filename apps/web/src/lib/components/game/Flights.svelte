<!--
  Cards on the move. A flight is a stand-in for the card, drawn over the table and carried from
  where the card was to where it is now, while the real one waits unseen in its new place. The
  table keeps the time (see cues.ts); this only makes each trip look like a hand moved it.
-->
<script lang="ts" module>
  import { SvelteSet } from "svelte/reactivity";
  import type { CardId as Id } from "@asterism/game";

  /** Cards in the air right now. Their real elements carry `data-aloft`, which hides them. */
  export const flying: ReadonlySet<Id> & { add(id: Id): unknown; delete(id: Id): unknown } = new SvelteSet<Id>();
</script>

<script lang="ts">
  import { tick, untrack } from "svelte";
  import { type CardId, getCard } from "@asterism/game";
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import type { Cue, FlightReason } from "#lib/game/cues.ts";
  import { type Place, cardEl, placeOf, placeOfAnchor, heldEl } from "#lib/game/places.ts";
  import { settings } from "#lib/game/settings.svelte.ts";
  import type { Table } from "#lib/game/table.svelte.ts";
  import { loadLook, ratioOf } from "#lib/look.ts";
  import { rng } from "#lib/theme/pencil.ts";

  let { table }: { table: Table } = $props();

  const look = loadLook();
  const ratio = ratioOf(look);
  let reversedView = $derived(
    table.shown?.config.reversed === "effectOnly" ? ("effect" as const) : ("readable" as const),
  );

  type FlightCue = Extract<Cue, { t: "flight" }>;
  type DestroyCue = Extract<Cue, { t: "destroy" }>;

  type Flight = {
    readonly key: number;
    readonly cue: FlightCue;
    readonly from: Place;
    readonly to: Place;
    /** The width the stand-in is laid out at: its larger end, so it is only ever scaled down. */
    readonly w: number;
    readonly delay: number;
  };
  type Wreck = { readonly key: number; readonly cue: DestroyCue; readonly at: Place; readonly shards: ReadonlyArray<Shard> };

  let flights = $state.raw<ReadonlyArray<Flight>>([]);
  let wrecks = $state.raw<ReadonlyArray<Wreck>>([]);
  let keys = 0;

  // -------------------------------------------------------------------------
  // How each trip is made
  // -------------------------------------------------------------------------

  type Style = {
    /** Height of the arc, as a share of the distance, and the least and most of it in px. */
    readonly arc: readonly [number, number, number];
    /** Extra size half way: how near the card comes to your eye. */
    readonly rise: number;
    /** Most degrees it leans into the turn. */
    readonly lean: number;
    readonly ease: (t: number) => number;
    /** Share of the time spent lifting straight up before it goes. */
    readonly lift?: number;
    /** When it turns over, 0 to 1 of the trip: [from, to]. */
    readonly turn?: readonly [number, number];
  };
  const out = (p: number) => (t: number) => 1 - (1 - t) ** p;
  const inOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
  /** Off smartly, then drifts the last of the way in: a card thrown on cloth. */
  const thrown = (t: number) => 0.72 * out(3)(t) + 0.28 * inOut(t);

  const STYLE: Record<FlightReason, Style> = {
    play: { arc: [0.1, 24, 90], rise: 0.12, lean: 5, ease: thrown, turn: [0.48, 0.84] },
    draw: { arc: [0.16, 14, 120], rise: 0.06, lean: 9, ease: inOut, turn: [0.36, 0.74] },
    // Held up for a moment on the way: this is the card that was looked for.
    search: { arc: [0.24, 20, 170], rise: 0.3, lean: 5, ease: (t) => 0.55 * out(2.4)(t) + 0.45 * t ** 3, turn: [0.24, 0.56] },
    return: { arc: [0.2, 26, 130], rise: 0.14, lean: 12, ease: inOut, turn: [0.55, 0.9] },
    discard: { arc: [0.12, 16, 90], rise: 0.02, lean: 14, ease: (t) => t * t * (3 - 2 * t), lift: 0.28 },
    destroy: { arc: [0, 0, 0], rise: 0, lean: 0, ease: inOut },
    recover: { arc: [0.24, 24, 150], rise: 0.16, lean: 7, ease: out(2.6) },
    offer: { arc: [0.12, 20, 110], rise: 0.04, lean: 10, ease: inOut, turn: [0.25, 0.6] },
  };

  const FRAMES = 18;
  const seen = (cue: FlightCue) => cue.def !== null;
  /** Which way up it starts and ends: the back shows whenever its reader may not know it. */
  const faces = (cue: FlightCue): readonly [boolean, boolean] => {
    if (!seen(cue)) return [false, false];
    switch (cue.reason) {
      case "play":
        // Theirs comes over the table with its back to you and is turned as it is set down.
        return [cue.from.at !== "hand" || cue.from.seat === table.bottom, cue.placement !== "down"];
      case "draw":
      case "search":
        return [false, true];
      case "return":
        return [true, cue.to.at === "hand" && cue.to.seat === table.bottom];
      case "offer":
        return [true, false];
      default:
        return [true, true];
    }
  };

  /** The whole trip as keyframes, so the browser can fly it on its own while the page is busy. */
  const trip = (f: Flight, to: Place) => {
    const s = STYLE[f.cue.reason];
    const { from } = f;
    const lift = s.lift ?? 0;
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    // Let go right over its place, it only drops: no arc, no swing.
    const arc = Math.min(s.arc[2], Math.max(s.arc[1], dist * s.arc[0]), dist * 0.4);
    const side = (Math.sign(to.x - from.x) || 1) * Math.min(1, dist / 180);
    const fromW = from.w || to.w * 1.06;
    const toIcon = to.w < 48 && fromW > 48;
    const fromIcon = fromW < 48 && to.w > 48;
    return Array.from({ length: FRAMES + 1 }, (_, i) => {
      const clock = i / FRAMES;
      const up = lift ? Math.min(1, clock / lift) : 1;
      const gone = lift ? Math.max(0, (clock - lift) / (1 - lift)) : clock;
      const t = s.ease(gone);
      const air = Math.sin(Math.PI * t);
      const x = from.x + (to.x - from.x) * t;
      const y = from.y + (to.y - from.y) * t - arc * air - (lift ? 16 * out(2)(up) * (1 - t) : 0);
      const w = (fromW + (to.w - fromW) * t) * (1 + s.rise * air + (lift ? 0.04 * up * (1 - t) : 0));
      const turn = from.turn + (to.turn - from.turn) * t + s.lean * side * air;
      // Going into a deck or a void it is swallowed at the very end; coming out it is there at once.
      const opacity = toIcon ? Math.min(1, (1 - gone) / 0.12) : fromIcon ? Math.min(1, clock / 0.08) : 1;
      return {
        offset: clock,
        opacity,
        transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${turn.toFixed(2)}deg) scale(${(w / f.w).toFixed(4)})`,
      };
    });
  };

  const turning = (f: Flight) => {
    const [a, b] = faces(f.cue);
    const from = a ? 0 : 180;
    const to = b ? 0 : 180;
    const [t0, t1] = STYLE[f.cue.reason].turn ?? [0, 1];
    return [
      { offset: 0, transform: `perspective(900px) rotateY(${from}deg)` },
      { offset: t0, transform: `perspective(900px) rotateY(${from}deg)`, easing: "cubic-bezier(0.45, 0, 0.2, 1)" },
      { offset: t1, transform: `perspective(900px) rotateY(${to}deg)` },
      { offset: 1, transform: `perspective(900px) rotateY(${to}deg)` },
    ];
  };

  // -------------------------------------------------------------------------
  // In the air
  // -------------------------------------------------------------------------

  type Aloft = { readonly f: Flight; readonly body: Animation; to: Place; el: HTMLElement | null };
  const aloft = new Map<number, Aloft>();
  /** Real cards to keep out of sight, and what hides them. */
  const hide = (el: HTMLElement | null) => el?.setAttribute("data-aloft", "");
  const show = (el: HTMLElement | null) => el?.removeAttribute("data-aloft");

  /** The real card in the place it flies to. One taken off a mat fades there a while: that is not it. */
  const goal = (cue: FlightCue) =>
    cue.to.at === "cell" ? cardEl(cue.card, "mat") : cue.to.at === "hand" ? cardEl(cue.card, "hand") : null;

  let frame = 0;
  /**
   * The hand closes up and the view may move while a card is on its way: each frame it is
   * aimed at where its place is now, and the real card there is kept hidden.
   */
  const steer = () => {
    frame = 0;
    for (const a of aloft.values()) {
      const el = goal(a.f.cue);
      if (!el) continue;
      if (el !== a.el) {
        a.el = el;
        hide(el);
      }
      const now = placeOf(el);
      if (Math.abs(now.x - a.to.x) + Math.abs(now.y - a.to.y) + Math.abs(now.w - a.to.w) > 1.5) {
        a.to = now;
        if (a.body.effect instanceof KeyframeEffect) a.body.effect.setKeyframes(trip(a.f, now));
      }
    }
    if (aloft.size > 0) frame = requestAnimationFrame(steer);
  };

  const landed = (key: number) => {
    const a = aloft.get(key);
    aloft.delete(key);
    if (a) {
      show(a.el);
      flying.delete(a.f.cue.card);
    }
    flights = flights.filter((f) => f.key !== key);
  };

  // Told once and flown once: nothing the table does on the way may start a trip again.
  const launch = (f: Flight) => (node: HTMLElement) => untrack(() => send(f, node));
  const send = (f: Flight, node: HTMLElement) => {
    const timing = { duration: f.cue.ms, delay: f.delay, fill: "both" as const };
    const body = node.animate(trip(f, f.to), timing);
    node.querySelector(".two")?.animate(turning(f), timing);
    const ash = f.cue.reason === "discard" ? [0, 0, 0.62] : f.cue.reason === "recover" ? [0.7, 0, 0] : null;
    if (ash) node.querySelector(".ash")?.animate(ash.map((opacity) => ({ opacity })), timing);
    aloft.set(f.key, { f, body, to: f.to, el: null });
    frame ||= requestAnimationFrame(steer);
    // A played card is put down by its `land`; the others are home when they arrive.
    body.onfinish = () => (f.cue.reason === "play" ? setTimeout(() => landed(f.key), 160) : landed(f.key));
    return () => body.cancel();
  };

  const fly = (cue: FlightCue) => {
    // Measured before the board changes: this is where the card still is. One out of a deck or a
    // void was nowhere on the table.
    const el =
      cue.from.at === "deck" || cue.from.at === "void"
        ? null
        : ((cue.reason === "offer" ? heldEl(cue.card) : null) ?? cardEl(cue.card));
    const from =
      cue.from.at === "point" ? placeOfAnchor(cue.from, ratio) : el ? placeOf(el) : placeOfAnchor(cue.from, ratio);
    hide(el);
    void tick().then(() => {
      const now = goal(cue);
      const to = (now && now !== el ? placeOf(now) : null) ?? placeOfAnchor(cue.to, ratio);
      if (!from || !to || to.w === 0) return show(now ?? el);
      hide(now);
      const at = from.w === 0 ? { ...from, w: to.w * 1.08, h: to.h * 1.08, turn: 0 } : from;
      flying.add(cue.card);
      flights = [
        ...flights,
        { key: ++keys, cue, from: at, to, w: Math.max(at.w, to.w), delay: cue.reason === "offer" ? (cue.nth * cue.ms) / 4 : 0 },
      ];
    });
  };

  // -------------------------------------------------------------------------
  // Broken cards
  // -------------------------------------------------------------------------

  /** One piece of a broken card: its outline on the card in percent, and where it is thrown. */
  type Shard = { readonly clip: string; readonly dx: number; readonly dy: number; readonly spin: number; readonly ox: number; readonly oy: number };

  /** Cracks run from a point near the middle to the edge, never twice the same way. */
  const breakUp = (seed: number, w: number): ReadonlyArray<Shard> => {
    const r = rng(seed * 6151);
    const n = 7;
    const [cx, cy] = [40 + r() * 20, 38 + r() * 24];
    const turn = r() * Math.PI * 2;
    const angles = Array.from({ length: n }, (_, i) => turn + ((i + (r() - 0.5) * 0.55) / n) * Math.PI * 2);
    /** Where a ray from the middle leaves the card, in percent. */
    const edge = (a: number) => {
      const [dx, dy] = [Math.cos(a), Math.sin(a)];
      const t = Math.min(dx > 0 ? (100 - cx) / dx : dx < 0 ? -cx / dx : 1e9, dy > 0 ? (100 - cy) / dy : dy < 0 ? -cy / dy : 1e9);
      return [cx + dx * t, cy + dy * t] as const;
    };
    /** Each crack kinks half way, and both pieces beside it share the kink. */
    const cracks = angles.map((a) => {
      const e = edge(a);
      const k = 0.4 + r() * 0.25;
      const off = (r() - 0.5) * 16;
      return { a, e, kink: [cx + (e[0] - cx) * k - Math.sin(a) * off, cy + (e[1] - cy) * k + Math.cos(a) * off] as const };
    });
    const corners = [[0, 0], [100, 0], [100, 100], [0, 100]] as const;
    const angleOf = (p: readonly [number, number]) => Math.atan2(p[1] - cy, p[0] - cx);
    const past = (a: number, from: number) => (((a - from) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return cracks.map((c, i) => {
      const next = cracks[(i + 1) % n]!;
      const span = past(next.a, c.a);
      const between = corners.filter((p) => past(angleOf(p), c.a) < span).sort((p, q) => past(angleOf(p), c.a) - past(angleOf(q), c.a));
      const poly = [[cx, cy] as const, c.kink, c.e, ...between, next.e, next.kink];
      const mid = c.a + span / 2;
      const far = w * (0.42 + r() * 0.5);
      const [ox, oy] = [0, 1].map((k) => poly.reduce((v, p) => v + p[k]!, 0) / poly.length) as [number, number];
      return {
        clip: `polygon(${poly.map((p) => `${p[0].toFixed(1)}% ${p[1].toFixed(1)}%`).join(",")})`,
        dx: Math.cos(mid) * far,
        dy: Math.sin(mid) * far * 0.8,
        spin: (r() < 0.5 ? -1 : 1) * (12 + r() * 30),
        ox,
        oy,
      };
    });
  };

  const wreck = (cue: DestroyCue) => {
    const el = cardEl(cue.card);
    const at = el ? placeOf(el) : placeOfAnchor({ at: "cell", mat: cue.mat, cell: cue.cell }, ratio);
    if (!at || at.w === 0) return;
    // It is in pieces: the card itself does not also fade out under them.
    hide(el);
    wrecks = [...wrecks, { key: ++keys, cue, at, shards: breakUp(keys, at.w) }];
  };

  const shatter = (w: Wreck) => (node: HTMLElement) => untrack(() => scatter(w, node));
  const scatter = (w: Wreck, node: HTMLElement) => {
    const ms = w.cue.ms;
    const pieces = [...node.querySelectorAll<HTMLElement>(".shard")];
    const moves = pieces.map((el, i) => {
      const s = w.shards[i]!;
      const drop = w.at.h * 0.34;
      return el.animate(
        Array.from({ length: 11 }, (_, k) => {
          const t = k / 10;
          // A held breath on the crack, thrown apart, then gravity has them.
          const go = t < 0.1 ? t * 0.35 : 0.035 + 0.965 * (1 - (1 - (t - 0.1) / 0.9) ** 3);
          return {
            offset: t,
            opacity: t < 0.5 ? 1 : 1 - ((t - 0.5) / 0.5) ** 1.6,
            transform: `translate(${(s.dx * go).toFixed(1)}px, ${(s.dy * go + drop * t * t).toFixed(1)}px) rotate(${(s.spin * go).toFixed(1)}deg) scale(${(1 - 0.24 * t).toFixed(3)})`,
          };
        }),
        { duration: ms, fill: "both" },
      );
    });
    node.querySelector(".flash")?.animate([{ opacity: 0.85 }, { opacity: 0.6, offset: 0.1 }, { opacity: 0, offset: 0.3 }, { opacity: 0 }], {
      duration: ms,
      fill: "both",
    });
    const last = moves.at(-1);
    if (last) last.onfinish = () => (wrecks = wrecks.filter((x) => x.key !== w.key));
    return () => moves.forEach((a) => a.cancel());
  };

  // -------------------------------------------------------------------------

  $effect(() =>
    table.cues.on((cue) => {
      if (cue.t === "land") {
        // The real card is on the mat after this tick: the stand-in leaves in the same frame.
        const f = flights.find((x) => x.cue.card === cue.card && x.cue.reason === "play");
        if (f) void tick().then(() => landed(f.key));
        return;
      }
      if (settings.reduced || settings.pace === 0) return;
      // The embers of a broken card are drawn as particles.
      if (cue.t === "flight" && cue.reason !== "destroy") fly(cue);
      if (cue.t === "destroy") wreck(cue);
    }),
  );

  // The table stopped playing, perhaps because the player skipped on: nothing lags far behind it.
  $effect(() => {
    if (!table.animating) for (const a of aloft.values()) a.body.updatePlaybackRate(3);
  });

  $effect(() => () => {
    cancelAnimationFrame(frame);
    for (const a of aloft.values()) {
      show(a.el);
      flying.delete(a.f.cue.card);
    }
    aloft.clear();
  });

  /** As the mats do: a card big enough to read shows its text. */
  const detail = (w: number) => (w >= 100 ? ("medium" as const) : ("tiny" as const));
</script>

<div class="flights" aria-hidden="true">
  {#each wrecks as w (w.key)}
    <div class="wreck" style:left="{w.at.x - w.at.w / 2}px" style:top="{w.at.y - w.at.h / 2}px" style:width="{w.at.w}px" style:height="{w.at.h}px" {@attach shatter(w)}>
      {#each w.shards as s, i (i)}
        <div class="shard" style:clip-path={s.clip} style:transform-origin="{s.ox}% {s.oy}%">
          <CardFace card={getCard(w.cue.def)} size="tiny" {look} width={w.at.w} />
          <i class="flash"></i>
        </div>
      {/each}
    </div>
  {/each}
  {#each flights as f (f.key)}
    {@const h = f.w * ratio}
    <div class="flight" style:width="{f.w}px" style:height="{h}px" style:margin="{-h / 2}px 0 0 {-f.w / 2}px" {@attach launch(f)}>
      <i class="shade"></i>
      <div class="two">
        {#if f.cue.def}
          <span class="front">
            <CardFace
              card={getCard(f.cue.def)}
              size={f.cue.reason === "offer" && f.w > 150 ? "large" : detail(f.w)}
              {look}
              width={f.w}
              state={{ face: "up", reversed: f.cue.placement === "reversed", reversedView }}
            />
            <i class="ash"></i>
          </span>
        {/if}
        <span class="back"><CardFace card={null} size="tiny" {look} width={f.w} state={{ face: "down" }} /></span>
      </div>
    </div>
  {/each}
</div>

<style>
  .flights {
    position: absolute;
    inset: 0;
    z-index: 40;
    overflow: clip;
    pointer-events: none;
    contain: layout style;
  }
  .flight,
  .wreck {
    position: absolute;
  }
  .flight {
    left: 0;
    top: 0;
    will-change: transform;
  }
  .two {
    position: absolute;
    inset: 0;
    transform-style: preserve-3d;
  }
  .front,
  .back {
    position: absolute;
    inset: 0;
    backface-visibility: hidden;
  }
  .back {
    transform: rotateY(180deg);
  }
  /* What the card throws on the table under it. */
  .shade {
    position: absolute;
    inset: 4% -2% -6% 4%;
    border-radius: 7px;
    background: #05030c;
    opacity: 0.36;
  }
  /* The colour going out of a card on its way to the void. */
  .ash {
    position: absolute;
    inset: 0;
    border-radius: 6px;
    background: #17131f;
    opacity: 0;
  }
  .shard {
    position: absolute;
    inset: 0;
    will-change: transform, opacity;
  }
  .flash {
    position: absolute;
    inset: 0;
    background: #fff3e0;
    opacity: 0;
  }
  /* The real card, while its stand-in is in the air. */
  :global([data-aloft]) {
    opacity: 0 !important;
  }
</style>
