import { Result } from "effect";
import { getCard } from "../cards.ts";
import { applyAction, canOffer, hidesItself } from "../engine.ts";
import { cellIndex, indexCell, other, slideCells } from "../geometry.ts";
import { randomInt } from "../rng.ts";
import type { Action, CardId, GameState, PlayerView, Seat } from "../schema.ts";
import { stateFromView } from "../view.ts";
import {
  type Side,
  type Table,
  type Taste,
  defIndex,
  hasReveal,
  lonely,
  lostDraws,
  measure,
  mended,
  priceHarm,
  readTable,
  reading,
  routes,
  stamp,
  survey,
  turnsMatter,
} from "./sense.ts";

/**
 * A bot sees only its own view and the legal actions for it, plus a seed for any
 * randomness. It must return one of `legal`.
 */
export type Bot = (view: PlayerView, legal: ReadonlyArray<Action>, seed: number) => Action;

/** How hard a planner thinks. */
export type Effort = {
  /** Lines of play kept at each step of the turn. */
  readonly beam: number;
  /** Steps (plays, flips, invokes, offerings) looked ahead within the turn. */
  readonly depth: number;
  /** Placements and paths tried from each position. */
  readonly plays: number;
  readonly paths: number;
};

const step = (state: GameState, seat: Seat, action: Action) => {
  const r = applyAction(state, seat, action);
  return Result.isSuccess(r) ? r.success.state : null;
};

/** The whole position for `me`: own mat against theirs. Leaves own details in `reading`. */
const weighUp = (table: Table, me: Seat, taste: Taste) => {
  const theirs =
    taste.threat > 0 ? taste.threat * mended(table.sides[other(me)], table.seen[other(me)]) : 0;
  return mended(table.sides[me], table.seen[me]) - theirs;
};

/** `Table` for a position reached while planning, priced as at the start of the decision. */
const tableOf = (state: GameState, taste: Taste, priced: Table | null) => {
  const table = readTable(state, taste);
  if (priced) {
    for (const seat of [0, 1] as const) {
      // A hand filling up on the way must not make every draw engine look worthless.
      const { flip, destroy, burn, draw, search, recover } = priced.seen[seat].worth;
      const husks = table.sides[other(seat)];
      const any = husks.def.some((d, i) => d >= 0 && !husks.up[i] && husks.mine[i]);
      Object.assign(table.seen[seat].worth, {
        flip,
        destroy,
        draw,
        search,
        recover,
        burn: any ? Math.max(burn, 7 * taste.threat + destroy - flip) : 2,
      });
    }
    stamp(table);
  } else priceHarm(table);
  return table;
};

const WIN = 1e6;

// ---------------------------------------------------------------------------
// Placements
// ---------------------------------------------------------------------------

type Placed = { readonly action: Action; readonly score: number; readonly card: CardId };

/** Put a card in an empty cell, look, and take it back. */
const trying = <A>(
  side: Side,
  cell: number,
  def: number,
  up: boolean,
  reversed: boolean,
  mine: boolean,
  look: () => A,
) => {
  side.def[cell] = def;
  side.up[cell] = up ? 1 : 0;
  side.rev[cell] = reversed ? 1 : 0;
  side.mine[cell] = mine ? 1 : 0;
  side.spent[cell] = side.ward[cell] = side.sig[cell] = 0;
  const out = look();
  side.def[cell] = -1;
  side.up[cell] = side.rev[cell] = side.mine[cell] = 0;
  return out;
};

/** Own mat after a play or flip, plus what its unspent constellations could still do this turn. */
const lively = (side: Side, table: Table, me: Seat) => {
  const v = measure(side, table.seen[me]);
  return v + 0.8 * reading.now;
};

/** Cells tried for a card that would touch nothing. */
const LONELY = 3;
const inCorner = (cell: number, cols: number, rows: number) =>
  (cell % cols === 0 || cell % cols === cols - 1) && (cell < cols || cell >= cols * (rows - 1));

/**
 * Every way to play one of `cards`, scored by the board it makes. `cards` are distinct, known hand
 * cards; the opponent's mat does not change, so only the bot's own is measured.
 */
