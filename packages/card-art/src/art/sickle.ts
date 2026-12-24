import { type Pt, circle, sample } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const NIGHT = "#08060A";
const f1 = (v: number) => Math.round(v * 10) / 10;

// --- The tool, hung up by the back of its blade: the crescent arches over, the handle falls on
// the right and the point on the left.
const blade =
  "M139 152C153 128 152 86 128 61C104 38 64 40 42 67C25 90 23 122 35 154C35 126 42 101 57 85C74 67 99 68 112 87C123 103 126 128 125 149Z";
/** The ground edge: a bright bevel along the cutting curve. */
const bevel =
  "M35 154C35 126 42 101 57 85C74 67 99 68 112 87C123 103 126 128 125 149L130 150C131 126 128 98 115 81C100 62 72 61 54 79C38 96 33 124 35 154Z";
const spine = "M141 146C151 124 149 88 126 64C104 43 67 45 46 70C32 88 28 112 32 136";
const collar = "M124 147L140 150.4L138.4 160L123.4 157.4Z";
const handle =
  "M123.4 157C121 164 119.6 170 119.6 177C119.6 185 116.4 192 115.6 201C115.4 208 131.4 211 133 204C134.6 195 137 188 137.4 179C137.6 172 138.4 166 138.4 160Z";
const rings = "M120 175C126 178 132 179 137.4 178M117 193C123 196 129 197 134.6 196";
/** The one bright drop, leaving the point. */
const [DX, DY] = [35, 170];
const drop = `M${DX} ${DY - 12}C${DX + 2} ${DY - 6} ${DX + 6.4} ${DY - 2} ${DX + 6.4} ${DY + 2.6}C${DX + 6.4} ${DY + 10.6} ${DX - 6.4} ${DY + 10.6} ${DX - 6.4} ${DY + 2.6}C${DX - 6.4} ${DY - 2} ${DX - 2} ${DY - 6} ${DX} ${DY - 12}Z`;

// --- The cut thorns: three canes tied in a bunch and hung head down under the arch.
const [KX, KY] = [85, 84];
type Cane = { readonly pts: ReadonlyArray<Pt>; readonly from: number; readonly side: 1 | -1 };
const CANES: ReadonlyArray<Cane> = [
  {
    pts: [
      [89, 72],
      [KX, KY],
      [75, 104],
      [64, 122],
      [61, 141],
      [53, 156],
    ],
    from: 16,
    side: 1,
  },
  {
    pts: [
      [81, 71],
      [KX, KY],
      [95, 104],
      [104, 120],
      [103, 140],
      [109, 157],
    ],
    from: 18,
    side: -1,
  },
  {
    pts: [
      [85, 69],
      [KX, KY],
      [84, 108],
      [89, 130],
      [82, 152],
      [85, 176],
    ],
    from: 20,
    side: 1,
  },
];
const CANE_W = [5.4, 6.6, 7, 6.2, 5, 3];
const PER = 8;
const runs = CANES.map((c) => sample(c.pts, PER));
const path = (pts: ReadonlyArray<Pt>) => `M${pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L")}`;
const canes = runs.map(path);
/** Thorns up both sides of each cane, by turns, hooked back toward the knot. */
const THORNS = runs.flatMap((pts, c) =>
  pts.flatMap((at, i) => {
    const step = i - CANES[c]!.from;
    if (step < 0 || step % 6 !== 0 || i > pts.length - 3) return [];
    const next = pts[i + 1]!;
    const along = Math.atan2(next[1] - at[1], next[0] - at[0]);
    const side = (Math.floor(step / 6) % 2 === 0 ? 1 : -1) * CANES[c]!.side;
    return [{ at, a: along + side * 1.95, len: 14 - step * 0.09 }];
  }),
);
const thorns = THORNS.map(({ at: [x, y], a, len }) => {
  const [dx, dy] = [Math.cos(a), Math.sin(a)];
  return `M${f1(x - dy * 3.8)} ${f1(y + dx * 3.8)}L${f1(x + dx * len)} ${f1(y + dy * len)}L${f1(x + dy * 3.8)} ${f1(y - dx * 3.8)}Z`;
}).join("");
const LEAF =
  "M0 0C0.16 -0.28 0.36 -0.42 0.56 -0.38C0.78 -0.32 0.92 -0.12 1.06 0C0.9 0.14 0.76 0.32 0.54 0.36C0.32 0.38 0.14 0.26 0 0Z";
