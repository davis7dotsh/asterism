import { circle, crescent, type Pt, sample, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const CHALK = "#FBF7EC";
const STUB_LIT = "#F3ECDC";
const STUB_BODY = "#E5DBC6";
const STUB_SHADE = "#B9AE96";
const STUB_SHADOW = "#6A604E";
const NIGHT = "#050408";
const f1 = (v: number) => Math.round(v * 10) / 10;
const line = (pts: ReadonlyArray<Pt>) => "M" + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L");

/**
 * Chalk Sigil: a weathered standing stone sunk into a dark moor. A lozenge sigil has just been
 * chalked across its dark face; chalk dust drifts from the tapered finishing stroke down toward
 * the snapped chalk stub at its foot.
 */
export const chalkSigil: ArtPiece = {
  focus: [40, 196],
  draw: (p) => {
    // Suit-tinted mineral pencils: shaded obsidian right plane that stays readable as stone mass,
    // dark suit-slate front face so the dusty chalk blazes, and a moonlit crown & left flank.
    const stoneDeep = p.mix(p.body, NIGHT, 0.48);
    const stoneShadow = p.mix(p.body, p.accent, 0.24);
    const stoneFace = p.mix(p.body, p.accent, 0.18);
    const stoneBevel = p.mix(p.body, p.accent, 0.36);
    const stoneTopMid = p.mix(p.body, p.accent, 0.3);
    const stoneTopLit = p.mix(p.body, p.accent, 0.44);
    const earthMid = p.mix(p.body, NIGHT, 0.32);
    const earthDeep = p.mix(p.body, NIGHT, 0.62);
    const hillTone = p.mix(p.body, p.accent, 0.22);
    const tuftFill = p.mix(p.body, p.accent, 0.36);
    const tinyRim = p.mix(p.mix(p.body, p.accent, 0.45), p.ink, 0.24);

    const topLeft: Pt[] = [
      [58, 61],
      [64, 46],
      [77, 36],
      [81, 39],
      [75, 53],
    ];
    const topRight: Pt[] = [
      [77, 36],
      [90, 39],
      [95, 45],
      [101, 44],
      [108, 53],
      [94, 58],
      [75, 53],
    ];
    const frontFace: Pt[] = [
      [58, 61],
      [75, 53],
      [94, 58],
      [97, 84],
      [95, 92],
      [99, 126],
      [98, 136],
      [102, 168],
      [104, 188],
      [43, 188],
      [42, 158],
      [46, 140],
      [43, 132],
      [48, 100],
      [52, 76],
    ];
    const sidePlane: Pt[] = [
      [94, 58],
      [108, 53],
      [112, 76],
      [110, 84],
      [116, 112],
      [121, 124],
      [119, 134],
      [124, 160],
      [127, 184],
      [104, 188],
      [102, 168],
      [98, 136],
      [99, 126],
      [95, 92],
      [97, 84],
    ];
    const leftBevel: Pt[] = [
      [58, 61],
      [65, 58.5],
      [60, 80],
      [56, 108],
      [53, 138],
      [50.5, 166],
      [51, 188],
      [43, 188],
      [42, 158],
      [46, 140],
      [43, 132],
      [48, 100],
      [52, 76],
    ];
    const outerRim: Pt[] = [
      [43, 187],
      [42, 158],
      [46, 140],
      [43, 132],
      [48, 100],
      [52, 76],
      [58, 61],
      [64, 46],
      [77, 36],
      [90, 39],
      [95, 45],
      [101, 44],
      [108, 53],
      [112, 76],
      [110, 84],
      [116, 112],
      [121, 124],
      [119, 134],
      [124, 160],
      [127, 183],
    ];

    const topLeftD = line(topLeft) + "Z";
    const topRightD = line(topRight) + "Z";
    const frontD = line(frontFace) + "Z";
    const sideD = line(sidePlane) + "Z";
    const bevelD = line(leftBevel) + "Z";
    const silFillD = line([...outerRim, [104, 188]]) + "Z";
    const outerStrokeD = line(outerRim);
    const browRidge = "M58 61L75 53L94 58";
    const arrisRidge = "M94 58L97 84L95 92L99 126L98 136L102 168L104 186";
    const topBackEdge = "M94 58L108 53";
    const topCrease = "M77 36L75 53";

    const cracks =
      "M65 58L68 67L65 74" +
      "M95 74L90 80L92 86" +
      "M46 140L52 144L50 151" +
      "M100 156L95 163L97 170";
    const sideMarks = "M110 84L103 88L99 95" + "M119 124L111 129L105 135" + "M122 158L114 164";

    // Freshly chalked lozenge sigil: dusty, broken white chalk strokes dragged over coarse stone.
    const sx = 73;
    const sy = 117;
    const firstStrokes =
      `M${f1(sx - 20.4)} ${f1(sy + 1.0)}Q${f1(sx - 9.2)} ${f1(sy - 14.6)} ${f1(sx + 2.3)} ${f1(sy - 31.2)}` +
      `M${f1(sx - 1.5)} ${f1(sy - 30.2)}Q${f1(sx + 10.8)} ${f1(sy - 13.6)} ${f1(sx + 21.4)} ${f1(sy + 2.2)}` +
      `M${f1(sx - 20.6)} ${f1(sy - 1.4)}Q${f1(sx - 10.4)} ${f1(sy + 14.8)} ${f1(sx + 1.4)} ${f1(sy + 29.8)}`;
    const finishStrokeCenter = `M${f1(sx + 20.4)} ${f1(sy - 1.2)}Q${f1(sx + 9.2)} ${f1(sy + 15.0)} ${f1(sx - 4.6)} ${f1(sy + 34.2)}`;
    const finishTaperFill =
      `M${f1(sx + 21.6)} ${f1(sy - 0.3)}` +
      `Q${f1(sx + 10.6)} ${f1(sy + 15.8)} ${f1(sx - 4.6)} ${f1(sy + 34.4)}` +
      `Q${f1(sx + 7.4)} ${f1(sy + 14.0)} ${f1(sx + 19.0)} ${f1(sy - 2.1)}Z`;
    const sigilClean = `M${sx} ${sy - 28}L${sx + 19.5} ${sy}L${sx} ${sy + 28}L${sx - 19.5} ${sy}Z`;
    const tinyInnerSolid = `M${sx} ${sy - 11.5}L${sx + 8} ${sy}L${sx} ${sy + 11.5}L${sx - 8} ${sy}Z`;
    const doubleStroke =
      `M${f1(sx + 2.0)} ${f1(sy - 25.0)}Q${f1(sx + 10.8)} ${f1(sy - 12.2)} ${f1(sx + 17.8)} ${f1(sy - 1.0)}` +
      `M${f1(sx - 17.8)} ${f1(sy + 2.2)}Q${f1(sx - 10.0)} ${f1(sy + 13.8)} ${f1(sx - 2.6)} ${f1(sy + 24.4)}`;
    const innerLozenge =
      `M${f1(sx - 1.1)} ${f1(sy - 14.0)}Q${f1(sx + 4.8)} ${f1(sy - 6.0)} ${f1(sx + 9.2)} ${f1(sy + 0.4)}` +
      `Q${f1(sx + 4.2)} ${f1(sy + 6.8)} ${f1(sx + 0.1)} ${f1(sy + 12.8)}` +
      `Q${f1(sx - 4.9)} ${f1(sy + 6.0)} ${f1(sx - 9.1)} ${f1(sy - 0.3)}` +
      `Q${f1(sx - 4.2)} ${f1(sy - 6.4)} ${f1(sx + 0.9)} ${f1(sy - 13.8)}`;
    const innerDot = circle(sx, sy, 2.8);
    // Short ragged stone-tooth skips slicing across the dry chalk (replaces round punched dots).
    const chalkSkips =
      `M${f1(sx + 7.6)} ${f1(sy - 15.8)}L${f1(sx + 10.4)} ${f1(sy - 13.6)}` +
      `M${f1(sx + 13.0)} ${f1(sy - 7.8)}L${f1(sx + 15.6)} ${f1(sy - 5.6)}` +
      `M${f1(sx + 11.0)} ${f1(sy + 11.8)}L${f1(sx + 8.4)} ${f1(sy + 14.4)}` +
      `M${f1(sx - 10.2)} ${f1(sy + 13.8)}L${f1(sx - 7.4)} ${f1(sy + 16.4)}` +
      `M${f1(sx - 14.4)} ${f1(sy - 6.8)}L${f1(sx - 11.8)} ${f1(sy - 9.4)}` +
      `M${f1(sx - 6.6)} ${f1(sy - 19.4)}L${f1(sx - 3.8)} ${f1(sy - 21.6)}` +
      `M${f1(sx + 4.2)} ${f1(sy + 20.6)}L${f1(sx + 1.4)} ${f1(sy + 23.0)}` +
      `M${f1(sx - 16.0)} ${f1(sy + 5.0)}L${f1(sx - 13.4)} ${f1(sy + 7.4)}`;

    const dustCluster = [
      [69.8, 153.2, 1.35],
      [73.2, 155.8, 1.05],
      [67.2, 157.4, 0.9],
      [71.0, 159.6, 1.2],
      [75.4, 160.2, 0.8],
      [65.8, 152.2, 0.7],
      [78.8, 174.2, 1.15],
      [83.4, 178.6, 0.95],
    ]
      .map(([x, y, r]) => circle(x!, y!, r!))
      .join("");
    const dustWisp = "M70 151.5Q71.5 157.5 73.5 162.5";

    const clipX = (ps: ReadonlyArray<Pt>) => ps.filter(([x]) => x >= -16 && x <= 176);
    const hill = clipX(
      sample(
        [
          [-40, 170],
          [10, 165],
          [75, 171],
          [145, 163],
          [200, 169],
        ],
        6,
      ),
    );
    const mound = clipX(
      sample(
        [
          [-40, 189],
          [16, 186],
          [52, 183],
          [96, 183],
          [140, 188],
          [200, 192],
        ],
        6,
      ),
    );
    const lowerBank = clipX(
      sample(
        [
          [-40, 203],
          [28, 200],
          [84, 202],
          [140, 199],
          [200, 204],
        ],
        6,
      ),
    );
    const below = (pts: ReadonlyArray<Pt>) => line(pts) + "L176 250L-16 250Z";

    const footLip = "M38 188C58 184 92 184 130 184L132 194C98 196 60 195 38 193Z";
    const footEdge = "M41 188C60 185 92 185 127 184";
    const blade = (x: number, y: number, h: number, lean: number) =>
      `M${f1(x - 1.2)} ${y}Q${f1(x + lean * 0.4 - 0.4)} ${f1(y - h * 0.6)} ${f1(x + lean)} ${f1(y - h)}Q${f1(x + lean * 0.3 + 0.8)} ${f1(y - h * 0.5)} ${f1(x + 1.2)} ${y}Z`;
    const baseTufts =
      blade(41, 189, 12, -5.5) +
      blade(45, 189, 10, -2.0) +
      blade(49, 190, 8, 2.2) +
      blade(59, 190, 6.5, -1.5) +
      blade(123, 186, 11, 2.5) +
      blade(127, 186, 9, 5.2);

    const stubBody =
      "M85.2 190.2L89.8 188.2L103.6 182.6L108.2 185.0L107.0 189.8L92.4 195.6L87.4 195.2L84.4 192.6Z";
    const stubTop = "M85.2 190.2L89.8 188.2L103.6 182.6L105.6 185.4L90.8 191.4Z";
    const stubShade = "M90.8 191.4L105.6 185.4L108.2 185.0L107.0 189.8L92.4 195.6L87.4 195.2Z";
    const stubSnap = "M103.6 182.6L108.2 185.0L107.0 189.8L104.2 187.4L102.8 185.0Z";
    const chalkChips =
      "M79.4 193.6L82.2 192.6L82.8 194.8L80.0 195.4Z" +
      "M110.6 188.0L113.0 187.4L113.4 189.2L111.0 189.5Z";
    const chalkScuff = "M78 194.2Q86 196.4 97 196.0Q88 198.2 76 195.6Z";

    const skyLayer =
      p.scumble(34, 60, 26, 22, { color: p.accent, pressure: 0.14, angle: -24 }) +
      p.scumble(128, 70, 24, 26, { color: p.accent, pressure: 0.13, angle: 20 }) +
      p.stars(
        starField([
          [139, 58, 1.4],
          [136, 33, 1.2],
          [143, 78, 1.1],
          [22, 94, 1.1],
          [142, 114, 1.2],
          [24, 138, 1.0],
          [139, 146, 1.0],
        ]),
      ) +
      (p.tiny
        ? ""
        : p.pencil(star4(128, 46, 5.2, 0.2), { color: p.light, pressure: 0.92 }) +
          p.glow(28, 47, 12, 0.16) +
          p.pencil(crescent(28, 47, 7.4, 1.54), { color: p.light, pressure: 0.9, angle: -42 }) +
          p.f(crescent(28, 47, 7.4, 1.54)));

    const moorLayer =
      p.dark(below(hill), p.mix(p.body, NIGHT, 0.24)) +
      p.pencil(below(hill), { color: hillTone, pressure: 0.42, angle: 4, fade: { top: 20 } }) +
      p.f(line(hill)) +
      p.dark(below(mound), earthMid) +
      p.pencil(below(mound), { color: hillTone, pressure: 0.34, angle: -4, fade: { top: 20 } }) +
      p.dark(below(lowerBank), earthDeep) +
      p.pencil(below(lowerBank), { color: p.body, pressure: 0.26, angle: 3, fade: { top: 18 } }) +
      p.f(line(mound)) +
      p.h(line(lowerBank)) +
      p.scumble(88, 188, 44, 6.5, { color: NIGHT, pressure: 0.82, angle: 2 });

    // Standing stone: each facet stroked in its own direction; shadow side holds mass against the sky.
    const stoneLayer =
      p.dark(silFillD, stoneDeep) +
      // Shadow side: visible angled mineral strokes with a darker night pencil toward the far right edge.
      p.pencil(sideD, {
        color: stoneShadow,
        pressure: 0.56,
        angle: 58,
        over: {
          color: NIGHT,
          pressure: 0.58,
          angle: 40,
          fade: { from: [127, 120], to: [104, 118] },
        },
      }) +
      // Main dark front face: vertical mineral grain, moonlit gently on the left flank and deepened toward the arris.
      p.pencil(frontD, {
        color: stoneFace,
        pressure: 0.58,
        angle: 87,
        over: {
          color: NIGHT,
          pressure: 0.42,
          angle: 78,
          fade: { from: [102, 122], to: [68, 120] },
        },
      }) +
      p.pencil(frontD, {
        color: stoneBevel,
        pressure: 0.42,
        angle: -64,
        fade: { from: [50, 116], to: [72, 118] },
      }) +
      // Moonlit left bevel: wider slanted facet catching moonlight.
      p.pencil(bevelD, {
        color: stoneBevel,
        pressure: 0.72,
        angle: -54,
        over: {
          color: p.light,
          pressure: 0.4,
          angle: -44,
          fade: { from: [45, 118], to: [62, 120] },
        },
      }) +
      // Two crown facets angled cleanly apart.
      p.pencil(topRightD, {
        color: stoneTopMid,
        pressure: 0.62,
        angle: 16,
        over: { color: p.light, pressure: 0.24, angle: 8 },
      }) +
      p.pencil(topLeftD, {
        color: stoneTopLit,
        pressure: 0.76,
        angle: -28,
        over: { color: p.light, pressure: 0.46, angle: -18 },
      }) +
      (p.tiny
        ? ""
        : p.line(cracks, { color: NIGHT, weight: 1.05, opacity: 0.8 }) +
          p.line(sideMarks, { color: p.light, weight: 0.85, opacity: 0.28, taper: "both" })) +
      (p.tiny
        ? p.line(outerStrokeD, { color: tinyRim, weight: 3.0 }) +
          p.line(arrisRidge + topBackEdge, { color: tinyRim, weight: 2.0, opacity: 0.55 })
        : p.k(outerStrokeD) + p.m(arrisRidge + topBackEdge) + p.l(browRidge) + p.f(topCrease));

    // Focal point: freshly chalked lozenge in dusty broken white strokes with a soft faint halo.
    const sigilLayer = p.tiny
      ? p.glow(sx, sy, 26, 0.56, p.accent) +
        p.line(sigilClean, { color: p.accent, weight: 9.8, opacity: 0.55 }) +
        p.line(sigilClean, { color: CHALK, weight: 5.8 }) +
        p.pencil(tinyInnerSolid, { color: CHALK, pressure: 1 })
      : // Faint dusty halo on the front stone face.
        p.scumble(sx, sy, 25, 31, { color: p.accent, pressure: 0.3, angle: -42 }) +
        p.glow(sx, sy, 25, 0.44, p.light) +
        // Soft chalk dust bloom hugging the strokes.
        p.line(sigilClean, { color: p.accent, weight: 5.4, opacity: 0.26, pressed: false }) +
        p.line(firstStrokes + finishStrokeCenter, {
          color: CHALK,
          weight: 4.0,
          opacity: 0.28,
          dash: "4.5 2.4 9.5 2.2 2.8 2.8",
          pressed: false,
        }) +
        // Dusty, broken dry-chalk passes (two staggered dashed passes over a slightly thinner core).
        p.line(firstStrokes, {
          color: CHALK,
          weight: 2.1,
          opacity: 0.94,
          dash: "7.5 1.1 4.2 1.0 11 1.2 3.4 1.1",
          pressed: false,
        }) +
        p.line(firstStrokes, {
          color: CHALK,
          weight: 2.9,
          opacity: 0.48,
          dash: "3.2 2.4 7.8 2.8 2.2 3.2",
          pressed: false,
        }) +
        p.pencil(finishTaperFill, { color: CHALK, pressure: 0.9, angle: -52 }) +
        p.line(finishStrokeCenter, { color: CHALK, weight: 2.5, taper: "end" }) +
        p.line(doubleStroke, {
          color: CHALK,
          weight: 1.05,
          opacity: 0.62,
          dash: "5.5 2.4 2.4 2.2 7.5 2.8",
        }) +
        // Inner lozenge with dusty skip pass and burnished center dot.
        p.line(innerLozenge, {
          color: CHALK,
          weight: 2.6,
          opacity: 0.3,
          dash: "3.2 2.4 6.2 2.2",
          pressed: false,
        }) +
        p.line(innerLozenge, {
          color: CHALK,
          weight: 1.65,
          opacity: 0.94,
          dash: "5.2 1.0 3.0 0.9 7.4 1.1",
          pressed: false,
        }) +
        p.pencil(innerDot, { color: CHALK, pressure: 1 }) +
        // Short ragged stone-tooth skips breaking across the chalk (no circular holes).
        p.line(chalkSkips, { color: stoneFace, weight: 0.95, opacity: 0.78, taper: "both" }) +
        // Falling dust trail off the tapered tip.
        p.line(dustWisp, { color: CHALK, weight: 0.9, dash: "1.4 2.6", opacity: 0.56 }) +
        p.pencil(dustCluster, { color: CHALK, pressure: 0.92 });

    const footLayer =
      p.dark(footLip, earthMid) +
      p.pencil(footLip, { color: hillTone, pressure: 0.36, angle: 3 }) +
      (p.tiny
        ? p.line(footEdge, { color: tinyRim, weight: 2.2, opacity: 0.7 })
        : p.f(footEdge) +
          p.dark(baseTufts, earthDeep) +
          p.pencil(baseTufts, { color: tuftFill, pressure: 0.74, angle: 82 }) +
          p.f(baseTufts));

    const stubLayer = p.tiny
      ? ""
      : p.scumble(92, 193, 17, 4.2, { color: STUB_LIT, pressure: 0.32, angle: 4 }) +
        p.pencil(chalkScuff, { color: STUB_LIT, pressure: 0.44, angle: 4 }) +
        p.scumble(95.5, 194.5, 11.5, 2.2, { color: NIGHT, pressure: 0.78, angle: 2 }) +
        p.dark(stubBody, earthDeep) +
        p.pencil(stubTop, { color: STUB_LIT, pressure: 0.94, angle: -22 }) +
        p.pencil(stubShade, {
          color: STUB_SHADE,
          pressure: 0.86,
          angle: -22,
          over: { color: STUB_SHADOW, pressure: 0.38, angle: 58 },
        }) +
        p.pencil(stubSnap, { color: STUB_BODY, pressure: 0.88, angle: 72 }) +
        p.line(stubBody, { color: earthDeep, weight: 1.05 }) +
        p.line("M90.8 191.4L105.6 185.4M103.6 182.6L102.8 185.0L104.2 187.4L107.0 189.8", {
          color: earthDeep,
          weight: 0.75,
          opacity: 0.72,
        }) +
        p.pencil(chalkChips, { color: STUB_BODY, pressure: 0.9 }) +
        p.line(chalkChips, { color: earthDeep, weight: 0.6 });

    return skyLayer + moorLayer + stoneLayer + sigilLayer + footLayer + stubLayer;
  },
  reference: (k) => {
    const slate = k.tone(k.local.slate);
    const moss = k.tone(k.local.moss);
    const grass = k.tone(k.local.leaf);
    const lichenOchre = k.tone(k.local.dryLeaf);
    const earth = k.tone(k.local.earth);
    const moonlight = k.mix(k.local.moon, k.light, 0.25);

    const vx0 = k.view.x;
    const vx1 = k.view.x + k.view.w;

    // Standing stone facets (matching draw's monolith silhouette and proportions).
    const topLeft: Pt[] = [
      [58, 61],
      [64, 46],
      [77, 36],
      [81, 39],
      [75, 53],
    ];
    const topRight: Pt[] = [
      [77, 36],
      [90, 39],
      [95, 45],
      [101, 44],
      [108, 53],
      [94, 58],
      [75, 53],
    ];
    const frontFace: Pt[] = [
      [58, 61],
      [75, 53],
      [94, 58],
      [97, 84],
      [95, 92],
      [99, 126],
      [98, 136],
      [102, 168],
      [104, 188],
      [43, 188],
      [42, 158],
      [46, 140],
      [43, 132],
      [48, 100],
      [52, 76],
    ];
    const sidePlane: Pt[] = [
      [94, 58],
      [108, 53],
      [112, 76],
      [110, 84],
      [116, 112],
      [121, 124],
      [119, 134],
      [124, 160],
      [127, 184],
      [104, 188],
      [102, 168],
      [98, 136],
      [99, 126],
      [95, 92],
      [97, 84],
    ];
    const leftBevel: Pt[] = [
      [58, 61],
      [66, 58],
      [61, 82],
      [57, 110],
      [54, 140],
      [51.5, 168],
      [52, 188],
      [43, 188],
      [42, 158],
      [46, 140],
      [43, 132],
      [48, 100],
      [52, 76],
    ];
    const outerPoly: Pt[] = [
      [43, 188],
      [42, 158],
      [46, 140],
      [43, 132],
      [48, 100],
      [52, 76],
      [58, 61],
      [64, 46],
      [77, 36],
      [90, 39],
      [95, 45],
      [101, 44],
      [108, 53],
      [112, 76],
      [110, 84],
      [116, 112],
      [121, 124],
      [119, 134],
      [124, 160],
      [127, 184],
      [104, 188],
    ];
    const topLeftD = line(topLeft) + "Z";
    const topRightD = line(topRight) + "Z";
    const frontD = line(frontFace) + "Z";
    const sideD = line(sidePlane) + "Z";
    const bevelD = line(leftBevel) + "Z";
    const stoneD = line(outerPoly) + "Z";

    // Moor hills spanning full k.view width.
    const hillPts = sample(
      [
        [vx0 - 4, 169],
        [10, 164],
        [75, 170],
        [145, 162],
        [vx1 + 4, 168],
      ],
      6,
    );
    const moundPts = sample(
      [
        [vx0 - 4, 190],
        [16, 186],
        [54, 183],
        [98, 183],
        [142, 188],
        [vx1 + 4, 192],
      ],
      6,
    );
    const belowFull = (pts: ReadonlyArray<Pt>) => `${line(pts)}L${vx1 + 4} 244L${vx0 - 4} 244Z`;
    const hillD = belowFull(hillPts);
    const moundD = belowFull(moundPts);

    // Moss & connected irregular crusty multi-tone lichen (ochre, rust-gold, sage) hugging stone fractures — zero round dots.
    const mossShoulder =
      "M58 60C64 51 73 46 82 49C86 55 79 62 71 66C63 68 55 65 58 60Z" +
      "M88 53C96 47 107 49 111 57C107 64 98 65 92 61C88 58 86 55 88 53Z" +
      "M45 114C50 110 56 113 55 122C53 130 46 131 44 125Z";
    const mossBase =
      "M42 154C50 148 61 154 67 166C70 175 68 186 60 189L43 189Z" +
      "M95 160C104 152 117 156 125 166L127 185L100 189Z";
    // One spreading irregular lichen crust along the right fracture + one small muted fleck on the lower-left (never twin cheek-spots).
    const lichenOchreD =
      "M87 74L98 70L108 77L105 90L111 100L101 112L91 106L94 94L85 85Z" +
      "M47 142L56 138L62 145L57 153L48 152Z";
    const lichenRustD = "M93 78L103 77L105 88L96 93L91 86Z";
    const lichenSageD =
      "M96 97L106 98L103 108L94 106Z" + "M50 82L57 79L60 86L53 90Z" + "M81 56L91 53L96 60L89 65Z";
    const rustTone = k.tone(k.local.rust);
    const sageTone = k.tone(k.local.sage);
    const cracks =
      "M65 59L68 68L64 76M94 74L89 81L92 88M46 140L53 145L50 153M101 156L95 164L97 172";

    // Hand-drawn chalk lozenge sigil with varied chalk pressure & stone-grain breaks (never sterile vector bars).
    const sx = 73;
    const sy = 117;
    const outerSigil = `M${sx} ${sy - 29}L${sx + 20.5} ${sy}L${sx} ${sy + 29}L${sx - 20.5} ${sy}Z`;
    const outerHeavy =
      `M${sx - 19.8} ${sy - 1.2}Q${sx - 9.5} ${sy - 14.5} ${sx + 1.2} ${sy - 29.2}` +
      `M${sx + 0.5} ${sy - 28.4}Q${sx + 11.2} ${sy - 13.8} ${sx + 20.6} ${sy + 1.4}` +
      `M${sx + 20.2} ${sy - 0.5}Q${sx + 9.2} ${sy + 15.6} ${sx - 5.2} ${sy + 35.5}`;
    const outerLight = `M${sx - 20.2} ${sy + 0.5}Q${sx - 10.2} ${sy + 14.8} ${sx + 0.6} ${sy + 29.0}`;
    const innerSigil = `M${sx} ${sy - 13.5}L${sx + 9.5} ${sy}L${sx} ${sy + 13.5}L${sx - 9.5} ${sy}Z`;
    const innerDot = circle(sx, sy, 3.1);

    // Rich windswept grass tufts framing the monolith's foot (no stray white slab at the base).
    const blade = (x: number, y: number, h: number, lean: number, w = 2.6) =>
      `M${f1(x - w)} ${y}Q${f1(x + lean * 0.42)} ${f1(y - h * 0.6)} ${f1(x + lean)} ${f1(y - h)}Q${f1(x + lean * 0.3 + w * 0.8)} ${f1(y - h * 0.5)} ${f1(x + w)} ${y}Z`;
    const grassDark =
      blade(18, 196, 18, -11, 3.2) +
      blade(28, 194, 23, -10, 3.4) +
      blade(36, 191, 24, -5.5, 3.2) +
      blade(44, 190, 19, -2.5, 3.0) +
      blade(52, 191, 17, 4.5, 2.9) +
      blade(62, 192, 14, -3.5, 2.6) +
      blade(82, 192, 11, 4.0, 2.5) +
      blade(96, 191, 13, -3.2, 2.6) +
      blade(114, 189, 19, 3.0, 3.0) +
      blade(122, 188, 24, 7.5, 3.4) +
      blade(131, 189, 21, 11.5, 3.2) +
      blade(140, 192, 16, 8.0, 2.9) +
      blade(150, 195, 17, 9.0, 2.9);
    const grassLit =
      blade(26, 195, 16, -8.5, 2.1) +
      blade(34, 191, 20, -6.5, 2.2) +
      blade(42, 190, 16, -1.8, 2.0) +
      blade(50, 191, 13, 3.6, 1.9) +
      blade(88, 192, 10, 3.2, 1.8) +
      blade(119, 188, 19, 5.0, 2.2) +
      blade(128, 189, 17, 9.2, 2.1) +
      blade(145, 194, 13, 6.2, 1.9);

    // Crescent moon placed clearly inside the arch shoulder (upper-left).
    const mx = 26;
    const my = 62;
    const moonD = crescent(mx, my, 8.8, 1.5);

    // Stars & subtle chalk dust motes laid last.
    const specks =
      k.fill(
        starField([
          [134, 52, 1.7],
          [144, 78, 1.3],
          [122, 42, 1.2],
          [14, 98, 1.2],
          [142, 116, 1.3],
          [20, 136, 1.2],
          [-16, 72, 1.4],
          [174, 68, 1.4],
        ]),
        k.light,
      ) + k.fill(circle(70.5, 156, 1.1) + circle(73.8, 161, 1.0), "#FFF6DF");

    // Cool mineral grey stone kept visibly stone-grey across all four suits (especially Root & Ember).
    const mineralGrey = k.tone(k.mix(k.local.stone, "#788492", 0.45));
    const warmChalkGlow = k.mix(k.local.flame, "#FFFDF2", 0.62);

    const picture =
      // 1. Suit-dominant moor night sky: pushed a clear value step lighter behind the monolith so the dark stone silhouette pops on Tide, Veil, Root & Ember.
      k.sky({
        horizon: 158,
        lift: 0.56,
        glow: { at: [84, 114], r: 108, color: k.suit.haze, strength: 0.58 },
      }) +
      // Soft moonlight halo & painterly softly edged crescent moon.
      k.glow(mx, my, 24, moonlight, 0.36) +
      k.soft(
        k.fill(
          moonD,
          k.lin(
            [mx - 8, my - 8],
            [mx + 6, my + 8],
            [
              [0, "#FFFDF4"],
              [0.65, k.local.moon],
              [1, moonlight],
            ],
          ),
        ),
        0.55,
      ) +
      // 2. Distant moor hill and foreground earth mound across full k.view.
      k.fill(
        hillD,
        k.lin(
          [0, 162],
          [0, 200],
          [
            [0, k.mix(earth.mid, k.suit.dark, 0.38)],
            [1, k.mix(earth.deep, k.suit.deep, 0.48)],
          ],
        ),
      ) +
      k.fill(
        moundD,
        k.lin(
          [0, 182],
          [0, 240],
          [
            [0, k.mix(moss.shadow, earth.mid, 0.52)],
            [0.35, earth.shadow],
            [1, earth.deep],
          ],
        ),
      ) +
      // Cast shadow from the monolith stretching right across the grass.
      k.soft(
        `<ellipse cx="106" cy="191" rx="52" ry="8.5" fill="${k.suit.deep}" opacity="0.88"/>`,
        2.5,
      ) +
      // Warm-moss pool of faint chalk light at the stone's foot.
      `<ellipse cx="76" cy="190" rx="34" ry="7" fill="${k.rad([76, 190], 34, [
        [0, moss.lit, 0.45],
        [1, moss.lit, 0],
      ])}"/>` +
      // 3. Standing stone: mossy weathered mineral grey monolith with strong silhouette separation.
      k.fill(stoneD, mineralGrey.deep) +
      // Shadow right flank: deep cool mineral shadow with subtle pale skylight rim along the far right ridge so it never melts into dark sky.
      k.fill(
        sideD,
        k.lin(
          [94, 70],
          [126, 175],
          [
            [0, slate.shadow],
            [0.6, mineralGrey.deep],
            [1, k.mix(mineralGrey.deep, k.suit.deep, 0.45)],
          ],
        ),
      ) +
      // Main front face: cool weathered grey-slate keeping genuine mineral colour across all 4 suits.
      k.fill(
        frontD,
        k.lin(
          [44, 92],
          [102, 134],
          [
            [0, mineralGrey.lit],
            [0.38, mineralGrey.mid],
            [0.72, k.mix(mineralGrey.shadow, slate.mid, 0.5)],
            [1, mineralGrey.deep],
          ],
        ),
      ) +
      // Widen the cool moonlit grey bevel cleanly down the left flank.
      k.fill(
        bevelD,
        k.lin(
          [54, 56],
          [48, 186],
          [
            [0, k.mix(mineralGrey.glint, k.local.moon, 0.34)],
            [0.45, mineralGrey.lit],
            [0.82, mineralGrey.mid],
            [1, mineralGrey.shadow],
          ],
        ),
      ) +
      // Subtle cool rim along the right outer silhouette so the stone reads sharply on Veil & Tide too.
      k.clip(
        stoneD,
        k.line("M108 53L112 76L116 112L121 124L124 160L127 184", mineralGrey.lit, 2.2, 0.42) +
          k.soft(
            `<ellipse cx="64" cy="96" rx="15" ry="26" fill="${mineralGrey.lit}" opacity="0.26"/>` +
              `<ellipse cx="88" cy="150" rx="16" ry="22" fill="${mineralGrey.deep}" opacity="0.34"/>`,
            4,
          ) +
          k.soft(k.fill(mossShoulder, moss.mid, 0.88), 1.3) +
          k.fill(mossShoulder, moss.lit, 0.56) +
          k.soft(k.fill(mossBase, moss.shadow, 0.9), 1.5) +
          k.fill(mossBase, moss.mid, 0.6) +
          // Multi-tone irregular crusty lichen (ochre, rust, sage) following the stone planes & fractures.
          k.soft(k.fill(lichenOchreD, lichenOchre.mid, 0.84), 0.7) +
          k.fill(lichenRustD, rustTone.lit, 0.72) +
          k.fill(lichenSageD, sageTone.lit, 0.74) +
          k.line(cracks, mineralGrey.deep, 1.5, 0.76),
      ) +
      k.fill(
        topRightD,
        k.lin(
          [77, 36],
          [106, 56],
          [
            [0, mineralGrey.lit],
            [0.55, mineralGrey.mid],
            [1, slate.shadow],
          ],
        ),
      ) +
      k.fill(
        topLeftD,
        k.lin(
          [62, 42],
          [79, 55],
          [
            [0, k.mix(mineralGrey.glint, k.local.moon, 0.35)],
            [0.65, mineralGrey.lit],
            [1, mineralGrey.mid],
          ],
        ),
      ) +
      k.line("M58 61L75 53L94 58", mineralGrey.glint, 1.5, 0.56) +
      // 4. Focal accent: hand-drawn glowing warm-ivory chalk sigil with varied thickness & stone-grain breaks.
      k.glow(sx, sy, 36, warmChalkGlow, 0.36) +
      k.glow(sx, sy, 22, "#FFF6D8", 0.44) +
      k.soft(k.line(outerSigil + innerSigil, warmChalkGlow, 6.5, 0.52), 2.6) +
      k.line(outerHeavy, "#FFFDF4", 4.0, 0.96) +
      `<path d="${outerLight}" fill="none" stroke="#FAF2DE" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="14 3.5 11 2.8 18" opacity="0.88"/>` +
      k.line(innerSigil, "#FFFBF0", 2.4, 0.92) +
      k.fill(innerDot, "#FFFDF5") +
      // 5. Lush layered grass tufts grounding the monolith.
      k.fill(grassDark, moss.shadow) +
      k.fill(grassLit, grass.lit, 0.92);

    return {
      picture,
      salience:
        k.focus(sx, sy, 32, 42) +
        k.mark(stoneD, 0.72, 2.4) +
        k.mark(moonD, 0.88, 2.5) +
        k.mark(grassDark, 0.58, 2),
      direction:
        k.dir(hillD, 2) +
        k.dir(moundD, 2) +
        k.dir(frontD, 86) +
        k.dir(sideD, 64) +
        k.dir(bevelD, -68) +
        k.dir(topLeftD, -26) +
        k.dir(topRightD, 18) +
        k.dir(grassDark, 80),
      // Keep chalk edges painterly (softly marked, not razor-vector crisp).
      crisp: k.mark(innerDot) + k.mark(moonD) + k.mark(stoneD, 0.72),
      specks,
    };
  },
};
