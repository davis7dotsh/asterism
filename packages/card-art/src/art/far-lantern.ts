import { circle, starField, type Pt } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const NIGHT = "#07060D";
const f1 = (v: number) => Math.round(v * 10) / 10;

// Vast, almost completely flat nocturnal plain horizon at y = 122 across full bleed (-44..204).
const horizonY = 122;
const horizonPts: ReadonlyArray<Pt> = [
  [-44, 122],
  [8, 121.2],
  [58, 122.4],
  [112, 121.5],
  [162, 122.2],
  [204, 121.6],
];
const hLine = (pts: ReadonlyArray<Pt>) => "M" + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L");
const plainFull = `${hLine(horizonPts)}L204 244L-44 244Z`;
const plainDraw = "M-12 122L58 122.4L112 121.5L172 122L172 244L-12 244Z";

// Tall lonely lantern pole standing far out on the dark plain (slightly left of center for stillness).
const poleX = 71;
const poleFootY = 132;
const poleTopY = 67;
const poleD = `M${poleX - 1.3} ${poleTopY}H${poleX + 1.3}L${poleX + 1.8} ${poleFootY}H${poleX - 1.8}Z`;
const bracketD = `M${poleX + 0.5} ${poleTopY + 5}H${poleX + 11}M${poleX + 1} ${poleTopY + 12}L${poleX + 7} ${poleTopY + 5.2}`;
const lx = poleX + 10;
const ly = poleTopY + 13.5;

// Small hanging lantern: iron cap, glowing glass pane, bottom finial.
const lanternCap = `M${lx - 4.8} ${ly - 4.2}L${lx} ${ly - 8.2}L${lx + 4.8} ${ly - 4.2}Z`;
const lanternGlass = `M${lx - 3.6} ${ly - 4.2}H${lx + 3.6}L${lx + 2.8} ${ly + 3.8}H${lx - 2.8}Z`;
const lanternCore = `M${lx - 2.1} ${ly - 2.6}H${lx + 2.1}L${lx + 1.6} ${ly + 2.5}H${lx - 1.6}Z`;
const lanternBase = `M${lx - 3.6} ${ly + 3.8}H${lx + 3.6}L${lx} ${ly + 6.0}Z`;

/** The near lantern is drawn at 1 and set this much larger about its foot, so it still reads on the mat. */
const NEAR = 1.5;
const [NX, NY] = [f1(poleX * (1 - NEAR)), f1(poleFootY * (1 - NEAR))];
/** Where its light hangs once placed. */
const [LX, LY] = [f1(NX + lx * NEAR), f1(NY + ly * NEAR)];

// Second, much fainter lantern even further away near the right horizon.
const farPoleX = 130;
const farPoleFootY = 123.5;
const farPoleTopY = 104.5;
const farPoleD = `M${farPoleX} ${farPoleTopY}V${farPoleFootY}M${farPoleX} ${farPoleTopY + 2}H${farPoleX + 3.2}`;
const farLx = farPoleX + 3;
const farLy = farPoleTopY + 4.6;

// Organic, unevenly spaced shimmering reflection bands stretching across the dark wet plain toward the viewer.
const reflBars: ReadonlyArray<readonly [number, number, number, number]> = [
  // [cx, y, halfW, thickness]
  [LX + 0.4, 134, 4.0, 1.8],
  [LX - 0.6, 138.5, 6.2, 2.0],
  [LX + 1.5, 144.5, 5.4, 2.1],
  [LX - 1.2, 149.5, 9.2, 2.6],
  [LX + 0.8, 157, 8.0, 2.6],
  [LX - 1.8, 163, 12.6, 3.1],
  [LX + 2.2, 171.5, 11.2, 3.0],
  [LX - 1.2, 179, 15.8, 3.5],
  [LX + 1.6, 188.5, 14.0, 3.4],
  [LX - 2.0, 196.5, 19.2, 4.0],
  [LX + 1.2, 207, 17.5, 3.8],
  [LX - 0.5, 217, 22.4, 4.2],
];

const reflPathShape =
  `M${LX - 3} 131C${LX - 6} 152 ${LX - 14} 178 ${LX - 26} 226` +
  `H${LX + 26}C${LX + 14} 178 ${LX + 6} 152 ${LX + 3} 131Z`;

