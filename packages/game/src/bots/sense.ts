import { CARD_LIST, UNKNOWN_CARD } from "../cards.ts";
import { effectsOfDef, hidesItself } from "../engine.ts";
import { goalOf } from "../goals.ts";
import { other } from "../geometry.ts";
import type { CardEffect, Condition, GameState, Goal, Port, Seat } from "../schema.ts";

/**
 * The bot's eye: one mat as flat typed arrays, and `measure`, which says how good it is for the
 * player who owns it. A turn tries hundreds of placements, so this reads links, constellations and
 * the best path through each in a few microseconds, where the engine's own geometry (exact, but
 * made of maps and strings) would take a hundred times that. Only the bots use it: rules are
 * always settled by the engine.
 */

// ---------------------------------------------------------------------------
// Card tables
// ---------------------------------------------------------------------------

const DEFS = [UNKNOWN_CARD, ...CARD_LIST.filter((c) => c.type !== "greatWork")];
const INDEX = new Map(DEFS.map((d, i) => [d.id, i]));

/** Index of a definition in the tables; 0 is a card whose identity is hidden. */
export const defIndex = (id: string | null) => (id !== null && INDEX.get(id)) || 0;

const N = 1;
const E = 2;
const S = 4;
const W = 8;
const BIT: Record<Port, number> = { N, E, S, W };
const turn = (ports: number) => ((ports << 2) | (ports >> 2)) & 15;

const UPRIGHT = DEFS.map((d) => d.ports.reduce((m, p) => m | BIT[p], 0));
const POWER = DEFS.map((d) => d.power);
const LESSER = DEFS.map((d) => d.type === "lesser");
const statics = (side: "own" | "enemy") =>
  DEFS.map((d) =>
    (d.statics ?? []).reduce((n, s) => n + (s.type === "power" && s.side === side ? s.n : 0), 0),
  );
const POWER_OWN = statics("own");
const POWER_ENEMY = statics("enemy");
const THROUGH = DEFS.map((d) => (d.statics ?? []).some((s) => s.type === "linkThrough"));
const EFFECTS = DEFS.map((d) => [effectsOfDef(d, false), effectsOfDef(d, true)] as const);
const REVEALS = DEFS.map((d) => d.reveal ?? []);

/** Whether turning this card round changes its ports or what it does. */
export const turnsMatter = (def: number, rotate: boolean) =>
  DEFS[def]!.reversed !== undefined || (rotate && turn(UPRIGHT[def]!) !== UPRIGHT[def]!);
/** Cards its owner draws when this is destroyed. */
export const lostDraws = (def: string | null) =>
  (DEFS[defIndex(def)]!.lost ?? []).reduce(
    (n, e) => n + (e.op === "draw" && typeof e.n === "number" ? e.n : 0),
    0,
  );
export const hasReveal = (def: number) => REVEALS[def]!.length > 0;

// ---------------------------------------------------------------------------
// Taste: what the bot thinks things are worth, in points. One step of a Great Work is about 40.
// ---------------------------------------------------------------------------

export type Taste = {
  /** Weight of the opponent's position against the bot's own. 0 only builds. */
  readonly threat: number;
  /** What a constellation's best path does each turn, against having done it already. */
  readonly engine: number;
  readonly play: number;
  readonly draw: number;
  readonly card: number;
  readonly husk: number;
  readonly ward: number;
  readonly open: number;
  /** What it costs a player to have a face-down card back: about one play. */
  readonly mend: number;
  /** Extra worth of being one, two or three steps from winning, on the move and waiting. */
  readonly brink: readonly [number, number, number];
  readonly dread: readonly [number, number, number];
};

export const TASTE: Taste = {
  threat: 1,
  engine: 0.7,
  play: 24,
  draw: 7,
  card: 5,
  husk: 3,
  ward: 3,
  open: 0.8,
  mend: 26,
  brink: [90, 40, 15],
  dread: [180, 80, 30],
};

/** What one resolution of each effect is worth to a player right now. */
type Worth = {
  play: number;
  draw: number;
  search: number;
  recover: number;
  hex: number;
  shape: number;
  /** Flipping the enemy card that matters most face down; other harm is priced from it. */
  flip: number;
  destroy: number;
  /** Destroying a face-down enemy card, when they have one. */
  burn: number;
  discard: number;
  ward: number;
  mark: number;
  raise: number;
};

// ---------------------------------------------------------------------------
// One mat
// ---------------------------------------------------------------------------

/** One mat. `def` is -1 in an empty cell. */
export type Side = {
  readonly def: Int16Array;
  readonly up: Uint8Array;
  readonly rev: Uint8Array;
  readonly spent: Uint8Array;
  readonly ward: Uint8Array;
  readonly sig: Uint8Array;
  /** Laid by this mat's owner, not planted here by the other player. */
  readonly mine: Uint8Array;
};

