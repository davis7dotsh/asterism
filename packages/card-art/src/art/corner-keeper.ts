import { circle, type Pt, star4 } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const ROBE_LIT = "#F3EEDD";
const ROBE = "#C6CADF";
const ROBE_SHADE = "#5C5F9A";
const WALL = "#2B2F6E";
const WALL_LIT = "#4A55A0";
const GOLD_DEEP = "#8C6420";
const SKIN = "#E2C9A8";
const FLAME = "#FFE9A8";
const FLAME_CORE = "#FFF8DC";
const NIGHT = "#12123E";
const INK = "#0A0920";

const f1 = (v: number) => Math.round(v * 10) / 10;
const poly = (pts: ReadonlyArray<Pt>) => `M${pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L")}Z`;

// --- The corner: two walls meeting behind the keeper, their courses running in to the seam, and
// the floor running out from their foot. Eye level is where a course lies flat.
const EYE = 100;
const SEAM = 80;
const [WEST, EAST] = [-40, 200];
/** Where a course that meets the picture's edge at `y` meets the seam. */
const atSeam = (y: number) => EYE + (y - EYE) * 0.543;
/** Course lines, by their height at the picture's edge; the last is the foot of the wall. */
const COURSES = [-84, -38, 8, 54, 100, 146, 192];
const FOOT = atSeam(192);
const course = (i: number, edge: number) =>
  `M${edge} ${COURSES[i]!}L${SEAM} ${f1(atSeam(COURSES[i]!))}V${f1(atSeam(COURSES[i + 1]!))}L${edge} ${COURSES[i + 1]!}Z`;
const bands = COURSES.slice(0, -1).map((_, i) => i);
const leftWall = `M${WEST} 0H${SEAM}V${f1(FOOT)}L${WEST} 192Z`;
const rightWall = `M${SEAM} 0H${EAST}V192L${SEAM} ${f1(FOOT)}Z`;
const floor = `M${WEST} 192L${SEAM} ${f1(FOOT)}L${EAST} 192V240H${WEST}Z`;
const seam = `M${SEAM} 0V${f1(FOOT)}`;
const floorLines = `M${WEST} 192L${SEAM} ${f1(FOOT)}L${EAST} 192`;
const courseLines = COURSES.slice(1, -1)
  .map((y) => `M${WEST} ${y}L${SEAM} ${f1(atSeam(y))}L${EAST} ${y}`)
  .join("");

// --- The keeper: hooded, a short cape over the robe, square to us, the frame held to the breast.
const robe = "M56 92L35 189Q80 199 125 189L104 92Z";
const cape =
  "M57 80C48 86 42 98 40 112C52 120 66 123 80 123C94 123 108 120 120 112C118 98 112 86 103 80C96 75 64 75 57 80Z";
const capeEdge = "M40 112C52 120 66 123 80 123C94 123 108 120 120 112";
const hood =
  "M79 31C66 32 57 43 57 57C57 66 59 72 56 80C64 85 96 85 104 80C101 72 103 66 103 57C103 43 93 30 79 31Z";
const face =
  "M80 43C73 43 68.5 50 68.5 59C68.5 68 73 76 80 76C87 76 91.5 68 91.5 59C91.5 50 87 43 80 43Z";
const jaw =
  "M72 62C72.5 70 76 75 80 75C84 75 87.5 70 88 62C85 65.5 83 66.5 80 66.5C77 66.5 75 65.5 72 62Z";
const circlet = "M60.5 46.5C66 42 73 40 80 40C87 40 94 42 99.5 46.5";
const circletPoint = "M76.4 40.5L80 33.5L83.6 40.5Z";
/** The head is drawn large and set smaller on the shoulders. */
const HEAD = "translate(80 78) scale(0.84) translate(-80 -80)";
const head = (svg: string) => `<g transform="${HEAD}">${svg}</g>`;
const sleeveL = "M42 110C40 124 44 140 52 150C58 156 64 158 68 158C69 146 68 134 66 124L62 112Z";
const sleeveR =
  "M118 110C120 124 117 138 110 148C104 154 98 156 93 156C92 145 93 134 95 124L98 112Z";
const figure = robe + cape + sleeveL + sleeveR;
const foldLit = "M49 150C47 164 44 177 41 189L55 192C57 178 59 164 60 152Z";
const foldShade =
  "M73 142C72.5 160 72 178 71 194L79 195C79 178 79 160 79.5 142Z" +
  "M92 142C93.5 160 95.5 176 97 193L107 192C105 174 102.5 158 100 142Z";
