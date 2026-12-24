/**
 * Bot-vs-bot simulation across every preset deck pairing.
 *
 *   vp run sim                         # 20 games per ordered pairing, sharp bots
 *   vp run sim -- --games 50 --bot random
 *   vp run sim -- --log 7 --decks orrery,unmaking   # print one full game log for seed 7
 *   vp run sim -- --rules resolution=end,cols=6,rows=4
 *   vp run sim -- --gw orrery=pilgrims-road,choir=sealed-vault
 *   vp run sim -- --sweep --games 6      # one summary row per mat preset and rules variant
 *
 * Games are dealt out to `--jobs` processes (default 8, or SIM_JOBS). Results depend only on the
 * seeds, never on the number of jobs.
 */
import { execFile } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { Result } from "effect";
import {
  type Action,
  type Bot,
  type GameEvent,
  type GameState,
  type PresetDeck,
  type RulesConfig,
  CARDS,
  BOT_LEVELS,
  botFor,
  CARD_LIST,
  PRESET_DECKS,
  actingSeat,
  applyAction,
  createGame,
  describeEvent,
  goalProgress,
  legalActions,
  MAT_PRESETS,
  makeRules,
  randomBot,
  viewFor,
} from "../src/index.ts";

const args = process.argv.slice(2);
// TEMP-LOAD-LIMIT: this machine is overloaded, so sims run on Forge.
if (!args.includes("--shard") && !process.env.FORGE_OUTPUT) {
  console.error(
    "[load limit] Running on Forge (owner's order). Call ~/.cache/asterism-pass/bin/fsim directly; for your own scripts: fsim --script file.ts [args]. A 224-game matrix takes about 8 s there, so use bigger samples. Never run sims or benchmarks locally.",
  );
  const { spawnSync } = await import("node:child_process");
  process.exit(
    spawnSync(
      `${process.env.HOME}/.cache/asterism-pass/bin/fsim`,
      args.filter((a, i) => a !== "--jobs" && args[i - 1] !== "--jobs"),
      { stdio: "inherit" },
    ).status ?? 1,
  );
}
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const games = Number(flag("games") ?? 20);
const botNamed = (name = "sharp"): Bot => {
  if (name === "random") return randomBot;
  const level = BOT_LEVELS.find((l) => l === name);
  if (!level) throw new Error(`no bot ${name}: use random, ${BOT_LEVELS.join(", ")}`);
  return botFor(level);
};
const bot = botNamed(flag("bot"));
// --vs steady: seat 1 is played by another bot.
const bot2 = flag("vs") ? botNamed(flag("vs")) : bot;
const logSeed = flag("log");
const parseRules = (s: string | undefined) => {
  const out: Record<string, string | number | boolean> = {};
  for (const pair of (s ?? "").split(",").filter(Boolean)) {
    const [k, v] = pair.split("=");
    out[k!] =
      v === "true" ? true : v === "false" ? false : Number.isNaN(Number(v)) ? v! : Number(v);
  }
  return makeRules(out as Partial<RulesConfig>);
};
const rules = parseRules(flag("rules"));
const deckFilter = flag("decks")?.split(",");
// --gw orrery=pilgrims-road swaps a preset's Great Work (to test the ones no preset uses).
const gwSwaps = new Map(
  (flag("gw") ?? "")
    .split(",")
    .filter(Boolean)
    .map((p) => p.split("=") as [string, string]),
);
// --goals grand-orrery=11,four-winds=4x9 overrides Great Work targets (`n`, or `n`x`size`) for tuning.
for (const pair of (flag("goals") ?? "").split(",").filter(Boolean)) {
  const [id, v = ""] = pair.split("=");
  const def = CARDS[id ?? ""];
  if (!def?.goal) throw new Error(`no Great Work ${id}`);
  const [n, size] = v.split("x");
  Object.assign(def, {
    goal: {
      ...def.goal,
      n: Number(n),
      ...(size && "size" in def.goal ? { size: Number(size) } : {}),
    },
  });
}
const decks = PRESET_DECKS.filter((d) => !deckFilter || deckFilter.includes(d.id)).map((d) =>
  gwSwaps.has(d.id) ? { ...d, greatWork: gwSwaps.get(d.id)! } : d,
);

