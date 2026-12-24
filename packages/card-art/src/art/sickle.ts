import { circle } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const NIGHT = "#08060A";
const f1 = (v: number) => Math.round(v * 10) / 10;

// --- The tool: a turned handle on a leather thong, a brass collar, and a crescent of steel whose
// inner edge is the cutting one.
const thong = "M80 45C74 38 76 28 80 20C83 15 88 16 89 21C92 29 93 38 88 45";
const handle =
  "M78 43C78 39.6 90 39.6 90.4 43C91 47 88.6 49 88.4 53C88.4 60 91.4 66 90.6 74C90.2 79 88.6 82 88.6 85H79C79 82 77 79 76.8 74C76.6 66 79.6 60 79.4 53C79.2 49 77.4 47 78 43Z";
const collar = "M77.6 84H90L89 92.6H78.8Z";
const blade =
  "M79.4 92H88.4C90 98 97 98.6 105 103C122 112 133 128 131.4 147C129.6 169 110 184.4 86 184C58 183 36.6 162 33 128C41 151 58 163.6 79 163.4C98 163 111 153 112 139C112.6 125 103 116 92 110C84 105.6 79.6 100 79.4 92Z";
/** The ground edge: a bright bevel just inside the cutting curve. */
const bevel =
  "M33 128C41 151 58 163.6 79 163.4C98 163 111 153 112 139C112.6 125 103 116 92 110C104 113.6 118.6 124 118.6 140C118.4 158 101 170 80 170C57 170 39 153 33 128Z";
const spine = "M96 99C116 107 131.4 126 130.4 147C128.4 168 109 183 86 182.6C64 182 46 169 38 146";
const fuller =
  "M100 107C116 116 125 130 124.4 146C122.6 163 106 176.6 86 176.6C72 176.4 60 171 51 161";

// --- Two cut brambles thrown over the crook of the blade.
type Cane = {
  readonly d: string;
  readonly w: ReadonlyArray<number>;
  /** Thorns: [x, y, angle the thorn points in degrees (0 = right, y down), length]. */
  readonly thorns: ReadonlyArray<readonly [number, number, number, number]>;
  /** Leaves: [x, y, angle, size]. */
  readonly leaves: ReadonlyArray<readonly [number, number, number, number]>;
};
const BACK: Cane = {
  d: "M150 96C138 116 124 138 100 152C78 163 48 168 14 194",
  w: [2, 4.4, 6, 6.6, 6.6],
  thorns: [
    [140, 111, -160, 11],
    [57, 170, 74, 11],
    [40, 177.6, -118, 11],
  ],
  leaves: [
    [149, 98, -96, 26],
    [144, 105, -18, 24],
    [133, 124, 20, 20],
    [28, 184, -168, 24],
  ],
};
const FRONT: Cane = {
  d: "M20 80C32 104 50 134 76 150C102 164 128 170 152 196",
  w: [2, 4.6, 6.4, 7, 7],
  thorns: [
    [30, 98, -24, 11],
    [48, 126, 146, 12],
    [59, 137, -48, 12],
    [104, 163.4, -66, 12],
    [121, 171, 112, 12],
    [137, 181.4, -44, 11],
  ],
  leaves: [
    [21, 83, -86, 26],
    [24, 90, -164, 25],
    [39, 113, 164, 21],
    [142, 184, 40, 24],
  ],
};
const thorn = ([x, y, deg, len]: Cane["thorns"][number]) => {
  const a = (deg * Math.PI) / 180;
  const [dx, dy] = [Math.cos(a), Math.sin(a)];
  // A hooked thorn: broad at the bark, bent a little at the tip.
  return `M${f1(x - dy * 4)} ${f1(y + dx * 4)}Q${f1(x + dx * len * 0.5 - dy)} ${f1(y + dy * len * 0.5 + dx)} ${f1(x + dx * len - dy * 1.6)} ${f1(y + dy * len + dx * 1.6)}Q${f1(x + dx * len * 0.4 + dy * 2)} ${f1(y + dy * len * 0.4 - dx * 2)} ${f1(x + dy * 4)} ${f1(y - dx * 4)}Z`;
};
const LEAF =
  "M0 0C0.16 -0.26 0.36 -0.4 0.56 -0.36C0.78 -0.3 0.92 -0.12 1.06 0C0.9 0.14 0.76 0.3 0.54 0.34C0.32 0.36 0.14 0.24 0 0Z";
const MIDRIB = "M0.04 0C0.36 -0.05 0.66 -0.02 0.96 0";

