import { goto } from "$app/navigation";
import { Option, Result } from "effect";
import {
  type Action,
  type BotLevel,
  type GameEvent,
  type GameState,
  type Seat,
  actingSeat,
  applyAction,
  createGame,
  eventsFor,
  other,
  viewFor,
} from "@asterism/game";
import { settings } from "#lib/game/settings.svelte.ts";
import { type PracticeSetup, decodeSavedPractice } from "../setup.ts";
import { createThinker } from "./thinker.ts";
import type { Batch, GameSession } from "./types.ts";

const STORE = "asterism:practice";
/** The breath the bot takes before it acts, once the table has shown the last thing. */
const BREATH = { move: 500, choice: 350, end: 700 } as const;
/** In a long turn each breath is a little shorter than the last, down to half. */
const quicker = (moves: number) => Math.max(0.5, 0.88 ** moves);

const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, Math.max(0, ms)));

const newSeed = () => Math.random().toString(36).slice(2, 10);

/** The practice game left in this browser, if any. */
export const loadPractice = () => {
  const raw = localStorage.getItem(STORE);
  if (!raw) return null;
  return Option.getOrNull(decodeSavedPractice(raw));
};

export const clearPractice = () => localStorage.removeItem(STORE);

/** Where a move can be taken back to. */
type Mark = { readonly state: GameState; readonly history: number; readonly action: Action };

/** A whole game running in the page against a bot. */
export class LocalSession implements GameSession {
  readonly connection = "local" as const;
  readonly rematchPending = false;
  readonly setup: PracticeSetup;
  readonly seat: Seat;
  error = $state<string | null>(null);
  #state = $state.raw<GameState | null>(null);
  #history: GameEvent[] = [];
  #listeners = new Set<(b: Batch) => Promise<void> | void>();
  /** Your plays and flips since anything was revealed, drawn or invoked. */
  #marks = $state.raw<ReadonlyArray<Mark>>([]);
  /** Settles when the table has shown everything so far. */
  #shown: Promise<unknown> = Promise.resolve();
  /** Changes whenever what the bot is thinking about is no longer the game. */
  #round = 0;
  #thinker = createThinker();
  #hurried = false;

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
    void this.#runBot();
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
    this.#shown = Promise.all([...this.#listeners].map(async (fn) => fn(batch)));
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
    // Only what told you nothing can be taken back: no draw, no reveal, no planted card uncovered.
    const plain = events.length === 1 && (action.type === "play" || action.type === "flip");
    this.#marks =
      plain && seat === this.seat && r.success.state.winner === null
        ? [...this.#marks, { state, history: this.#history.length, action }]
        : [];
    this.#history.push(...events);
    this.#save();
    this.#emit({ view: viewFor(r.success.state, this.seat), events, resync: false });
  }

  get level(): BotLevel {
    return this.setup.level ?? "steady";
  }

  /** The bot acts until it is your turn: each move once you have seen the one before. */
  async #runBot() {
    const round = ++this.#round;
    const bot = other(this.seat);
    let moves = 0;
    while (this.#state && actingSeat(this.#state) === bot) {
      const s = this.#state;
      const thought = this.#thinker.think(viewFor(s, bot), this.level, s.rng ^ s.turn);
      await this.#shown;
      const seen = performance.now();
      const action = await thought;
      if (round !== this.#round) return;
      const breath =
        action?.type === "endTurn" ? BREATH.end : s.pending ? BREATH.choice : BREATH.move;
      const wait = breath * quicker(moves++) * settings.pace * (this.#hurried ? 0.3 : 1);
      await pause(wait - (performance.now() - seen));
      if (round !== this.#round || !action) return;
      this.#apply(bot, action);
    }
  }

  hurry(on: boolean) {
    this.#hurried = on;
  }

  act(action: Action) {
    this.#apply(this.seat, action);
    void this.#runBot();
    return Promise.resolve();
  }

  get undoable() {
    return this.#marks.at(-1)?.action ?? null;
  }

  undo() {
    const mark = this.#marks.at(-1);
    if (!mark) return;
    this.#marks = this.#marks.slice(0, -1);
    this.#state = mark.state;
    this.#history = this.#history.slice(0, mark.history);
    this.#resync();
  }

  hint() {
    const s = this.#state;
    return s && actingSeat(s) === this.seat
      ? this.#thinker.think(viewFor(s, this.seat), "sharp", s.rng ^ s.turn)
      : Promise.resolve(null);
  }

  /** Show the game as it stands, animating nothing. */
  #resync() {
    this.error = null;
    this.#save();
    const view = this.view;
    if (view) this.#emit({ view, events: [], resync: true, history: this.#history });
  }

  subscribe(fn: (b: Batch) => Promise<void> | void) {
    this.#listeners.add(fn);
    const view = this.view;
    if (view) void fn({ view, events: [], resync: true, history: this.#history });
    return () => {
      this.#listeners.delete(fn);
    };
  }

  rematch() {
    this.#state = this.#fresh();
    this.#history = [];
    this.#marks = [];
    this.#resync();
    void this.#runBot();
  }

  /** Back to the lobby with the practice choices open. */
  changeSetup = () => void goto("/?practice");

  dispose() {
    this.#round++;
    this.#thinker.stop();
    this.#listeners.clear();
  }
}
