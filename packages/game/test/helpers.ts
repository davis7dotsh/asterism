import { Result } from "effect";
import {
  type Action,
  type GameEvent,
  type GameState,
  type RulesConfig,
  type Seat,
  type Slot,
  PRESET_DECKS,
  applyAction,
  createGame,
  makeRules,
} from "../src/index.ts";

/** A fresh game between the first two presets, on the small 5×3 mat the rules tests are drawn on. */
export const newGame = (rules: Partial<RulesConfig> = {}, seed: string | number = 1) => {
  const r = createGame(
    makeRules({ cols: 5, rows: 3, ...rules }),
    [PRESET_DECKS[0]!, PRESET_DECKS[1]!],
    seed,
  );
  if (Result.isFailure(r)) throw new Error(r.failure.message);
  return r.success;
};

type Placement = {
  x: number;
  y: number;
  def: string;
  face?: "up" | "down";
  reversed?: boolean;
  spent?: boolean;
  ward?: boolean;
  sigils?: number;
  owner?: Seat;
};

let counter = 0;

/** Empty both mats and hands, then place cards. Returns the state and the ids in order. */
export const setup = (
  mats: { 0?: Placement[]; 1?: Placement[] },
  opts: { rules?: Partial<RulesConfig>; hand?: string[]; deck?: string[]; foeHand?: string[] } = {},
) => {
  const base = newGame(opts.rules);
  const cards: Record<string, { def: string; owner: Seat }> = {};
  const ids: string[] = [];
  const fresh = (def: string, owner: Seat) => {
    const id = `t${counter++}`;
    cards[id] = { def, owner };
    return id;
  };
  const mat = (seat: Seat) => {
    const out: (Slot | null)[] = Array.from(
      { length: base.config.cols * base.config.rows },
      () => null,
    );
    for (const p of mats[seat] ?? []) {
      const owner = p.owner ?? seat;
      const id = fresh(p.def, owner);
      ids.push(id);
      out[p.y * base.config.cols + p.x] = {
        id,
        def: p.def,
        owner,
        face: p.face ?? "up",
        reversed: p.reversed ?? false,
        spent: p.spent ?? false,
        ward: p.ward ?? false,
        sigils: p.sigils ?? 0,
      };
    }
    return out;
  };
  const m0 = mat(0);
  const m1 = mat(1);
  const hand = (opts.hand ?? []).map((d) => fresh(d, 0));
  const deck = (opts.deck ?? []).map((d) => fresh(d, 0));
  const foeHand = (opts.foeHand ?? []).map((d) => fresh(d, 1));
  const state: GameState = {
    ...base,
    cards,
    mats: [m0, m1],
    players: [
      { ...base.players[0], hand, deck, void: [], plays: 1 },
      { ...base.players[1], hand: foeHand, deck: [], void: [] },
    ],
    pending: null,
    winner: null,
  };
  return { state, ids, hand, deck, foeHand };
};

/** Apply a sequence of actions, failing loudly on any error. */
export const run = (state: GameState, seat: Seat, ...actions: Action[]) => {
  let s = state;
  const events: GameEvent[] = [];
  for (const a of actions) {
    const r = applyAction(s, seat, a);
    if (Result.isFailure(r)) throw new Error(`${JSON.stringify(a)}: ${r.failure.message}`);
    s = r.success.state;
    events.push(...r.success.events);
  }
  return { state: s, events };
};

export const errorOf = (state: GameState, seat: Seat, action: Action) => {
  const r = applyAction(state, seat, action);
  return Result.isFailure(r) ? r.failure.code : null;
};
