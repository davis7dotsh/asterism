import { Result } from "effect";
import {
  type Action,
  type CardId,
  type Cell,
  type EffectKind,
  type GameEvent,
  type Placement,
  type PlayerView,
  type Seat,
  type Board,
  applyAction,
  constellations,
  describeEvent,
  getCard,
  legalActions,
  other,
  previewInvoke,
  sightlines,
  stateFromView,
} from "@asterism/game";
import type { Batch, GameSession } from "#lib/session/types.ts";
import { cueBus } from "./cues.ts";
import { terms } from "#lib/terms.svelte.ts";

export type Mode =
  | { readonly t: "idle" }
  | { readonly t: "play"; readonly card: CardId; readonly placement: Placement }
  | { readonly t: "flip"; readonly card: CardId; readonly reversed: boolean }
  | { readonly t: "invoke"; readonly path: ReadonlyArray<CardId> }
  /** Choosing the two hand cards of an offering. */
  | { readonly t: "offer"; readonly cards: ReadonlyArray<CardId> };

export type Spot = { readonly mat: Seat; readonly cell: Cell };

export type Pulse = {
  readonly id: number;
  readonly card: CardId;
  readonly kind: EffectKind | "plain";
  /** Source of an effect (bigger burst) or something it touched. */
  readonly source: boolean;
  readonly faint: boolean;
  /** What the effect did, floated up from its source. */
  readonly label?: string;
};

export type Inspect = {
  readonly def: string | null;
  readonly reversed: boolean;
  readonly faceDown: boolean;
  readonly pinned: boolean;
  /** A card on a mat, by id: what is shown follows the card as it is now. */
  readonly id?: CardId;
  /** Whose side of the table it is on, so the large view opens over the other side. */
  readonly over?: Seat;
  /** Where it was hovered: centre in window pixels and width in table pixels. The large card flies out from there. */
  readonly from?: { readonly x: number; readonly y: number; readonly w: number };
  /** A card on a mat: its live state, for the notes under its text. */
  readonly slot?: {
    readonly spent: boolean;
    readonly ward: boolean;
    readonly sigils: number;
    readonly mine: boolean;
  };
};

/** `turn` heads a turn, `top` is a move, `sub` is a step of the move above it. */
export type LogLine = {
  readonly id: number;
  readonly text: string;
  readonly level: "turn" | "top" | "sub";
  readonly seat: Seat | null;
  readonly kind?: EffectKind;
};

/** Events that start a new log entry; everything else is a step of the entry above. */
const TOP = new Set<GameEvent["type"]>([
  "turnStarted",
  "played",
  "flipped",
  "invoked",
  "turnEnded",
  "won",
  "drawn",
]);

/** Short verb for an effect, floated from its card while it fires. */
const fxLabel = (op: string, n: number) => {
  switch (op) {
    case "draw":
      return `Draw ${n || 1}`;
    case "search":
      return "Search";
    case "extraPlay":
      return `+${n} play`;
    case "extendPath":
      return `+${n} path`;
    case "move":
      return "Move";
    case "swap":
      return "Swap";
    case "rotate":
      return "Turn";
    case "flip":
      return "Flip";
    case "destroy":
      return "Destroy";
    case "bounce":
      return "Return";
    case "ward":
      return "Ward";
    case "mark":
      return n > 1 ? `+${n} sigils` : "+1 sigil";
    case "discard":
      return `Discard ${n || 1}`;
    default:
      return op;
  }
};

const sameCell = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;
const prefixOf = (prefix: ReadonlyArray<CardId>, path: ReadonlyArray<CardId>) =>
  prefix.length <= path.length && prefix.every((id, i) => path[i] === id);

const reducedMotion = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

type Beat = {
  readonly focus: CardId | null;
  readonly path: ReadonlyArray<CardId> | null;
  readonly pulses: ReadonlyArray<Omit<Pulse, "id">>;
  readonly ms: number;
};

/** Timeline for the events of one batch, played on the board as it was before them. */
const beatsFor = (events: ReadonlyArray<GameEvent>): Beat[] => {
  const beats: Beat[] = [];
  let path: ReadonlyArray<CardId> | null = null;
  for (const e of events) {
    if (e.type === "invoked") {
      path = e.path;
      beats.push({ focus: e.path[0] ?? null, path, pulses: [], ms: 420 });
    } else if (e.type === "effect") {
      beats.push({
        focus: e.source,
        path,
        pulses: [
          { card: e.source, kind: e.kind, source: true, faint: false, label: fxLabel(e.op, e.n) },
          ...e.targets
            .filter((t) => t !== e.source)
            .map((card) => ({ card, kind: e.kind, source: false, faint: false })),
        ],
        ms: 560,
      });
    } else if (e.type === "skipped") {
      beats.push({
        focus: e.source,
        path,
        pulses: [{ card: e.source, kind: e.kind, source: true, faint: true }],
        ms: 260,
      });
    }
  }
  return beats;
};

