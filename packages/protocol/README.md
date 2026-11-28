# @asterism/protocol

The wire contract between `apps/server` and its clients (`apps/web`, `tools/play`): one Effect RPC group (`AsterismRpcs`) over a WebSocket, JSON serialization, plus a ready-made client and pure sync helpers. Everything is exported from `src/index.ts`.

- Server URL: any path on the server accepts the WebSocket upgrade. Local/docker: `ws://<host>:<SERVER_PORT>/rpc`. Vercel: `wss://<deployment>/api/ws`. Health: `GET /health`.
- Static card data never goes over the wire. Clients use `@asterism/game` (`getCard(defId)`, `PRESET_DECKS`, `DEFAULT_RULES`).
- Every expected failure is a value: `RoomError { _tag: "RoomError", code, message }` or the engine's `ActionError { _tag: "ActionError", code, message }`.

## Quick start (browser or Bun)

```ts
import { Result } from "effect";
import { makeClient, tokenKey } from "@asterism/protocol";

const client = makeClient("ws://localhost:4510/rpc");

const r = await client.createRoom({ name: "Ada", deck: { preset: "orrery" } });
if (Result.isSuccess(r)) localStorage.setItem(tokenKey(r.success.code), r.success.token);

const w = client.watch(
  { code, token }, // omit token to spectate
  {
    onState: (state, msg) => render(state), // RoomState: { version, role, lobby, presence, view, log }
    onStatus: (s) => setStatus(s), // "connecting" | "live" | "reconnecting" | "stopped"
    onError: (e) => showError(e), // NotFound / BadToken: watching stops
  },
);

await client.act({ code, token, action: { type: "endTurn" } }); // Result<{ version }, ActError>
w.stop();
await client.close();
```

Every `makeClient` method resolves to an Effect `Result` and never rejects for expected failures. Transport problems (socket down) come back as `RoomError` code `Unavailable`; the socket reconnects by itself (backoff up to 5s) and `watch` resumes from its last version. Effect users can use `layerClient(url)` / `AsterismClient` (the raw `RpcClient`) and `watchRoom` instead.

## RPCs

All payloads are plain JSON. `code` is the 5-char room code (case-insensitive), `token` the secret seat token.