type Outcome = {
  state: GameState;
  events: GameEvent[];
  steps: number;
  stalled: boolean;
  /** Times the player nearer their Great Work changed. */
  leadChanges: number;
  held: number;
  /** Each player's progress when their own last turn ended, 0 to 1. */
  reached: readonly [number, number];
};

const MAX_STEPS = 4000;

const play = (a: PresetDeck, b: PresetDeck, seed: string, config = rules): Outcome => {
  const created = createGame(config, [a, b], seed);
  if (Result.isFailure(created)) throw new Error(created.failure.message);
  let state = created.success;
  const events: GameEvent[] = [];
  let steps = 0;
  let leader: number | null = null;
  let leadChanges = 0;
  let held = 0;
  const reached: [number, number] = [0, 0];
  while (state.winner === null && steps < MAX_STEPS) {
    const seat = actingSeat(state)!;
    const legal = legalActions(state, seat);
    const action: Action = (seat === 0 ? bot : bot2)(
      viewFor(state, seat),
      legal,
      steps * 7919 + seed.length,
    );
    const r = applyAction(state, seat, action);
    if (Result.isFailure(r))
      throw new Error(`Bot chose illegal ${JSON.stringify(action)}: ${r.failure.message}`);
    state = r.success.state;
    events.push(...r.success.events);
    steps++;
    if (action.type === "endTurn") {
      held += state.players[seat].hand.length;
      const [p, q] = [goalProgress(state, 0), goalProgress(state, 1)];
      const d = p.current / p.target - q.current / q.target;
      const own = seat === 0 ? p : q;
      reached[seat] = own.current / own.target;
      const ahead: number | null = d > 0.001 ? 0 : d < -0.001 ? 1 : leader;
      if (leader !== null && ahead !== leader) leadChanges++;
      leader = ahead;
    }
  }
  return { state, events, steps, stalled: state.winner === null, leadChanges, held, reached };
};

if (logSeed !== undefined) {
  const [a, b] = [decks[0]!, decks[1] ?? decks[0]!];
  const out = play(a, b, logSeed);
  console.log(`${a.name} (P1) vs ${b.name} (P2), seed ${logSeed}\n`);
  const nameOf = (id: string) => {
    const def = out.state.cards[id]?.def;
    return def
      ? `${CARDS[def]?.name ?? def}${CARDS[def]?.suit ? ` (${CARDS[def]!.suit})` : ""}`
      : id;
  };
  for (const e of out.events) if (e.type !== "drew") console.log(describeEvent(e, nameOf));
  process.exit(0);
}

/** Every mat preset, then each rules option flipped away from v0 on its own. */
const SWEEP: ReadonlyArray<[string, Partial<RulesConfig>]> = [
  ...Object.entries(MAT_PRESETS).map(([k, v]): [string, Partial<RulesConfig>] => [`mat ${k}`, v]),
  ["resolution=end", { resolution: "end" }],
  ["pathLength=cards", { pathLength: "cards" }],
  ["reversed=effectOnly", { reversed: "effectOnly" }],
  ["flipCost=free", { flipCost: "free" }],
  ["hexPlay", { hexPlay: true }],
  ["fullMat=replace", { fullMat: "replace" }],
  ["firstPlayerDraws", { firstPlayerDraws: true }],
  ["sigilCap=0 (none)", { sigilCap: 0 }],
];

// ---------------------------------------------------------------------------
// Tallies: plain JSON, so worker processes can send theirs back to be added up.
// ---------------------------------------------------------------------------

type DeckTally = { w: number; l: number; d: number; winTurns: number[]; shortBy: number[] };
type CardTally = {
  played: number;
  onPath: number;
  resolved: number;
  skipped: number;
  /** Games in which its owner played it, and how many of those the owner won. */
  games: number;
  wins: number;
};
type Tally = {
  total: number;
  firstWins: number;
  draws: number;
  stalls: number;
  lengths: number[];
  leadChanges: number;
  /** Progress of the loser when the game ended, 0 to 1. */
  loser: number[];
  /** The same as their own last turn ended, before the winning turn undid any of it. */
  loserReached: number[];
  /** Effects that touched the enemy, per op. */
  hits: Record<string, number>;
  enemyPlays: number;
  plays: number;
  firstRow: number;
  steps: number;
  leaps: number;
  invokes: number;
  /** Invokes of a single card. */
  solos: number;
  offers: number;
  extraPlays: number;
  /** Cards in hand as each turn ends, summed, and the number of turns. */
  held: number;
  turns: number;
  decks: Record<string, DeckTally>;
  pairs: Record<string, number>;
  cards: Record<string, CardTally>;
  ops: Record<string, number>;
};