/** What `measure` needs to know besides the mat. */
export type Seen = {
  readonly cols: number;
  readonly rows: number;
  readonly rotate: boolean;
  readonly jumps: number;
  readonly resonance: number;
  readonly soloLimit: number;
  readonly sigilCap: number;
  readonly goal: Goal;
  readonly taste: Taste;
  readonly worth: Worth;
  /** `taste.mend` for this player's cards. */
  readonly mend: number;
  /** Whether this player is on the move, so near wins are discounted by a turn for the other. */
  brink: readonly [number, number, number];
  /** Power the other mat's statics add here. */
  bonus: number;
  /** Extra cards the next path may hold this turn. */
  stretch: number;
  behind: boolean;
  /** Cards in the other player's void (The Unmaking). */
  lost: number;
  longest: number;
  hand: number;
  solos: number;
  /** Face-up and face-down cards on the other mat, per row and column. */
  readonly foeUp: { readonly row: Int8Array; readonly col: Int8Array };
  readonly foeDown: { readonly row: Int8Array; readonly col: Int8Array };
  /** Cells a search may visit before it settles for what it has. */
  budget: number;
  /** Stands for everything above that a path's worth depends on, in the cache of searches. */
  stamp: number;
};

export const readSide = (state: GameState, mat: Seat): Side => {
  const slots = state.mats[mat];
  const n = slots.length;
  const side: Side = {
    def: new Int16Array(n).fill(-1),
    up: new Uint8Array(n),
    rev: new Uint8Array(n),
    spent: new Uint8Array(n),
    ward: new Uint8Array(n),
    sig: new Uint8Array(n),
    mine: new Uint8Array(n),
  };
  for (let i = 0; i < n; i++) {
    const s = slots[i];
    if (!s) continue;
    side.def[i] = defIndex(s.def);
    side.up[i] = s.face === "up" ? 1 : 0;
    side.rev[i] = s.reversed ? 1 : 0;
    side.spent[i] = s.spent ? 1 : 0;
    side.ward[i] = s.ward ? 1 : 0;
    side.sig[i] = s.sigils;
    side.mine[i] = s.owner === mat ? 1 : 0;
  }
  return side;
};

const plainWorth = (t: Taste, state: GameState, seat: Seat): Worth => {
  const p = state.players[seat];
  const foe = state.players[other(seat)];
  const goal = goalOf(p.greatWork);
  const step = goal.type === "opponentVoid" ? 330 / goal.n : 0;
  const { handLimit } = state.config;
  const full = handLimit > 0 && p.hand.length >= handLimit;
  const left = full ? 0 : p.deck.length;
  return {
    play: p.hand.length > 0 ? t.play : t.play / 3,
    draw: left > 0 ? t.draw : 0,
    search: left > 0 ? t.draw * 1.5 : 0,
    recover: full ? 0 : p.void.length > 0 ? t.draw * 1.3 : t.draw * 0.2,
    hex: 8,
    shape: 5,
    flip: 10,
    destroy: 14 + step,
    burn: 2,
    discard: foe.hand.length > 0 ? 6 + step : 0,
    ward: t.ward,
    mark: goal.type === "sigils" ? 330 / goal.n : 3,
    raise: 0,
  };
};

const lineCounts = (side: Side, cols: number, rows: number, up: number) => {
  const row = new Int8Array(rows);
  const col = new Int8Array(cols);
  for (let i = 0; i < side.def.length; i++)
    if (side.def[i]! >= 0 && side.up[i] === up && side.mine[i]) {
      row[Math.floor(i / cols)]!++;
      col[i % cols]!++;
    }
  return { row, col };
};

/** Both mats and what each player is after, ready to measure. */
export type Table = {
  readonly sides: readonly [Side, Side];
  readonly seen: readonly [Seen, Seen];
};

/**
 * Turning a card down costs both players a play, so on its own it is an even trade, and two careful
 * bots would make it every turn to the end of time. It counts for less the longer a game runs.
 */
const patience = (turn: number) => Math.max(0.3, 1 - Math.max(0, turn - 10) / 25);

/** Facts about `seat` that change as cards come and go, brought up to date with the mats. */
export const refresh = (table: Table, seat: Seat) => {
  const foe = other(seat);
  const seen = table.seen[seat];
  const mine = table.sides[seat];
  const theirs = table.sides[foe];
  let bonus = 0;
  let count = 0;
  let foes = 0;
  for (let i = 0; i < mine.def.length; i++) {
    if (mine.def[i]! >= 0 && mine.mine[i] && mine.up[i]) count++;
    const d = theirs.def[i]!;
    if (d < 0) continue;
    if (theirs.mine[i] && theirs.up[i]) foes++;
    if (theirs.up[i]) bonus += POWER_ENEMY[d]!;
  }
  seen.bonus = bonus;
  seen.behind = count < foes;
};

