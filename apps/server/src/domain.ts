/**
 * Pure room logic: rows, transitions, redaction and sync messages. No IO.
 */
import {
  type Action,
  type ActionError,
  GameEvent,
  GameState,
  type PlayerView,
  RulesConfig,
  Seat,
  type Slot,
  applyAction,
  createGame,
  eventsFor,
  makeRules,
  viewFor,
} from "@asterism/game";
import {
  DeckChoice,
  type Lobby,
  type PatchOp,
  type Presence,
  type Role,
  type RoomError,
  type RoomMessage,
  type RulesOverrides,
  type SeatInfo,
  type Snapshot,
  resolveDeck,
  roomError,
} from "@asterism/protocol";
import { JsonPatch, Result, Schema } from "effect";

// ---------------------------------------------------------------------------
// Storage rows (Schema so Postgres JSON is decoded, not trusted)
// ---------------------------------------------------------------------------

export const SeatRow = Schema.Struct({
  name: Schema.String,
  deck: DeckChoice,
  ready: Schema.Boolean,
  tokenHash: Schema.String,
});
export type SeatRow = typeof SeatRow.Type;

export const RoomStatus = Schema.Literals(["lobby", "playing", "over"]);

export const RoomRow = Schema.Struct({
  code: Schema.String,
  status: RoomStatus,
  rules: RulesConfig,
  seats: Schema.Tuple([Schema.NullOr(SeatRow), Schema.NullOr(SeatRow)]),
  game: Schema.Int,
  version: Schema.Int,
  state: Schema.NullOr(GameState),
});
export type RoomRow = typeof RoomRow.Type;

/** One entry per version: the append-only log (replays, debugging, resume). */
export const LogEntry = Schema.Struct({
  version: Schema.Int,
  game: Schema.Int,
  kind: Schema.Literals(["create", "lobby", "start", "action"]),
  seat: Schema.NullOr(Seat),
  /** The action (kind `action`) or lobby change payload, for replays. */
  action: Schema.NullOr(Schema.Json),
  /** Unredacted engine events. Never sent as is. */
  events: Schema.Array(GameEvent),
});
export type LogEntry = typeof LogEntry.Type;

/** What a transition produces: the next row and its log entry (version = row.version). */
export type Change<A> = { readonly room: RoomRow; readonly entry: LogEntry; readonly value: A };

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export const deckList = resolveDeck;

const LIMITS = {
  cols: [2, 8],
  rows: [2, 6],
  openingHand: [0, 10],
  turnLimit: [0, 200],
  sigilCap: [0, 20],
  resonance: [0, 20],
  soloInvokes: [0, 20],
  handLimit: [0, 40],
} as const;

export const rulesFrom = (overrides: RulesOverrides): Result.Result<RulesConfig, RoomError> => {
  const rules = makeRules(overrides);
  for (const key of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) {
    const [lo, hi] = LIMITS[key];
    const v = rules[key];
    if (v < lo || v > hi) return Result.fail(roomError("BadRules", `${key} must be ${lo}..${hi}`));
  }
  return Result.succeed(rules);
};

// ---------------------------------------------------------------------------
// Transitions (pure)
// ---------------------------------------------------------------------------

const next = <A>(
  room: RoomRow,
  patch: Partial<RoomRow>,
  entry: Pick<LogEntry, "kind" | "seat" | "action"> & { readonly events?: LogEntry["events"] },
  value: A,
): Change<A> => {
  const version = room.version + 1;
  const updated = { ...room, ...patch, version };
  return {
    room: updated,
    entry: {
      version,
      game: updated.game,
      kind: entry.kind,
      seat: entry.seat,
      action: entry.action,
      events: entry.events ?? [],
    },
    value,
  };
};

export const seatOf = (room: RoomRow, tokenHash: string): Seat | null =>
  room.seats[0]?.tokenHash === tokenHash ? 0 : room.seats[1]?.tokenHash === tokenHash ? 1 : null;

const withSeat = (room: RoomRow, seat: Seat, f: (s: SeatRow) => SeatRow) => {
  const seats: [SeatRow | null, SeatRow | null] = [room.seats[0], room.seats[1]];
  const current = seats[seat];
  if (current) seats[seat] = f(current);
  return seats;
};