/** Where a hovered element is, for the large card that flies out of it. */
export const flightFrom = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: el.offsetWidth };
};

/** Total animation per batch stays under this, however long the path. */
const MAX_BATCH_MS = 4200;

/**
 * Everything the board shows and every choice the player is making. Derives what is
 * legal from the displayed view, so the UI never offers an illegal move.
 */
export class Table {
  readonly session: GameSession;
  /** Moments of play, for sound, flights and particles (see cues.ts). */
  readonly cues = cueBus();
  /** The view on screen. Lags the session's view while an animation plays. */
  shown = $state.raw<PlayerView | null>(null);
  mode = $state.raw<Mode>({ t: "idle" });
  hover = $state.raw<Spot | null>(null);
  /** Card under the pointer, for path previews and group highlight. */
  hoverCard = $state.raw<CardId | null>(null);
  animating = $state(false);
  focus = $state.raw<CardId | null>(null);
  fxPath = $state.raw<ReadonlyArray<CardId> | null>(null);
  pulses = $state.raw<ReadonlyArray<Pulse>>([]);
  log = $state.raw<ReadonlyArray<LogLine>>([]);
  /** Card shown large. Pinned by right-click or long-press, otherwise follows hover. */
  inspect = $state.raw<Inspect | null>(null);
  /** Recently played or flipped, so the board can draw the eye to them. */
  fresh = $state.raw<ReadonlySet<CardId>>(new Set());
  /** Cards an effect is touching right now, with the effect's kind. */
  hits = $state.raw<ReadonlyMap<CardId, EffectKind>>(new Map());
  /** The opponent's latest move, for the call line. */
  narration = $state.raw<{
    readonly id: number;
    readonly seat: Seat;
    readonly text: string;
  } | null>(null);
  /** What the opponent did on their last turn, in the viewer's words, for when yours starts. */
  recap = $state.raw<ReadonlyArray<string>>([]);
  /** The game just ended in front of us: play the finale. */
  finale = $state(false);

  #queue: Batch[] = [];
  /** Bumped by every resync, so an animation in flight never commits a stale view. */
  #gen = 0;
  /** Recent batches, for the test hook when something looks stuck. */
  trace: string[] = [];
  #skip: (() => void) | null = null;
  #names = new Map<CardId, string>();
  #ids = 0;
  #unsub: () => void;

  constructor(session: GameSession) {
    this.session = session;
    this.#unsub = session.subscribe((b) => this.#onBatch(b));
  }

  destroy() {
    this.#unsub();
    this.#skip?.();
  }

  // -------------------------------------------------------------------------
  // Derived
  // -------------------------------------------------------------------------

  get seat() {
    return this.session.seat;
  }

  /** Which side a spectator watches from. */
  watching = $state<Seat>(0);

  /** The seat drawn as "near" (your side). Spectators pick a side. */
  get bottom(): Seat {
    return this.session.seat ?? this.watching;
  }

  switchSide() {
    this.watching = other(this.watching);
  }

  legal = $derived.by((): ReadonlyArray<Action> => {
    const v = this.shown;
    if (!v || this.seat === null) return [];
    return legalActions(stateFromView(v), this.seat);
  });

  myTurn = $derived(!!this.shown && this.shown.winner === null && this.shown.active === this.seat);

  prompt = $derived(this.shown?.prompt ?? null);

  canEndTurn = $derived(this.legal.some((a) => a.type === "endTurn"));

  /** Your turn, and ending it is the only move there is. */
  outOfMoves = $derived(
    this.myTurn &&
      !this.prompt &&
      this.legal.length > 0 &&
      this.legal.every((a) => a.type === "endTurn"),
  );

  canOffer = $derived(this.legal.some((a) => a.type === "offer"));
  canMulligan = $derived(this.legal.some((a) => a.type === "mulligan"));
  /** A prompt with more choices after it: one press can decline them all. */
  canSkipRest = $derived(this.legal.some((a) => a.type === "skipRest"));
  /** Cards of your hand an enemy effect makes you choose from. */
  handPrompt = $derived.by((): ReadonlySet<CardId> => {
    const p = this.prompt;
    return new Set(p?.type === "chooseHandCard" ? p.options : []);
  });