export const readTable = (state: GameState, taste: Taste): Table => {
  const { config } = state;
  const sides = [readSide(state, 0), readSide(state, 1)] as const;
  const seenFor = (seat: Seat): Seen => {
    const p = state.players[seat];
    const foe = sides[other(seat)];
    return {
      cols: config.cols,
      rows: config.rows,
      rotate: config.reversed === "rotate",
      jumps: config.pathLength === "jumps" ? 1 : 0,
      resonance: config.resonance,
      soloLimit: config.soloInvokes,
      sigilCap: config.sigilCap,
      goal: goalOf(p.greatWork),
      taste,
      worth: plainWorth(taste, state, seat),
      mend: taste.mend * (seat === state.active ? 1 : patience(state.turn)),
      brink: seat === state.active ? taste.brink : taste.dread,
      bonus: 0,
      stretch: seat === state.active ? p.pathBonus : 0,
      behind: false,
      lost: state.players[other(seat)].void.length,
      longest: p.longestPath,
      hand: p.hand.length,
      solos: p.solos,
      foeUp: lineCounts(foe, config.cols, config.rows, 1),
      foeDown: lineCounts(foe, config.cols, config.rows, 0),
      budget: goalOf(p.greatWork).type === "pathLength" ? 900 : 260,
      stamp: 0,
    };
  };
  const table: Table = { sides, seen: [seenFor(0), seenFor(1)] };
  for (const seat of [0, 1] as const) refresh(table, seat);
  return table;
};

const mix = (h: number, v: number) => Math.imul(h ^ v, 0x9e3779b1) ^ (h >>> 15);

/** Call once the prices of a table are settled, before measuring with it. */
export const stamp = (table: Table) => {
  for (const seen of table.seen) {
    let h = mix(seen.behind ? 7 : 3, seen.cols * 64 + seen.resonance * 8 + seen.sigilCap);
    for (const v of Object.values(seen.worth)) h = mix(h, Math.round(v * 256));
    seen.stamp = h;
  }
};

/**
 * Best path of each constellation met lately. A turn tries hundreds of boards that differ in one
 * card, so most constellations on them have been searched before.
 */
const searched = new Map<number, { readonly best: number; readonly longest: number }>();
const SEARCHED_MAX = 40_000;

/**
 * Price harm by what it would really undo: how far each player's position falls when their best
 * card goes face down. Done once a decision, then used for every path that could flip or destroy.
 */
export const priceHarm = (table: Table) => {
  stamp(table);
  for (const seat of [0, 1] as const) {
    const victim = other(seat);
    const side = table.sides[victim];
    const before = measure(side, table.seen[victim]);
    let worst = 0;
    let husks = 0;
    for (let i = 0; i < side.def.length; i++) {
      if (side.def[i]! < 0 || !side.mine[i]) continue;
      if (!side.up[i]) {
        husks++;
        continue;
      }
      if (side.ward[i]) continue;
      side.up[i] = 0;
      worst = Math.max(worst, before - measure(side, table.seen[victim]));
      side.up[i] = 1;
    }
    const w = table.seen[seat].worth;
    const share = table.seen[seat].taste.threat;
    const lost = Math.max(2, 0.8 * worst);
    w.flip = share * Math.min(table.seen[victim].mend, lost);
    w.destroy = share * (Math.min(70, lost) + 5) + (w.destroy - 14);
    w.burn = husks > 0 ? 7 * share + (w.destroy - w.flip) : 2;
    const own = table.sides[seat];
    let down = 0;
    for (let i = 0; i < own.def.length; i++)
      if (own.def[i]! > 0 && !own.up[i] && own.mine[i] && LESSER[own.def[i]!]) down++;
    // A little over what the raiser pays by going down itself.
    w.raise = down > 0 ? 0.9 * w.play : 0;
  }
  stamp(table);
};

// ---------------------------------------------------------------------------
// Measuring
// ---------------------------------------------------------------------------

const MAX = 128;
const DEPTH = 8;
const ports = new Uint8Array(MAX);
/** Neighbour across each of a cell's four ports, N E S W, or -1. */
const next = new Int16Array(MAX * 4);
const group = new Int16Array(MAX);
const members = new Int16Array(MAX);
/** What a card adds as the nth of a path, and more if the path ends there: harm kept apart. */
const mild = new Float64Array(MAX * DEPTH);
const harsh = new Float64Array(MAX * DEPTH);
const mildEnd = new Float64Array(MAX * DEPTH);
const harshEnd = new Float64Array(MAX * DEPTH);
const perBefore = new Float64Array(MAX);
const leapNeed = new Uint8Array(MAX);
const leapGain = new Float64Array(MAX);
const hides = new Uint8Array(MAX);
/** Cards whose worth depends on more than their own constellation: "each card in this row". */
const WIDE = DEFS.map((d) =>
  [d.effects, d.reversed ?? []].some((list) =>
    list.some(
      (e) =>
        "target" in e &&
        e.target.pick !== "self" &&
        (e.target.scope ?? "constellation") !== "constellation",
    ),
  ),
);
const echoes = new Uint8Array(MAX);
const onPath = new Uint8Array(MAX);
const trail = new Int16Array(MAX);
/** The Choir of Lamps: how many constellations of each size are still too small. */
const bySize = new Uint8Array(16);
/** What a card in one of those counts for, against a card in a finished one. */
const SEED = 0.75;

/** The state of one path search. Module level, so the walk allocates nothing. */
const hunt = { best: 0, longest: 0, nodes: 0, budget: 0, reach: 0, resonance: 0, cols: 0 };
type Found = (value: number, length: number) => void;
let found: Found | null = null;

const gapOf = (a: number, b: number, cols: number) => {
  const d = b > a ? b - a : a - b;
  return (d % cols === 0 ? d / cols : d) - 1;
};

