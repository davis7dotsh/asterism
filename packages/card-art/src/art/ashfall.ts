import { circle, type Pt, sample, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const CHAR_SHADE = "#0B0910";
const CORE_HOT = "#FFF9EE";
const f1 = (v: number) => Math.round(v * 10) / 10;
const line = (pts: ReadonlyArray<Pt>) => "M" + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L");

/**
 * A tapering limb along a polyline: stays full through its lower two-thirds (pow 1.35) so limbs
 * hold solid dark mass at tiny size, then tapers cleanly to a point when w1 < 0.5.
 */
const limbShape = (ps: ReadonlyArray<Pt>, w0: number, w1: number) => {
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i < ps.length; i++) {
    const a = ps[Math.max(0, i - 1)]!;
    const b = ps[Math.min(ps.length - 1, i + 1)]!;
    const [x, y] = ps[i]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const t = i / (ps.length - 1);
    const w = i === ps.length - 1 && w1 < 0.5 ? 0 : w0 + (w1 - w0) * Math.pow(t, 1.35);
    left.push([x - ((b[1] - a[1]) / len) * w, y + ((b[0] - a[0]) / len) * w]);
    right.push([x + ((b[1] - a[1]) / len) * w, y - ((b[0] - a[0]) / len) * w]);
  }
  return line(left) + "L" + line([...right].reverse()).slice(1) + "Z";
};

