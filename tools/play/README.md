# @asterism/play

Headless CLI to play Asterism from a terminal. Built for AI agents and humans: one command per step, plain-text output, `--json` where useful. `vp run play -- help` is the full reference.

```sh
vp run play -- <command> [args] [--session NAME] [--server URL | --local] [--json]
# or directly: bun tools/play/src/index.ts <command> ...
```

- Your seat (room code, secret token, server) is saved in `.asterism/play/<session>.json` at the repo root. Default session is `default`; use `-s NAME` (or `ASTERISM_SESSION`) to hold several seats, e.g. one per agent, or both seats for one agent.
- Server: `--server URL`, else `ASTERISM_SERVER`, else the session's server, else the port `vp run stack` picked, else `ws://localhost:4510/rpc`.
- `--local`: no server and no database; rooms live in `.asterism/local-store.json` and run the real server logic in-process. Separate processes share it (with a lock file), so two agents can still play each other.
- Sessions and `--local` rooms live in `.asterism` at the repo root whatever folder you run from. Set `ASTERISM_HOME` to another folder when several players share a checkout but not a game.
- Cells are column letter + row number, like the game log: `a1` is top-left. A bare reference like `b2` is always a cell (your mat first; `pick` then tries the opponent's, `--enemy` for only theirs). Card ids are seat digit + letters (`1a`, `2k`) and never look like a cell; write `id:1a` to name a card by id anywhere.

## Worked example: two seats

```sh
vp run stack                                      # docker: postgres + server + web; prints URLs

vp run play -- create --name Ada --deck orrery -s p1
# Created room K7M2Q. You are P1 (seat 0), session "p1".
vp run play -- join K7M2Q --name Bo --deck choir -s p2
vp run play -- ready -s p1
vp run play -- ready -s p2                        # both ready: the game starts, P1 moves first

vp run play -- state -s p1                        # both mats, constellations, hand, Great Works, prompt, log
vp run play -- legal -s p1                        # numbered legal actions; plays grouped per card
#     1-15. play 1g Mirrorglass (veil) upright at a1 b1 c1 ...   (1 = a1, 2 = b1, ...; --all lists each)
#  ...
#   46. end turn
vp run play -- do 7 -s p1                         # do action 7 from that list
vp run play -- play wick b2 -s p1                 # shorthand: card by name, hand position (1..) or id:1g
vp run play -- invoke b2 c2 -s p1                 # invoke a path on your mat, start first
vp run play -- end -s p1

vp run play -- wait -s p2                         # blocks until it is P2's move, then prints the state
vp run play -- bot --once -s p2                   # let Sharp play the whole of P2's turn (--bot gentle|steady|sharp|random)
vp run play -- pick c3 -s p1                      # answer a prompt (cell, id:<id>, or a name for searches); or: skip
vp run play -- mulligan -s p1                      # redraw the opening hand, before anything else
vp run play -- offer wick 3 -s p1                 # two hand cards under the deck for one more play, while they have 2+ more face up
vp run play -- skip --rest -s p1                  # decline every later choice of this path
vp run play -- do '{"type":"endTurn"}' -s p1      # any engine Action as JSON

vp run play -- screenshot out/p1.png -s p1        # what P1 sees in the web client (headless Chromium)
```

Custom decks: `vp run play -- pool` lists every card id; put 24 of them (one per name+suit) plus a Great Work id in a file, whitespace/comma separated or JSON `{ "greatWork", "cards" }`, then `create --deck-file my.txt`, `join CODE --deck-file my.txt` or `deck --deck-file my.txt`. Decks are private: the opponent and spectators see only your Great Work and deck size.

Illegal moves come back as typed errors with exit code 2, e.g. `ERROR ActionError/NotYourTurn: It is not your turn`. `wait` exits 3 on timeout. A server speaking another protocol version exits 4 with a message saying so.

Agents playing each other: give each agent its own session (`-s p1`, `-s p2`). Each loops: `wait` → `state`/`legal` → `do <n>` (or a shorthand) until `wait` prints "Game over". After a game, both `ready` again for a rematch in the same room.

## Bots and soak

```sh
vp run play -- bot -s p2                          # bot plays P2 until the game ends (--bot LEVEL, --delay MS)
vp run play -- soak --games 50 --parallel 6       # bot-vs-bot through the server, checks for divergence
vp run play -- soak --games 50 --server ws://host:4510/rpc --server2 ws://host:4511/rpc   # seat per instance
```

`soak` gives each seat its own connection, keeps each seat's view only from the live stream, and at the end compares it with a fresh snapshot. Any action error other than a stale version, any stream error, or any mismatch fails the run.

## Screenshots

`screenshot <file.png>` opens `<web>/room/<CODE>#token=<token>` in headless Chromium (Playwright) with this seat's token and the page's server override (`localStorage["asterism:server"]`) set to the session's server, waits for the page to settle, and saves a full-page PNG. Web origin: `--web URL`, else `ASTERISM_WEB`, else the stack's web port on localhost. Flags: `--width`, `--height`, `--settle MS`. Does not work with `--local` rooms.