  /** Links each empty cell would give the held card, by `mat,x,y`. Only cells it may go to. */
  linkGains = $derived.by((): ReadonlyMap<string, number> => {
    const m = this.mode;
    const v = this.shown;
    if (m.t !== "play" || !v || this.seat === null) return new Map();
    const me = this.seat;
    const state = stateFromView(v);
    const links = (b: Board, mat: Seat) =>
      sightlines(b, mat).filter((l) => l.connected && (l.from === m.card || l.hit === m.card))
        .length / 2;
    return new Map(
      this.playSpots.map((spot) => {
        const r = applyAction(state, me, {
          type: "play",
          card: m.card,
          cell: spot.cell,
          placement: m.placement,
          ...(spot.mat === me ? {} : { mat: spot.mat }),
        });
        const n = Result.isSuccess(r) ? links(r.success.state, spot.mat) : 0;
        return [`${spot.mat},${spot.cell.x},${spot.cell.y}`, n];
      }),
    );
  });

  playable = $derived(new Set(this.legal.flatMap((a) => (a.type === "play" ? [a.card] : []))));

  flippable = $derived(new Set(this.legal.flatMap((a) => (a.type === "flip" ? [a.card] : []))));

  invokePaths = $derived(this.legal.flatMap((a) => (a.type === "invoke" ? [a.path] : [])));

  /** Cards that can start an invoke right now. */
  invokable = $derived(new Set(this.invokePaths.map((p) => p[0]!)));

  /** Your constellations: how many can still be invoked this turn, and how many already were. */
  tally = $derived.by(() => {
    const v = this.shown;
    if (!v || this.seat === null) return { ready: 0, invoked: 0, total: 0 };
    const mine = v.players[this.seat].constellations;
    return {
      ready: mine.filter((c) => c.cards.some((id) => this.invokable.has(id))).length,
      invoked: this.myTurn ? mine.filter((c) => c.spent).length : 0,
      total: mine.length,
    };
  });

  /** The card shown large, as it is now: a hovered mat card that flips or is spent updates in place. */
  inspected = $derived.by((): Inspect | null => {
    const i = this.inspect;
    const v = this.shown;
    if (!i || !v || i.id === undefined || i.over === undefined) return i;
    const slot =
      v.mats[i.over].find((s) => s?.id === i.id) ??
      v.mats[other(i.over)].find((s) => s?.id === i.id);
    if (!slot) return i;
    const spent = v.active === slot.owner && v.winner === null && slot.spent;
    return {
      ...i,
      def: slot.def,
      reversed: slot.reversed,
      faceDown: slot.face === "down",
      slot: { spent, ward: slot.ward, sigils: slot.sigils, mine: slot.owner === this.seat },
    };
  });

  /** Cells the selected hand card can go to with the selected placement. */
  playSpots = $derived.by((): ReadonlyArray<Spot> => {
    const m = this.mode;
    if (m.t !== "play" || this.seat === null) return [];
    const me = this.seat;
    return this.legal.flatMap((a) =>
      a.type === "play" && a.card === m.card && a.placement === m.placement
        ? [{ mat: a.mat ?? me, cell: a.cell }]
        : [],
    );
  });

  /** Placements the selected hand card has at least one legal cell for. */
  placements = $derived.by((): ReadonlySet<Placement> => {
    const m = this.mode;
    if (m.t !== "play") return new Set();
    return new Set(
      this.legal.flatMap((a) => (a.type === "play" && a.card === m.card ? [a.placement] : [])),
    );
  });

  /** The play that hovering would commit. */
  pendingPlay = $derived.by((): Extract<Action, { type: "play" }> | null => {
    const m = this.mode;
    const h = this.hover;
    if (m.t !== "play" || !h || this.seat === null) return null;
    if (!this.playSpots.some((s) => s.mat === h.mat && sameCell(s.cell, h.cell))) return null;
    return {
      type: "play",
      card: m.card,
      cell: h.cell,
      placement: m.placement,
      ...(h.mat !== this.seat ? { mat: h.mat } : {}),
    };
  });

  /** The board as it would be after the hovered play, for the ghost. */
  ghost = $derived.by(() => {
    const a = this.pendingPlay;
    const v = this.shown;
    if (!a || !v || this.seat === null) return null;
    const r = applyAction(stateFromView(v), this.seat, a);
    if (Result.isFailure(r)) return null;
    const s = r.success.state;
    return {
      config: s.config,
      mats: s.mats,
      players: s.players,
      card: a.card,
      mat: a.mat ?? this.seat,
    };
  });

  /** What the hovered play does to its constellation. */
  ghostSummary = $derived.by(() => {
    const g = this.ghost;
    const v = this.shown;
    if (!g || !v) return null;
    const links = (b: Board) => sightlines(b, g.mat).filter((l) => l.connected).length / 2;
    const group = constellations(g, g.mat).find((c) => c.cards.includes(g.card)) ?? null;
    return {
      gained: Math.max(0, links(g) - links(v)),
      lost: Math.max(0, links(v) - links(g)),
      size: group?.cards.length ?? 0,
      power: group?.power ?? 0,
      enemy: g.mat !== this.seat,
    };
  });

