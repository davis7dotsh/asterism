import { Result } from "effect";
import {
  type Action,
  type PlayerView,
  type RulesConfig,
  type Seat,
  applyAction,
  eventsFor,
  stateFromView,
  viewFor,
} from "@asterism/game";
import {
  type ConnectionStatus,
  type DeckChoice,
  type RoomState,
  type Watch,
  normalizeCode,
  tokenFromHash,
  tokenKey,
} from "@asterism/protocol";
import { getClient } from "#lib/realtime.ts";
import { rulesDiff } from "#lib/rules.ts";
import type { Batch, Connection, GameSession } from "./types.ts";

const CONNECTION: Record<ConnectionStatus, Connection> = {
  connecting: "connecting",
  live: "online",
  reconnecting: "reconnecting",
  stopped: "offline",
};

/** Take a `#token=` handed over in the URL, remember it, and clean the address bar. */
export const adoptToken = (code: string) => {
  const fromHash = tokenFromHash(location.hash);
  if (fromHash) {
    localStorage.setItem(tokenKey(code), fromHash);
    history.replaceState(history.state, "", location.pathname + location.search);
  }
  return fromHash ?? localStorage.getItem(tokenKey(code));
};

/**
 * A lobby setting this seat is changing (rules, deck, ready). The pick shows at once; writes
 * go one at a time and each sends the latest pick, so a quick second change is never lost
 * to a write based on an older server echo. Once the server has confirmed every write, its
 * own state shows again.
 */
class Desired<T> {
  value = $state.raw<T | null>(null);
  #next: T | null = null;
  #busy = false;
  #until = 0;
  #draining: Promise<void> = Promise.resolve();
  readonly #write: (v: T) => Promise<number | null>;
  readonly #version: () => number;

  constructor(write: (v: T) => Promise<number | null>, version: () => number) {
    this.#write = write;
    this.#version = version;
  }