const emptyTally = (): Tally => ({
  total: 0,
  firstWins: 0,
  draws: 0,
  stalls: 0,
  lengths: [],
  leadChanges: 0,
  loser: [],
  loserReached: [],
  hits: {},
  enemyPlays: 0,
  plays: 0,
  firstRow: 0,
  steps: 0,
  leaps: 0,
  invokes: 0,
  solos: 0,
  offers: 0,
  extraPlays: 0,
  held: 0,
  turns: 0,
  decks: {},
  pairs: {},
  cards: {},
  ops: {},
});

const record = (t: Tally, a: PresetDeck, b: PresetDeck, out: Outcome) => {
  const { state, events } = out;
  const perPlayer = Math.ceil(state.turn / 2);
  const winner = typeof state.winner === "number" ? state.winner : null;
  t.total++;
  t.lengths.push(perPlayer);
  t.leadChanges += out.leadChanges;
  t.held += out.held;
  t.turns += state.turn;
  if (out.stalled) t.stalls++;
  if (state.winner === "draw") t.draws++;
  if (winner === 0) t.firstWins++;
  for (const [deck, seat] of [
    [a, 0],
    [b, 1],
  ] as const) {
    const rec = (t.decks[deck.id] ??= { w: 0, l: 0, d: 0, winTurns: [], shortBy: [] });
    if (winner === seat) {
      rec.w++;
      rec.winTurns.push(perPlayer);
      const foe = seat === 0 ? b : a;
      t.pairs[`${deck.id}>${foe.id}`] = (t.pairs[`${deck.id}>${foe.id}`] ?? 0) + 1;
      continue;
    }
    const prog = goalProgress(state, seat);
    rec.shortBy.push(prog.current / prog.target);
    if (winner === null) rec.d++;
    else {
      rec.l++;
      t.loser.push(prog.current / prog.target);
      t.loserReached.push(out.reached[seat]);
    }
  }
  const use = (def: string) =>
    (t.cards[def] ??= { played: 0, onPath: 0, resolved: 0, skipped: 0, games: 0, wins: 0 });
  const seen = new Set<string>();
  for (const e of events) {
    if (e.type === "played") {
      const card = state.cards[e.card]!;
      const u = use(card.def);
      u.played++;
      if (!seen.has(e.card)) {
        seen.add(e.card);
        u.games++;
        if (winner === card.owner) u.wins++;
      }
      if (e.mat !== e.seat) t.enemyPlays++;
      else {
        t.plays++;
        if (e.cell.y === 0) t.firstRow++;
      }
    }
    if (e.type === "invoked") {
      t.invokes++;
      if (e.path.length === 1) t.solos++;
      for (const id of e.path) use(state.cards[id]?.def ?? "?").onPath++;
      for (let i = 1; i < e.cells.length; i++) {
        t.steps++;
        const from = e.cells[i - 1]!;
        const to = e.cells[i]!;
        if (Math.abs(from.x - to.x) + Math.abs(from.y - to.y) >= 3) t.leaps++;
      }
    }
    if (e.type === "offered") t.offers++;
    if (e.type === "effect") {
      if (e.op === "extraPlay") t.extraPlays++;
      if (e.kind === "harm") t.hits[e.op] = (t.hits[e.op] ?? 0) + 1;
      use(e.def).resolved++;
      t.ops[e.op] = (t.ops[e.op] ?? 0) + 1;
    }
    if (e.type === "skipped") use(e.def).skipped++;
  }
};

/** Add `b` into `a`: numbers sum, lists join, records merge key by key. */
const merge = <T>(a: T, b: T): T => {
  if (typeof a === "number" && typeof b === "number") return (a + b) as T;
  if (Array.isArray(a) && Array.isArray(b)) return [...a, ...b] as T;
  if (a && b && typeof a === "object" && typeof b === "object") {
    const out = { ...a } as Record<string, unknown>;
    for (const [k, v] of Object.entries(b)) out[k] = k in out ? merge(out[k], v) : v;
    return out as T;
  }
  return b;
};

type Job = { a: PresetDeck; b: PresetDeck; seed: string; config: RulesConfig; variant: string };