const placements = (table: Table, me: Seat, state: GameState, cards: ReadonlyArray<CardId>) => {
  const side = table.sides[me];
  const seen = table.seen[me];
  const { config } = state;
  const out: Placed[] = [];
  const free: number[] = [];
  for (let i = 0; i < side.def.length; i++) if (side.def[i]! < 0) free.push(i);
  const corners = seen.goal.type === "corners";
  // With no cell left, a card the opponent planted here may still be played over.
  if (free.length === 0) return out;
  for (const card of cards) {
    const def = defIndex(state.cards[card]!.def);
    if (def === 0) continue;
    const ways = [
      { up: true, reversed: false, placement: "upright" as const },
      ...(turnsMatter(def, seen.rotate)
        ? [{ up: true, reversed: true, placement: "reversed" as const }]
        : []),
      ...(hasReveal(def) ? [{ up: false, reversed: false, placement: "down" as const }] : []),
    ];
    for (const w of ways) {
      survey(side, seen);
      const alone: { cell: number; open: number }[] = [];
      const tries: number[] = [];
      for (const cell of free) {
        const open = lonely(seen, cell, def, w.up, w.reversed);
        if (open < 0 || (corners && inCorner(cell, seen.cols, seen.rows))) tries.push(cell);
        else alone.push({ cell, open });
      }
      alone.sort((a, b) => b.open - a.open);
      for (const cell of [...tries, ...alone.slice(0, LONELY).map((x) => x.cell)]) {
        const score = trying(side, cell, def, w.up, w.reversed, true, () =>
          lively(side, table, me),
        );
        out.push({
          action: { type: "play", card, cell: indexCell(config, cell), placement: w.placement },
          score,
          card,
        });
      }
    }
  }
  return out;
};

const flips = (table: Table, me: Seat, state: GameState) => {
  const side = table.sides[me];
  return state.mats[me].flatMap((slot, i): Placed[] => {
    if (!slot || slot.face !== "down" || slot.owner !== me) return [];
    const ways = turnsMatter(side.def[i]!, table.seen[me].rotate) ? [false, true] : [false];
    return ways.map((reversed) => {
      side.up[i] = 1;
      side.rev[i] = reversed ? 1 : 0;
      const score = lively(side, table, me) + (hasReveal(side.def[i]!) ? 12 : 0);
      side.up[i] = side.rev[i] = 0;
      return { action: { type: "flip", card: slot.id, reversed }, score, card: slot.id };
    });
  });
};

/** Known cards of a hand (planning ahead, drawn cards are blanks), one per definition. */
const known = (state: GameState, me: Seat) =>
  state.players[me].hand.filter((id) => state.cards[id]!.def !== "?");

/** What each hand card would add if played now at its best. */
const keepsakes = (table: Table, me: Seat, state: GameState) => {
  const best = new Map<CardId, number>();
  for (const p of placements(table, me, state, known(state, me)))
    if (p.score > (best.get(p.card) ?? -Infinity)) best.set(p.card, p.score);
  return best;
};

/** Where a card planted face down hurts the opponent most. */
const wedge = (table: Table, me: Seat, state: GameState, spare: CardId): Placed | null => {
  const foe = other(me);
  const side = table.sides[foe];
  let best = Infinity;
  let at = -1;
  for (let i = 0; i < side.def.length; i++) {
    if (side.def[i]! >= 0) continue;
    const v = trying(side, i, 0, false, false, false, () => measure(side, table.seen[foe]));
    if (v < best) {
      best = v;
      at = i;
    }
  }
  if (at < 0) return null;
  return {
    action: {
      type: "play",
      card: spare,
      cell: indexCell(state.config, at),
      placement: "down",
      mat: foe,
    },
    score: 0,
    card: spare,
  };
};

// ---------------------------------------------------------------------------
// Prompts
// ---------------------------------------------------------------------------

/** Change a mat, look at it, change it back. */
const peek = (
  fields: ReadonlyArray<readonly [Uint8Array | Int16Array, number, number]>,
  look: () => number,
) => {
  const before = fields.map(([a, i]) => a[i]!);
  for (const [a, i, v] of fields) a[i] = v;
  const out = look();
  fields.forEach(([a, i], k) => (a[i] = before[k]!));
  return out;
};

/** Trade two cells of a mat, look, and trade them back. */
const traded = (side: Side, a: number, b: number, look: () => number) => {
  const trade = (arr: Uint8Array | Int16Array) => {
    const v = arr[a]!;
    arr[a] = arr[b]!;
    arr[b] = v;
  };
  const all = () => {
    trade(side.def);
    trade(side.up);
    trade(side.rev);
    trade(side.spent);
    trade(side.ward);
    trade(side.sig);
    trade(side.mine);
  };
  all();
  const out = look();
  all();
  return out;
};

