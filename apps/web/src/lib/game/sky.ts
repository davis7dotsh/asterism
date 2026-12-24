/**
 * What a mat's constellations look like as light: which colour each one has, how brightly it
 * burns, the order light runs through it, and every line between its cards. Pure: the mat draws it.
 */
import {
  type Board,
  type CardId,
  type Cell,
  type Port,
  type Seat,
  activePorts,
  constellations,
  indexCell,
  sightlines,
} from "@asterism/game";
import { type Geo, OPPOSITE, STEP, portPoint } from "./geo.ts";

type Pt = { readonly x: number; readonly y: number };

/** Clear of the accent blue (paths, placement) and of the salmon of a line that is refused. */
export const STAR_COLORS = [
  "#ffd37a",
  "#9ff0c8",
  "#d9b3ff",
  "#ffa9d6",
  "#c8f07a",
  "#ffe9c4",
] as const;

type Group = ReturnType<typeof constellations>[number];

/**
 * The colour of each constellation, by index into `STAR_COLORS`. One keeps the colour most of its
 * cards already had, the largest first, so a constellation is the same light from turn to turn
 * however the board is counted. A card alone has no colour.
 */
export const starColors = (groups: ReadonlyArray<Group>, was: ReadonlyMap<CardId, number>) => {
  const used = new Set<number>();
  const out = new Map<number, number>();
  const linked = groups
    .map((g, i) => ({ g, i }))
    .filter(({ g }) => g.cards.length > 1)
    .toSorted((a, b) => b.g.cards.length - a.g.cards.length || a.i - b.i);
  const late: number[] = [];
  for (const { g, i } of linked) {
    const votes = new Map<number, number>();
    for (const c of g.cards) {
      const v = was.get(c);
      if (v !== undefined) votes.set(v, (votes.get(v) ?? 0) + 1);
    }
    const best = [...votes].filter(([v]) => !used.has(v)).toSorted((a, b) => b[1] - a[1])[0];
    if (!best) {
      late.push(i);
      continue;
    }
    used.add(best[0]);
    out.set(i, best[0]);
  }
  for (const i of late) {
    const free = STAR_COLORS.findIndex((_, k) => !used.has(k));
    const color = free >= 0 ? free : i % STAR_COLORS.length;
    used.add(color);
    out.set(i, color);
  }
  return out;
};

/** How brightly a constellation of this size burns: 0 for a pair, 1 from ten cards. */
export const brightness = (size: number) => Math.min(1, Math.max(0, (size - 2) / 8));

export const pairKey = (a: CardId, b: CardId) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export type Link = {
  readonly key: string;
  readonly from: CardId;
  readonly to: CardId;
  readonly port: Port;
};