const hem = "M36.5 184Q80 194 123.5 184";

// --- The gold frame: a true square, held a hair off level.
const [FX, FY, TURN] = [80, 118, -3];
const turned = (x: number, y: number): Pt => {
  const a = (TURN * Math.PI) / 180;
  return [FX + x * Math.cos(a) - y * Math.sin(a), FY + x * Math.sin(a) + y * Math.cos(a)];
};
const square = (h: number) =>
  (
    [
      [-h, -h],
      [h, -h],
      [h, h],
      [-h, h],
    ] as const
  ).map(([x, y]) => turned(x, y));
const outer = square(20.5);
const inner = square(14.5);
const frameOuter = poly(outer);
const frameInner = poly(inner);
/** One mitred side of the frame: 0 top, 1 right, 2 bottom, 3 left. */
const bar = (i: number) => poly([outer[i]!, outer[(i + 1) % 4]!, inner[(i + 1) % 4]!, inner[i]!]);
const handL =
  "M56.5 113.5C61 111 67 112.5 68 117C68.5 121.5 64 125 58.5 124C56 121 55.5 116.5 56.5 113.5Z";
const handR =
  "M103.5 116.5C99 114 93 115.5 92 120C91.5 124.5 96 128 101.5 127C104 124 104.5 119.5 103.5 116.5Z";
const [starX, starY] = turned(1, -1);
const frameStar = star4(starX, starY, 5, 0.24);

// --- The four lights, one at each corner of a square about the keeper.
const LIGHTS: ReadonlyArray<Pt> = [
  [14, 62],
  [146, 62],
  [14, 184],
  [146, 184],
];
const flame = ([x, y]: Pt) =>
  `M${x} ${y - 6.5}C${x + 3.6} ${y - 1.5} ${x + 3.2} ${y + 3.6} ${x} ${y + 4.2}C${x - 3.2} ${y + 3.6} ${x - 3.6} ${y - 1.5} ${x} ${y - 6.5}Z`;
const flames = LIGHTS.map(flame).join("");
const flameHearts = LIGHTS.map(([x, y]) => circle(x, y + 1, 1.9)).join("");
/** A wall lamp: a shallow bowl on a bracket. */
const bowl = ([x, y]: Pt) => `M${x - 7.5} ${y + 5}H${x + 7.5}L${x + 4} ${y + 10}H${x - 4}Z`;
const bracket = ([x, y]: Pt) => `M${x} ${y + 10}V${y + 19}`;
/** A floor candle in its dish. */
const candle = ([x, y]: Pt) => `M${x - 3.4} ${y + 4}h6.8v9.5h-6.8Z`;
const dish = ([x, y]: Pt) => `M${x - 8.5} ${y + 13}h17l-3 3.6h-11Z`;
const lamps = LIGHTS.slice(0, 2).map(bowl).join("");
const brackets = LIGHTS.slice(0, 2).map(bracket).join("");
const candles = LIGHTS.slice(2).map(candle).join("");
const dishes = LIGHTS.slice(2).map(dish).join("");