  /** Legal invoke paths extending the one being built. */
  pathOptions = $derived.by(() => {
    const m = this.mode;
    if (m.t !== "invoke") return [];
    return this.invokePaths.filter((p) => prefixOf(m.path, p));
  });

  /** Cards that extend the current path by exactly one step. */
  nextSteps = $derived.by((): ReadonlySet<CardId> => {
    const m = this.mode;
    if (m.t !== "invoke") return new Set();
    const k = m.path.length;
    return new Set(this.pathOptions.flatMap((p) => (p.length === k + 1 ? [p[k]!] : [])));
  });

  /** Cards the current path can still end on (any depth). */
  pathEnds = $derived.by((): ReadonlySet<CardId> => {
    const m = this.mode;
    if (m.t !== "invoke") return new Set();
    return new Set(
      this.pathOptions.flatMap((p) => (p.length > m.path.length ? [p[p.length - 1]!] : [])),
    );
  });

  /** Which of several routes to the hovered card is shown (Tab cycles). */
  route = $state.raw<{ readonly card: CardId; readonly ix: number } | null>(null);

  /** Every legal route from the built path to the hovered card: shortest first, then board order. */
  routes = $derived.by((): ReadonlyArray<ReadonlyArray<CardId>> => {
    const m = this.mode;
    const h = this.hoverCard;
    if (m.t !== "invoke" || !h || m.path.includes(h)) return [];
    return this.pathOptions
      .filter((p) => p[p.length - 1] === h)
      .toSorted((a, b) => a.length - b.length);
  });

  /** The path being shown: built path, or a legal extension to the hovered card. */
  shownPath = $derived.by((): ReadonlyArray<CardId> => {
    const m = this.mode;
    if (m.t !== "invoke") return [];
    const rs = this.routes;
    if (rs.length === 0) return m.path;
    const r = this.route;
    const ix = r && r.card === this.hoverCard ? r.ix % rs.length : 0;
    return rs[ix]!;
  });

  /** What a click on the hovered card would do while tracing. */
  nextClick = $derived.by(() => {
    const m = this.mode;
    const h = this.hoverCard;
    if (m.t !== "invoke" || !h) return null;
    const at = m.path.indexOf(h);
    if (at === m.path.length - 1) return { t: "invoke" as const, n: m.path.length };
    if (at >= 0) return { t: "cut" as const, n: at + 1 };
    const rs = this.routes;
    if (rs.length > 0) {
      const r = this.route;
      const ix = r && r.card === h ? r.ix % rs.length : 0;
      return { t: "extend" as const, n: rs[ix]!.length, ix, of: rs.length };
    }
    if (this.invokable.has(h)) return { t: "restart" as const, n: 1 };
    return null;
  });

  /** Show the next route to the hovered card, when more than one reaches it. */
  cycleRoute() {
    const h = this.hoverCard;
    if (!h || this.routes.length < 2) return false;
    const r = this.route;
    this.route = { card: h, ix: r && r.card === h ? r.ix + 1 : 1 };
    return true;
  }

  preview = $derived.by(() => {
    const v = this.shown;
    const path = this.shownPath;
    if (!v || this.seat === null || path.length === 0) return [];
    return previewInvoke(v, this.seat, path);
  });

  /** Power and reach of the constellation being invoked. */
  invokeGroup = $derived.by(() => {
    const v = this.shown;
    const m = this.mode;
    if (!v || this.seat === null || m.t !== "invoke") return null;
    return v.players[this.seat].constellations.find((c) => c.cards.includes(m.path[0]!)) ?? null;
  });

  /** Cards the open prompt lets you pick on the board. */
  promptCards = $derived.by((): ReadonlySet<CardId> => {
    const p = this.prompt;
    return new Set(p?.type === "chooseCard" ? p.options : []);
  });

  promptSpots = $derived.by((): ReadonlyArray<Spot> => {
    const p = this.prompt;
    return p?.type === "chooseCell" ? p.options.map((cell) => ({ mat: p.mat, cell })) : [];
  });

  // -------------------------------------------------------------------------
  // Names
  // -------------------------------------------------------------------------

  nameOf = (card: CardId) => this.#names.get(card) ?? "a hidden card";

