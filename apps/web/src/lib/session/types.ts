import type { Action, GameEvent, PlayerView, Seat } from "@asterism/game";

/** Calm, user-facing connection state. `local` never changes. */
export type Connection = "local" | "connecting" | "online" | "reconnecting" | "offline";

/**
 * One step of server truth. `events` are what happened since the previous batch, in order.
 * `resync` marks a full snapshot after a gap or reconnect: show it, animate nothing.
 */
export type Batch = {
  readonly view: PlayerView;
  readonly events: ReadonlyArray<GameEvent>;
  readonly resync: boolean;
  /** With a resync: the game's events so far, to rebuild the log. */
  readonly history?: ReadonlyArray<GameEvent>;
};

export type SeatInfo = {
  readonly name: string;
  readonly present: boolean;
  readonly bot: boolean;
};

/**
 * What the board needs from a game, wherever it runs. Implemented in the page
 * (practice vs bot) and over the wire (rooms).
 */
export interface GameSession {
  /** Your seat, or null when spectating. */
  readonly seat: Seat | null;
  /** Latest truth. Null until the first snapshot arrives. */
  readonly view: PlayerView | null;
  readonly seats: readonly [SeatInfo, SeatInfo];
  readonly connection: Connection;
  /** Last rejected action or transport problem, as a short line. */
  readonly error: string | null;
  /** Send an action; settles when the server has answered. Errors come back through `error`, never as throws. */
  act(action: Action): Promise<void>;
  /**
   * Receive every batch from now on, starting with a resync of the current view. A listener may
   * return a promise that settles once it has shown the batch: a bot waits for it before moving on.
   */
  subscribe(fn: (batch: Batch) => Promise<void> | void): () => void;
  /** Whoever watches is in a hurry: a bot that takes its time takes less of it. */
  hurry?(on: boolean): void;
  /** Start a fresh game with the same setup, once the current one is over. */
  rematch(): void;
  /** You asked for a rematch and are waiting on the other player. */
  readonly rematchPending: boolean;
  /** After a game: go back to the deck and rules before the next one. */
  readonly changeSetup?: () => void;
  /** Your last move, while it can still be taken back (practice only). */
  readonly undoable?: Action | null;
  undo?(): void;
  /** False: a turn with nothing left in it waits instead of ending itself (the lessons). */
  readonly autoEnd?: boolean;
  /** What starting over is called here, when it is not a rematch. */
  readonly rematchLabel?: string;
  /** What a good player would do now (practice only). */
  hint?(): Promise<Action | null>;
}