export const newRoom = (
  code: string,
  rules: RulesConfig,
  creator: SeatRow,
): { room: RoomRow; entry: LogEntry } => ({
  room: { code, status: "lobby", rules, seats: [creator, null], game: 0, version: 1, state: null },
  entry: { version: 1, game: 0, kind: "create", seat: 0, action: null, events: [] },
});

export const join = (room: RoomRow, seat: SeatRow) =>
  room.seats[1] !== null
    ? Result.fail(
        roomError("RoomFull", "Both seats are taken; open the room without a token to spectate"),
      )
    : Result.succeed(
        next(
          room,
          { seats: [room.seats[0], seat] },
          { kind: "lobby", seat: 1, action: { join: seat.name } },
          1 as const,
        ),
      );

const betweenGames = (room: RoomRow) =>
  room.status === "playing"
    ? Result.fail(roomError("NotInLobby", "A game is in progress"))
    : Result.succeed(room);

export const setDeck = (room: RoomRow, seat: Seat, deck: DeckChoice) =>
  Result.flatMap(betweenGames(room), () =>
    Result.map(deckList(deck), () =>
      next(
        room,
        { seats: withSeat(room, seat, (s) => ({ ...s, deck, ready: false })) },
        { kind: "lobby", seat, action: { deck } },
        null,
      ),
    ),
  );

export const setRules = (room: RoomRow, seat: Seat, overrides: RulesOverrides) =>
  seat !== 0
    ? Result.fail(roomError("NotCreator", "Only the room creator (seat 0) can change the rules"))
    : Result.flatMap(betweenGames(room), () =>
        Result.map(rulesFrom(overrides), (rules) =>
          next(
            room,
            {
              rules,
              seats: [
                room.seats[0] && { ...room.seats[0], ready: false },
                room.seats[1] && { ...room.seats[1], ready: false },
              ],
            },
            { kind: "lobby", seat, action: { rules: overrides } },
            null,
          ),
        ),
      );

/** Ready up. When both seats are ready, the next game starts with a fresh seed. */
export const setReady = (
  room: RoomRow,
  seat: Seat,
  ready: boolean,
  seed: string,
): Result.Result<Change<null>, RoomError> =>
  Result.flatMap(betweenGames(room), (): Result.Result<Change<null>, RoomError> => {
    const seats = withSeat(room, seat, (s) => ({ ...s, ready }));
    const [a, b] = seats;
    if (!a?.ready || !b?.ready)
      return Result.succeed(
        next(room, { seats }, { kind: "lobby", seat, action: { ready } }, null),
      );
    const decks = Result.all([deckList(a.deck), deckList(b.deck)]);
    if (Result.isFailure(decks)) return Result.fail(decks.failure);
    const created = createGame(room.rules, decks.success, seed);
    if (Result.isFailure(created))
      return Result.fail(roomError("BadDeck", created.failure.message));
    return Result.succeed(
      next(
        room,
        { seats, status: "playing", game: room.game + 1, state: created.success },
        { kind: "start", seat, action: { ready, seed } },
        null,
      ),
    );
  });

export const act = (
  room: RoomRow,
  seat: Seat,
  action: Action,
  expectedVersion: number | undefined,
): Result.Result<Change<null>, RoomError | ActionError> => {
  if (expectedVersion !== undefined && expectedVersion !== room.version)
    return Result.fail(
      roomError("StaleVersion", `Room is at version ${room.version}, not ${expectedVersion}`),
    );
  if (room.status !== "playing" || room.state === null)
    return Result.fail(roomError("NotPlaying", "No game in progress"));
  const r = applyAction(room.state, seat, action);
  if (Result.isFailure(r)) return Result.fail(r.failure);
  const { state, events } = r.success;
  const over = state.winner !== null;
  return Result.succeed(
    next(
      room,
      {
        state,
        status: over ? "over" : "playing",
        seats: over
          ? [
              room.seats[0] && { ...room.seats[0], ready: false },
              room.seats[1] && { ...room.seats[1], ready: false },
            ]
          : room.seats,
      },
      { kind: "action", seat, action, events },
      null,
    ),
  );
};

