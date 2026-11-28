import { circle, type Pt, sample, star4, starField } from "../pen.ts";
import { hashStr, makeRng } from "../pencil.ts";
import type { ArtPiece } from "./types.ts";

const STONE_LIT = "#8F9CC8";
const STONE = "#5C6898";
const STONE_DEEP = "#22264E";
const EARTH = "#3A3260";
const EARTH_LIT = "#7A6468";
const BARK = "#6E5140";
const MILE = "#D9D3C4";
const MILE_SHADE = "#6C6E98";
const MOSS = "#6F9A58";
const GLOW = "#FFE08A";
const GLOW_CORE = "#FFF6D0";
const MIST = "#B9C6EC";
const INK = "#090820";

const f1 = (v: number) => Math.round(v * 10) / 10;
const poly = (pts: ReadonlyArray<Pt>) => `M${pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L")}Z`;

// --- The road: one-point perspective to a vanishing point in the mist.
const [VX, VY] = [78, 98];
const NEAR = 250;
const ROWS = 12;
/** The near edge of course `i`: courses crowd together as they recede. */
const yRow = (i: number) => VY + (NEAR - VY) / (1 + i * 0.26);
const half = (y: number) => (y - VY) * 0.72;
const mid = (y: number) => VX + (y - VY) * 0.03;
/** A point on the road: `u` from 0 (left verge) to 1 (right verge), at height `y`. */
const on = (u: number, y: number): Pt => [mid(y) + (u * 2 - 1) * half(y), y];
/** Half the width of the lit gap between stones, shrinking with distance. */
const gap = (y: number) => Math.max(0.75, (2.1 * (y - VY)) / 142);

const rnd = makeRng(hashStr("buried-road"));
/** Stones gone under the soil: `course:stone`. */
const SUNK = new Set(["1:2", "3:0", "4:1", "6:2", "8:0"]);
type Stone = {
  readonly d: string;
  readonly course: number;
  readonly shade: number;
  readonly sunk: boolean;
};
const stones: ReadonlyArray<Stone> = Array.from({ length: ROWS }, (_, i) => {
  const [y0, y1] = [yRow(i), yRow(i + 1)];
  const joints = (i % 2 === 0 ? [0.36, 0.7] : [0.24, 0.6]).map((u) => u + (rnd() - 0.5) * 0.08);
  const us = [0, ...joints, 1];
  return us.slice(0, -1).map((u0, j): Stone => {
    const u1 = us[j + 1]!;
    const [g0, g1] = [gap(y0), gap(y1)];
    const corners: ReadonlyArray<Pt> = [
      [on(u0, y0)[0] + g0, y0 - g0 * 0.7],
      [on(u1, y0)[0] - g0, y0 - g0 * 0.7],
      [on(u1, y1)[0] - g1, y1 + g1 * 0.7],
      [on(u0, y1)[0] + g1, y1 + g1 * 0.7],
    ];
    // The near stones have heaved: each is turned a little in its bed.
    const a = i < 6 ? ((rnd() - 0.5) * 7 * Math.PI) / 180 : 0;
    const cx = corners.reduce((s, c) => s + c[0], 0) / 4;
    const cy = corners.reduce((s, c) => s + c[1], 0) / 4;
    const turned = corners.map(([x, y]): Pt => [
      cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a) * 2.2,
      cy + ((x - cx) * Math.sin(a)) / 2.2 + (y - cy) * Math.cos(a),
    ]);
    return { d: poly(turned), course: i, shade: rnd(), sunk: SUNK.has(`${i}:${j}`) };
  });
}).flat();
const paving = stones.filter((s) => !s.sunk);
const pavingD = paving.map((s) => s.d).join("");
const sunkD = stones
  .filter((s) => s.sunk)
  .map((s) => s.d)
  .join("");
const FAR = yRow(ROWS);
const road = poly([on(0, NEAR), on(1, NEAR), on(1, FAR), on(0, FAR)]);
const farRoad = poly([on(0, FAR), on(1, FAR), on(1, 106), on(0, 106)]);

