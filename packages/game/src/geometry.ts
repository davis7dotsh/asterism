import { getCard } from "./cards.ts";
import type { CardId, Cell, Mat, Port, RulesConfig, Seat, Slot, Zone } from "./schema.ts";

/** Anything with mats and rules: a `GameState` or a `PlayerView`. */
export type Board = {
  readonly config: RulesConfig;
  readonly mats: readonly [Mat, Mat];
};

type PathPlayer = { readonly pathBonus: number; readonly solos: number };

/** A board that also knows each player's pending path bonus. */
export type BoardWithBonus = Board & {
  readonly players: readonly [PathPlayer, PathPlayer];
};

/**
 * Mats that will never change again (a finished state's, or a view's). Their links and groups are
 * worked out once and kept. The engine's drafts are not settled, so they are always read afresh.
 */
type Settled = {
  lines?: ReadonlyArray<Sightline>;
  adj?: Adjacency;
  groups?: ReadonlyArray<Group>;
  power?: MatPower;
};
const settled = new WeakMap<Mat, Settled>();

const sameSlot = (a: Slot | null, b: Slot | null) =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.id === b.id &&
    a.def === b.def &&
    a.owner === b.owner &&
    a.face === b.face &&
    a.reversed === b.reversed &&
    a.spent === b.spent &&
    a.sigils === b.sigils);

/**
 * Promise that these mats will not be mutated from here on, so their geometry can be cached.
 * A mat an action left as it was in `before` keeps what was already worked out for it.
 */
export const settle = (mats: readonly [Mat, Mat], before?: readonly [Mat, Mat]) => {
  mats.forEach((mat, i) => {
    if (settled.has(mat)) return;
    const old = before?.[i];
    const known = old && settled.get(old);
    const same = known && old.length === mat.length && mat.every((s, k) => sameSlot(s, old[k]!));
    settled.set(mat, same ? known : {});
  });
};

const STEP: Record<Port, readonly [number, number]> = {
  N: [0, -1],
  E: [1, 0],
  S: [0, 1],
  W: [-1, 0],
};
const OPPOSITE: Record<Port, Port> = { N: "S", E: "W", S: "N", W: "E" };

export const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

export const cellIndex = (config: RulesConfig, cell: Cell) => cell.y * config.cols + cell.x;
export const indexCell = (config: RulesConfig, i: number): Cell => ({
  x: i % config.cols,
  y: Math.floor(i / config.cols),
});
export const inBounds = (config: RulesConfig, cell: Cell) =>
  Number.isInteger(cell.x) &&
  Number.isInteger(cell.y) &&
  cell.x >= 0 &&
  cell.y >= 0 &&
  cell.x < config.cols &&
  cell.y < config.rows;

/** Whether a cell is in a zone: `edge` is the border of the mat (corners included). */
export const inZone = (config: RulesConfig, cell: Cell, zone: Zone) => {
  const sideX = cell.x === 0 || cell.x === config.cols - 1;
  const sideY = cell.y === 0 || cell.y === config.rows - 1;
  return zone === "corner" ? sideX && sideY : sideX || sideY;
};

/** The four corner cells of a mat. */
export const cornerCells = (config: RulesConfig): ReadonlyArray<Cell> => [
  { x: 0, y: 0 },
  { x: config.cols - 1, y: 0 },
  { x: 0, y: config.rows - 1 },
  { x: config.cols - 1, y: config.rows - 1 },
];

/**
 * Where a slide can take the card at `index`: in each direction, the last empty cell before a
 * card or the edge. Zero to four cells.
 */
export const slideCells = (board: Board, mat: Seat, index: number): ReadonlyArray<Cell> => {
  const { config } = board;
  const from = indexCell(config, index);
  return Object.values(STEP).flatMap(([dx, dy]) => {
    let last: Cell | null = null;
    for (
      let c = { x: from.x + dx, y: from.y + dy };
      inBounds(config, c) && !board.mats[mat][cellIndex(config, c)];
      c = { x: c.x + dx, y: c.y + dy }
    )
      last = c;
    return last ? [last] : [];
  });
};

/** Empty cells strictly between two cells of one row or column. */
export const gapBetween = (board: Board, mat: Seat, a: Cell, b: Cell) => {
  const { config } = board;
  const dx = Math.sign(b.x - a.x);
  const dy = Math.sign(b.y - a.y);
  if (dx !== 0 && dy !== 0) return 0;
  let n = 0;
  for (
    let c = { x: a.x + dx, y: a.y + dy };
    c.x !== b.x || c.y !== b.y;
    c = { x: c.x + dx, y: c.y + dy }
  )
    if (!board.mats[mat][cellIndex(config, c)]) n++;
  return n;
};

/** Whether `mat` has a face-up card of its owner that lets links pass through face-down cards. */
const linksThrough = (board: Board, mat: Seat) =>
  board.mats[mat].some(
    (s) =>
      s?.face === "up" &&
      s.owner === mat &&
      (getCard(s.def).statics ?? []).some((st) => st.type === "linkThrough"),
  );

