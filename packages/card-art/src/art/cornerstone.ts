import { circle, starField, type Pt } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const DARK = "#08070D";
const f1 = (v: number) => Math.round(v * 10) / 10;

const polyPath = (pts: ReadonlyArray<Pt>) =>
  `M${pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L")}Z`;

// Monumental squared cornerstone seen from the corner in 2-point perspective:
// broad lit left face (carrying the small carved glowing sigil), shadowed right face, sunlit top plane.
const T0: Pt = [88, 66]; // front-top corner
const B0: Pt = [88, 178]; // front-bottom corner
const TL: Pt = [26, 52]; // back-left top
const BL: Pt = [26, 160]; // back-left bottom
const TR: Pt = [136, 55]; // back-right top
const BR: Pt = [136, 162]; // back-right bottom
const TT: Pt = [76, 42]; // far-back top

const leftFace = polyPath([TL, T0, B0, BL]);
const rightFace = polyPath([T0, TR, BR, B0]);
const topFace = polyPath([TT, TR, T0, TL]);
const blockOuter = polyPath([TT, TR, BR, B0, BL, TL]);

/** Bilinear point on the lit left stone face: u in [0..1] left->right, v in [0..1] top->bottom. */
const leftFacePt = (u: number, v: number): Pt => {
  const topX = TL[0] + (T0[0] - TL[0]) * u;
  const topY = TL[1] + (T0[1] - TL[1]) * u;
  const botX = BL[0] + (B0[0] - BL[0]) * u;
  const botY = BL[1] + (B0[1] - BL[1]) * u;
  return [f1(topX + (botX - topX) * v), f1(topY + (botY - topY) * v)];
};

const segOnFace = (pts: ReadonlyArray<Pt>, close = false) =>
  `M${pts
    .map(([u, v]) => {
      const [x, y] = leftFacePt(u, v);
      return `${x} ${y}`;
    })
    .join("L")}${close ? "Z" : ""}`;

// Small carved boundary sigil mapped flush onto the lit left face in true perspective:
// restrained, architectural proportion so the massive stone block stays monumental.
const sigilDiamond = segOnFace(
  [
    [0.5, 0.29],
    [0.71, 0.49],
    [0.5, 0.69],
    [0.29, 0.49],
  ],
  true,
);
const sigilAxis = segOnFace([
  [0.5, 0.21],
  [0.5, 0.77],
]);
const sigilCross =
  segOnFace([
    [0.23, 0.49],
    [0.37, 0.49],
  ]) +
  segOnFace([
    [0.63, 0.49],
    [0.77, 0.49],
  ]);
const sigilCenter = leftFacePt(0.5, 0.49);
const sigilRingPts: Pt[] = [];
for (let i = 0; i < 16; i++) {
  const a = (i / 16) * Math.PI * 2;
  sigilRingPts.push([0.5 + 0.095 * Math.cos(a), 0.49 + 0.088 * Math.sin(a)]);
}
const sigilRing = segOnFace(sigilRingPts, true);
const sigilAll = sigilDiamond + sigilAxis + sigilCross + sigilRing;

// Low stone wall wings receding away to the left and right, lower than the proud cornerstone.
const leftWallFace = (x0: number) =>
  polyPath([
    [x0, 74],
    [26, 86],
    [26, 158],
    [x0, 146],
  ]);
const leftWallTop = (x0: number) =>
  polyPath([
    [x0, 66],
    [26, 78],
    [26, 86],
    [x0, 74],
  ]);
const rightWallFace = (x1: number) =>
  polyPath([
    [136, 88],
    [x1, 77],
    [x1, 149],
    [136, 160],
  ]);
const rightWallTop = (x1: number) =>
  polyPath([
    [136, 80],
    [x1, 70],
    [x1, 77],
    [136, 88],
  ]);

// Subtle masonry course joints on the receding low wall wings.
const leftWallJoints = "M-36 98L26 110M-36 122L26 134M4 82V106M-18 102V126M12 108V132M-6 128V152";
const rightWallJoints = "M136 112L196 101M136 136L196 125M158 84V108M178 105V129M150 134V157";

