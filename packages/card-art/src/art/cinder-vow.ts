import { circle, star4 } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const NIGHT = "#0B0608";

// --- The letter, in its own space: folded, sealed, one corner already gone.
const [PX, PY, PT] = [78, 96, -13] as const;
const LETTER = "M-38 -26L38 -26L38 26L1 26L-3 20L-9 23L-13 14L-20 16L-23 6L-30 7L-32 -2L-38 -3Z";
/** The scorched rim along the burning corner. */
const BURNT = "M1 26L-3 20L-9 23L-13 14L-20 16L-23 6L-30 7L-32 -2L-38 -3";
const FLAP = "M-38 -26L3 4L38 -26Z";
const CREASES = "M3 4L38 26M3 4L-14 15";
const [SX, SY] = [3, 3];
const SEAL = `M${SX - 11} ${SY + 1}C${SX - 12} ${SY - 7} ${SX - 5} ${SY - 11.6} ${SX + 1} ${SY - 10.6}C${SX + 8} ${SY - 11.6} ${SX + 12} ${SY - 5} ${SX + 10.6} ${SY + 1}C${SX + 12} ${SY + 8} ${SX + 5} ${SY + 11.4} ${SX} ${SY + 10.4}C${SX - 6} ${SY + 12} ${SX - 11.4} ${SY + 7} ${SX - 11} ${SY + 1}Z`;
const SIGN = star4(SX, SY, 6.6, 0.3);

// --- The hand that holds it by the far corner, and its sleeve.
const sleeve = "M132 41C146 30 164 14 184 -6H214V44C190 56 170 66 151 77C146 66 139 54 132 41Z";
const cuff =
  "M128 44C131 41 134 39 137 37.6C144 49 150 61 155 74C152 77 149 78.6 146 80C139 69 133 56 128 44Z";
const palm =
  "M132 47C124 46 117 49 111 53C107 56 105 60 107 62C110 64 115 61 120 60L117 74C115 82 119 90 126 89C134 87 142 82 147 77C143 66 138 56 132 47Z";
const thumb =
  "M134 62C126 62 118 65 110 70C105 73 102 76 103.4 79.6C105 82.6 110 81 115 78.6C122 75.6 130 74 138 74Z";
const knuckles = "M121 78C124 80 129 80 133 78M124 85C128 85 133 83 137 80";

// --- The brazier: an iron bowl on three legs, heaped with coals.
const RIM = 172;
const mouth = `M32 ${RIM}C32 162 128 162 128 ${RIM}C128 182 32 182 32 ${RIM}Z`;
const bowl = `M32 ${RIM}C36 192 54 204 80 204C106 204 124 192 128 ${RIM}C120 182 40 182 32 ${RIM}Z`;
const lip = `M31 ${RIM}C40 183 120 183 129 ${RIM}`;
const legs = "M48 196C42 206 42 214 34 224M112 196C118 206 118 214 126 224M80 202V221";
const COALS: ReadonlyArray<readonly [x: number, y: number, r: number]> = [
  [44, 168, 6],
  [58, 165, 7],
  [73, 163, 7.6],
  [89, 164, 7.4],
  [104, 166, 6.8],
  [117, 169, 5.4],
  [51, 173, 6.6],
  [66, 171, 7.4],
  [82, 172, 7],
  [98, 173, 7],
  [111, 174, 5.4],
];
const coal = ([x, y, r]: (typeof COALS)[number], s = 1) =>
  `M${x - r * s} ${y}L${x - r * s * 0.5} ${y - r * s * 0.8}L${x + r * s * 0.4} ${y - r * s * 0.9}L${x + r * s} ${y - r * s * 0.1}L${x + r * s * 0.5} ${y + r * s * 0.8}L${x - r * s * 0.6} ${y + r * s * 0.7}Z`;

// --- Fire: from the coals to the corner of the letter, and up its burning side.
const FIRE =
  "M46 168C38 154 48 146 44 132C54 138 58 146 60 150C62 140 58 130 66 118C70 132 80 138 78 152C84 148 86 142 85 136C94 146 100 156 96 168Z";
const FIRE_IN =
  "M56 168C50 158 56 152 55 146C61 150 64 154 66 158C66 148 66 142 69 135C72 146 78 152 76 168Z";