/** The Corner Keeper: a pale robed guardian where two walls meet, a square of gold held to the breast. */
export const cornerKeeper: ArtPiece = {
  focus: [32, 204],
  draw: (p) => {
    const gold = (d: string, angle: number) =>
      p.dark(d, INK) +
      p.pencil(d, { color: p.accent, pressure: p.tiny ? 0.95 : 0.86, angle }) +
      (p.tiny ? "" : p.pencil(d, { color: GOLD_DEEP, pressure: 0.36, angle: angle + 50 }));
    const cloth = (d: string, angle: number, from: Pt, to: Pt) =>
      p.dark(d, NIGHT) +
      p.pencil(d, {
        color: ROBE,
        pressure: p.tiny ? 0.95 : 0.86,
        angle,
        over: { color: ROBE_LIT, pressure: 0.9, fade: { from, to } },
      });
    return (
      // The corner: a light lay on the nearer wall, the seam and the courses as drawn lines.
      p.pencil(leftWall, {
        color: WALL,
        pressure: p.tiny ? 0.5 : 0.4,
        angle: 82,
        fade: { from: [SEAM, 100], to: [-30, 100] },
      }) +
      p.line(seam, { color: WALL_LIT, weight: p.tiny ? 1.6 : "m", opacity: 0.8 }) +
      p.line(floorLines, { color: WALL_LIT, weight: p.tiny ? 1.6 : "m", opacity: 0.8 }) +
      (p.tiny
        ? ""
        : p.line(courseLines, { color: WALL_LIT, weight: "f", opacity: 0.45 }) +
          p.scumble(80, 200, 64, 9, { color: WALL_LIT, pressure: 0.3, angle: 2 })) +
      // The four lights.
      LIGHTS.map(([x, y]) => p.glow(x, y, p.tiny ? 15 : 13, 0.65, p.light)).join("") +
      gold(lamps + dishes, 4) +
      p.line(brackets, { color: p.accent, weight: "m" }) +
      p.pencil(candles, { color: ROBE_LIT, pressure: 0.95, angle: 88 }) +
      p.pencil(flames, { color: FLAME, pressure: 1 }) +
      (p.tiny ? "" : p.pencil(flameHearts, { color: FLAME_CORE, pressure: 1 })) +
      // The robe: pale strokes down the folds, a violet pencil in the shadows.
      cloth(robe, 86, [40, 150], [78, 150]) +
      (p.tiny
        ? ""
        : p.pencil(foldLit, { color: ROBE_LIT, pressure: 0.95, angle: 84, within: robe }) +
          p.pencil(foldShade, { color: ROBE_SHADE, pressure: 0.6, angle: 88, within: robe })) +
      p.x(hem) +
      p.k(robe) +
      cloth(sleeveL, 72, [42, 120], [66, 150]) +
      cloth(sleeveR, -72, [118, 116], [96, 150]) +
      (p.tiny ? "" : p.pencil(sleeveR, { color: ROBE_SHADE, pressure: 0.4, angle: -60 })) +
      p.k(sleeveL) +
      p.k(sleeveR) +
      cloth(cape, 76, [42, 100], [84, 104]) +
      p.x(capeEdge) +
      p.k(cape) +
      // The hood, the circlet, and the face lost in shadow.
      head(
        cloth(hood, 80, [57, 58], [82, 58]) +
          p.dark(face, INK) +
          (p.tiny ? "" : p.pencil(jaw, { color: ROBE_SHADE, pressure: 0.5, angle: 10 })) +
          p.k(hood) +
          p.line(face, { color: p.ink, weight: p.tiny ? 1.4 : "f" }) +
          p.line(circlet, { color: INK, weight: p.tiny ? 4 : 3.6, pressed: false }) +
          p.line(circlet, { color: p.accent, weight: p.tiny ? 2.4 : 2.1, pressed: false }) +
          gold(circletPoint, 80),
      ) +
      // The square of gold, and the night inside it.
      p.dark(frameOuter, INK) +
      p.line(frameOuter, { color: INK, weight: p.tiny ? 3 : 2.4, pressed: false }) +
      gold(bar(0) + bar(3), 4) +
      p.pencil(bar(1) + bar(2), { color: GOLD_DEEP, pressure: 0.9, angle: 60 }) +
      p.pencil(bar(1) + bar(2), { color: p.accent, pressure: 0.5, angle: 4 }) +
      p.dark(frameInner, NIGHT) +
      p.pencil(star4(starX, starY, p.tiny ? 6 : 5, 0.22), { color: p.light, pressure: 1 }) +
      p.xk(frameOuter) +
      (p.tiny ? "" : p.line(frameInner, { color: p.accent, weight: "f" })) +
      p.dark(handL + handR, INK) +
      p.pencil(handL + handR, { color: SKIN, pressure: 0.95, angle: 8 }) +
      p.line(handL + handR, { color: p.ink, weight: p.tiny ? 1.2 : "f" })
    );
  },
  // Values first: the robe is the one large light shape, against a lit wall on the left, a dark
  // wall on the right and its own shadow in the corner; the face is the darkest dark; the gold
  // square on the breast is the one strong warm, and the four small lights stay a step below it.
  reference: (k) => {
    const cloth = k.pale(k.local.bone);
    const gold = k.tone(k.local.gold);
    const brass = k.tone(k.local.brass);
    const wax = k.tone(k.local.wax);
    const stone = k.tone(k.local.slate);
    const skin = k.skin();
    const white = "#FFFBF0";
    // The robe's half-tone: a lilac that still stands well above the walls.
    const lilac = k.mix(cloth.shadow, k.mix(k.local.violet, k.local.azure, 0.5), 0.22);
    const lilacDeep = k.mix(lilac, k.suit.mid, 0.35);
    const night = k.mix(k.suit.deep, k.local.ink, 0.35);
    // Gold that has to show against white cloth: deeper than the frame's.
    const oldGold = k.mix(gold.mid, k.local.saffron, 0.5);
    const wallLit = k.mix(k.suit.bright, k.suit.haze, 0.2);
    const wallDark = k.mix(k.suit.deep, k.suit.dark, 0.5);

    const robePaint = (x0: number, x1: number) =>
      k.lin(
        [x0, 0],
        [x1, 0],
        [
          [0, white],
          [0.2, cloth.lit],
          [0.46, cloth.mid],
          [0.72, lilac],
          [0.92, cloth.mid],
          [1, cloth.lit],
        ],
      );
    const light = (l: Pt, wall: boolean) =>
      k.glow(l[0], l[1], wall ? 40 : 30, k.suit.bright, 0.6) +
      k.glow(l[0], l[1], 13, k.local.flame, 0.6);
    /** The slope of a course on the card, for the brush. */
    const slope = (i: number, edge: number) => {
      const y = (COURSES[i]! + COURSES[i + 1]!) / 2;
      return (Math.atan2(atSeam(y) - y, SEAM - edge) * 180) / Math.PI;
    };

    const picture =
      k.sky({ horizon: 110, lift: 0.34 }) +
      // The two walls, course by course: the left takes the light, the right is in shade, and
      // their courses run in to the seam from either side.
      bands
        .map(
          (i) =>
            k.fill(course(i, WEST), k.mix(wallLit, k.suit.dark, i % 2 ? 0.5 : 0.1), 0.92) +
            k.fill(course(i, EAST), k.mix(wallDark, k.suit.mid, i % 2 ? 0 : 0.42), 0.92),
        )
        .join("") +
      // The floor: slate, with a pool of light under each candle.
      k.fill(
        floor,
        k.lin(
          [0, FOOT],
          [0, 240],
          [
            [0, k.mix(stone.lit, k.suit.bright, 0.55)],
            [0.5, k.mix(stone.mid, k.suit.mid, 0.5)],
            [1, stone.deep],
          ],
        ),
      ) +
      k.clip(
        floor,
        k.soft(
          `<ellipse cx="14" cy="202" rx="32" ry="9" fill="${k.mix(stone.lit, k.local.flame, 0.4)}" opacity="0.75"/>` +
            `<ellipse cx="146" cy="202" rx="32" ry="9" fill="${k.mix(stone.lit, k.local.flame, 0.4)}" opacity="0.75"/>`,
          5,
        ),
      ) +
      light(LIGHTS[0]!, true) +
      light(LIGHTS[1]!, true) +
      light(LIGHTS[2]!, false) +
      light(LIGHTS[3]!, false) +
      // The seam, and the keeper's shadow filling the corner, so the pale robe has a dark behind it.
      k.soft(k.line(seam, k.suit.deep, 3.4, 0.85), 1.2) +
      k.soft(
        `<ellipse cx="84" cy="118" rx="42" ry="78" fill="${k.suit.deep}" opacity="0.55"/>`,
        6,
      ) +
      k.soft(`<ellipse cx="80" cy="192" rx="56" ry="7" fill="${k.suit.deep}" opacity="0.9"/>`, 3) +
      // The robe.
      k.fill(robe, robePaint(36, 124)) +
      k.clip(
        robe,
        k.soft(k.fill(foldLit, white, 0.8), 1.3) +
          k.soft(k.fill(foldShade, lilac, 0.85), 1.3) +
          // The frame and the arms shade the breast.
          k.soft(`<ellipse cx="80" cy="134" rx="34" ry="20" fill="${lilac}" opacity="0.8"/>`, 4) +
          // The candles warm the hem from either side.
          k.soft(
            `<ellipse cx="38" cy="190" rx="14" ry="12" fill="${k.mix(white, k.local.flame, 0.4)}" opacity="0.6"/>` +
              `<ellipse cx="122" cy="190" rx="12" ry="10" fill="${k.mix(cloth.lit, k.local.flame, 0.4)}" opacity="0.5"/>`,
            3.5,
          ),
      ) +
      k.taper(hem, [2.4, 3.2, 2.4], oldGold) +
      // The sleeves hang from the forearms: lit along the top, lilac in their hollows.
      k.fill(
        sleeveL,
        k.lin(
          [44, 112],
          [66, 156],
          [
            [0, cloth.lit],
            [0.45, cloth.mid],
            [1, lilacDeep],
          ],
        ),
      ) +
      k.fill(
        sleeveR,
        k.lin(
          [116, 112],
          [94, 154],
          [
            [0, cloth.mid],
            [0.45, lilac],
            [1, lilacDeep],
          ],
        ),
      ) +
      // The cape, its edge trimmed in gold, its shadow on what is under it.
      k.soft(`<g transform="translate(0 4)">${k.line(capeEdge, lilacDeep, 5, 0.7)}</g>`, 1.6) +
      k.fill(
        cape,
        k.lin(
          [40, 0],
          [120, 0],
          [
            [0, white],
            [0.3, cloth.lit],
            [0.6, cloth.mid],
            [0.86, lilac],
            [1, cloth.mid],
          ],
        ),
      ) +
      k.clip(cape, k.soft(k.fill("M52 76C66 90 94 90 108 76V92H52Z", lilac, 0.8), 2.4)) +
      k.taper(capeEdge, [2.2, 2.8, 2.2], oldGold) +
      // The hood: lit on the left, the face a hollow of shadow under a gold circlet.
      head(
        k.fill(
          hood,
          k.lin(
            [57, 0],
            [104, 0],
            [
              [0, white],
              [0.3, cloth.lit],
              [0.62, cloth.mid],
              [0.88, lilac],
              [1, cloth.mid],
            ],
          ),
        ) +
          k.fill(face, night) +
          k.fill(jaw, k.mix(skin.shadow, night, 0.3)) +
          k.taper(circlet, [2.4, 3.6, 2.4], oldGold) +
          k.fill(circletPoint, oldGold) +
          k.taper("M64 44.6C69 41.4 74 40 79 39.8", [0.8, 1.5, 0.8], gold.glint),
      ) +
      // The square of gold: lit top and left, the night held inside it.
      k.soft(`<g transform="translate(1.5 3)">${k.fill(frameOuter, night, 0.6)}</g>`, 1.6) +
      k.fill(bar(0), k.mix(gold.glint, gold.lit, 0.4)) +
      k.fill(bar(3), gold.lit) +
      k.fill(bar(1), k.mix(gold.mid, k.local.saffron, 0.5)) +
      k.fill(bar(2), k.mix(gold.mid, k.local.rust, 0.45)) +
      k.fill(
        frameInner,
        k.rad([starX, starY], 22, [
          [0, k.mix(k.local.indigo, k.local.azure, 0.45)],
          [0.5, k.suit.dark],
          [1, night],
        ]),
      ) +
      k.fill(frameStar, k.local.star) +
      k.fill(handL, k.shaded(skin, [58, 113], [66, 125])) +
      k.fill(handR, k.shaded(skin, [94, 116], [103, 128])) +
      // The lamps on the walls and the candles on the floor.
      k.line(brackets, brass.shadow, 2) +
      k.fill(lamps, k.shaded(brass, [0, 66], [0, 73])) +
      k.fill(dishes, k.shaded(brass, [0, 196], [0, 201])) +
      k.fill(candles, wax.lit) +
      k.fill(flames, k.local.flame) +
      k.fill(flameHearts, k.local.flameCore);

    return {
      picture,
      salience:
        k.focus(80, 104, 38, 50) +
        k.mark(figure, 0.6, 1) +
        head(k.mark(hood, 0.6, 1)) +
        k.mark(leftWall + rightWall, 0.22) +
        LIGHTS.map(([x, y]) => k.focus(x, y + 4, 12, 16, 0.85)).join(""),
      direction:
        bands
          .map(
            (i) => k.dir(course(i, WEST), slope(i, WEST)) + k.dir(course(i, EAST), slope(i, EAST)),
          )
          .join("") +
        k.dir(floor, 0) +
        k.dir(robe, 86) +
        k.dir(sleeveL, 70) +
        k.dir(sleeveR, -70) +
        k.dir(cape, 80) +
        head(k.dir(hood, 82)) +
        k.dir(bar(0) + bar(2), TURN) +
        k.dir(bar(1) + bar(3), 90 + TURN),
      crisp:
        k.mark(frameOuter) +
        k.mark(frameInner) +
        k.mark(frameStar) +
        head(k.mark(face) + k.mark(k.taperPath(circlet, 3.4))) +
        k.mark(flames),
    };
  },
};
