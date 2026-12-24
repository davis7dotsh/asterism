import {
  Action,
  ActionError,
  DefId,
  GameEvent,
  PlayerView,
  RulesConfig,
  Seat,
} from "@asterism/game";
import { Schema } from "effect";

// ---------------------------------------------------------------------------
// Protocol version
// ---------------------------------------------------------------------------

/**
 * Bumped on every wire-incompatible change. Clients send theirs in `hello` before anything
 * else and compare it with the server's; a mismatch is the `Outdated` room error.
 * 1: before the handshake existed. 2: private decks (`SeatInfo.greatWork`/`deckSize`).
 * 3: resonance, offerings, redraws, echoes, recovery, chosen discards, the `idle` skip.
 */
export const PROTOCOL_VERSION = 3;

/** `hello` payload and reply. Never change this shape: every version must be able to read it. */
export const Hello = Schema.Struct({ protocol: Schema.Int });
export type Hello = typeof Hello.Type;

// ---------------------------------------------------------------------------
// Rooms, seats, decks
// ---------------------------------------------------------------------------

/** Unambiguous room code alphabet (no 0/O, 1/I/L). */
export const ROOM_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const ROOM_CODE_LENGTH = 5;

/** 5 chars from `ROOM_CODE_ALPHABET`. Clients may send lower case; servers upper-case it. */
export const RoomCode = Schema.String.check(Schema.isMaxLength(12));
export type RoomCode = typeof RoomCode.Type;

/** Secret seat token. Keep it in localStorage; it is the only proof of a seat. */
export const SeatToken = Schema.String.check(Schema.isMaxLength(128));
export type SeatToken = typeof SeatToken.Type;

export const PlayerName = Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(32));

/** A preset deck by id (`PRESET_DECKS[i].id`), optionally with its Great Work swapped. */
export const PresetDeckChoice = Schema.Struct({
  preset: Schema.String,
  greatWork: Schema.optionalKey(DefId),
});
export type PresetDeckChoice = typeof PresetDeckChoice.Type;

/**
 * A full custom list: a Great Work plus `DECK_SIZE` (24) card ids, singleton by id
 * (a lesser name may appear once per suit). Validated with the engine's `validateDeck`.
 */
export const CustomDeckChoice = Schema.Struct({
  custom: Schema.Struct({
    greatWork: DefId,
    cards: Schema.Array(DefId).check(Schema.isMaxLength(64)),
  }),
});
export type CustomDeckChoice = typeof CustomDeckChoice.Type;

/** What a seat submits. Private: only that seat ever sees it again (`SeatInfo.deck`). */
export const DeckChoice = Schema.Union([PresetDeckChoice, CustomDeckChoice]);
export type DeckChoice = typeof DeckChoice.Type;

/** Any subset of `RulesConfig`; missing keys use `DEFAULT_RULES`. */
export const RulesOverrides = RulesConfig.mapFields((fields) => ({
  cols: Schema.optionalKey(fields.cols),
  rows: Schema.optionalKey(fields.rows),
  openingHand: Schema.optionalKey(fields.openingHand),
  firstPlayerDraws: Schema.optionalKey(fields.firstPlayerDraws),
  flipCost: Schema.optionalKey(fields.flipCost),
  reversed: Schema.optionalKey(fields.reversed),
  resolution: Schema.optionalKey(fields.resolution),
  pathLength: Schema.optionalKey(fields.pathLength),
  fullMat: Schema.optionalKey(fields.fullMat),
  hexPlay: Schema.optionalKey(fields.hexPlay),
  turnLimit: Schema.optionalKey(fields.turnLimit),
  // These have a decoding default for old saves. Here a missing key must stay missing, so the
  // server fills in today's rules.
  sigilCap: Schema.optionalKey(Schema.Int),
  resonance: Schema.optionalKey(Schema.Int),
  soloInvokes: Schema.optionalKey(Schema.Int),
  handLimit: Schema.optionalKey(Schema.Int),
  mulligan: Schema.optionalKey(Schema.Boolean),
  offering: Schema.optionalKey(Schema.Boolean),
}));
export type RulesOverrides = typeof RulesOverrides.Type;

/** Your relation to a room: a seat, or a spectator who sees only public info. */
export const Role = Schema.Union([Seat, Schema.Literal("spectator")]);
export type Role = typeof Role.Type;

/**
 * A seat as one recipient sees it. Everyone sees the Great Work (it is revealed at the start),
 * the deck size and readiness. `deck` (the preset id or custom list) is present only on your
 * own seat; the other seat and spectators never receive it.
 */
export const SeatInfo = Schema.Struct({
  name: Schema.String,
  ready: Schema.Boolean,
  greatWork: DefId,
  deckSize: Schema.Int,
  deck: Schema.optionalKey(DeckChoice),
});
export type SeatInfo = typeof SeatInfo.Type;

