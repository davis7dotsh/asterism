/**
 * Bot-vs-bot simulation across every preset deck pairing.
 *
 *   vp run sim                         # 20 games per ordered pairing, heuristic bots
 *   vp run sim -- --games 50 --bot random
 *   vp run sim -- --log 7 --decks orrery,unmaking   # print one full game log for seed 7
 *   vp run sim -- --rules resolution=end,cols=6,rows=4
 *   vp run sim -- --gw orrery=pilgrims-road,choir=sealed-vault
 *   vp run sim -- --sweep --games 6      # one summary row per mat preset and rules variant
 */
import { Result } from "effect";
import {
  type Action,
  type Bot,
  type GameEvent,
  type GameState,
  type PresetDeck,
  type RulesConfig,
  CARDS,
  createHeuristicBot,
  CARD_LIST,
  PRESET_DECKS,
  actingSeat,
  applyAction,
  createGame,
  describeEvent,
  goalProgress,
  heuristicBot,
  legalActions,
  MAT_PRESETS,
  makeRules,
  randomBot,
  viewFor,
} from "../src/index.ts";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const games = Number(flag("games") ?? 20);
const botNamed = (name: string | undefined): Bot =>
  name === "random"
    ? randomBot
    : name === "rush"
      ? createHeuristicBot({ threat: 0 })
      : heuristicBot;
const bot = botNamed(flag("bot"));
// --vs rush: seat 1 is played by another bot (rush = only builds its own Great Work).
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
};

const MAX_STEPS = 4000;

const play = (a: PresetDeck, b: PresetDeck, seed: string, config = rules): Outcome => {
  const created = createGame(config, [a, b], seed);
  if (Result.isFailure(created)) throw new Error(created.failure.message);
  let state = created.success;
  const events: GameEvent[] = [];
  let steps = 0;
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
  }
  return { state, events, steps, stalled: state.winner === null };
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

if (args.includes("--sweep")) {
  const pad = (s: string, n: number) => s.padEnd(n);
  console.log(
    `${pad("variant", 22)}${decks.map((d) => d.id.slice(0, 8).padStart(9)).join("")}   turns med p10 p90  draws  P1 wins`,
  );
  for (const [label, overrides] of SWEEP) {
    const r = makeRules({ ...rules, ...overrides });
    const w = new Map<string, number>();
    const n = new Map<string, number>();
    const lens: number[] = [];
    let draws = 0;
    let first = 0;
    let count = 0;
    for (const a of decks)
      for (const b of decks) {
        if (a === b) continue;
        for (let g = 0; g < games; g++) {
          const out = play(a, b, `${a.id}-${b.id}-${g}`, r);
          count++;
          lens.push(Math.ceil(out.state.turn / 2));
          if (out.state.winner === "draw" || out.stalled) draws++;
          if (out.state.winner === 0) first++;
          for (const [deck, seat] of [
            [a, 0],
            [b, 1],
          ] as const) {
            n.set(deck.id, (n.get(deck.id) ?? 0) + 1);
            if (out.state.winner === seat) w.set(deck.id, (w.get(deck.id) ?? 0) + 1);
          }
        }
      }
    lens.sort((x, y) => x - y);
    const avg = lens.reduce((x, y) => x + y, 0) / lens.length;
    const q = (p: number) => lens[Math.floor(lens.length * p)]!;
    console.log(
      `${pad(label, 22)}${decks.map((d) => `${Math.round((100 * (w.get(d.id) ?? 0)) / (n.get(d.id) ?? 1))}%`.padStart(9)).join("")}   ${avg.toFixed(1).padStart(5)} ${String(q(0.5)).padStart(3)} ${String(q(0.1)).padStart(3)} ${String(q(0.9)).padStart(3)}  ${`${Math.round((100 * draws) / count)}%`.padStart(5)}  ${`${Math.round((100 * first) / count)}%`.padStart(7)}`,
    );
  }
  process.exit(0);
}

const wins = new Map<string, { w: number; l: number; d: number }>();
const finalProgress = new Map<string, number[]>();
const fastest = new Map<string, number>();
const winTurns = new Map<string, number[]>();
const pairWins = new Map<string, number>();
const usage = new Map<
  string,
  { played: number; resolved: number; skipped: number; onPath: number }
>();
const opCount = new Map<string, number>();
let totalTurns = 0;
// Space: plays onto the enemy mat, own plays in the first row, and invoke steps by cells crossed.
const space = { enemyPlays: 0, plays: 0, firstRow: 0, steps: 0, leaps: 0 };
let capped = 0;
let stalled = 0;
let total = 0;
let seatZeroWins = 0;
const lengths: number[] = [];
const started = performance.now();

const use = (def: string) => {
  const u = usage.get(def) ?? { played: 0, resolved: 0, skipped: 0, onPath: 0 };
  usage.set(def, u);
  return u;
};