  set(v: T) {
    this.value = v;
    this.#next = v;
    if (!this.#busy) this.#draining = this.#drain();
  }

  /** Resolves once every write made so far has been answered by the server. */
  idle = () => this.#draining;

  async #drain() {
    if (this.#busy) return;
    this.#busy = true;
    while (this.#next !== null) {
      const v = this.#next;
      this.#next = null;
      const version = await this.#write(v);
      // Rejected: drop the pick and show what the server has.
      if (version === null) {
        this.#next = null;
        this.#until = 0;
        this.value = null;
        break;
      }
      this.#until = Math.max(this.#until, version);
    }
    this.#busy = false;
    this.settle(this.#version());
  }

  /** The room reached `version`: once every write is in, stop overriding the server. */
  settle(version: number) {
    if (!this.#busy && this.#next === null && version >= this.#until) this.value = null;
  }
}

/**
 * One room on the server: lobby, presence and the game. Keeps a `RoomState` in sync
 * (the protocol client resumes by version after drops) and exposes the game as a
 * `GameSession` for the board.
 */
export class Room implements GameSession {
  readonly code: string;
  token = $state<string | null>(null);
  state = $state.raw<RoomState | null>(null);
  connection = $state<Connection>("connecting");
  error = $state<string | null>(null);
  /** After a game, the seat went back to the deck and rules screen. Closes on a new game. */
  setupOpen = $state(false);
  /** A permanent problem (unknown room, bad token). */
  fatal = $state<string | null>(null);
  /** The server speaks a newer protocol: this page must be refreshed. */
  outdated = $state(false);
  /** Optimistic view shown until the server confirms. */
  #predicted = $state.raw<PlayerView | null>(null);
  /** The card of a predicted play already shown: the server's own word of it is not shown twice. */
  #told: string | null = null;
  #watch: Watch | null = null;
  #listeners = new Set<(b: Batch) => void>();

  constructor(code: string, token: string | null) {
    this.code = normalizeCode(code);
    this.token = token;
    this.#start();
  }

  #start() {
    this.#watch?.stop();
    this.#watch = getClient().watch(
      { code: this.code, token: this.token ?? undefined },
      {
        onState: (state, msg) => {
          const prev = this.state;
          this.state = state;
          this.#rules.settle(state.version);
          this.#deck.settle(state.version);
          this.#ready.settle(state.version);
          // Any new version makes an old rejection stale: never carry it into the next turn.
          if (prev && state.version !== prev.version) this.error = null;
          if (prev && state.lobby.game !== prev.lobby.game) this.setupOpen = false;
          if (!state.view) return;
          if (msg._tag === "Snapshot") {
            this.#predicted = null;
            this.#told = null;
            this.#emit({ view: state.view, events: [], resync: true, history: state.log });
          } else if (msg._tag === "Update" && (prev?.view !== state.view || msg.events.length)) {
            const told = this.#told;
            this.#predicted = null;
            this.#told = null;
            const from = msg.events.findIndex((e) => e.type === "played" && e.card === told);
            // The play, and a card it was played over, were shown when it was predicted.
            this.#emit({ view: state.view, events: msg.events.slice(from + 1), resync: false });
          }
        },
        onStatus: (s) => (this.connection = CONNECTION[s]),
        onError: (e) => {
          this.fatal = e.message;
          if (e.code === "Outdated") this.outdated = true;
          if (e.code === "BadToken" && this.token) {
            localStorage.removeItem(tokenKey(this.code));
            this.token = null;
            this.fatal = null;
            this.#start();
          }
        },
      },
    );
  }

  #emit(b: Batch) {
    for (const fn of this.#listeners) fn(b);
  }

  stop() {
    this.#watch?.stop();
    this.#listeners.clear();
  }

  // -------------------------------------------------------------------------
  // GameSession
  // -------------------------------------------------------------------------

  get seat(): Seat | null {
    const role = this.state?.role;
    return role === 0 || role === 1 ? role : null;
  }

  get view() {
    return this.#predicted ?? this.state?.view ?? null;
  }

  get seats() {
    const s = this.state;
    const info = (i: Seat) => ({
      name: s?.lobby.seats[i]?.name ?? "",
      present: s?.presence.seats[i] ?? false,
      bot: false,
    });
    return [info(0), info(1)] as const;
  }

  get rematchPending() {
    const s = this.state;
    const me = this.seat;
    return s?.lobby.status === "over" && me !== null && this.ready;
  }

  subscribe(fn: (b: Batch) => void) {
    this.#listeners.add(fn);
    const s = this.state;
    if (s?.view) fn({ view: s.view, events: [], resync: true, history: s.log });
    return () => {
      this.#listeners.delete(fn);
    };
  }

  /** Highest version the server has acknowledged for our own actions. */
  #acked = 0;

  async act(action: Action) {
    const token = this.token;
    const view = this.view;
    const seat = this.seat;
    if (!token || !view || seat === null) return;
    // Plays reveal nothing and draw nothing, so predict them and show the card at once.
    if (action.type === "play") {
      const r = applyAction(stateFromView(view), seat, action);
      if (Result.isSuccess(r)) {
        const predicted = viewFor(r.success.state, seat);
        this.#predicted = predicted;
        this.#told = action.card;
        const events = eventsFor(r.success.events, seat);
        this.#emit({ view: predicted, events, resync: false });
      }
    }
    // The version this decision was made on: a stale click is rejected, never applied elsewhere.
    const expectedVersion = this.state ? Math.max(this.state.version, this.#acked) : undefined;
    await getClient()
      .act({
        code: this.code,
        token,
        action,
        ...(expectedVersion !== undefined ? { expectedVersion } : {}),
      })
      .then((r) => {
        if (Result.isSuccess(r)) {
          this.#acked = Math.max(this.#acked, r.success.version);
          this.error = null;
          return;
        }
        if (r.failure._tag === "RoomError" && r.failure.code === "Outdated") this.outdated = true;
        this.error =
          r.failure._tag === "RoomError" && r.failure.code === "StaleVersion"
            ? null
            : r.failure.message;
        // Roll back anything predicted.
        if (this.#predicted && this.state?.view) {
          this.#predicted = null;
          this.#told = null;
          const { view, log } = this.state;
          this.#emit({ view, events: [], resync: true, history: log });
        }
      });
  }

  rematch() {
    this.setReady(true);
  }

  changeSetup = () => {
    this.setupOpen = true;
  };

  // -------------------------------------------------------------------------
  // Lobby
  // -------------------------------------------------------------------------

  /** One lobby write: the version it made, or null (and the reason shown) when refused. */
  async #lobby<E extends { readonly message: string; readonly code?: string }>(
    p: Promise<Result.Result<{ readonly version: number }, E>>,
  ) {
    const r = await p;
    this.error = Result.isFailure(r) ? r.failure.message : null;
    if (Result.isFailure(r) && r.failure.code === "Outdated") this.outdated = true;
    return Result.isSuccess(r) ? r.success.version : null;
  }

  #token = (write: (token: string) => Promise<number | null>) => {
    const token = this.token;
    return token ? write(token) : Promise.resolve(null);
  };