/** Try every path on from `cell`, the card at `index`, with `sum` gathered before it. */
const walk = (cell: number, index: number, sum: number, from: number) => {
  hunt.nodes++;
  trail[index] = cell;
  const k = index < DEPTH ? index : DEPTH - 1;
  const len = k + 1 < DEPTH ? k + 1 : DEPTH - 1;
  const at = cell * DEPTH;
  let soft = mild[at + k]! + perBefore[cell]! * index;
  let hard = harsh[at + k]!;
  let softEnd = mildEnd[at + len]!;
  let hardEnd = harshEnd[at + len]!;
  if (from >= 0) {
    if (leapNeed[cell]! > 0 && gapOf(from, cell, hunt.cols) >= leapNeed[cell]!)
      soft += leapGain[cell]!;
    if (echoes[cell]) {
      const b = from * DEPTH;
      soft += mild[b + k]! + perBefore[from]! * index;
      hard += harsh[b + k]!;
      softEnd += mildEnd[b + len]!;
      hardEnd += harshEnd[b + len]!;
    }
  }
  const total = sum + soft + hard;
  let value = total + softEnd + hardEnd;
  if (
    hunt.resonance > 0 &&
    index + 1 >= hunt.resonance &&
    !hides[cell] &&
    !(echoes[cell] && from >= 0 && hides[from])
  )
    value += soft + softEnd;
  if (value > hunt.best) hunt.best = value;
  if (index + 1 > hunt.longest) hunt.longest = index + 1;
  if (found) found(value, index + 1);
  if (index + 1 >= hunt.reach || hunt.nodes >= hunt.budget) return;
  onPath[cell] = 1;
  for (let d = 0; d < 4; d++) {
    const n = next[cell * 4 + d]!;
    if (n >= 0 && !onPath[n]) walk(n, index + 1, total, cell);
  }
  onPath[cell] = 0;
};

/** Points for one resolution of `e` by the card at `cell`, its condition aside. */
const price = (
  e: CardEffect,
  cell: number,
  side: Side,
  seen: Seen,
  size: number,
  columns: number,
  rows: number,
): number => {
  const w = seen.worth;
  const amount = (n: Extract<CardEffect, { op: "draw" }>["n"]) =>
    typeof n === "number"
      ? n
      : n.per === "columnsSpanned"
        ? columns
        : n.per === "rowsSpanned"
          ? rows
          : n.per === "tagInConstellation"
            ? tagged(side, group[cell]!, n.tag)
            : 0;
  switch (e.op) {
    case "draw":
      return w.draw * Math.min(4, amount(e.n));
    case "search":
      return w.search;
    case "extraPlay":
      return w.play * e.n;
    case "hexPlay":
      return w.hex * e.n;
    case "recover":
      return w.recover;
    case "discard":
      return w.discard * e.n;
    case "echo":
      return 0;
    // Worth something only with another path to walk after it: planning the turn finds that out.
    case "extendPath":
      return 2;
    case "swap":
      return e.side === "enemy" ? 0.7 * w.flip : w.shape;
    default: {
      const t = e.target;
      const reached = inReach(e, cell, side, seen, size);
      const cards = t.pick === "one" ? Math.min(1, reached) : reached;
      if (cards === 0) return 0;
      if (t.pick === "self") {
        if (e.op === "flip") return -0.75 * w.play;
        if (e.op === "ward") return side.ward[cell] ? 0 : w.ward;
        if (e.op === "mark") return w.mark * Math.min(room(side, cell, seen), amount(e.n));
        return 0;
      }
      const hostile = t.side === "enemy";
      switch (e.op) {
        case "ward":
          return w.ward * cards;
        case "mark":
          return w.mark * amount(e.n) * cards;
        case "destroy":
          return (t.face === "down" ? w.burn : w.destroy) * cards;
        case "bounce":
          return hostile ? w.flip : 0;
        case "flip":
          if (e.to === "up") return w.raise * cards;
          return hostile ? w.flip * cards : 1;
        case "rotate":
          return hostile || t.side === "any" ? 0.6 * w.flip : w.shape;
        case "move":
          return hostile ? 0.75 * w.flip : w.shape;
      }
    }
  }
};

const room = (side: Side, cell: number, seen: Seen) =>
  seen.sigilCap > 0 ? Math.max(0, seen.sigilCap - side.sig[cell]!) : 9;

const tagged = (side: Side, id: number, tag: string) => {
  let n = 0;
  for (let i = 0; i < side.def.length; i++)
    if (group[i] === id && side.up[i] && DEFS[side.def[i]!]?.tags.some((t) => t === tag)) n++;
  return n;
};

