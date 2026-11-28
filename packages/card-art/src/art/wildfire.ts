import { circle, star4, type Pt } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const NIGHT = "#08060D";
const f1 = (v: number) => Math.round(v * 10) / 10;

// Sweeping night ridge of dry grass rising diagonally from left to right across full bleed (-44..204).
const ridgePts: ReadonlyArray<Pt> = [
  [-44, 176],
  [-8, 170],
  [28, 163],
  [66, 156],
  [104, 149],
  [142, 142],
  [176, 136],
  [204, 132],
];
const ridgeLine = (pts: ReadonlyArray<Pt>) =>
  "M" + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L");
const hillFull = `${ridgeLine(ridgePts)}L204 244L-44 244Z`;
const hillDraw = "M-12 170L28 163L66 156L104 149L142 142L172 136L172 244L-12 244Z";

// Organic wind-whipped racing fireline along the entire ridge crest (irregular fluid tongues leaning right).
const fireLineOuter =
  "M-42 178C-30 160 -18 148 -4 142C-8 152 -2 157 8 153" +
  "C18 139 28 122 41 114C37 128 40 137 49 138" +
  "C56 116 66 86 82 58C92 42 104 34 114 31C106 49 102 66 101 84" +
  "C108 82 114 77 120 71C114 91 108 110 105 128" +
  "C116 116 129 104 142 96C136 110 136 121 146 122" +
  "C158 112 172 103 186 98C180 112 184 121 204 124V142L-42 184Z";

// Tall sinuous hero tongue of flame (smooth S-curve fluid silhouette, NO geometric zigzag notches!).
const heroFlameOuter =
  "M46 160C47 132 56 102 70 76C80 57 94 40 112 31" +
  "C104 49 100 66 100 84C106 81 112 76 118 70" +
  "C113 91 108 113 105 138C103 149 95 157 82 160Z";
const heroFlameMid =
  "M54 159C57 136 65 110 77 86C85 70 94 56 104 46" +
  "C98 63 95 81 95 99C99 98 103 95 107 91" +
  "C102 109 98 127 95 145C92 154 85 159 74 160Z";
const heroFlameCore =
  "M63 158C66 141 72 120 81 101C86 90 91 81 96 74" +
  "C92 90 90 106 90 124C91 138 89 150 84 156C79 159 72 159 63 158Z";

// Secondary licking flame crest running along the left and right ridge.
const ridgeCore =
  "M-36 175C-16 163 10 151 32 138C30 148 35 154 48 154" +
  "C68 148 92 143 114 137C124 128 134 119 142 114C138 124 142 130 154 130" +
  "C168 123 182 117 202 115V138L-36 180Z";

// Organic, clumped, irregular wild dry grass tufts (varying heights, angles & gaps — never evenly spaced ribs!).
const grassTufts: ReadonlyArray<readonly [number, number, number, number, number]> = [
  // [baseX, baseY, tipDx, tipDy, width]
  // Left clump
  [4, 174, 15, -21, 2.2],
  [8, 174, 21, -27, 2.4],
  [12, 173, 12, -14, 1.8],
  [17, 172, 18, -19, 2.0],
  // Mid-left clump crossing the bright ridge fire
  [41, 167, 14, -18, 2.0],
  [45, 166, 22, -29, 2.5],
  [49, 165, 16, -22, 2.1],
  [54, 165, 11, -13, 1.7],
  // Right-of-hero clump
  [101, 156, 16, -21, 2.2],
  [106, 155, 24, -28, 2.4],
  [111, 154, 13, -15, 1.8],
  // Far-right clump
  [140, 148, 17, -22, 2.1],
  [145, 147, 21, -25, 2.3],
  [151, 146, 12, -14, 1.8],
  // Near-foreground dark wild hillside clumps
  [20, 204, 22, -26, 2.8],
  [26, 206, 28, -33, 3.0],
  [33, 207, 17, -20, 2.4],
  [118, 198, 24, -27, 2.8],
  [126, 200, 29, -34, 3.0],
  [135, 197, 18, -21, 2.3],
];