// --focus vault: only pairings that include that deck (quick tuning of one deck).
const focus = flag("focus");
const pairings = decks.flatMap((a) =>
  decks.flatMap((b) => {
    if (a === b && decks.length > 1) return [];
    if (focus && a.id !== focus && b.id !== focus) return [];
    return [[a, b] as const];
  }),
);
const variants: ReadonlyArray<readonly [string, RulesConfig]> = args.includes("--sweep")
  ? SWEEP.map(([label, o]) => [label, makeRules({ ...rules, ...o })] as const)
  : [["base", rules]];
const jobs = variants.flatMap(([variant, config]) =>
  pairings.flatMap(([a, b]) =>
    Array.from({ length: games }, (_, g): Job => ({
      a,
      b,
      seed: `${a.id}-${b.id}-${g}`,
      config,
      variant,
    })),
  ),
);

const runJobs = (list: ReadonlyArray<Job>) => {
  const out: Record<string, Tally> = {};
  for (const j of list)
    record((out[j.variant] ??= emptyTally()), j.a, j.b, play(j.a, j.b, j.seed, j.config));
  return out;
};

// --shard i/n: a worker. Plays every n-th game and prints its tallies as JSON.
const shard = flag("shard");
if (shard) {
  const [i, n] = shard.split("/").map(Number) as [number, number];
  writeFileSync(1, JSON.stringify(runJobs(jobs.filter((_, k) => k % n === i))));
  process.exit(0);
}

const started = performance.now();
const workers = Math.min(
  jobs.length,
  Math.max(1, Number(flag("jobs") ?? process.env.SIM_JOBS ?? 8)),
);
const parts =
  workers === 1
    ? [runJobs(jobs)]
    : await Promise.all(
        Array.from({ length: workers }, async (_, i) => {
          const { stdout } = await promisify(execFile)(
            process.execPath,
            [fileURLToPath(import.meta.url), ...args, "--shard", `${i}/${workers}`],
            { maxBuffer: 1 << 28 },
          );
          return JSON.parse(stdout) as Record<string, Tally>;
        }),
      );
const tallies = parts.reduce((a, b) => merge(a, b));

const mean = (xs: ReadonlyArray<number>) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const quantile = (xs: ReadonlyArray<number>, p: number) =>
  xs.length ? xs.toSorted((a, b) => a - b)[Math.floor(xs.length * p)]! : NaN;
const pct = (n: number, d: number) => `${((100 * n) / Math.max(1, d)).toFixed(0)}%`;
const winRate = (t: Tally, id: string) => {
  const r = t.decks[id] ?? { w: 0, l: 0, d: 0 };
  return pct(r.w, r.w + r.l + r.d);
};
const took = `${((performance.now() - started) / 1000).toFixed(1)}s, ${workers} jobs`;

if (args.includes("--sweep")) {
  console.log(
    `${"variant".padEnd(22)}${decks.map((d) => d.id.slice(0, 8).padStart(9)).join("")}   turns med p10 p90  draws  P1 wins   (${took})`,
  );
  for (const [label] of variants) {
    const t = tallies[label] ?? emptyTally();
    console.log(
      `${label.padEnd(22)}${decks.map((d) => winRate(t, d.id).padStart(9)).join("")}   ${mean(t.lengths).toFixed(1).padStart(5)} ${[0.5, 0.1, 0.9].map((p) => String(quantile(t.lengths, p)).padStart(3)).join(" ")}  ${pct(t.draws, t.total).padStart(5)}  ${pct(t.firstWins, t.total).padStart(7)}`,
    );
  }
  process.exit(0);
}

const t = tallies["base"] ?? emptyTally();
if (args.includes("--json")) {
  console.log(JSON.stringify(t));
  process.exit(0);
}
console.log(
  `\n${t.total} games, ${games} per ordered pairing, bot=${flag("bot") ?? "sharp"}, ${took}`,
);
console.log(`rules: ${JSON.stringify(rules)}\n`);
console.log(
  "deck            win  loss draw   win%   progress when not winning   fastest win  median win",
);
for (const d of decks) {
  const r = t.decks[d.id];
  if (!r) continue;
  console.log(
    `${d.id.padEnd(14)} ${String(r.w).padStart(4)} ${String(r.l).padStart(5)} ${String(r.d).padStart(4)}   ${winRate(t, d.id).padStart(4)}   ${pct(mean(r.shortBy), 1).padStart(4)}   ${String(r.winTurns.length ? Math.min(...r.winTurns) : "-").padStart(27)}  ${String(quantile(r.winTurns, 0.5)).padStart(10)}`,
  );
}
console.log("\nhead to head (row beats column, both seats):");
console.log("".padEnd(14) + decks.map((d) => d.id.slice(0, 9).padStart(10)).join(""));
for (const a of decks)
  console.log(
    a.id.padEnd(14) +
      decks
        .map((b) => (a === b ? "-" : pct(t.pairs[`${a.id}>${b.id}`] ?? 0, games * 2)).padStart(10))
        .join(""),
  );