/** The one bright drop, gathering under the lowest part of the blade, and the one before it. */
const DX = 86;
const drop = `M${DX} 185C${DX + 1.6} 190 ${DX + 5.4} 193 ${DX + 5.4} 197.4C${DX + 5.4} 204.6 ${DX - 5.4} 204.6 ${DX - 5.4} 197.4C${DX - 5.4} 193 ${DX - 1.6} 190 ${DX} 185Z`;

/** The thorn bough it hangs from. */
const BOUGH: Cane = {
  d: "M206 6C160 12 128 24 86 21C44 18 10 34 -46 28",
  w: [6, 7, 8.6, 9.6, 11],
  thorns: [
    [132, 19, 70, 12],
    [108, 22, -104, 11],
    [58, 21.6, 104, 12],
    [34, 25, -70, 11],
    [4, 28.6, 84, 12],
  ],
  leaves: [
    [146, 16, 62, 22],
    [150, 15, 116, 19],
    [22, 27, 66, 21],
    [18, 27.6, 122, 23],
  ],
};

// --- The cut field behind, at the end of the day.
const HORIZON = 172;
const field = (x0: number, x1: number) =>
  `M${x0} ${HORIZON - 4}Q60 ${HORIZON + 3} ${x1} ${HORIZON - 6}V246H${x0}Z`;
/** Stubble: rows running to one far point. */
const ROWS = [-190, -120, -66, -22, 20, 62, 106, 150, 200, 262, 340].map((x, i) => {
  const [vx, vy] = [96, HORIZON - 16];
  const at = (t: number) => `${f1(vx + (x - vx) * t)} ${f1(vy + (246 - vy) * t)}`;
  return { d: `M${at(0.24 + (i % 3) * 0.03)}L${at(1)}`, odd: i % 2 === 1 };
});
const SHEAF =
  "M-9 0C-6 -9 -4 -13 -3 -16C-7 -21 -9 -26 -9 -30C-5 -28 -3 -31 0 -33C3 -30 6 -31 9 -28C8 -23 6 -20 3.4 -16C5 -11 8 -7 10 0Z";
const SHEAVES = [
  [-6, 178, 0.92],
  [15, 175, 0.62],
  [166, 177, 0.9],
  [141, 172, 0.5],
] as const;