const LICK =
  "M36 112C26 104 24 92 31 82C32 88 35 90 37 91C36 78 34 68 43 54C44 66 53 72 52 84C55 82 56 78 56 74C62 84 62 98 54 107C64 106 68 110 73 116C68 128 46 126 36 112Z";
const LICK_IN =
  "M41 110C34 103 34 96 38 90C40 94 42 95 44 95C43 86 42 80 45 73C48 82 52 90 50 98C49 103 52 108 57 114C52 118 45 116 41 110Z";
const SMOKE = "M44 54C40 40 54 34 47 20C43 12 48 4 54 -2";

const SPARKS: ReadonlyArray<readonly [x: number, y: number, r: number]> = [
  [30, 58, 1.6],
  [60, 44, 1.4],
  [22, 92, 1.3],
  [66, 60, 1.3],
  [18, 40, 1.4],
  [36, 32, 1.7],
  [104, 142, 1.5],
  [116, 126, 1.3],
  [28, 144, 1.5],
  [8, 118, 1.3],
  [132, 148, 1.2],
  [74, 26, 1.2],
];

/** Cinder Vow: a sealed letter held by its corner over a brazier, burning up to the wax. */
export const cinderVow: ArtPiece = {
  focus: [22, 214],
  draw: (p) => {
    const letter = (svg: string) =>
      `<g transform="translate(${PX} ${PY}) rotate(${PT})">${svg}</g>`;
    return (
      p.glow(70, 124, 74, 0.5) +
      p.line(SMOKE, { color: p.ink, weight: "f", opacity: 0.5 }) +
      p.line(legs, { color: p.accent, weight: p.tiny ? 5 : 4 }) +
      p.dark(mouth + bowl, NIGHT) +
      COALS.map((c) => p.pencil(coal(c), { color: p.accent, pressure: 0.9 })).join("") +
      p.pencil(FIRE, { color: p.accent, pressure: 1, angle: -84 }) +
      p.pencil(FIRE_IN, { color: p.light, pressure: 1, angle: -86 }) +
      p.pencil(bowl, { color: p.accent, pressure: 0.42, angle: 4, fade: { top: 26 } }) +
      p.k(bowl) +
      p.k(lip) +
      p.dark(palm, NIGHT) +
      p.pencil(palm, { color: p.ink, pressure: 0.7, angle: -30 }) +
      p.m(palm) +
      letter(
        p.dark(LETTER) +
          p.pencil(LETTER, { color: p.ink, pressure: 0.92, angle: 8 }) +
          p.pencil(FLAP, { color: p.accent, pressure: 0.25, angle: 40 }) +
          p.line("M-38 -26L3 4L38 -26" + CREASES, { color: NIGHT, weight: "f" }) +
          p.line(BURNT, { color: NIGHT, weight: 5 }) +
          p.line(BURNT, { color: p.accent, weight: 1.8 }) +
          p.pencil(SEAL, { color: p.accent, pressure: 1 }) +
          p.pencil(SIGN, { color: p.light, pressure: 1 }) +
          p.m(SEAL),
      ) +
      p.dark(sleeve + cuff, p.mix(p.body, NIGHT, 0.3)) +
      p.pencil(sleeve, { color: p.accent, pressure: 0.55, angle: -42 }) +
      p.pencil(cuff, { color: p.light, pressure: 0.9, angle: 58 }) +
      p.k(sleeve) +
      p.m(cuff) +
      p.dark(thumb, NIGHT) +
      p.pencil(thumb, { color: p.ink, pressure: 0.85, angle: -24 }) +
      p.m(thumb) +
      p.f(knuckles) +
      p.pencil(LICK, { color: p.accent, pressure: 1, angle: -84 }) +
      p.pencil(LICK_IN, { color: p.light, pressure: 1, angle: -86 }) +
      p.m(LICK) +
      p.lfill(SPARKS.map(([x, y, r]) => circle(x, y, r)).join(""))
    );
  },
  reference: (k) => {
    const ember = k.scheme.pattern === "ember";
    const [x0, x1] = [k.view.x - 2, k.view.x + k.view.w + 2];
    const paper = k.pale(k.local.parchment, 0.6);
    const iron = k.tone(k.local.iron);
    const skin = k.skin();
    // The sleeve stands off the ground of either suit: cold blue on red, wine on purple.
    const cloth = k.tone(ember ? k.mix(k.local.indigo, k.local.water, 0.45) : k.local.wine);
    const linen = k.pale(k.local.linen, 0.6);
    const letter = (content: string | (() => string)) => k.at(PX, PY, PT, 1, content);
    const floor = `M${x0} 206H${x1}V244H${x0}Z`;
    const stone = k.tone(k.local.slate);
    const char = k.mix(k.suit.deep, "#1A1012", 0.5);

    const coals = (from: number, to?: number) =>
      COALS.slice(from, to)
        .map((c, i) =>
          k.fill(
            coal(c, 1.12),
            k.lin(
              [c[0], c[1] - c[2]],
              [c[0] + 1, c[1] + c[2]],
              [
                [0, i % 3 === 1 ? k.local.flameEdge : char],
                [0.45, i % 3 === 1 ? k.local.ember : k.mix(char, k.local.ember, 0.55)],
                [1, i % 2 === 0 ? k.local.flame : k.local.flameEdge],
              ],
            ),
          ),
        )
        .join("");

    const picture =
      k.sky({
        horizon: 190,
        lift: ember ? 0.2 : 0.36,
        glow: { at: [70, 134], r: 108, color: k.suit.bright, strength: 0.75 },
      }) +
      k.glow(66, 140, 62, k.local.flameEdge, 0.5) +
      k.soft(k.taper(SMOKE, [5, 10, 14, 12], k.suit.haze, 0.4), 2.6) +
      k.fill(
        floor,
        k.lin(
          [0, 206],
          [0, 242],
          [
            [0, stone.shadow],
            [1, k.suit.deep],
          ],
        ),
      ) +
      k.at(80, 214, 0, [1, 0.2], k.glow(0, 0, 80, k.local.flameEdge, 0.7)) +
      // The brazier: black iron, lit from its own mouth.
      k.soft(
        k.fill("M30 224C50 217 110 217 132 224C120 231 44 231 30 224Z", k.suit.deep, 0.85),
        1.6,
      ) +
      k.taper(legs, [6.4, 5, 4, 5], iron.deep) +
      k.at(
        -1,
        0,
        0,
        1,
        k.taper(legs, [1.8, 1.6, 1.2, 1.6], k.mix(iron.lit, k.local.flameEdge, 0.4), 0.8),
      ) +
      k.fill(mouth, k.mix(k.local.ember, k.suit.deep, 0.35)) +
      // Coals: black on top, white-hot in the cracks between them.
      coals(0, 5) +
      k.fill(
        FIRE,
        k.lin(
          [0, 122],
          [0, 170],
          [
            [0, k.local.ember],
            [0.45, k.local.flameEdge],
            [1, k.local.flame],
          ],
        ),
      ) +
      k.fill(
        FIRE_IN,
        k.lin(
          [0, 136],
          [0, 168],
          [
            [0, k.local.flame],
            [1, k.local.flameCore],
          ],
        ),
      ) +
      coals(5) +
      k.fill(
        bowl,
        k.lin(
          [0, RIM],
          [0, 206],
          [
            [0, k.mix(iron.mid, k.local.rust, 0.35)],
            [0.4, iron.shadow],
            [1, iron.deep],
          ],
        ),
      ) +
      k.clip(
        bowl,
        k.soft(
          k.line("M40 186C44 196 58 201 70 202", k.mix(iron.lit, k.suit.haze, 0.4), 3.4, 0.7),
          1,
        ),
      ) +
      k.taper(lip, [2.4, 3.8, 4.2, 3.8, 2.4], k.mix(iron.glint, k.local.flame, 0.5)) +
      // The hand behind the letter.
      k.fill(
        palm,
        k.lin(
          [110, 88],
          [142, 48],
          [
            [0, skin.lit],
            [0.5, skin.mid],
            [1, skin.shadow],
          ],
        ),
      ) +
      k.taper(knuckles, [0.8, 2, 0.8], skin.deep, 0.85) +
      // The letter: cream, gone amber near the fire, a black rim where it is burning.
      k.glow(42, 100, 40, k.local.flame, 0.6) +
      letter(
        k.fill(
          LETTER,
          k.lin(
            [-34, 14],
            [38, -20],
            [
              [0, k.mix(k.local.flame, paper.lit, 0.35)],
              [0.4, paper.glint],
              [0.75, paper.lit],
              [1, paper.mid],
            ],
          ),
        ) +
          k.clip(
            LETTER,
            k.fill(FLAP, paper.mid, 0.55) +
              k.taper("M-38 -26L3 5L38 -26", [2, 2.8, 2.8, 2], paper.deep, 0.85) +
              k.taper(CREASES, [2.2, 1.4], paper.shadow, 0.8) +
              k.soft(k.line(BURNT, k.local.rust, 13, 0.75), 2) +
              k.line(BURNT, "#24100C", 6.4),
          ) +
          k.line(BURNT, k.local.flameEdge, 2) +
          // The wax, alight from within.
          k.glow(SX, SY, 24, k.local.ember, 0.55) +
          k.fill(circle(SX + 1.4, SY + 2.4, 11.4), paper.deep, 0.6) +
          k.fill(
            SEAL,
            k.rad(
              [SX, SY],
              14,
              [
                [0, "#F2492C"],
                [0.55, "#C81F2A"],
                [1, k.local.wine],
              ],
              [SX - 3, SY - 3],
            ),
          ) +
          k.fill(SIGN, k.local.flame),
      ) +
      // Sleeve, cuff and thumb, in front.
      k.fill(
        sleeve,
        k.lin(
          [148, 80],
          [176, 6],
          [
            [0, cloth.lit],
            [0.35, cloth.mid],
            [1, cloth.shadow],
          ],
        ),
      ) +
      k.clip(
        sleeve,
        k.taper(
          "M150 66C168 52 186 36 208 12M142 50C158 38 172 24 188 6",
          [1.5, 5, 6],
          cloth.deep,
          0.8,
        ),
      ) +
      k.fill(
        cuff,
        k.lin(
          [146, 80],
          [134, 38],
          [
            [0, linen.glint],
            [0.5, linen.lit],
            [1, linen.shadow],
          ],
        ),
      ) +
      k.fill(
        thumb,
        k.lin(
          [112, 82],
          [126, 62],
          [
            [0, skin.glint],
            [0.5, skin.lit],
            [1, skin.mid],
          ],
        ),
      ) +
      k.taper("M104 80C112 80 122 75.6 137 74.6", [0.8, 2, 1.4], skin.shadow, 0.9) +
      k.fill(
        "M103.8 78.8C104 75.6 106.6 73.4 109.4 72.4C109.6 75.4 107.6 78.4 103.8 78.8Z",
        skin.glint,
      ) +
      // The flame on the letter, over everything.
      k.glow(44, 92, 34, k.local.flameEdge, 0.6) +
      k.fill(
        LICK,
        k.lin(
          [0, 54],
          [0, 122],
          [
            [0, k.local.ember],
            [0.4, k.local.flameEdge],
            [1, k.local.flame],
          ],
        ),
      ) +
      k.fill(
        LICK_IN,
        k.lin(
          [0, 74],
          [0, 116],
          [
            [0, k.local.flame],
            [0.6, k.local.flameCore],
            [1, k.local.flameCore],
          ],
        ),
      );

    return {
      picture,
      salience:
        k.focus(80, 98, 34, 30) +
        k.focus(44, 92, 28, 40, 0.9) +
        letter(k.mark(LETTER, 0.7, 2)) +
        k.mark(palm + thumb + cuff, 0.9, 1.6) +
        k.mark(sleeve, 0.35) +
        k.mark(mouth, 0.75, 3) +
        k.mark(FIRE, 0.65, 2) +
        k.mark(bowl + k.taperPath(legs, 6), 0.45, 2),
      direction:
        k.dir(floor, 1) +
        k.dir(bowl, 6) +
        k.dir(sleeve, -42) +
        k.dir(cuff, 60) +
        k.dir(palm, -28) +
        k.dir(thumb, -26) +
        k.dir(FIRE, 86) +
        letter(() => k.dir(LETTER, 4)) +
        k.dir(LICK, 88),
      crisp:
        letter(k.mark(LETTER) + k.mark(SEAL) + k.mark(SIGN)) +
        k.mark(thumb + palm) +
        k.mark(LICK_IN + FIRE_IN) +
        k.mark(cuff),
      specks: SPARKS.map(([x, y, r], i) =>
        k.fill(circle(x, y, r), i % 3 === 0 ? k.local.flameCore : k.local.flame),
      ).join(""),
    };
  },
};
