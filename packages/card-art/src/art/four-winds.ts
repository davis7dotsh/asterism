import { PALETTE, SUIT_COLORS } from "../palette.ts";
import { type Pt, circle, ribbon, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

// Drawn-version palette: pale warm stone on dark paper, wine and plum for the sky.
const SKY_TOP = "#0D0410";
const WINE = "#6E2440";
const DUSK_RED = "#A8363A";
const PLUM = "#55366E";
const ROSE = "#D98A78";
const STONE_LIT = "#E2CFA8";
const STONE_MID = "#8C6C70";
const STONE_DEEP = "#22101C";
const ROCK = "#170912";
const ROCK_LIT = "#5E3A52";
const FLOOR = "#1A0914";
const CORE = "#FFFDF4";

const f1 = (v: number) => Math.round(v * 10) / 10;

// The scene is built once, in the painting's 160×240 box: a square court seen from above and in
// front. `P(u, v, h)` is a point of it: `u` across (-1..1), `v` into the picture (0 at the near
// wall, 1 at the far one), `h` up. The drawing shifts the same scene into its own wide box.
const CX = 80;
const EYE = -9;
const DROP = 185;
const HALF = 60;
const WIDE = "translate(28 -42)";
const P = (u: number, v: number, h = 0): Pt => {
  const s = 1 / (1 + 0.667 * v);
  return [f1(CX + u * HALF * s), f1(EYE + (DROP - h) * s)];
};
const xy = ([x, y]: Pt) => `${x} ${y}`;
const poly = (...pts: ReadonlyArray<Pt>) => `M${pts.map(xy).join("L")}Z`;

// --- Walls: thick, low, with a walk along the top.
const THICK = 0.05;
const DEEP = 0.045;
const WALL = 8;
const floor = poly(P(-1, 0), P(1, 0), P(1, 1), P(-1, 1));
const farFace = poly(P(-1, 1 - DEEP), P(1, 1 - DEEP), P(1, 1 - DEEP, WALL), P(-1, 1 - DEEP, WALL));
const farTop = poly(P(-1, 1 - DEEP, WALL), P(1, 1 - DEEP, WALL), P(1, 1, WALL), P(-1, 1, WALL));
const sideFace = (su: number) => {
  const u = su * (1 - THICK);
  return poly(P(u, 0), P(u, 1), P(u, 1, WALL), P(u, 0, WALL));
};
const sideTop = (su: number) =>
  poly(P(su, 0, WALL), P(su * (1 - THICK), 0, WALL), P(su * (1 - THICK), 1, WALL), P(su, 1, WALL));
const nearFace = poly(P(-1, 0), P(1, 0), P(1, 0, WALL), P(-1, 0, WALL));
const nearTop = poly(P(-1, 0, WALL), P(1, 0, WALL), P(1, DEEP, WALL), P(-1, DEEP, WALL));
const gate = `M${xy(P(-0.11, 0))}L${xy(P(-0.11, 0, 4))}Q${xy(P(0, 0, 9.6))} ${xy(P(0.11, 0, 4))}L${xy(P(0.11, 0))}Z`;
/** Battlements: a row of merlons along the top of a wall at depth `v`. */
const merlons = (v: number, n: number, w: number, h: number, skip = -1) =>
  Array.from({ length: n }, (_, i) => {
    const u = -0.7 + (1.4 * (i + 0.5)) / n;
    return i === skip
      ? ""
      : poly(
          P(u - w / 2, v, WALL),
          P(u + w / 2, v, WALL),
          P(u + w / 2, v, WALL + h),
          P(u - w / 2, v, WALL + h),
        );
  }).join("");
const nearMerlons = merlons(0, 13, 0.064, 4.4, 6);
const farMerlons = merlons(1, 7, 0.11, 5.4);
/** The floor's flagstones: every other one of a four by four court. */
const flags = Array.from({ length: 16 }, (_, i) => [i % 4, Math.floor(i / 4)] as const)
  .filter(([i, j]) => (i + j) % 2 === 0)
  .map(([i, j]) => {
    const [u0, u1] = [-0.95 + i * 0.475, -0.95 + (i + 1) * 0.475];
    const [v0, v1] = [0.045 + j * 0.2275, 0.045 + (j + 1) * 0.2275];
    return poly(P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1));
  })
  .join("");