/** Sickle: a crescent blade hung from a thorn bough over a cut field, one bright drop. */
export const sickle: ArtPiece = {
  focus: [20, 210],
  draw: (p) => {
    const steel = p.mix(p.ink, p.accent, 0.2);
    const cane = (c: Cane) => {
      const th = c.thorns.map(thorn).join("");
      return (
        p.line(c.d, { color: NIGHT, weight: 7.4, pressed: false }) +
        p.dark(th, NIGHT) +
        p.pencil(th, { color: p.accent, pressure: 0.9 }) +
        p.line(c.d, { color: p.mix(p.accent, p.body, 0.25), weight: 4.4 }) +
        c.leaves
          .map(
            ([x, y, a, s]) =>
              `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">` +
              `<path d="${LEAF}" fill="${p.mix(p.body, p.accent, 0.62)}" stroke="${NIGHT}" stroke-width="0.09"/>` +
              `<path d="${MIDRIB}" fill="none" stroke="${p.light}" stroke-width="0.06"/></g>`,
          )
          .join("")
      );
    };
    return (
      p.dark(field(-14, 174), p.mix(p.body, NIGHT, 0.2)) +
      p.pencil(field(-14, 174), { color: p.accent, pressure: 0.4, angle: 2, fade: { top: 50 } }) +
      (p.tiny ? "" : p.line(ROWS.map((w) => w.d).join(""), { color: p.accent, weight: "f" })) +
      SHEAVES.map(
        ([x, y, k]) =>
          `<g transform="translate(${x} ${y}) scale(${k})">${p.dark(SHEAF)}${p.pencil(SHEAF, { color: p.accent, pressure: 0.55, angle: 86 })}</g>`,
      ).join("") +
      p.glow(84, 128, 66, 0.4) +
      cane(BOUGH) +
      p.line(thong, { color: p.light, weight: "m" }) +
      cane(BACK) +
      p.dark(blade, NIGHT) +
      p.pencil(blade, { color: steel, pressure: 0.74, angle: -30 }) +
      p.pencil(bevel, { color: "#FFFFFF", pressure: 1, angle: 20 }) +
      p.f(fuller) +
      p.k(blade) +
      p.dark(handle) +
      p.pencil(handle, {
        color: p.accent,
        pressure: 0.8,
        angle: 88,
        over: { color: p.light, pressure: 0.4, angle: 80, fade: { from: [77, 60], to: [86, 60] } },
      }) +
      p.k(handle) +
      p.pencil(collar, { color: p.light, pressure: 1, angle: 0 }) +
      p.m(collar) +
      cane(FRONT) +
      p.glow(DX, 196, 16, 0.7, p.light) +
      p.pencil(drop, { color: p.light, pressure: 1, angle: 88 }) +
      p.pencil(circle(DX - 1.8, 197, 1.6), { color: "#FFFFFF", pressure: 1 }) +
      p.m(drop)
    );
  },
  reference: (k) => {
    const root = k.scheme.pattern === "root";
    const [x0, x1] = [k.view.x, k.view.x + k.view.w];
    const earth = k.tone(k.local.earth);
    const straw = k.tone(k.local.dryLeaf);
    const ash = k.tone(k.local.wood);
    const steel = k.pale(k.local.silver, 0.7);
    const brass = k.tone(k.local.brass);
    const stem = root ? k.tone(k.local.moss) : k.tone(k.mix(k.local.thorn, k.local.berry, 0.25));
    const leaf = root ? k.tone(k.local.leaf) : k.tone(k.mix(k.local.leaf, k.local.water, 0.35));
    const cut = k.tone(k.local.sand);
    // The accent is the drop: blood red on the green card, molten gold on the red one.
    const [dropCore, dropMid, dropEdge] = root
      ? ["#FFC9B8", "#F0384A", k.local.crimson]
      : [k.local.flameCore, k.local.flame, k.local.flameEdge];

    const cane = (c: Cane, dim: number) => {
      const th = c.thorns.map(thorn).join("");
      const end = c.d.match(/(-?[\d.]+) (-?[\d.]+)$/)!;
      return (
        k.fill(th, k.mix(k.mix(stem.lit, cut.lit, 0.35), stem.shadow, dim)) +
        k.taper(c.d, c.w, k.mix(stem.mid, stem.shadow, dim)) +
        k.at(
          -0.7,
          -0.9,
          0,
          1,
          k.taper(
            c.d,
            c.w.map((w) => w * 0.42),
            k.mix(stem.glint, stem.mid, 0.25 + dim),
            0.9,
          ),
        ) +
        // The cut end, pale and fresh.
        k.fill(circle(Number(end[1]), Number(end[2]), 3.4), cut.glint) +
        c.leaves
          .map(([x, y, a, s]) =>
            k.at(
              x,
              y,
              a,
              s,
              k.fill(
                LEAF,
                k.lin(
                  [0, -0.4],
                  [0.2, 0.4],
                  [
                    [0, k.mix(leaf.lit, leaf.shadow, dim)],
                    [1, leaf.shadow],
                  ],
                ),
              ) + k.line(MIDRIB, k.mix(leaf.glint, leaf.mid, 0.4 + dim * 0.6), 0.06),
            ),
          )
          .join("")
      );
    };
    const leafMarks = (c: Cane) =>
      c.leaves.map(([x, y, a, s]) => k.at(x, y, a, s, k.mark(LEAF))).join("");
    const caneBand = (c: Cane) =>
      k.taperPath(
        c.d,
        c.w.map((w) => w + 1),
      ) + c.thorns.map(thorn).join("");
    const land = field(x0 - 2, x1 + 2);
    const picture =
      k.sky({
        horizon: HORIZON,
        lift: 0.5,
        glow: { at: [84, 138], r: 112, color: k.suit.bright, strength: 0.75 },
      }) +
      // The last of the day, low behind the blade: pale, so the steel's dark back stands on it.
      k.at(84, HORIZON - 4, 0, [1, 0.4], k.glow(0, 0, 118, k.suit.haze, 0.6)) +
      k.fill(
        land,
        k.lin(
          [0, HORIZON - 2],
          [0, 232],
          [
            [0, k.mix(straw.lit, k.suit.mid, 0.45)],
            [0.25, k.mix(earth.mid, k.suit.mid, 0.4)],
            [1, k.mix(earth.deep, k.suit.deep, 0.4)],
          ],
        ),
      ) +
      k.clip(
        land,
        ROWS.map((w) =>
          k.taper(
            w.d,
            [0.8, 3, 7],
            w.odd ? k.mix(straw.mid, k.suit.mid, 0.3) : k.suit.deep,
            w.odd ? 0.75 : 0.6,
          ),
        ).join(""),
      ) +
      SHEAVES.map(
        ([x, y, s]) =>
          k.soft(
            k.at(x + 3, y + 1, 0, [s, s * 0.2], k.fill(circle(0, 0, 13), k.suit.deep, 0.8)),
            1,
          ) +
          k.at(
            x,
            y,
            0,
            s,
            k.fill(
              SHEAF,
              k.lin(
                [x < 80 ? 9 : -9, 0],
                [x < 80 ? -9 : 9, 0],
                [
                  [0, k.mix(straw.lit, k.suit.haze, 0.15)],
                  [0.5, straw.mid],
                  [1, straw.shadow],
                ],
              ),
            ) + k.line("M-3.4 -16H3.6", straw.deep, 2),
          ),
      ).join("") +
      cane(BOUGH, 0.5) +
      k.line(thong, k.tone(k.local.rope).lit, 2.4) +
      cane(BACK, 0.45) +
      // Steel: dark along the spine, a clean white bevel on the cutting edge.
      k.fill(
        blade,
        k.lin(
          [44, 100],
          [122, 184],
          [
            [0, steel.lit],
            [0.4, steel.mid],
            [0.72, steel.shadow],
            [1, steel.deep],
          ],
        ),
      ) +
      k.clip(
        blade,
        k.taper(fuller, [1.4, 3.4, 4, 3, 1], steel.deep, 0.7) +
          k.soft(k.line("M112 108C118 113 122 119 125 126", "#FFFFFF", 5, 0.8), 1.4) +
          k.fill(
            bevel,
            k.lin(
              [34, 130],
              [118, 150],
              [
                [0, "#FFFFFF"],
                [0.55, steel.glint],
                [1, steel.lit],
              ],
            ),
          ),
      ) +
      k.taper(spine, [0.8, 1.8, 1, 1.8, 0.6], k.mix(steel.lit, k.suit.haze, 0.3), 0.85) +
      // Handle and collar.
      k.fill(
        handle,
        k.lin(
          [77, 60],
          [91, 60],
          [
            [0, ash.lit],
            [0.32, ash.glint],
            [0.6, ash.mid],
            [1, ash.shadow],
          ],
        ),
      ) +
      k.clip(
        handle,
        k.taper("M76 50C82 52.6 88 52 92 50M76 78C82 80 88 80 92 78", [1, 2, 1], ash.deep, 0.9),
      ) +
      k.fill(
        collar,
        k.lin(
          [78, 0],
          [90, 0],
          [
            [0, brass.lit],
            [0.35, brass.glint],
            [1, brass.shadow],
          ],
        ),
      ) +
      // The near cane, with its own shadow on the steel.
      k.clip(blade, k.soft(k.at(3, 4, 0, 1, k.taper(FRONT.d, 6, k.suit.deep, 0.75)), 1.3)) +
      cane(FRONT, 0) +
      // The drop.
      k.glow(DX, 196, 26, dropMid, 0.75) +
      k.fill(
        drop,
        k.rad(
          [DX, 197],
          11,
          [
            [0, dropMid],
            [0.5, dropMid],
            [1, dropEdge],
          ],
          [DX - 1, 199],
        ),
      ) +
      k.fill(`M${DX - 3} 195.6a1.7 2.4 0 1 0 3.4 0a1.7 2.4 0 1 0 -3.4 0Z`, dropCore);

    return {
      picture,
      salience:
        k.focus(DX, 190, 26, 24) +
        k.mark(blade, 0.8, 1.6) +
        k.mark(caneBand(BACK) + caneBand(FRONT), 0.85, 1) +
        leafMarks(BACK) +
        leafMarks(FRONT) +
        k.mark(caneBand(BOUGH), 0.55, 1) +
        SHEAVES.map(([x, y, s]) => k.at(x, y, 0, s, k.mark(SHEAF, 0.45, 2))).join("") +
        k.mark(handle + collar, 0.7, 1.5),
      direction:
        k.dir(land, 3, 0.6) +
        ROWS.map((w) => {
          const n = (w.d.match(/-?[\d.]+/g) ?? []).map(Number);
          return k.flow(
            [
              [n[0]!, n[1]!],
              [n[2]!, n[3]!],
            ],
            9,
          );
        }).join("") +
        SHEAVES.map(([x, y, s]) => k.at(x, y, 0, s, () => k.dir(SHEAF, 88))).join("") +
        k.flow(
          [
            [84, 95],
            [106, 106],
            [121, 122],
            [124, 146],
            [112, 166],
            [86, 175],
            [60, 167],
            [42, 148],
            [34, 130],
          ],
          20,
        ) +
        k.dir(handle, 88) +
        k.dir(collar, 0) +
        k.flow(
          [
            [20, 80],
            [47, 124],
            [76, 150],
            [122, 171],
            [152, 196],
          ],
          6,
        ),
      crisp:
        k.mark(blade) +
        k.mark(handle + collar) +
        k.mark(caneBand(FRONT)) +
        leafMarks(FRONT) +
        leafMarks(BACK) +
        k.mark(drop, 1, 0.6),
    };
  },
};
