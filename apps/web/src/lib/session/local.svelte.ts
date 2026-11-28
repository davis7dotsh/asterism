import { Result } from "effect";
import {
  type Action,
  type GameEvent,
  type GameState,
  type Seat,
  actingSeat,
  applyAction,
  createGame,
  eventsFor,
  heuristicBot,
  legalActions,
  other,
  viewFor,
} from "@asterism/game";
import { Option } from "effect";
import { type PracticeSetup, decodeSavedPractice } from "../setup.ts";
import type { Batch, GameSession } from "./types.ts";

const STORE = "asterism:practice";
/** Pause between bot actions so each one can be followed. */
const BOT_DELAY = 650;

const newSeed = () => Math.random().toString(36).slice(2, 10);

/** The practice game left in this browser, if any. */
export const loadPractice = () => {
  const raw = localStorage.getItem(STORE);
  if (!raw) return null;
  return Option.getOrNull(decodeSavedPractice(raw));
};

export const clearPractice = () => localStorage.removeItem(STORE);

/** A whole game running in the page against the heuristic bot. */
export class LocalSession implements GameSession {
  readonly connection = "local" as const;
  readonly rematchPending = false;
  readonly setup: PracticeSetup;
  readonly seat: Seat;
  error = $state<string | null>(null);
  #state = $state.raw<GameState | null>(null);
  #history: GameEvent[] = [];
  #listeners = new Set<(b: Batch) => void>();
  #timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    setup: PracticeSetup,
    resume: GameState | null = null,
    history: ReadonlyArray<GameEvent> = [],
  ) {
    this.setup = setup;
    this.seat = setup.seat;
    this.#state = resume ?? this.#fresh();
    this.#history = resume ? [...history] : [];
    this.#save();
    this.#scheduleBot();
  }

  get view() {
    return this.#state ? viewFor(this.#state, this.seat) : null;
  }

  get seats() {
    const human = { name: this.setup.name, present: true, bot: false };
    const bot = { name: "Bot", present: true, bot: true };
    return this.seat === 0 ? ([human, bot] as const) : ([bot, human] as const);
  }

  #fresh() {
    const r = createGame(this.setup.rules, this.setup.decks, newSeed());
    if (Result.isFailure(r)) {
      this.error = r.failure.message;
      return null;
    }
    return r.success;
  }

  #save() {
    if (this.#state)
      localStorage.setItem(
        STORE,
        JSON.stringify({ setup: this.setup, state: this.#state, history: this.#history }),
      );
  }

  #emit(batch: Batch) {
    for (const fn of this.#listeners) fn(batch);
  }

  #apply(seat: Seat, action: Action) {
    const state = this.#state;
    if (!state) return;
    const r = applyAction(state, seat, action);
    if (Result.isFailure(r)) {
      this.error = r.failure.message;
      return;
    }
    this.error = null;
    this.#state = r.success.state;
    const events = eventsFor(r.success.events, this.seat);
    this.#history.push(...events);
    this.#save();
    this.#emit({ view: viewFor(r.success.state, this.seat), events, resync: false });
  }

  #scheduleBot() {
    if (this.#timer) return;
    const state = this.#state;
    if (!state || actingSeat(state) !== other(this.seat)) return;
    this.#timer = setTimeout(() => {
      this.#timer = null;
      const s = this.#state;
      const bot = other(this.seat);
      if (!s || actingSeat(s) !== bot) return;
      const legal = legalActions(s, bot);
      if (legal.length === 0) return;
      this.#apply(bot, heuristicBot(viewFor(s, bot), legal, s.rng ^ s.turn));
      this.#scheduleBot();
    }, BOT_DELAY);
  }

  act(action: Action) {
    this.#apply(this.seat, action);
    this.#scheduleBot();
    return Promise.resolve();
  }

  subscribe(fn: (b: Batch) => void) {
    this.#listeners.add(fn);
    const view = this.view;
    if (view) fn({ view, events: [], resync: true, history: this.#history });
    return () => {
      this.#listeners.delete(fn);
    };
  }

  rematch() {
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
    this.#state = this.#fresh();
    this.#history = [];
    this.#save();
    const view = this.view;
    if (view) this.#emit({ view, events: [], resync: true, history: [] });
    this.#scheduleBot();
  }

  dispose() {
    if (this.#timer) clearTimeout(this.#timer);
    this.#listeners.clear();
  }
}