const MIDRIB = "M0.04 0C0.36 -0.05 0.66 -0.02 0.94 0";
const LEAVES: ReadonlyArray<readonly [x: number, y: number, deg: number, size: number]> = [
  [54, 154, 128, 19],
  [63, 124, 176, 17],
  [109, 155, 66, 18],
  [104, 122, 12, 16],
  [84, 172, 106, 23],
  [86, 158, 30, 18],
  [83, 150, 148, 17],
];
/** Twine: over the bough, round the back of the blade, and three turns round the canes. */
const twine = `M${KX - 1} 25L${KX} ${KY - 6}`;
const knot = `M${KX - 7} ${KY - 5}L${KX + 7} ${KY - 3}M${KX - 7} ${KY - 1.4}L${KX + 7} ${KY + 0.6}M${KX - 6.4} ${KY + 2.4}L${KX + 6.6} ${KY + 4}`;

const bough = "M206 14C168 17 132 28 86 25C44 22 10 36 -46 29";
const twig = "M132 27C146 22 152 14 164 10M34 28C24 22 18 14 6 11";

// --- The cut field behind, at the end of the day.
const HORIZON = 178;
const field = (x0: number, x1: number) =>
  `M${x0} ${HORIZON - 3}Q60 ${HORIZON + 3} ${x1} ${HORIZON - 5}V246H${x0}Z`;
/** Stubble: rows running to one far point. */
const ROWS = [-170, -84, -20, 34, 84, 140, 206, 300].map((x, i) => {
  const at = (t: number) => `${f1(92 + (x - 92) * t)} ${f1(164 + 82 * t)}`;
  return `M${at(0.26 + (i % 3) * 0.04)}L${at(1)}`;
});
/** A stook: sheaves leant together into a cone, tied high, the ears spilling over. */
const STOOK =
  "M-15 1C-9 -9 -5 -18 -3 -26L-8 -34L-3 -32L-1 -39L2 -32L8 -36L3.6 -26C6 -17 10 -9 16 0Z";
const STRAWS = "M-1 -25L-7 0M1 -25L4 0M2 -25L11 -1";
const STOOKS = [
  [-10, 184, 0.92],
  [16, 180, 0.5],
  [168, 182, 0.86],
  [152, 178, 0.42],
] as const;