/** How many cards an "each" effect would touch from `cell`, at most three. */
const inReach = (e: CardEffect, cell: number, side: Side, seen: Seen, size: number) => {
  if (!("target" in e) || e.target.pick === "self" || !e.target.scope) return 1;
  const t = e.target;
  const { cols } = seen;
  const x = cell % cols;
  const y = (cell - x) / cols;
  if (t.scope === "constellation") return Math.min(6, size);
  if (t.side === "enemy") {
    const line = t.face === "down" ? seen.foeDown : seen.foeUp;
    const n = (t.scope === "column" ? 0 : line.row[y]!) + (t.scope === "row" ? 0 : line.col[x]!);
    return Math.min(3, n);
  }
  let n = 0;
  for (let i = 0; i < side.def.length; i++) {
    if (side.def[i]! < 0 || !side.mine[i]) continue;
    if (t.face && (side.up[i] === 1) !== (t.face === "up")) continue;
    if (t.lesser && !LESSER[side.def[i]!]) continue;
    const cx = i % cols;
    const cy = (i - cx) / cols;
    if (t.scope === "row" && cy !== y) continue;
    if (t.scope === "column" && cx !== x) continue;
    if (t.zone) {
      const sx = cx === 0 || cx === cols - 1;
      const sy = cy === 0 || cy === seen.rows - 1;
      if (t.zone === "corner" ? !(sx && sy) : !(sx || sy)) continue;
    }
    if (e.op === "ward" && side.ward[i]) continue;
    if (e.op === "mark" && room(side, i, seen) === 0) continue;
    n++;
  }
  return Math.min(5, n);
};

/** Write out what the card at `cell` adds at each place on a path. */
const weigh = (
  cell: number,
  side: Side,
  seen: Seen,
  size: number,
  columns: number,
  rows: number,
) => {
  const at = cell * DEPTH;
  for (let k = 0; k < DEPTH; k++)
    mild[at + k] = harsh[at + k] = mildEnd[at + k] = harshEnd[at + k] = 0;
  perBefore[cell] = 0;
  leapNeed[cell] = 0;
  leapGain[cell] = 0;
  hides[cell] = 0;
  echoes[cell] = 0;
  const list = EFFECTS[side.def[cell]!]![side.rev[cell] ? 1 : 0];
  if (list.some(hidesItself)) {
    // A card that turns itself down for less than that costs is better left alone.
    let net = 0;
    for (const e of list) net += price(e, cell, side, seen, size, columns, rows);
    if (net <= 0) return;
  }
  for (const e of list) {
    if (e.op === "echo") {
      echoes[cell] = 1;
      continue;
    }
    if (e.op === "mark" && typeof e.n === "object" && e.n.per === "before") {
      perBefore[cell] = Math.min(1, room(side, cell, seen)) * seen.worth.mark;
      continue;
    }
    const v = price(e, cell, side, seen, size, columns, rows);
    if (hidesItself(e)) hides[cell] = 1;
    if (v === 0) continue;
    const when: Condition | undefined = e.when;
    const into = e.kind === "harm" ? harsh : mild;
    if (when === undefined) for (let k = 0; k < DEPTH; k++) into[at + k]! += v;
    else if (when.if === "behind") {
      if (seen.behind) for (let k = 0; k < DEPTH; k++) into[at + k]! += v;
    } else if (when.if === "pathPosition")
      for (let k = when.n - 1; k < DEPTH; k++) into[at + k]! += v;
    else if (when.if === "leap") {
      leapNeed[cell] = when.n;
      leapGain[cell]! += v;
    } else {
      const end = e.kind === "harm" ? harshEnd : mildEnd;
      for (let k = when.n; k < DEPTH; k++) end[at + k]! += v;
    }
  }
};

/** Read ports and links of a mat into the shared tables. Returns the power its statics add. */
const link = (side: Side, seen: Seen) => {
  const { cols, rows, rotate } = seen;
  const cells = cols * rows;
  let own = 0;
  let through = false;
  for (let i = 0; i < cells; i++) {
    const d = side.def[i]!;
    group[i] = -1;
    ports[i] = 0;
    next[i * 4] = next[i * 4 + 1] = next[i * 4 + 2] = next[i * 4 + 3] = -1;
    if (d < 0 || !side.up[i]) continue;
    ports[i] = side.rev[i] && rotate ? turn(UPRIGHT[d]!) : UPRIGHT[d]!;
    own += POWER_OWN[d]!;
    if (THROUGH[d]) through = true;
  }
  const passes = (i: number) => through && !side.up[i] && side.mine[i] === 1;
  for (let y = 0; y < rows; y++) {
    let last = -1;
    for (let i = y * cols; i < (y + 1) * cols; i++) {
      if (side.def[i]! < 0 || passes(i)) continue;
      if (last >= 0 && ports[last]! & E && ports[i]! & W) {
        next[last * 4 + 1] = i;
        next[i * 4 + 3] = last;
      }
      last = i;
    }
  }
  for (let x = 0; x < cols; x++) {
    let last = -1;
    for (let i = x; i < cells; i += cols) {
      if (side.def[i]! < 0 || passes(i)) continue;
      if (last >= 0 && ports[last]! & S && ports[i]! & N) {
        next[last * 4 + 2] = i;
        next[i * 4] = last;
      }
      last = i;
    }
  }
  return own;
};

/** For an empty cell: the nearest card each way, N E S W, or -1. */
const near = new Int16Array(MAX * 4);

