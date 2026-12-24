#!/usr/bin/env bun
/**
 * asterism-play: headless CLI to play Asterism from a terminal. One command per step; the
 * seat lives in a small session file so separate processes (or agents) can each drive a seat.
 * Run `vp run play -- help` for the guide.
 */
import {
  type Action,
  Action as ActionSchema,
  BOT_LEVELS,
  type Bot,
  type Cell,
  type PlayerView,
  PRESET_DECKS,
  type Seat,
  CARDS,
  CARD_LIST,
  DeckList,
  describeEvent,
  botFor,
  legalActions,
  locate,
  randomBot,
  stateFromView,
} from "@asterism/game";
import {
  type ActError,
  type DeckChoice,
  EMOTES,
  type RoomState,
  RulesOverrides,
  Emote as EmoteSchema,
  type Snapshot,
  isMyMove,
  PROTOCOL_VERSION,
  resolveDeck,
  roomUrl,
} from "@asterism/protocol";
import { Result, Schema } from "effect";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { type Backend, localBackend, myTurnOrOver, remoteBackend } from "./backend.ts";
import {
  cellName,
  describeAction,
  nameIn,
  parseCell,
  renderPrompt,
  renderState,
  statusLine,
} from "./render.ts";
import { soak } from "./soak.ts";

const HELP = `asterism-play: play Asterism from a terminal (humans and AI agents).

Every command is one step. Your seat (room code + secret token) is saved in a session file,
so later commands need no arguments. Use --session <name> (or ASTERISM_SESSION) to drive
several seats from one directory, e.g. one agent per seat or one agent playing both.

Setup
  create [--name N] [--deck orrery | --deck-file F] [--gw <greatWork>] [--rules k=v,...]
                                         new room, take seat P1
  join <CODE> [--name N] [--deck choir | --deck-file F] [--gw <greatWork>]   take seat P2
  deck <preset> [--gw <greatWork>]       change deck between games (clears ready)
  deck --deck-file F [--gw <greatWork>]  use a custom list: JSON {greatWork, cards} or card ids
                                         separated by spaces/commas/newlines (24 cards, one per
                                         name+suit; a Great Work id in the list sets it). Private:
                                         the opponent and spectators see only the Great Work.
  rules k=v,...                          creator only, between games, e.g. cols=6,rows=4,resolution=end
  ready [--no]                           ready up; the game starts when both seats are ready.
                                         After a game, ready again for a rematch.
  decks                                  list preset decks and Great Works
  pool                                   every card id you can put in a custom deck

Look
  state [--json] [--log N]               full view: both mats, constellations, hand, Great Works,
                                         whose turn, open prompt, recent log
  legal [--json] [--all] [--type play|flip|invoke|pick|skip|endTurn]
                                         numbered list of every legal action now (invokes show path
                                         and previewed effects). Plays are grouped per card and
                                         placement as a number range over its cells; --all (or
                                         --type play) lists every play on its own line
  log [-n N]                             game log
  wait [--timeout SEC]                   block until it is your move (or the game ends); default 300

Act
  do <n>                                 do action n from your last 'legal' list
  do '<action json>'                     e.g. do '{"type":"endTurn"}'
  play <card> <cell> [upright|reversed|down] [--enemy]
                                         card = hand position (1..), name, or id:<id>;
                                         --enemy plays face down onto the opponent's mat (Cairn, or the hex play rule)
  flip <cell|id:ID> [--reversed]         flip your face-down card face up (your mat first)
  invoke <cell> <cell> ...               invoke a path on your mat, start first (e.g. invoke a1 b1 c1)
  pick <cell|id:ID> [--enemy]            answer a prompt; a cell means your mat first, then the
                                         opponent's (--enemy: the opponent's only)
                                         when you must discard: hand position, name or id:<id>
  skip [--rest]                          decline this choice; --rest declines every later one of
                                         the same path (effects without a choice still happen)
  offer <card> <card>                    put two hand cards under your deck to play one more, once a
                                         turn, while the opponent has 2+ more face-up cards than you
  mulligan                               redraw your opening hand, once, before anything else
  end | concede
  emote <${EMOTES.join("|")}>

Bots and testing
  bot [--once] [--bot gentle|steady|sharp|random] [--delay MS]
                                         let a bot play this seat until the game is over (default
                                         sharp); --once plays one whole turn, prompts included
  soak [--games 50] [--parallel 4] [--server2 URL] [--bot LEVEL] [--rules k=v]
                                         bot-vs-bot games through the server; checks every seat's
                                         synced view against a fresh snapshot (divergence)
  screenshot <out.png> [--web URL] [--width 1600] [--height 1000]
                                         headless Chromium screenshot of the web client for this seat
                                         (the page is pointed at this session's server)

Sessions
  sessions                               list saved sessions
  info                                   show this session (code, seat, server)

Global flags
  --session, -s NAME   session name (default "default", or ASTERISM_SESSION)
  --server URL         server WebSocket URL (default: ASTERISM_SERVER, the session's server,
                       the running 'vp run stack' port, else ws://localhost:4510/rpc)
  --local              no server: rooms live in-process in local-store.json in the store folder
  --json               machine-readable output where supported

Environment
  ASTERISM_HOME        folder for saved sessions and --local rooms (default: .asterism at the root
                       of the repo, whatever folder you run from). Players who share a checkout but
                       not a game should each set their own.
  ASTERISM_SESSION     default for --session
  ASTERISM_SERVER      default for --server
  ASTERISM_WEB         web origin for screenshot

Cells are column letter + row number, like the game log: a1 is the top-left cell.
A bare reference like b2 is always a cell. Card ids look like 1a or 2k (seat digit first);
write id:1a to name a card by id anywhere.
Mat legend: ^ > v < ports · R reversed · W ward · *n sigils · sp spent · pN power.

Example (two seats from one shell):
  play create --name Ada -s p1          # prints the room code, e.g. K7M2Q
  play join K7M2Q --name Bo -s p2
  play ready -s p1 && play ready -s p2
  play legal -s p1 && play do 3 -s p1
  play end -s p1 && play bot -s p2 --once
`;