/** The bot's answer to the prompt in front of it. */
const answer = (state: GameState, me: Seat, taste: Taste, priced: Table | null): Action => {
  const pending = state.pending!;
  const p = pending.prompt!;
  const table = tableOf(state, taste, priced);
  const foe = other(me);
  const foeSeen = table.seen[foe];

  if (p.type === "chooseHandCard") {
    const keep = keepsakes(table, me, state);
    const least = [...p.options].sort((a, b) => (keep.get(a) ?? 0) - (keep.get(b) ?? 0))[0];
    return least ? { type: "pickCard", card: least } : { type: "skip" };
  }

  if (p.type === "chooseDeckCard") {
    const cards = p.options.map((o) => o.id);
    let best: Placed | null = null;
    for (const x of placements(table, me, state, cards))
      if (!best || x.score > best.score) best = x;
    const card = best?.card ?? cards[0];
    return card ? { type: "pickCard", card } : { type: "skip" };
  }

  const cols = state.config.cols;
  const at = (id: CardId) => {
    for (const mat of [0, 1] as const) {
      const index = state.mats[mat].findIndex((s) => s?.id === id);
      if (index >= 0) return { mat, index, slot: state.mats[mat][index]! };
    }
    return null;
  };
  const base = { own: 0, foe: 0 };
  base.foe = mended(table.sides[foe], foeSeen);
  base.own = lively(table.sides[me], table, me);
  /** Gain to `me` of a change to one mat. Statics reach across, but that is a rounding error here. */
  const worthOf = (mat: Seat) =>
    mat === me ? lively(table.sides[me], table, me) : mended(table.sides[foe], foeSeen);
  const change = (mat: Seat, v: number) =>
    mat === me ? v - base.own : taste.threat * (base.foe - v);
  const gain = (
    mat: Seat,
    fields: ReadonlyArray<readonly [Uint8Array | Int16Array, number, number]>,
  ) =>
    change(
      mat,
      peek(fields, () => worthOf(mat)),
    );
  const trade = (mat: Seat, a: number, b: number) =>
    change(
      mat,
      traded(table.sides[mat], a, b, () => worthOf(mat)),
    );

  const empty = (mat: Seat) => state.mats[mat].flatMap((s, i) => (s ? [] : [i]));

  /** What a choice must beat: taking one may oblige the card to turn itself face down. */
  const floor = (() => {
    const rest = pending.queue.filter((f) => f.source === p.source);
    const due = rest.some((f) => hidesItself(f.effect) && !f.owed);
    const index = due ? state.mats[me].findIndex((s) => s?.id === p.source) : -1;
    if (index < 0) return 0.01;
    const cost = -gain(me, [[table.sides[me].up, index, 0]]);
    // Two choices share the price.
    return 0.01 + Math.max(0, Math.min(taste.mend, cost)) / rest.length;
  })();

  if (p.type === "chooseCell") {
    const from = at(p.card)!.index;
    let best: Action = { type: "skip" };
    let most = floor;
    for (const cell of p.options) {
      const v = trade(p.mat, from, cellIndex(state.config, cell));
      if (v > most) {
        most = v;
        best = { type: "pickCell", cell };
      }
    }
    return best;
  }

  const effect = pending.current?.effect;
  if (!effect) return { type: "skip" };
  const goal = table.seen[me].goal;
  const burnt = goal.type === "opponentVoid" ? 330 / goal.n : 0;

  /** What picking this card comes to, in points for `me`. */
  const value = (id: CardId): number => {
    const found = at(id);
    if (!found) return -1;
    const { mat, index, slot } = found;
    const side = table.sides[mat];
    // A ward soaks up the first hit: stripping one is worth a little, never a real hit.
    if (mat !== me && slot.ward) return 2 + (slot.face === "up" ? 1 : 0);
    const planted = slot.owner !== mat;
    switch (effect.op) {
      case "flip":
        if (effect.to === "up")
          return (
            gain(mat, [
              [side.up, index, 1],
              [side.rev, index, 0],
            ]) + (hasReveal(side.def[index]!) ? 12 : 0)
          );
        return (
          gain(mat, [[side.up, index, 0]]) + (hasReveal(side.def[index]!) && mat === me ? 8 : 0)
        );
      case "rotate":
        return gain(mat, [[side.rev, index, side.rev[index] ? 0 : 1]]);
      case "destroy": {
        const v = gain(mat, [[side.def, index, -1]]);
        const mourned = lostDraws(slot.def) * taste.draw;
        return (planted && mat === me ? v : v + 3 * taste.threat) + burnt - mourned;
      }
      case "bounce":
        return gain(mat, [[side.def, index, -1]]) - taste.draw * taste.threat;
      case "ward": {
        // Worth guarding: what losing this card would undo.
        const v = -gain(mat, [[side.up, index, 0]]);
        return 1 + Math.max(0, v);
      }
      case "mark":
        return 0.5 + gain(mat, [[side.sig, index, side.sig[index]! + 1]]);
      case "move": {
        const cells = effect.slide
          ? slideCells(state, mat, index).map((c) => c.y * cols + c.x)
          : empty(mat);
        let best = -1;
        for (const c of cells) best = Math.max(best, trade(mat, index, c));
        return best;
      }
      case "swap": {
        if (pending.picked !== null) {
          const first = at(pending.picked);
          return first ? trade(mat, first.index, index) : -1;
        }
        let best = -1;
        state.mats[mat].forEach((s, i) => {
          if (s && i !== index && !(mat !== me && s.ward))
            best = Math.max(best, trade(mat, index, i));
        });
        return best;
      }
      default:
        return 0;
    }
  };
  let best: Action = { type: "skip" };
  let most = floor;
  for (const card of p.options) {
    const v = value(card);
    if (v > most) {
      most = v;
      best = { type: "pickCard", card };
    }
  }
  return best;
};