console.log(
  `\nturns per player: avg ${mean(t.lengths).toFixed(1)}, min ${Math.min(...t.lengths)}, median ${quantile(t.lengths, 0.5)}, p10 ${quantile(t.lengths, 0.1)}, p90 ${quantile(t.lengths, 0.9)}`,
);
console.log(
  `turn cap draws: ${pct(t.draws, t.total)}   stalls: ${t.stalls}   first player wins: ${pct(t.firstWins, t.total)}${flag("vs") ? ` (P1 ${flag("bot") ?? "sharp"} vs P2 ${flag("vs")})` : ""}`,
);
console.log(
  `drama: ${(t.leadChanges / t.total).toFixed(1)} lead changes/game, loser at ${pct(mean(t.loser), 1)} of their goal (${pct(mean(t.loserReached), 1)} as their own last turn ended), ${pct(t.loser.filter((x) => x >= 0.75).length, t.loser.length)} of games lost at 75%+`,
);
console.log(
  `invokes: ${(t.invokes / t.total).toFixed(1)}/game, ${((t.steps + t.invokes) / Math.max(1, t.invokes)).toFixed(2)} cards per path, ${pct(t.solos, t.invokes)} single cards`,
);
console.log(
  `tempo: ${((t.plays + t.enemyPlays) / t.turns).toFixed(2)} plays a turn, ${(t.offers / t.turns).toFixed(2)} offerings, ${(t.extraPlays / t.turns).toFixed(2)} extra plays, ${(t.held / t.turns).toFixed(1)} cards held`,
);
const hits = Object.values(t.hits).reduce((a, b) => a + b, 0);
console.log(
  `harm: ${(hits / t.turns).toFixed(2)} hits a turn: ${Object.entries(t.hits)
    .toSorted((a, b) => b[1] - a[1])
    .map(([op, n]) => `${op} ${(n / t.total).toFixed(1)}`)
    .join(", ")} a game`,
);
console.log(
  `space: ${(t.enemyPlays / t.total).toFixed(2)} plays onto the enemy mat/game, ${pct(t.firstRow, t.plays)} of own plays in row 1, ${pct(t.leaps, t.steps)} of invoke steps cross 2+ cells`,
);
console.log("\neffect resolutions by op:");
console.log(
  Object.entries(t.ops)
    .sort((x, y) => y[1] - x[1])
    .map(([op, n]) => `${op} ${(n / t.total).toFixed(2)}/game`)
    .join(", "),
);
console.log(
  "\ncard usage per game it could appear in (played / on a path / resolved / skipped / its owner's wins when played, against their deck's win rate):",
);
for (const def of CARD_LIST) {
  if (def.type === "greatWork") continue;
  const holders = decks.filter((d) => d.cards.includes(def.id));
  if (holders.length === 0) continue;
  const u = t.cards[def.id] ?? {
    played: 0,
    resolved: 0,
    skipped: 0,
    onPath: 0,
    games: 0,
    wins: 0,
  };
  const recs = holders.flatMap((d) => t.decks[d.id] ?? []);
  const appearances = recs.reduce((n, r) => n + r.w + r.l + r.d, 0);
  const expected = recs.reduce((n, r) => n + r.w, 0) / Math.max(1, appearances);
  const lift = u.games ? 100 * (u.wins / u.games - expected) : 0;
  const f = (n: number) => (n / Math.max(1, appearances)).toFixed(2).padStart(5);
  console.log(
    `${(CARDS[def.id]!.name + (def.suit ? ` (${def.suit})` : "")).padEnd(26)} ${f(u.played)} ${f(u.onPath)} ${f(u.resolved)} ${f(u.skipped)}   ${pct(u.wins, u.games).padStart(4)} ${`${lift >= 0 ? "+" : ""}${lift.toFixed(0)}`.padStart(4)}`,
  );
}