// ---------------------------------------------------------------------------
// Redaction and sync messages
// ---------------------------------------------------------------------------

/** The room as `role` sees it: decks are private, only the Great Work and size are public. */
export const lobbyOf = (room: RoomRow, role: Role): Lobby => ({
  code: room.code,
  status: room.status,
  rules: room.rules,
  seats: [seatInfo(room.seats[0], role === 0), seatInfo(room.seats[1], role === 1)],
  game: room.game,
});

const seatInfo = (s: SeatRow | null, mine: boolean): SeatInfo | null => {
  if (!s) return null;
  const list = resolveDeck(s.deck);
  // Stored decks were validated on the way in; a preset that no longer exists shows as empty.
  const greatWork = Result.isSuccess(list) ? list.success.greatWork : "";
  const deckSize = Result.isSuccess(list) ? list.success.cards.length : 0;
  return {
    name: s.name,
    ready: s.ready,
    greatWork,
    deckSize,
    ...(mine ? { deck: s.deck } : {}),
  };
};

const hideSlot = (slot: Slot | null): Slot | null =>
  slot && slot.face === "down" ? { ...slot, def: null, reversed: false } : slot;

/** A seat's `PlayerView`, or for spectators a view with no private information at all. */
export const viewOf = (state: GameState | null, role: Role): PlayerView | null => {
  if (state === null) return null;
  if (role !== "spectator") return viewFor(state, role);
  const v = viewFor(state, 0);
  return {
    ...v,
    hand: [],
    prompt: null,
    mats: [v.mats[0].map(hideSlot), v.mats[1].map(hideSlot)],
  };
};

/** Events as `role` may see them. Spectators see only what both seats would see. */
export const eventsOf = (events: ReadonlyArray<GameEvent>, role: Role) =>
  role === "spectator" ? eventsFor(eventsFor(events, 0), 1) : eventsFor(events, role);

export const snapshotOf = (
  room: RoomRow,
  role: Role,
  presence: Presence,
  entries: ReadonlyArray<LogEntry>,
): Snapshot => ({
  _tag: "Snapshot",
  version: room.version,
  role,
  lobby: lobbyOf(room, role),
  presence,
  view: viewOf(room.state, role),
  events: eventsOf(
    entries.filter((e) => e.game === room.game).flatMap((e) => e.events),
    role,
  ),
});

/** Per-subscriber sync state: what the client has. */
export type Synced = {
  readonly version: number;
  readonly view: PlayerView | null;
  readonly lobby: string;
};

export const syncedOf = (s: Snapshot): Synced => ({
  version: s.version,
  view: s.view,
  lobby: JSON.stringify(s.lobby),
});

/**
 * Message bringing a subscriber from `have` to `room`, given the log entries after
 * `have.version` (must be contiguous). A new game (a `start` entry) yields a snapshot.
 */
export const catchUp = (
  have: Synced,
  room: RoomRow,
  entries: ReadonlyArray<LogEntry>,
  role: Role,
  presence: Presence,
): { readonly msg: RoomMessage; readonly synced: Synced } => {
  if (entries.some((e) => e.kind === "start")) {
    const snap = snapshotOf(room, role, presence, entries);
    return { msg: snap, synced: syncedOf(snap) };
  }
  const view = viewOf(room.state, role);
  const lobby = lobbyOf(room, role);
  const lobbyJson = JSON.stringify(lobby);
  const patch: ReadonlyArray<PatchOp> = have.view && view ? JsonPatch.get(have.view, view) : [];
  return {
    msg: {
      _tag: "Update",
      from: have.version,
      version: room.version,
      events: eventsOf(
        entries.flatMap((e) => e.events),
        role,
      ),
      patch,
      ...(lobbyJson !== have.lobby ? { lobby } : {}),
    },
    synced: { version: room.version, view, lobby: lobbyJson },
  };
};

export const isContiguous = (from: number, entries: ReadonlyArray<LogEntry>, to: number) =>
  entries.length === to - from && entries.every((e, i) => e.version === from + 1 + i);
