import { constellations, reachOf, settle } from "./geometry.ts";
import { goalProgress } from "./goals.ts";
import type {
  CardId,
  GameEvent,
  GameState,
  Mat,
  PlayerState,
  PlayerView,
  PublicPlayer,
  Seat,
  Slot,
} from "./schema.ts";

/** Face-down cards are visible only to their owner. */
const redactSlot = (slot: Slot | null, seat: Seat): Slot | null =>
  slot && slot.face === "down" && slot.owner !== seat
    ? { ...slot, def: null, reversed: false }
    : slot;

/**
 * Everything `seat` is allowed to know: own hand and face-down identities, counts for
 * hidden zones, both voids, both Great Works with progress, constellations, open prompt.
 */
export const viewFor = (state: GameState, seat: Seat): PlayerView => {
  const mats: [Mat, Mat] = [
    state.mats[0].map((s) => redactSlot(s, seat)),
    state.mats[1].map((s) => redactSlot(s, seat)),
  ];
  const publicPlayer = (s: Seat): PublicPlayer => {
    const p = state.players[s];
    return {
      greatWork: p.greatWork,
      progress: goalProgress(state, s),
      handCount: p.hand.length,
      deckCount: p.deck.length,
      void: p.void.map((id) => ({ id, def: state.cards[id]!.def })),
      plays: p.plays,
      hexPlays: p.hexPlays,
      flips: p.flips,
      pathBonus: p.pathBonus,
      longestPath: p.longestPath,
      offered: p.offered,
      solos: p.solos,
      mulligan: p.mulligan,
      constellations: constellations(state, s).map((c) => ({
        ...c,
        reach: reachOf(state.config, c.power, p.pathBonus),
      })),
    };
  };
  const pending = state.pending;
  return {
    seat,
    config: state.config,
    turn: state.turn,
    active: state.active,
    winner: state.winner,
    hand: state.players[seat].hand.map((id) => ({ id, def: state.cards[id]!.def })),
    players: [publicPlayer(0), publicPlayer(1)],
    mats,
    prompt: pending?.prompt?.seat === seat ? pending.prompt : null,
    waitingOn: pending?.prompt?.seat ?? null,
    resolving: pending && {
      current: pending.current,
      picked: pending.picked,
      queue: pending.queue,
    },
  };
};

/** One seat's copy of an event list, with hidden identities nulled out. */
export const eventsFor = (events: ReadonlyArray<GameEvent>, seat: Seat): ReadonlyArray<GameEvent> =>
  events.map((e) => {
    switch (e.type) {
      case "drew":
      case "searched":
        return e.seat === seat ? e : { ...e, def: null };
      case "played":
        return e.placement === "down" && e.seat !== seat ? { ...e, def: null } : e;
      case "returned":
        return e.face === "down" && e.owner !== seat ? { ...e, def: null } : e;
      case "offered":
        // Ids are public once a card has been seen, so they would say which cards went under.
        return e.seat === seat ? e : { ...e, cards: e.cards.map((_, i) => `?${e.seat}o${i}`) };
      default:
        return e;
    }
  });

/**
 * A plausible full state built from a view, for lookahead (bots, "what if" UI).
 * Hidden cards become placeholders with no ports or effects; the RNG is `seed`.
 */
export const stateFromView = (view: PlayerView, seed = 0): GameState => {
  const me = view.seat;
  settle(view.mats);
  const cards: Record<CardId, { def: string; owner: Seat }> = {};
  const hidden = (owner: Seat, zone: string, n: number) =>
    Array.from({ length: n }, (_, i) => {
      const id = `?${owner}${zone}${i}`;
      cards[id] = { def: "?", owner };
      return id;
    });
  for (const h of view.hand) cards[h.id] = { def: h.def, owner: me };
  for (const s of [0, 1] as const) {
    for (const v of view.players[s].void) cards[v.id] = { def: v.def, owner: s };
    for (const slot of view.mats[s])
      if (slot) cards[slot.id] = { def: slot.def ?? "?", owner: slot.owner };
  }
  // An open search shows real deck cards; keep them so answering it works.
  const searchable = view.prompt?.type === "chooseDeckCard" ? view.prompt.options : [];
  const fromVoid = view.prompt?.type === "chooseDeckCard" && view.prompt.from === "void";
  for (const o of searchable) cards[o.id] = { def: o.def, owner: me };
  const player = (s: Seat): PlayerState => {
    const p = view.players[s];
    const known = s === me && !fromVoid ? searchable.map((o) => o.id) : [];
    return {
      greatWork: p.greatWork,
      deck: [...known, ...hidden(s, "d", p.deckCount - known.length)],
      hand: s === me ? view.hand.map((h) => h.id) : hidden(s, "h", p.handCount),
      void: p.void.map((v) => v.id),
      plays: p.plays,
      hexPlays: p.hexPlays,
      flips: p.flips,
      pathBonus: p.pathBonus,
      longestPath: p.longestPath,
      offered: p.offered,
      solos: p.solos,
      mulligan: p.mulligan,
    };
  };
  const r = view.resolving;
  return {
    config: view.config,
    turn: view.turn,
    active: view.active,
    rng: seed >>> 0,
    cards,
    players: [player(0), player(1)],
    mats: view.mats,
    pending:
      r && view.waitingOn !== null
        ? {
            // A forced discard waits on the other player; the effect belongs to the active one.
            seat: view.active,
            queue: r.queue,
            current: r.current,
            picked: r.picked,
            prompt: view.prompt ?? placeholderPrompt(view.waitingOn, r.current?.source ?? ""),
          }
        : null,
    winner: view.winner,
  };
};

/** When the other seat is choosing, we cannot see their options; model it as a skip-only prompt. */
const placeholderPrompt = (seat: Seat, source: CardId) =>
  ({ type: "chooseCard", seat, source, op: "?", kind: "shape", options: [] }) as const;