// --- Earth that has slid over both verges, and the roots that came with it.
/** How far the earth has come in over each verge, going away: [y, share of the road's width]. */
const slipL: ReadonlyArray<Pt> = [
  [246, 0.15],
  [228, 0.2],
  [212, 0.12],
  [198, 0.22],
  [184, 0.1],
  [172, 0.2],
  [160, 0.08],
  [150, 0.18],
  [140, 0.04],
  [130, 0.14],
  [118, 0.06],
  [106, 0],
];
const slipR: ReadonlyArray<Pt> = [
  [246, 0.12],
  [220, 0.17],
  [206, 0.1],
  [192, 0.2],
  [178, 0.09],
  [166, 0.2],
  [154, 0.06],
  [142, 0.16],
  [128, 0.03],
  [116, 0.1],
  [106, 0],
];
const lip = (slip: ReadonlyArray<Pt>, right: boolean) =>
  sample(
    slip.map(([y, u]) => on(right ? 1 - u : u, y)),
    4,
  )
    .map(([x, y]) => `${f1(x)} ${f1(y)}`)
    .join("L");
const bankEdgeL = `M${lip(slipL, false)}`;
const bankEdgeR = `M${lip(slipR, true)}`;
const bankL = `${bankEdgeL}L-40 104V246Z`;
const bankR = `${bankEdgeR}L200 104V246Z`;
const rootA = "M-14 200C8 186 28 198 46 191C60 186 70 196 86 199C95 200 100 205 104 212";
const rootA2 = "M46 191C52 182 62 180 70 174";
const rootB = "M196 172C174 166 158 178 142 172C130 167 122 172 110 167";
const rootC = "M40 160C50 154 60 159 70 154";
const rootPtsA: ReadonlyArray<Pt> = [
  [-14, 200],
  [14, 191],
  [46, 191],
  [70, 193],
  [88, 199],
  [104, 212],
];
const rootPtsB: ReadonlyArray<Pt> = [
  [196, 172],
  [166, 172],
  [142, 172],
  [110, 167],
];
const grass =
  "M30 204C29 196 31 190 34 184M36 206C37 198 41 193 46 190M24 208C22 201 20 197 16 193" +
  "M132 190C132 183 134 178 138 174M126 192C124 186 122 182 118 179M62 140C62 135 64 132 66 129";

// --- The broken milestone, leaning at the right verge, and the piece that fell from it.
const mileFront = "M120 213L123 163L131 155L140 160L145 151L150 161L151 213Z";
const mileSide = "M151 213L150 161L145 151L152 155L158 209Z";
const mileBreak = "M123 163L131 155L140 160L145 151L152 155L146 164L137 162L129 168Z";
const mile = "M120 213L123 163L131 155L140 160L145 151L152 155L158 209L151 213Z";
const mileMoss = "M122 176C126 170 130 168 133 171C131 176 127 180 122 183Z";
const mileMark = star4(136, 186, 6.5, 0.26);
const chip = "M100 214L106 205L116 204L121 211L114 217H109Z";
const chipTop = "M100 214L106 205L116 204L112 211Z";

// Slabs the earth has carried off the road.
const slabs =
  poly([
    [-4, 176],
    [20, 171],
    [25, 180],
    [0, 186],
  ]) +
  poly([
    [4, 215],
    [30, 208],
    [37, 219],
    [9, 228],
  ]) +
  poly([
    [160, 184],
    [186, 180],
    [191, 191],
    [164, 196],
  ]);

const hills =
  "M-40 106V88C-22 78 -4 82 12 90C24 84 36 88 46 97C52 100 58 103 62 106Z" +
  "M200 106V84C182 76 164 80 150 90C138 86 124 90 112 98C106 101 100 104 96 106Z";

const stars = starField([
  [20, 60, 1.5],
  [52, 70, 1.4],
  [78, 54, 2.2],
  [104, 66, 1.5],
  [132, 58, 1.6],
  [160, 72, 1.4],
  [-6, 76, 1.4],
]);
const motes: ReadonlyArray<readonly [number, number, number]> = [
  [70, 176, 1.6],
  [96, 158, 1.4],
  [60, 150, 1.3],
  [88, 134, 1.3],
  [106, 190, 1.7],
  [74, 122, 1.2],
];