/** Three irregular soft ash flake shapes so flakes never look stamped. */
const softFlake = (x: number, y: number, r: number, angleDeg: number, variant = 0) => {
  const rad = (angleDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const P = (u: number, v: number) =>
    `${f1(x + (u * c - v * s) * r)} ${f1(y + (u * s + v * c) * r)}`;
  if (variant === 1) {
    return (
      `M${P(-1.1, 0.2)}` +
      `C${P(-0.6, -0.75)} ${P(0.55, -0.7)} ${P(1.05, 0.05)}` +
      `C${P(0.65, 0.45)} ${P(0.05, 0.25)} ${P(-0.4, 0.55)}` +
      `C${P(-0.85, 0.72)} ${P(-1.2, 0.45)} ${P(-1.1, 0.2)}Z`
    );
  }
  if (variant === 2) {
    return (
      `M${P(-1.0, -0.15)}` +
      `C${P(-0.45, -0.82)} ${P(0.6, -0.5)} ${P(1.1, -0.1)}` +
      `C${P(0.85, 0.65)} ${P(-0.2, 0.85)} ${P(-0.85, 0.45)}` +
      `C${P(-1.1, 0.25)} ${P(-1.1, 0.0)} ${P(-1.0, -0.15)}Z`
    );
  }
  return (
    `M${P(-1.05, 0.05)}` +
    `C${P(-0.7, -0.7)} ${P(0.45, -0.78)} ${P(1.0, 0.0)}` +
    `C${P(0.6, 0.72)} ${P(-0.5, 0.68)} ${P(-1.05, 0.05)}Z`
  );
};

/** Small angled glowing wood splinter at (x, y), length l, angle deg. */
const splinter = (x: number, y: number, l: number, angleDeg: number) => {
  const rad = (angleDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const P = (u: number, v: number) => `${f1(x + u * c - v * s)} ${f1(y + u * s + v * c)}`;
  return `M${P(-l * 0.6, 0)}L${P(l * 0.1, -l * 0.28)}L${P(l * 0.65, 0.05)}L${P(0, l * 0.24)}Z`;
};

/**
 * Ashfall: a lone burnt tree rooted in a calm ash drift. Living fire cracks jaggedly up the grain
 * of its trunk into a splintered shoulder where one heavy limb has snapped away mid-fall, while a
 * single diagonal stream of soft pale ash flakes drifts across the night sky. Destroy an enemy card.
 */
export const ashfall: ArtPiece = {
  focus: [40, 204],
  draw: (p) => {
    const below = (ps: ReadonlyArray<Pt>) => {
      const seen = ps.filter(([x]) => x >= -14 && x <= 174);
      return line(seen) + "L174 252L-14 252Z";
    };

    const charPencil = p.mix(p.body, p.ink, 0.3);
    const charBark = p.mix(p.body, CHAR_SHADE, 0.35);
    const ashTone = p.mix(p.body, p.ink, 0.34);

    // --- Four clear stars in the dark upper sky (dropped at tiny).
    const stars = starField([
      [22, 32, 1.3],
      [50, 27, 1.1],
      [134, 34, 2.3],
      [142, 66, 1.3],
    ]);

    // --- One calm, lightly scumbled ash ground band trimmed to the art box.
    const ashBank = sample(
      [
        [-20, 197],
        [24, 193],
        [56, 189],
        [74, 187],
        [104, 191],
        [142, 195],
        [180, 197],
      ],
      6,
    );
    const bankBelow = below(ashBank);

    // --- Tree silhouette: organic gnarled trunk, asymmetric roots, solid tapering boughs.
    const trunk = limbShape(
      sample(
        [
          [70, 192],
          [69, 168],
          [72, 140],
          [74, 114],
          [72, 98],
        ],
        6,
      ),
      p.tiny ? 14.4 : 13.2,
      p.tiny ? 8.4 : 7.4,
    );

    const rootBase =
      "M34 195C46 193 55 186 60 173H82C84 182 88 188 97 192C91 195 82 194 72 195C58 195 45 198 34 195Z";
    const leftRoot = limbShape(
      sample(
        [
          [63, 186],
          [49, 191],
          [31, 196],
        ],
        4,
      ),
      p.tiny ? 5.0 : 4.2,
      0.3,
    );

    const leftBough = limbShape(
      sample(
        [
          [72, 110],
          [56, 94],
          [41, 80],
          [26, 68],
        ],
        6,
      ),
      p.tiny ? 7.6 : 6.4,
      0.3,
    );
    const upperLeftFork = limbShape(
      sample(
        [
          [54, 92],
          [50, 74],
          [50, 57],
        ],
        5,
      ),
      p.tiny ? 4.4 : 3.6,
      1.5,
    );
    const centerBough = limbShape(
      sample(
        [
          [73, 106],
          [73, 83],
          [77, 61],
          [83, 41],
        ],
        6,
      ),
      p.tiny ? 7.2 : 6.0,
      0.3,
    );
    const upperRightFork = limbShape(
      sample(
        [
          [75, 78],
          [90, 67],
          [104, 59],
        ],
        5,
      ),
      p.tiny ? 4.0 : 3.3,
      0.25,
    );
    const boughs = leftBough + upperLeftFork + centerBough + upperRightFork;

    const tearStub = "M76 112L90 116L93 118.4L89.6 120.8L91.8 123.6L87 125.6L76 130Z";
    const tearEdge = "M90 116L93 118.4L89.6 120.8L91.8 123.6L87 125.6";

    // Falling bough: substantial snapped limb.
    const fallenLimb =
      limbShape(
        sample(
          [
            [0, 0],
            [14, -2.5],
            [28, -1],
            [42, 4],
          ],
          6,
        ),
        p.tiny ? 6.6 : 5.8,
        0.3,
      ) +
      (p.tiny
        ? ""
        : limbShape(
            sample(
              [
                [16, -2],
                [21, -7],
                [26, -11],
              ],
              4,
            ),
            2.1,
            0.2,
          ));
    const fallenButt = "M-1.8 -5.0L-4.8 -1.4L-1.6 0.8L-3.8 4.4L2.0 5.2L3.8 0Z";
    const fallenBreakEdge = "M-1.8 -5.0L-4.8 -1.4L-1.6 0.8L-3.8 4.4L2.0 5.2";
    const fallen = (inner: string) => `<g transform="translate(109 144) rotate(62)">${inner}</g>`;

    // --- Single focal point: asymmetric jagged fire-crack climbing the grain into the break.
    const cleftOuter =
      "M69.2 185L68.0 173L66.8 162L69.4 154L67.6 144L70.6 134L75.6 125L86.4 119.2L79.6 127.6L76.6 135.5L78.0 144.5L75.2 152.5L76.2 162.5L73.2 174L69.2 185Z";
    const cleftCore =
      "M69.6 179L69.0 168L68.8 159L70.8 152L69.8 144L72.6 135L77.2 127L83.4 121.8L77.8 129.2L75.0 137L75.8 145L73.6 153L74.2 162L71.8 172L69.6 179Z";
    const cleftHot =
      "M69.9 174L69.6 164L70.2 155L71.4 148L71.0 142L73.6 134L78.4 126.4L75.4 134.5L74.0 143L74.4 151L73.0 160L71.6 169L69.9 174Z";

    const barkCuts =
      "M62.5 184C63.6 171 63.2 158 65.0 145M79.6 182C78.8 170 79.4 158 78.8 146M66.2 124C63.8 114 58.6 105 53 96M76.2 102C75.8 90 76.8 78 79.0 66";
    const innerRim = "M65.6 172C64.8 161 65.6 149 67.6 138M78.2 170C79.0 159 78.8 147 77.6 137";

    const motionTicks = "M101 127Q108 131 111 138M111 131Q117 136 120 143";
    const breakSplinters =
      splinter(97, 127, p.tiny ? 4.4 : 3.2, 40) + (p.tiny ? "" : splinter(102, 134, 2.5, 58));
    const breakGlints =
      star4(90.5, 119.5, p.tiny ? 2.8 : 2.1, 0.28) + star4(107.5, 141.5, p.tiny ? 2.6 : 1.9, 0.28);

    // Sparse light-pressure falling ash flecks drifting upper-left -> lower-right.
    const airFlakes: ReadonlyArray<
      readonly [number, number, number, number, number, number, boolean]
    > = [
      [18, 44, 3.2, 28, 0.62, 1, true],
      [35, 52, 2.6, 36, 0.52, 2, true],
      [27, 34, 2.0, 22, 0.4, 0, false],
      [62, 54, 2.4, 32, 0.48, 1, false],
      [67, 74, 1.8, 26, 0.4, 2, false],
      [97, 83, 2.8, 34, 0.62, 2, true],
      [115, 96, 2.3, 26, 0.56, 1, true],
      [108, 107, 1.6, 38, 0.44, 0, false],
      [131, 114, 2.4, 30, 0.6, 1, true],
      [138, 134, 1.9, 34, 0.52, 2, false],
      [142, 158, 1.8, 28, 0.54, 1, true],
      [133, 174, 1.5, 24, 0.44, 0, false],
    ];

    const renderAirFlakes = airFlakes
      .filter((f) => !p.tiny || f[6])
      .map(([x, y, r, a, o, v]) =>
        p.pencil(softFlake(x, y, p.tiny ? r * 1.15 : r, a, v), {
          color: p.ink,
          pressure: p.tiny ? Math.min(0.86, o + 0.16) : Math.min(0.82, o + 0.08),
          angle: a,
        }),
      )
      .join("");

    const heartSparks = p.tiny ? "" : star4(82, 141, 1.5, 0.28) + star4(62, 150, 1.2, 0.28);

    // Tapered central ember strokes climbing smoothly along the fissure.
    const cleftSpine = "M69.6 181C69.4 170 69.8 160 71 151C71.6 143 74.2 134 80.5 123.5";
    const cleftGlowLines = "M65.8 175C65.2 163 66 150 68.5 137M78.6 171C79.4 159 79.2 147 78 135";
    // Broken mid-light bark edge strokes along the main fork and snapped limb so upper branches resolve cleanly in every suit.
    const forkHighlight = "M74.5 104C74.5 84 77.5 64 82.5 44M68 106C54 93 41 81 28 70";
    const groundFanGlow = "M64 191L44 199M71 190L62 201M78 190L85 201M85 191L103 199";

    // Crisp drawn bone contour lifting the dark tree off the night sky at 72px and 150px.
    const outlineW = p.tiny ? 4.3 : p.weight("m") * 1.72;
    const outlineParts = [`${trunk}${boughs}${leftRoot}`, tearStub, rootBase];
    const boneBackdrop = (parts: ReadonlyArray<string>) =>
      parts
        .map(
          (d) => p.line(d, { color: p.ink, weight: outlineW, pressed: false }) + p.dark(d, p.ink),
        )
        .join("");

    // Dark pencil fill following each limb's grain: visible dark charcoal bark strokes over bare paper.
    const charLimb = (d: string, angle: number) =>
      p.dark(d, CHAR_SHADE) +
      p.pencil(d, {
        color: charBark,
        pressure: 0.72,
        angle,
        over: { color: charPencil, pressure: 0.46, angle: angle + 4 },
      });

    return (
      // --- Sky: quiet dark night sky with stars and a soft centred radial scumble (no cross-hatch maze).
      p.stars(stars) +
      p.scumble(73, 146, 28, 30, { color: p.accent, pressure: 0.34, angle: -34 }) +
      p.scumble(74, 114, 24, 26, { color: p.body, pressure: 0.34, angle: -24 }) +
      // --- Ground: lightly scumbled ash drift with warm ember light fanning out from the trunk base.
      p.dark(bankBelow, CHAR_SHADE) +
      p.pencil(bankBelow, {
        color: ashTone,
        pressure: 0.34,
        angle: 2,
        fade: { top: 34 },
      }) +
      p.scumble(34, 203, 42, 10, { color: p.ink, pressure: 0.16, angle: 2 }) +
      p.scumble(118, 205, 44, 10, { color: p.ink, pressure: 0.15, angle: -2 }) +
      p.pencil(bankBelow, {
        color: p.accent,
        pressure: 0.56,
        angle: 2,
        fade: { at: [72, 190], r: 34 },
      }) +
      (p.tiny
        ? ""
        : p.line(groundFanGlow, { color: p.light, weight: 1.5, opacity: 0.48, taper: "end" })) +
      p.h(
        line(ashBank.map(([x, y]) => [x, y + 9] as Pt)) +
          line(ashBank.map(([x, y]) => [x, y + 20] as Pt)),
      ) +
      p.l(line(ashBank)) +
      // --- Dead tree in dark pencil following trunk and bough grain ---
      boneBackdrop(outlineParts) +
      charLimb(trunk, 87) +
      charLimb(leftBough, 44) +
      charLimb(upperLeftFork, 86) +
      charLimb(centerBough, -80) +
      charLimb(upperRightFork, -34) +
      charLimb(leftRoot, -16) +
      charLimb(tearStub, 12) +
      charLimb(rootBase, 5) +
      // Warm suit-colour ember light catching the bark lips & inner right trunk facing the crack.
      p.pencil(trunk, {
        color: p.accent,
        pressure: 0.68,
        angle: 87,
        fade: { at: [75, 146], r: 24 },
      }) +
      p.pencil(tearStub, {
        color: p.accent,
        pressure: 0.58,
        angle: 14,
        fade: { at: [89, 121], r: 14 },
      }) +
      p.line(forkHighlight, {
        color: p.ink,
        weight: p.tiny ? 1.4 : 0.9,
        opacity: p.tiny ? 0.55 : 0.48,
        taper: "both",
      }) +
      (p.tiny
        ? ""
        : p.f(barkCuts) +
          p.line(innerRim, { color: p.accent, weight: 1.15, opacity: 0.72, taper: "both" }) +
          p.line(cleftGlowLines, { color: p.light, weight: 0.9, opacity: 0.52, taper: "both" })) +
      // --- THE ONLY BURNISHED BRIGHT: smooth tapered hot ember fissure climbing the trunk grain ---
      p.dark(cleftOuter, CHAR_SHADE) +
      p.line(cleftOuter, { color: CHAR_SHADE, weight: p.tiny ? 2.4 : 1.6, pressed: false }) +
      p.pencil(cleftOuter, { color: p.accent, pressure: 1, angle: 86 }) +
      p.pencil(cleftCore, { color: p.light, pressure: 1, angle: 88 }) +
      p.pencil(cleftHot, { color: CORE_HOT, pressure: 1, angle: 89 }) +
      (p.tiny
        ? ""
        : p.line(cleftSpine, { color: p.accent, weight: 4.2, opacity: 0.55, taper: "both" }) +
          p.line(cleftSpine, { color: p.light, weight: 2.6, opacity: 0.85, taper: "both" }) +
          p.line(cleftSpine, { color: CORE_HOT, weight: 1.5, opacity: 0.98, taper: "both" })) +
      p.scumble(73, 146, 13, 18, { color: p.light, pressure: 0.44, angle: 86 }) +
      // --- Torn break edge, motion ticks, splinters, and snapped falling limb ---
      p.line(tearEdge, { color: p.accent, weight: p.tiny ? 2.2 : 1.5 }) +
      (p.tiny
        ? ""
        : p.line(tearEdge, { color: CORE_HOT, weight: 0.75 }) +
          p.line(motionTicks, {
            weight: p.weight("m") * 0.78,
            opacity: 0.72,
            taper: "both",
          })) +
      fallen(
        boneBackdrop([fallenLimb, fallenButt]) +
          charLimb(fallenLimb, 4) +
          charLimb(fallenButt, 12) +
          p.line(fallenBreakEdge, { color: p.accent, weight: p.tiny ? 2.2 : 1.5 }) +
          (p.tiny ? "" : p.line(fallenBreakEdge, { color: CORE_HOT, weight: 0.7 })),
      ) +
      p.pencil(breakSplinters, { color: p.accent, pressure: 0.96, angle: 44 }) +
      p.pencil(breakSplinters, { color: p.light, pressure: 0.78, angle: 44 }) +
      p.pencil(breakGlints, { color: CORE_HOT, pressure: 1 }) +
      // --- Sparse light falling ash flecks + tiny sparks ---
      renderAirFlakes +
      (heartSparks ? p.pencil(heartSparks, { color: p.accent, pressure: 0.9 }) : "")
    );
  },
  reference: (k) => {
    const [vx, vw] = [k.view.x, k.view.w];
    const xEnd = vx + vw;
    const suit = k.scheme.pattern;

    // Cool pale ash drifts (gives Ember its needed cool contrast note!) and sculpted charcoal bark planes.
    const ashTop = "#DEDBD4";
    const ashMid = k.mix("#ABA8A4", k.suit.mid, 0.25);
    const ashShadow = k.mix("#5B585B", k.suit.dark, 0.45);
    const charDeep = k.mix("#141116", k.suit.deep, 0.35);
    const charPlane = k.mix("#4B474D", k.local.ash, 0.28);
    const charWarm = k.mix("#5E483C", k.local.bark, 0.35);
    const dullRed = k.mix(k.local.ember, k.local.wine, 0.42);

    // 1. Full-bleed sculpted pale ash drifts across the ground.
    const ashBank = sample(
      [
        [vx - 4, 197],
        [24, 192.5],
        [56, 188.5],
        [74, 186.5],
        [104, 190.5],
        [142, 194.5],
        [xEnd + 4, 197],
      ],
      6,
    );
    const driftMid = sample(
      [
        [vx - 4, 206],
        [30, 201],
        [76, 207],
        [124, 202.5],
        [xEnd + 4, 208],
      ],
      5,
    );
    const driftLow = sample(
      [
        [vx - 4, 218],
        [46, 214],
        [98, 219],
        [152, 215],
        [xEnd + 4, 220],
      ],
      5,
    );
    const belowFull = (ps: ReadonlyArray<Pt>) => `${line(ps)}L${xEnd + 4} 244L${vx - 4} 244Z`;
    const bankBelow = belowFull(ashBank);
    const driftMidBelow = belowFull(driftMid);
    const driftLowBelow = belowFull(driftLow);

    // 2. Dead charred tree geometry matching draw().
    const trunk = limbShape(
      sample(
        [
          [70, 192],
          [69, 168],
          [72, 140],
          [74, 114],
          [72, 98],
        ],
        6,
      ),
      14.2,
      8.0,
    );
    const rootBase =
      "M34 195C46 193 55 186 60 173H82C84 182 88 188 97 192C91 195 82 194 72 195C58 195 45 198 34 195Z";
    const leftRoot = limbShape(
      sample(
        [
          [63, 186],
          [49, 191],
          [31, 196],
        ],
        4,
      ),
      4.5,
      0.3,
    );
    const leftBough = limbShape(
      sample(
        [
          [72, 110],
          [56, 94],
          [41, 80],
          [26, 68],
        ],
        6,
      ),
      6.8,
      0.3,
    );
    const upperLeftFork = limbShape(
      sample(
        [
          [54, 92],
          [50, 74],
          [50, 57],
        ],
        5,
      ),
      3.9,
      1.4,
    );
    const centerBough = limbShape(
      sample(
        [
          [73, 106],
          [73, 83],
          [77, 61],
          [83, 41],
        ],
        6,
      ),
      6.5,
      0.3,
    );
    const upperRightFork = limbShape(
      sample(
        [
          [75, 78],
          [90, 67],
          [104, 59],
        ],
        5,
      ),
      3.6,
      0.25,
    );
    const tearStub = "M76 111L91 115L95 118L90.5 121L93.5 124.5L88 126.5L76 131Z";
    const tearEdge = "M91 115L95 118L90.5 121L93.5 124.5L88 126.5";

    // Grounded snapped branch resting angled from the trunk base onto the pale ash drift (reads unmistakably as a fallen branch, never a floating bird!).
    const fallenMain = limbShape(
      sample(
        [
          [0, 0],
          [16, -2],
          [34, 1],
          [52, 6],
        ],
        6,
      ),
      5.8,
      0.3,
    );
    const fallenTwig1 = limbShape(
      sample(
        [
          [16, -1.5],
          [26, -11],
          [38, -21],
        ],
        5,
      ),
      2.6,
      0.2,
    );
    const fallenTwig2 = limbShape(
      sample(
        [
          [31, 1],
          [39, -5],
          [46, -10],
        ],
        4,
      ),
      1.8,
      0.2,
    );
    const fallenButt = "M-1.8 -5.4L-5.6 -1.8L-1.8 0.8L-4.4 4.6L2.0 5.4L4.0 0Z";
    const fallenBreakEdge = "M-1.8 -5.4L-5.6 -1.8L-1.8 0.8L-4.4 4.6L2.0 5.4";
    // Grounded on the ash drift to the right of the trunk, angling down-right into the pale ash!
    const placeFallen = (svg: string) => `<g transform="translate(98 166) rotate(32)">${svg}</g>`;

    // 3. Blazing ember fissure splitting the charred trunk.
    const cleftOuter =
      "M69.2 186L67.6 173L66.4 162L69.2 154L67.2 144L70.4 134L75.4 125L88.5 118.5L80.5 128L77 136L78.4 145L75.6 153L76.6 163L73.6 174L69.2 186Z";
    const cleftCore =
      "M69.6 180L68.8 168L68.6 159L70.8 152L69.8 144L72.6 135L77.2 127L84.8 121.2L78 129.4L75.2 137L76 145L73.8 153L74.4 162L72 172L69.6 180Z";
    const cleftHot =
      "M69.9 174L69.6 164L70.2 155L71.4 148L71.0 142L73.6 134L79.2 126L75.6 134.5L74.2 143L74.6 151L73.2 160L71.6 169L69.9 174Z";

    const treeParts = [
      trunk,
      rootBase,
      leftRoot,
      leftBough,
      upperLeftFork,
      centerBough,
      upperRightFork,
      tearStub,
    ];
    const treeAll = treeParts.join("");

    // Broad broken charcoal-grey & warm-char bark planes running up the trunk & boughs for painterly wood volume.
    const barkPlaneUpperLeft = "M60.5 102L69 102L67 148L59 144Z";
    const barkPlaneLowerRight = "M76 144L83 146L82 184L74.5 182Z";
    const barkPlaneMidWarm = "M62 148L67.5 148L66.5 178L60.5 176Z";
    const barkPlaneBough = "M30 70L54 88L50 93L28 74ZM72 78L77 56L80 57L76 80Z";

    // 4. Sparse irregular grey ash smudge flecks (laid cleanly as specks with varied angles & cool ash tones, no crater halos!).
    const ashFlecksLight = [
      [20, 56, 1.9, 34, 1],
      [42, 74, 1.5, 22, 2],
      [98, 86, 2.0, 38, 2],
      [116, 102, 1.7, 26, 1],
      [130, 120, 1.8, 32, 0],
      [142, 146, 1.5, 28, 1],
      [28, 128, 1.6, 24, 1],
      [112, 140, 1.5, 36, 2],
    ]
      .map(([x, y, r, a, v]) => softFlake(x!, y!, r!, a!, v!))
      .join("");
    const ashFlecksMid = [
      [32, 42, 1.5, 28, 0],
      [104, 68, 1.5, 34, 1],
      [124, 90, 1.4, 24, 2],
      [138, 110, 1.4, 30, 0],
      [148, 132, 1.3, 26, 1],
      [16, 98, 1.4, 32, 2],
      [46, 146, 1.3, 28, 0],
    ]
      .map(([x, y, r, a, v]) => softFlake(x!, y!, r!, a!, v!))
      .join("");
    const emberSparks =
      splinter(94, 124, 3.0, 38) + splinter(98, 134, 2.4, 54) + circle(91, 120, 1.2);

    const picture =
      // 1. Suit night sky: smoky lift behind the tree + smouldering dull red horizon.
      k.sky({
        horizon: 184,
        lift: suit === "ember" ? 0.36 : 0.44,
        glow: { at: [74, 132], r: 92, color: k.suit.haze, strength: suit === "ember" ? 0.46 : 0.5 },
      }) +
      k.soft(
        `<rect x="${vx}" y="158" width="${vw}" height="38" fill="${k.lin(
          [0, 158],
          [0, 196],
          [
            [0, dullRed, 0],
            [0.55, dullRed, suit === "ember" ? 0.62 : 0.62],
            [1, k.local.ember, suit === "ember" ? 0.68 : 0.58],
          ],
        )}"/>`,
        6,
      ) +
      k.soft(
        `<ellipse cx="68" cy="108" rx="56" ry="54" fill="${k.suit.bright}" opacity="0.32"/>`,
        9,
      ) +
      // 2. Sculpted cool pale grey-white ash drifts on the ground + warm ember glow pooling around the roots.
      k.fill(
        bankBelow,
        k.lin(
          [0, 186],
          [0, 208],
          [
            [0, ashTop],
            [0.5, ashMid],
            [1, ashShadow],
          ],
        ),
      ) +
      k.fill(
        driftMidBelow,
        k.lin(
          [0, 200],
          [0, 224],
          [
            [0, k.mix(ashTop, ashMid, 0.35)],
            [0.55, ashShadow],
            [1, k.suit.deep],
          ],
        ),
      ) +
      k.fill(
        driftLowBelow,
        k.lin(
          [0, 214],
          [0, 240],
          [
            [0, ashShadow],
            [1, k.suit.deep],
          ],
        ),
      ) +
      // Soft sculpted ash mounds breaking up flat horizontal ground bands.
      k.soft(`<ellipse cx="26" cy="197" rx="34" ry="6" fill="${ashTop}" opacity="0.65"/>`, 2.2) +
      k.soft(`<ellipse cx="132" cy="198" rx="38" ry="6.5" fill="${ashTop}" opacity="0.6"/>`, 2.4) +
      k.soft(k.line(line(ashBank), "#EDEAE4", 2.4, 0.78), 0.7) +
      k.soft(
        `<ellipse cx="70" cy="195" rx="34" ry="5.5" fill="${k.suit.deep}" opacity="0.78"/>`,
        2.2,
      ) +
      // Grounded cast shadow under the fallen branch resting on the ash drift.
      k.soft(
        `<ellipse cx="122" cy="193" rx="28" ry="4.5" fill="${k.suit.deep}" opacity="0.72"/>`,
        2.0,
      ) +
      k.glow(72, 190, 30, k.local.flameEdge, 0.55) +
      // 3. Dead charred tree built from separate limb fills + sculpted charcoal/warm-bark planes.
      treeParts.map((d) => k.fill(d, charDeep)).join("") +
      k.clip(
        trunk,
        k.soft(k.fill(barkPlaneUpperLeft, charPlane, 0.82), 1.4) +
          k.soft(k.fill(barkPlaneMidWarm, charWarm, 0.75), 1.4) +
          k.soft(k.fill(barkPlaneLowerRight, charWarm, 0.72), 1.4) +
          k.line("M63 114V176M79 138V184", charPlane, 1.4, 0.5) +
          k.soft(k.fill(cleftOuter, k.local.ember, 0.92), 2.8),
      ) +
      k.clip(leftBough + centerBough, k.soft(k.fill(barkPlaneBough, charPlane, 0.72), 1.0)) +
      k.clip(
        tearStub,
        k.soft(
          `<ellipse cx="89" cy="121" rx="7.5" ry="6.5" fill="${k.local.ember}" opacity="0.88"/>`,
          2.0,
        ),
      ) +
      // 4. Blazing orange-red ember crack splitting the trunk + hottest ember on the torn stump.
      k.glow(73, 146, 22, k.local.flameEdge, 0.44) +
      k.glow(91, 121, 16, k.local.flame, 0.52) +
      k.fill(cleftOuter, k.local.ember) +
      k.fill(cleftCore, k.local.flameEdge) +
      k.fill(
        cleftHot,
        k.lin(
          [72, 124],
          [70, 176],
          [
            [0, "#FFFDF2"],
            [0.45, k.local.flameCore],
            [1, k.local.flame],
          ],
        ),
      ) +
      k.soft(k.line(tearEdge, k.local.flameEdge, 3.4, 0.92), 1.0) +
      k.line(tearEdge, k.local.flameCore, 1.5, 0.95) +
      // 5. Grounded fallen charred branch angled onto the pale ash drift, break face smouldering orange.
      placeFallen(
        k.fill(fallenMain, charDeep) +
          k.fill(fallenTwig1, charDeep) +
          k.fill(fallenTwig2, charDeep) +
          k.fill(fallenButt, charDeep) +
          k.clip(fallenMain, k.soft(k.fill("M4 -4.5H36V-0.5H4Z", charPlane, 0.72), 1.0)) +
          k.soft(k.line(fallenBreakEdge, k.local.ember, 3.4, 0.9), 1.0) +
          k.line(fallenBreakEdge, k.local.flameEdge, 1.4, 0.88),
      );

    return {
      picture,
      salience:
        k.focus(74, 144, 34, 48) +
        k.focus(114, 174, 30, 26, 0.84) +
        k.mark(treeAll, 0.78, 2.2) +
        placeFallen(k.mark(fallenMain + fallenTwig1 + fallenTwig2 + fallenButt, 0.85, 2.2)),
      direction:
        k.dir(bankBelow, 2) +
        k.dir(trunk, 87) +
        k.dir(leftBough, 44) +
        k.dir(upperLeftFork, 86) +
        k.dir(centerBough, -80) +
        k.dir(upperRightFork, -34) +
        k.dir(tearStub, 12) +
        placeFallen(k.dir(fallenMain, 34)),
      crisp:
        k.mark(cleftCore) +
        k.mark(cleftHot) +
        k.mark(trunk + leftBough + centerBough, 0.72) +
        placeFallen(k.mark(fallenMain + fallenTwig1, 0.78)),
      specks:
        k.fill(ashFlecksMid, "#ADA8A2") +
        k.fill(ashFlecksLight, "#D6D1CA") +
        k.fill(emberSparks, k.local.flame),
    };
  },
};