  #version = () => this.state?.version ?? 0;

  #rules = new Desired<RulesConfig>(
    (rules) =>
      this.#token((token) =>
        this.#lobby(getClient().setRules({ code: this.code, token, rules: rulesDiff(rules) })),
      ),
    this.#version,
  );
  #deck = new Desired<DeckChoice>(
    (deck) =>
      this.#token((token) => this.#lobby(getClient().setDeck({ code: this.code, token, deck }))),
    this.#version,
  );
  // Ready goes last: a deck or rules pick still on its way would otherwise be overtaken (the
  // game starting with the previous deck) or land afterwards and clear the ready flag.
  #ready: Desired<boolean> = new Desired<boolean>(
    (ready) =>
      Promise.all([this.#deck.idle(), this.#rules.idle()]).then(() =>
        // Withdrawn (or re-clicked) while it waited: never send the stale click.
        this.#ready.value !== null && this.#ready.value !== ready
          ? this.#version()
          : this.#token((token) =>
              this.#lobby(getClient().setReady({ code: this.code, token, ready })),
            ),
      ),
    this.#version,
  );

  /** The room's rules, with the host's pending pick shown at once. */
  get rules() {
    return this.#rules.value ?? this.state?.lobby.rules ?? null;
  }

  /** This seat's deck as submitted, or as just picked. */
  get deck() {
    const me = this.seat;
    return this.#deck.value ?? (me === null ? undefined : this.state?.lobby.seats[me]?.deck);
  }

  /** This seat's ready flag, or the one just clicked. */
  get ready() {
    const me = this.seat;
    return this.#ready.value ?? (me === null ? false : !!this.state?.lobby.seats[me]?.ready);
  }

  /** Take the empty seat. */
  async join(name: string, deck: DeckChoice) {
    const r = await getClient().joinRoom({ code: this.code, name, deck });
    if (Result.isFailure(r)) {
      this.error = r.failure.message;
      return false;
    }
    localStorage.setItem(tokenKey(this.code), r.success.token);
    this.token = r.success.token;
    this.error = null;
    this.#start();
    return true;
  }

  setDeck(deck: DeckChoice) {
    if (!this.token) return;
    this.#unready();
    this.#deck.set(deck);
  }

  /** Editing the setup withdraws a Ready, sent or not: ready always means "this setup". */
  #unready() {
    if (this.ready) this.#ready.set(false);
  }

  setReady(ready: boolean) {
    if (this.token) this.#ready.set(ready);
  }

  /** The host's full desired rules; build them from `rules`, which includes pending picks. */
  setRules(rules: RulesConfig) {
    if (!this.token) return;
    this.#unready();
    this.#rules.set(rules);
  }
}