/** Read what each empty cell looks out on, before asking `lonely` about it. */
export const survey = (side: Side, seen: Seen) => {
  link(side, seen);
  const { cols, rows } = seen;
  for (let i = 0; i < cols * rows; i++) {
    if (side.def[i]! >= 0) continue;
    const x = i % cols;
    const look = (from: number, by: number, steps: number) => {
      for (let k = 0, c = from; k < steps; k++, c += by) if (side.def[c]! >= 0) return c;
      return -1;
    };
    near[i * 4] = look(i - cols, -cols, (i - x) / cols);
    near[i * 4 + 1] = look(i + 1, 1, cols - 1 - x);
    near[i * 4 + 2] = look(i + cols, cols, rows - 1 - (i - x) / cols);
    near[i * 4 + 3] = look(i - 1, -1, x);
  }
};

/**
 * How open a card played in this empty cell would be, or -1 if it would link to something or come
 * between two linked cards. Cards that touch nothing are worth much the same wherever they lie.
 */
export const lonely = (seen: Seen, cell: number, def: number, up: boolean, reversed: boolean) => {
  const { cols, rows } = seen;
  const mine = !up ? 0 : reversed && seen.rotate ? turn(UPRIGHT[def]!) : UPRIGHT[def]!;
  let open = 0;
  for (let d = 0; d < 4; d++) {
    const n = near[cell * 4 + d]!;
    if (n >= 0 && next[n * 4 + ((d + 2) & 3)]! >= 0) return -1;
    if (!(mine & (1 << d))) continue;
    if (n >= 0 && ports[n]! & (1 << ((d + 2) & 3))) return -1;
    const x = cell % cols;
    const room =
      d === 0
        ? (cell - x) / cols
        : d === 1
          ? cols - 1 - x
          : d === 2
            ? rows - 1 - (cell - x) / cols
            : x;
    if (room > 0 && (n < 0 || Math.abs(n - cell) > (d % 2 ? 1 : cols))) open += 1 + 0.1 * room;
  }
  return open;
};

/** Gather the constellation holding `cell` into `members` from `start` on. Returns its size. */
const gather = (cell: number, id: number, start: number) => {
  let end = start;
  members[end++] = cell;
  group[cell] = id;
  for (let k = start; k < end; k++) {
    const c = members[k]! * 4;
    for (let d = 0; d < 4; d++) {
      const n = next[c + d]!;
      if (n >= 0 && group[n] !== id) {
        group[n] = id;
        members[end++] = n;
      }
    }
  }
  return end - start;
};

/** The last measured mat: distance to its Great Work and what its unspent constellations offer. */
export const reading = { left: 0, ratio: 0, now: 0 };

const bits = (m: number) => {
  let n = 0;
  for (let v = m; v; v &= v - 1) n++;
  return n;
};