| RPC                  | Payload                                              | Success                           | Error                                                                            |
| -------------------- | ---------------------------------------------------- | --------------------------------- | -------------------------------------------------------------------------------- |
| `hello`              | `{ protocol: PROTOCOL_VERSION }`                     | `{ protocol }` (the server's)     | never fails                                                                      |
| `createRoom`         | `{ name, deck: DeckChoice, rules?: RulesOverrides }` | `Joined { code, token, seat: 0 }` | `RoomError` (`BadDeck`, `BadRules`)                                              |
| `joinRoom`           | `{ code, name, deck: DeckChoice }`                   | `Joined { code, token, seat: 1 }` | `RoomError` (`NotFound`, `RoomFull`, `BadDeck`)                                  |
| `setDeck`            | `{ code, token, deck: DeckChoice }`                  | `{ version }`                     | `RoomError` (`NotInLobby` while playing)                                         |
| `setRules`           | `{ code, token, rules: RulesOverrides }`             | `{ version }`                     | `RoomError` (`NotCreator`, `NotInLobby`, `BadRules`)                             |
| `setReady`           | `{ code, token, ready }`                             | `{ version }`                     | `RoomError` (`NotInLobby`). With seat 1 empty you just wait                      |
| `act`                | `{ code, token, action: Action, expectedVersion? }`  | `{ version }`                     | `ActionError` (engine) or `RoomError` (`NotPlaying`, `StaleVersion`, `BadToken`) |
| `snapshot`           | `{ code, token?, since? }`                           | `Snapshot` (events after `since`) | `RoomError`                                                                      |
| `subscribe` (stream) | `{ code, token?, since? }`                           | stream of `RoomMessage`           | `RoomError`                                                                      |
| `emote`              | `{ code, token, emote }`                             | void                              | `RoomError`                                                                      |

- `DeckChoice`: what a seat submits (see "Decks are private" below).
- `RulesOverrides`: any subset of `RulesConfig`; missing keys use `DEFAULT_RULES`. Only the creator (seat 0) may set rules, only between games. Setting rules or a deck clears ready flags.
- Lifecycle: `lobby` → both seats `setReady(true)` → `playing` → a win/draw/concede → `over` → both ready again → rematch (new game, same room, `lobby.game` increments). Seats keep their tokens across games.
- Tokens are the only identity. Lost token = lost seat. A visitor with no token (or `subscribe` without `token`) is a spectator and sees only public info (no hands, no face-down identities, no prompts).
- Room errors: `NotFound`, `BadToken`, `RoomFull`, `NotInLobby`, `NotPlaying`, `NotCreator`, `BadDeck`, `BadRules`, `StaleVersion`, `RateLimited`, `Unavailable`, `Outdated` (client-side, see below).
- Rooms expire after a period with no activity (server config, default 72h).

## Protocol version (`Outdated`)

`PROTOCOL_VERSION` (an integer, currently `2`) is bumped on every wire-incompatible change. The `hello` RPC (`{ protocol }` both ways; its shape never changes and it never fails) is the handshake.

- `watch` / `watchRoom` call `hello` before every subscribe and resubscribe, so a deploy that changes the protocol is caught when the socket reconnects. On a mismatch `onError` gets `RoomError { code: "Outdated", message: "The game was updated. Refresh the page (or update the CLI) to keep playing." }` and watching stops (like `NotFound` / `BadToken`). `onStatus` goes to `"stopped"`.
- Every `makeClient` method resolves to `Result.fail(RoomError "Outdated")` instead of rejecting or throwing a raw `SchemaError` when the other side speaks another version. `makeClient`'s `createRoom` and `joinRoom` run the handshake first, so an outdated page never makes a room or takes a seat. `client.hello()` (`Result<void, RoomError>`) checks explicitly; `handshake(rawClient)` is the Effect form, `outdatedError` the error value.
- Detection covers both directions: a server older than the handshake (it does not know `hello`), a server reporting another version, and any server message that does not decode (a `SchemaError` defect). Transport problems stay `Unavailable` and keep reconnecting.
- Web client (W11): on `Outdated`, show a calm "The game was updated" state with a refresh action; never a broken page. Tabs opened before this version cannot get it (they predate the handshake).
- `tools/play` exits with code 4 and a one-line message naming both sides.

## Decks are private

A seat submits a `DeckChoice` in `createRoom`, `joinRoom` or `setDeck` (between games; clears that seat's ready flag):

```ts
type DeckChoice =
  | { preset: string; greatWork?: DefId } // a PRESET_DECKS id, optionally with its Great Work swapped
  | { custom: { greatWork: DefId; cards: DefId[] } }; // a full list
```

- A custom list must pass the engine's `validateDeck` (from `@asterism/game`): `greatWork` is a Great Work, exactly `DECK_SIZE` (24) cards, no Great Works among them, every id in `CARDS`, singleton by card id (a lesser card's id is `name.suit`, so a name may appear once per suit; majors once). `cards` longer than 64 is rejected by the schema.
- Invalid deck: `RoomError` code `BadDeck`, `message` = the problems joined with `"; "`, already worded for players (card names, e.g. `duplicate Wick (ember): one copy per name and suit`, `needs 24 cards, has 23`). A malformed payload (not a `DeckChoice` at all) fails at the RPC schema instead.
- `resolveDeck(choice)` (exported here) is exactly what the server runs: `Result<DeckList, RoomError>`. Use it client-side to validate a builder's list before sending, and for practice games (`createGame` takes the `DeckList`).
- What each recipient sees in `lobby.seats[i]` (`SeatInfo`):

  ```ts
  { name, ready, greatWork: DefId, deckSize: number, deck?: DeckChoice }
  ```

  `greatWork`, `deckSize` and `ready` are public: everyone sees them (the Great Work is revealed at the start). `deck` is present **only on your own seat** (your `role`), so a client can show and edit what it submitted. The other seat and spectators never receive the preset id or the list, in lobby messages, snapshots or updates; the engine's card ids are random per game and carry no deck order.

- Older clients read `seats[i].deck.preset` for every seat; that field is now only on your own seat. Read `greatWork` / `deckSize` instead.

## Sync model

One room has one integer `version`. Every accepted change (join, deck, rules, ready, game start, every action) increments it by exactly 1, and the server keeps an append-only log, one entry per version.

`subscribe` streams `RoomMessage`s:

1. `Snapshot { version, role, lobby, presence, view, events }`, always first. `role` is your seat (0/1) or `"spectator"`. `view` is your `PlayerView` (`viewFor` on the server) or null before the first game. `events` are recent redacted events of the current game (fresh subscribe), or exactly the events you missed (resume with `since`).
2. `Update { from, version, events, patch, lobby? }` for each change. `events` are your redacted copy (`eventsFor`) of the new events. `patch` is a JSON Patch (RFC 6902 `add` / `remove` / `replace`, JSON Pointer paths) from your previous `view` to the new one; it is computed per recipient, so hidden information never leaves the server. `lobby` is present only when it changed. Apply only when your `version === from`; otherwise you missed something: resubscribe with `since` (the bundled client does this).
3. A new game (start or rematch) arrives as a fresh `Snapshot` mid-stream.
4. `Presence { presence: { seats: [bool, bool], spectators } }`: who is connected. Advisory, unversioned; a crashed server instance can leave a seat shown as connected for up to ~90s.
5. `Emote { seat, emote }`: unversioned, fire and forget.

`applyMessage(state, msg, resumed)` in `src/sync.ts` is the pure reducer (it returns `{ _tag: "Applied", state, events }` or `{ _tag: "Gap" }`); `isMyMove(state)` says whether the room waits on you. `act` returns the new version; the matching `Update` arrives on the stream (you may get it before or after the `act` reply).

Payloads are small: an `Update` averages ~0.9 KB of JSON per action per recipient (measured over 12k updates; ~150 B for an end turn, ~2 KB for a big invoke), before per-message deflate. Static card data is never sent.

## Seat token handoff (web client contract)

Shared helpers in `src/session.ts`:

- The web client keeps each seat token in `localStorage[tokenKey(code)]` (key `asterism:token:<CODE>`).
- A URL fragment hands a token over: `/room/<CODE>#token=<token>` (`roomUrl(origin, code, token)`). On load the client reads it with `tokenFromHash(location.hash)`, stores it under `tokenKey(code)`, and strips the fragment with `history.replaceState`. The fragment wins over a stored token. `tools/play screenshot` relies on this.
- No token stored and none in the fragment: spectate (and offer to join if seat 1 is free).

## Server URL for the web app

The web app reads `PUBLIC_ASTERISM_SERVER_URL` (full `ws://` / `wss://` URL, path included) and, when empty, uses `ws://<page hostname>:<PUBLIC_ASTERISM_SERVER_PORT>/rpc`. Docker compose and `vp run stack` set both for the web container.