const grassPath = (blades: ReadonlyArray<readonly [number, number, number, number, number]>) =>
  blades
    .map(
      ([x, y, dx, dy]) =>
        `M${x} ${y}Q${f1(x + dx * 0.3)} ${f1(y + dy * 0.68)} ${f1(x + dx)} ${f1(y + dy)}`,
    )
    .join("");

// Wind-swept sparks carried sideways in a sweeping gale arc across the upper-right dark smoke.
const sparkSpecs: ReadonlyArray<readonly [number, number, number]> = [
  [112, 42, 2.1],
  [124, 34, 1.5],
  [134, 48, 2.3],
  [146, 36, 1.8],
  [158, 49, 1.4],
  [118, 60, 1.9],
  [131, 66, 1.5],
  [145, 59, 2.2],
  [162, 63, 1.5],
  [175, 52, 1.7],
  [109, 84, 1.5],
  [125, 86, 1.8],
  [139, 79, 2.0],
  [155, 82, 1.4],
  [170, 74, 1.6],
  [92, 44, 1.5],
  [142, 26, 1.3],
  [178, 38, 1.5],
];

/**
 * Wildfire: a wind-driven line of fire racing along a dark ridge of dry grass at night, one tall
 * tongue of flame rising as the focal accent, sparks carried sideways beneath billowing dark smoke.
 * On Veil, the flames burn with strange violet edges around a warm incandescent core.
 */