/** Answer every prompt of an effect being tried out. */
const settle = (state: GameState, me: Seat, taste: Taste, priced: Table) => {
  let s = state;
  for (let i = 0; i < 40 && s.pending?.prompt && s.winner === null; i++) {
    const p = s.pending.prompt;
    // Their forced discard: assume any card goes.
    const next = step(s, p.seat, p.seat === me ? answer(s, me, taste, priced) : { type: "skip" });
    if (!next) return s;
    s = next;
  }
  return s;
};

// ---------------------------------------------------------------------------
// The turn
// ---------------------------------------------------------------------------

type Line = {
  readonly state: GameState;
  /** The first step of the line: what the bot does if it wins the comparison. */
  readonly first: Action;
  /** Worth if the turn ended here. */
  readonly rest: number;
  /** Worth with what could still be done this turn. */
  readonly hope: number;
};

/** Boards alike in every way that matters to the rest of the turn. */
const mark = (s: GameState, me: Seat) =>
  `${s.players[me].plays}|${s.players[me].hexPlays}|${s.players[me].hand.length}|${s.players[me].solos}|${s.mats
    .map((m) =>
      m
        .map((x) =>
          x
            ? `${x.id}${x.face === "up" ? "" : "d"}${x.reversed ? "r" : ""}${x.spent ? "s" : ""}${x.ward ? "w" : ""}${x.sigils || ""}`
            : "",
        )
        .join(),
    )
    .join("/")}`;

const hasRoom = (state: GameState, me: Seat) => state.mats[me].some((s) => s === null);

/**
 * Look over whole turns: a beam search across plays, flips, invokes and the offering, each resolved
 * by the engine with its prompts answered, and scored where the turn would end. Returns the first
 * step of the best line, or null to end the turn now.
 */
const planTurn = (root: GameState, me: Seat, taste: Taste, effort: Effort): Action | null => {
  const priced = tableOf(root, taste, null);

  const judge = (state: GameState): { rest: number; hope: number; table: Table } => {
    if (state.winner !== null) {
      const v = state.winner === me ? WIN : state.winner === "draw" ? 0 : -WIN;
      return { rest: v, hope: v, table: priced };
    }
    const table = tableOf(state, taste, priced);
    const rest = weighUp(table, me, taste);
    const now = reading.now;
    const p = state.players[me];
    const usable = hasRoom(state, me) ? Math.min(p.plays, p.hand.length) : 0;
    return {
      // Passing with a play in hand is never the plan.
      rest: rest - 12 * usable,
      hope: rest + 0.8 * now + 1.1 * taste.play * usable + (p.hexPlays > 0 ? 6 : 0),
      table,
    };
  };

  const start = judge(root);
  let best: Line | null = null;
  let bar = start.rest + 0.5;
  const seenBoards = new Set<string>([mark(root, me)]);
  let beam: { state: GameState; first: Action | null; table: Table }[] = [
    { state: root, first: null, table: start.table },
  ];

  for (let depth = 0; depth < effort.depth && beam.length > 0; depth++) {
    const grown: (Line & { readonly table: Table })[] = [];
    for (const node of beam) {
      for (const action of steps(node.state, me, node.table, effort)) {
        const stepped = step(node.state, me, action);
        if (!stepped) continue;
        const state = settle(stepped, me, taste, priced);
        if (state.pending) continue;
        const key = mark(state, me);
        if (seenBoards.has(key)) continue;
        seenBoards.add(key);
        const { rest, hope, table } = judge(state);
        const first = node.first ?? action;
        if (rest >= WIN) return first;
        // Drawing with plays left shows cards before they are chosen: worth doing first.
        const news =
          state.players[me].plays > 0 ? state.players[me].hand.length - known(state, me).length : 0;
        const line = { state, first, rest, hope: hope + 1.5 * news, table };
        grown.push(line);
        if (rest > bar) {
          bar = rest;
          best = line;
        }
      }
    }
    beam = grown.sort((a, b) => b.hope - a.hope).slice(0, effort.beam);
  }
  return best?.first ?? null;
};