/** Sickle: a crescent blade hung from a bough with a bunch of cut thorns, one drop at its point. */
export const sickle: ArtPiece = {
  focus: [22, 212],
  draw: (p) => {
    const steel = p.mix(p.ink, p.accent, 0.16);
    const stem = p.mix(p.accent, p.body, 0.25);
    return (
      p.dark(field(-14, 174), p.mix(p.body, NIGHT, 0.2)) +
      p.pencil(field(-14, 174), { color: p.accent, pressure: 0.4, angle: 2, fade: { top: 50 } }) +
      (p.tiny ? "" : p.line(ROWS.join(""), { color: p.accent, weight: "f" })) +
      p.glow(84, 124, 66, 0.4) +
      p.line(bough, { color: NIGHT, weight: 10, pressed: false }) +
      p.line(bough + twig, { color: stem, weight: 5 }) +
      p.dark(blade, NIGHT) +
      p.pencil(blade, { color: steel, pressure: 0.72, angle: -30 }) +
      p.pencil(bevel, { color: "#FFFFFF", pressure: 1, angle: 20 }) +
      p.k(blade) +
      p.dark(handle) +
      p.pencil(handle, { color: p.accent, pressure: 0.85, angle: 96 }) +
      p.f(rings) +
      p.k(handle) +
      p.pencil(collar, { color: p.light, pressure: 1, angle: 8 }) +
      p.m(collar) +
      p.line(twine, { color: p.light, weight: "m" }) +
      canes.map((d) => p.line(d, { color: NIGHT, weight: 8.4, pressed: false })).join("") +
      p.dark(thorns, NIGHT) +
      p.pencil(thorns, { color: p.light, pressure: 0.95 }) +
      canes.map((d) => p.line(d, { color: stem, weight: 5, taper: "end" })).join("") +
      LEAVES.map(
        ([x, y, a, s]) =>
          `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">` +
          `<path d="${LEAF}" fill="${p.mix(p.body, p.accent, 0.62)}" stroke="${NIGHT}" stroke-width="0.09"/>` +
          `<path d="${MIDRIB}" fill="none" stroke="${p.light}" stroke-width="0.06"/></g>`,
      ).join("") +
      p.line(knot, { color: p.light, weight: "m" }) +
      p.glow(DX, DY, 18, 0.7, p.light) +
      p.pencil(drop, { color: p.light, pressure: 1, angle: 88 }) +
      p.pencil(circle(DX - 2, DY + 2, 1.7), { color: "#FFFFFF", pressure: 1 }) +
      p.m(drop)
    );
  },
  reference: (k) => {
    const root = k.scheme.pattern === "root";
    const [x0, x1] = [k.view.x, k.view.x + k.view.w];
    const earth = k.tone(k.local.earth);
    const straw = k.tone(k.local.dryLeaf);
    const ash = k.tone(k.local.wood);
    const steel = k.pale(k.local.silver, 0.6);
    const brass = k.tone(k.local.brass);
    const rope = k.tone(k.local.rope);
    // Winter canes against the grain of the suit, dark on the evening light, so every thorn is cut out against it.
    const stem = k.tone(
      root ? k.mix(k.local.wine, k.local.bark, 0.35) : k.mix(k.local.moss, k.local.water, 0.3),
    );
    const leaf = k.tone(
      root ? k.mix(k.local.rust, k.local.berry, 0.35) : k.mix(k.local.leaf, k.local.water, 0.4),
    );
    // The accent is the drop: blood red on the green card, molten gold on the red one.
    const [dropCore, dropMid, dropEdge] = root
      ? ["#FFD9CC", "#F2304A", k.local.crimson]
      : [k.local.flameCore, k.local.flame, k.local.flameEdge];
    const land = field(x0 - 2, x1 + 2);

    const picture =
      k.sky({
        horizon: HORIZON,
        lift: 0.34,
        glow: { at: [84, 128], r: 104, color: k.suit.bright, strength: 0.6 },
      }) +
      // The last of the day, low behind the bunch, so thorns and steel both stand against it.
      k.at(84, HORIZON - 4, 0, [1, 0.62], k.glow(0, 0, 112, k.suit.haze, 0.95)) +
      k.fill(
        land,
        k.lin(
          [0, HORIZON - 2],
          [0, 234],
          [
            [0, k.mix(straw.lit, k.suit.mid, 0.35)],
            [0.3, k.mix(earth.mid, k.suit.mid, 0.4)],
            [1, k.mix(earth.deep, k.suit.deep, 0.4)],
          ],
        ),
      ) +
      k.clip(land, ROWS.map((d) => k.taper(d, [0.8, 3, 8], k.suit.deep, 0.55)).join("")) +
      STOOKS.map(
        ([x, y, s]) =>
          k.soft(
            k.at(
              x + (x < 80 ? -5 : 5),
              y + 1,
              0,
              [s, s * 0.2],
              k.fill(circle(0, 0, 17), k.suit.deep, 0.8),
            ),
            1,
          ) +
          k.at(
            x,
            y,
            0,
            s,
            k.fill(
              STOOK,
              k.lin(
                [x < 80 ? 10 : -10, 0],
                [x < 80 ? -12 : 12, 0],
                [
                  [0, k.mix(straw.lit, k.local.flame, 0.2)],
                  [0.5, straw.mid],
                  [1, straw.shadow],
                ],
              ),
            ) +
              k.taper(STRAWS, [1, 2.6], straw.mid, 0.8) +
              k.line("M-3.6 -26H3.8", straw.deep, 2),
          ),
      ).join("") +
      // The bough, dark against the sky, lit from under.
      k.taper(twig, [4.4, 3.4, 1.6], k.mix(ash.shadow, k.suit.deep, 0.3)) +
      k.taper(bough, [9, 8.6, 9.6, 10.4, 12], k.mix(ash.shadow, k.suit.deep, 0.35)) +
      k.at(
        0,
        2,
        0,
        1,
        k.taper(bough, [2, 3, 3.4, 2.4, 2.8], k.mix(ash.lit, k.suit.bright, 0.35), 0.9),
      ) +
      // Steel: bright where the sky catches the back of the arch, dark down the handle side.
      k.fill(
        blade,
        k.lin(
          [52, 52],
          [142, 144],
          [
            [0, steel.lit],
            [0.25, k.mix(steel.lit, steel.mid, 0.6)],
            [0.55, k.mix(steel.mid, steel.shadow, 0.5)],
            [0.85, steel.shadow],
            [1, steel.deep],
          ],
        ),
      ) +
      k.clip(
        blade,
        k.soft(
          k.taper(
            "M36 130C36 104 46 84 60 75C80 60 106 66 118 84C127 100 131 124 131 146",
            [2, 5, 7, 6, 4],
            steel.deep,
            0.85,
          ),
          0.8,
        ) +
          k.fill(
            bevel,
            k.lin(
              [34, 100],
              [130, 140],
              [
                [0, "#FFFFFF"],
                [0.6, steel.glint],
                [1, steel.lit],
              ],
            ),
          ),
      ) +
      k.taper(spine, [0.6, 1.6, 1, 2.2, 0.8], "#FFFFFF", 0.75) +
      k.fill(
        handle,
        k.lin(
          [118, 178],
          [137, 182],
          [
            [0, ash.lit],
            [0.3, ash.glint],
            [0.6, ash.mid],
            [1, ash.shadow],
          ],
        ),
      ) +
      k.clip(handle, k.taper(rings, [1.4, 2.4, 1.4], ash.deep, 0.9)) +
      k.fill(
        collar,
        k.lin(
          [124, 150],
          [140, 153],
          [
            [0, brass.lit],
            [0.35, brass.glint],
            [1, brass.shadow],
          ],
        ),
      ) +
      // The bunch: far canes first, the middle one in front.
      k.line(twine, rope.shadow, 3.4) +
      k.line(twine, rope.lit, 2) +
      k.fill(thorns, k.mix(stem.mid, stem.deep, 0.45)) +
      canes
        .map(
          (d) =>
            k.taper(d, CANE_W, stem.mid) +
            k.at(
              1,
              0.4,
              0,
              1,
              k.taper(
                d,
                CANE_W.map((w) => w * 0.4),
                stem.deep,
                0.9,
              ),
            ) +
            k.at(
              -1,
              -0.4,
              0,
              1,
              k.taper(
                d,
                CANE_W.map((w) => w * 0.36),
                stem.glint,
                0.8,
              ),
            ),
        )
        .join("") +
      LEAVES.map(([x, y, a, s]) =>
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
                [0, leaf.lit],
                [0.5, leaf.mid],
                [1, leaf.shadow],
              ],
            ),
          ) + k.line(MIDRIB, leaf.glint, 0.07, 0.8),
        ),
      ).join("") +
      k.line(knot, rope.deep, 4) +
      k.line(knot, rope.glint, 2.2) +
      // The drop.
      k.fill(circle(DX, DY + 2, 13), k.suit.deep, 0.35) +
      k.glow(DX, DY + 2, 20, dropMid, 0.55) +
      k.fill(
        drop,
        k.rad(
          [DX, DY + 2],
          13,
          [
            [0, dropMid],
            [0.35, dropMid],
            [0.75, dropEdge],
            [1, dropEdge],
          ],
          [DX - 1, DY + 4],
        ),
      ) +
      k.fill(circle(DX - 2.2, DY + 1.6, 2), dropCore);

    return {
      picture,
      salience:
        k.focus(DX, DY - 4, 22, 24) +
        k.mark(blade, 0.8, 1.6) +
        k.mark(thorns, 0.95, 1.4) +
        canes.map((d) => k.mark(k.taperPath(d, 7), 0.85, 0.6)).join("") +
        LEAVES.map(([x, y, a, s]) => k.at(x, y, a, s, k.mark(LEAF, 0.8))).join("") +
        k.mark(k.taperPath(bough, 10), 0.45, 1) +
        STOOKS.map(([x, y, s]) => k.at(x, y, 0, s, k.mark(STOOK, 0.62, 2))).join("") +
        k.mark(k.taperPath(twine, 4), 0.8, 1) +
        k.mark(handle + collar, 0.7, 1.5),
      direction:
        k.dir(land, 2, 0.7) +
        k.flow(
          [
            [35, 150],
            [35, 112],
            [48, 80],
            [72, 58],
            [98, 58],
            [120, 74],
            [134, 104],
            [133, 146],
          ],
          22,
        ) +
        k.dir(handle, 98) +
        k.dir(collar, 10) +
        runs.map((pts) => k.flow(pts, 6)).join(""),
      crisp:
        k.mark(blade) +
        k.mark(handle + collar) +
        k.mark(thorns) +
        LEAVES.map(([x, y, a, s]) => k.at(x, y, a, s, k.mark(LEAF))).join("") +
        k.mark(drop, 1, 0.6),
    };
  },
};
