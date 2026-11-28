# @asterism/server

Realtime server: Effect RPC over WebSockets (`AsterismRpcs` from `@asterism/protocol`), Postgres as the source of truth and as cross-instance pub/sub. Instances are stateless; any number can run against one database.

## Run

```sh
vp run stack                     # docker compose: postgres + server + web on free ports, prints URLs
vp run stack -- --multi          # + a second server instance on the same db (cross-instance testing)
vp run stack -- down             # stop (db volume kept); `ps`, `logs` pass through

vp run server                    # bun --watch, no DATABASE_URL: in-memory store (dev only)
DATABASE_URL=postgres://asterism:asterism@127.0.0.1:54329/asterism PORT=4610 vp run server
```

Plain `docker compose up -d --build` also works (defaults: server `4510`, second server `4511` with `--profile multi`, web `4520`, Postgres `127.0.0.1:54329`). Override with `ASTERISM_SERVER_PORT`, `ASTERISM_SERVER2_PORT`, `ASTERISM_WEB_PORT`, `ASTERISM_PG_PORT`, `ASTERISM_PG_BIND`, and use a different `COMPOSE_PROJECT_NAME` per worktree (`vp run stack` does both for you: project `asterism-<dir>`, ports remembered in `.asterism/stack.json`).

Endpoints: a WebSocket upgrade on any path is the RPC socket (`/rpc` by convention, `/api/ws` on Vercel); `GET /health` (any path ending in `/health`, or any path with `?health`) returns `{ ok }` after a database round trip.

## Environment

| Var                                       | Default                 |                                                                                                        |
| ----------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------ |
| `PORT` / `HOST`                           | `4510` / `0.0.0.0`      | Ignored on Vercel                                                                                      |
| `DATABASE_URL`                            | unset → in-memory store | Pooled URL is fine (statements are not prepared, so PgBouncer transaction mode works)                  |
| `DATABASE_URL_UNPOOLED`                   | `DATABASE_URL`          | Direct connection used only for `LISTEN` (poolers drop it). Required with a pooled `DATABASE_URL`      |
| `PG_MAX_CONNECTIONS`                      | `10`                    | Per instance                                                                                           |
| `ROOM_TTL_HOURS`                          | `72`                    | Rooms idle this long are deleted (checked every 30 min)                                                |
| `MAX_MESSAGE_BYTES`                       | `65536`                 | Bigger inbound frames close the socket                                                                 |
| `RATE_LIMIT_PER_SEC` / `RATE_LIMIT_BURST` | `30` / `60`             | Per connection token bucket; excess messages are delayed, a client 400 messages behind is disconnected |

SSL: put `sslmode=require` in the URL (hosted Postgres usually includes it).

## How it works

- `src/transport.ts`: calls `Bun.serve` synchronously, bridges each WebSocket into an Effect `Socket`, feeds `RpcServer.layerProtocolSocketServer`. Health, rate limit, size cap, per-message deflate.
- `src/domain.ts`: pure room transitions (join, deck, rules, ready/start, act), redaction (`viewFor`/`eventsFor` per seat, a stricter view for spectators) and sync messages (snapshot, JSON-patch updates).
- `src/store-pg.ts`: tables `asterism_rooms` (rules, seats with sha256 token hashes, full `GameState`, `version`), `asterism_log` (append-only, one row per version: kind, seat, action, unredacted events) and `asterism_presence`. Migrations are idempotent `create ... if not exists` under an advisory lock, run at every startup. Every change is one transaction: `select ... for update`, pure transition, `update ... where version = old`, log insert, `pg_notify('asterism', {code, version})` (delivered on commit). Rows are decoded with Schema on load.
- `src/rooms.ts`: RPC behaviour plus the per-instance hub. Every log read is bounded by the version of the room row it is paired with, so a move landing between the two reads is delivered exactly once (in the next update), never folded into an older snapshot. One `LISTEN` connection per instance (reconnects forever and then resyncs every watched room). On a version notify the hub loads the room and its new log entries once and hands them to local subscribers; each subscriber redacts for its own seat and sends the events plus a JSON patch of its view. Any gap (missed notify, out-of-order) falls back to reading the log, and a too-large gap sends a fresh snapshot. Presence rows are heartbeated every 30s and ignored after 90s, so a crashed instance cannot pin a seat online for long.
- `src/store.ts`: the `RoomStore` interface and an in-memory implementation (tests, `tools/play --local`, running without a db).
- Entry points: `src/main.ts` (long-running) and `api/ws.ts` (Vercel Function), both `start()` from `src/app.ts`.

Measured: a typical `Update` is ~900 bytes of JSON per action per recipient (average over 11.5k updates in a 60-game soak; range ~150 B for an end-turn to ~2 KB for a big invoke), before WebSocket compression.

## Deployed on Vercel

Runs as two Vercel projects from this repo:

- **Server**: `wss://<server-host>/api/ws` (health: `https://<server-host>/api/ws?health` → `{"ok":true}`). Project root `apps/server`, "Include files outside the root directory" on, framework "Other", fluid compute on.
- **Web**: project root `apps/web` (adapter-vercel), built with `PUBLIC_ASTERISM_SERVER_URL=wss://<server-host>/api/ws`. See `apps/web/README.md`.
- **Database**: Neon Postgres added through the Vercel Marketplace, which injects `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct, used for `LISTEN`) into the server project. No other env vars are required; the optional ones in the table above apply.

How the server runs there:

- Vercel does not bundle workspace packages for Bun functions, so `apps/server/vercel.json`'s `buildCommand` bundles `src/app.ts` (with `@asterism/game` and `@asterism/protocol`) into `dist/app.js`, ships it with `includeFiles: "dist/**"`, and writes a placeholder `public/` so the build has an output directory. `api/ws.ts` imports the bundle and calls `start()`, which calls `Bun.serve()` synchronously at module load (that is how the Bun runtime finds the server). `bunVersion: "1.4.x"`, `maxDuration: 300`.
- Startup connects to Neon (which may be waking from autosuspend: 20s connect timeout, migrations retried) and runs the idempotent migrations under an advisory lock. A health request that arrives during startup is held open until startup finishes (up to 45s) instead of failing, because an instance only runs while a request is in flight.
- Each WebSocket is pinned to one instance until `maxDuration`, then cut; the client reconnects (maybe to another instance) and resumes by version. Presence of a seat whose instance was frozen can lag up to ~90s.

Redeploy: `vercel deploy --prod` from `apps/server` (or from `apps/web` for the client), with the project linked (`vercel link`). Smoke test: `vp run play -- soak --games 5 --server wss://<server-host>/api/ws`.
