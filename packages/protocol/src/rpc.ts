import { Rpc, RpcGroup } from "effect/rpc";
import { Schema } from "effect";
import {
  Action,
  ActError,
  Acted,
  DeckChoice,
  Emote,
  Hello,
  Joined,
  PlayerName,
  RoomCode,
  RoomError,
  RoomMessage,
  RulesOverrides,
  SeatAuth,
  SeatToken,
  Snapshot,
} from "./schema.ts";

/**
 * Version handshake: send your `PROTOCOL_VERSION`, get the server's. Clients call it first
 * on every (re)connect and stop with `Outdated` when they differ. Its shape never changes,
 * and it never fails, so any two versions can always complete it.
 */
export const SayHello = Rpc.make("hello", { payload: Hello, success: Hello });

/** Create a room and take seat 0 (the creator, who may change the rules). */
export const CreateRoom = Rpc.make("createRoom", {
  payload: { name: PlayerName, deck: DeckChoice, rules: Schema.optionalKey(RulesOverrides) },
  success: Joined,
  error: RoomError,
});

/** Take seat 1 of a room. */
export const JoinRoom = Rpc.make("joinRoom", {
  payload: { code: RoomCode, name: PlayerName, deck: DeckChoice },
  success: Joined,
  error: RoomError,
});

/** Change your deck between games. Clears your ready flag. */
export const SetDeck = Rpc.make("setDeck", {
  payload: { ...SeatAuth, deck: DeckChoice },
  success: Acted,
  error: RoomError,
});

/** Creator only, between games. Replaces all overrides (missing keys use defaults). Clears both ready flags. */
export const SetRules = Rpc.make("setRules", {
  payload: { ...SeatAuth, rules: RulesOverrides },
  success: Acted,
  error: RoomError,
});

/** Ready up (or not). When both seats are ready a game starts; after a game this is the rematch. */
export const SetReady = Rpc.make("setReady", {
  payload: { ...SeatAuth, ready: Schema.Boolean },
  success: Acted,
  error: RoomError,
});

/** One game action. With `expectedVersion`, fails with `StaleVersion` if the room moved on. */
export const Act = Rpc.make("act", {
  payload: { ...SeatAuth, action: Action, expectedVersion: Schema.optionalKey(Schema.Int) },
  success: Acted,
  error: ActError,
});

/** One-shot snapshot. No token: spectator view. `since`: events after that version only. */
export const GetSnapshot = Rpc.make("snapshot", {
  payload: {
    code: RoomCode,
    token: Schema.optionalKey(SeatToken),
    since: Schema.optionalKey(Schema.Int),
  },
  success: Snapshot,
  error: RoomError,
});

/**
 * Live room stream. First message is a `Snapshot`, then `Update`s, `Presence` and `Emote`.
 * Pass `since` (your last version) when resuming: you get a snapshot plus the events you missed.
 */
export const Subscribe = Rpc.make("subscribe", {
  payload: {
    code: RoomCode,
    token: Schema.optionalKey(SeatToken),
    since: Schema.optionalKey(Schema.Int),
  },
  success: RoomMessage,
  error: RoomError,
  stream: true,
});

/** Send a tiny reaction to everyone in the room. */
export const SendEmote = Rpc.make("emote", {
  payload: { ...SeatAuth, emote: Emote },
  error: RoomError,
});

export class AsterismRpcs extends RpcGroup.make(
  SayHello,
  CreateRoom,
  JoinRoom,
  SetDeck,
  SetRules,
  SetReady,
  Act,
  GetSnapshot,
  Subscribe,
  SendEmote,
) {}