export const wildfire: ArtPiece = {
  focus: [24, 206],
  draw: (p) => {
    const hillDeep = p.mix(p.body, NIGHT, 0.58);
    const smokeDeep = p.mix(p.body, NIGHT, 0.66);

    const smokeLayer =
      p.scumble(118, 52, 64, 34, { color: smokeDeep, pressure: 0.72, angle: -24 }) +
      p.scumble(62, 74, 48, 26, { color: smokeDeep, pressure: 0.56, angle: -20 });

    const flameLayer =
      p.glow(84, 114, p.tiny ? 52 : 44, 0.56, p.accent) +
      p.pencil(fireLineOuter, { color: p.accent, pressure: 0.88, angle: -52 }) +
      p.pencil(heroFlameOuter, { color: p.accent, pressure: 0.96, angle: -56 }) +
      p.pencil(heroFlameMid, { color: p.light, pressure: 0.96, angle: -58 }) +
      p.pencil(ridgeCore, { color: p.light, pressure: 0.84, angle: -28 }) +
      p.pencil(heroFlameCore, { color: "#FFFFFF", pressure: 1, angle: -60 }) +
      p.k(heroFlameOuter);

    const hillLayer =
      p.dark(hillDraw, hillDeep) +
      p.pencil(hillDraw, {
        color: p.body,
        pressure: 0.58,
        angle: -10,
        fade: { top: 28 },
      }) +
      p.pencil(hillDraw, {
        color: p.accent,
        pressure: 0.42,
        angle: -10,
        fade: { top: 10 },
      }) +
      p.line(grassPath(grassTufts.slice(0, 14)), {
        color: NIGHT,
        weight: p.tiny ? 2.5 : 1.7,
        taper: "end",
      }) +
      (p.tiny
        ? ""
        : p.line(grassPath(grassTufts.slice(14)), {
            color: NIGHT,
            weight: 2.1,
            taper: "end",
          }));

    const sparksLayer = p.tiny
      ? p.pencil(circle(122, 46, 2.2) + circle(140, 56, 2.0) + circle(152, 72, 1.8), {
          color: p.light,
          pressure: 1,
        })
      : p.pencil(
          sparkSpecs
            .slice(0, 14)
            .map(([x, y, r]) => (r >= 2 ? star4(x, y, r * 1.4, 0.25) : circle(x, y, r * 0.85)))
            .join(""),
          { color: p.light, pressure: 1 },
        );

    return smokeLayer + flameLayer + hillLayer + sparksLayer;
  },
  reference: (k) => {
    const isVeil = k.scheme.pattern === "veil";
    const earth = k.tone(k.local.earth);
    const dryGrass = k.tone(k.local.dryLeaf);

    // Distinct colour tuning per suit:
    // - Ember: cool charcoal-soot billowing smoke behind blazing yellow-white/gold fire for strong contrast on red-orange!
    // - Veil: strange violet-edged occult flame with an incandescent warm gold-cream core!
    const smokeDark = isVeil ? "#0F061E" : "#14101A";
    const smokeMidTone = isVeil ? "#251244" : "#28202F";
    const smokeUnderlit = isVeil ? "#7E32BE" : "#A6361E";

    const flameOuter = isVeil ? "#6D28D9" : k.local.ember;
    const flameEdge = isVeil ? "#CA44C2" : k.local.flameEdge;
    const flameInner = isVeil ? "#FFA948" : k.local.flame;
    const flameHeart = "#FFFCE2";
    const ridgeRim = isVeil ? "#D678FF" : k.local.flame;

    const hillTop = k.mix(earth.shadow, k.suit.deep, 0.56);
    const hillBot = k.mix("#09070C", k.suit.deep, 0.45);

    // Billowing cumulus dark smoke puffs rolling diagonally up-right across the night sky.
    const smokeBillows =
      `<circle cx="14" cy="94" r="32" fill="${smokeMidTone}" opacity="0.86"/>` +
      `<circle cx="48" cy="76" r="36" fill="${smokeDark}" opacity="0.9"/>` +
      `<circle cx="88" cy="58" r="40" fill="${smokeDark}" opacity="0.92"/>` +
      `<circle cx="134" cy="40" r="42" fill="${smokeDark}" opacity="0.9"/>` +
      `<circle cx="176" cy="28" r="38" fill="${smokeMidTone}" opacity="0.86"/>` +
      `<circle cx="66" cy="96" r="24" fill="${smokeUnderlit}" opacity="0.52"/>` +
      `<circle cx="122" cy="74" r="28" fill="${smokeUnderlit}" opacity="0.5"/>` +
      `<circle cx="164" cy="64" r="26" fill="${smokeUnderlit}" opacity="0.46"/>`;

    // Wild clumped wind-bent grass silhouettes (no stiff twin-arc ribs!).
    const ridgeGrassDark = grassTufts
      .slice(0, 14)
      .map(([x, y, dx, dy, w]) =>
        k.taper(
          `M${x} ${y}Q${f1(x + dx * 0.3)} ${f1(y + dy * 0.68)} ${f1(x + dx)} ${f1(y + dy)}`,
          [w, w * 0.62, 0.32],
          hillBot,
          0.96,
        ),
      )
      .join("");
    const nearGrassDark = grassTufts
      .slice(14)
      .map(([x, y, dx, dy, w]) =>
        k.taper(
          `M${x} ${y}Q${f1(x + dx * 0.3)} ${f1(y + dy * 0.68)} ${f1(x + dx)} ${f1(y + dy)}`,
          [w, w * 0.65, 0.35],
          "#060409",
          0.92,
        ),
      )
      .join("");

    // Wind-stretched glowing spark dabs in `specks` streaming sideways across the smoke.
    const sparkPath = (pts: ReadonlyArray<readonly [number, number, number]>) =>
      pts
        .map(
          ([x, y, r]) =>
            `M${f1(x - r * 1.4)} ${f1(y + r * 0.45)}Q${x} ${f1(y - r * 0.35)} ${f1(x + r * 1.5)} ${f1(y - r * 0.55)}Q${x} ${f1(y + r * 0.5)} ${f1(x - r * 1.4)} ${f1(y + r * 0.45)}Z`,
        )
        .join("");
    const warmSparks = sparkPath(sparkSpecs.filter((_, i) => i % 3 !== 2));
    const accentSparks = sparkPath(sparkSpecs.filter((_, i) => i % 3 === 2));

    const smokeRegion = "M-44 0H204V116H-44Z";

    const picture =
      // 1. Moody night sky in the suit's hue family, lit from below by the advancing fireline.
      k.sky({
        horizon: 134,
        lift: isVeil ? 0.44 : 0.4,
        patches: 10,
        glow: { at: [84, 126], r: 96, color: k.suit.bright, strength: isVeil ? 0.62 : 0.5 },
      }) +
      // 2. Billowing cumulus dark smoke plumes sweeping diagonally up-right above the fire.
      k.soft(smokeBillows, 6.5) +
      // 3. Firelight glow into the smoke and night air.
      k.glow(84, 116, 56, flameEdge, isVeil ? 0.48 : 0.42) +
      k.glow(84, 124, 32, flameInner, 0.54) +
      // 4. Racing line of flames along the entire ridge crest (softly blended edges for painterly fire!).
      k.soft(k.fill(fireLineOuter, flameOuter, 0.84), 2.8) +
      k.soft(
        k.fill(
          fireLineOuter,
          k.lin(
            [78, 164],
            [112, 34],
            [
              [0, flameInner],
              [0.36, flameEdge],
              [0.78, flameOuter],
              [1, isVeil ? "#531EB8" : k.local.ember],
            ],
          ),
        ),
        1.1,
      ) +
      k.soft(
        k.fill(
          ridgeCore,
          k.lin(
            [74, 162],
            [92, 126],
            [
              [0, flameHeart],
              [0.5, flameInner],
              [1, flameEdge],
            ],
          ),
        ),
        1.0,
      ) +
      // 5. Tall wind-whipped fluid hero tongue of flame (smooth blended transitions, never a stencil!).
      k.soft(k.fill(heroFlameOuter, flameOuter, 0.78), 2.4) +
      k.soft(
        k.fill(
          heroFlameOuter,
          k.lin(
            [74, 156],
            [110, 32],
            [
              [0, flameEdge],
              [0.45, flameOuter],
              [1, isVeil ? "#4B19B0" : "#B82A18"],
            ],
          ),
        ),
        1.2,
      ) +
      k.soft(
        k.fill(
          heroFlameMid,
          k.lin(
            [74, 158],
            [102, 48],
            [
              [0, flameHeart],
              [0.42, flameInner],
              [0.82, flameEdge],
              [1, flameOuter],
            ],
          ),
        ),
        1.5,
      ) +
      k.soft(
        k.fill(
          heroFlameCore,
          k.lin(
            [76, 156],
            [96, 72],
            [
              [0, "#FFFFFF"],
              [0.48, flameHeart],
              [1, flameInner],
            ],
          ),
        ),
        1.4,
      ) +
      // 6. Dark foreground dry-grass ridge, backlit along its crest with wild clumped grass silhouettes!
      k.fill(
        hillFull,
        k.lin(
          [0, 134],
          [0, 240],
          [
            [0, hillTop],
            [0.24, hillBot],
            [1, "#060409"],
          ],
        ),
      ) +
      k.clip(
        hillFull,
        k.soft(k.line(ridgeLine(ridgePts), ridgeRim, 9, 0.78), 2.6) +
          k.soft(
            `<ellipse cx="78" cy="176" rx="58" ry="18" fill="${isVeil ? k.suit.mid : dryGrass.shadow}" opacity="0.34"/>`,
            6,
          ),
      ) +
      ridgeGrassDark +
      nearGrassDark;

    return {
      picture,
      salience:
        k.focus(84, 106, 36, 54, 1) +
        k.focus(80, 150, 74, 24, 0.86) +
        k.mark(heroFlameOuter, 0.94, 2.2) +
        k.mark(ridgeCore, 0.8, 1.8),
      direction:
        k.dir(smokeRegion, -22, 0.65) +
        k.dir(hillFull, -10, 0.8) +
        k.flow(
          [
            [68, 156],
            [78, 118],
            [92, 74],
            [112, 32],
          ],
          26,
        ) +
        k.flow(
          [
            [-28, 174],
            [30, 150],
            [80, 148],
            [144, 126],
            [196, 118],
          ],
          18,
        ),
      // No hard crisp on soft fire: let the gouache brushes lick organically!
      specks:
        k.fill(warmSparks, "#FFF8D4") + k.fill(accentSparks, isVeil ? "#E680FF" : k.local.flame),
    };
  },
};
