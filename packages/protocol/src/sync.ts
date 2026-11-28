import type { GameEvent, PlayerView } from "@asterism/game";
import { JsonPatch } from "effect";
import type { Lobby, PatchOp, Presence, Role, RoomMessage } from "./schema.ts";

/** Everything a client knows about a room, rebuilt from the `subscribe` stream. */
export type RoomState = {
  readonly version: number;
  readonly role: Role;
  readonly lobby: Lobby;
  readonly presence: Presence;
  /** Null until the first game starts. */
  readonly view: PlayerView | null;
  /** Redacted events of the current game, oldest first (capped at `LOG_LIMIT`). */
  readonly log: ReadonlyArray<GameEvent>;
};

export const LOG_LIMIT = 300;

const capLog = (log: ReadonlyArray<GameEvent>) =>
  log.length > LOG_LIMIT ? log.slice(log.length - LOG_LIMIT) : log;

/**
 * Apply a JSON patch to a view. `PlayerView` is plain JSON, and the patch was computed by the
 * server from the same view, so the result is a `PlayerView` again.
 */
export const patchView = (view: PlayerView, patch: ReadonlyArray<PatchOp>): PlayerView =>
  JsonPatch.apply(patch, view) as PlayerView;

export type Applied =
  | {
      readonly _tag: "Applied";
      readonly state: RoomState;
      /** New events for animation (empty for presence/emotes). */
      readonly events: ReadonlyArray<GameEvent>;
    }
  /** The message cannot be applied to the current state: resubscribe for a fresh snapshot. */
  | { readonly _tag: "Gap"; readonly have: number | null; readonly got: number };

/**
 * Fold one stream message into the room state. Pure. A `Snapshot` always applies; an
 * `Update` applies only on top of `from`; anything else is a `Gap`.
 * A resumed snapshot (`resumed: true`) appends its events to the existing log of the same game.
 */
export const applyMessage = (
  state: RoomState | null,
  msg: RoomMessage,
  resumed = false,
): Applied => {
  switch (msg._tag) {
    case "Snapshot": {
      const sameGame = state !== null && state.lobby.game === msg.lobby.game;
      const log = resumed && sameGame ? capLog([...state.log, ...msg.events]) : msg.events;
      return {
        _tag: "Applied",
        state: {
          version: msg.version,
          role: msg.role,
          lobby: msg.lobby,
          presence: msg.presence,
          view: msg.view,
          log,
        },
        events: resumed && sameGame ? msg.events : [],
      };
    }
    case "Update": {
      if (state === null || state.version !== msg.from)
        return { _tag: "Gap", have: state?.version ?? null, got: msg.from };
      if (msg.patch.length > 0 && state.view === null)
        return { _tag: "Gap", have: state.version, got: msg.from };
      const view =
        state.view && msg.patch.length > 0 ? patchView(state.view, msg.patch) : state.view;
      return {
        _tag: "Applied",
        state: {
          ...state,
          version: msg.version,
          lobby: msg.lobby ?? state.lobby,
          view,
          log: capLog([...state.log, ...msg.events]),
        },
        events: msg.events,
      };
    }
    case "Presence":
      return state === null
        ? { _tag: "Gap", have: null, got: -1 }
        : { _tag: "Applied", state: { ...state, presence: msg.presence }, events: [] };
    case "Emote":
      return state === null
        ? { _tag: "Gap", have: null, got: -1 }
        : { _tag: "Applied", state, events: [] };
  }
};

/** Whose move the room is waiting on, from a seat's point of view. */
export const isMyMove = (state: RoomState) => {
  const v = state.view;
  if (!v || state.role === "spectator" || v.winner !== null || state.lobby.status !== "playing")
    return false;
  return v.prompt !== null || (v.waitingOn === null && v.active === state.role);
};
