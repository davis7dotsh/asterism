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
  cellIndex,
  constellations,
  describeEvent,
  getCard,
  indexCell,
  legalActions,
  other,
  previewInvoke,
  sightlines,
  stateFromView,
} from "@asterism/game";
import type { Batch, GameSession } from "#lib/session/types.ts";
import { loadMirror } from "#lib/look.ts";
import { terms } from "#lib/terms.svelte.ts";
import { type Beat, type Mark, type Moment, beatsOf, scaleCue, showMoment } from "./beats.ts";
import { cueBus } from "./cues.ts";
import { dangerOf, goalCards } from "./reading.ts";
import { type RecapLine, recapOf } from "./recap.ts";
import { settings } from "./settings.svelte.ts";
import { matsOf, openStage, stepSpot } from "./stage.ts";

export type Mode =
  | { readonly t: "idle" }
  | { readonly t: "play"; readonly card: CardId; readonly placement: Placement }
  | { readonly t: "flip"; readonly card: CardId; readonly reversed: boolean }
  | { readonly t: "invoke"; readonly path: ReadonlyArray<CardId> }
  /** Choosing the two hand cards of an offering. */
  | { readonly t: "offer"; readonly cards: ReadonlyArray<CardId> };

export type Spot = { readonly mat: Seat; readonly cell: Cell };

export type Pulse = Mark & { readonly id: number };

/** The next useful thing to do on your turn. `redraw`: you may still trade your opening hand. */
export type Advice = {
  readonly t: "redraw" | "play" | "invoke" | "both" | "flip" | "offer" | "end";
  readonly text: string;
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

const sameCell = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;
const prefixOf = (prefix: ReadonlyArray<CardId>, path: ReadonlyArray<CardId>) =>
  prefix.length <= path.length && prefix.every((id, i) => path[i] === id);

/** Where a hovered element is, for the large card that flies out of it. */
export const flightFrom = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: el.offsetWidth };
};

/** How much faster a batch runs after the first press of someone in a hurry. */
const RUSH = 3;
/** A press this soon after a choice opened, or after one that skipped, was not meant for the board. */
const QUIET_MS = 120;
/** A second click this soon on the card a path ends on is a double click, not a decision. */
const DOUBLE_MS = 350;
const VICTORY_MS = 1500;

const NO_MATS: ReadonlySet<Seat> = new Set();
/** Touch has no click. */
export const touch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;

/**
 * Everything the board shows and every choice the player is making. Derives what is
 * legal from the displayed view, so the UI never offers an illegal move.
 */
export class Table {
  readonly session: GameSession;
  /** Moments of play, for sound, flights and particles (see cues.ts). */
  readonly cues = cueBus();
  /** The view on screen. While a batch plays it moves on event by event (see stage.ts). */
  shown = $state.raw<PlayerView | null>(null);
  /** The last view the engine gave that has been shown to its end: what you may do comes from this. */
  #real = $state.raw<PlayerView | null>(null);
  mode = $state.raw<Mode>({ t: "idle" });
  #pointed = $state.raw<Spot | null>(null);
  #pointedCard = $state.raw<CardId | null>(null);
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
  /** What the opponent did on their last turn, in the viewer's words. Stays until your first move. */
  recap = $state.raw<ReadonlyArray<RecapLine>>([]);
  /** The mats the batch being played touches, for the camera. Empty while nothing plays. */
  stageMats = $state.raw<ReadonlySet<Seat>>(NO_MATS);
  /**
   * While an invoke resolves (its prompts included): the spent cards that have fired, or were
   * spent before it. Null the rest of the time. See `looksSpent`.
   */
  settledSpent = $state.raw<ReadonlySet<CardId> | null>(null);
  /** Who won, and the cards that did it in the order they light up. Stays until the next game. */
  victory = $state.raw<{
    readonly seat: Seat;
    readonly cards: ReadonlyArray<CardId>;
  } | null>(null);
  /**
   * Set by whoever draws the table: turns the view to these mats and says how many ms that takes
   * (at the normal speed). The table waits, so a card never flies to where its cell used to be.
   */
  camera: ((mats: ReadonlySet<Seat>) => number) | null = null;
  /** The game just ended in front of us: play the finale. */
  finale = $state(false);

  #queue: Batch[] = [];
  /** Bumped by every resync, so an animation in flight never commits a stale view. */
  #gen = 0;
  /** Recent batches, for the test hook when something looks stuck. */
  trace: string[] = [];
  /** Cuts short the wait in progress: runs what is left of it faster, or ends it. */
  #hurry: ((end: boolean) => void) | null = null;
  /** Above 1 once someone is in a hurry: until their batch ends, or the whole of the other player's turn. */
  #rush = 1;
  /** The batch being played and the beats of it still to come. */
  #playing: { readonly batch: Batch; rest: ReadonlyArray<Beat> } | null = null;
  /** Whoever waits for the table to have shown everything it was given. */
  #waiting: (() => void)[] = [];
  /** Presses on the board mean nothing until then. */
  #quietUntil = 0;
  #names = new Map<CardId, string>();
  #ids = 0;
  #unsub: () => void;