  #learn(view: PlayerView) {
    for (const h of view.hand) this.#names.set(h.id, getCard(h.def).name);
    for (const s of [0, 1] as const) {
      for (const v of view.players[s].void) this.#names.set(v.id, getCard(v.def).name);
      for (const slot of view.mats[s])
        if (slot?.def) this.#names.set(slot.id, getCard(slot.def).name);
    }
  }

  seatName(seat: Seat) {
    if (seat === this.seat) return "You";
    return (
      this.session.seats[seat].name || (this.session.seats[seat].bot ? "Bot" : `Player ${seat + 1}`)
    );
  }

  // -------------------------------------------------------------------------
  // Batches and animation
  // -------------------------------------------------------------------------

  #onBatch(b: Batch) {
    this.trace = [
      ...this.trace.slice(-30),
      `${b.resync ? "resync" : "batch"} t${b.view.turn} a${b.view.active} w${b.view.waitingOn} e${b.events.length} anim${this.animating} q${this.#queue.length}`,
    ];
    if (b.resync) {
      this.#gen++;
      this.#queue = [];
      this.#skip?.();
      this.#commit(b.view);
      if (b.history) {
        this.log = [];
        this.#inMove = false;
        this.recap = [];
        this.#logEvents(b.history);
        this.narration = null;
      } else if (this.log.length === 0 && b.view.turn > 1)
        this.#pushLog([{ text: `Joined on turn ${b.view.turn}`, level: "turn", seat: null }]);
      return;
    }
    this.#queue.push(b);
    if (!this.animating) void this.#drain();
  }

  #commit(view: PlayerView) {
    this.#learn(view);
    this.shown = view;
    this.focus = view.resolving?.current?.source ?? null;
    if (!this.focus) this.fxPath = null;
    // A choice in progress may have become illegal.
    const m = this.mode;
    if (m.t === "play" && !this.playable.has(m.card)) this.mode = { t: "idle" };
    else if (m.t === "flip" && !this.flippable.has(m.card)) this.mode = { t: "idle" };
    else if (
      m.t === "invoke" &&
      this.pathOptions.length === 0 &&
      !this.invokePaths.some((p) => prefixOf(p, m.path) && p.length === m.path.length)
    )
      this.mode = { t: "idle" };
  }

  #pushLog(lines: ReadonlyArray<Omit<LogLine, "id">>) {
    const next = [...this.log, ...lines.map((l) => ({ ...l, id: ++this.#ids }))];
    this.log = next.length > 400 ? next.slice(-400) : next;
  }

  /** Inside a move (play, flip, invoke), its steps nest under it until the next move. */
  #inMove = false;
  /** Whose turn the events being read belong to, and which of your cards they touched. */
  #turnOf: Seat | null = null;
  #touched: CardId[] = [];

  /** One line of the opponent's turn as it looks from your side, or null when it is noise. */
  #seen(e: GameEvent, them: Seat) {
    const me = this.seat;
    const who = this.seatName(them);
    const yours = (mat: Seat, card: CardId) => {
      if (mat === me) this.#touched.push(card);
      return mat === me ? "your " : "";
    };
    const named = (card: CardId, def: string | null) =>
      def ? getCard(def).name : this.nameOf(card);
    const card = (id: CardId, def: string | null, mat: Seat) => {
      const n = named(id, def);
      return n === "a hidden card"
        ? mat === me
          ? "your face-down card"
          : n
        : yours(mat, id)
          ? `your ${n.replace(/^The /, "")}`
          : n;
    };
    switch (e.type) {
      case "played":
        return `${who} played ${e.def && e.placement !== "down" ? getCard(e.def).name : "a card face down"}${e.placement === "reversed" ? " reversed" : ""}${e.mat === me ? " on your mat" : ""}`;
      case "flipped":
        return `${who} flipped ${card(e.card, e.def, e.mat)} face ${e.to}`;
      case "invoked":
        return `${who} invoked ${e.path.length} card${e.path.length === 1 ? "" : "s"}`;
      case "destroyed":
        return e.reason === "replaced" || e.mat !== me
          ? null
          : `${who} destroyed ${card(e.card, e.def, e.mat)}`;
      case "returned":
        return e.mat === me ? `${who} returned ${card(e.card, e.def, e.mat)} to your hand` : null;
      case "discarded":
        return e.seat === me ? `${who} made you discard ${getCard(e.def).name}` : null;
      case "moved":
        return e.mat === me ? `${who} moved ${card(e.card, null, e.mat)}` : null;
      case "swapped":
        return e.mat === me
          ? `${who} swapped ${card(e.a, null, e.mat)} and ${card(e.b, null, e.mat)}`
          : null;
      case "rotated":
        return e.mat === me
          ? `${who} turned ${card(e.card, null, e.mat)} ${e.reversed ? "reversed" : "upright"}`
          : null;
      default:
        return null;
    }
  }

  #text(e: GameEvent) {
    // The engine writes your own seat in the second person ("You draw …"); name the other.
    let t = describeEvent(e, this.nameOf, this.seat ?? undefined)
      .trim()
      .replace(/ \((ember|tide|root|veil)\)/gi, "");
    t = t.replace(/\bP([12])\b/g, (_, n: string) => this.seatName((Number(n) - 1) as Seat));
    // Cells ("c2") are printed nowhere on the mat: the log names cards, not coordinates.
    t = t
      .replace(/: [a-h]\d(?: → [a-h]\d)*$/, "")
      .replace(/ moves [a-h]\d → [a-h]\d/, " moves")
      .replace(/ at [a-h]\d\b/g, "");
    if (terms.greatWork !== "Great Work") t = t.replaceAll("Great Work", terms.greatWork);
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  #logEvents(events: ReadonlyArray<GameEvent>) {
    for (const e of events) {
      if ("def" in e && e.def && "card" in e) this.#names.set(e.card, getCard(e.def).name);
    }
    const lines: Omit<LogLine, "id">[] = [];
    for (const e of events) {
      if (e.type === "turnEnded") {
        this.#inMove = false;
        continue;
      }
      if (e.type === "turnStarted") {
        this.#inMove = false;
        this.#turnOf = e.seat;
        if (e.seat !== this.seat) {
          this.recap = [];
          this.#touched = [];
        }
        // Your turn: a hover card left open must not sit on top of the recap.
        else this.closePeek();
        lines.push({
          text: `Turn ${e.turn} · ${this.seatName(e.seat)}`,
          level: "turn",
          seat: e.seat,
        });
        continue;
      }
      const seat = "seat" in e ? e.seat : null;
      const top = TOP.has(e.type) || !this.#inMove;
      if (TOP.has(e.type))
        this.#inMove = e.type === "played" || e.type === "flipped" || e.type === "invoked";
      lines.push({
        text: this.#text(e),
        level: top ? "top" : "sub",
        seat,
        ...(e.type === "effect" || e.type === "skipped" ? { kind: e.kind } : {}),
      });
      const them = this.#turnOf;
      const seen =
        this.seat !== null && them !== null && them !== this.seat ? this.#seen(e, them) : null;
      if (seen && them !== null) {
        this.recap = [...this.recap, seen];
        this.narration = { id: ++this.#ids, seat: them, text: seen };
      } else if (top && seat !== null && seat !== this.seat && e.type !== "drew")
        this.narration = { id: ++this.#ids, seat, text: this.#text(e) };
    }
    this.#pushLog(lines);
  }

  #sleep(ms: number) {
    return new Promise<boolean>((resolve) => {
      const t = setTimeout(() => {
        this.#skip = null;
        resolve(true);
      }, ms);
      this.#skip = () => {
        clearTimeout(t);
        this.#skip = null;
        resolve(false);
      };
    });
  }

  #pulse(items: ReadonlyArray<Omit<Pulse, "id">>) {
    if (items.length === 0) return;
    const added = items.map((p) => ({ ...p, id: ++this.#ids }));
    this.pulses = [...this.pulses, ...added];
    const ids = new Set(added.map((p) => p.id));
    setTimeout(() => {
      this.pulses = this.pulses.filter((p) => !ids.has(p.id));
    }, 1300);
    const touched = items.filter((p) => !p.source && !p.faint && p.kind !== "plain");
    if (touched.length === 0) return;
    const hits = new Map(this.hits);
    for (const p of touched) hits.set(p.card, p.kind as EffectKind);
    this.hits = hits;
    setTimeout(() => {
      const next = new Map(this.hits);
      for (const p of touched) next.delete(p.card);
      this.hits = next;
    }, 700);
  }

  async #drain() {
    this.animating = true;
    try {
      await this.#play();
    } catch (e) {
      console.error("animation failed", e);
      const last = this.#queue.at(-1);
      this.#queue = [];
      if (last) this.#commit(last.view);
    } finally {
      this.fxPath = this.shown?.resolving ? this.fxPath : null;
      this.animating = false;
    }
  }

  async #play() {
    const gen = this.#gen;
    let skipping = false;
    while (this.#queue.length > 0) {
      if (gen !== this.#gen) return;
      const batch = this.#queue.shift()!;
      this.#logEvents(batch.events);
      // Reduced motion keeps the beats (which card fires, in order) but nothing travels.
      const beats = skipping ? [] : beatsFor(batch.events);
      const total = beats.reduce((n, b) => n + b.ms, 0);
      const scale = (total > MAX_BATCH_MS ? MAX_BATCH_MS / total : 1) * (reducedMotion() ? 0.8 : 1);
      for (const beat of beats) {
        this.focus = beat.focus;
        this.fxPath = beat.path;
        this.#pulse(beat.pulses);
        if (!(await this.#sleep(beat.ms * scale))) {
          skipping = true;
          break;
        }
      }
      // A resync landed while this batch played: its view is newer, keep it.
      if (gen !== this.#gen) return;
      const was = this.shown?.winner ?? null;
      this.#commit(batch.view);
      this.#markFresh(batch.events);
      // Your turn starts: draw the eye to the cards of yours their turn touched.
      if (
        batch.events.some((e) => e.type === "turnStarted" && e.seat === this.seat) &&
        this.#touched.length
      ) {
        const ids = this.#touched;
        this.fresh = new Set(ids);
        setTimeout(() => {
          if (ids.every((id) => this.fresh.has(id))) this.fresh = new Set();
        }, 2400);
      }
      if (was === null && batch.view.winner !== null) this.finale = true;
    }
  }

  #markFresh(events: ReadonlyArray<GameEvent>) {
    const ids = events.flatMap((e) =>
      e.type === "played" || e.type === "flipped" || e.type === "moved" ? [e.card] : [],
    );
    if (ids.length === 0) return;
    this.fresh = new Set(ids);
    setTimeout(() => {
      if (ids.every((id) => this.fresh.has(id))) this.fresh = new Set();
    }, 1400);
  }

  /** Finish every queued animation now. */
  skipAnimation() {
    this.#skip?.();
  }

  // -------------------------------------------------------------------------
  // Intent
  // -------------------------------------------------------------------------

  /** An action is on its way: further clicks wait for the answer, so nothing double-fires. */
  #acting = false;

  act(action: Action) {
    if (this.#acting) return;
    this.#acting = true;
    if (this.myTurn) this.recap = [];
    this.mode = { t: "idle" };
    this.hover = null;
    void this.session.act(action).finally(() => (this.#acting = false));
  }

  cancel() {
    if (this.animating) return this.skipAnimation();
    if (this.inspect) return (this.inspect = null);
    this.mode = { t: "idle" };
  }

  selectHand(card: CardId) {
    const m = this.mode;
    if (m.t === "play" && m.card === card) return (this.mode = { t: "idle" });
    if (!this.playable.has(card)) return;
    // With a play onto their mat waiting (Cairn), a card comes up face down, so their mat lights at once.
    const wedge = this.seat !== null && (this.shown?.players[this.seat].hexPlays ?? 0) > 0;
    const keep = m.t === "play" ? m.placement : wedge ? "down" : "upright";
    const placement = this.#placementFor(card, keep);
    this.mode = { t: "play", card, placement };
  }

  #placementFor(card: CardId, want: Placement): Placement {
    const ok = (p: Placement) =>
      this.legal.some((a) => a.type === "play" && a.card === card && a.placement === p);
    return ok(want) ? want : ((["upright", "reversed", "down"] as const).find(ok) ?? "upright");
  }

  setPlacement(placement: Placement) {
    const m = this.mode;
    if (m.t === "play" && this.placements.has(placement)) this.mode = { ...m, placement };
    if (m.t === "flip" && placement !== "down")
      this.mode = { ...m, reversed: placement === "reversed" };
  }

  togglePlacement(p: "reversed" | "down") {
    const m = this.mode;
    if (m.t === "play") this.setPlacement(m.placement === p ? "upright" : p);
    if (m.t === "flip" && p === "reversed") this.mode = { ...m, reversed: !m.reversed };
  }

  /** Click on a cell (empty or not) of a mat. */
  clickSpot(spot: Spot) {
    if (this.prompt?.type === "chooseCell") {
      if (this.promptSpots.some((s) => s.mat === spot.mat && sameCell(s.cell, spot.cell)))
        this.act({ type: "pickCell", cell: spot.cell });
      return;
    }
    if (this.mode.t === "play") {
      this.hover = spot;
      const a = this.pendingPlay;
      if (a) this.act(a);
      return;
    }
  }

  /** Click on a card on a mat. Returns true when the click was used. */
  clickCard(card: CardId, spot: Spot) {
    const p = this.prompt;
    if (p) {
      if (p.type === "chooseCard" && this.promptCards.has(card))
        this.act({ type: "pickCard", card });
      else if (p.type === "chooseCell") this.clickSpot(spot);
      return;
    }
    const m = this.mode;
    if (m.t === "play") return this.clickSpot(spot);
    if (m.t === "invoke") {
      const at = m.path.indexOf(card);
      // The end card again: invoke. Earlier on the path: cut back to it.
      if (at === m.path.length - 1) return this.confirm();
      if (at >= 0) return this.#trace(m.path.slice(0, at + 1));
      const to = this.shownPath;
      if (to[to.length - 1] === card) return this.#trace(to);
      if (this.invokable.has(card)) return this.#trace([card]);
      return;
    }
    if (this.invokable.has(card)) return this.#trace([card]);
    if (this.flippable.has(card)) return (this.mode = { t: "flip", card, reversed: false });
  }

  #trace(path: ReadonlyArray<CardId>) {
    this.mode = { t: "invoke", path };
    this.route = null;
    // Tracing owns the far mat (the path preview): a hover peek never sits over it.
    this.closePeek();
  }

  /**
   * Dragging across cards while tracing: onto the next card of a route extends the path to
   * it, back onto an earlier card cuts the path there. Returns true when the path changed.
   */
  dragTo(card: CardId) {
    const m = this.mode;
    if (m.t !== "invoke") return false;
    const at = m.path.indexOf(card);
    if (at === m.path.length - 1) return false;
    if (at >= 0) return (this.#trace(m.path.slice(0, at + 1)), true);
    const to = this.shownPath;
    if (to[to.length - 1] !== card) return false;
    return (this.#trace(to), true);
  }

  /** Start tracing from a card, for a drag that began on it. */
  dragFrom(card: CardId) {
    if (this.prompt || this.mode.t === "play" || !this.invokable.has(card)) return false;
    const m = this.mode;
    if (m.t === "invoke" && m.path.includes(card)) return true;
    return (this.#trace([card]), true);
  }

  #peekTimer: ReturnType<typeof setTimeout> | null = null;
  #closeTimer: ReturnType<typeof setTimeout> | null = null;

  #stopPeek() {
    if (this.#peekTimer) clearTimeout(this.#peekTimer);
    if (this.#closeTimer) clearTimeout(this.#closeTimer);
    this.#peekTimer = this.#closeTimer = null;
  }

  /**
   * Show a card large on hover: a beat after the pointer arrives, so sweeping across the
   * table does not open one, and at once when one is already open.
   */
  peek(card: Omit<Inspect, "pinned">) {
    if (this.inspect?.pinned || this.mode.t === "invoke") return;
    this.#stopPeek();
    const show = () => (this.inspect = { ...card, pinned: false });
    if (this.inspect) show();
    else this.#peekTimer = setTimeout(show, 70);
  }

  /** The pointer left: close, unless it lands on another card in the next moment. */
  unpeek() {
    this.#stopPeek();
    if (!this.inspect || this.inspect.pinned) return;
    this.#closeTimer = setTimeout(() => {
      if (this.inspect && !this.inspect.pinned) this.inspect = null;
    }, 90);
  }

  /** Close a hover card now: something else needs its place. */
  closePeek() {
    this.#stopPeek();
    if (this.inspect && !this.inspect.pinned) this.inspect = null;
  }

  pin(card: Omit<Inspect, "pinned">) {
    this.#stopPeek();
    const same = this.inspect?.pinned && this.inspect.def === card.def;
    this.inspect = same ? null : { ...card, pinned: true };
  }

  undoStep() {
    const m = this.mode;
    if (m.t !== "invoke") return;
    if (m.path.length > 1) this.#trace(m.path.slice(0, -1));
    else this.mode = { t: "idle" };
  }

  /** Start choosing an offering, or put it back. */
  toggleOffer() {
    if (this.mode.t === "offer") this.mode = { t: "idle" };
    else if (this.canOffer) this.mode = { t: "offer", cards: [] };
  }

  /** Put a hand card in the offering or take it out. The second one completes the choice. */
  offerCard(card: CardId) {
    const m = this.mode;
    if (m.t !== "offer") return;
    const cards = m.cards.includes(card)
      ? m.cards.filter((c) => c !== card)
      : [...m.cards, card].slice(-2);
    this.mode = { t: "offer", cards };
  }

  mulligan() {
    if (this.canMulligan) this.act({ type: "mulligan" });
  }

  skipRest() {
    if (this.canSkipRest) this.act({ type: "skipRest" });
  }

  /** Enter: commit whatever is being built. */
  confirm() {
    const m = this.mode;
    if (m.t === "offer") {
      const [a, b] = m.cards;
      if (a && b) this.act({ type: "offer", cards: [a, b] });
      return;
    }
    if (m.t === "invoke") {
      const path = m.path;
      if (this.invokePaths.some((p) => p.length === path.length && prefixOf(path, p)))
        this.act({ type: "invoke", path });
    } else if (m.t === "flip") {
      this.act({ type: "flip", card: m.card, reversed: m.reversed });
    }
  }

  endTurn() {
    if (this.canEndTurn) this.act({ type: "endTurn" });
  }

  isSpot(list: ReadonlyArray<Spot>, mat: Seat, cell: Cell) {
    return list.some((s) => s.mat === mat && sameCell(s.cell, cell));
  }

  opponent() {
    return other(this.bottom);
  }
}
