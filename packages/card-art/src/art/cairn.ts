import { circle, starField, type Pt } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const DARK = "#09070E";
const f1 = (v: number) => Math.round(v * 10) / 10;

/** Bare hilltop curve: crests beneath the cairn around x=66, y=167 and falls gently toward the edges. */
const hillY = (x: number) => 167 + ((x - 66) / 128) ** 2 * 28;

const hillContour = (x0: number, x1: number, step = 12) => {
  const pts: string[] = [];
  for (let x = x0; x <= x1; x += step) pts.push(`${f1(x)} ${f1(hillY(x))}`);
  if ((x1 - x0) % step !== 0) pts.push(`${f1(x1)} ${f1(hillY(x1))}`);
  return `M${pts.join("L")}`;
};

const hillBody = (x0: number, x1: number) => `${hillContour(x0, x1)}L${f1(x1)} 246L${f1(x0)} 246Z`;

// Distant low barren hill ridge behind the foreground hilltop for atmospheric depth.
const farHill = (x0: number, x1: number) =>
  `M${f1(x0)} 164Q16 150 72 159Q132 168 ${f1(x1)} 154L${f1(x1)} 206L${f1(x0)} 206Z`;

// Six stacked rounded hill stones balanced slightly left of center so the fluttering ribbon and
// long rightward cast shadow command the bare hilltop cleanly inside the art window.
const STONES = [
  {
    // 0: Broad grounded base boulder seated firmly into the bare hilltop.
    d: "M30 163C28 150 42 143 68 143C94 143 109 150 108 163C107 173 92 177 69 177C44 177 31 173 30 163Z",
    cx: 69,
    cy: 160,
    rx: 39,
    ry: 17,
    angle: 3,
    kind: "grey" as const,
  },
  {
    // 1: Second stone, shifted slightly left.
    d: "M38 136C37 125 49 120 66 121C85 122 97 126 96 136C95 144 83 147 67 147C49 147 39 143 38 136Z",
    cx: 67,
    cy: 134,
    rx: 29,
    ry: 13,
    angle: -4,
    kind: "ivory" as const,
  },
  {
    // 2: Middle stone, tied round with the knotted ribbon.
    d: "M46 112C45 103 56 98 71 98C87 98 97 103 96 112C95 120 85 123 71 123C56 123 47 119 46 112Z",
    cx: 71,
    cy: 111,
    rx: 25,
    ry: 12.5,
    angle: 4,
    kind: "grey" as const,
  },
  {
    // 3: Fourth stone, perched slightly left.
    d: "M49 90C49 82 57 78 68 79C80 79 89 83 88 91C87 98 79 101 68 101C57 101 49 97 49 90Z",
    cx: 68,
    cy: 90,
    rx: 19.5,
    ry: 11,
    angle: -5,
    kind: "ivory" as const,
  },
  {
    // 4: Fifth stone, cooler grey balancing cobble.
    d: "M55 71C55 64 62 61 72 62C82 62 88 66 88 72C87 78 81 81 72 81C62 81 55 77 55 71Z",
    cx: 72,
    cy: 71,
    rx: 16.5,
    ry: 9.5,
    angle: 5,
    kind: "slate" as const,
  },
  {
    // 5: Top crown stone — natural weathered river cobble (slightly canted, not a tall snowman head)
    // marked with a small folk-painted eye ring.
    d: "M55 52C54 41 61 36 71 36C82 36 88 42 87 52C86 60 79 64 70 64C61 64 56 60 55 52Z",
    cx: 71,
    cy: 50,
    rx: 16,
    ry: 14,
    angle: -4,
    kind: "chalk" as const,
  },
] as const;

// Knotted cloth ribbon / cord tied tightly around the middle stone (stone 2), fluttering rightward.
const ribbonWrap =
  "M45.5 109.2C58 113 84 112.8 96.5 108.4L96.2 114.2C83.5 118.4 58.5 118.6 45.8 114.6Z";
