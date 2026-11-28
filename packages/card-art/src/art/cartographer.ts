import { circle, type Pt, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const CLOAK = "#7B3350";
const CLOAK_LIT = "#C8685A";
const CLOAK_DEEP = "#1E1238";
const PARCH = "#F1E2B8";
const PARCH_SHADE = "#B9A074";
const SEPIA = "#6B4426";
const WOOD = "#4A3044";
const NIGHT = "#2F3FA0";
const NIGHT_LIT = "#5E78D0";
const SKIN = "#E4BC98";
const FLAME = "#FFE9A8";
const FLAME_CORE = "#FFF8DC";
const INK = "#0A0920";

const TABLE = 136;

// --- The window behind: an arched light of night sky, barred.
const win = "M-6 124V60C-6 41 9 30 26 30C43 30 58 41 58 60V124Z";
const winBars = "M26 31V124M-6 80H58";
const sill = "M-12 124H64V130H-12Z";
const winHills = "M-6 124V110C6 102 18 106 28 112C38 106 50 108 58 114V124Z";
const winStars = starField([
  [6, 52, 1.5],
  [40, 46, 1.6],
  [8, 98, 1.4],
  [38, 62, 1.5],
  [16, 72, 1.3],
]);

// --- The map-maker: a hooded back bent over the table, turned toward the candle.
const body =
  "M12 137C10 110 23 86 48 74C52 58 68 47 86 50C100 52 110 62 111 76C120 84 129 98 133 116L138 137Z";
const backEdge = "M12 137C10 110 23 86 48 74C52 58 68 47 86 50";
const hood =
  "M48 76C50 58 68 46 86 50C101 53 111 64 110 79C109 91 102 100 92 106C76 102 58 94 48 76Z";
const hoodRim = "M88 51C101 54 111 65 110 79C109 91 103 99 93 105";
const hoodHollow =
  "M92 58C102 62 107 72 105 84C103 94 98 101 92 105C87 97 85 85 86 73C87 66 89 61 92 58Z";
const profile =
  "M93 66C98 67 101 71 102 76L106.5 82L102.5 84.5C103 89 100 94 95 97C91 90 90 76 93 66Z";
const profileLit =
  "M96.5 68C99.5 70 101 73 102 76L106.5 82L102.5 84.5C102.6 87 102 90 100 92.5C99 85 98 76 96.5 68Z";
const beard =
  "M95.6 90.5C98.5 90.5 101.5 89.5 103.2 88C104.6 94 103.6 103 99.6 112.5C96.4 106 94.6 98 95.6 90.5Z";
const eye = "M97.4 74.4C99.4 73.8 101 74.6 101.8 76C100 77.2 98.4 76.8 97.4 74.4Z";
const foldsBack = "M30 134C30 114 38 96 52 84M52 136C52 120 58 106 68 98";
const armDraw =
  "M94 100C108 96 122 106 128 122L134 149C128 155 118 156 111 152C107 141 100 131 86 124Z";
const armDrawLit =
  "M94 100C108 96 122 106 128 122L134 149C130 152 127 153 124 153C122 138 116 120 100 106Z";
const armRest = "M30 126C38 116 52 118 58 128L65 150C59 156 49 157 42 153Z";
const handDraw =
  "M112 150C116 146.5 125 147.5 128 152C129 157 124 162.5 118 162.5C113.5 161.5 110.5 156 112 150Z";
const handRest = "M55 150C60 147.5 68 149.5 69.5 154C68.5 158.5 62 160.5 56.5 158.5Z";
const pen = "M104 167.5L140 140.5";
const penKnob = circle(140.6, 140, 2.4);

// --- The table, and the chart unrolled across it.
const map = "M20 148H126L138 190Q70 193.5 2 188Z";
const rollL = "M18 147L-1 189";
const rollR = "M129 147L142 191";
const land1 =
  "M32 153C44 151 56 154 62 158C69 162 64 167 54 169C46 172 38 171 30 174C22 176 17 172 21 166C24 160 24 155 32 153Z";
const land2 =
  "M82 174C92 170 106 172 116 176C126 180 124 186 112 187C100 188.5 88 187 81 182.5C77 179 78 176 82 174Z";
const isle = "M62 177C66 175 71 176 72 179C71 182 66 183 62 181.5C60 180 60 178 62 177Z";
const coast = land1 + land2 + isle;
const chartStars: ReadonlyArray<Pt> = [
  [76, 154],
  [90, 160],
  [103, 154],
  [116, 162],
  [104, 167],
];
const chartLine = `M${chartStars.map(([x, y]) => `${x} ${y}`).join("L")}`;
const rhumb = "M26 182L58 164M70 160L118 151";
const dividerA = "M15 181L45 174";
const dividerB = "M15 181L47 184.5";
const dividers = dividerA + dividerB;
const dividerKnob = circle(14.5, 181, 3);

// --- The candle that lights it all, and the inkwell.
const candle = "M147 110H157V141H147Z";
const candleDish = "M139 140.5H165L160.5 146H143.5Z";
const flame = "M152 90C156.5 97 156.8 103.5 152 106.5C147.2 103.5 147.5 97 152 90Z";
const flameCore = "M152 97.5C154 100.5 154 103.5 152 105C150 103.5 150 100.5 152 97.5Z";
const inkwell = "M150 171C150 166.5 153.5 164 158 164C162.5 164 166 166.5 166 171L167 183H149Z";
const inkRim = "M151.5 165.5a6.5 2.4 0 1 0 13 0a6.5 2.4 0 1 0 -13 0Z";
const inkPool = "M153.5 165.5a4.5 1.5 0 1 0 9 0a4.5 1.5 0 1 0 -9 0Z";

/** The Cartographer: a hooded map-maker charting stars and coasts with a gold pen, by one candle. */
export const cartographer: ArtPiece = {
  focus: [38, 190],
  draw: (p) => {
    const brass = (d: string, angle: number) =>
      p.dark(d, INK) + p.pencil(d, { color: p.accent, pressure: p.tiny ? 0.95 : 0.85, angle });
    return (
      // The window: night blue behind its bars.
      p.dark(win, INK) +
      p.pencil(win, {
        color: NIGHT,
        pressure: p.tiny ? 0.9 : 0.8,
        angle: 84,
        over: { color: NIGHT_LIT, pressure: 0.5, fade: { from: [26, 124], to: [26, 60] } },
      }) +
      p.stars(winStars) +
      p.line(winBars, { color: INK, weight: p.tiny ? 2.2 : 1.8, pressed: false }) +
      p.line(win, { color: p.light, weight: p.tiny ? 1.2 : "f", opacity: 0.6 }) +
      // The candle's light on the wall.
      p.glow(152, 100, p.tiny ? 34 : 30, 0.6, p.light) +
      // The table.
      p.pencil(`M-30 ${TABLE}H190V226H-30Z`, {
        color: WOOD,
        pressure: 0.5,
        angle: 3,
        fade: { from: [120, TABLE], to: [80, 226] },
      }) +
      p.line(`M-30 ${TABLE}H190`, { color: WOOD, weight: p.tiny ? 1.6 : "m" }) +
      // The map-maker.
      p.dark(body, CLOAK_DEEP) +
      p.pencil(body, {
        color: CLOAK,
        pressure: p.tiny ? 0.9 : 0.78,
        angle: 68,
        over: { color: CLOAK_LIT, pressure: 0.6, fade: { from: [132, 100], to: [84, 110] } },
      }) +
      (p.tiny
        ? ""
        : p.line(foldsBack, { color: CLOAK_DEEP, weight: 1.6, opacity: 0.7, taper: "both" })) +
      p.k(body) +
      p.pencil(hood, {
        color: CLOAK,
        pressure: 0.86,
        angle: 40,
        over: { color: CLOAK_LIT, pressure: 0.7, fade: { from: [110, 78], to: [84, 72] } },
      }) +
      p.dark(hoodHollow, INK) +
      p.pencil(profile, { color: SKIN, pressure: 0.95, angle: 70 }) +
      p.pencil(beard, { color: "#D8D6DE", pressure: 0.95, angle: 76 }) +
      p.x(hoodRim) +
      p.k(hood) +
      // The chart: the lightest thing on the table.
      p.dark(map, INK) +
      p.pencil(map, {
        color: PARCH,
        pressure: 1,
        angle: 3,
        over: { color: PARCH_SHADE, pressure: 0.5, fade: { from: [2, 180], to: [60, 170] } },
      }) +
      (p.tiny
        ? ""
        : p.pencil(coast, { color: PARCH_SHADE, pressure: 0.7, angle: 30 }) +
          p.line(coast, { color: SEPIA, weight: 0.9 }) +
          p.line(rhumb, { color: SEPIA, weight: 0.6, opacity: 0.7, dash: "2.4 2" }) +
          p.line(chartLine, { color: SEPIA, weight: 0.7 })) +
      p.pencil(chartStars.map(([x, y]) => star4(x, y, p.tiny ? 3 : 2.4, 0.3)).join(""), {
        color: p.tiny ? SEPIA : "#B8862A",
        pressure: 1,
      }) +
      p.line(rollL, { color: INK, weight: p.tiny ? 9 : 8.5, pressed: false }) +
      p.line(rollL, { color: PARCH_SHADE, weight: 6.5, pressed: false }) +
      p.line(rollR, { color: INK, weight: p.tiny ? 9 : 8.5, pressed: false }) +
      p.line(rollR, { color: PARCH, weight: 6.5, pressed: false }) +
      p.k(map) +
      (p.tiny ? "" : p.line(dividers, { color: INK, weight: 2.6, pressed: false })) +
      p.line(dividers, { color: p.accent, weight: p.tiny ? 1.6 : 1.3, pressed: false }) +
      (p.tiny ? "" : p.pencil(dividerKnob, { color: p.accent, pressure: 1 })) +
      // The arms, the hands and the gold pen.
      p.dark(armRest + armDraw, CLOAK_DEEP) +
      p.pencil(armRest, { color: CLOAK, pressure: 0.8, angle: 62 }) +
      p.pencil(armDraw, {
        color: CLOAK,
        pressure: 0.8,
        angle: 64,
        over: { color: CLOAK_LIT, pressure: 0.75, fade: { from: [128, 120], to: [100, 132] } },
      }) +
      p.k(armRest) +
      p.k(armDraw) +
      p.dark(handRest + handDraw, INK) +
      p.pencil(handRest + handDraw, { color: SKIN, pressure: 0.95, angle: 10 }) +
      p.line(handRest + handDraw, { color: p.ink, weight: p.tiny ? 1.2 : "f" }) +
      p.line(pen, { color: INK, weight: p.tiny ? 3.4 : 3, pressed: false }) +
      p.line(pen, { color: p.accent, weight: p.tiny ? 2 : 1.7, pressed: false }) +
      p.pencil(penKnob, { color: p.light, pressure: 1 }) +
      // The candle and the inkwell.
      brass(candleDish, 3) +
      p.dark(candle, INK) +
      p.pencil(candle, { color: "#EFE3C6", pressure: 0.95, angle: 88 }) +
      p.x(candle) +
      p.pencil(flame, { color: FLAME, pressure: 1 }) +
      (p.tiny ? "" : p.pencil(flameCore, { color: FLAME_CORE, pressure: 1 })) +
      p.dark(inkwell, "#141440") +
      p.pencil(inkwell, { color: NIGHT, pressure: 0.6, angle: 80 }) +
      p.line(inkwell, { color: p.ink, weight: p.tiny ? 1.2 : "f" }) +
      brass(inkRim, 2)
    );
  },
  // Values first: the chart is the lightest shape, a wide warm band under the figure; the cloak is
  // a dark, lit warm where it faces the candle and edged cool where its back meets the window;
  // the window is a mid blue, the wall and the table the deep darks.
  reference: (k) => {
    const [vx, vw] = [k.view.x, k.view.w];
    const cloak = k.tone(k.mix(k.local.wine, k.local.crimson, 0.55));
    const paper = k.tone(k.local.parchment);
    const wood = k.tone(k.local.darkWood);
    const brass = k.tone(k.local.brass);
    const gold = k.tone(k.local.gold);
    const wax = k.tone(k.local.wax);
    const skin = k.skin();
    const stone = k.tone(k.local.slate);
    const candleLit = k.mix(cloak.lit, k.local.flameEdge, 0.38);
    const moonRim = k.mix(k.local.azure, k.local.ice, 0.45);
    const sepia = k.mix(k.local.darkWood, k.local.rust, 0.35);
    const landWash = k.mix(paper.lit, k.local.dryLeaf, 0.42);
    const seaWash = k.mix(paper.lit, k.local.azure, 0.3);
    const night = k.mix(k.suit.deep, k.local.ink, 0.4);
    const table = `M${vx} ${TABLE}H${vx + vw}V240H${vx}Z`;
    const roll = (d: string, lit: string, shade: string) =>
      k.soft(`<g transform="translate(-1.5 2.5)">${k.taper(d, [8, 11], wood.deep, 0.8)}</g>`, 1.4) +
      k.taper(d, [7, 10], shade) +
      `<g transform="translate(1.2 -0.6)">${k.taper(d, [3, 4.4], lit)}</g>`;

    const picture =
      // The wall: dark, warmed round the candle.
      k.sky({
        horizon: TABLE,
        lift: 0.3,
        glow: { at: [150, 98], r: 100, color: k.suit.bright, strength: 0.6 },
      }) +
      k.glow(152, 98, 26, k.local.flame, 0.5) +
      // The window: the night is lighter than the room.
      k.line(win, k.mix(stone.mid, k.suit.mid, 0.4), 7) +
      k.fill(
        win,
        k.lin(
          [0, 30],
          [0, 124],
          [
            [0, k.mix(k.local.indigo, k.local.azure, 0.35)],
            [0.6, k.mix(k.local.azure, k.suit.haze, 0.3)],
            [1, k.mix(k.suit.haze, k.local.ice, 0.3)],
          ],
        ),
      ) +
      k.fill(winHills, k.mix(k.suit.dark, k.local.deepWater, 0.3)) +
      k.line(winBars, k.mix(k.suit.deep, wood.deep, 0.4), 3.2) +
      k.fill(sill, k.mix(stone.mid, k.suit.mid, 0.3)) +
      // The table: dark wood, lit in a pool before the candle.
      k.fill(
        table,
        k.lin(
          [0, TABLE],
          [0, 240],
          [
            [0, k.mix(wood.mid, k.suit.mid, 0.3)],
            [0.5, k.mix(wood.shadow, k.suit.dark, 0.5)],
            [1, k.suit.deep],
          ],
        ),
      ) +
      k.clip(
        table,
        k.soft(
          `<ellipse cx="150" cy="150" rx="46" ry="14" fill="${k.mix(wood.lit, k.local.wood, 0.5)}" opacity="0.9"/>`,
          6,
        ),
      ) +
      // The cloak.
      k.fill(
        body,
        k.lin(
          [134, 96],
          [22, 120],
          [
            [0, candleLit],
            [0.28, cloak.lit],
            [0.55, cloak.mid],
            [1, cloak.shadow],
          ],
        ),
      ) +
      k.clip(
        body,
        k.soft(k.taper("M30 136C30 114 38 96 52 84", [6, 3], cloak.deep, 0.7), 1.6) +
          k.soft(k.taper("M56 137C56 120 62 106 72 99", [5, 2.5], cloak.deep, 0.6), 1.6) +
          // Night from the window along the back.
          k.soft(k.line(backEdge, moonRim, 3, 0.45), 1.5) +
          // The hood's shadow on the shoulders.
          k.soft(k.fill("M50 80C58 96 76 104 92 107C84 114 64 110 52 98Z", cloak.deep, 0.65), 2),
      ) +
      k.fill(
        hood,
        k.lin(
          [110, 76],
          [52, 70],
          [
            [0, candleLit],
            [0.3, cloak.lit],
            [0.62, cloak.mid],
            [1, cloak.shadow],
          ],
        ),
      ) +
      k.clip(hood, k.soft(k.line("M48 76C50 58 68 46 86 50", moonRim, 3, 0.45), 1.5)) +
      k.fill(hoodHollow, night) +
      k.fill(profile, k.mix(skin.mid, skin.shadow, 0.4)) +
      k.fill(profileLit, k.mix(skin.lit, k.local.flame, 0.2)) +
      k.fill(eye, skin.deep) +
      k.taper(hoodRim, [1.6, 2.6, 2.2, 1.4], k.mix(gold.lit, k.local.flame, 0.4)) +
      // A grey beard, catching the candle.
      k.fill(
        beard,
        k.lin(
          [104, 90],
          [96, 110],
          [
            [0, k.mix(k.local.silver, k.local.flameCore, 0.3)],
            [0.5, k.mix(k.local.silver, k.local.ash, 0.4)],
            [1, k.mix(k.local.ash, k.suit.mid, 0.5)],
          ],
        ),
      ) +
      // The chart, brightest toward the candle.
      k.soft(`<g transform="translate(-2 3)">${k.fill(map, wood.deep, 0.8)}</g>`, 2) +
      k.fill(
        map,
        k.lin(
          [134, 150],
          [4, 186],
          [
            [0, k.mix(paper.glint, "#FFFFFF", 0.3)],
            [0.4, paper.glint],
            [0.75, paper.lit],
            [1, k.mix(paper.lit, paper.mid, 0.6)],
          ],
        ),
      ) +
      k.clip(
        map,
        k.fill("M66 148H126L138 190L60 192Z", seaWash, 0.35) +
          k.fill(coast, landWash) +
          k.line(coast, sepia, 1.4, 0.85) +
          k.line(rhumb, sepia, 1.3, 0.5) +
          k.line(chartLine, k.mix(sepia, k.local.saffron, 0.4), 1.3, 0.8) +
          // The arms' shadows, thrown away from the candle.
          k.soft(
            `<g transform="translate(-9 5)">${k.fill(armDraw + handDraw, sepia, 0.5)}</g>` +
              `<g transform="translate(-7 4)">${k.fill(armRest + handRest, sepia, 0.55)}</g>`,
            2.6,
          ),
      ) +
      chartStars
        .map(([x, y]) => k.fill(star4(x, y, 3.2, 0.34), k.mix(k.local.saffron, k.local.rust, 0.3)))
        .join("") +
      roll(rollL, paper.lit, k.mix(paper.mid, paper.shadow, 0.4)) +
      roll(rollR, k.mix(paper.glint, "#FFFFFF", 0.4), paper.lit) +
      // The dividers, lying on the chart.
      k.soft(`<g transform="translate(-1 1.6)">${k.line(dividers, sepia, 3.4, 0.7)}</g>`, 0.9) +
      k.taper(dividerA, [3.2, 2.6, 1], k.mix(brass.mid, brass.shadow, 0.4)) +
      k.taper(dividerB, [3.2, 2.6, 1], brass.mid) +
      k.fill(dividerKnob, brass.lit) +
      // The arms.
      k.fill(armRest, k.shaded(cloak, [60, 122], [34, 150])) +
      k.clip(
        body,
        k.soft(`<g transform="translate(-6 3)">${k.fill(armDraw, cloak.deep, 0.7)}</g>`, 2.4),
      ) +
      k.fill(armDraw, k.mix(cloak.mid, cloak.shadow, 0.4)) +
      k.fill(
        armDrawLit,
        k.lin(
          [128, 110],
          [102, 140],
          [
            [0, candleLit],
            [0.6, cloak.lit],
            [1, cloak.mid],
          ],
        ),
      ) +
      k.fill(handRest, k.shaded(skin, [68, 150], [56, 159])) +
      k.fill(handDraw, k.shaded(skin, [127, 149], [112, 161])) +
      // The gold pen.
      k.taper(pen, [0.9, 2.4, 2.6, 3], gold.lit) +
      k.taper("M118 157L139 141.3", [1, 1.2, 1], gold.glint) +
      k.fill(penKnob, gold.glint) +
      // The candle.
      k.fill(candleDish, k.shaded(brass, [165, 140], [139, 146])) +
      k.fill(
        candle,
        k.lin(
          [147, 0],
          [157, 0],
          [
            [0, wax.mid],
            [0.6, wax.lit],
            [1, wax.glint],
          ],
        ),
      ) +
      k.clip(candle, k.glow(152, 108, 12, k.local.flame, 0.7)) +
      k.soft(k.fill(flame, k.local.flameEdge, 0.7), 2) +
      k.fill(
        flame,
        k.rad(
          [152, 100],
          12,
          [
            [0, k.local.flameCore],
            [0.5, k.local.flame],
            [1, k.local.flameEdge],
          ],
          [152, 103],
        ),
      ) +
      k.fill(flameCore, k.local.flameCore) +
      // The inkwell: dark glass, a brass lip.
      k.soft(
        `<ellipse cx="154" cy="184" rx="13" ry="3.5" fill="${k.suit.deep}" opacity="0.8"/>`,
        1.6,
      ) +
      k.fill(
        inkwell,
        k.lin(
          [149, 0],
          [167, 0],
          [
            [0, k.mix(k.suit.dark, k.local.indigo, 0.3)],
            [0.6, k.mix(k.local.indigo, k.local.azure, 0.4)],
            [1, k.suit.mid],
          ],
        ),
      ) +
      k.fill(inkRim, brass.lit) +
      k.fill(inkPool, night);

    return {
      picture,
      salience:
        k.focus(108, 160, 46, 26) +
        k.focus(96, 80, 26, 30, 0.9) +
        k.mark(map, 0.7, 1) +
        k.mark(body, 0.5, 1) +
        k.focus(152, 104, 14, 22, 0.85) +
        k.mark(inkwell, 0.7, 1.5) +
        k.mark(k.taperPath(dividerA, 3) + k.taperPath(dividerB, 3), 0.85, 1.2) +
        k.mark(win, 0.35),
      direction:
        k.dir(table, 2) +
        k.dir(map, 3) +
        k.dir(win, 86, 0.7) +
        k.dir(body, 62) +
        k.flow(
          [
            [18, 134],
            [22, 104],
            [46, 78],
            [70, 52],
          ],
          16,
        ) +
        k.dir(hood, 30) +
        k.flow(
          [
            [96, 102],
            [122, 116],
            [130, 148],
          ],
          14,
        ) +
        k.dir(candle, 88) +
        k.dir(k.taperPath(rollL, 10), -66) +
        k.dir(k.taperPath(rollR, 10), 74),
      crisp:
        k.mark(map) +
        k.mark(profile) +
        k.mark(beard) +
        k.mark(k.taperPath(pen, 2.6)) +
        k.mark(flameCore) +
        k.mark(handDraw) +
        k.mark(candle),
      specks: k.fill(winStars, "#F4F6FF"),
    };
  },
};