/** The Buried Road: an old paved way running straight into the mist, lit from under its stones. */
export const buriedRoad: ArtPiece = {
  focus: [66, 216],
  draw: (p) => {
    const group = (lo: number, hi: number) =>
      paving
        .filter((s) => s.shade >= lo && s.shade < hi)
        .map((s) => s.d)
        .join("");
    const root = (d: string, w: number) =>
      p.line(d, { color: INK, weight: w + 1.8, pressed: false }) +
      p.line(d, { color: BARK, weight: w, taper: "end" });
    return (
      p.stars(stars) +
      p.dark(hills, STONE_DEEP) +
      p.scumble(78, 106, 64, 11, { color: MIST, pressure: p.tiny ? 0.5 : 0.36, angle: 2 }) +
      // The light under the road, then the stones over it: the gaps are the gold left showing.
      p.glow(80, 170, p.tiny ? 60 : 50, 0.4) +
      p.pencil(road, { color: GLOW, pressure: 1, angle: 2 }) +
      p.pencil(farRoad, {
        color: GLOW,
        pressure: 0.8,
        angle: 2,
        fade: { from: [78, FAR], to: [78, 106] },
      }) +
      p.dark(pavingD, STONE_DEEP) +
      p.pencil(group(0, 0.4), { color: STONE, pressure: 0.66, angle: 4 }) +
      p.pencil(group(0.4, 0.75), { color: STONE, pressure: 0.86, angle: -8 }) +
      p.pencil(group(0.75, 1.01), { color: STONE_LIT, pressure: 0.8, angle: 10 }) +
      p.dark(sunkD, INK) +
      p.pencil(sunkD, { color: EARTH, pressure: 0.7, angle: 24 }) +
      // The earth over both verges, its lip catching the light from below.
      p.dark(bankL + bankR, INK) +
      p.pencil(bankL + bankR, { color: EARTH, pressure: 0.5, angle: 12 }) +
      (p.tiny
        ? ""
        : p.line(bankEdgeL + bankEdgeR, { color: EARTH_LIT, weight: 1.5, opacity: 0.8 }) +
          p.line(grass, { color: MOSS, weight: 1.1, opacity: 0.9, taper: "end" })) +
      (p.tiny
        ? ""
        : p.dark(slabs, STONE_DEEP) + p.pencil(slabs, { color: STONE, pressure: 0.6, angle: 6 })) +
      root(rootA, p.tiny ? 3.4 : 3) +
      root(rootB, p.tiny ? 3 : 2.6) +
      (p.tiny ? "" : root(rootA2, 1.6) + root(rootC, 1.6)) +
      // The milestone.
      p.dark(chip, INK) +
      p.pencil(chip, { color: MILE_SHADE, pressure: 0.8, angle: 30 }) +
      p.pencil(chipTop, { color: MILE, pressure: 0.9, angle: 30 }) +
      p.dark(mile, INK) +
      p.pencil(mileFront, {
        color: MILE,
        pressure: p.tiny ? 0.95 : 0.88,
        angle: 84,
        over: { color: GLOW, pressure: 0.5, fade: { from: [128, 213], to: [140, 176] } },
      }) +
      p.pencil(mileSide, { color: MILE_SHADE, pressure: 0.7, angle: 80 }) +
      p.pencil(mileBreak, { color: STONE_LIT, pressure: 0.9, angle: -20 }) +
      (p.tiny
        ? ""
        : p.pencil(mileMoss, { color: MOSS, pressure: 0.8 }) +
          p.pencil(mileMark, { color: MILE_SHADE, pressure: 0.9 })) +
      p.k(mile) +
      (p.tiny
        ? ""
        : p.pencil(motes.map(([x, y, r]) => circle(x, y, r * 0.7)).join(""), {
            color: GLOW_CORE,
            pressure: 1,
          }))
    );
  },
  // Values first: the gold between the stones is the lightest thing and the only warm one; the
  // stones are a mid blue, the earth and the far hills the darks, the mist a pale cool band where
  // the road is lost, and the milestone a pale upright in the foreground.
  reference: (k) => {
    const [vx, vw] = [k.view.x, k.view.w];
    const earth = k.tone(k.local.earth);
    const bark = k.tone(k.local.bark);
    const moss = k.tone(k.local.moss);
    const mileTone = k.pale(k.local.stone);
    const mist = k.mix(k.local.ice, k.suit.haze, 0.45);
    const gold = k.local.flame;
    const warmEarth = k.mix(k.local.earth, k.local.flameEdge, 0.4);
    // Paving under a night sky: cool slate, each stone its own mixture.
    const slateDark = k.mix(k.local.slate, k.suit.mid, 0.6);
    const slateLit = k.mix(k.mix(k.local.slate, k.local.silver, 0.45), k.suit.bright, 0.4);
    const screen = (svg: string) => `<g style="mix-blend-mode:screen">${svg}</g>`;
    const ground = `M${vx} 104H${vx + vw}V240H${vx}Z`;

    const stone = (s: Stone) => {
      // Distance takes the stones toward the mist.
      const far = s.course / ROWS;
      const own = k.mix(slateDark, slateLit, 0.3 + s.shade * 0.7);
      return k.fill(s.d, k.mix(own, mist, far * far * 0.5));
    };
    const rootPaint = (d: string, widths: ReadonlyArray<number>) =>
      k.taper(d, widths, k.mix(bark.mid, bark.shadow, 0.55)) +
      // Lit from under where it crosses the road: a warm line along its belly.
      k.clip(
        road,
        `<g transform="translate(0 1.1)">${k.taper(
          d,
          widths.map((w) => w * 0.36),
          k.mix(bark.lit, k.local.flameEdge, 0.45),
          0.9,
        )}</g>`,
      );

    const picture =
      k.sky({
        horizon: 104,
        lift: 0.62,
        glow: { at: [VX, 100], r: 86, color: k.suit.bright, strength: 0.6 },
      }) +
      k.fill(hills, k.mix(k.suit.dark, k.suit.mid, 0.4)) +
      // The ground: dark earth, in the suit's shadow.
      k.fill(
        ground,
        k.lin(
          [0, 104],
          [0, 240],
          [
            [0, k.mix(earth.shadow, k.suit.mid, 0.5)],
            [0.4, earth.shadow],
            [1, earth.deep],
          ],
        ),
      ) +
      // The light under the road: all that is seen of it is what the stones leave.
      k.fill(
        road,
        k.lin(
          [0, 240],
          [0, FAR],
          [
            [0, k.local.flameEdge],
            [0.3, gold],
            [1, k.mix(gold, k.local.flameCore, 0.5)],
          ],
        ),
      ) +
      k.fill(
        farRoad,
        k.lin(
          [0, FAR],
          [0, 106],
          [
            [0, k.mix(gold, k.local.flameCore, 0.5)],
            [1, k.mix(gold, mist, 0.6), 0.5],
          ],
        ),
      ) +
      paving.map(stone).join("") +
      k.fill(sunkD, k.mix(k.mix(earth.mid, moss.mid, 0.4), slateLit, 0.25)) +
      // The far courses, too small to count: bars of stone across the glow.
      [0.2, 0.42, 0.62, 0.8]
        .map((t) => {
          const y = FAR - (FAR - 110) * t;
          return k.taper(
            `M${f1(on(0.04, y)[0])} ${f1(y)}L${f1(on(0.96, y)[0])} ${f1(y)}`,
            [1.4, 1.9, 1.4],
            k.mix(slateDark, mist, 0.3 + t * 0.4),
            0.9 - t * 0.4,
          );
        })
        .join("") +
      // Mist over the far end, warmed from below where it lies on the road.
      k.soft(
        `<ellipse cx="${VX}" cy="106" rx="124" ry="10" fill="${mist}" opacity="0.8"/>` +
          `<ellipse cx="${VX + 2}" cy="112" rx="34" ry="9" fill="${k.mix(mist, k.local.flameCore, 0.6)}" opacity="0.85"/>` +
          k.taper("M20 124Q70 116 132 126", [2, 7, 2], mist, 0.45),
        4.5,
      ) +
      // Earth over the verges: clods catching the sky, the lip warmed by the gaps beside it.
      k.fill(
        bankL + bankR,
        k.lin(
          [0, 106],
          [0, 240],
          [
            [0, k.mix(earth.mid, k.suit.mid, 0.55)],
            [0.5, k.mix(earth.shadow, k.suit.dark, 0.35)],
            [1, k.mix(earth.shadow, k.suit.deep, 0.5)],
          ],
        ),
      ) +
      k.clip(
        bankL + bankR,
        k.soft(
          [
            [-8, 150, 22, 6],
            [10, 178, 18, 6],
            [-14, 212, 20, 7],
            [150, 140, 22, 5],
            [168, 166, 20, 6],
            [176, 196, 16, 6],
            [22, 128, 16, 4],
            [132, 122, 16, 4],
          ]
            .map(
              ([x, y, rx, ry]) =>
                `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${k.mix(earth.mid, k.suit.bright, 0.45)}" opacity="0.3"/>`,
            )
            .join(""),
          3,
        ) +
          k.soft(k.line(bankEdgeL + bankEdgeR, warmEarth, 5, 0.6), 1.8) +
          k.soft(
            `<ellipse cx="34" cy="198" rx="13" ry="7" fill="${moss.mid}" opacity="0.9"/>` +
              `<ellipse cx="130" cy="184" rx="10" ry="5" fill="${moss.mid}" opacity="0.8"/>` +
              `<ellipse cx="50" cy="146" rx="7" ry="4" fill="${moss.mid}" opacity="0.7"/>`,
            2.2,
          ),
      ) +
      k.soft(`<g transform="translate(0 2)">${k.fill(slabs, k.suit.deep, 0.8)}</g>`, 1.2) +
      k.fill(slabs, k.mix(slateDark, slateLit, 0.4)) +
      k.taper(grass, [1.8, 1.4, 0.5], k.mix(moss.lit, k.local.flame, 0.2)) +
      rootPaint(rootC, [2.6, 2.2, 1.4]) +
      rootPaint(rootB, [5.2, 4, 3, 1.6]) +
      rootPaint(rootA2, [2.6, 2, 1.2]) +
      rootPaint(rootA, [5.6, 4.6, 4, 3, 1.6]) +
      // What the light under the road throws up into the air.
      screen(
        k.soft(
          `<ellipse cx="82" cy="196" rx="52" ry="20" fill="${k.local.flameEdge}" opacity="0.2"/>` +
            `<ellipse cx="80" cy="150" rx="26" ry="20" fill="${gold}" opacity="0.16"/>`,
          9,
        ),
      ) +
      // The milestone: pale stone, gold where the road lights its foot, cool where the sky does.
      k.soft(
        `<ellipse cx="144" cy="213" rx="24" ry="4.5" fill="${k.suit.deep}" opacity="0.85"/>`,
        2,
      ) +
      k.fill(chip, mileTone.shadow) +
      k.fill(chipTop, k.mix(mileTone.lit, gold, 0.3)) +
      k.fill(mileSide, k.mix(mileTone.shadow, mileTone.deep, 0.5)) +
      k.fill(
        mileFront,
        k.lin(
          [126, 213],
          [150, 152],
          [
            [0, k.mix(mileTone.glint, gold, 0.55)],
            [0.3, k.mix(mileTone.lit, gold, 0.3)],
            [0.62, mileTone.mid],
            [1, mileTone.shadow],
          ],
        ),
      ) +
      k.fill(mileBreak, k.mix(mileTone.lit, k.local.ice, 0.5)) +
      k.fill(mileMoss, moss.lit) +
      k.fill(mileMark, k.mix(mileTone.shadow, mileTone.deep, 0.6));

    return {
      picture,
      salience:
        k.mark(road, 0.72) +
        k.focus(82, 190, 60, 34) +
        k.mark(mile + chip, 0.85, 1.5) +
        k.mark(slabs, 0.6, 1) +
        k.mark(k.taperPath(rootA, 6) + k.taperPath(rootB, 6), 0.7),
      direction:
        k.dir(ground, 2) +
        k.dir(road + farRoad, 2) +
        k.flow(rootPtsA, 8) +
        k.flow(rootPtsB, 8) +
        k.dir(mileFront, 86) +
        k.dir(mileSide, 82),
      crisp:
        k.mark(
          stones
            .filter((s) => s.course < 5)
            .map((s) => s.d)
            .join(""),
        ) + k.mark(mileFront),
      specks:
        k.fill(stars, "#EAF0FF") +
        motes.map(([x, y, r]) => k.fill(circle(x, y, r), k.local.flame)).join(""),
    };
  },
};
