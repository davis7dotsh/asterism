import {
  type CardId,
  type Cell,
  type GameEvent,
  type PlayerView,
  type PublicPlayer,
  type Seat,
  type Slot,
  cellIndex,
  constellations,
  goalProgress,
  other,
  reachOf,
} from "@asterism/game";

type Mats = PlayerView["mats"];
type Hand = PlayerView["hand"];

const withMat = (view: PlayerView, seat: Seat, mat: Mats[Seat]): PlayerView => ({
  ...view,
  mats: seat === 0 ? [mat, view.mats[1]] : [view.mats[0], mat],
});

const withPlayer = (view: PlayerView, seat: Seat, change: Partial<PublicPlayer>): PlayerView => {
  const next = { ...view.players[seat], ...change };
  return {
    ...view,
    players: seat === 0 ? [next, view.players[1]] : [view.players[0], next],
  };
};

const withSlot = (view: PlayerView, seat: Seat, card: CardId, change: Partial<Slot>) =>
  withMat(
    view,
    seat,
    view.mats[seat].map((s) => (s?.id === card ? { ...s, ...change } : s)),
  );

const put = (view: PlayerView, seat: Seat, cell: Cell, slot: Slot | null) => {
  const at = cellIndex(view.config, cell);
  return withMat(
    view,
    seat,
    view.mats[seat].map((s, i) => (i === at ? slot : s)),
  );
};

/** `n` cards join a hand; `cards` are the ones the viewer may see. */
const gainHand = (view: PlayerView, seat: Seat, n: number, cards: Hand) => {
  const next = withPlayer(view, seat, { handCount: view.players[seat].handCount + n });
  return seat === view.seat && cards.length ? { ...next, hand: [...view.hand, ...cards] } : next;
};

const loseHand = (view: PlayerView, seat: Seat, cards: ReadonlyArray<CardId>) => {
  const next = withPlayer(view, seat, {
    handCount: Math.max(0, view.players[seat].handCount - cards.length),
  });
  return seat === view.seat
    ? { ...next, hand: view.hand.filter((h) => !cards.includes(h.id)) }
    : next;
};

const known = (card: CardId, def: string | null): Hand => (def ? [{ id: card, def }] : []);

const toVoid = (view: PlayerView, seat: Seat, id: CardId, def: string) =>
  withPlayer(view, seat, { void: [...view.players[seat].void, { id, def }] });

/** The board one event later, before anything worked out from it. */
const apply = (view: PlayerView, e: GameEvent): PlayerView => {
  switch (e.type) {
    case "turnStarted":
      return withPlayer(
        withMat(
          { ...view, active: e.seat, turn: e.turn },
          e.seat,
          view.mats[e.seat].map((s) => (s?.spent ? { ...s, spent: false } : s)),
        ),
        e.seat,
        {
          plays: 1,
          hexPlays: 0,
          flips: view.config.flipCost === "free" ? 1 : 0,
          pathBonus: 0,
          offered: false,
          solos: 0,
        },
      );
    case "turnEnded":
      return withPlayer(view, e.seat, {
        plays: 0,
        hexPlays: 0,
        flips: 0,
        pathBonus: 0,
        mulligan: false,
      });
    case "drew":
      return gainHand(
        withPlayer(view, e.seat, { deckCount: view.players[e.seat].deckCount - 1 }),
        e.seat,
        1,
        known(e.card, e.def),
      );
    case "searched":
      return gainHand(
        withPlayer(view, e.seat, { deckCount: view.players[e.seat].deckCount - 1 }),
        e.seat,
        1,
        known(e.card, e.def),
      );
    case "recovered":
      return gainHand(
        withPlayer(view, e.seat, {
          void: view.players[e.seat].void.filter((v) => v.id !== e.card),
        }),
        e.seat,
        1,
        known(e.card, e.def),
      );
    case "mulliganed": {
      const p = view.players[e.seat];
      const next = withPlayer(view, e.seat, {
        handCount: p.handCount - e.n,
        deckCount: p.deckCount + e.n,
        mulligan: false,
      });
      return e.seat === view.seat ? { ...next, hand: [] } : next;
    }
    case "offered": {
      const p = view.players[e.seat];
      return withPlayer(loseHand(view, e.seat, e.cards), e.seat, {
        deckCount: p.deckCount + e.cards.length,
        offered: true,
        mulligan: false,
      });
    }
    case "played": {
      const p = view.players[e.seat];
      const hex = e.mat !== e.seat && p.hexPlays > 0;
      const down = e.placement === "down";
      return withPlayer(
        put(loseHand(view, e.seat, [e.card]), e.mat, e.cell, {
          id: e.card,
          def: e.def,
          owner: e.seat,
          face: down ? "down" : "up",
          reversed: e.placement === "reversed",
          spent: false,
          ward: false,
          sigils: 0,
        }),
        e.seat,
        {
          mulligan: false,
          ...(hex ? { hexPlays: p.hexPlays - 1 } : { plays: Math.max(0, p.plays - 1) }),
        },
      );
    }
    case "flipped": {
      const slot = view.mats[e.mat].find((s) => s?.id === e.card);
      // Turned face down, their card is hidden from you again.
      const hidden = e.to === "down" && slot?.owner !== view.seat;
      return withSlot(view, e.mat, e.card, {
        face: e.to,
        def: hidden ? null : e.def,
        reversed: hidden ? false : e.reversed,
      });
    }
    case "invoked": {
      const group = new Set(e.constellation);
      const p = view.players[e.seat];
      return withPlayer(
        withMat(
          view,
          e.seat,
          view.mats[e.seat].map((s) => (s && group.has(s.id) ? { ...s, spent: true } : s)),
        ),
        e.seat,
        {
          pathBonus: 0,
          mulligan: false,
          longestPath: Math.max(p.longestPath, e.path.length),
          solos: p.solos + (e.path.length === 1 ? 1 : 0),
        },
      );
    }
    case "moved": {
      const slot = view.mats[e.mat].find((s) => s?.id === e.card);
      return slot ? put(put(view, e.mat, e.from, null), e.mat, e.to, slot) : view;
    }
    case "swapped": {
      const mat = view.mats[e.mat];
      const a = mat.find((s) => s?.id === e.a);
      const b = mat.find((s) => s?.id === e.b);
      if (!a || !b) return view;
      return withMat(
        view,
        e.mat,
        mat.map((s) => (s === a ? b : s === b ? a : s)),
      );
    }
    case "rotated":
      return withSlot(view, e.mat, e.card, { reversed: e.reversed });
    case "destroyed":
      return toVoid(put(view, e.mat, e.cell, null), e.owner, e.card, e.def);
    case "returned":
      return gainHand(put(view, e.mat, e.cell, null), e.owner, 1, known(e.card, e.def));
    case "discarded":
      return toVoid(loseHand(view, e.seat, [e.card]), e.seat, e.card, e.def);
    case "warded":
      return withSlot(view, e.mat, e.card, { ward: true });
    case "wardBroken":
      return withSlot(view, e.mat, e.card, { ward: false });
    case "marked":
      return withSlot(view, e.mat, e.card, { sigils: e.total });
    case "extraPlay": {
      const p = view.players[e.seat];
      return withPlayer(
        view,
        e.seat,
        e.enemy ? { hexPlays: p.hexPlays + e.n } : { plays: p.plays + e.n },
      );
    }
    case "pathExtended":
      return withPlayer(view, e.seat, { pathBonus: view.players[e.seat].pathBonus + e.n });
    case "won":
      return { ...view, winner: e.seat };
    case "drawn":
      // The engine had already turned the page when it called the draw.
      return { ...view, turn: view.turn + 1, winner: "draw" };
    // Headlines: what they announce comes in events of its own.
    case "effect":
    case "skipped":
    case "resonated":
    case "echoed":
      return view;
  }
};