// --- The rock the court stands on.
const plateau = poly(P(-1.14, -0.14), P(1.14, -0.14), P(1.14, 1.12), P(-1.14, 1.12));
const [lipL, lipR] = [P(-1.14, -0.14), P(1.14, -0.14)];
const cliff =
  `M${xy(lipL)}L${xy(lipR)}` +
  `C${lipR[0] + 5} ${lipR[1] + 11} ${lipR[0] - 6} ${lipR[1] + 19} ${lipR[0] - 3} ${lipR[1] + 31}` +
  `C${lipR[0]} ${lipR[1] + 42} ${lipR[0] - 8} ${lipR[1] + 50} ${lipR[0] - 4} 250` +
  `H${lipL[0] + 6}` +
  `C${lipL[0] + 10} ${lipL[1] + 50} ${lipL[0] - 1} ${lipL[1] + 42} ${lipL[0] + 3} ${lipL[1] + 30}` +
  `C${lipL[0] + 6} ${lipL[1] + 18} ${lipL[0] - 4} ${lipL[1] + 10} ${xy(lipL)}Z`;
/** Planes of the rock face that catch the light, and the clefts between them. */
const facets = [
  `M${lipL[0] + 4} ${lipL[1] + 1}L${lipL[0] + 30} ${lipL[1] + 1}L${lipL[0] + 24} ${lipL[1] + 22}L${lipL[0] + 9} ${lipL[1] + 34}L${lipL[0] + 5} ${lipL[1] + 16}Z`,
  `M${CX - 30} ${lipL[1] + 1}L${CX - 8} ${lipL[1] + 1}L${CX - 13} ${lipL[1] + 28}L${CX - 27} ${lipL[1] + 38}Z`,
  `M${CX + 12} ${lipL[1] + 1}L${CX + 34} ${lipL[1] + 1}L${CX + 36} ${lipL[1] + 30}L${CX + 20} ${lipL[1] + 24}Z`,
];
const clefts =
  `M${CX - 36} ${lipL[1] + 2}L${CX - 31} ${lipL[1] + 26}L${CX - 38} ${lipL[1] + 52}` +
  `M${CX + 8} ${lipL[1] + 12}L${CX + 15} ${lipL[1] + 34}L${CX + 10} ${lipL[1] + 54}` +
  `M${CX + 44} ${lipL[1] + 2}L${CX + 41} ${lipL[1] + 26}L${CX + 49} ${lipL[1] + 50}`;
/** A stair cut down the rock from the gate. */
const stair = `M${CX} ${lipL[1] - 12}L${CX} ${lipL[1] + 1}L${CX + 7} ${lipL[1] + 10}L${CX - 4} ${lipL[1] + 20}L${CX + 5} ${lipL[1] + 31}L${CX - 3} ${lipL[1] + 44}`;

