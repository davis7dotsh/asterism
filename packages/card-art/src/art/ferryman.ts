import { circle, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const NIGHT = "#07060F";

const HORIZON = 124;
/** The far landing: a small lit arch on the other shore, where the boat is bound. */
const [LX, LY] = [128, 108];
const arch = `M${LX - 6} ${HORIZON}V${LY}C${LX - 6} ${LY - 9} ${LX + 6} ${LY - 9} ${LX + 6} ${LY}V${HORIZON}Z`;
const farShore = (x0: number, x1: number) =>
  `M${x0} 112C10 108 44 118 78 116C96 115 104 109 ${LX} 105C150 108 166 116 ${x1} 110V${HORIZON + 1}H${x0}Z`;
// The river runs out between two walls of rock.
const leftCliff = (x0: number) =>
  `M${x0} -4H22C18 14 26 26 17 42C10 56 20 68 12 84C6 98 14 110 4 ${HORIZON + 2}H${x0}Z`;
const rightCliff = (x1: number) =>
  `M${x1} -4H158C164 16 154 30 163 48C171 62 160 76 168 92C174 104 166 114 176 ${HORIZON + 2}H${x1}Z`;

// --- The boat: long and narrow, both ends drawn up, the bow higher.
const hull =
  "M3 137C8 150 16 157 30 159L112 157C130 155 142 145 148 124C149 119 155 119 155 125C152 149 139 167 116 172C84 177 46 177 25 172C10 167 3 153 0 139Z";
const inside =
  "M10 151C40 147 104 146 142 140C136 151 126 156 112 157L30 159C22 158 15 156 10 151Z";
const gunwale = "M2 138C8 151 17 158 30 159.6L112 157.6C130 155.6 143 145 149.4 123.6";
const strake = "M8 156C20 167 44 169 72 168.6C104 168.4 128 164 143 148";

// --- The ferryman: hooded, leaning into the pole, the cloak dragged back a little by the way they make.
const cloak =
  "M57 55C47 57 43 67 43 77C37 86 33 104 31 124C30 140 27 151 22 160C40 166 64 166 80 160C78 142 79 122 76 104C75 95 73 88 70 83C74 78 75 70 72 65C69 58 63 54 57 55Z";
const hoodMouth = "M66 62C72 65 74 73 70 80C67 84 62 82 61 76C60 70 62 64 66 62Z";
const farSleeve = "M60 92C68 88 74 80 80 74L86 79C82 90 74 100 64 104Z";
const nearSleeve =
  "M48 88C54 82 62 84 66 90C70 96 72 101 77 104L74 112C71 120 64 126 57 125C58 116 50 104 48 88Z";
const folds = "M46 92C42 112 42 136 35 158M54 126C53 140 53 150 50 161M65 124C66 138 67 150 66 161";
const cloakFront = "M69.6 84C73 90 75.6 100 76 108C78 124 77.6 142 79.4 158";
const hoodFront = "M58 55.6C64 55 69.6 59.4 72 65.6C74 71 73 78 70 82.6";
const hem = "M24 158.6C42 164.6 62 164.8 79.6 158.6";
const farHand = circle(83.4, 75.6, 4.2);
const nearHand = "M72 104C75 101 80 102 81 106C81.6 110 78 113 74 112C71 111 70 107 72 104Z";

/** The pole, from above the hood down past the near side into the water behind. */
const pole = "M96.4 38L33 196";
const ring = "M18 197C18 192 48 192 48 197C48 201.6 18 201.6 18 197Z";

/** The passenger: one card, propped in the bow. */
const CARD = "M-6.4 -9H6.4V9H-6.4Z";
const PIP = "M0 -5L3.4 0L0 5L-3.4 0Z";

const STARS = starField([
  [36, 28, 1.6],
  [52, 40, 1.2],
  [112, 26, 1.4],
  [138, 50, 1.7],
  [116, 66, 1.2],
  [34, 76, 1.3],
  [146, 82, 1.1],
  [80, 22, 1.2],
]);

/** The light's road on the water: broken bars that widen as they come toward us. */
const ROAD: ReadonlyArray<readonly [x: number, y: number, half: number, w: number]> = [
  [128, 126.4, 8, 2],
  [125, 130, 6, 1.6],
  [134, 133.4, 9, 2],
  [128, 137.6, 5, 1.6],
  [164, 139, 6, 1.4],
  [159, 145, 11, 2],
  [168, 150.6, 5, 1.5],
  [154, 156, 14, 2.4],
  [162, 163.4, 7, 1.7],
  [147, 170, 11, 2.4],
  [158, 175, 6, 1.7],
  [136, 180.6, 19, 3],
  [106, 187, 8, 2],
  [142, 189.4, 9, 2.2],
  [122, 196, 15, 3],
  [152, 199, 6, 1.8],
  [100, 204, 7, 2],
  [134, 208, 20, 3.4],
  [112, 217, 12, 2.6],
];
const bar = ([x, y, half]: (typeof ROAD)[number]) =>
  `M${x - half} ${y + 0.6}C${x - half * 0.4} ${y - 1.2} ${x + half * 0.2} ${y + 1.2} ${x + half} ${y - 0.4}`;

/** The Ferryman: a hooded figure poling a narrow boat, one card aboard, toward a far gold light. */
export const ferryman: ArtPiece = {
  focus: [26, 208],
  draw: (p) => {
    const water = `M-14 ${HORIZON}H174V246H-14Z`;
    const card = (svg: string) => `<g transform="translate(110 144) rotate(12)">${svg}</g>`;
    return (
      p.stars(STARS) +
      p.glow(LX, LY + 4, 58, 0.6) +
      p.dark(leftCliff(-14) + rightCliff(174), p.mix(p.body, NIGHT, 0.4)) +
      p.pencil(leftCliff(-14), { color: p.accent, pressure: 0.2, angle: 80 }) +
      p.pencil(rightCliff(174), { color: p.accent, pressure: 0.24, angle: -82 }) +
      p.dark(farShore(-14, 174), p.mix(p.body, NIGHT, 0.2)) +
      p.f(farShore(-14, 174)) +
      p.pencil(arch, { color: p.light, pressure: 1, angle: 88 }) +
      p.dark(water, p.mix(p.body, NIGHT, 0.3)) +
      p.pencil(water, { color: p.accent, pressure: 0.34, angle: 1, fade: { top: 40 } }) +
      ROAD.map((r) => p.line(bar(r), { color: p.light, weight: "k", taper: "both" })).join("") +
      p.dark(inside, NIGHT) +
      p.dark(farSleeve, p.mix(p.body, p.ink, 0.1)) +
      p.m(farSleeve) +
      p.pencil(farHand, { color: p.ink, pressure: 1 }) +
      p.dark(cloak, p.mix(p.body, NIGHT, 0.35)) +
      p.pencil(cloak, {
        color: p.mix(p.accent, p.body, 0.25),
        pressure: 0.8,
        angle: 82,
        fade: { from: [82, 110], to: [34, 112] },
      }) +
      p.dark(hoodMouth, NIGHT) +
      p.h(folds) +
      p.k(cloak) +
      card(
        p.dark(CARD) +
          p.pencil(CARD, { color: p.ink, pressure: 0.9 }) +
          p.m(CARD) +
          p.pencil(PIP, { color: p.accent, pressure: 1 }),
      ) +
      p.dark(hull, p.mix(p.body, NIGHT, 0.3)) +
      p.pencil(hull, {
        color: p.accent,
        pressure: 0.72,
        angle: 4,
        fade: { from: [150, 130], to: [10, 172] },
      }) +
      p.k(hull) +
      p.f(strake) +
      p.line(pole, { color: p.ink, weight: p.tiny ? 4 : 2.8 }) +
      p.dark(nearSleeve, p.mix(p.body, NIGHT, 0.1)) +
      p.pencil(nearSleeve, { color: p.accent, pressure: 0.5, angle: 60 }) +
      p.m(nearSleeve) +
      p.pencil(nearHand, { color: p.ink, pressure: 1 }) +
      p.f(ring)
    );
  },
  reference: (k) => {
    const [x0, x1] = [k.view.x - 2, k.view.x + k.view.w + 2];
    const cloth = k.pale(k.mix(k.local.water, k.local.slate, 0.35), 0.5);
    const wood = k.tone(k.local.bark);
    const gold = k.tone(k.local.gold);
    const rock = k.tone(k.mix(k.local.slate, k.local.indigo, 0.35));
    const paper = k.tone(k.local.parchment);
    const skin = k.skin(k.mix(k.local.skin, k.local.bone, 0.45));
    const lamp = k.mix(k.local.gold, k.local.flame, 0.5);
    const water = `M${x0} ${HORIZON}H${x1}V244H${x0}Z`;
    const card = (content: string | (() => string)) => k.at(110, 143, 12, 1.05, content);
    const [cliffL, cliffR] = [leftCliff(x0), rightCliff(x1)];
    /** One lit edge of a dark form: the light comes only from the far landing. */
    const rim = (d: string, widths: ReadonlyArray<number>, o = 1) =>
      k.taper(d, widths, gold.glint, o);

    const picture =
      k.sky({
        horizon: HORIZON,
        lift: 0.36,
        glow: { at: [LX - 14, LY], r: 116, color: k.suit.bright, strength: 0.8 },
      }) +
      // Mist over the far water, pale enough for the cloak to stand against.
      k.at(
        80,
        HORIZON - 12,
        0,
        [1, 0.42],
        k.glow(0, 0, 112, k.mix(k.suit.haze, k.local.rose, 0.4), 0.55),
      ) +
      k.glow(LX, LY, 74, k.local.flameEdge, 0.6) +
      k.glow(LX, LY + 2, 44, k.local.flame, 0.9) +
      k.fill(
        farShore(x0, x1),
        k.lin(
          [x0, 0],
          [x1, 0],
          [
            [0, k.suit.dark],
            [0.62, k.mix(k.suit.mid, k.local.rust, 0.35)],
            [0.72, k.mix(k.suit.mid, k.local.rust, 0.5)],
            [1, k.suit.dark],
          ],
        ),
      ) +
      k.soft(k.line(arch, k.local.flameEdge, 3, 0.8), 1.2) +
      k.glow(LX, LY + 6, 26, k.local.flame, 0.8) +
      k.fill(
        arch,
        k.lin(
          [0, LY - 8],
          [0, HORIZON],
          [
            [0, k.local.flame],
            [1, k.local.flameCore],
          ],
        ),
      ) +
      // The gorge walls: dark, their inner edges catching the far light.
      [cliffL, cliffR]
        .map((d, i) =>
          k.fill(
            d,
            i === 0
              ? k.lin(
                  [-36, 0],
                  [22, 0],
                  [
                    [0, k.suit.deep],
                    [0.6, rock.deep],
                    [1, rock.shadow],
                  ],
                )
              : k.lin(
                  [158, 0],
                  [198, 0],
                  [
                    [0, k.mix(rock.mid, k.local.rust, 0.25)],
                    [0.4, rock.shadow],
                    [1, k.suit.deep],
                  ],
                ),
          ),
        )
        .join("") +
      // Still water, dark toward us, the sky's glow lying in it near the shore.
      k.fill(
        water,
        k.lin(
          [0, HORIZON],
          [0, 226],
          [
            [0, k.mix(k.suit.bright, k.local.rose, 0.25)],
            [0.2, k.mix(k.suit.mid, k.local.deepWater, 0.35)],
            [0.55, k.mix(k.suit.dark, k.local.deepWater, 0.3)],
            [1, k.suit.deep],
          ],
        ),
      ) +
      k.soft(
        k.fill(
          `M${LX - 9} ${HORIZON}H${LX + 9}C166 150 170 176 164 222H92C112 190 122 160 ${LX - 9} ${HORIZON}Z`,
          k.lin(
            [0, HORIZON],
            [0, 224],
            [
              [0, k.local.flame, 0.9],
              [0.4, k.local.dryLeaf, 0.6],
              [1, k.local.rust, 0.12],
            ],
          ),
        ),
        5,
      ) +
      // The boat's own shadow on the water.
      k.soft(
        k.fill(
          "M6 172C40 184 110 184 142 166C140 186 108 196 72 196C36 196 12 186 6 172Z",
          k.suit.deep,
          0.85,
        ),
        2.4,
      ) +
      ROAD.map((r, i) =>
        k.taper(
          bar(r),
          [0.5, r[3], r[3] * 0.8, 0.5],
          i < 4 ? k.local.flameCore : k.mix(lamp, k.local.dryLeaf, (i % 3) * 0.3),
        ),
      ).join("") +
      k.fill(
        inside,
        k.lin(
          [10, 0],
          [142, 0],
          [
            [0, wood.deep],
            [1, wood.mid],
          ],
        ),
      ) +
      // Far arm, behind the cloak.
      k.fill(farSleeve, k.shaded(cloth, [86, 80], [62, 96])) +
      k.fill(farHand, skin.lit) +
      k.fill(
        cloak,
        k.lin(
          [82, 100],
          [30, 112],
          [
            [0, k.mix(cloth.lit, k.local.flame, 0.22)],
            [0.22, cloth.mid],
            [0.6, cloth.shadow],
            [1, cloth.deep],
          ],
        ),
      ) +
      k.clip(
        cloak,
        k.taper(folds, [1.5, 5, 3.4], cloth.deep, 0.8) +
          k.taper(
            "M70 122C72 136 73 148 73 160M59 130C59.6 142 60 150 59 162M42 110C40 128 38 144 31 160",
            [0.6, 2.8, 1.8],
            cloth.lit,
            0.55,
          ) +
          k.taper(hem, [1.8, 3.6, 3.2], gold.mid),
      ) +
      // Nothing to be seen inside the hood.
      k.fill(hoodMouth, k.suit.deep) +
      rim(hoodFront, [0.8, 2.8, 1.8]) +
      rim(cloakFront, [1, 2.4, 1.6, 2.2], 0.9) +
      k.taper("M43.6 78C38 88 34 104 32 124", [0.8, 1.8, 0.6], k.suit.haze, 0.6) +
      // The passenger.
      k.glow(110, 142, 22, k.light, 0.35) +
      card(
        k.fill(
          CARD,
          k.lin(
            [7, -6],
            [-9, 9],
            [
              [0, paper.glint],
              [0.6, paper.lit],
              [1, paper.mid],
            ],
          ),
        ) + k.fill(PIP, k.local.crimson),
      ) +
      // The hull: dark wood, gilt along the gunwale and at the bow.
      k.fill(
        hull,
        k.lin(
          [154, 128],
          [16, 172],
          [
            [0, k.mix(wood.lit, k.local.flame, 0.25)],
            [0.3, wood.mid],
            [0.75, wood.shadow],
            [1, wood.deep],
          ],
        ),
      ) +
      k.clip(
        hull,
        k.taper(strake, [2, 4, 3], wood.deep, 0.85) +
          k.soft(k.line("M10 170C40 178 100 178 130 168", k.suit.deep, 6, 0.8), 1.5),
      ) +
      k.taper(gunwale, [1.4, 2.2, 2.4, 2.8], gold.lit) +
      k.taper("M106 158.4C128 156 143 146 150.4 122", [0.8, 2, 2.4], gold.glint) +
      k.fill(circle(152, 121.6, 4), gold.glint) +
      // Pole, near arm and hand.
      k.line(ring, k.suit.haze, 1.6, 0.8) +
      k.taper(pole, [2.4, 2.8, 2.8, 2.4], k.tone(k.local.wood).lit) +
      k.taper("M96.8 39L34 195", [0.8, 1.2, 0.8], gold.glint, 0.8) +
      k.soft(k.fill("M52 100C54 112 58 122 60 130L74 118Z", cloth.deep, 0.8), 2) +
      k.fill(
        nearSleeve,
        k.lin(
          [80, 98],
          [46, 104],
          [
            [0, k.mix(cloth.lit, k.local.flame, 0.3)],
            [0.5, k.mix(cloth.lit, cloth.mid, 0.5)],
            [1, cloth.mid],
          ],
        ),
      ) +
      k.fill("M77 104L74 112C71 120 64 126 57 125C62 121 66 112 70 103Z", cloth.deep, 0.9) +
      rim("M62 85.4C67 90 70 98 77 104", [0.6, 2, 1.2], 0.9) +
      k.fill(nearHand, skin.lit);

    const body = cloak + farSleeve + nearSleeve;
    const roadD = ROAD.map((r) => k.taperPath(bar(r), r[3] + 1)).join("");
    return {
      picture,
      salience:
        k.focus(66, 76, 30, 32) +
        k.focus(LX, LY + 6, 20, 24, 0.95) +
        k.mark(body, 0.6, 2) +
        k.mark(hull, 0.65, 2) +
        k.mark(k.taperPath(pole, 5), 0.8, 1) +
        k.mark(roadD, 0.6, 1) +
        card(k.mark(CARD, 0.95, 2)),
      direction:
        k.dir(water, 0) +
        k.dir(cliffL, 82) +
        k.dir(cliffR, 98) +
        k.dir(cloak, 86) +
        k.flow(
          [
            [48, 88],
            [62, 100],
            [76, 108],
          ],
          14,
        ) +
        k.flow(
          [
            [62, 98],
            [84, 77],
          ],
          12,
        ) +
        k.flow(
          [
            [4, 144],
            [24, 166],
            [72, 171],
            [116, 166],
            [140, 152],
            [151, 124],
          ],
          15,
        ) +
        k.flow(
          [
            [96, 38],
            [33, 196],
          ],
          5,
        ),
      crisp:
        k.mark(hull) +
        k.mark(cloak + farSleeve) +
        k.mark(arch) +
        card(k.mark(CARD)) +
        k.mark(k.taperPath(pole, 2.6)) +
        k.mark(nearHand + farHand),
      specks: k.fill(STARS, k.light),
    };
  },
};