// --focus vault: only pairings that include that deck (quick tuning of one deck).
const focus = flag("focus");
for (const a of decks)
  for (const b of decks) {
    if (a === b && decks.length > 1) continue;
    if (focus && a.id !== focus && b.id !== focus) continue;
    for (let g = 0; g < games; g++) {
      const out = play(a, b, `${a.id}-${b.id}-${g}`);
      total++;
      const perPlayer = Math.ceil(out.state.turn / 2);
      totalTurns += perPlayer;
      lengths.push(perPlayer);
      if (out.stalled) stalled++;
      if (out.state.winner === "draw") capped++;
      if (out.state.winner === 0) seatZeroWins++;
      for (const [deck, seat] of [
        [a, 0],
        [b, 1],
      ] as const) {
        const rec = wins.get(deck.id) ?? { w: 0, l: 0, d: 0 };
        const prog = goalProgress(out.state, seat);
        const list = finalProgress.get(deck.id) ?? [];
        if (out.state.winner !== seat) list.push(prog.current / prog.target);
        finalProgress.set(deck.id, list);
        if (out.state.winner === seat) rec.w++;
        else if (out.state.winner === 1 - seat) rec.l++;
        else rec.d++;
        wins.set(deck.id, rec);
      }
      if (typeof out.state.winner === "number") {
        const id = (out.state.winner === 0 ? a : b).id;
        fastest.set(id, Math.min(fastest.get(id) ?? 99, perPlayer));
        winTurns.set(id, [...(winTurns.get(id) ?? []), perPlayer]);
      }
      if (out.state.winner === 0)
        pairWins.set(`${a.id}>${b.id}`, (pairWins.get(`${a.id}>${b.id}`) ?? 0) + 1);
      if (out.state.winner === 1)
        pairWins.set(`${b.id}>${a.id}`, (pairWins.get(`${b.id}>${a.id}`) ?? 0) + 1);
      const defOf = (id: string) => out.state.cards[id]?.def ?? "?";
      for (const e of out.events) {
        if (e.type === "played") {
          use(defOf(e.card)).played++;
          if (e.mat !== e.seat) space.enemyPlays++;
          else {
            space.plays++;
            if (e.cell.y === 0) space.firstRow++;
          }
        }
        if (e.type === "invoked") {
          for (const id of e.path) use(defOf(id)).onPath++;
          for (let i = 1; i < e.cells.length; i++) {
            space.steps++;
            const a = e.cells[i - 1]!;
            const b = e.cells[i]!;
            if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) >= 3) space.leaps++;
          }
        }
        if (e.type === "effect") {
          use(e.def).resolved++;
          opCount.set(e.op, (opCount.get(e.op) ?? 0) + 1);
        }
        if (e.type === "skipped") use(e.def).skipped++;
      }
    }
  }

const median = (xs: ReadonlyArray<number>) =>
  xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]! : "-";
const pct = (n: number, d: number) => `${((100 * n) / Math.max(1, d)).toFixed(0)}%`.padStart(4);
lengths.sort((x, y) => x - y);
console.log(
  `\n${total} games, ${games} per ordered pairing, bot=${flag("bot") ?? "heuristic"}, ${((performance.now() - started) / 1000).toFixed(1)}s`,
);
console.log(`rules: ${JSON.stringify(rules)}\n`);
console.log(
  "deck            win  loss draw   win%   progress when not winning   fastest win  median win",
);
for (const d of decks) {
  const r = wins.get(d.id)!;
  const fp = finalProgress.get(d.id) ?? [];
  const avg = fp.reduce((x, y) => x + y, 0) / Math.max(1, fp.length);
  console.log(
    `${d.id.padEnd(14)} ${String(r.w).padStart(4)} ${String(r.l).padStart(5)} ${String(r.d).padStart(4)}   ${pct(r.w, r.w + r.l + r.d)}   ${pct(Math.round(avg * 100), 100)}   ${String(fastest.get(d.id) ?? "-").padStart(27)}  ${String(median(winTurns.get(d.id) ?? [])).padStart(10)}`,
  );
}
console.log("\nhead to head (row beats column, both seats):");
console.log("".padEnd(14) + decks.map((d) => d.id.slice(0, 9).padStart(10)).join(""));
for (const a of decks)
  console.log(
    a.id.padEnd(14) +
      decks
        .map((b) =>
          a === b
            ? "-".padStart(10)
            : pct(pairWins.get(`${a.id}>${b.id}`) ?? 0, games * 2).padStart(10),
        )
        .join(""),
  );
console.log(
  `\nturns per player: avg ${(totalTurns / total).toFixed(1)}, min ${lengths[0]}, median ${lengths[Math.floor(lengths.length / 2)]}, p10 ${lengths[Math.floor(lengths.length * 0.1)]}, p90 ${lengths[Math.floor(lengths.length * 0.9)]}`,
);
console.log(
  `turn cap draws: ${pct(capped, total)}   stalls: ${stalled}   first player wins: ${pct(seatZeroWins, total)}${flag("vs") ? ` (P1 ${flag("bot") ?? "heuristic"} vs P2 ${flag("vs")})` : ""}`,
);
console.log(
  `space: ${(space.enemyPlays / total).toFixed(2)} plays onto the enemy mat/game, ${pct(space.firstRow, space.plays)} of own plays in row 1, ${pct(space.leaps, space.steps)} of invoke steps cross 2+ cells`,
);
console.log("\neffect resolutions by op:");
console.log(
  [...opCount.entries()]
    .sort((x, y) => y[1] - x[1])
    .map(([op, n]) => `${op} ${(n / total).toFixed(2)}/game`)
    .join(", "),
);
console.log("\ncard usage per game it could appear in (played / on a path / resolved / skipped):");
for (const def of CARD_LIST) {
  if (def.type === "greatWork") continue;
  const inDecks = decks.filter((d) => d.cards.includes(def.id)).length;
  if (inDecks === 0) continue;
  const u = usage.get(def.id) ?? { played: 0, resolved: 0, skipped: 0, onPath: 0 };
  const appearances = (total * (2 * inDecks)) / decks.length;
  const f = (n: number) => (n / appearances).toFixed(2).padStart(5);
  console.log(
    `${(CARDS[def.id]!.name + (def.suit ? ` (${def.suit})` : "")).padEnd(26)} ${f(u.played)} ${f(u.onPath)} ${f(u.resolved)} ${f(u.skipped)}`,
  );
}