// ---------------------------------------------------------------------------
// Args
// ---------------------------------------------------------------------------

const BOOL_FLAGS = new Set([
  "json",
  "local",
  "once",
  "no",
  "reversed",
  "help",
  "enemy",
  "all",
  "rest",
]);
const argv = process.argv.slice(2);
const flags = new Map<string, string>();
const positional: string[] = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i]!;
  if (a === "-s") flags.set("session", argv[++i] ?? "");
  else if (a === "-n") flags.set("n", argv[++i] ?? "");
  else if (a === "-h") flags.set("help", "true");
  else if (a.startsWith("--")) {
    const [k, v] = a.slice(2).split("=", 2) as [string, string | undefined];
    if (v !== undefined) flags.set(k, v);
    else if (BOOL_FLAGS.has(k)) flags.set(k, "true");
    else flags.set(k, argv[++i] ?? "");
  } else positional.push(a);
}
const flag = (k: string) => flags.get(k);
const has = (k: string) => flags.get(k) === "true";
const json = has("json");

const root = resolve(import.meta.dir, "../../..");
const home = process.env.ASTERISM_HOME ?? join(root, ".asterism");
const sessionName = flag("session") ?? process.env.ASTERISM_SESSION ?? "default";
const sessionsDir = join(home, "play");
const sessionFile = join(sessionsDir, `${sessionName}.json`);

const out = (s: string) => console.log(s);
const die = (msg: string, code = 1): never => {
  console.error(msg);
  process.exit(code);
};

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------

const Session = Schema.Struct({
  server: Schema.String,
  code: Schema.String,
  token: Schema.String,
  seat: Schema.Literals([0, 1]),
  name: Schema.String,
  legal: Schema.optionalKey(
    Schema.Struct({ version: Schema.Int, actions: Schema.Array(ActionSchema) }),
  ),
});
type Session = typeof Session.Type;

const loadSession = (): Session | null =>
  existsSync(sessionFile)
    ? Schema.decodeUnknownSync(Session)(JSON.parse(readFileSync(sessionFile, "utf8")))
    : null;
const saveSession = (s: Session) => {
  mkdirSync(sessionsDir, { recursive: true });
  writeFileSync(sessionFile, JSON.stringify(s, null, 2));
};
const needSession = () =>
  loadSession() ??
  die(`No session "${sessionName}". Run 'create' or 'join <CODE>' first (or pass --session).`);

const stackPorts = (): { server?: number; web?: number } => {
  try {
    return JSON.parse(readFileSync(join(home, "stack.json"), "utf8"));
  } catch {
    return {};
  }
};