  constructor(session: GameSession) {
    this.session = session;
    this.#unsub = session.subscribe((b) => this.#onBatch(b));
    if (typeof window !== "undefined") window.addEventListener("pointermove", this.#toPointer);
  }

  destroy() {
    this.#unsub();
    if (typeof window !== "undefined") window.removeEventListener("pointermove", this.#toPointer);
    this.#gen++;
    this.#queue = [];
    this.#hurry?.(true);
    this.#release();
    this.#stopPeek();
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

  /** Your legal actions. While something plays they stay as they were, and `act` is locked. */
  legal = $derived.by((): ReadonlyArray<Action> => {
    const v = this.#real;
    if (!v || this.seat === null) return [];
    return legalActions(stateFromView(v), this.seat);
  });

  myTurn = $derived(!!this.shown && this.shown.winner === null && this.shown.active === this.seat);

  prompt = $derived(this.shown?.prompt ?? null);

  canEndTurn = $derived(this.myTurn && this.legal.some((a) => a.type === "endTurn"));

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
      this.#plays.map((spot) => {
        const r = applyAction(state, me, {
          type: "play",
          card: m.card,
          cell: spot.cell,
          placement: spot.placement,
          ...(spot.mat === me ? {} : { mat: spot.mat }),
        });
        const n = Result.isSuccess(r) ? links(r.success.state, spot.mat) : 0;
        return [`${spot.mat},${spot.cell.x},${spot.cell.y}`, n];
      }),
    );
  });

  /** Your plays and flips left as the board shows them, so nothing glows after the last one. */
  #canPlay = $derived.by(() => {
    const p = this.seat === null ? null : this.shown?.players[this.seat];
    return !!p && this.myTurn && p.plays + p.hexPlays > 0;
  });

  playable = $derived(
    new Set(this.#canPlay ? this.legal.flatMap((a) => (a.type === "play" ? [a.card] : [])) : []),
  );

  flippable = $derived(new Set(this.legal.flatMap((a) => (a.type === "flip" ? [a.card] : []))));

  invokePaths = $derived(this.legal.flatMap((a) => (a.type === "invoke" ? [a.path] : [])));

  /** Cards that can start an invoke right now. */
  invokable = $derived.by((): ReadonlySet<CardId> => {
    const v = this.shown;
    if (!v || this.seat === null || !this.myTurn) return new Set();
    const spent = new Set(v.mats[this.seat].flatMap((s) => (s?.spent ? [s.id] : [])));
    return new Set(this.invokePaths.flatMap((p) => (spent.has(p[0]!) ? [] : [p[0]!])));
  });

  /** How near each seat is to winning. */
  danger = $derived.by(() => {
    const v = this.shown;
    return v ? ([dangerOf(v, 0), dangerOf(v, 1)] as const) : null;
  });

  /** What to do next on your turn, or null when it is not yours or you are in the middle of something. */
  advice = $derived.by((): Advice | null => {
    const v = this.shown;
    if (!v || this.seat === null || !this.myTurn || this.prompt || this.mode.t !== "idle")
      return null;
    const me = v.players[this.seat];
    const press = touch ? "Tap" : "Click";
    const play = this.playable.size > 0;
    const invoke = this.tally.ready > 0;
    const first = v.mats[this.seat].every((s) => s === null);
    if (this.canMulligan && play) return { t: "redraw", text: "Play a card, or redraw your hand" };
    if (play && first) return { t: "play", text: `${press} a card, then a lit cell` };
    if (play && invoke) return { t: "both", text: "Play a card or invoke" };
    if (play) return { t: "play", text: "Play a card" };
    if (invoke)
      return {
        t: "invoke",
        text: `${press} a glowing card to invoke its ${terms.constellation}`,
      };
    if (this.flippable.size > 0 && me.flips > 0) return { t: "flip", text: "Flip a card face up" };
    if (this.canOffer)
      return { t: "offer", text: "Offer two cards to play one more, or end your turn" };
    return { t: "end", text: "End your turn" };
  });

  /** Whether a card should look spent now: not while its own invoke has yet to reach it. */
  looksSpent(slot: { readonly id: CardId; readonly spent: boolean }) {
    return slot.spent && (this.settledSpent === null || this.settledSpent.has(slot.id));
  }

  /** Whether invoking this path would do anything at all: not when every condition on it fails. */
  does(path: ReadonlyArray<CardId>) {
    const v = this.shown;
    if (!v || this.seat === null) return false;
    return previewInvoke(v, this.seat, path).some((c) => c.effects.some((e) => e.active));
  }

  /**
   * Your constellations: how many are worth invoking this turn, and how many already were. Of the
   * lone cards only as many count as may still be invoked alone.
   */
  tally = $derived.by(() => {
    const v = this.shown;
    if (!v || this.seat === null) return { ready: 0, invoked: 0, total: 0 };
    const me = v.players[this.seat];
    const mine = me.constellations;
    const ready = this.invokable.size === 0 ? [] : mine.filter((c) => this.#worth(c.cards));
    const lone = ready.filter((c) => c.cards.length === 1).length;
    const most = v.config.soloInvokes || lone;
    return {
      ready: ready.length - lone + Math.min(lone, most),
      invoked: this.myTurn ? mine.filter((c) => c.spent).length : 0,
      total: mine.length,
    };
  });

  /** Some path through these cards does something. The longest are tried first: they meet the most conditions. */
  #worth(cards: ReadonlyArray<CardId>) {
    const own = new Set(cards.filter((id) => this.invokable.has(id)));
    const paths = this.invokePaths.filter((p) => own.has(p[0]!));
    return paths.toSorted((a, b) => b.length - a.length).some((p) => this.does(p));
  }

  /** The card shown large, as it is now: a hovered mat card that flips or is spent updates in place. */
  inspected = $derived.by((): Inspect | null => {
    const i = this.inspect;
    const v = this.shown;
    if (!i || !v || i.id === undefined || i.over === undefined) return i;
    const slot =
      v.mats[i.over].find((s) => s?.id === i.id) ??
      v.mats[other(i.over)].find((s) => s?.id === i.id);
    if (!slot) return i;
    const spent = v.active === slot.owner && v.winner === null && this.looksSpent(slot);
    return {
      ...i,
      def: slot.def,
      reversed: slot.reversed,
      faceDown: slot.face === "down",
      slot: { spent, ward: slot.ward, sigils: slot.sigils, mine: slot.owner === this.seat },
    };
  });

  /**
   * Cells the selected hand card can go to, and how it would lie there: as chosen, or face down on
   * their mat, where that is the only way it can go.
   */
  #plays = $derived.by((): ReadonlyArray<Spot & { readonly placement: Placement }> => {
    const m = this.mode;
    if (m.t !== "play" || this.seat === null) return [];
    const me = this.seat;
    const all = this.legal.flatMap((a) =>
      a.type === "play" && a.card === m.card
        ? [{ mat: a.mat ?? me, cell: a.cell, placement: a.placement }]
        : [],
    );
    const chosen = all.filter((s) => s.placement === m.placement);
    const theirs = chosen.some((s) => s.mat !== me)
      ? []
      : all.filter((s) => s.mat !== me && s.placement === "down");
    return [...chosen, ...theirs];
  });
  playSpots: ReadonlyArray<Spot> = $derived(this.#plays);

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
    const spot = this.#plays.find((s) => s.mat === h.mat && sameCell(s.cell, h.cell));
    if (!spot) return null;
    return {
      type: "play",
      card: m.card,
      cell: h.cell,
      placement: spot.placement,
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

  /** Settles once the table has shown this batch and everything before it. */
  #onBatch(b: Batch): Promise<void> | undefined {
    this.trace = [
      ...this.trace.slice(-30),
      `${b.resync ? "resync" : "batch"} t${b.view.turn} a${b.view.active} w${b.view.waitingOn} e${b.events.length} anim${this.animating} q${this.#queue.length}`,
    ];
    if (b.resync) {
      this.#gen++;
      this.#queue = [];
      this.#playing = null;
      this.#hurry?.(true);
      this.#rest();
      this.#setRush(1);
      // A game already over when it is opened again still shows what won it.
      const how = b.history?.findLast((e) => e.type === "won");
      const path = b.history?.findLast((e) => e.type === "invoked")?.path ?? null;
      this.victory = this.#winners(b.view, path, how?.reason === "greatWork");
      this.finale = false;
      this.settledSpent = null;
      // Another game may use the same ids for other cards: the history tells them all again.
      if (b.history) this.#names.clear();
      this.#commit(b.view);
      if (b.history) {
        this.log = [];
        this.#inMove = false;
        this.#turnOf = null;
        this.recap = [];
        this.#logEvents(b.history);
        this.narration = null;
      } else if (this.log.length === 0 && b.view.turn > 1)
        this.#pushLog([
          { text: `Joined on turn ${Math.ceil(b.view.turn / 2)}`, level: "turn", seat: null },
        ]);
      return;
    }
    this.#queue.push(b);
    if (!this.animating) void this.#drain();
    // Read again: with nothing to animate the batch is already on the board.
    if (this.#idle()) return;
    return new Promise((done) => this.#waiting.push(done));
  }

  #idle = () => !this.animating;

  #release() {
    const waiting = this.#waiting;
    this.#waiting = [];
    for (const done of waiting) done();
  }

  #commit(view: PlayerView) {
    this.#learn(view);
    const asked = view.prompt !== null && this.#real?.prompt !== view.prompt;
    this.shown = view;
    this.#real = view;
    this.#score = [view.players[0].progress.current, view.players[1].progress.current];
    this.focus = view.resolving?.current?.source ?? null;
    if (!view.resolving) {
      this.fxPath = null;
      this.settledSpent = null;
    } else if (this.settledSpent === null) {
      // Joined in the middle of an invoke: what still has something to do has not fired.
      const waiting = new Set([this.focus, ...view.resolving.queue.map((f) => f.source)]);
      this.settledSpent = new Set(
        view.mats.flatMap((m) => m.flatMap((s) => (s?.spent && !waiting.has(s.id) ? [s.id] : []))),
      );
    }
    // The click on its way when a choice opens was meant for what was there before.
    if (asked) this.#hush(QUIET_MS);
    // A choice in progress may have become illegal.
    const m = this.mode;
    if (m.t === "play" && !this.playable.has(m.card)) this.mode = { t: "idle" };
    else if (m.t === "offer" && !this.canOffer) this.mode = { t: "idle" };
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
  /** Whose turn the events being read belong to, and what the opponent has done in theirs. */
  #turnOf: Seat | null = null;
  #heard: GameEvent[] = [];
  /** Their Great Work when that turn began. Null when it began before anyone was watching. */
  #before: number | null = null;

  #recapScene = (me: Seat) => ({ me, who: this.seatName(other(me)), nameOf: this.nameOf });

  /** Their turn is over: tell it in a few lines, and mark the cards of yours it touched. */
  #tellTurn(me: Seat) {
    const them = other(me);
    const now = this.shown?.players[them].progress;
    this.recap = recapOf(this.#heard, {
      ...this.#recapScene(me),
      score:
        now && this.#before !== null
          ? { from: this.#before, to: now.current, target: now.target }
          : null,
    });
    this.#heard = [];
    const mine = new Set(this.shown?.mats[me].flatMap((s) => (s ? [s.id] : [])));
    const touched = this.recap.flatMap((l) => (l.t === "mine" ? l.cards : []));
    this.#markFresh(
      touched.filter((id) => mine.has(id)),
      2400,
    );
  }

  /** The opponent's latest move, as it plays, in the words of the recap. */
  #narrate(events: ReadonlyArray<GameEvent>, seat: Seat) {
    const me = this.seat;
    if (me === null) return;
    const said = recapOf(events, { ...this.#recapScene(me), score: null }).at(-1)?.text;
    const invoked = events.find((e) => e.type === "invoked");
    const text =
      said ??
      (invoked
        ? `${this.seatName(seat)} invoked ${invoked.path.length === 1 ? "a card" : `${invoked.path.length} cards`}`
        : null);
    if (text) this.narration = { id: ++this.#ids, seat, text };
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
    if ("mat" in e && e.mat === this.seat) t = t.replace("on the enemy mat", "on your mat");
    if (terms.greatWork !== "Great Work") t = t.replaceAll("Great Work", terms.greatWork);
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  /** `live`: these events are being shown now, not read back from a game already played. */
  #logEvents(events: ReadonlyArray<GameEvent>, live = false) {
    for (const e of events) {
      if ("def" in e && e.def && "card" in e) this.#names.set(e.card, getCard(e.def).name);
      // Laid face down by the other side: it may be a card seen before, but nobody is told which.
      else if (e.type === "played" && !e.def) this.#names.delete(e.card);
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
        this.narration = null;
        if (this.seat !== null && e.seat === this.seat) {
          this.#tellTurn(this.seat);
          // A hover card left open must not sit on top of the recap.
          this.closePeek();
        } else {
          this.recap = [];
          this.#heard = [];
          this.#before = live ? (this.shown?.players[e.seat].progress.current ?? null) : null;
        }
        lines.push({
          text: `Turn ${Math.ceil(e.turn / 2)} · ${this.seatName(e.seat)}`,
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
      if (this.#turnOf !== null && this.#turnOf !== this.seat) this.#heard.push(e);
      if (this.seat === null && live && top && seat !== null && e.type !== "drew")
        this.narration = { id: ++this.#ids, seat, text: this.#text(e) };
    }
    if (live && this.seat !== null && this.#turnOf === other(this.seat))
      this.#narrate(events, other(this.seat));
    this.#pushLog(lines);
  }

  /** Wait `ms` of the table's time. False when a resync or a skip ended it: stop there. */
  #wait(ms: number) {
    const gen = this.#gen;
    if (ms * settings.pace <= 0) return Promise.resolve(true);
    return new Promise<boolean>((resolve) => {
      let left = ms * settings.pace;
      let from = performance.now();
      const finish = () => {
        this.#hurry = null;
        resolve(gen === this.#gen);
      };
      let timer = setTimeout(finish, left / this.#rush);
      this.#hurry = (end) => {
        clearTimeout(timer);
        if (end) return finish();
        left -= performance.now() - from;
        from = performance.now();
        timer = setTimeout(finish, Math.max(0, left) / this.#rush);
      };
    });
  }

  #pulse(marks: ReadonlyArray<Mark>) {
    if (marks.length === 0) return;
    const added = marks.map((p) => ({ ...p, id: ++this.#ids }));
    this.pulses = [...this.pulses, ...added];
    const ids = new Set(added.map((p) => p.id));
    setTimeout(() => {
      this.pulses = this.pulses.filter((p) => !ids.has(p.id));
    }, 1300);
    const touched = marks.flatMap((p) =>
      p.source || p.faint || p.kind === "plain" ? [] : [[p.card, p.kind] as const],
    );
    if (touched.length === 0) return;
    this.hits = new Map([...this.hits, ...touched]);
    setTimeout(() => {
      const gone = new Set(touched.map(([card]) => card));
      this.hits = new Map([...this.hits].filter(([card]) => !gone.has(card)));
    }, 700);
  }

  async #drain() {
    const gen = this.#gen;
    this.animating = true;
    while (this.#queue.length > 0) {
      const batch = this.#queue.shift()!;
      const played = await this.#play(batch).catch((e: unknown) => {
        console.error("animation failed", e);
        if (gen === this.#gen) this.#flash(batch, []);
        return true;
      });
      // A resync or a skip took over while this batch played, and has shown what is newer.
      if (!played || gen !== this.#gen) return;
    }
    this.#rest();
  }

  #setRush(k: number) {
    this.#rush = k;
    this.session.hurry?.(k > 1);
  }

  /** Nothing plays any more. */
  #rest() {
    this.#playing = null;
    if (this.seat === null || this.shown?.active === this.seat) this.#setRush(1);
    this.stageMats = NO_MATS;
    this.animating = false;
    this.#release();
  }

  /** Play one batch back. False when something newer took the board over. */
  async #play(batch: Batch) {
    const before = this.shown;
    if (!before || batch.events.length === 0 || settings.pace === 0) {
      this.#flash(batch, batch.events);
      return true;
    }
    const beats = beatsOf(batch.events, {
      before,
      after: batch.view,
      path: before.resolving ? this.fxPath : null,
      focus: this.focus,
      drop: this.#drop,
    });
    this.#drop = null;
    // An offering lies on its altar until it is taken from there.
    if (this.mode.t === "offer") this.mode = { t: "idle" };
    this.stageMats = new Set([
      ...batch.events.flatMap(matsOf),
      // Cause and effect belong in one picture: the path goes on where it began.
      ...(before.resolving ? [before.active] : []),
    ]);
    this.shown = openStage(before);
    this.#playing = { batch, rest: beats };
    const turning = this.camera?.(this.stageMats) ?? 0;
    if (turning > 0 && !(await this.#wait(turning))) return false;
    for (const [i, beat] of beats.entries()) {
      this.#playing = { batch, rest: beats.slice(i + 1) };
      // However fast their turn went by, yours begins at its own pace.
      if (i > 0 && beat.events.some((e) => e.type === "turnStarted" && e.seat === this.seat))
        this.#setRush(1);
      this.#logEvents(beat.events, true);
      if (beat.path) this.fxPath = beat.path;
      if (beat.focus) this.focus = beat.focus;
      if (beat.over) return this.#win(batch, beat.over.played);
      let at = 0;
      for (const m of beat.moments.toSorted((a, b) => a.at - b.at)) {
        if (m.at > at && !(await this.#wait(m.at - at))) return false;
        at = Math.max(at, m.at);
        this.#show(m);
      }
      if (beat.ms > at && !(await this.#wait(beat.ms - at))) return false;
    }
    this.#commit(batch.view);
    return true;
  }

  /** One moment: its cues go out while the old board is still there to measure, then the new one. */
  #show(m: Moment) {
    const v = this.shown;
    if (!v) return;
    const next = showMoment(v, m);
    const k = settings.pace / this.#rush;
    for (const e of m.events ?? []) {
      // An invoke dims nothing yet: each of its cards goes out once it has fired.
      if (e.type === "invoked")
        this.settledSpent = new Set(
          v.mats.flatMap((mat) => mat.flatMap((s) => (s?.spent ? [s.id] : []))),
        );
      if (e.type === "played" || e.type === "flipped" || e.type === "moved")
        this.#markFresh([e.card], 1400);
    }
    for (const cue of m.cues ?? []) {
      this.cues.emit(
        cue.t === "land"
          ? { ...cue, links: this.#linksOf(next, cue.card, cue.mat) }
          : scaleCue(
              cue.t === "impact" && this.#fillsHand(v, cue) ? { ...cue, note: "hand full" } : cue,
              k,
            ),
      );
      if (cue.t === "step" && this.settledSpent && this.fxPath)
        this.settledSpent = new Set([...this.settledSpent, ...this.fxPath.slice(0, cue.index)]);
    }
    this.#learn(next);
    this.shown = next;
    this.#pulse(m.marks ?? []);
    this.#countProgress(next);
  }

  /** These draws bring a hand to its limit: whatever else the card would draw is not drawn. */
  #fillsHand(view: PlayerView, cue: { readonly op: string; readonly n: number }) {
    const { handLimit } = view.config;
    if (cue.op !== "draw" || handLimit <= 0) return false;
    return view.players[view.active].handCount + cue.n >= handLimit;
  }

  #linksOf(view: PlayerView, card: CardId, mat: Seat) {
    return sightlines(view, mat).filter((l) => l.connected && l.from === card).length;
  }

  #score: readonly [number, number] = [0, 0];

  #countProgress(view: PlayerView) {
    for (const seat of [0, 1] as const) {
      const from = this.#score[seat];
      const { current: to, target } = view.players[seat].progress;
      if (from !== to)
        this.cues.emit({ t: "progress", seat, from, to, left: Math.max(0, target - to) });
    }
    this.#score = [view.players[0].progress.current, view.players[1].progress.current];
  }

  /** Put a batch on the board at once: `untold` are the events of it not in the log yet. */
  #flash(batch: Batch, untold: ReadonlyArray<GameEvent>) {
    for (const e of batch.events)
      if (e.type === "invoked") this.fxPath = e.path;
      else if (e.type === "played" || e.type === "flipped") this.#markFresh([e.card], 1400);
    const path = this.fxPath;
    this.#countProgress(batch.view);
    // Worked out afresh from what is still to resolve.
    this.settledSpent = null;
    this.#commit(batch.view);
    this.#logEvents(untold, true);
    for (const e of untold) {
      if (e.type === "turnStarted")
        this.cues.emit({ t: "turn", seat: e.seat, mine: e.seat === this.seat, ms: 0 });
      if (e.type === "played") {
        const links = this.#linksOf(batch.view, e.card, e.mat);
        this.cues.emit({ t: "land", card: e.card, mat: e.mat, links });
      }
    }
    if (batch.view.winner === null || !batch.events.length || this.victory) return;
    this.#crown(
      batch.view,
      path ?? this.#lastPath,
      batch.events.some((e) => e.type === "won" && e.reason === "greatWork"),
      0,
    );
    this.finale = true;
  }

  /** Who won, and the cards that did it. Only a Great Work has any. */
  #winners(view: PlayerView, path: ReadonlyArray<CardId> | null, played: boolean) {
    const seat = view.winner;
    if (seat === null || seat === "draw") return null;
    return { seat, cards: played ? goalCards(view, seat, path) : [] };
  }

  /** Light what won. */
  #crown(view: PlayerView, path: ReadonlyArray<CardId> | null, played: boolean, ms: number) {
    const seat = view.winner;
    if (seat === null) return;
    this.victory = this.#winners(view, path, played);
    this.cues.emit({
      t: "victory",
      seat: seat === "draw" ? null : seat,
      mine: seat === this.seat,
      cards: this.victory?.cards ?? [],
      ms,
    });
  }

  /** The path the game was won on, once the board has let go of it. */
  #lastPath: ReadonlyArray<CardId> | null = null;

  /** The game is won: the board shows how, and only then does the finale cover it. */
  async #win(batch: Batch, played: boolean) {
    const path = this.fxPath;
    this.#lastPath = path;
    const ms = played ? VICTORY_MS : VICTORY_MS / 3;
    this.#countProgress(batch.view);
    this.#commit(batch.view);
    // The mat that won comes into view first: its light is thrown from where its cards then are.
    const won = this.#winners(batch.view, path, played);
    this.stageMats = won?.cards.length ? new Set([won.seat]) : NO_MATS;
    const turning = this.camera?.(this.stageMats) ?? 0;
    if (turning > 0 && !(await this.#wait(turning))) return false;
    this.#crown(batch.view, path, played, (ms * settings.pace) / this.#rush);
    if (!(await this.#wait(ms))) return false;
    this.finale = true;
    return true;
  }

  #markFresh(ids: ReadonlyArray<CardId>, ms: number) {
    if (ids.length === 0) return;
    const mine = new Set(ids);
    this.fresh = mine;
    setTimeout(() => {
      if (this.fresh === mine) this.fresh = new Set();
    }, ms);
  }

  /** Show how everything on its way ends, now. */
  skipAnimation() {
    const now = this.#playing;
    if (!this.animating || !now) return;
    this.#gen++;
    const queue = this.#queue;
    this.#queue = [];
    this.#hurry?.(true);
    this.#flash(
      now.batch,
      now.rest.flatMap((b) => b.events),
    );
    // Skipped out of the winning beat: the board is lit already.
    if (now.batch.view.winner !== null) this.finale = true;
    for (const batch of queue) this.#flash(batch, batch.events);
    this.#rest();
  }

  /**
   * Call on every pointerdown on the table, before anything under it hears the press. While
   * something plays, the press only hurries it: once to run three times as fast (the rest of the
   * other player's turn too), again to jump to the end. Returns true when the press was used up that way: its pointerup and click must not
   * reach the board either.
   */
  press() {
    if (!this.animating) return false;
    this.#hush(DOUBLE_MS);
    if (this.#rush > 1) this.skipAnimation();
    else {
      this.#setRush(RUSH);
      this.#hurry?.(false);
    }
    return true;
  }

  /** Ignore the board for a moment. */
  #hush(ms: number) {
    this.#quietUntil = Math.max(this.#quietUntil, performance.now() + ms);
  }

  get #quiet() {
    return this.animating || performance.now() < this.#quietUntil;
  }

  // -------------------------------------------------------------------------
  // Intent
  // -------------------------------------------------------------------------

  /** An action is on its way: further clicks wait for the answer, so nothing double-fires. */
  #acting = false;
  /** Where the card being played was let go, for its flight. */
  #drop: { readonly card: CardId; readonly x: number; readonly y: number } | null = null;

  /**
   * Send an action. `drop`: where the pointer let the card go, in window pixels, so it flies from
   * there instead of from the hand.
   */
  act(action: Action, drop?: { readonly x: number; readonly y: number }) {
    if (action.type === "concede") this.skipAnimation();
    // What plays may still change what is legal: nothing is decided on a board in motion.
    if (this.#acting || this.animating) return;
    this.#acting = true;
    this.#cursor = null;
    this.#drop = drop && action.type === "play" ? { card: action.card, ...drop } : null;
    if (this.myTurn) this.recap = [];
    if (action.type !== "offer") this.mode = { t: "idle" };
    this.hover = null;
    // The pointer still rests on what was clicked: its large card would cover what happens next.
    this.closePeek();
    void this.session.act(action).finally(() => (this.#acting = false));
  }

  /** Say why a press did nothing. */
  refuse(why: string, card?: CardId) {
    this.cues.emit({ t: "refuse", why, ...(card === undefined ? {} : { card }) });
  }

  /** Escape: hurry what plays, close a pinned card, or put down what you were doing. */
  cancel() {
    if (this.press()) return;
    if (this.inspect?.pinned) return (this.inspect = null);
    this.closePeek();
    if (this.mode.t === "idle") return;
    this.mode = { t: "idle" };
    this.cues.emit({ t: "cancel" });
  }

  /** Right-click on cloth or an empty cell: one step back. */
  back() {
    if (this.mode.t === "invoke" && !this.inspect?.pinned) this.undoStep();
    else this.cancel();
  }

  /** Why a hand card cannot be played now. */
  #whyNotPlay() {
    const v = this.shown;
    if (!v || this.seat === null || v.winner !== null) return "";
    if (!this.myTurn) return "Wait for your turn";
    const me = v.players[this.seat];
    if (me.plays + me.hexPlays <= 0)
      return this.canOffer ? "No plays left: an offering buys one more" : "No plays left this turn";
    return v.mats[this.seat].every((s) => s !== null) ? "Your mat is full" : "No cell for it now";
  }

  /** Press on a hand card: pick it, put it back, offer it, or give it up to an enemy effect. */
  selectHand(card: CardId) {
    if (this.#quiet) return;
    const m = this.mode;
    if (this.prompt) {
      if (this.handPrompt.has(card)) this.act({ type: "pickCard", card });
      else this.refuse("Answer the choice first", card);
      return;
    }
    if (m.t === "offer") return this.offerCard(card);
    if (m.t === "play" && m.card === card) return this.cancel();
    if (!this.playable.has(card)) return this.refuse(this.#whyNotPlay(), card);
    const placement = this.#placementFor(card, m.t === "play" ? m.placement : "upright");
    this.mode = { t: "play", card, placement };
    this.cues.emit({ t: "pick" });
  }

  #placementFor(card: CardId, want: Placement): Placement {
    const ok = (p: Placement) =>
      this.legal.some((a) => a.type === "play" && a.card === card && a.placement === p);
    return ok(want) ? want : ((["upright", "reversed", "down"] as const).find(ok) ?? "upright");
  }

  setPlacement(placement: Placement) {
    const m = this.mode;
    if (m.t === "play" && m.placement !== placement) {
      if (!this.placements.has(placement)) return this.refuse("It cannot lie that way now", m.card);
      this.mode = { ...m, placement };
      this.cues.emit({ t: "turnCard" });
    }
    if (m.t === "flip" && placement !== "down" && m.reversed !== (placement === "reversed")) {
      this.mode = { ...m, reversed: placement === "reversed" };
      this.cues.emit({ t: "turnCard" });
    }
  }

  togglePlacement(p: "reversed" | "down") {
    const m = this.mode;
    if (m.t === "play") this.setPlacement(m.placement === p ? "upright" : p);
    if (m.t === "flip" && p === "reversed") this.setPlacement(m.reversed ? "upright" : "reversed");
  }

  #wheeled = 0;
  /**
   * The wheel over the table: turns the card you hold (upright, reversed, face down), or goes
   * through the routes to the card under the pointer. Returns true when it did something with it.
   */
  wheel(deltaY: number) {
    const m = this.mode;
    if (m.t === "idle" || m.t === "offer" || deltaY === 0) return false;
    // A trackpad sends a stream of these: one step at a time.
    if (performance.now() - this.#wheeled < 150) return true;
    this.#wheeled = performance.now();
    if (m.t === "invoke") return this.cycleRoute();
    if (m.t === "flip") return (this.togglePlacement("reversed"), true);
    const ways = (["upright", "reversed", "down"] as const).filter((p) => this.placements.has(p));
    const step = deltaY > 0 ? 1 : ways.length - 1;
    const next = ways[(ways.indexOf(m.placement) + step) % ways.length];
    if (next) this.setPlacement(next);
    return true;
  }

  #cursor = $state.raw<Spot | null>(null);
  /** The cell the keyboard is on. Null while the pointer leads. */
  get cursor() {
    return this.#cursor;
  }

  /** The hand is back on the mouse. A view that moves under a resting pointer is not that. */
  #toPointer = (e: PointerEvent) => {
    if (this.#cursor && (e.movementX || e.movementY)) this.#cursor = null;
  };

  /** The cell in question: the keyboard's while it leads, otherwise the one under the pointer. */
  get hover() {
    return this.#cursor ?? this.#pointed;
  }
  set hover(spot: Spot | null) {
    this.#pointed = spot;
  }

  /** Its card, for path previews and group highlight. */
  get hoverCard() {
    return this.#cursor ? (this.#cardAt(this.#cursor)?.id ?? null) : this.#pointedCard;
  }
  set hoverCard(card: CardId | null) {
    this.#pointedCard = card;
  }

  #cardAt = (spot: Spot) => {
    const v = this.shown;
    return v ? (v.mats[spot.mat][cellIndex(v.config, spot.cell)] ?? null) : null;
  };

  #pointTo(spot: Spot) {
    this.#cursor = spot;
    // A button pressed with the mouse a moment ago would take the next Enter for itself.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  /** Arrow keys: move over the cells of both mats. The first press goes to where you would act. */
  moveCursor(dx: number, dy: number) {
    const v = this.shown;
    if (!v || this.animating) return;
    const near = this.bottom;
    if (this.cursor) return this.#pointTo(stepSpot(v, this.cursor, dx, dy, near, loadMirror()));
    const cards = v.mats.flatMap((mat, i) =>
      mat.flatMap((s, k) =>
        s && (this.promptCards.has(s.id) || (this.mode.t === "idle" && this.invokable.has(s.id)))
          ? [{ mat: i as Seat, cell: indexCell(v.config, k) }]
          : [],
      ),
    );
    // A held card starts where it would link the most.
    const gain = (s: Spot) => this.linkGains.get(`${s.mat},${s.cell.x},${s.cell.y}`) ?? 0;
    const best = this.playSpots.toSorted((a, b) => gain(b) - gain(a))[0];
    const start = this.promptSpots[0] ?? best ?? cards[0];
    this.#pointTo(start ?? { mat: near, cell: { x: v.config.cols >> 1, y: v.config.rows >> 1 } });
  }

  #pressCursor() {
    const spot = this.cursor;
    if (!spot) return false;
    const card = this.#cardAt(spot);
    if (card) this.clickCard(card.id, spot);
    else this.clickSpot(spot);
    return true;
  }

  /** A click with the mouse still where it was, after the keyboard led, is about what it clicks. */
  #clickedAt(spot: Spot) {
    const c = this.#cursor;
    if (c && !(c.mat === spot.mat && sameCell(c.cell, spot.cell))) this.#cursor = null;
    this.hover = spot;
  }

  /** Click on a cell (empty or not) of a mat. */
  clickSpot(spot: Spot) {
    if (this.#quiet) return;
    this.#clickedAt(spot);
    if (this.prompt?.type === "chooseCell") {
      if (this.isSpot(this.promptSpots, spot.mat, spot.cell))
        this.act({ type: "pickCell", cell: spot.cell });
      else this.refuse("Choose a lit cell");
      return;
    }
    if (this.prompt) return this.refuse("Choose a lit card");
    if (this.mode.t === "play") {
      const a = this.pendingPlay;
      if (a) this.act(a);
      else
        this.refuse(
          spot.mat !== this.seat
            ? this.isSpot(this.playSpots, spot.mat, spot.cell)
              ? ""
              : "You cannot play this there"
            : "That cell is taken",
        );
    }
  }

  /** Why a card on the board does nothing when clicked. Empty when there is nothing to say. */
  #whyNotCard(card: CardId, mat: Seat) {
    const v = this.shown;
    if (!v || this.seat === null || !this.myTurn || mat !== this.seat) return "";
    const slot = v.mats[mat].find((s) => s?.id === card);
    if (!slot || slot.owner !== this.seat) return "";
    if (slot.face === "down") return "Flipping it takes a play, and none are left";
    if (slot.spent) return "Already invoked this turn";
    const group = v.players[mat].constellations.find((c) => c.cards.includes(card));
    if (group && group.reach < 1) return "No power to invoke it";
    return "Only one single card may be invoked each turn";
  }

  /** The card the path last grew by, and when: a double click on it must not spend the constellation. */
  #grew = { card: "", at: 0 };

  /** Click on a card on a mat. Returns true when the click was used. */
  clickCard(card: CardId, spot: Spot) {
    if (this.#quiet) return;
    this.#clickedAt(spot);
    this.hoverCard = card;
    const p = this.prompt;
    if (p) {
      if (p.type === "chooseCard" && this.promptCards.has(card))
        this.act({ type: "pickCard", card });
      else if (p.type === "chooseCell") this.clickSpot(spot);
      else
        this.refuse(
          p.type === "chooseCard" ? "Choose a lit card" : "Answer the choice first",
          card,
        );
      return;
    }
    const m = this.mode;
    if (m.t === "play") return this.clickSpot(spot);
    if (m.t === "invoke") {
      const at = m.path.indexOf(card);
      // The end card again: invoke. Earlier on the path: cut back to it.
      if (at === m.path.length - 1) {
        if (this.#grew.card === card && performance.now() - this.#grew.at < DOUBLE_MS) return;
        // One card of a constellation that could go further: only the button or a key means that.
        if (m.path.length === 1 && this.nextSteps.size > 0)
          return this.refuse(
            touch
              ? "Tap a lit card to go on, or the button to invoke this one"
              : "Click a lit card to go on, or press R to invoke this one",
            card,
          );
        return this.confirm();
      }
      if (at >= 0) return this.#trace(m.path.slice(0, at + 1));
      const to = this.shownPath;
      if (to[to.length - 1] === card) return this.#trace(to);
      if (this.invokable.has(card)) return this.#trace([card]);
      return this.refuse(this.#whyNotCard(card, spot.mat), card);
    }
    if (this.invokable.has(card)) return this.#trace([card]);
    if (this.flippable.has(card)) {
      this.mode = { t: "flip", card, reversed: false };
      this.cues.emit({ t: "pick" });
      return;
    }
    const why = this.#whyNotCard(card, spot.mat);
    if (why) this.refuse(why, card);
  }

  #trace(path: ReadonlyArray<CardId>) {
    const m = this.mode;
    const was = m.t === "invoke" ? m.path.length : 0;
    this.mode = { t: "invoke", path };
    this.route = null;
    this.#grew = { card: path.length > was ? path[path.length - 1]! : "", at: performance.now() };
    // Tracing owns the far mat (the path preview): a hover peek never sits over it.
    this.closePeek();
    this.cues.emit({ t: "trace", n: path.length, shorter: path.length < was });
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
    if (this.#quiet || this.prompt || this.mode.t === "play" || !this.invokable.has(card))
      return false;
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
    this.#sayHover();
    if (this.inspect?.pinned || this.mode.t === "invoke" || this.animating) return;
    this.#stopPeek();
    const show = () => {
      if (!this.animating) this.inspect = { ...card, pinned: false };
    };
    if (this.inspect) return show();
    // On a mat it covers half the table: only for a pointer that has settled, and while a choice
    // waits only for one that clearly rests there to read.
    const wait = card.id === undefined ? 120 : this.prompt ? 650 : 280;
    this.#peekTimer = setTimeout(show, wait);
  }

  #hovered = 0;
  #sayHover() {
    if (this.animating || performance.now() - this.#hovered < 60) return;
    this.#hovered = performance.now();
    this.cues.emit({ t: "hover" });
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

  /**
   * Open a card to read. Asked for again it closes, except by a `finger`: one long press may be
   * told twice, by a timer and by the browser's own menu event.
   */
  pin(card: Omit<Inspect, "pinned">, finger = false) {
    this.#stopPeek();
    const same = this.inspect?.pinned && this.inspect.def === card.def;
    if (same && finger) return;
    this.inspect = same ? null : { ...card, pinned: true };
  }

  /** The last thing you did can still be taken back (practice only, and nothing was learnt from it). */
  get canUndo() {
    return !this.animating && this.myTurn && !!this.session.undoable;
  }

  /** Z: a step back along the path, or your last play or flip. */
  undoStep() {
    const m = this.mode;
    if (m.t === "invoke") {
      if (m.path.length > 1) this.#trace(m.path.slice(0, -1));
      else this.cancel();
      return;
    }
    if (m.t !== "idle") return this.cancel();
    if (!this.canUndo) return;
    const v = this.shown;
    const last = this.session.undoable;
    const ms = 260 * settings.pace;
    // The cue has to go out while the card is still on the mat to be measured.
    if (v && last?.type === "play" && ms > 0) {
      const from = { at: "cell", mat: last.mat ?? v.seat, cell: last.cell } as const;
      const def = this.#cardAt(from)?.def ?? null;
      const to = { at: "hand", seat: v.seat } as const;
      this.cues.emit({ t: "flight", reason: "return", card: last.card, def, from, to, nth: 0, ms });
    }
    this.session.undo?.();
  }

  /** The session's bot is thinking about a hint. */
  hinting = $state(false);

  /**
   * Practice: set up the move a good player would make, without making it. The card lies on its
   * cell or the path is traced; confirming it is up to you. Resolves with the move, or null.
   */
  async hint() {
    const v = this.shown;
    if (!v || this.animating || this.hinting || !this.legal.length || !this.session.hint)
      return null;
    this.hinting = true;
    const a = await this.session.hint().finally(() => (this.hinting = false));
    if (!a || this.shown !== v || this.animating) return null;
    this.closePeek();
    const at = (card: CardId) => {
      for (const mat of [0, 1] as const) {
        const i = v.mats[mat].findIndex((s) => s?.id === card);
        if (i >= 0) this.#pointTo({ mat, cell: indexCell(v.config, i) });
      }
    };
    if (a.type === "play") {
      this.mode = { t: "play", card: a.card, placement: a.placement };
      this.#pointTo({ mat: a.mat ?? v.seat, cell: a.cell });
    } else if (a.type === "invoke") this.mode = { t: "invoke", path: a.path };
    else if (a.type === "flip") this.mode = { t: "flip", card: a.card, reversed: a.reversed };
    else if (a.type === "offer") this.mode = { t: "offer", cards: a.cards };
    else if (a.type === "pickCard") at(a.card);
    else if (a.type === "pickCell" && this.prompt?.type === "chooseCell")
      this.#pointTo({ mat: this.prompt.mat, cell: a.cell });
    return a;
  }

  /** Start choosing an offering, or put it back. */
  toggleOffer() {
    if (this.mode.t === "offer") return this.cancel();
    if (this.canOffer && !this.animating) {
      this.mode = { t: "offer", cards: [] };
      this.cues.emit({ t: "pick" });
    }
  }

  /** Put a hand card in the offering or take it out. The second one completes the choice. */
  offerCard(card: CardId) {
    const m = this.mode;
    if (m.t !== "offer" || this.#acting) return;
    const cards = m.cards.includes(card)
      ? m.cards.filter((c) => c !== card)
      : [...m.cards, card].slice(-2);
    this.mode = { t: "offer", cards };
    this.cues.emit({ t: "pick" });
  }

  mulligan() {
    if (this.canMulligan) this.act({ type: "mulligan" });
  }

  skipRest() {
    if (this.canSkipRest) this.act({ type: "skipRest" });
  }

  /**
   * Commit whatever is being built. `key`: Enter or Space, which first of all press the cell the
   * keyboard is on.
   */
  confirm(key = false) {
    const m = this.mode;
    const at = this.cursor && this.#cardAt(this.cursor)?.id;
    const done = m.t === "invoke" && (!at || at === m.path[m.path.length - 1]);
    if (key && !done && m.t !== "flip" && m.t !== "offer" && this.#pressCursor()) return;
    if (m.t === "offer") {
      const [a, b] = m.cards;
      if (a && b) this.act({ type: "offer", cards: [a, b] });
      return;
    }
    if (m.t === "invoke") {
      const path = m.path;
      if (this.invokePaths.some((p) => p.length === path.length && prefixOf(path, p)))
        this.act({ type: "invoke", path });
      else this.refuse("Only one single card may be invoked each turn", path[0]);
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
