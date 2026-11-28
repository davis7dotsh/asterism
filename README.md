<img src="assets/icon.svg" width="64" height="64" alt="">

# Asterism

A two-player card game played in the browser. You lay cards on your own mat, link them into constellations, then trace a path through a constellation to fire every card on it.

Game design by Jamie. Created in [T3 Code](https://t3.codes).

![The table mid-game](docs/screenshots/table.jpg)

## How it plays

- **Play one card a turn** onto your own mat: upright, reversed, or face down as a blocker.
- **Cards link through ports.** Two face-up cards in the same row or column link when their ports face each other and nothing sits between them. Linked cards form a constellation.
- **Invoke a constellation** by tracing a path through it. Every card on the path fires in order. A constellation's power sets how long the path can be.
- **You never touch the other mat directly.** You win races and break theirs with effects that move, flip, swap and destroy cards.
- **Every deck has its own win condition**, a Great Work both players can see from the start.

|                                                                                                                         |                                                                                                                             |
| ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| ![Tracing a path](docs/screenshots/trace.jpg) Drag across cards to trace a path; the numbers are the order they fire in | ![A card up close](docs/screenshots/hover.jpg) Hover a card and it flies out to full size with its rules                    |
| ![A placement that links](docs/screenshots/link.jpg) A placement that links lights the new link                         | ![A placement that links nothing](docs/screenshots/no-link.jpg) One that links nothing is flagged in red, and still allowed |

## The cards

56 cards across four suits (Ember, Tide, Root, Veil), suitless majors and six Great Works. The frames are drawn as coloured pencil; the pictures are gouache paintings laid stroke by stroke by an offline painter in this repo.

![Every card](docs/screenshots/cards.jpg)

## Around the table

|                                                                                                  |                                                                                                                 |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| ![Lobby](docs/screenshots/lobby.jpg) Open a room and share its code, or practise against the bot | ![Winning](docs/screenshots/finale.jpg) Completing a Great Work                                                 |
| ![Library](docs/screenshots/library.jpg) The Library: every card, the rules and a glossary       | ![A card in the Library](docs/screenshots/card.jpg) One card: its suits, ports and the decks it is in           |
| ![Deck builder](docs/screenshots/decks.jpg) Six preset decks and a deck builder                  | ![Design Lab](docs/screenshots/lab.jpg) The Design Lab: open rules questions you can pick an answer to and play |

## What is here

- Real-time rooms by code, with reconnect, rematch and spectators
- A practice bot that runs in the browser with no server
- Six preset decks, a deck builder, and rules variants (mat size, flip cost and more) per room
- A pure, deterministic rules engine with a seeded RNG, shared by client, server and bots
- A headless CLI that plays, soaks and screenshots games

## Stack

- Bun workspaces, driven by Vite+ (`vp`)
- TypeScript and Effect v4: services, `Schema` for every wire and storage type, errors as values
- SvelteKit and Svelte 5 for the client
- Effect RPC over WebSockets; Postgres as the source of truth and, through LISTEN/NOTIFY, the pub/sub between server instances

## Run it

```sh
vp install
vp run dev                # web dev server; /practice needs no game server
vp run stack -- --multi   # Postgres + two server instances + production web, prints URLs
vp run play -- help       # headless CLI: play, bots, soak, screenshots
vp run ready              # format, lint, type-check, every test, then every build
```

## Layout

| Path                | What                                                              |
| ------------------- | ----------------------------------------------------------------- |
| `packages/game`     | Rules engine, card pool, decks, bots. No IO                       |
| `packages/protocol` | RPC group and wire schemas                                        |
| `packages/card-art` | Card renderer (SVG), the painter and the painted art              |
| `apps/server`       | Real-time server                                                  |
| `apps/web`          | SvelteKit client: lobby, rooms, Library, deck builder, Design Lab |
| `tools/play`        | Headless CLI for people and agents                                |

The rules and the reasoning behind them are in [docs/DESIGN.md](docs/DESIGN.md). Each package has its own README.