/** A star of light where a link meets a port: four long points, four short, 10 across the long ones' half. */
export const STAR = `${Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
  const r = i % 2 ? 3.3 : i % 4 ? 5.4 : 10;
  return `${i ? "L" : "M"}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
}).join("")}Z`;

/** Every link on a mat, once. */
export const linksOf = (board: Board, mat: Seat): ReadonlyArray<Link> => {
  const seen = new Set<string>();
  return sightlines(board, mat).flatMap((l) => {
    if (!l.connected || !l.hit) return [];
    const key = pairKey(l.from, l.hit);
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ key, from: l.from, to: l.hit, port: l.port }];
  });
};

/**
 * How many steps each link is from the first card of its constellation (or from `start`, where it
 * holds it), and which way light runs along it, so one pulse can be seen to travel out through the
 * whole figure.
 */
export const flow = (groups: ReadonlyArray<Group>, links: ReadonlyArray<Link>, start?: CardId) => {
  const next = new Map<CardId, Link[]>();
  for (const l of links)
    for (const id of [l.from, l.to]) next.set(id, [...(next.get(id) ?? []), l]);
  const out = new Map<string, { readonly depth: number; readonly back: boolean }>();
  for (const g of groups) {
    let edge: CardId[] = [start !== undefined && g.cards.includes(start) ? start : g.cards[0]!];
    const seen = new Set(edge);
    for (let depth = 0; edge.length > 0; depth++) {
      const then: CardId[] = [];
      for (const id of edge)
        for (const l of next.get(id) ?? []) {
          if (out.has(l.key)) continue;
          out.set(l.key, { depth, back: l.to === id });
          const other = l.to === id ? l.from : l.to;
          if (seen.has(other)) continue;
          seen.add(other);
          then.push(other);
        }
      edge = then;
    }
  }
  return out;
};

export type Line = {
  readonly key: string;
  readonly a: Pt;
  readonly b: Pt;
  /** `new` and `lost`: what the play being held over the mat would make and break. */
  readonly state: "link" | "new" | "lost" | "blocked" | "open";
  /** The card it starts from. A `link` or `new` line also ends at one. */
  readonly from: CardId;
  readonly to: CardId | null;
};

const cellsOf = (board: Board, mat: Seat) =>
  new Map<CardId, Cell>(
    board.mats[mat].flatMap((s, i) => (s ? [[s.id, indexCell(board.config, i)] as const] : [])),
  );

/** A wall sits just short of the card that does not answer: half the gap, at most 8px off it. */
export const wallAt = (a: Pt, b: Pt) => {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const back = Math.min(len / 2, 8) / len;
  return { x: b.x - (b.x - a.x) * back, y: b.y - (b.y - a.y) * back };
};

/** Every line drawn from a port, on the board as it would be. `before` is the board as it is, when a play is held over it. */
export const linesOf = (
  board: Board,
  mat: Seat,
  geo: Geo,
  before: Board | null,
): ReadonlyArray<Line> => {
  const where = cellsOf(board, mat);
  const links = linksOf(board, mat);
  const had = before ? linksOf(before, mat) : null;
  const hadKeys = new Set(had?.map((l) => l.key));
  const keys = new Set(links.map((l) => l.key));
  const ends = (l: Link, at: ReadonlyMap<CardId, Cell>) => ({
    a: portPoint(geo, at.get(l.from)!, l.port),
    b: portPoint(geo, at.get(l.to)!, OPPOSITE[l.port]),
  });
  const linked = links.map((l): Line => ({
    key: l.key,
    from: l.from,
    to: l.to,
    ...ends(l, where),
    state: had && !hadKeys.has(l.key) ? "new" : "link",
  }));
  const loose = sightlines(board, mat).flatMap((l): ReadonlyArray<Line> => {
    if (l.connected) return [];
    const a = portPoint(geo, where.get(l.from)!, l.port);
    const key = `${l.from}:${l.port}`;
    // A port facing a card with no port back: it reaches halfway and meets a wall.
    if (l.hit) {
      const b = wallAt(a, portPoint(geo, where.get(l.hit)!, OPPOSITE[l.port]));
      return [{ key, a, b, state: "blocked", from: l.from, to: l.hit }];
    }
    const [dx, dy] = STEP[l.port];
    const len = Math.min(dy ? geo.gy * 0.7 : geo.gx * 0.45, 22);
    const b = { x: a.x + dx * len, y: a.y + dy * len };
    return [{ key, a, b, state: "open", from: l.from, to: null }];
  });
  if (!had || !before) return [...linked, ...loose];
  const old = cellsOf(before, mat);
  const lost = had
    .filter((l) => !keys.has(l.key))
    .map((l): Line => ({
      key: `lost:${l.key}`,
      from: l.from,
      to: l.to,
      ...ends(l, old),
      state: "lost",
    }));
  return [...linked, ...loose, ...lost];
};

export type Wall = {
  readonly key: string;
  readonly at: Pt;
  readonly port: Port;
  readonly lit: boolean;
  readonly label: string | null;
};

/**
 * Where two cards see each other but are not linked: a wall between them. Drawn for every port
 * that meets no port back, and, for the card under the pointer, also where neither side has a
 * port, labelled so the reason is on the board.
 */
export const wallsOf = (
  board: Board,
  mat: Seat,
  geo: Geo,
  hover: CardId | null,
): ReadonlyArray<Wall> => {
  const { config } = board;
  const where = cellsOf(board, mat);
  const slots = new Map(board.mats[mat].flatMap((s) => (s ? [[s.id, s] as const] : [])));
  const faced = sightlines(board, mat).filter((l) => l.hit && !l.connected);
  const met = new Set(faced.map((l) => pairKey(l.from, l.hit!)));
  // A blocker between two cards is met from both sides: say so once.
  const told = new Set<CardId>();
  const walls = faced.map((l): Wall => {
    const lit = hover === l.from || hover === l.hit;
    const down = slots.get(l.hit!)?.face === "down";
    const label = lit && !told.has(l.hit!) ? (down ? "face down: blocks" : "no port back") : null;
    if (label && down) told.add(l.hit!);
    return {
      key: `w:${l.from}:${l.port}`,
      at: wallAt(
        portPoint(geo, where.get(l.from)!, l.port),
        portPoint(geo, where.get(l.hit!)!, OPPOSITE[l.port]),
      ),
      port: l.port,
      lit,
      label,
    };
  });
  const h = hover ? slots.get(hover) : undefined;
  const at = hover ? where.get(hover) : undefined;
  if (!h || !at || h.face !== "up") return walls;
  const open = activePorts(h, config);
  const blind = (["N", "E", "S", "W"] as const).flatMap((port): ReadonlyArray<Wall> => {
    if (open.includes(port)) return [];
    const [dx, dy] = STEP[port];
    let [x, y] = [at.x + dx, at.y + dy];
    const inside = () => x >= 0 && y >= 0 && x < config.cols && y < config.rows;
    while (inside() && !board.mats[mat][y * config.cols + x]) [x, y] = [x + dx, y + dy];
    const o = inside() ? board.mats[mat][y * config.cols + x] : null;
    // Their port facing us is a wall already; here neither side has one.
    if (!o || o.face !== "up" || met.has(pairKey(h.id, o.id))) return [];
    const a = portPoint(geo, at, port);
    const b = portPoint(geo, { x, y }, OPPOSITE[port]);
    // Beside the hovered card (half a gap out), not in an empty cell halfway to the other.
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const reach = Math.min(0.5, (dx ? geo.gx : geo.gy) / 2 / len);
    return [
      {
        key: `c:${h.id}:${port}`,
        at: { x: a.x + (b.x - a.x) * reach, y: a.y + (b.y - a.y) * reach },
        port,
        lit: true,
        label: "no ports",
      },
    ];
  });
  return [...walls, ...blind];
};

/** From an empty cell, how far each way you can see before a card or the edge of the mat. */
export const sightsFrom = (board: Board, mat: Seat, geo: Geo, cell: Cell) =>
  (["N", "E", "S", "W"] as const).flatMap((port) => {
    const [dx, dy] = STEP[port];
    const { cols, rows } = board.config;
    let [x, y] = [cell.x + dx, cell.y + dy];
    let last: Cell | null = null;
    while (x >= 0 && y >= 0 && x < cols && y < rows) {
      last = { x, y };
      if (board.mats[mat][y * cols + x]) break;
      [x, y] = [x + dx, y + dy];
    }
    if (!last) return [];
    const met = !!board.mats[mat][last.y * cols + last.x];
    return [
      {
        port,
        a: portPoint(geo, cell, port),
        b: portPoint(geo, last, met ? OPPOSITE[port] : port),
        met,
      },
    ];
  });