// Second tiny warm reflection whisper below the distant lantern.
const farReflBars: ReadonlyArray<readonly [number, number, number, number]> = [
  [farLx, 126.5, 2.4, 1.3],
  [farLx - 0.6, 131.5, 3.4, 1.4],
  [farLx + 0.5, 137.5, 4.2, 1.5],
];

/**
 * Far Lantern: a small warm lantern on a tall lonely pole far across a dark empty plain, its light
 * drawing a long reflected path toward the viewer, with a second faint lantern even further off.
 */
export const farLantern: ArtPiece = {
  focus: [24, 206],
  draw: (p) => {
    const plainDeep = p.mix(p.body, NIGHT, 0.56);

    const stars = starField([
      [18, 34, 1.2],
      [44, 48, 1.0],
      [108, 30, 1.3],
      [142, 46, 1.1],
      [26, 76, 1.0],
      [136, 74, 1.0],
    ]);

    const skyHaze = p.scumble(80, 114, 72, 16, {
      color: p.accent,
      pressure: 0.24,
      angle: 1,
    });

    const plainLayer =
      p.dark(plainDraw, plainDeep) +
      p.pencil(plainDraw, {
        color: p.body,
        pressure: 0.55,
        angle: 2,
        fade: { top: 44 },
      }) +
      p.line("M-12 122H172", {
        color: p.light,
        weight: p.tiny ? 1.5 : 0.9,
        opacity: 0.44,
      });

    const reflD = reflBars
      .filter((_, i) => !p.tiny || i % 2 === 0)
      .map(([cx, y, hw]) => `M${f1(cx - hw)} ${y}H${f1(cx + hw)}`)
      .join("");
    const reflLayer =
      p.scumble(LX, 174, 18, 42, { color: p.accent, pressure: 0.36, angle: 1 }) +
      p.line(reflD, {
        color: p.light,
        weight: p.tiny ? 3.2 : 2.1,
        opacity: 0.88,
        taper: "both",
      }) +
      (p.tiny
        ? ""
        : p.line(
            reflBars
              .slice(1, 9)
              .map(([cx, y, hw]) => `M${f1(cx - hw * 0.45)} ${y}H${f1(cx + hw * 0.45)}`)
              .join(""),
            { color: "#FFFFFF", weight: 1.2, opacity: 0.85, taper: "both" },
          ));

    const farLayer =
      p.glow(farLx, farLy, p.tiny ? 12 : 11, 0.42, p.light) +
      p.line(farPoleD, { color: p.ink, weight: p.tiny ? 1.5 : 1.0, opacity: 0.72 }) +
      p.pencil(circle(farLx, farLy, p.tiny ? 2.2 : 1.8), { color: p.light, pressure: 1 }) +
      (p.tiny
        ? ""
        : p.line(farReflBars.map(([cx, y, hw]) => `M${f1(cx - hw)} ${y}H${f1(cx + hw)}`).join(""), {
            color: p.light,
            weight: 1.1,
            opacity: 0.48,
            taper: "both",
          }));

    const mainLantern =
      p.glow(LX, LY, p.tiny ? 40 : 38, 0.72, p.light) +
      `<g transform="translate(${NX} ${NY}) scale(${NEAR})">` +
      p.dark(poleD, NIGHT) +
      p.line(`M${poleX} ${poleTopY}V${poleFootY}`, {
        color: p.ink,
        weight: p.tiny ? 2.8 : 2.0,
      }) +
      p.line(bracketD, { color: p.ink, weight: p.tiny ? 2.0 : 1.4 }) +
      p.dark(lanternCap + lanternBase, NIGHT) +
      p.pencil(lanternGlass, { color: p.light, pressure: 1, angle: 88 }) +
      p.pencil(lanternCore, { color: "#FFFFFF", pressure: 1 }) +
      p.m(lanternCap + lanternGlass + lanternBase) +
      "</g>";

    return p.stars(stars) + skyHaze + plainLayer + reflLayer + farLayer + mainLantern;
  },
  reference: (k) => {
    const near = (content: string | (() => string)) => k.at(NX, NY, 0, NEAR, content);
    const earth = k.tone(k.local.earth);
    const iron = k.tone(k.local.iron);
    const wood = k.tone(k.local.darkWood);
    const warmAmber = k.local.flame;
    const warmEdge = k.local.flameEdge;
    const warmCore = "#FFFCE4";

    const plainTop = k.mix(k.suit.dark, earth.shadow, 0.34);
    const plainMid = k.mix(k.suit.deep, earth.deep, 0.42);
    const plainBot = k.mix("#06050B", k.suit.deep, 0.52);

    // Calm drifting night cloud bands in the vast upper sky (pure suit hue family!).
    const skyClouds =
      `<ellipse cx="26" cy="48" rx="68" ry="12" fill="${k.suit.cool}" opacity="0.28"/>` +
      `<ellipse cx="144" cy="58" rx="62" ry="10" fill="${k.suit.dark}" opacity="0.45"/>` +
      `<ellipse cx="86" cy="94" rx="92" ry="14" fill="${k.suit.mid}" opacity="0.34"/>` +
      `<ellipse cx="-8" cy="108" rx="58" ry="10" fill="${k.suit.bright}" opacity="0.26"/>` +
      `<ellipse cx="174" cy="106" rx="58" ry="10" fill="${k.suit.warm}" opacity="0.24"/>`;

    // Organic horizontal shimmering strokes along the long reflected path (no dots, no ladder rungs!).
    const mainReflStrokes = reflBars
      .map(([cx, y, hw, th], i) => {
        const coreW = hw * (0.42 + (i % 3) * 0.12);
        const outerPaint = i < 5 ? k.mix(warmAmber, warmEdge, 0.32) : warmEdge;
        const innerPaint = i < 5 ? warmCore : warmAmber;
        return (
          k.taper(
            `M${f1(cx - hw)} ${y}Q${cx} ${f1(y - 0.5)} ${f1(cx + hw)} ${y}`,
            [th * 0.3, th, th * 0.3],
            outerPaint,
            0.8 - i * 0.028,
          ) +
          k.taper(
            `M${f1(cx - coreW)} ${y}H${f1(cx + coreW)}`,
            [th * 0.25, th * 0.65, th * 0.25],
            innerPaint,
            0.88 - i * 0.036,
          )
        );
      })
      .join("");

    const farReflStrokes = farReflBars
      .map(([cx, y, hw, th]) =>
        k.taper(`M${f1(cx - hw)} ${y}H${f1(cx + hw)}`, [th * 0.3, th, th * 0.3], warmAmber, 0.62),
      )
      .join("");

    // Sparse low silhouette reeds only at the extreme lower edges to frame the emptiness.
    const edgeReeds =
      k.taper(
        "M-26 218Q-22 204 -18 192M-16 222Q-14 208 -10 198M-4 226Q-2 214 2 204",
        [2.4, 1.5, 0.4],
        plainBot,
        0.85,
      ) +
      k.taper(
        "M166 224Q164 210 160 200M176 220Q174 206 170 194M188 216Q186 202 182 190",
        [2.4, 1.5, 0.4],
        plainBot,
        0.85,
      );

    const stars = starField([
      [16, 32, 1.4],
      [44, 48, 1.2],
      [112, 28, 1.5],
      [146, 44, 1.3],
      [-18, 42, 1.4],
      [176, 38, 1.4],
      [24, 74, 1.1],
      [144, 76, 1.2],
    ]);

    const picture =
      // 1. Vast calm nocturnal suit sky with gentle misty horizon lift.
      k.sky({
        horizon: horizonY,
        lift: 0.42,
        patches: 10,
        glow: { at: [LX + 4, LY + 16], r: 104, color: k.suit.bright, strength: 0.75 },
      }) +
      k.soft(skyClouds, 7) +
      // Asymmetric horizontal night mist around the lantern height so the glow drifts naturally instead of ringing.
      k.soft(
        `<ellipse cx="${LX + 6}" cy="${LY + 6}" rx="56" ry="26" fill="${k.suit.haze}" opacity="0.34"/>` +
          `<rect x="${k.view.x}" y="114" width="${k.view.w}" height="12" fill="${k.suit.haze}" opacity="0.28"/>`,
        6,
      ) +
      // 2. Vast dark empty wet plain below the horizon.
      k.fill(
        plainFull,
        k.lin(
          [0, horizonY],
          [0, 240],
          [
            [0, plainTop],
            [0.35, plainMid],
            [1, plainBot],
          ],
        ),
      ) +
      k.clip(
        plainFull,
        k.soft(
          `<ellipse cx="22" cy="158" rx="64" ry="14" fill="${k.suit.deep}" opacity="0.55"/>` +
            `<ellipse cx="152" cy="176" rx="68" ry="16" fill="${k.suit.deep}" opacity="0.6"/>` +
            `<ellipse cx="80" cy="130" rx="90" ry="9" fill="${k.suit.mid}" opacity="0.24"/>`,
          6,
        ),
      ) +
      // 3. Long reflected path of warm light drawing down the dark plain toward the viewer!
      k.soft(
        k.fill(
          reflPathShape,
          k.lin(
            [LX, 130],
            [LX, 224],
            [
              [0, warmAmber, 0.58],
              [0.44, warmEdge, 0.44],
              [0.86, k.local.ember, 0.2],
              [1, k.local.ember, 0],
            ],
          ),
        ),
        4.2,
      ) +
      k.glow(LX, 162, 40, warmAmber, 0.42) +
      mainReflStrokes +
      // 4. Second faint warm lantern even further off on the right horizon, with a soft warm reflection.
      k.glow(farLx, farLy, 20, warmEdge, 0.6) +
      k.glow(farLx, farLy, 8, warmAmber, 0.68) +
      k.line(farPoleD, wood.deep, 1.4, 0.86) +
      k.fill(circle(farLx, farLy, 2.0), warmAmber) +
      farReflStrokes +
      // 5. Primary tall slender pole & small glowing warm lantern (the focal accent!).
      k.glow(LX, LY, 44, warmEdge, 0.6) +
      k.glow(LX, LY, 24, warmAmber, 0.9) +
      near(
        k.soft(
          `<ellipse cx="${poleX}" cy="${poleFootY + 1.5}" rx="10" ry="2.6" fill="#05040A" opacity="0.8"/>`,
          1.4,
        ) +
          k.fill(poleD, k.shaded(wood, [poleX + 2, 100], [poleX - 2, 100])) +
          k.line(
            `M${poleX + 0.8} ${poleTopY + 2}V${poleFootY - 2}`,
            k.mix(wood.lit, warmAmber, 0.42),
            0.9,
            0.78,
          ) +
          k.line(bracketD, iron.shadow, 1.5) +
          k.fill(lanternCap + lanternBase, iron.deep) +
          k.fill(
            lanternGlass,
            k.rad([lx, ly], 5.2, [
              [0, "#FFFFFF"],
              [0.45, warmCore],
              [0.82, warmAmber],
              [1, warmEdge],
            ]),
          ) +
          k.fill(lanternCore, "#FFFFFF", 0.95),
      ) +
      edgeReeds;

    return {
      picture,
      // Keep ~80% of the sky and plain at 0 salience so the emptiness gets huge calm gouache strokes!
      salience:
        k.focus(LX, LY, 28, 30, 1) +
        k.focus(LX, 170, 28, 46, 0.76) +
        k.focus(farLx, farLy, 12, 12, 0.82) +
        near(k.mark(poleD + bracketD, 0.86, 2.0)) +
        k.mark(farPoleD, 0.76, 1.6),
      direction:
        k.dir(`M${k.view.x} 0H${k.view.x + k.view.w}V${horizonY}H${k.view.x}Z`, -2, 0.65) +
        k.dir(plainFull, 1, 0.92) +
        near(() => k.dir(poleD, 90)),
      crisp:
        near(
          k.mark(lanternGlass, 0.95) + k.mark(lanternCap + lanternBase, 0.9) + k.mark(poleD, 0.88),
        ) + k.mark(circle(farLx, farLy, 2.2), 0.9),
      // Only stars and the tiny warm core of the distant lantern as specks — reflection path stays pure smooth brushwork!
      specks: k.fill(stars, k.light) + k.fill(circle(farLx, farLy, 1.35), "#FFF0B8"),
    };
  },
};