const ribbonKnot =
  "M90.2 107.8C92.8 106.2 97.2 106.8 98.6 109.8C99.8 112.4 98.4 115.8 95.2 116.4C91.8 117 89 114.6 89.2 111.2Z";
const ribbonTailUpper =
  "M96.6 109.2C105 105.5 114 102 126 101.6L122.4 106.4C113.5 107.5 106 110.4 97.6 113Z";
const ribbonTailLower =
  "M95.8 114.4C104 117.2 112 122 120.5 129.2L114.2 130.4C107.8 124.2 101.5 119.8 93.6 116.4Z";
const ribbonCrease =
  "M51 112.6C63 115.6 81 115.4 92 112M98.5 110.6C106.5 107.6 114.5 105 122.5 104M96.5 115.8C103.5 118.8 110 123 116.5 128.4";

// Small folk-painted eye/ring talisman mark on the pale weathered top stone (painted directly onto stone).
const eyeCx = 70.5;
const eyeCy = 50.2;
const eyeOuter = `M${f1(eyeCx - 7.2)} ${eyeCy}Q${eyeCx} ${f1(eyeCy - 5.4)} ${f1(eyeCx + 7.2)} ${eyeCy}Q${eyeCx} ${f1(eyeCy + 5.4)} ${f1(eyeCx - 7.2)} ${eyeCy}Z`;
const eyeUpper = `M${f1(eyeCx - 7.6)} ${eyeCy}Q${eyeCx} ${f1(eyeCy - 5.6)} ${f1(eyeCx + 7.6)} ${eyeCy}`;
const eyeLower = `M${f1(eyeCx - 7.0)} ${eyeCy}Q${eyeCx} ${f1(eyeCy + 5.2)} ${f1(eyeCx + 7.0)} ${eyeCy}`;
const eyeRing = circle(eyeCx, eyeCy, 2.7);
const eyeDot = circle(eyeCx, eyeCy, 1.3);

// Loose weathered pebbles resting on the bare hilltop near the cairn base.
const pebbles =
  "M18 176C18 173 24 172.2 27.5 174.6C29.4 176.2 28 178.6 23.5 178.6C19.6 178.6 18 177.6 18 176Z" +
  "M34 181C34 179 38.5 178.4 41 180C42.4 181 41.4 182.8 38 182.8C35.2 182.8 34 182 34 181Z" +
  "M116 177C116 174.2 121.5 173.4 125.5 175.6C127.4 177 126 179.4 121 179.4C117.4 179.4 116 178.4 116 177Z";

// Long dramatic cast shadow thrown far rightward across the bare hill by low side light from the left.
const castShadow = (xEnd: number) =>
  `M66 174L104 166L${f1(xEnd)} 180L${f1(xEnd)} 212L108 196L54 178Z`;