/**
 * Room state as one recipient sees it (see `SeatInfo`: your own deck choice is included). `status`: `lobby` before the first game, `playing`, `over` after a game
 * (ready up again for a rematch). `game` counts games played in this room, from 0.
 */
export const Lobby = Schema.Struct({
  code: RoomCode,
  status: Schema.Literals(["lobby", "playing", "over"]),
  rules: RulesConfig,
  seats: Schema.Tuple([Schema.NullOr(SeatInfo), Schema.NullOr(SeatInfo)]),
  game: Schema.Int,
});
export type Lobby = typeof Lobby.Type;

/** Who has at least one live connection. Not versioned: presence is advisory. */
export const Presence = Schema.Struct({
  seats: Schema.Tuple([Schema.Boolean, Schema.Boolean]),
  spectators: Schema.Int,
});
export type Presence = typeof Presence.Type;

// ---------------------------------------------------------------------------
// Sync messages
// ---------------------------------------------------------------------------

/** RFC 6902 subset produced by `JsonPatch.get` from `effect`. Paths are JSON Pointers into `PlayerView`. */
export const PatchOp = Schema.Union([
  Schema.Struct({ op: Schema.Literal("add"), path: Schema.String, value: Schema.Json }),
  Schema.Struct({ op: Schema.Literal("remove"), path: Schema.String }),
  Schema.Struct({ op: Schema.Literal("replace"), path: Schema.String, value: Schema.Json }),
]);
export type PatchOp = typeof PatchOp.Type;

/**
 * Full state for one recipient. `view` is null before the first game starts. `events` are
 * the redacted events of the current game you missed (after `since` when resuming), or the
 * most recent ones on a fresh subscribe, so a log can be rebuilt.
 */
export const Snapshot = Schema.TaggedStruct("Snapshot", {
  version: Schema.Int,
  role: Role,
  lobby: Lobby,
  presence: Presence,
  view: Schema.NullOr(PlayerView),
  events: Schema.Array(GameEvent),
});
export type Snapshot = typeof Snapshot.Type;

/**
 * Changes from version `from` to `version` (usually `from + 1`; several versions may be
 * batched). Apply only if your version equals `from`, else resubscribe for a snapshot.
 * `patch` turns your previous `view` into the new one; `lobby` is present only when it
 * changed; `view: null` style resets never come as patches: a new game sends a `Snapshot`.
 */
export const Update = Schema.TaggedStruct("Update", {
  from: Schema.Int,
  version: Schema.Int,
  events: Schema.Array(GameEvent),
  patch: Schema.Array(PatchOp),
  lobby: Schema.optionalKey(Lobby),
});
export type Update = typeof Update.Type;

export const PresenceChanged = Schema.TaggedStruct("Presence", { presence: Presence });
export type PresenceChanged = typeof PresenceChanged.Type;

/** A tiny unversioned reaction from a seat. */
export const EMOTES = ["hello", "nice", "hmm", "oops", "gg"] as const;
export const Emote = Schema.Literals(EMOTES);
export type Emote = typeof Emote.Type;
export const EmoteSent = Schema.TaggedStruct("Emote", { seat: Seat, emote: Emote });
export type EmoteSent = typeof EmoteSent.Type;

/** Messages on the `subscribe` stream. The first is always a `Snapshot`. */
export const RoomMessage = Schema.Union([Snapshot, Update, PresenceChanged, EmoteSent]);
export type RoomMessage = typeof RoomMessage.Type;

// ---------------------------------------------------------------------------
// Errors (all returned as values)
// ---------------------------------------------------------------------------

export const RoomErrorCode = Schema.Literals([
  "NotFound",
  "BadToken",
  "RoomFull",
  "NotInLobby",
  "NotPlaying",
  "NotCreator",
  "BadDeck",
  "BadRules",
  "NotReady",
  "StaleVersion",
  "RateLimited",
  "Unavailable",
  "Outdated",
]);
export type RoomErrorCode = typeof RoomErrorCode.Type;

/** Anything about the room rather than the game rules. */
export const RoomError = Schema.TaggedStruct("RoomError", {
  code: RoomErrorCode,
  message: Schema.String,
});
export type RoomError = typeof RoomError.Type;

export const roomError = (code: RoomErrorCode, message: string): RoomError => ({
  _tag: "RoomError",
  code,
  message,
});

/** `act` fails with the engine's `ActionError` or a `RoomError`. */
export const ActError = Schema.Union([ActionError, RoomError]);
export type ActError = typeof ActError.Type;

// ---------------------------------------------------------------------------
// Payloads
// ---------------------------------------------------------------------------

export const SeatAuth = { code: RoomCode, token: SeatToken };

export const Joined = Schema.Struct({ code: RoomCode, token: SeatToken, seat: Seat });
export type Joined = typeof Joined.Type;

export const Acted = Schema.Struct({ version: Schema.Int });
export type Acted = typeof Acted.Type;

export { Action, ActionError };
