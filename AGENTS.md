# Asterism (working title)

A two-player spatial card game prototype. Read [docs/DESIGN.md](docs/DESIGN.md) before changing rules, cards or UI.

## Stack

- Bun workspaces monorepo. Vite+ (`vp`) drives every command; Bun is the package manager underneath. Use `vp install`, `vp dev`, `vp check`, `vp test`, `vp build`, `vp run <script>`. Do not call npm, pnpm or yarn.
- TypeScript everywhere, Effect v4 for all non-trivial TypeScript: services and layers, `Schema` for every wire and storage type, typed errors as values. Load the `effect-ts` skill before writing Effect code, and check the installed package's types instead of guessing v3 APIs.
- SvelteKit + Svelte 5 runes for the web client. Load the `svelte` skill before writing Svelte.
- Realtime: Effect RPC over WebSockets. Postgres is the source of truth and, through LISTEN/NOTIFY, the cross-instance pub/sub. Docker Compose runs Postgres and the full stack locally.
- Deploy target: Vercel (WebSockets on Functions, Bun runtime) with hosted Postgres.

## Layout

- `packages/game`: pure rules engine, card pool, bots. No IO. Deterministic with a seeded RNG.
- `packages/protocol`: RPC group and wire schemas.
- `packages/card-art`: SVG art and the card face renderer.
- `apps/server`: realtime server.
- `apps/web`: SvelteKit client. `/` lobby, `/learn` lessons, `/practice` game against a bot, `/room/[code]` game between two players, `/lab` Design Lab, `/cards` Library (cards, rules, glossary), `/decks` deck builder.
- `tools/play`: headless CLI for agents and humans to play and screenshot games.

## Code style

- Functional patterns, errors as values, no thrown exceptions for expected failures.
- No `as any`. Lean on inference. No explicit return types unless needed.
- Do less: no speculative abstractions, no walls of tests. Test the rules engine where a bug would be silent; otherwise verify by actually playing through `tools/play`.

## Frontend rules

- Rich, colourful and alive (the owner asked for this explicitly, overriding any black-and-white default): patterned, layered backgrounds, a real colour palette, ornament and ambient motion across the game and the site. See "Look" in docs/DESIGN.md. Effect-kind colours must still read clearly against it, and cards, ports and connections must stay the most legible things on screen.
- No all-caps headings. No subheadings or taglines above or below headings. Minimal helper text.
- No layout shift, ever. Changing state, hovering, filtering or receiving updates must not resize or move surrounding layout.
- Use cards (bordered boxes) sparingly. Core page content is not a stack of boxes.
- Dev servers bind `0.0.0.0`, so they can be reached from another machine.

## Working here

- Several agents work in this checkout at once. Stay inside the directories your task names. Do not commit, stash, reset or switch branches; the orchestrator commits.
- Ports must be configurable by env and never hard-coded, so parallel checkouts can run side by side.