const serverUrl = (session: Session | null) => {
  if (has("local")) return "local";
  return (
    flag("server") ||
    process.env.ASTERISM_SERVER ||
    session?.server ||
    `ws://localhost:${stackPorts().server ?? 4510}/rpc`
  );
};

/** A backend that has passed the version handshake (exit 4 with a clear message if not). */
const backendFor = async (url: string): Promise<Backend> => {
  const b = url === "local" ? localBackend(join(home, "local-store.json")) : remoteBackend(url);
  const hello = await b.hello();
  if (Result.isFailure(hello) && hello.failure.code === "Outdated")
    die(
      `This CLI speaks protocol v${PROTOCOL_VERSION} but ${url} speaks another version. Update this checkout (git pull) or point --server at a matching server.`,
      4,
    );
  return b;
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const errText = (e: ActError) => `${e._tag}/${e.code}: ${e.message}`;

const unwrap = <A>(r: Result.Result<A, ActError>): A =>
  Result.isSuccess(r) ? r.success : die(`ERROR ${errText(r.failure)}`, 2);

/**
 * `--deck-file F`: a custom list, either JSON `{ greatWork, cards }` or card ids separated by
 * whitespace/commas (a Great Work id among them, or `--gw`, sets the Great Work).
 * Otherwise `--deck <preset>` (or `fallback`) with an optional `--gw` swap.
 */
const deckChoice = (fallback: string, preset = flag("deck") ?? fallback): DeckChoice => {
  const gw = flag("gw");
  const file = flag("deck-file");
  if (!file) return gw ? { preset, greatWork: gw } : { preset };
  const text = (() => {
    try {
      return readFileSync(file, "utf8");
    } catch (e) {
      return die(`Cannot read ${file}: ${String(e)}`);
    }
  })();
  const fromJson = Result.try(() => JSON.parse(text)).pipe(
    Result.flatMap((v) => Schema.decodeUnknownResult(DeckList)(v)),
  );
  const isGw = (id: string) => CARDS[id]?.type === "greatWork";
  const ids = text.split(/[\s,]+/).filter(Boolean);
  // Either format is checked here, exactly as the server will, before anything is sent.
  const choice: DeckChoice = Result.isSuccess(fromJson)
    ? { custom: { greatWork: gw ?? fromJson.success.greatWork, cards: fromJson.success.cards } }
    : {
        custom: {
          greatWork:
            gw ?? ids.find(isGw) ?? die(`${file}: no Great Work in the list; add one or pass --gw`),
          cards: ids.filter((id) => !isGw(id)),
        },
      };
  const r = resolveDeck(choice);
  return Result.isSuccess(r) ? choice : die(`Bad deck in ${file}: ${r.failure.message}`, 2);
};

const parseRules = (s: string): RulesOverrides => {
  const o: Record<string, string | number | boolean> = {};
  for (const pair of s.split(",").filter(Boolean)) {
    const [k, v = ""] = pair.split("=");
    if (!k) continue;
    o[k] = v === "true" ? true : v === "false" ? false : Number.isNaN(Number(v)) ? v : Number(v);
  }
  const r = Schema.decodeUnknownResult(RulesOverrides)(o);
  return Result.isSuccess(r) ? r.success : die(`Bad rules "${s}": ${String(r.failure)}`);
};

const snapshotOf = async (b: Backend, s: Session, since?: number) =>
  unwrap(
    await b.snapshot({ code: s.code, token: s.token, ...(since !== undefined ? { since } : {}) }),
  );

const toRendered = (snap: Snapshot) => ({ ...snap, log: snap.events });

const legalFor = (view: PlayerView) => legalActions(stateFromView(view), view.seat);

const ID_PREFIX = "id:";
const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

/** The card at a cell on `mat`, or null. */
const atCell = (view: PlayerView, mat: Seat, ref: string) => {
  const cell = parseCell(ref);
  if (!cell || cell.x >= view.config.cols || cell.y >= view.config.rows) return null;
  return view.mats[mat][cell.y * view.config.cols + cell.x]?.id ?? null;
};

/**
 * Resolve a card reference. `id:<id>` is always an id. Otherwise, by zone:
 * hand: hand position (1..), an id in hand, or a unique name match;
 * mat: a cell on `mats` in order (your mat first), else a card id on either mat.
 */
const resolveCard = (
  view: PlayerView,
  ref: string,
  zone: "hand" | "mat",
  mats: ReadonlyArray<Seat> = [view.seat],
) => {
  if (ref.startsWith(ID_PREFIX)) {
    const id = ref.slice(ID_PREFIX.length);
    const known = zone === "hand" ? view.hand.some((h) => h.id === id) : locate(view, id) !== null;
    return known
      ? id
      : die(`No card with id ${id} ${zone === "hand" ? "in your hand" : "on the mats"}`);
  }
  if (zone === "hand") {
    const n = Number(ref);
    if (Number.isInteger(n) && n >= 1 && n <= view.hand.length) return view.hand[n - 1]!.id;
    if (view.hand.some((h) => h.id === ref)) return ref;
    const matches = view.hand.filter((h) =>
      nameIn(view)(h.id).toLowerCase().includes(ref.toLowerCase()),
    );
    if (matches.length === 1) return matches[0]!.id;
    if (matches.length > 1)
      die(`"${ref}" matches several cards in hand: ${matches.map((m) => m.id).join(", ")}`);
    return die(
      `Cannot find "${ref}" in your hand (use a position 1..${view.hand.length}, a name, or id:<id>)`,
    );
  }
  if (parseCell(ref)) {
    for (const mat of mats) {
      const id = atCell(view, mat, ref);
      if (id) return id;
    }
    return die(`No card at ${ref} on ${mats.length > 1 ? "either mat" : "your mat"}`);
  }
  if (locate(view, ref)) return ref;
  return die(`Cannot find card "${ref}" (use a cell like b2, or id:<id>)`);
};

/** Act and print what happened. */
const act = async (b: Backend, s: Session, action: Action, expectedVersion?: number) => {
  const before = await snapshotOf(b, s);
  const r = await b.act({
    code: s.code,
    token: s.token,
    action,
    ...(expectedVersion !== undefined ? { expectedVersion } : {}),
  });
  if (Result.isFailure(r)) {
    if (json) out(JSON.stringify({ ok: false, error: r.failure }));
    return die(`ERROR ${errText(r.failure)}`, 2);
  }
  const after = await snapshotOf(b, s, before.version);
  const { legal: _stale, ...fresh } = s;
  saveSession(fresh);
  if (json)
    return out(
      JSON.stringify({ ok: true, version: after.version, events: after.events, view: after.view }),
    );
  const view = after.view;
  out(`ok v${after.version}`);
  for (const e of after.events) out(`  ${describeEvent(e, view ? nameIn(view) : undefined)}`);
  // An open prompt says everything the status line would.
  out((view && renderPrompt(view)) ?? statusLine(after.role, after.lobby, view));
};

const PLACEMENTS = {
  upright: "upright",
  up: "upright",
  reversed: "reversed",
  rev: "reversed",
  down: "down",
  facedown: "down",
  "face-down": "down",
} as const;

const parsePlacement = (word: string) =>
  Object.hasOwn(PLACEMENTS, word.toLowerCase())
    ? PLACEMENTS[word.toLowerCase() as keyof typeof PLACEMENTS]
    : die(`Unknown placement "${word}". Use upright, reversed or down.`, 2);

/** The legal action matching `pred`, or exit with the same reason the engine would give. */
const findAction = (view: PlayerView, pred: (a: Action) => boolean, what: string) =>
  legalFor(view).find(pred) ??
  die(
    view.winner !== null
      ? "The game is over."
      : view.waitingOn !== null && view.waitingOn !== view.seat
        ? "Waiting on the other player."
        : view.waitingOn === null && view.active !== view.seat
          ? "It is not your turn."
          : `Not legal right now: ${what}. Try 'legal'.`,
    2,
  );

const sameCell = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

const [cmd = "help", ...rest] = positional;

if (cmd === "help" || has("help")) {
  out(HELP);
  process.exit(0);
}

if (cmd === "decks") {
  for (const d of PRESET_DECKS)
    out(`${d.id.padEnd(10)} ${d.name}: ${d.plan} (Great Work: ${d.greatWork})`);
  out("\nGreat Works (swap with --gw):");
  for (const c of CARD_LIST.filter((c) => c.type === "greatWork"))
    out(`  ${c.id.padEnd(18)} ${c.text}`);
  process.exit(0);
}

if (cmd === "pool") {
  for (const c of CARD_LIST.filter((c) => c.type !== "greatWork"))
    out(`${c.id.padEnd(22)} ${c.type === "major" ? "major " : "lesser"} p${c.power} ${c.text}`);
  process.exit(0);
}

if (cmd === "sessions") {
  if (!existsSync(sessionsDir)) process.exit(0);
  for (const f of readdirSync(sessionsDir).filter((f) => f.endsWith(".json"))) {
    const s = Schema.decodeUnknownSync(Session)(
      JSON.parse(readFileSync(join(sessionsDir, f), "utf8")),
    );
    out(
      `${f.replace(/\.json$/, "").padEnd(12)} room ${s.code} seat P${s.seat + 1} (${s.name}) via ${s.server}`,
    );
  }
  process.exit(0);
}

if (cmd === "create") {
  const url = serverUrl(null);
  const b = await backendFor(url);
  const name = flag("name") ?? `P1-${sessionName}`;
  const rules = flag("rules");
  const r = unwrap(
    await b.createRoom({
      name,
      deck: deckChoice("orrery"),
      ...(rules ? { rules: parseRules(rules) } : {}),
    }),
  );
  saveSession({ server: url, code: r.code, token: r.token, seat: 0, name });
  if (json) out(JSON.stringify(r));
  else
    out(
      `Created room ${r.code}. You are P1 (seat 0), session "${sessionName}".\nOpponent: join ${r.code}   Then both: ready`,
    );
  await b.close();
  process.exit(0);
}

if (cmd === "join") {
  const code = rest[0] ?? die("Usage: join <CODE>");
  const url = serverUrl(null);
  const b = await backendFor(url);
  const name = flag("name") ?? `P2-${sessionName}`;
  const r = unwrap(await b.joinRoom({ code, name, deck: deckChoice("choir") }));
  saveSession({ server: url, code: r.code, token: r.token, seat: 1, name });
  if (json) out(JSON.stringify(r));
  else out(`Joined room ${r.code} as P2 (seat 1), session "${sessionName}". Next: ready`);
  await b.close();
  process.exit(0);
}

/** `--bot`: a level, or random. Sharp unless told otherwise. */
const chosenBot = (): Bot => {
  const name = flag("bot") ?? "sharp";
  if (name === "random") return randomBot;
  const level = BOT_LEVELS.find((l) => l === name);
  return level ? botFor(level) : die(`No bot "${name}": use ${BOT_LEVELS.join(", ")} or random.`);
};

if (cmd === "soak") {
  const url = serverUrl(loadSession());
  if (url === "local") die("soak runs through a real server, not --local.");
  const rules = flag("rules");
  const ok = await soak({
    servers: [url, flag("server2") ?? url],
    games: Number(flag("games") ?? 50),
    parallel: Number(flag("parallel") ?? 4),
    bot: chosenBot(),
    ...(rules ? { rules: parseRules(rules) } : {}),
    log: out,
  });
  process.exit(ok ? 0 : 1);
}

const session = needSession();
const backend = await backendFor(serverUrl(session));
const finish = async (code = 0) => {
  await backend.close();
  process.exit(code);
};

switch (cmd) {
  case "info": {
    out(
      JSON.stringify(
        { session: sessionName, ...session, legal: undefined, token: session.token },
        null,
        2,
      ),
    );
    break;
  }
  case "ready": {
    const r = unwrap(
      await backend.setReady({ code: session.code, token: session.token, ready: !has("no") }),
    );
    const snap = await snapshotOf(backend, session);
    out(`ok v${r.version}. ${statusLine(snap.role, snap.lobby, snap.view)}`);
    break;
  }
  case "deck": {
    const preset =
      rest[0] ??
      (flag("deck-file")
        ? ""
        : die("Usage: deck <preset> [--gw <greatWork>] | deck --deck-file F"));
    const deck = deckChoice(preset, preset);
    unwrap(await backend.setDeck({ code: session.code, token: session.token, deck }));
    out(
      `ok, ${"custom" in deck ? `custom deck (${deck.custom.greatWork})` : `deck ${deck.preset}${deck.greatWork ? ` with ${deck.greatWork}` : ""}`}. Ready up again.`,
    );
    break;
  }
  case "rules": {
    const rules = parseRules(rest[0] ?? "");
    unwrap(await backend.setRules({ code: session.code, token: session.token, rules }));
    const snap = await snapshotOf(backend, session);
    out(`ok, rules: ${JSON.stringify(snap.lobby.rules)}`);
    break;
  }
  case "state": {
    const snap = await snapshotOf(backend, session);
    if (json) out(JSON.stringify(snap));
    else out(renderState(toRendered(snap), Number(flag("log") ?? 12)));
    break;
  }
  case "log": {
    const snap = await snapshotOf(backend, session);
    const n = Number(flag("n") ?? 40);
    for (const e of snap.events.slice(-n))
      out(describeEvent(e, snap.view ? nameIn(snap.view) : undefined));
    break;
  }
  case "legal": {
    const snap = await snapshotOf(backend, session);
    const view = snap.view;
    if (!view || snap.lobby.status !== "playing") {
      out(statusLine(snap.role, snap.lobby, view));
      break;
    }
    // Plays first, grouped by card, mat and placement (cells in mat order), so each group
    // is one contiguous range of numbers; then everything else in engine order.
    const legal = legalFor(view);
    const placements = ["upright", "reversed", "down"];
    const cellKey = (c: Cell) => c.y * view.config.cols + c.x;
    const plays = legal
      .flatMap((a) => (a.type === "play" ? [a] : []))
      .sort(
        (a, b) =>
          view.hand.findIndex((h) => h.id === a.card) -
            view.hand.findIndex((h) => h.id === b.card) ||
          Number((a.mat ?? view.seat) !== view.seat) - Number((b.mat ?? view.seat) !== view.seat) ||
          placements.indexOf(a.placement) - placements.indexOf(b.placement) ||
          cellKey(a.cell) - cellKey(b.cell),
      );
    const actions: ReadonlyArray<Action> = [
      ...plays,
      ...legal.filter((a) => a.type !== "play"),
      { type: "concede" },
    ];
    saveSession({ ...session, legal: { version: snap.version, actions } });
    const type = flag("type");
    const rows = actions
      .map((a, i) => ({ n: i + 1, action: a, text: describeAction(view, a) }))
      .filter(
        (r) =>
          !type || r.action.type === type || (type === "pick" && r.action.type.startsWith("pick")),
      );
    if (json) out(JSON.stringify({ version: snap.version, actions: rows }));
    else {
      if (!isMyMove({ ...snap, log: [] })) out(`(${statusLine(snap.role, snap.lobby, view)})`);
      out(`Legal actions at v${snap.version} (do <n>):`);
      // Plays collapse to one line per card, mat and placement unless --all or --type play.
      const expand = has("all") || type === "play";
      let i = 0;
      while (i < rows.length) {
        const r = rows[i]!;
        const a = r.action;
        if (expand || a.type !== "play") {
          out(`${String(r.n).padStart(4)}. ${r.text}`);
          i++;
          continue;
        }
        let j = i;
        const same = (x: Action) =>
          x.type === "play" &&
          x.card === a.card &&
          x.placement === a.placement &&
          (x.mat ?? view.seat) === (a.mat ?? view.seat);
        while (j < rows.length && same(rows[j]!.action)) j++;
        const group = rows.slice(i, j);
        const cells = group.map((g) => (g.action.type === "play" ? cellName(g.action.cell) : ""));
        const range = group.length === 1 ? `${r.n}` : `${r.n}-${group[group.length - 1]!.n}`;
        const where = (a.mat ?? view.seat) !== view.seat ? " on the ENEMY mat" : "";
        const how = a.placement === "down" ? "face down" : a.placement;
        out(
          `${range.padStart(9)}. play ${a.card} ${nameIn(view)(a.card)} ${how}${where} at ${cells.join(" ")}`,
        );
        i = j;
      }
      if (!expand && plays.length > 0)
        out(
          "Plays are grouped: count along the range, or: play <card> <cell> [placement]. --all lists each.",
        );
    }
    break;
  }
  case "do": {
    const arg = rest.join(" ").trim() || die("Usage: do <n> | do '<action json>'");
    if (/^\d+$/.test(arg)) {
      const stored = session.legal ?? die("Run 'legal' first (do <n> uses its numbering).");
      const action =
        stored.actions[Number(arg) - 1] ?? die(`No action ${arg} in the last 'legal' list.`);
      await act(backend, session, action, stored.version);
    } else {
      const parsed = Result.try(() => JSON.parse(arg));
      if (Result.isFailure(parsed))
        die(`Not a number or JSON: ${arg}\nUsage: do <n> | do '{"type":"endTurn"}'`, 2);
      const action = Schema.decodeUnknownResult(ActionSchema)(Result.getOrUndefined(parsed));
      if (Result.isFailure(action)) die(`Not a valid action: ${String(action.failure)}`, 2);
      else await act(backend, session, action.success);
    }
    break;
  }
  case "play": {
    const snap = await snapshotOf(backend, session);
    const view = snap.view ?? die("No game in progress.");
    const card = resolveCard(
      view,
      rest[0] ?? die("Usage: play <card> <cell> [upright|reversed|down]"),
      "hand",
    );
    const cell = parseCell(rest[1] ?? "") ?? die("Give a cell like b2.");
    const placement = parsePlacement(rest[2] ?? "upright");
    const mat: Seat = has("enemy") ? (view.seat === 0 ? 1 : 0) : view.seat;
    const action = findAction(
      view,
      (a) =>
        a.type === "play" &&
        a.card === card &&
        sameCell(a.cell, cell) &&
        a.placement === placement &&
        (a.mat ?? view.seat) === mat,
      `play ${card} at ${cellName(cell)} ${placement}`,
    );
    await act(backend, session, action, snap.version);
    break;
  }
  case "flip": {
    const snap = await snapshotOf(backend, session);
    const view = snap.view ?? die("No game in progress.");
    const card = resolveCard(view, rest[0] ?? die("Usage: flip <cell|id:ID> [--reversed]"), "mat", [
      view.seat,
      other(view.seat),
    ]);
    await act(backend, session, { type: "flip", card, reversed: has("reversed") }, snap.version);
    break;
  }
  case "invoke": {
    const snap = await snapshotOf(backend, session);
    const view = snap.view ?? die("No game in progress.");
    if (rest.length === 0) die("Usage: invoke <cell> <cell> ... (start first)");
    const path = rest.map((r) => resolveCard(view, r, "mat"));
    await act(backend, session, { type: "invoke", path }, snap.version);
    break;
  }
  case "pick": {
    const snap = await snapshotOf(backend, session);
    const view = snap.view ?? die("No game in progress.");
    const prompt = view.prompt ?? die("No prompt is waiting on you.");
    const ref = rest.join(" ") || die("Usage: pick <cell|id:ID|name>");
    if (prompt.type === "chooseHandCard") {
      const card = resolveCard(view, ref, "hand");
      if (!prompt.options.includes(card)) die(`Not an option: ${ref}`);
      await act(backend, session, { type: "pickCard", card }, snap.version);
    } else if (prompt.type === "chooseCell") {
      const cell = parseCell(ref) ?? die("This prompt wants a cell, like c2.");
      await act(backend, session, { type: "pickCell", cell }, snap.version);
    } else {
      const ids =
        prompt.type === "chooseDeckCard" ? prompt.options.map((o) => o.id) : prompt.options;
      const mats: ReadonlyArray<Seat> = has("enemy")
        ? [other(view.seat)]
        : [view.seat, other(view.seat)];
      const card = ref.startsWith(ID_PREFIX)
        ? ref.slice(ID_PREFIX.length)
        : parseCell(ref)
          ? (mats.map((m) => atCell(view, m, ref)).find((id) => id !== null && ids.includes(id)) ??
            die(`No option at ${ref} on ${mats.length > 1 ? "either mat" : "the enemy mat"}`))
          : ids.includes(ref)
            ? ref
            : (() => {
                // Search prompts: a card name.
                const named = ids.filter((id) =>
                  nameIn(view)(id).toLowerCase().includes(ref.toLowerCase()),
                );
                return named.length === 1
                  ? named[0]!
                  : die(
                      named.length > 1
                        ? `"${ref}" matches several options: ${named.join(", ")}`
                        : `Not an option: ${ref}`,
                    );
              })();
      if (!ids.includes(card)) die(`Not an option: ${ref}`);
      await act(backend, session, { type: "pickCard", card }, snap.version);
    }
    break;
  }
  case "skip":
    await act(backend, session, { type: has("rest") ? "skipRest" : "skip" });
    break;
  case "mulligan":
    await act(backend, session, { type: "mulligan" });
    break;
  case "offer": {
    const snap = await snapshotOf(backend, session);
    const view = snap.view ?? die("No game in progress.");
    const [a, b] = [0, 1].map((i) => rest[i] ?? die("Usage: offer <card> <card>")) as [
      string,
      string,
    ];
    const cards = [resolveCard(view, a, "hand"), resolveCard(view, b, "hand")] as const;
    await act(backend, session, { type: "offer", cards }, snap.version);
    break;
  }
  case "end":
    await act(backend, session, { type: "endTurn" });
    break;
  case "concede":
    await act(backend, session, { type: "concede" });
    break;
  case "emote": {
    const emote = Schema.decodeUnknownResult(EmoteSchema)(rest[0]);
    if (Result.isFailure(emote)) die(`Emotes: ${EMOTES.join(", ")}`);
    else
      unwrap(
        await backend.emote({ code: session.code, token: session.token, emote: emote.success }),
      );
    out("ok");
    break;
  }
  case "wait": {
    const timeout = Number(flag("timeout") ?? 300) * 1000;
    const s = await backend.waitFor(
      { code: session.code, token: session.token },
      myTurnOrOver,
      timeout,
    );
    if (!s) {
      out("timeout: still not your move");
      await finish(3);
    } else if (json) out(JSON.stringify(s));
    else out(renderState(s, 8));
    break;
  }
  case "bot": {
    const bot = chosenBot();
    const once = has("once");
    let turn: number | null = null;
    const delay = Number(flag("delay") ?? 0);
    let moves = 0;
    while (true) {
      const s: RoomState | null = await backend.waitFor(
        { code: session.code, token: session.token },
        (st) => myTurnOrOver(st),
        Number(flag("timeout") ?? 600) * 1000,
      );
      if (!s) {
        out("timeout waiting for my move");
        await finish(3);
        break;
      }
      const view = s.view;
      if (!view || s.lobby.status !== "playing") {
        out(statusLine(s.role, s.lobby, view));
        break;
      }
      if (once && turn !== null && view.turn !== turn) break;
      turn = view.turn;
      const action = bot(view, legalFor(view), moves * 7919 + s.version);
      const r = await backend.act({
        code: session.code,
        token: session.token,
        action,
        expectedVersion: s.version,
      });
      if (Result.isFailure(r)) {
        if (r.failure._tag === "RoomError" && r.failure.code === "StaleVersion") continue;
        die(`ERROR ${errText(r.failure)} on ${JSON.stringify(action)}`, 2);
      } else out(`v${r.success.version} ${describeAction(view, action)}`);
      moves++;
      // One turn: stop when it ends, or once an answer given during the opponent's turn is in.
      if (once && (action.type === "endTurn" || view.active !== view.seat)) break;
      if (delay > 0) await Bun.sleep(delay);
    }
    break;
  }
  case "screenshot": {
    if (session.server === "local")
      die("screenshot needs a real server: the web client cannot see --local rooms.");
    const file = rest[0] ?? die("Usage: screenshot <out.png>");
    const web =
      flag("web") ?? process.env.ASTERISM_WEB ?? `http://localhost:${stackPorts().web ?? 4520}`;
    const { chromium } = await import("playwright");
    const browser = await chromium
      .launch()
      .catch((e: unknown) =>
        die(
          `Could not start headless Chromium: ${String(e).split("\n")[0]}\nInstall it once with: cd tools/play && vp exec playwright install chromium-headless-shell`,
        ),
      );
    const page = await browser.newPage({
      viewport: { width: Number(flag("width") ?? 1600), height: Number(flag("height") ?? 1000) },
    });
    // The web client connects to localStorage["asterism:server"] when set: point it at this
    // session's server so seats on a non-default server render too.
    await page.addInitScript((server: string) => {
      localStorage.setItem("asterism:server", server);
    }, session.server);
    const url = roomUrl(web, session.code, session.token);
    await page.goto(url, { waitUntil: "networkidle", timeout: 30_000 }).catch(() => undefined);
    await page.waitForTimeout(Number(flag("settle") ?? 1500));
    await page.screenshot({ path: file, fullPage: true });
    await browser.close();
    out(`saved ${resolve(file)} (${url.replace(/#.*/, "#token=…")})`);
    break;
  }
  default:
    die(`Unknown command "${cmd}". Run 'help'.`);
}
await finish(0);