// Chisel marks and subtle weathering fissures on the dressed cornerstone block.
const stoneWeather = "M29 138L42 142L48 139M74 72L82 78M32 76L44 79M94 94L114 90M118 134L133 130";

// Irregular mossy cushions creeping along the stone foot and wall corner.
const mossLeftMain =
  "M12 162C13 155 18 152 23 154C26 147 34 146 39 152C44 152 49 156 50 161C55 162 56 167 51 170C45 173 36 171 29 172C20 172 13 168 12 162Z";
const mossLeftCrown =
  "M15 159C17 154 22 153 26 155C29 149 35 149 39 154C44 154 48 158 47 162C42 164 36 163 30 163C23 164 17 162 15 159Z";
const mossLeftCreep = "M22 156C22 149 25 143 29 146C31 149 30 155 26 157Z";
const mossRightMain =
  "M112 172C114 166 120 164 125 166C129 161 136 161 140 166C145 166 148 171 144 175C138 178 128 177 120 177C114 177 111 175 112 172Z";
const mossRightCrown =
  "M116 170C119 166 124 166 127 168C130 163 136 163 139 168C135 171 124 172 116 170Z";
const mossWallPatch = "M6 79C9 74 16 74 20 77C25 76 28 80 27 84C23 87 15 86 9 84C6 83 5 81 6 79Z";

// Organic hand-sprinkled salt scattered across the dark earth around the cornerstone's foot:
// a soft irregular dusting along the threshold with varied crystalline grains (never solid blobs or a smooth line).
const saltDustBand =
  "M49 175C57 177 65 182 77 184C88 186 101 185 112 181C118 179 124 176 127 178C124 184 113 188 99 191C83 193 66 190 54 183C48 180 46 176 49 175Z";
const saltPinchCenter = "M75 184C82 185 91 186 99 184C102 186 98 189 90 190C81 190 74 188 75 184Z";

// Varied scattered grains: denser and slightly coarser near the corner foot, finer and sparser outward.
const saltDustCoords: ReadonlyArray<readonly [number, number, number]> = [
  [48, 177, 1.0],
  [53, 180, 1.3],
  [57, 178, 0.85],
  [61, 183, 1.15],
  [65, 181, 0.9],
  [68, 186, 1.2],
  [72, 184, 1.35],
  [76, 188, 1.1],
  [79, 185, 1.4],
  [83, 189, 1.25],
  [87, 186, 1.45],
  [91, 190, 1.15],
  [95, 186, 1.35],
  [99, 188, 1.1],
  [104, 185, 1.25],
  [109, 184, 1.0],
  [114, 182, 1.2],
  [119, 180, 1.0],
  [124, 178, 1.1],
  [63, 188, 0.8],
  [74, 192, 0.9],
  [84, 194, 0.95],
  [94, 193, 0.85],
  [103, 191, 0.8],
  [113, 187, 0.85],
  [82, 182, 0.85],
  [93, 182, 0.8],
];
const saltSpeckCoords: ReadonlyArray<readonly [number, number, number]> = [
  [52, 179, 0.9],
  [60, 183, 0.95],
  [69, 185, 1.0],
  [75, 187, 1.05],
  [81, 186, 1.1],
  [86, 189, 1.0],
  [90, 186, 1.1],
  [96, 187, 1.0],
  [102, 185, 0.95],
  [110, 183, 0.9],
  [118, 181, 0.95],
  [124, 178, 0.85],
  [78, 192, 0.8],
  [89, 193, 0.85],
];
const saltGrains = saltDustCoords.map(([x, y, r]) => circle(x, y, r)).join("");
const saltSpecks = saltSpeckCoords.map(([x, y, r]) => circle(x, y, r)).join("");

// Ground plane and cast shadow falling rightward from the cornerstone.
const groundY = 152;
const castShadow = (x1: number) => `M88 178L136 162L${f1(x1)} 164L${f1(x1)} 206L114 192L88 184Z`;