/** Cairn: a stack of six balanced rounded stones on a bare hill, top stone marked with a small painted eye, knotted ribbon round the middle. */
export const cairn: ArtPiece = {
  focus: [22, 202],
  draw: (p) => {
    const hillD = hillBody(-14, 174);
    const hillRim = hillContour(-14, 174);
    const shadowD = castShadow(176);
    const stoneDeep = p.mix(p.body, DARK, 0.52);
    const stoneShade = p.mix(p.body, DARK, 0.36);

    const skyLayer =
      p.stars(
        starField([
          [20, 32, 1.2],
          [136, 28, 1.4],
          [122, 50, 1.9],
          [144, 82, 1.1],
          [16, 78, 1.0],
          [40, 24, 0.9],
        ]),
      ) +
      // Low side light pooling softly on the far left horizon behind the cairn.
      p.scumble(14, 138, 42, 34, { color: p.accent, pressure: 0.24, angle: -18 }) +
      p.glow(16, 142, 38, 0.44, p.light);

    const hillLayer =
      p.dark(hillD, stoneDeep) +
      p.pencil(hillD, {
        color: p.mix(p.body, p.accent, 0.34),
        pressure: 0.68,
        angle: 3,
        fade: { top: 48 },
      }) +
      // Low side light grazing the left slope of the bare hill.
      p.pencil(hillD, {
        color: p.light,
        pressure: 0.48,
        angle: 6,
        fade: { from: [6, 166], to: [76, 186] },
      }) +
      // Long cast shadow running rightward across the bare hill.
      p.pencil(shadowD, {
        color: DARK,
        pressure: 0.78,
        angle: 5,
        within: hillD,
        fade: { from: [68, 174], to: [172, 198] },
      }) +
      p.m(hillRim) +
      (p.tiny
        ? ""
        : p.dark(pebbles, stoneDeep) +
          p.pencil(pebbles, { color: p.ink, pressure: 0.55, angle: 4 }) +
          p.f(pebbles));

    // Six stacked rounded stones, bottom to top, strongly side-lit from the left.
    const stonesLayer = STONES.map((st, idx) => {
      const isCrown = idx === STONES.length - 1;
      const isIvory = st.kind === "ivory" || st.kind === "chalk";
      const baseColor = isIvory ? p.ink : p.mix(p.ink, p.accent, 0.42);
      const litColor = isCrown ? "#FFFFFF" : p.light;
      const xL = st.cx - st.rx;
      const xR = st.cx + st.rx;

      const shadowHalf = `M${f1(st.cx + st.rx * 0.08)} ${f1(st.cy - st.ry - 2)}H${f1(xR + 3)}V${f1(st.cy + st.ry + 3)}H${f1(st.cx - st.rx * 0.08)}Z`;
      const litEdge = `M${f1(xL + 2.2)} ${f1(st.cy - st.ry * 0.42)}Q${f1(xL + 0.8)} ${f1(st.cy)} ${f1(xL + 3.2)} ${f1(st.cy + st.ry * 0.48)}`;

      return (
        p.line(st.d, { color: p.body, weight: p.weight("k") + 2.2, pressed: false }) +
        p.dark(st.d, stoneDeep) +
        p.pencil(st.d, {
          color: baseColor,
          pressure: isCrown ? 0.86 : isIvory ? 0.76 : 0.64,
          angle: st.angle,
        }) +
        p.pencil(st.d, {
          color: litColor,
          pressure: isCrown ? 0.92 : 0.72,
          angle: st.angle - 10,
          fade: { from: [xL, st.cy - 2], to: [st.cx + st.rx * 0.25, st.cy + 2] },
        }) +
        p.pencil(shadowHalf, {
          color: stoneShade,
          pressure: 0.82,
          angle: st.angle + 8,
          within: st.d,
          fade: { from: [xR, st.cy], to: [st.cx - st.rx * 0.1, st.cy] },
        }) +
        p.pencil(shadowHalf, {
          color: DARK,
          pressure: 0.56,
          angle: st.angle + 18,
          within: st.d,
          fade: { from: [xR, st.cy], to: [st.cx + st.rx * 0.28, st.cy] },
        }) +
        (p.tiny
          ? ""
          : p.line(litEdge, { color: "#FFFFFF", weight: 1.25, opacity: 0.82, taper: "both" })) +
        p.k(st.d)
      );
    }).join("");

    // Knotted ribbon wrapped around the middle stone (stone 2).
    const ribbonLayer =
      p.line(ribbonWrap + ribbonTailUpper + ribbonTailLower, {
        color: p.body,
        weight: p.weight("m") + 1.8,
        pressed: false,
      }) +
      p.dark(ribbonTailUpper + ribbonTailLower + ribbonWrap + ribbonKnot, stoneDeep) +
      p.pencil(ribbonTailUpper, {
        color: p.accent,
        pressure: 0.86,
        angle: -16,
        over: { color: p.light, pressure: 0.34, angle: -8, fade: { top: 4 } },
      }) +
      p.pencil(ribbonTailLower, {
        color: p.accent,
        pressure: 0.74,
        angle: 34,
      }) +
      p.pencil(ribbonWrap, {
        color: p.accent,
        pressure: 0.92,
        angle: 3,
        over: {
          color: p.light,
          pressure: 0.42,
          angle: -6,
          fade: { from: [46, 111], to: [80, 111] },
        },
      }) +
      p.pencil(ribbonKnot, {
        color: p.accent,
        pressure: 0.94,
        angle: -24,
        over: { color: p.light, pressure: 0.4, angle: 12 },
      }) +
      p.m(ribbonWrap + ribbonTailUpper + ribbonTailLower + ribbonKnot) +
      (p.tiny ? "" : p.f(ribbonCrease));

    // Small painted eye mark directly on the top stone.
    const eyeLayer =
      p.line(eyeOuter, { color: DARK, weight: p.tiny ? 2.2 : 1.5 }) +
      p.line(eyeRing, { color: p.accent, weight: p.tiny ? 1.8 : 1.15 }) +
      p.pencil(eyeDot, { color: DARK, pressure: 1 });

    return skyLayer + hillLayer + stonesLayer + ribbonLayer + eyeLayer;
  },
  reference: (k) => {
    const vx0 = k.view.x;
    const vx1 = k.view.x + k.view.w;
    const suit = k.scheme.pattern;

    // Natural palette: ivory & weathered grey stones, bare earth hill, suit-harmonised cloth ribbon.
    // On Root: weathered crimson ribbon pops warmly against moss green; on Ember: cool weathered
    // turquoise-slate ribbon gives Ember a crisp cool contrast note alongside strong value contrast.
    const ivory = k.pale(k.local.bone, 0.86);
    const chalk = k.pale(k.local.chalk, 0.88);
    const greyStone = k.pale(k.local.stone, 0.62);
    // Keep the darker slate cobble lifted enough that its shadow flank stays distinct from the sky.
    const slateStone = k.pale(k.local.slate, 0.74);
    const earth = k.tone(k.local.earth);
    const dryGrass = k.tone(k.local.dryLeaf);
    const ribbon = suit === "ember" ? k.tone(k.local.water) : k.tone(k.local.crimson);
    const ribbonDeep = suit === "ember" ? k.tone(k.local.deepWater) : k.tone(k.local.wine);
    const eyePigment =
      suit === "ember"
        ? k.mix(k.local.ink, k.local.rust, 0.35)
        : k.mix(k.local.ink, k.local.bark, 0.32);
    const eyeRingPigment = suit === "ember" ? k.local.rust : k.local.rust;
    const sideLightColor = suit === "ember" ? k.local.flameCore : k.light;

    const hillD = hillBody(vx0 - 2, vx1 + 2);
    const farHillD = farHill(vx0 - 2, vx1 + 2);
    const shadowD = castShadow(vx1 + 8);
    const hillRidgePts: Pt[] = [];
    for (let x = vx0; x <= vx1; x += 20) hillRidgePts.push([x, hillY(x) + 10]);

    const toneFor = (kind: (typeof STONES)[number]["kind"]) =>
      kind === "chalk"
        ? chalk
        : kind === "ivory"
          ? ivory
          : kind === "slate"
            ? slateStone
            : greyStone;

    // Build all six rounded stones with low-left side light, rounded form shading, weathered
    // mineral variation, and cast contact shadows from each upper stone.
    const stonesPic = STONES.map((st, idx) => {
      const t = toneFor(st.kind);
      const xL = st.cx - st.rx;
      const xR = st.cx + st.rx;
      const yT = st.cy - st.ry;
      const yB = st.cy + st.ry;
      const next = STONES[idx + 1];

      const upperCast = next
        ? k.soft(
            `<ellipse cx="${f1(next.cx + 5)}" cy="${f1(next.cy + next.ry - 1.5)}" rx="${f1(next.rx * 0.92)}" ry="${f1(Math.max(3.8, next.ry * 0.36))}" fill="${k.suit.deep}" opacity="0.72"/>`,
            2.0,
          )
        : "";

      const litRim = k.soft(
        `<ellipse cx="${f1(xL + st.rx * 0.34)}" cy="${f1(st.cy - st.ry * 0.14)}" rx="${f1(st.rx * 0.38)}" ry="${f1(st.ry * 0.6)}" fill="${t.glint}" opacity="${idx === 5 ? 0.78 : 0.65}"/>`,
        2.0,
      );

      const weatherPatch =
        idx < 4
          ? k.soft(
              `<ellipse cx="${f1(st.cx - st.rx * 0.16 + (idx % 2) * 8)}" cy="${f1(st.cy + st.ry * 0.22)}" rx="${f1(st.rx * 0.36)}" ry="${f1(st.ry * 0.28)}" fill="${idx % 2 === 0 ? dryGrass.mid : slateStone.mid}" opacity="0.28"/>`,
              2.2,
            )
          : "";

      return (
        k.fill(
          st.d,
          k.lin(
            [xL, yT + st.ry * 0.55],
            [xR, yB - st.ry * 0.35],
            [
              [0, t.glint],
              [0.24, t.lit],
              [0.56, t.mid],
              [0.84, t.shadow],
              [1, idx === 4 ? t.shadow : t.deep],
            ],
          ),
        ) +
        k.clip(
          st.d,
          litRim +
            weatherPatch +
            k.soft(
              `<ellipse cx="${f1(st.cx + 4)}" cy="${f1(yB + 2)}" rx="${f1(st.rx * 0.95)}" ry="${f1(st.ry * 0.35)}" fill="${k.suit.deep}" opacity="0.6"/>`,
              2.0,
            ) +
            upperCast,
        )
      );
    }).join("");

    // Small talismanic painted eye mark brushed in dark charcoal/ochre pigment directly onto the weathered ivory top stone.
    const eyePic =
      k.line(eyeUpper, eyePigment, 2.0, 0.9) +
      k.line(eyeLower, eyePigment, 1.7, 0.84) +
      k.line(eyeRing, eyeRingPigment, 1.6, 0.88) +
      k.fill(eyeDot, eyePigment, 0.94);

    // Knotted cloth ribbon wrapped around stone 2, catching side light on left and fluttering rightward.
    const ribbonPic =
      k.soft(
        k.fill("M47 113C59 117 84 117 97 112L97 118C84 122 59 122 47 118Z", k.suit.deep, 0.65),
        1.6,
      ) +
      k.fill(ribbonTailLower, k.shaded(ribbonDeep, [95, 114], [120, 130])) +
      k.fill(ribbonTailUpper, k.shaded(ribbon, [97, 108], [125, 103])) +
      k.line("M98 109.5C106 106.2 114 103.6 123.5 103", ribbon.glint, 1.35, 0.78) +
      k.fill(
        ribbonWrap,
        k.lin(
          [45, 111],
          [97, 111],
          [
            [0, ribbon.glint],
            [0.26, ribbon.lit],
            [0.62, ribbon.mid],
            [1, ribbonDeep.shadow],
          ],
        ),
      ) +
      k.fill(ribbonKnot, k.ball(ribbon, [94, 112], 5.4, [92.2, 110])) +
      k.line("M48 110.6C59 113.6 73 114 85 112.4", ribbon.glint, 1.25, 0.72);

    const stars = starField([
      [18, 28, 1.3],
      [138, 26, 1.4],
      [124, 52, 1.6],
      [148, 84, 1.2],
      [-18, 50, 1.3],
      [176, 46, 1.3],
    ]);

    const picture =
      // 1. Suit twilight sky: low side light glowing on the far left horizon, deeper dusk sky on the right.
      k.sky({
        horizon: 156,
        lift: 0.35,
        patches: 10,
        glow: { at: [-4, 144], r: 112, color: k.suit.bright, strength: 0.58 },
      }) +
      k.glow(-10, 148, 58, sideLightColor, 0.36) +
      // Quiet dark backdrop behind the pale top stone so the ivory cobble separates crisply at 107px.
      k.soft(`<ellipse cx="72" cy="54" rx="44" ry="34" fill="${k.suit.deep}" opacity="0.44"/>`, 8) +
      // 2. Distant bare ridge in suit shadow.
      k.fill(farHillD, k.mix(k.suit.dark, earth.deep, 0.45), 0.72) +
      // 3. Bare foreground hill: sunlit earth on the left flank, dramatic long dark cast shadow running rightward!
      k.fill(
        hillD,
        k.lin(
          [0, 164],
          [0, 240],
          [
            [0, earth.lit],
            [0.28, earth.mid],
            [0.62, earth.shadow],
            [1, earth.deep],
          ],
        ),
      ) +
      k.clip(
        hillD,
        // Warm grazing low light across the left and center-right bare hill slope.
        k.soft(
          `<ellipse cx="20" cy="176" rx="76" ry="20" fill="${earth.glint}" opacity="0.52"/>`,
          6,
        ) +
          k.soft(
            `<ellipse cx="14" cy="172" rx="48" ry="12" fill="${dryGrass.lit}" opacity="0.48"/>`,
            4.5,
          ) +
          k.soft(
            `<ellipse cx="130" cy="174" rx="58" ry="14" fill="${earth.mid}" opacity="0.58"/>`,
            5,
          ) +
          // Long dramatic cast shadow thrown rightward across the bare hill from the cairn's base.
          k.soft(k.fill(shadowD, k.suit.deep, 0.94), 2.8) +
          k.soft(
            `<ellipse cx="70" cy="175" rx="44" ry="7.5" fill="${k.suit.deep}" opacity="0.96"/>`,
            2.2,
          ),
      ) +
      // Small loose pebbles grounding the cairn on the bare hill.
      k.fill(pebbles, k.shaded(greyStone, [18, 173], [126, 180])) +
      // 4. Six balanced rounded hill stones, low side light from left, shadow on right.
      stonesPic +
      // 5. Knotted ribbon wrapped around the middle stone and fluttering rightward.
      ribbonPic +
      // 6. Small folk-painted eye/ring on the pale top stone.
      eyePic;

    const allStonesD = STONES.map((s) => s.d).join("");
    const crown = STONES[5]!;

    return {
      picture,
      salience:
        k.focus(eyeCx, eyeCy + 2, 24, 24) +
        k.focus(76, 112, 44, 34, 0.92) +
        k.mark(allStonesD, 0.78, 2.2) +
        k.mark(ribbonWrap + ribbonKnot + ribbonTailUpper + ribbonTailLower, 0.92, 2.0) +
        k.mark(shadowD, 0.45, 2.0) +
        k.mark(pebbles, 0.55, 1.5),
      direction:
        k.flow(hillRidgePts, 34) +
        k.dir(hillD, 4, 0.5) +
        STONES.map((s) => k.dir(s.d, s.angle)).join("") +
        k.dir(ribbonWrap, 2) +
        k.dir(ribbonTailUpper, -16) +
        k.dir(ribbonTailLower, 36),
      crisp:
        k.mark(crown.d) +
        k.mark(STONES[4]!.d) +
        k.mark(eyeOuter, 1, 0.8) +
        k.mark(eyeRing, 1, 0.5) +
        k.mark(ribbonWrap + ribbonKnot + ribbonTailUpper + ribbonTailLower, 0.92) +
        k.mark(STONES[0]!.d + STONES[1]!.d + STONES[2]!.d + STONES[3]!.d, 0.9),
      specks: k.fill(stars, k.light),
    };
  },
};