/** Ports a card on a mat actually has right now. Face-down cards have none. */
export const activePorts = (slot: Slot, config: RulesConfig): ReadonlyArray<Port> => {
  if (slot.face === "down") return [];
  const printed = getCard(slot.def).ports;
  return slot.reversed && config.reversed === "rotate" ? printed.map((p) => OPPOSITE[p]) : printed;
};

/** Where a card is on a board, if anywhere. */
export const locate = (board: Board, card: CardId) => {
  for (const mat of [0, 1] as const) {
    const index = board.mats[mat].findIndex((s) => s?.id === card);
    if (index >= 0) {
      const slot = board.mats[mat][index]!;
      return { mat, index, cell: indexCell(board.config, index), slot };
    }
  }
  return null;
};

/** One port's line of sight: the first card it sees and whether they connect. */
export type Sightline = {
  readonly from: CardId;
  readonly port: Port;
  /** First card in that direction, or null if the line runs off the mat. */
  readonly hit: CardId | null;
  /** True when `hit` is face up with a port pointing back. Otherwise `hit` is a blocker. */
  readonly connected: boolean;
};

/** Every face-up port's line of sight on one mat. */
export const sightlines = (board: Board, mat: Seat): ReadonlyArray<Sightline> => {
  const memo = settled.get(board.mats[mat]);
  if (memo?.lines) return memo.lines;
  const lines = readSightlines(board, mat);
  if (memo) memo.lines = lines;
  return lines;
};

const readSightlines = (board: Board, mat: Seat): ReadonlyArray<Sightline> => {
  const { config } = board;
  const slots = board.mats[mat];
  const through = linksThrough(board, mat);
  const out: Sightline[] = [];
  slots.forEach((slot, i) => {
    if (!slot) return;
    const { x, y } = indexCell(config, i);
    for (const port of activePorts(slot, config)) {
      const [dx, dy] = STEP[port];
      let cx = x + dx;
      let cy = y + dy;
      let hit: Slot | null = null;
      while (cx >= 0 && cy >= 0 && cx < config.cols && cy < config.rows) {
        const s = slots[cy * config.cols + cx];
        // The Buried Road: the owner's own face-down cards no longer block.
        if (s && !(through && s.face === "down" && s.owner === mat)) {
          hit = s;
          break;
        }
        cx += dx;
        cy += dy;
      }
      out.push({
        from: slot.id,
        port,
        hit: hit?.id ?? null,
        connected: hit !== null && activePorts(hit, config).includes(OPPOSITE[port]),
      });
    }
  });
  return out;
};

/** Adjacency between connected cards on one mat. Every face-up card has an entry. */
export type Adjacency = ReadonlyMap<CardId, ReadonlyArray<CardId>>;

export const connections = (board: Board, mat: Seat): Adjacency => {
  const memo = settled.get(board.mats[mat]);
  if (memo?.adj) return memo.adj;
  const adj = new Map<CardId, CardId[]>();
  for (const slot of board.mats[mat]) if (slot?.face === "up") adj.set(slot.id, []);
  for (const line of sightlines(board, mat))
    if (line.connected && line.hit) adj.get(line.from)!.push(line.hit);
  if (memo) memo.adj = adj;
  return adj;
};

export type Constellation = {
  /** Card ids in mat order. */
  readonly cards: ReadonlyArray<CardId>;
  /** Sum of power pips and sigils plus static modifiers, never below 0. */
  readonly power: number;
  /** Contains a spent card, so it cannot be invoked. */
  readonly spent: boolean;
};

/** What the face-up statics on one mat add to its own constellations and to the other mat's. */
type MatPower = { readonly own: number; readonly enemy: number };

const readPower = (slots: Mat): MatPower => {
  let own = 0;
  let enemy = 0;
  for (const slot of slots) {
    if (slot?.face !== "up") continue;
    for (const s of getCard(slot.def).statics ?? [])
      if (s.type === "power") {
        if (s.side === "own") own += s.n;
        else enemy += s.n;
      }
  }
  return { own, enemy };
};

const matPower = (slots: Mat) => {
  const memo = settled.get(slots);
  if (memo?.power) return memo.power;
  const power = readPower(slots);
  if (memo) memo.power = power;
  return power;
};

/** Power added to every constellation on `mat` by face-up statics on both mats. */
export const staticPower = (board: Board, mat: Seat) =>
  matPower(board.mats[mat]).own + matPower(board.mats[other(mat)]).enemy;

/** A constellation before the statics on both mats are added to its power. */
type Group = Constellation & { readonly pips: number };