/** Cornerstone: a big squared stone block at the corner of a low wall, lit and shadow faces, glowing carved sigil, moss and salt at its foot. */
export const cornerstone: ArtPiece = {
  focus: [24, 206],
  draw: (p) => {
    const stoneDeep = p.mix(p.body, DARK, 0.52);
    const shadowTone = p.mix(p.body, DARK, 0.36);
    const groundDraw = `M-14 ${groundY}H174V250H-14Z`;
    const wallL = leftWallFace(-14);
    const wallLT = leftWallTop(-14);
    const wallR = rightWallFace(174);
    const wallRT = rightWallTop(174);

    const skyLayer =
      p.stars(
        starField([
          [20, 28, 1.2],
          [138, 26, 1.3],
          [116, 40, 1.8],
          [148, 66, 1.0],
          [16, 56, 0.95],
        ]),
      ) + p.scumble(42, 92, 46, 36, { color: p.accent, pressure: 0.2, angle: -24 });

    const groundLayer =
      p.dark(groundDraw, stoneDeep) +
      p.pencil(groundDraw, {
        color: p.mix(p.body, p.accent, 0.3),
        pressure: 0.56,
        angle: 3,
        fade: { top: 42 },
      }) +
      p.pencil(castShadow(176), {
        color: DARK,
        pressure: 0.72,
        angle: 4,
        within: groundDraw,
      });

    const lowWallsLayer =
      p.dark(wallL + wallLT + wallR + wallRT, stoneDeep) +
      p.pencil(wallLT, { color: p.light, pressure: 0.62, angle: 12 }) +
      p.pencil(wallL, {
        color: p.ink,
        pressure: 0.52,
        angle: 10,
        fade: { from: [26, 118], to: [-14, 112] },
      }) +
      p.pencil(wallRT, { color: p.accent, pressure: 0.42, angle: -10 }) +
      p.pencil(wallR, { color: shadowTone, pressure: 0.65, angle: -10 }) +
      (p.tiny
        ? ""
        : p.f(
            "M-14 102L26 110M-14 126L26 134M6 82V106M14 108V132M136 112L174 105M136 136L174 129M156 84V108",
          )) +
      p.m(wallL + wallLT + wallR + wallRT);

    const blockLayer =
      p.line(blockOuter, { color: p.body, weight: p.weight("k") + 2.2, pressed: false }) +
      p.dark(blockOuter, stoneDeep) +
      p.pencil(topFace, {
        color: p.light,
        pressure: 0.78,
        angle: 12,
        over: { color: p.ink, pressure: 0.34, angle: -12 },
      }) +
      p.pencil(leftFace, {
        color: p.ink,
        pressure: 0.76,
        angle: 12,
        over: {
          color: p.light,
          pressure: 0.4,
          angle: 86,
          fade: { from: [26, 58], to: [88, 174] },
        },
      }) +
      p.pencil(rightFace, {
        color: p.mix(p.body, p.accent, 0.32),
        pressure: 0.55,
        angle: -12,
      }) +
      p.pencil(rightFace, {
        color: DARK,
        pressure: 0.58,
        angle: 86,
        within: rightFace,
        fade: { from: [88, 120], to: [136, 120] },
      }) +
      (p.tiny ? "" : p.f(stoneWeather)) +
      p.line(`M${T0[0]} ${T0[1]}L${B0[0]} ${B0[1]}`, {
        color: p.light,
        weight: p.tiny ? 2.6 : 1.55,
        opacity: 0.88,
      }) +
      p.m(`M${TL[0]} ${TL[1]}L${T0[0]} ${T0[1]}L${TR[0]} ${TR[1]}`) +
      p.k(blockOuter);

    // Small glowing carved sigil on the lit left face.
    const sigilLayer =
      p.glow(sigilCenter[0], sigilCenter[1], p.tiny ? 24 : 20, 0.64, p.accent) +
      p.line(sigilAll, {
        color: DARK,
        weight: p.tiny ? 4.2 : 3.0,
        opacity: 0.82,
        pressed: false,
      }) +
      p.line(sigilAll, {
        color: p.accent,
        weight: p.tiny ? 2.6 : 2.0,
        opacity: 0.96,
      }) +
      p.line(sigilAll, {
        color: "#FFFFFF",
        weight: p.tiny ? 1.3 : 0.95,
        opacity: 0.95,
      });

    // Knobby moss tufts at the foot and wall shoulder.
    const mossLayer =
      p.dark(mossLeftMain + mossRightMain + mossWallPatch, stoneDeep) +
      p.pencil(mossLeftMain + mossWallPatch, {
        color: p.accent,
        pressure: 0.82,
        angle: -34,
        over: { color: p.light, pressure: 0.36, angle: 20, fade: { top: 8 } },
      }) +
      p.pencil(mossRightMain, {
        color: p.mix(p.body, p.accent, 0.56),
        pressure: 0.72,
        angle: -30,
      }) +
      p.m(mossLeftMain + mossRightMain) +
      (p.tiny ? "" : p.f(mossWallPatch));

    // Irregular sprinkle of bright white salt scattered at the foot of the cornerstone.
    const saltLayer =
      p.pencil(saltPinchCenter, { color: "#FFFFFF", pressure: 0.72, angle: 4 }) +
      p.pencil(saltGrains, { color: "#FFFFFF", pressure: 1 });

    return skyLayer + groundLayer + lowWallsLayer + blockLayer + sigilLayer + mossLayer + saltLayer;
  },
  reference: (k) => {
    const vx0 = k.view.x;
    const vx1 = k.view.x + k.view.w;
    const suit = k.scheme.pattern;

    // Natural materials: dressed limestone/granite cornerstone, earth ground, textured green moss,
    // and coarse white salt scattered at its foot.
    const stone = k.pale(k.local.stone, 0.52);
    const warmStone = k.pale(k.local.bone, 0.66);
    const slate = k.tone(k.local.slate);
    const earth = k.tone(k.local.earth);
    const salt = k.pale(k.local.salt, 0.9);

    // Rich textured green moss (cool deep forest-emerald on Ember so Ember gets a natural cool note!).
    const mossDeep =
      suit === "ember" ? k.mix("#0F3628", k.suit.deep, 0.32) : k.mix("#143616", k.suit.deep, 0.36);
    const mossDark = suit === "ember" ? "#1C5A40" : "#2D6424";
    const mossMid = suit === "ember" ? "#348460" : "#519234";
    const mossLit = suit === "ember" ? "#7AC49A" : "#A2D868";

    // Carved glowing sigil: warm golden-amber flame on Root; blazing incandescent white-gold with a
    // deep dark carved recess on Ember (harmonising with the card's Salt · Flame tags while keeping
    // huge value contrast against the weathered stone, balanced by the cool emerald moss & white salt).
    const sigilGlowOuter = suit === "ember" ? k.local.flameEdge : k.local.flameEdge;
    const sigilGlowMid = suit === "ember" ? "#FFE48A" : k.local.flame;
    const sigilCore = suit === "ember" ? "#FFFFFF" : k.local.flameCore;

    const groundFull = `M${vx0 - 2} ${groundY}H${vx1 + 2}V246H${vx0 - 2}Z`;
    const wallL = leftWallFace(vx0 - 2);
    const wallLT = leftWallTop(vx0 - 2);
    const wallR = rightWallFace(vx1 + 2);
    const wallRT = rightWallTop(vx1 + 2);
    const shadowD = castShadow(vx1 + 8);

    // Deeply carved recessed groove inside the stone face so the glowing sigil pops fiercely on both suits.
    const sigilRecess = `<g transform="translate(-1.3 -1.2)">${k.line(sigilAll, k.suit.deep, 4.4, suit === "ember" ? 0.92 : 0.82)}</g>`;
    const sigilLip = `<g transform="translate(1.1 1.1)">${k.line(sigilAll, warmStone.glint, 1.3, 0.42)}</g>`;

    const stars = starField([
      [18, 26, 1.2],
      [140, 24, 1.3],
      [116, 40, 1.5],
      [152, 64, 1.1],
      [-18, 44, 1.2],
      [176, 46, 1.2],
    ]);

    const leftPatches =
      k.soft(
        `<ellipse cx="46" cy="84" rx="18" ry="12" fill="${warmStone.lit}" opacity="0.4"/>`,
        3,
      ) +
      k.soft(
        `<ellipse cx="64" cy="144" rx="22" ry="14" fill="${stone.shadow}" opacity="0.38"/>`,
        3.5,
      ) +
      k.soft(`<ellipse cx="38" cy="128" rx="14" ry="18" fill="${stone.mid}" opacity="0.38"/>`, 3);
    const rightPatches =
      k.soft(
        `<ellipse cx="114" cy="96" rx="18" ry="14" fill="${slate.shadow}" opacity="0.45"/>`,
        3,
      ) +
      k.soft(
        `<ellipse cx="104" cy="146" rx="16" ry="16" fill="${k.suit.deep}" opacity="0.52"/>`,
        3.5,
      );

    const picture =
      // 1. Suit night-dusk sky with a soft horizon lift behind the low walls so the block silhouette pops.
      k.sky({
        horizon: 126,
        lift: 0.36,
        patches: 10,
        glow: { at: [64, 108], r: 96, color: k.suit.bright, strength: 0.48 },
      }) +
      k.soft(
        `<ellipse cx="144" cy="102" rx="48" ry="34" fill="${k.suit.haze}" opacity="0.34"/>`,
        8,
      ) +
      // 2. Dark earth threshold ground across full bleed width.
      k.fill(
        groundFull,
        k.lin(
          [0, groundY],
          [0, 240],
          [
            [0, earth.shadow],
            [0.35, earth.deep],
            [1, k.suit.deep],
          ],
        ),
      ) +
      k.clip(
        groundFull,
        k.soft(
          `<ellipse cx="26" cy="176" rx="56" ry="16" fill="${earth.mid}" opacity="0.62"/>`,
          5,
        ) +
          k.soft(k.fill(shadowD, k.suit.deep, 0.94), 3.2) +
          k.soft(
            `<ellipse cx="88" cy="182" rx="56" ry="11" fill="${k.suit.deep}" opacity="0.9"/>`,
            2.8,
          ),
      ) +
      // 3. Receding low stone wall wings (left lit, right deep shadow).
      k.fill(wallLT, k.shaded(stone, [24, 78], [-32, 68])) +
      k.fill(
        wallL,
        k.lin(
          [26, 94],
          [-34, 146],
          [
            [0, stone.lit],
            [0.52, stone.mid],
            [1, stone.shadow],
          ],
        ),
      ) +
      k.clip(
        wallL,
        k.line(leftWallJoints, stone.deep, 2.0, 0.72) +
          k.soft(k.fill("M16 84H28V160H16Z", k.suit.deep, 0.55), 2.2),
      ) +
      k.fill(wallRT, k.shaded(slate, [136, 80], [196, 70])) +
      k.fill(
        wallR,
        k.lin(
          [136, 100],
          [198, 144],
          [
            [0, slate.shadow],
            [0.55, slate.deep],
            [1, k.suit.deep],
          ],
        ),
      ) +
      k.clip(wallR, k.line(rightWallJoints, k.suit.deep, 2.0, 0.78)) +
      // 4. Big squared cornerstone block: bright top, weathered lit left face, deep shadowed right face.
      k.fill(
        topFace,
        k.lin(
          [TL[0], TL[1]],
          [TR[0], TR[1]],
          [
            [0, warmStone.glint],
            [0.52, stone.lit],
            [1, stone.mid],
          ],
        ),
      ) +
      k.fill(
        leftFace,
        k.lin(
          [TL[0], TL[1]],
          [B0[0], B0[1]],
          [
            [0, warmStone.lit],
            [0.42, stone.lit],
            [0.82, stone.mid],
            [1, stone.shadow],
          ],
        ),
      ) +
      k.clip(
        leftFace,
        leftPatches +
          k.line(stoneWeather, stone.deep, 1.4, 0.55) +
          // Weathered darker stone hollow around the carved sigil so its glow contrasts sharply on both Root and Ember.
          k.soft(
            `<ellipse cx="${sigilCenter[0]}" cy="${sigilCenter[1]}" rx="20" ry="23" fill="${suit === "ember" ? stone.deep : stone.shadow}" opacity="${suit === "ember" ? 0.54 : 0.44}"/>`,
            3.5,
          ),
      ) +
      k.fill(
        rightFace,
        k.lin(
          [T0[0], T0[1]],
          [BR[0], BR[1]],
          [
            [0, stone.shadow],
            [0.45, slate.deep],
            [1, k.suit.deep],
          ],
        ),
      ) +
      k.clip(rightFace, rightPatches + k.line(stoneWeather, k.suit.deep, 1.5, 0.6)) +
      k.taper(`M${TL[0]} ${TL[1]}L${T0[0]} ${T0[1]}`, [0.6, 1.8, 1.4], warmStone.glint, 0.78) +
      k.taper(`M${T0[0]} ${T0[1]}L${B0[0]} ${B0[1]}`, [1.8, 2.0, 1.2, 0.5], warmStone.glint, 0.82) +
      // 5. Small glowing carved sigil on the lit left face.
      k.clip(
        leftFace,
        sigilRecess +
          sigilLip +
          k.glow(sigilCenter[0], sigilCenter[1], 26, sigilGlowOuter, 0.6) +
          k.soft(k.line(sigilAll, sigilGlowOuter, 5.0, 0.82), 1.8) +
          k.line(sigilAll, sigilGlowMid, 2.8, 0.98) +
          k.line(sigilAll, sigilCore, 1.5, 0.98) +
          k.fill(circle(sigilCenter[0], sigilCenter[1], 1.9), "#FFFFFF", 0.96),
      ) +
      // 6. Soft textured moss cushions clinging naturally to the cornerstone foot and wall corner.
      k.soft(
        `<ellipse cx="33" cy="171" rx="22" ry="5" fill="${k.suit.deep}" opacity="0.76"/>`,
        2.0,
      ) +
      k.fill(mossWallPatch, k.shaded(mossMid, [10, 75], [26, 86])) +
      k.fill(mossLeftCreep, k.shaded(mossMid, [23, 145], [29, 156])) +
      k.fill(
        mossLeftMain,
        k.lin(
          [16, 148],
          [52, 172],
          [
            [0, mossMid],
            [0.54, mossDark],
            [1, mossDeep],
          ],
        ),
      ) +
      k.clip(
        mossLeftMain,
        k.soft(k.fill(mossLeftCrown, mossLit, 0.82), 1.8) +
          k.soft(
            `<ellipse cx="38" cy="166" rx="14" ry="5" fill="${mossDeep}" opacity="0.58"/>`,
            2.0,
          ),
      ) +
      k.fill(
        mossRightMain,
        k.lin(
          [114, 163],
          [146, 177],
          [
            [0, mossDark],
            [0.58, mossDeep],
            [1, k.suit.deep],
          ],
        ),
      ) +
      k.clip(mossRightMain, k.soft(k.fill(mossRightCrown, mossMid, 0.8), 1.6)) +
      // 7. Fine hand-sprinkled white salt scattered across the dark earth around the cornerstone foot:
      // translucent powdery dusting plus scattered crystalline salt grains (never solid blobs).
      k.soft(k.fill(saltDustBand, salt.mid, 0.44), 2.4) +
      k.soft(k.fill(saltPinchCenter, salt.lit, 0.68), 1.4) +
      k.fill(saltGrains, "#FFFDF6", 0.92);

    return {
      picture,
      salience:
        k.focus(sigilCenter[0], sigilCenter[1], 28, 30) +
        k.focus(86, 184, 46, 18, 0.88) +
        k.mark(blockOuter, 0.78, 2.2) +
        k.mark(mossLeftMain + mossLeftCreep + mossRightMain + mossWallPatch, 0.8, 1.8) +
        k.mark(saltDustBand, 0.84, 1.8) +
        k.mark(wallL + wallR, 0.45, 1.5),
      direction:
        k.dir(groundFull, 2, 0.8) +
        k.dir(wallL + wallLT, 11) +
        k.dir(wallR + wallRT, -10) +
        k.dir(topFace, 6) +
        k.dir(leftFace, 12) +
        k.dir(rightFace, -12) +
        k.dir(mossLeftMain + mossRightMain, -36) +
        k.dir(saltDustBand, 4),
      crisp:
        k.mark(blockOuter) +
        k.mark(leftFace, 0.95) +
        k.mark(rightFace, 0.95) +
        k.mark(sigilAll, 1, 1.1),
      specks: k.fill(stars, k.light) + k.fill(saltSpecks, "#FFFFFF"),
    };
  },
};