/** How good a mat is for its owner, in points. Leaves details in `reading`. */
export const measure = (side: Side, seen: Seen) => {
  const { cols, rows, goal, taste } = seen;
  const cells = cols * rows;
  const own = link(side, seen);
  let score = 0;
  let ids = 0;
  let now = 0;
  let bestSolo = 0;
  let bestSoloNow = 0;
  let sigils = 0;
  let makers = 0;
  // Great Work tallies.
  let largest = 0;
  let second = 0;
  let sets = 0;
  let current = 0;
  let near = 0;
  let columnsHeld = 0;
  let tagAll = 0;
  let cornersAll = 0;
  let left = 99;
  bySize.fill(0);
  const corner = (i: number) =>
    i === 0 || i === cols - 1 || i === cells - cols || i === cells - 1 ? 1 : 0;

  for (let i = 0; i < cells; i++) {
    const d = side.def[i]!;
    if (d < 0) continue;
    if (!side.mine[i]) continue;
    if (side.ward[i]) score += seen.worth.ward;
    if (!side.up[i]) {
      score += taste.husk;
      for (const e of REVEALS[d]!) score += 0.35 * price(e, i, side, seen, 1, 1, 1);
      continue;
    }
    score += taste.card;
    sigils += side.sig[i]!;
    const p = ports[i]!;
    // Ports looking at an empty cell are where the next card can join.
    if (p & N && i >= cols && side.def[i - cols]! < 0 && next[i * 4]! < 0) score += taste.open;
    if (p & S && i + cols < cells && side.def[i + cols]! < 0 && next[i * 4 + 2]! < 0)
      score += taste.open;
    if (p & W && i % cols > 0 && side.def[i - 1]! < 0 && next[i * 4 + 3]! < 0) score += taste.open;
    if (p & E && i % cols < cols - 1 && side.def[i + 1]! < 0 && next[i * 4 + 1]! < 0)
      score += taste.open;
    if (group[i]! >= 0) continue;

    const size = gather(i, ids, 0);
    ids++;
    let power = own + seen.bonus;
    let xs = 0;
    let ys = 0;
    let spent = false;
    let corners = 0;
    let tags = 0;
    let wide = false;
    let h1 = seen.stamp;
    let h2 = size;
    for (let k = 0; k < size; k++) {
      const c = members[k]!;
      const cd = side.def[c]!;
      if (WIDE[cd]) wide = true;
      // The links too: a card outside the constellation can cut one inside it.
      const look = ((next[c * 4 + 1]! + 1) << 16) | ((next[c * 4 + 2]! + 1) << 8) | side.sig[c]!;
      const card = (cd << 9) | (c << 2) | (side.rev[c]! << 1) | side.ward[c]!;
      h1 = mix(mix(h1, look), card);
      h2 = mix(mix(h2, card), look);
      power += POWER[cd]! + side.sig[c]!;
      xs |= 1 << (c % cols);
      ys |= 1 << Math.floor(c / cols);
      if (side.spent[c]) spent = true;
      corners += corner(c);
      if (goal.type === "constellationTag" && DEFS[cd]!.tags.includes(goal.tag)) tags++;
      if (goal.type === "sigils" && DEFS[cd]!.effects.some((e) => e.op === "mark")) makers++;
    }
    const columns = bits(xs);
    const rowsHeld = bits(ys);
    const reach = Math.min(size, Math.max(0, power) + seen.jumps + (spent ? 0 : seen.stretch));
    hunt.best = 0;
    hunt.longest = 0;
    const key = (mix(h1, reach) >>> 0) * 0x200000 + (h2 & 0x1fffff);
    const known = wide ? undefined : searched.get(key);
    if (known) {
      hunt.best = known.best;
      hunt.longest = known.longest;
    } else if (reach > 0) {
      for (let k = 0; k < size; k++) weigh(members[k]!, side, seen, size, columns, rowsHeld);
      hunt.nodes = 0;
      hunt.budget = seen.budget;
      hunt.reach = reach;
      hunt.resonance = seen.resonance;
      hunt.cols = cols;
      for (let k = 0; k < size && hunt.nodes < hunt.budget; k++) walk(members[k]!, 0, 0, -1);
      if (!wide) {
        if (searched.size > SEARCHED_MAX) searched.clear();
        searched.set(key, { best: hunt.best, longest: hunt.longest });
      }
    }
    if (reach === 1) {
      if (hunt.best > bestSolo) bestSolo = hunt.best;
      if (!spent && hunt.best > bestSoloNow) bestSoloNow = hunt.best;
    } else {
      score += taste.engine * hunt.best;
      if (!spent) now += hunt.best;
    }

    if (size > largest) {
      second = largest;
      largest = size;
    } else if (size > second) second = size;
    switch (goal.type) {
      case "constellationCount":
        if (size >= goal.size) sets++;
        else bySize[size]!++;
        break;
      case "constellationTag":
        tagAll += tags;
        if (tags > current) current = tags;
        break;
      case "pathLength": {
        const l = hunt.longest;
        if (l > current) current = l;
        if (size > near) near = size;
        break;
      }
      case "constellationColumns": {
        columnsHeld |= xs;
        const need = Math.min(goal.n, cols);
        const short = Math.max(need - columns, goal.size - size);
        if (short < left) left = short;
        const r = (columns / need + Math.min(1, size / goal.size)) / 2;
        if (r > current) current = r;
        break;
      }
      case "corners": {
        cornersAll += corners;
        const short = Math.max(goal.n - corners, goal.size - size);
        if (short < left) left = short;
        const r = (corners + Math.min(goal.size, size)) / (goal.n + goal.size);
        if (r > current) current = r;
        break;
      }
      default:
        break;
    }
  }

  let ratio = 0;
  switch (goal.type) {
    case "constellationSize":
      left = goal.n - largest;
      ratio = (largest + Math.min(0.9, 0.25 * second)) / goal.n;
      break;
    case "constellationCount": {
      // The constellations nearest to done count for the cards they hold; what is missing is cards.
      let held = Math.min(sets, goal.n) * goal.size;
      let open = goal.n - sets;
      for (let k = goal.size - 1; k > 0 && open > 0; k--) {
        const n = Math.min(open, bySize[k]!);
        held += SEED * n * k;
        open -= n;
      }
      const all = goal.n * goal.size;
      left = sets >= goal.n ? 0 : Math.max(1, Math.ceil(all - held));
      ratio = held / all;
      break;
    }
    case "constellationTag":
      left = goal.n - current;
      ratio = (current + Math.min(0.9, 0.3 * (tagAll - current))) / goal.n;
      break;
    case "opponentVoid":
      left = goal.n - seen.lost;
      ratio = seen.lost / goal.n;
      break;
    case "pathLength":
      // Only an invoke wins it, so the road being there counts as one step short.
      left = seen.longest >= goal.n ? 0 : Math.max(1, goal.n - current);
      ratio =
        (Math.min(current, goal.n) + Math.min(0.9, 0.3 * Math.max(0, near - current))) /
        (goal.n + 0.5);
      break;
    case "sigils":
      left = Math.ceil((goal.n - sigils) / 2);
      ratio = (sigils + Math.min(2, 0.3 * makers)) / goal.n;
      break;
    case "constellationColumns":
      ratio =
        current + (0.25 * Math.max(0, bits(columnsHeld) - current * Math.min(goal.n, cols))) / cols;
      break;
    case "corners":
      ratio = current + (0.4 * Math.min(2, cornersAll)) / (goal.n + goal.size);
      break;
  }
  // A sigil is a star that stays, whatever the Great Work.
  if (goal.type !== "sigils") score += 1.5 * Math.min(12, sigils);
  if (left <= 0) score += 5000;
  const r = ratio > 1 ? 1 : ratio;
  score += 300 * r + 300 * r * r * r;
  if (left >= 1 && left <= 3) score += seen.brink[(left - 1) as 0 | 1 | 2];
  score += taste.engine * bestSolo;
  if (seen.soloLimit === 0 || seen.solos < seen.soloLimit) now += bestSoloNow;
  score += handWorth(seen.hand, taste.draw);
  reading.left = left;
  reading.ratio = r;
  reading.now = now;
  return score;
};