const readGroups = (board: Board, mat: Seat): ReadonlyArray<Group> => {
  const adj = connections(board, mat);
  const slots = board.mats[mat];
  const at = new Map<CardId, number>();
  slots.forEach((s, i) => s && at.set(s.id, i));
  const seen = new Set<CardId>();
  const out: Group[] = [];
  for (const slot of slots) {
    if (!slot || slot.face !== "up" || seen.has(slot.id)) continue;
    const cards: CardId[] = [slot.id];
    seen.add(slot.id);
    // `cards` grows while it is read: a breadth-first walk over the links.
    for (let k = 0; k < cards.length; k++)
      for (const n of adj.get(cards[k]!) ?? [])
        if (!seen.has(n)) {
          seen.add(n);
          cards.push(n);
        }
    cards.sort((a, b) => at.get(a)! - at.get(b)!);
    let pips = 0;
    let spent = false;
    for (const id of cards) {
      const s = slots[at.get(id)!]!;
      pips += getCard(s.def).power + s.sigils;
      spent ||= s.spent;
    }
    out.push({ cards, pips, power: Math.max(0, pips), spent });
  }
  return out;
};

/** Connected components of face-up cards on a mat. */
export const constellations = (board: Board, mat: Seat): ReadonlyArray<Constellation> => {
  const memo = settled.get(board.mats[mat]);
  const groups = memo?.groups ?? readGroups(board, mat);
  if (memo) memo.groups = groups;
  const bonus = staticPower(board, mat);
  return groups.map(({ cards, pips, spent }) => ({
    cards,
    power: Math.max(0, pips + bonus),
    spent,
  }));
};

/** Distinct columns and rows the given cards occupy on `mat` (their span). */
export const spanOf = (board: Board, mat: Seat, cards: ReadonlyArray<CardId>) => {
  const wanted = new Set(cards);
  const cols = new Set<number>();
  const rows = new Set<number>();
  board.mats[mat].forEach((slot, i) => {
    if (!slot || !wanted.has(slot.id)) return;
    const cell = indexCell(board.config, i);
    cols.add(cell.x);
    rows.add(cell.y);
  });
  return { columns: cols.size, rows: rows.size };
};

/** Maximum number of cards on a path through a constellation with this power. */
export const reachOf = (config: RulesConfig, power: number, bonus = 0) =>
  Math.max(0, (config.pathLength === "jumps" ? power + 1 : power) + bonus);

/** Whether a player who has invoked `solos` single-card paths this turn may invoke another. */
export const soloAllowed = (config: RulesConfig, solos: number) =>
  config.soloInvokes === 0 || solos < config.soloInvokes;

/** Whether the last card of a path of `cards` resolves twice. */
export const resonates = (config: RulesConfig, cards: number) =>
  config.resonance > 0 && cards >= config.resonance;

/** All simple paths starting at `start`, up to `maxCards` cards, start included. */
export const pathsFrom = (
  adj: ReadonlyMap<CardId, ReadonlyArray<CardId>>,
  start: CardId,
  maxCards: number,
) => {
  const out: CardId[][] = [];
  if (maxCards < 1 || !adj.has(start)) return out;
  const path = [start];
  const onPath = new Set(path);
  const walk = () => {
    out.push([...path]);
    if (path.length >= maxCards) return;
    for (const n of adj.get(path[path.length - 1]!) ?? []) {
      if (onPath.has(n)) continue;
      path.push(n);
      onPath.add(n);
      walk();
      path.pop();
      onPath.delete(n);
    }
  };
  walk();
  return out;
};

/** Length in cards of the longest simple path within `maxCards`, starting anywhere in `cards`. */
export const longestPath = (
  adj: ReadonlyMap<CardId, ReadonlyArray<CardId>>,
  cards: ReadonlyArray<CardId>,
  maxCards: number,
) => {
  let best = 0;
  const onPath = new Set<CardId>();
  const walk = (id: CardId, len: number) => {
    if (len > best) best = len;
    if (best >= maxCards || len >= maxCards) return;
    for (const n of adj.get(id) ?? []) {
      if (onPath.has(n)) continue;
      onPath.add(n);
      walk(n, len + 1);
      onPath.delete(n);
    }
  };
  for (const c of cards) {
    if (best >= Math.min(maxCards, cards.length)) break;
    onPath.add(c);
    walk(c, 1);
    onPath.delete(c);
  }
  return best;
};

/**
 * Every path the player on `mat` could invoke right now that starts at `start`.
 * Empty if the card is not face up there or its constellation is spent.
 */
export const reachablePaths = (board: BoardWithBonus, mat: Seat, start: CardId) => {
  const group = constellations(board, mat).find((c) => c.cards.includes(start));
  if (!group || group.spent) return [];
  const reach = reachOf(board.config, group.power, board.players[mat].pathBonus);
  const paths = pathsFrom(connections(board, mat), start, reach);
  return soloAllowed(board.config, board.players[mat].solos)
    ? paths
    : paths.filter((p) => p.length > 1);
};

/** Whether consecutive cards of `path` are connected on `mat` and none repeats. */
export const isConnectedPath = (board: Board, mat: Seat, path: ReadonlyArray<CardId>) => {
  if (path.length === 0 || new Set(path).size !== path.length) return false;
  const adj = connections(board, mat);
  if (!adj.has(path[0]!)) return false;
  for (let i = 1; i < path.length; i++)
    if (!(adj.get(path[i - 1]!) ?? []).includes(path[i]!)) return false;
  return true;
};