/** Constellations and progress, worked out again from the mats as the engine's own view does. */
const reread = (view: PlayerView): PlayerView => {
  const player = (s: Seat): PublicPlayer => {
    const p = view.players[s];
    return {
      ...p,
      progress: goalProgress(view, s),
      constellations: constellations(view, s).map((c) => ({
        ...c,
        reach: reachOf(view.config, c.power, p.pathBonus),
      })),
    };
  };
  return { ...view, players: [player(0), player(1)] };
};

/**
 * The view one event later, so each thing that happens reaches the board at its own moment
 * instead of all at once after the last one. An approximation of the engine for display: whatever
 * plays a batch back commits the engine's own view at the end.
 */
export const stage = (view: PlayerView, e: GameEvent): PlayerView => {
  const next = apply(view, e);
  // The same mats, voids and paths read the same.
  return next === view ? view : reread(next);
};

/** While events play back nothing waits on anyone: an answered prompt closes at once. */
export const openStage = (view: PlayerView): PlayerView =>
  view.prompt || view.waitingOn !== null || view.resolving
    ? { ...view, prompt: null, waitingOn: null, resolving: null }
    : view;

type Played = Extract<GameEvent, { type: "played" }>;

/** A card leaves a hand and is on its way: in no pile until `land` puts it down. */
export const lift = (view: PlayerView, e: Played): PlayerView => loseHand(view, e.seat, [e.card]);

/** A lifted card comes down. The hand already let go of it, so it must not lose another. */
export const land = (view: PlayerView, e: Played): PlayerView =>
  stage(withPlayer(view, e.seat, { handCount: view.players[e.seat].handCount + 1 }), e);

/** Which mats an event touches. */
export const matsOf = (e: GameEvent): ReadonlyArray<Seat> => {
  switch (e.type) {
    case "played":
    case "flipped":
    case "moved":
    case "swapped":
    case "rotated":
    case "destroyed":
    case "returned":
    case "warded":
    case "wardBroken":
    case "marked":
      return [e.mat];
    case "invoked":
    case "turnStarted":
      return [e.seat];
    default:
      return [];
  }
};

/**
 * Every spot of a mat in one step from another, for the keyboard: across the seam at the top of
 * your mat lies the foot of theirs. `mirror` turns their side as across a real table.
 */
export const stepSpot = (
  view: PlayerView,
  from: { readonly mat: Seat; readonly cell: Cell },
  dx: number,
  dy: number,
  near: Seat,
  mirror: boolean,
): { readonly mat: Seat; readonly cell: Cell } => {
  const { cols, rows } = view.config;
  const far = other(near);
  const flip = mirror && from.mat === far ? -1 : 1;
  const x = Math.max(0, Math.min(cols - 1, from.cell.x + dx * flip));
  const y = from.cell.y + dy * flip;
  if (y >= 0 && y < rows) return { mat: from.mat, cell: { x, y } };
  const across = mirror ? cols - 1 - from.cell.x : from.cell.x;
  if (from.mat === near && dy < 0)
    return { mat: far, cell: { x: across, y: mirror ? 0 : rows - 1 } };
  if (from.mat === far && dy > 0) return { mat: near, cell: { x: across, y: 0 } };
  return from;
};