/** The few steps worth trying from a position. */
const steps = (state: GameState, me: Seat, table: Table, effort: Effort): ReadonlyArray<Action> => {
  const p = state.players[me];
  const out: Action[] = [];
  const side = table.sides[me];
  for (const r of routes(side, table.seen[me], effort.paths, 600).slice(0, effort.paths + 2))
    out.push({ type: "invoke", path: r.cells.map((c) => state.mats[me][c]!.id) });

  const cards = known(state, me);
  if (p.plays > 0) {
    const ranked = [...placements(table, me, state, cards), ...flips(table, me, state)].sort(
      (a, b) => b.score - a.score,
    );
    // At most two places per card, so one card's near-equal cells do not crowd out the rest.
    const uses = new Map<CardId, number>();
    let taken = 0;
    for (const r of ranked) {
      const n = uses.get(r.card) ?? 0;
      if (n >= 2) continue;
      uses.set(r.card, n + 1);
      out.push(r.action);
      if (++taken >= effort.plays) break;
    }
  }
  const spare = () => {
    const keep = keepsakes(table, me, state);
    return [...cards].sort((a, b) => (keep.get(a) ?? 0) - (keep.get(b) ?? 0));
  };
  if (p.hexPlays > 0 && cards.length > 0) {
    const w = wedge(table, me, state, spare()[0]!);
    if (w) out.push(w.action);
  }
  // Before a play as well as after: a play can close the gap that allows the offering.
  if (canOffer(state, me) && cards.length >= 3 && hasRoom(state, me)) {
    const [a, b] = spare();
    out.push({ type: "offer", cards: [a!, b!] });
  }
  return out;
};

/** An opening hand of dead ends: too few ports between its cards to link them up. */
const weakHand = (state: GameState, me: Seat) => {
  const hand = state.players[me].hand;
  const ports = hand.reduce((n, id) => n + getCard(state.cards[id]!.def).ports.length, 0);
  return ports < 1.75 * hand.length;
};
/** Same action, field by field. Offerings ignore order. */
const same = (a: Action, b: Action): boolean => {
  if (a.type !== b.type) return false;
  if (a.type === "offer" && b.type === "offer") return a.cards.every((c) => b.cards.includes(c));
  if (a.type === "play" && b.type === "play")
    return (
      a.card === b.card &&
      a.cell.x === b.cell.x &&
      a.cell.y === b.cell.y &&
      a.placement === b.placement &&
      a.mat === b.mat
    );
  return JSON.stringify(a) === JSON.stringify(b);
};

/** A bot that plans its whole turn on a state rebuilt from its view, so it never peeks. */
export const createPlanner =
  (taste: Taste, effort: Effort): Bot =>
  (view, legal, seed) => {
    const me = view.seat;
    const state = stateFromView(view, seed);
    const pick = (a: Action | null | undefined) => a && legal.find((x) => same(a, x));
    if (state.pending?.prompt)
      return pick(answer(state, me, taste, null)) ?? legal[legal.length - 1]!;
    const redraw = legal.find((a) => a.type === "mulligan");
    if (redraw && weakHand(state, me)) return redraw;
    const plan = pick(planTurn(state, me, taste, effort));
    if (plan) return plan;
    // Never pass with a play left, a card in hand and an empty cell.
    if (state.players[me].plays > 0 && hasRoom(state, me)) {
      const table = tableOf(state, taste, null);
      const best = placements(table, me, state, known(state, me)).reduce<Placed | null>(
        (x, y) => (x && x.score >= y.score ? x : y),
        null,
      );
      const forced = pick(best?.action);
      if (forced) return forced;
    }
    return legal.find((a) => a.type === "endTurn") ?? legal[randomInt(seed, legal.length)[0]]!;
  };