// --- Lines of light: each corner joined to the others through the middle of the floor.
const centre = P(0, 0.5);
const ARMS = [P(-0.74, 0.16), P(0.74, 0.16), P(0.74, 0.84), P(-0.74, 0.84)].map((end, i) => ({
  end,
  near: i < 2,
  // A hair of bow, so no arm is a ruled line.
  d: `M${xy(end)}Q${f1((end[0] + centre[0]) / 2 + (i % 2 ? 0.8 : -0.8))} ${f1((end[1] + centre[1]) / 2 + 0.7)} ${xy(centre)}`,
}));
const armsD = ARMS.map((a) => a.d).join("");
const ellipse = (x: number, y: number, rx: number, ry: number) =>
  `M${f1(x - rx)} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
const well = ellipse(centre[0], centre[1], 9.2, 7);
const ring = ellipse(centre[0], centre[1] + 0.4, 24, 18.4);

// --- Four corner towers, each with a gilt cap, a mast and a long pennant in one suit's colour,
// and each pennant taken by a different wind.
const flag = (
  o: Pt,
  deg: number,
  len: number,
  half: number,
  waves: number,
  phase: number,
  sag: number,
) => {
  const a = (deg * Math.PI) / 180;
  const [dx, dy] = [Math.cos(a), Math.sin(a)];
  const wave = (t: number) => Math.sin(t * waves * Math.PI * 2 + phase);
  const pts: ReadonlyArray<Pt> = Array.from({ length: 17 }, (_, i) => {
    const t = i / 16;
    const w = wave(t) * len * 0.075 * t ** 0.7;
    return [o[0] + dx * len * t - dy * w, o[1] + dy * len * t + dx * w + sag * t * t];
  });
  return { pts, d: ribbon(pts, half, 0.7).outline, wave, end: pts[16]! };
};
const TOWERS = [
  { su: -1, far: true, color: SUIT_COLORS.tide, wind: [-158, 32, 4.7, 1.6, 0.4, -1] },
  { su: 1, far: true, color: "#8FD048", wind: [-47, 29, 4.6, 1.3, 2.2, 1] },
  { su: -1, far: false, color: "#C09CF8", wind: [176, 39, 6.3, 1.7, 1.2, 8] },
  { su: 1, far: false, color: SUIT_COLORS.ember, wind: [-12, 40, 6.3, 1.5, 3, 3] },
].map(({ su, far, color, wind }) => {
  const [ua, ub] = [su * 1.08, su * 0.74];
  const [va, vb] = far ? [0.84, 1.08] : [-0.08, 0.16];
  const tall = far ? 30 : 33;
  const [um, vm] = [(ua + ub) / 2, (va + vb) / 2];
  const apex = P(um, vm, tall + 12);
  const top = P(um, vm, tall + (far ? 41 : 40));
  // A lit window in the face we see.
  const sill = far ? 11 : 15;
  const win = poly(
    P(um - 0.04, va, sill),
    P(um + 0.04, va, sill),
    P(um + 0.04, va, sill + 8),
    P(um - 0.04, va, sill + 8),
  );
  const [deg, len, half, waves, phase, sag] = wind;
  return {
    su,
    far,
    color,
    deg: deg!,
    front: poly(P(ua, va), P(ub, va), P(ub, va, tall), P(ua, va, tall)),
    side: poly(P(ub, va), P(ub, vb), P(ub, vb, tall), P(ub, va, tall)),
    capFront: poly(P(ua, va, tall), P(ub, va, tall), apex),
    capSide: poly(P(ub, va, tall), P(ub, vb, tall), apex),
    capBack: poly(P(ua, va, tall), P(ua, vb, tall), P(ub, vb, tall), apex),
    // The seen outline of the tower's body, for the key line.
    body: poly(P(ua, va), P(ub, va), P(ub, vb), P(ub, vb, tall), P(ub, va, tall), P(ua, va, tall)),
    cap: poly(P(ua, va, tall), P(ub, va, tall), P(ub, vb, tall), apex),
    mast: `M${xy(apex)}L${xy(top)}`,
    win,
    top,
    flag: flag(top, deg!, len!, half!, waves!, phase!, sag!),
  };
});
const towerParts = TOWERS.map((t) => t.front + t.side + t.cap).join("");
const flagsD = TOWERS.map((t) => t.flag.d).join("");
const mastsD = TOWERS.map((t) => t.mast).join("");

// --- Clouds torn four ways: long rags pulled out from the middle toward each corner of the sky.
const EYE_OF_WIND: Pt = [80, 110];
/** [direction, from, to, bend, thickness] */
const CLOUDS = [
  [-157, 74, 160, 8, 14],
  [-139, 90, 152, 5, 8],
  [-121, 84, 128, 3, 6],
  [-25, 76, 160, -8, 13],
  [-42, 92, 150, -4, 8.5],
  [-63, 82, 124, -3, 6],
  [152, 98, 170, -7, 13],
  [137, 108, 160, -3, 7.5],
  [27, 96, 170, 7, 12.5],
  [43, 108, 158, 4, 7.5],
] as const;
const cloudPath = ([deg, r0, r1, bend]: (typeof CLOUDS)[number], shift = 0) => {
  const a = (deg * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  // `shift` slides the rag toward the middle of the sky: its lit edge.
  const [ox, oy] = [
    EYE_OF_WIND[0] + s * shift * Math.sign(c),
    EYE_OF_WIND[1] - c * shift * Math.sign(c),
  ];
  return `M${f1(ox + c * r0)} ${f1(oy + s * r0)}Q${f1(ox + (c * (r0 + r1)) / 2 - s * bend)} ${f1(oy + (s * (r0 + r1)) / 2 + c * bend)} ${f1(ox + c * r1)} ${f1(oy + s * r1)}`;
};

/**
 * The Four Winds: a square walled court on a crag above the clouds, a tower at each corner and a
 * pennant on each tower streaming a different way, lines of gold light joining the four corners
 * through a glowing well. One constellation holding all four corners of the mat.
 */
export const fourWinds: ArtPiece = {
  box: { w: 216, h: 172 },
  draw: (p) => {
    const tiny = p.tiny;
    const fine = tiny ? 1.1 : p.weight("f");
    const mid = tiny ? 1.6 : p.weight("m");
    const walls = (face: string, top: string, lit: number, angle: number) =>
      p.dark(face + top, STONE_DEEP) +
      p.pencil(face, { color: lit > 0.6 ? STONE_LIT : STONE_MID, pressure: lit, angle }) +
      p.pencil(top, { color: STONE_LIT, pressure: 0.82, angle: 3 }) +
      p.line(face + top, { color: p.ink, weight: mid, pressed: false });
    const tower = (t: (typeof TOWERS)[number]) =>
      p.dark(t.front + t.side, STONE_DEEP) +
      // The court's light is on the faces turned to it: the far towers' fronts, the near ones' flanks.
      p.pencil(t.far ? t.front : t.side, { color: STONE_LIT, pressure: 0.8, angle: 88 }) +
      p.pencil(t.far ? t.side : t.front, { color: STONE_MID, pressure: 0.46, angle: 84 }) +
      p.dark(t.cap, STONE_DEEP) +
      p.pencil(t.capFront, { color: p.accent, pressure: 0.9, angle: 62 * t.su }) +
      p.pencil(t.capSide, { color: PALETTE.goldDeep, pressure: 0.78, angle: -62 * t.su }) +
      (t.far ? "" : `<path d="${t.win}" fill="${p.light}"/>`) +
      p.line(t.body + t.cap, { color: p.ink, weight: tiny ? 1.8 : "k", restate: true }) +
      p.line(t.mast, { color: p.accent, weight: tiny ? 1.6 : 1.2, pressed: false }) +
      p.dark(t.flag.d) +
      p.pencil(t.flag.d, { color: t.color, pressure: 0.94, angle: t.deg }) +
      p.line(t.flag.d, { color: p.ink, weight: fine, opacity: 0.9, pressed: false }) +
      p.pencil(circle(t.top[0], t.top[1], tiny ? 2 : 1.6), { color: p.light, pressure: 1 });

    return (
      `<g transform="${WIDE}">` +
      // --- Sky: bare dark paper, wine and red worked in round the court.
      p.scumble(CX, 96, 112, 54, { color: WINE, pressure: 0.36, angle: -12 }) +
      p.scumble(CX, 92, 70, 30, { color: DUSK_RED, pressure: 0.4, angle: 8 }) +
      p.stars(
        starField([
          [72, 50, 1.1],
          [92, 60, 0.9],
          [-14, 90, 1],
          [176, 98, 1],
          [84, 74, 0.8],
        ]),
      ) +
      // Clouds torn four ways: a plum rag and the rose light on the edge turned to the middle.
      (tiny
        ? ""
        : CLOUDS.map(
            (c) =>
              p.line(cloudPath(c), {
                color: PLUM,
                weight: c[4] * 0.42,
                opacity: 0.75,
                taper: "both",
              }) +
              p.line(cloudPath(c, c[4] * 0.32), {
                color: ROSE,
                weight: Math.max(0.8, c[4] * 0.15),
                opacity: 0.7,
                taper: "both",
              }),
          ).join("")) +
      // --- The crag.
      p.dark(cliff + plateau, ROCK) +
      p.pencil(cliff, {
        color: ROCK_LIT,
        pressure: 0.5,
        angle: 82,
        fade: { from: [lipL[0], lipL[1]], to: [lipR[0], lipR[1] + 30] },
      }) +
      p.pencil(plateau, { color: ROCK_LIT, pressure: 0.34, angle: 4 }) +
      (tiny ? "" : p.line(clefts, { color: SKY_TOP, weight: 1.1, opacity: 0.8, taper: "end" })) +
      p.line(cliff, { color: p.ink, weight: mid, opacity: 0.6 }) +
      (tiny ? "" : p.line(stair, { color: p.light, weight: 1.1, opacity: 0.6, pressed: false })) +
      // --- The floor of the court, lit from its middle.
      p.dark(floor, FLOOR) +
      p.scumble(centre[0], centre[1], 46, 22, { color: DUSK_RED, pressure: 0.5, angle: 2 }) +
      p.scumble(centre[0], centre[1], 26, 12, { color: p.accent, pressure: 0.5, angle: -2 }) +
      (tiny ? "" : p.line(ring, { color: p.accent, weight: 0.9, opacity: 0.6, dash: "5 3 9 4" })) +
      // --- Far wall and far towers.
      walls(farFace, farTop, 0.84, 2) +
      p.dark(farMerlons, STONE_DEEP) +
      p.pencil(farMerlons, { color: STONE_LIT, pressure: 0.8, angle: 88 }) +
      TOWERS.filter((t) => t.far)
        .map(tower)
        .join("") +
      // --- The lines of light and the well they cross in.
      p.line(armsD, { color: p.body, weight: tiny ? 5 : 4.2, pressed: false }) +
      p.line(armsD, { color: p.accent, weight: tiny ? 3 : 2.4, pressed: false }) +
      p.line(armsD, { color: p.light, weight: tiny ? 1.4 : 1.1, pressed: false }) +
      p.glow(centre[0], centre[1], 16, 0.7, p.accent) +
      p.dark(well, PALETTE.goldDeep) +
      p.pencil(well, { color: p.light, pressure: 1 }) +
      p.pencil(star4(centre[0], centre[1], 6.4, 0.3), { color: CORE, pressure: 1 }) +
      // --- Side walls, near wall and its gate, near towers.
      walls(sideFace(-1), sideTop(-1), 0.72, -58) +
      walls(sideFace(1), sideTop(1), 0.72, 58) +
      walls(nearFace, nearTop, 0.42, 86) +
      p.dark(nearMerlons, STONE_DEEP) +
      p.pencil(nearMerlons, { color: STONE_MID, pressure: 0.5, angle: 86 }) +
      (tiny
        ? ""
        : p.line(nearMerlons, { color: p.ink, weight: 0.8, opacity: 0.8, pressed: false })) +
      p.dark(gate, PALETTE.goldDeep) +
      p.pencil(gate, { color: p.light, pressure: 0.95, angle: 88 }) +
      TOWERS.filter((t) => !t.far)
        .map(tower)
        .join("") +
      `</g>`
    );
  },
  // Composed in the standard 160×240 box: the painting does not use the wide `box` above.
  reference: (k) => {
    const [vx, vw] = [k.view.x, k.view.w];
    const stone = k.pale(k.mix(k.mix(k.local.sand, k.local.chalk, 0.5), k.local.rose, 0.14), 0.6);
    const rock = k.tone(k.mix(k.local.slate, k.local.wine, 0.35));
    const paving = k.tone(k.local.slate);
    const gold = k.tone(k.local.gold);
    const brass = k.tone(k.local.brass);
    const plum = k.mix(k.local.violet, k.suit.dark, 0.5);
    const warm = (c: string, t: number) => k.mix(c, k.local.flame, t);
    const screen = (svg: string) => `<g style="mix-blend-mode:screen">${svg}</g>`;
    const pool = (x: number, y: number, rx: number, ry: number, color: string, opacity: number) =>
      k.at(x, y, 0, [1, ry / rx], k.glow(0, 0, rx, color, opacity));
    const across = (x0: number, x1: number, stops: Parameters<typeof k.lin>[2]) =>
      k.lin([x0, 0], [x1, 0], stops);

    // Value plan, light to dark: the well and the lines; the walls' lit faces and walks; the
    // pennants and gilt caps; the haze round the court; the red of the sky; the cloud rags; the
    // near wall's outer face and the towers' shadow sides; the rock.
    const clouds = k.soft(
      CLOUDS.map((c, i) => {
        const th = c[4];
        const profile = [
          [0.3, 1, 0.75, 0.9, 0.4, 0.15],
          [0.25, 0.7, 1, 0.6, 0.8, 0.2],
          [0.3, 0.9, 1, 0.55, 0.25],
        ][i % 3]!;
        return (
          k.taper(
            cloudPath(c),
            profile.map((v) => v * th),
            k.mix(plum, k.suit.deep, i % 2 ? 0.15 : 0.4),
          ) +
          k.taper(
            cloudPath(c, th * 0.3),
            profile.map((v) => v * th * 0.42),
            k.mix(k.mix(k.local.rose, k.suit.bright, 0.4), k.local.saffron, 0.22),
          )
        );
      }).join(""),
      1.3,
    );

    const tower = (t: (typeof TOWERS)[number]) => {
      const cloth = k.tone(t.color);
      const f = t.flag;
      const [o, e] = [f.pts[0]!, f.end];
      const [lit, dark] = t.far ? [t.front, t.side] : [t.side, t.front];
      return (
        // Stone: the faces turned to the well are warm and pale, the others fall to shadow.
        k.fill(
          dark,
          k.lin(
            [0, t.top[1] + 34],
            [0, t.top[1] + 82],
            t.far
              ? [
                  [0, stone.mid],
                  [1, stone.shadow],
                ]
              : [
                  [0, k.mix(stone.shadow, k.suit.mid, 0.2)],
                  [1, k.mix(stone.deep, k.suit.deep, 0.4)],
                ],
          ),
        ) +
        k.fill(
          lit,
          k.lin(
            [0, t.top[1] + 32],
            [0, t.top[1] + 80],
            [
              [0, k.mix(stone.lit, k.suit.haze, 0.25)],
              [1, warm(stone.glint, 0.35)],
            ],
          ),
        ) +
        // A lamp in the near towers' windows, small and dimmer than the well.
        (t.far ? "" : k.fill(t.win, k.mix(k.local.flame, k.local.flameEdge, 0.35))) +
        // The gilt cap.
        k.fill(t.capBack, brass.shadow) +
        k.fill(t.capSide, t.far ? brass.mid : warm(gold.lit, 0.2)) +
        k.fill(t.capFront, t.far ? gold.glint : brass.mid) +
        // Mast and pennant: the cloth in its own colour, bright on each swell and dark in each fold.
        k.line(t.mast, brass.lit, t.far ? 1.6 : 2) +
        k.fill(
          f.d,
          k.lin(
            [o[0], o[1]],
            [e[0], e[1]],
            Array.from({ length: 9 }, (_, i) => {
              const u = i / 8;
              return [
                u,
                k.mix(k.mix(cloth.lit, cloth.glint, 0.25), cloth.shadow, 0.42 - 0.42 * f.wave(u)),
              ] as const;
            }),
          ),
        ) +
        k.fill(circle(t.top[0], t.top[1], t.far ? 1.7 : 2.1), gold.glint)
      );
    };

    const cloudSea = [
      [-34, 208, 56, 13],
      [22, 228, 50, 11],
      [128, 226, 56, 11],
      [192, 206, 54, 14],
      [76, 240, 80, 10],
    ] as const;

    const lineBand = ARMS.map((a) => k.taperPath(a.d, 6)).join("");
    const picture =
      k.sky({
        horizon: 124,
        lift: 0.5,
        glow: { at: [CX, 98], r: 120, color: k.suit.bright, strength: 0.5 },
      }) +
      // Overhead the red goes down to wine and a breath of indigo.
      `<rect x="${vx}" y="0" width="${vw}" height="100" fill="${k.lin(
        [0, 0],
        [0, 100],
        [
          [0, k.mix(k.local.indigo, k.suit.deep, 0.7), 0.85],
          [0.5, k.mix(k.local.indigo, k.suit.dark, 0.7), 0.3],
          [1, k.local.indigo, 0],
        ],
      )}"/>` +
      // A paler haze round the court, so its dark sides stand off the sky.
      pool(CX, 146, 130, 66, k.suit.haze, 0.36) +
      clouds +
      // The light of the well going up into the gap the winds have torn.
      screen(
        k.soft(
          k.fill(
            `M${CX - 9} ${centre[1]}H${CX + 9}L${CX + 30} 0H${CX - 30}Z`,
            k.lin(
              [0, centre[1]],
              [0, 10],
              [
                [0, k.local.flame, 0.4],
                [0.5, k.local.flame, 0.16],
                [1, k.local.flame, 0],
              ],
            ),
          ),
          6,
        ),
      ) +
      // The crag: dark rock, a few planes of it catching the dusk.
      k.fill(
        cliff,
        across(lipL[0], lipR[0], [
          [0, rock.mid],
          [0.4, rock.shadow],
          [1, rock.deep],
        ]),
      ) +
      k.clip(
        cliff,
        facets
          .map((d, i) => k.fill(d, i === 2 ? rock.deep : k.mix(rock.lit, k.suit.haze, 0.2), 0.8))
          .join("") +
          k.taper(clefts, [2.4, 1.6, 0.6], k.suit.deep, 0.85) +
          `<rect x="${vx}" y="${lipL[1] + 24}" width="${vw}" height="60" fill="${k.lin(
            [0, lipL[1] + 24],
            [0, lipL[1] + 64],
            [
              [0, k.suit.deep, 0],
              [1, k.suit.deep, 0.7],
            ],
          )}"/>`,
      ) +
      k.fill(
        plateau,
        across(lipL[0], lipR[0], [
          [0, k.mix(rock.lit, k.suit.haze, 0.25)],
          [0.5, rock.mid],
          [1, rock.shadow],
        ]),
      ) +
      // The floor: dark paving, lit from the well outward.
      k.fill(
        floor,
        k.rad(centre, 64, [
          [0, warm(paving.lit, 0.55)],
          [0.22, k.mix(warm(paving.mid, 0.3), k.local.ember, 0.3)],
          [0.6, k.mix(paving.shadow, k.suit.mid, 0.4)],
          [1, k.mix(paving.deep, k.suit.dark, 0.4)],
        ]),
      ) +
      k.clip(
        floor,
        k.fill(flags, k.suit.deep, 0.22) +
          `<path d="${ring}" fill="none" stroke="${warm(brass.lit, 0.3)}" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="15 6 8 7 19 5" opacity="0.75"/>` +
          pool(centre[0], centre[1], 44, 30, k.local.flame, 0.5),
      ) +
      // Far wall and its towers.
      k.fill(
        farFace,
        across(P(-1, 0.95)[0], P(1, 0.95)[0], [
          [0, k.mix(stone.lit, k.suit.haze, 0.3)],
          [0.5, warm(stone.glint, 0.4)],
          [1, k.mix(stone.lit, k.suit.haze, 0.3)],
        ]),
      ) +
      k.fill(farTop, k.mix(stone.mid, k.suit.haze, 0.3)) +
      k.fill(farMerlons, k.mix(stone.lit, k.suit.haze, 0.2)) +
      TOWERS.filter((t) => t.far)
        .map(tower)
        .join("") +
      // The lines of light, and the well they cross in: the one white-gold thing in the picture.
      k.soft(k.line(armsD, k.local.flameEdge, 6.5, 0.55), 2) +
      ARMS.map((a) => k.taper(a.d, a.near ? [3.6, 3, 2.6] : [2.4, 2.5, 2.6], k.local.flame)).join(
        "",
      ) +
      ARMS.map((a) =>
        k.taper(a.d, a.near ? [1.7, 1.5, 1.4] : [1.1, 1.3, 1.4], k.local.flameCore),
      ).join("") +
      k.glow(centre[0], centre[1], 26, k.local.flame, 0.7) +
      k.fill(
        well,
        k.rad(centre, 8.6, [
          [0, "#FFFFFF"],
          [0.55, k.local.flameCore],
          [1, k.local.flame],
        ]),
      ) +
      // Side walls: their inner faces take the light, more of it near the well.
      [-1, 1]
        .map(
          (su) =>
            k.fill(
              sideFace(su),
              k.lin(
                [0, P(0, 1)[1]],
                [0, P(0, 0)[1]],
                [
                  [0, k.mix(stone.lit, k.suit.haze, 0.3)],
                  [0.45, warm(stone.glint, 0.35)],
                  [1, stone.mid],
                ],
              ),
            ) + k.fill(sideTop(su), su < 0 ? k.mix(stone.mid, k.suit.haze, 0.35) : stone.shadow),
        )
        .join("") +
      // Near wall: we see its dark outer face, the lit walk along its top, and the gate.
      k.fill(
        nearFace,
        across(P(-1, 0)[0], P(1, 0)[0], [
          [0, k.mix(stone.shadow, k.suit.dark, 0.25)],
          [1, k.mix(stone.deep, k.suit.deep, 0.5)],
        ]),
      ) +
      k.fill(
        nearTop,
        across(P(-1, 0)[0], P(1, 0)[0], [
          [0, k.mix(stone.lit, k.suit.haze, 0.2)],
          [0.5, warm(stone.glint, 0.3)],
          [1, stone.mid],
        ]),
      ) +
      k.fill(
        nearMerlons,
        across(P(-1, 0)[0], P(1, 0)[0], [
          [0, k.mix(stone.shadow, k.suit.mid, 0.2)],
          [1, k.mix(stone.deep, k.suit.deep, 0.4)],
        ]),
      ) +
      k.fill(
        gate,
        k.lin(
          [0, P(0, 0, 9)[1]],
          [0, P(0, 0)[1]],
          [
            [0, k.local.flameEdge],
            [1, k.local.flame],
          ],
        ),
      ) +
      TOWERS.filter((t) => !t.far)
        .map(tower)
        .join("") +
      // The sea of cloud the crag stands in.
      k.soft(
        cloudSea
          .map(
            ([x, y, rx, ry], i) =>
              `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${k.mix(plum, k.suit.mid, i % 2 ? 0.5 : 0.2)}" opacity="0.9"/>` +
              `<ellipse cx="${x - 6}" cy="${y - ry * 0.55}" rx="${rx * 0.7}" ry="${ry * 0.3}" fill="${k.mix(k.local.rose, k.suit.bright, 0.5)}" opacity="0.6"/>`,
          )
          .join(""),
        3.5,
      );

    return {
      picture,
      focus: [26, 206],
      salience:
        k.focus(centre[0], centre[1], 44, 30) +
        k.mark(lineBand, 0.9) +
        k.mark(towerParts, 0.75, 1.2) +
        k.mark(flagsD, 0.9, 1.6) +
        k.mark(mastsD, 0.8, 1.8) +
        k.mark(farFace + farTop + nearFace + nearTop + sideFace(-1) + sideFace(1), 0.65, 1) +
        k.mark(nearMerlons + farMerlons, 0.8, 0.6),
      direction:
        CLOUDS.map((c) => k.dir(k.taperPath(cloudPath(c), c[4] * 1.6), c[0])).join("") +
        k.dir(cliff, 84) +
        k.dir(plateau, 3) +
        k.dir(floor, 2) +
        k.dir(farFace + farTop + nearTop, 0) +
        k.dir(nearFace, 88) +
        k.dir(sideFace(-1) + sideTop(-1), -60) +
        k.dir(sideFace(1) + sideTop(1), 60) +
        TOWERS.map(
          (t) =>
            k.dir(t.front + t.side, 88) +
            k.dir(t.capFront, 64 * t.su) +
            k.dir(t.capSide, -64 * t.su) +
            k.flow(t.flag.pts, 9),
        ).join("") +
        ARMS.map((a) => k.flow([a.end, centre], 5)).join(""),
      crisp:
        k.mark(flagsD) +
        k.mark(towerParts) +
        k.mark(well) +
        k.mark(nearTop + farFace + nearMerlons),
      specks: k.fill(
        starField([
          [68, 26, 1.3],
          [97, 40, 1.2],
          [84, 56, 1.2],
          [-12, 84, 1.2],
          [172, 92, 1.2],
        ]),
        k.mix(k.local.star, k.suit.mid, 0.45),
      ),
    };
  },
};