/**
 * How good a mat is, counting that its owner can turn one card face up again with a play. Without
 * this a flip looks like a card destroyed, and two bots spend the whole game flipping each other's.
 */
export const mended = (side: Side, seen: Seen) => {
  const plain = measure(side, seen);
  const { left, ratio, now } = reading;
  const { brink } = seen;
  let best = plain;
  // Turning it up takes the play that would have finished the Great Work.
  seen.brink = [brink[1], brink[2], 0];
  for (let i = 0; i < side.def.length; i++) {
    if (side.def[i]! <= 0 || side.up[i] || !side.mine[i]) continue;
    side.up[i] = 1;
    const v = measure(side, seen);
    if (reading.left > 0 && v - seen.mend > best) best = v - seen.mend;
    side.up[i] = 0;
  }
  seen.brink = brink;
  reading.left = left;
  reading.ratio = ratio;
  reading.now = now;
  return best;
};

/** Cards in hand: the first few are plays to come, later ones are only good for an offering. */
const handWorth = (n: number, draw: number) => {
  let v = 0;
  for (let i = 0; i < n; i++)
    v += draw * (i < 2 ? 1.5 : i < 4 ? 1.1 : i < 7 ? 0.8 : i < 10 ? 0.4 : 0.1);
  return v;
};

// ---------------------------------------------------------------------------
// Paths
// ---------------------------------------------------------------------------

export type Route = { readonly cells: ReadonlyArray<number>; readonly value: number };

/**
 * The most promising paths through each unspent constellation, best first: the best few that differ
 * in their cards or their end, and the longest.
 */
export const routes = (side: Side, seen: Seen, perGroup: number, budget: number) => {
  const { cols, rows } = seen;
  const cells = cols * rows;
  const own = link(side, seen);
  const out: Route[] = [];
  let ids = 0;
  for (let i = 0; i < cells; i++) {
    if (side.def[i]! < 0 || !side.up[i] || group[i]! >= 0) continue;
    const size = gather(i, ids, 0);
    ids++;
    let power = own + seen.bonus;
    let xs = 0;
    let ys = 0;
    let spent = false;
    for (let k = 0; k < size; k++) {
      const c = members[k]!;
      power += POWER[side.def[c]!]! + side.sig[c]!;
      xs |= 1 << (c % cols);
      ys |= 1 << Math.floor(c / cols);
      if (side.spent[c]) spent = true;
    }
    const reach = Math.min(size, Math.max(0, power) + seen.jumps + (spent ? 0 : seen.stretch));
    if (spent || reach === 0) continue;
    const solo = seen.soloLimit === 0 || seen.solos < seen.soloLimit;
    for (let k = 0; k < size; k++) weigh(members[k]!, side, seen, size, bits(xs), bits(ys));
    const kept: { cells: number[]; value: number; key: number }[] = [];
    let longest: { cells: number[]; value: number } | null = null;
    found = (value, length) => {
      if (length === 1 && !solo) return;
      if (
        !longest ||
        length > longest.cells.length ||
        (length === longest.cells.length && value > longest.value)
      )
        longest = { cells: Array.from(trail.subarray(0, length)), value };
      const floor = kept.length < perGroup ? -Infinity : kept[kept.length - 1]!.value;
      if (value <= floor) return;
      let key = trail[length - 1]! * 7919;
      for (let k = 0; k < length; k++)
        key = (key + Math.imul(trail[k]! + 1, 40503) * (trail[k]! + 3)) | 0;
      const same = kept.findIndex((x) => x.key === key);
      if (same >= 0) {
        if (kept[same]!.value >= value) return;
        kept.splice(same, 1);
      }
      kept.push({ cells: Array.from(trail.subarray(0, length)), value, key });
      kept.sort((a, b) => b.value - a.value);
      if (kept.length > perGroup) kept.pop();
    };
    hunt.nodes = 0;
    hunt.budget = budget;
    hunt.reach = reach;
    hunt.resonance = seen.resonance;
    hunt.cols = cols;
    hunt.best = hunt.longest = 0;
    for (let k = 0; k < size && hunt.nodes < budget; k++) {
      // Each start gets its share, so a big web's first corner cannot use up the whole search.
      hunt.budget = Math.min(budget, hunt.nodes + Math.ceil((budget - hunt.nodes) / (size - k)));
      walk(members[k]!, 0, 0, -1);
    }
    found = null;
    out.push(...kept.map(({ cells: path, value }) => ({ cells: path, value })));
    const far = longest as { cells: number[]; value: number } | null;
    if (
      far &&
      seen.goal.type === "pathLength" &&
      !kept.some((x) => x.cells.length >= far.cells.length)
    )
      out.push(far);
  }
  return out.sort((a, b) => b.value - a.value);
};
