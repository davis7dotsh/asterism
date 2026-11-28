# @asterism/web

SvelteKit client: lobby `/`, rooms `/room/[code]`, practice vs bot `/practice`, gallery `/cards`, deck builder `/decks`, Design Lab `/lab`. Client-rendered (`ssr = false`), Vercel adapter.

## Run

```sh
# realtime server (memory store is fine for local play), any free port
PORT=4581 bun apps/server/src/main.ts
# web, from apps/web
PUBLIC_ASTERISM_SERVER_PORT=4581 WEB_PORT=5281 vp dev
```

Open `http://<host>:5281/`. Practice needs no server.

## Env

- `WEB_PORT` (or `PORT`): dev/preview port. Binds `0.0.0.0`.
- `PUBLIC_ASTERISM_SERVER_URL`: full `ws://` / `wss://` URL of the server, path included. Build-time.
- `PUBLIC_ASTERISM_SERVER_PORT`: used when the URL is empty: `ws(s)://<page host>:<port>/rpc`. Default 4510. Build-time.

- Per-browser override: `localStorage["asterism:server"]` (any `ws://` / `wss://` URL) points one browser at another server instance. Nothing assumes the server shares the page's origin.

## Production build

```sh
vp run build                               # .vercel/output (adapter-vercel, Node 24 functions)
WEB_PORT=4530 vp run serve-vercel          # serve that output the way Vercel does: static first, then the function
```

Deploy as its own Vercel project (root `apps/web`) with `PUBLIC_ASTERISM_SERVER_URL=wss://<server deployment>/api/ws`.

## Shape

- `src/lib/session`: `GameSession` (view, batches of events, `act`, `rematch`). `LocalSession` runs engine + heuristic bot in the page and saves to localStorage; `Room` wraps the protocol client (snapshot = resync, update = animated batch, optimistic plays with rollback).
- `src/lib/game/table.svelte.ts`: everything the board shows and the player is choosing, all derived from `legalActions` on the displayed view. Animation queue: effect beats play on the pre-batch board, then the new view commits; resyncs never animate.
- `src/lib/components/game`: the table. `src/lib/game/layout.ts` solves the layout once per window and mat size: wide windows put the mats side by side (header row, call row, hand under your mat, side column with turn panel, inspector and log); tall windows stack them with a Turn/Log strip. Then it is scaled to the window, so nothing reflows during play.
- `src/lib/decks.ts`: decks built in `/decks`, kept in `localStorage["asterism:decks"]`. A lobby pick is a preset id or `custom:<id>`; `deckChoice` turns it into the protocol's `DeckChoice` (the list goes to the server, which shows the other seat only its Great Work and size), `deckListOf` into a list for practice. Both return a `Result`: an unfinished or missing deck is a failure the lobby, room and practice page show and block on, never a silent stand-in.
- `src/lib/ui/modal.ts`: `{@attach modal}` on every overlay: the rest of the page goes `inert`, focus moves in, Tab wraps, focus returns on close.
- `src/lib/glossary.ts`: the engine's `GLOSSARY` reworded for the rules in play; the Rules dialog, inspector and invoke preview all read from it.
- `src/lib/terms.svelte.ts`: the open names (game, Great Work, constellation, focus) as picked in the Design Lab; UI strings read them from here.
- `src/lib/lab`: Design Lab questions, demos and picks.
- `src/lib/theme`: palette, SVG patterns, backdrop, engraved frames.

## Verify by playing

```sh
vp run play-through http://localhost:5281 --size=1440x900 [--rules=cols=6&rows=4]   # practice game through the UI
vp run duel http://localhost:5281 --size=1280x720                                  # two browsers: create, join, play, refresh, offline, win, rematch, spectate
#   --server2=ws://host:4511/rpc   second browser on another instance · --restart="<cmd>" [--restart-at=12]   restart a server mid-game
#   --insecure                     accept a self-signed wss:// certificate
bun scripts/seat.ts <web> <CODE> [--server=URL]                                     # one browser seat in a room made elsewhere (e.g. by the play CLI)
bun scripts/look.ts <web> --steps=40 --sizes=1440x900,390x844 [--rules=cols=8&rows=5] [--hover] [--invoke] [--motion=reduce]
vp run shot <url> <name> --sizes=1440x900,390x844
```

Moves are chosen by the heuristic bot through the `window.__asterism` test hook (dev builds, or any build when `localStorage["asterism:hook"] = "1"`, which the scripts set) and performed with real clicks, drags and keys. Screenshots land in `$SHOTS_DIR` (default `/tmp/shots`).
