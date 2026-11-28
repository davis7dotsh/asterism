import { arc, circle, polar, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const SHADOW = "#0B0910";
const round = (v: number) => Math.round(v * 10) / 10;

/** Semicircle above y = horizon, radius r. */
const semi = (cx: number, horizon: number, r: number) =>
  `M${round(cx - r)} ${horizon}A${round(r)} ${round(r)} 0 0 1 ${round(cx + r)} ${horizon}Z`;

/** Dawnbell: a great bell swings in its frame as the sun breaks the horizon; its peal wakes what slept. Flip your card face up. */
export const dawnbell: ArtPiece = {
  focus: [40, 210],
  draw: (p) => {
    const cx = 80;
    const horizon = 194;
    const sunR = 33;
    const pivotY = 61;
    const swing = 10;

    // Suit-recoloured cast bronze & timber palette — right flank stays solid bronze, never black void.
    const bronzeDeep = p.mix(p.body, SHADOW, 0.36);
    const bronzeDark = p.mix(p.body, p.accent, 0.24);
    const bronzeMid = p.mix(p.body, p.accent, 0.5);
    const bronzeBright = p.mix(p.accent, p.light, 0.45);
    const lipDark = p.mix(p.body, SHADOW, 0.62);
    const timberBase = p.mix(p.body, p.accent, 0.24);
    const waterDeep = p.mix(SHADOW, p.body, 0.36);

    // Sunrise rays as tapered pencil strokes radiating cleanly from the sun.
    const longRays: string[] = [];
    const longRaysCore: string[] = [];
    const shortRays: string[] = [];
    for (let i = 0; i < 13; i++) {
      const a = -78 + i * 13;
      const r0 = sunR + 4.5;
      const isLong = i % 2 === 0;
      const underBellOrPeal = a >= -28 && a <= 42;
      const r1 = underBellOrPeal ? (isLong ? 57 : 49) : isLong ? 63 : 51;
      const [x0, y0] = polar(cx, horizon, r0, a);
      const [x1, y1] = polar(cx, horizon, r1, a);
      if (isLong) {
        longRays.push(`M${x0} ${y0}L${x1} ${y1}`);
        const [xm, ym] = polar(cx, horizon, r0 + (r1 - r0) * 0.56, a);
        longRaysCore.push(`M${x0} ${y0}L${xm} ${ym}`);
      } else {
        shortRays.push(`M${x0} ${y0}L${x1} ${y1}`);
      }
    }

    // Concentric sound peal arcs.
    const pealY = horizon - 8;
    const pealMain = arc(cx, pealY, 72, 20, 42) + arc(cx, pealY, 84, 18, 37);
    const pealFine = arc(cx, pealY, 96, 16, 32);

    // Water reflection broken into ragged horizontal tapered pencil strokes (no flat pill rectangles).
    const reflOuterStrokes =
      `M${cx - 28} ${horizon + 6.2}H${cx + 25}M${cx - 23} ${horizon + 7.4}H${cx + 27}` +
      `M${cx - 22} ${horizon + 12.8}H${cx + 19}M${cx - 17} ${horizon + 13.8}H${cx + 22}` +
      `M${cx - 16} ${horizon + 19.4}H${cx + 14}` +
      `M${cx - 10} ${horizon + 25.8}H${cx + 9}`;
    const reflInnerStrokes =
      `M${cx - 16} ${horizon + 6.4}H${cx + 15}` + `M${cx - 11} ${horizon + 13.0}H${cx + 10}`;
    const waterBox = `M-16 ${horizon}H176V250H-16Z`;
    const waterLines =
      `M-14 ${horizon + 13}H${cx - 33}M${cx + 33} ${horizon + 13}H174` +
      `M-14 ${horizon + 26}H${cx - 22}M${cx + 22} ${horizon + 26}H174`;

    // Timber belfry frame.
    const leftPost = "M22 54H28.5L23 250H16Z";
    const rightPost = "M131.5 54H138L144 250H137Z";
    const leftPostInner = "M28.5 55L23 250";
    const rightPostInner = "M131.5 55L137 250";
    const leftPostOuter = "M22 55L16 250";
    const rightPostOuter = "M138 55L144 250";
    const leftBrace = "M28 54H45Q30 57 27.9 71H24Z";
    const rightBrace = "M132 54H115Q130 57 132.1 71H136Z";
    const leftBraceCurve = "M45 55Q30 57 27.9 71";
    const rightBraceCurve = "M115 55Q130 57 132.1 71";
    const beam = "M16 48H63L68 44H92L97 48H144L140 55H20Z";
    const beamLit = "M22 54.4H138";
    const pegs =
      circle(25.2, 51.5, 1.2) +
      circle(134.8, 51.5, 1.2) +
      circle(38, 51.5, 1) +
      circle(122, 51.5, 1);

    const stirrup = `M${cx - 4} 54H${cx + 4}L${cx + 3} ${pivotY + 2}H${cx - 3}Z`;

    // Bell assembly in local space around pivot (0, 0).
    const yoke =
      "M-30 -2C-26 -7 -18 -7 -13 -10H13C18 -7 26 -7 30 -2L28 6C20 4 14 7 0 7C-14 7 -20 4 -28 6Z";
    const straps = "M-17 -7V7C-17 13 -14 17 -10 20M17 -7V7C17 13 14 17 10 20M0 7V18";

    const bell =
      "M-32 82C-27 66 -26 42 -21 28C-17 20 -9 17 0 17C9 17 17 20 21 28C26 42 27 66 32 82L40 92A40 8 0 0 1 -40 92Z";
    const lowerLipBand = "M-35 79Q0 71 35 79L40 92A40 8 0 0 1 -40 92Z";
    const shadowRimLight = "M28 52C30 64 32 75 36 87";
    const bands = "M-22 33Q0 28 22 33M-30 74Q0 66 30 74M-34 80Q0 72 34 80";

    // Curved contour strokes wrapping strictly around the bronze bell's curved form (zero vertical streaks).
    const bellRows = [
      { y: 23, w: 15, arch: 2.8, litTo: 0.18 },
      { y: 30, w: 19.5, arch: 3.6, litTo: 0.22 },
      { y: 38, w: 22.4, arch: 4.4, litTo: 0.14 },
      { y: 46, w: 24.2, arch: 5.0, litTo: 0.04 },
      { y: 54, w: 25.6, arch: 5.6, litTo: -0.06 },
      { y: 62, w: 27.2, arch: 6.2, litTo: -0.16 },
      { y: 70, w: 29.4, arch: 6.8, litTo: -0.24 },
      { y: 77, w: 31.8, arch: 7.3, litTo: -0.3 },
    ];
    // Helper: point on the perspective contour arch across the bell at fraction s in [-1, 1].
    const ptOn = (y: number, w: number, arch: number, s: number) =>
      [round(w * s), round(y - arch * (1 - s * s))] as const;
    const arcSeg = (y: number, w: number, arch: number, s0: number, s1: number) => {
      const [x0, y0] = ptOn(y, w, arch, s0);
      const [x1, y1] = ptOn(y, w, arch, s1);
      const sm = (s0 + s1) / 2;
      const [xm, ym] = ptOn(y, w, arch, sm);
      // Quadratic control point passing through midpoint (xm, ym).
      const cxq = round(2 * xm - 0.5 * (x0 + x1));
      const cyq = round(2 * ym - 0.5 * (y0 + y1));
      return `M${x0} ${y0}Q${cxq} ${cyq} ${x1} ${y1}`;
    };

    // Full mid-bronze wrap strokes around the bell belly (keeps right side solid bronze).
    const bellBronzeCurves = bellRows
      .map(({ y, w, arch }) => arcSeg(y, w, arch, -0.88, 0.88))
      .join("");
    // Warm shaded bronze curves wrapping the right flank toward the center.
    const bellRightCurves = bellRows
      .map(({ y, w, arch }) => arcSeg(y, w, arch, -0.04, 0.92))
      .join("");
    // Pale burnish curved arcs on the left shoulder, shortening smoothly as they turn into shadow.
    const shoulderPaleCurves = bellRows
      .slice(0, 6)
      .map(({ y, w, arch, litTo }) => arcSeg(y, w, arch, -0.88, litTo))
      .join("");
    // Brightest tight white-pale burnish arcs right on the curved shoulder highlight.
    const shoulderCoreCurves = bellRows
      .slice(1, 5)
      .map(({ y, w, arch }, i) => arcSeg(y + 1.5, w, arch, -0.84, -0.16 - i * 0.08))
      .join("");
    // Darker curved bronze lip along the flared sound-bow.
    const bellLipCurves =
      "M-36 84Q0 76 36 84" + "M-38 88Q0 80 38 88" + "M-37 91Q0 84 37 91" + "M4 81Q22 81 38 89";

    const mouth = "M-40 92A40 8.5 0 0 0 40 92A40 8.5 0 0 0 -40 92Z";
    const mouthFrontRim = "M-40 92A40 8.5 0 0 1 40 92";
    const mouthBackRim = "M-40 92A40 8.5 0 0 0 40 92";
    const mouthInnerGlow = "M-32 89A34 5.5 0 0 1 32 89A36 4 0 0 0 -32 89Z";

    const clapperX = -11;
    const clapperY = 101;
    const clapperRod = `M-2 84L${clapperX} ${clapperY - 5}`;
    const clapperBall = circle(clapperX, clapperY, 6.2);
    const clapperLitArc = arc(clapperX, clapperY, 3.6, 130, 255);
    const clapperShadeArc = arc(clapperX, clapperY, 4.1, -40, 82);

    const frameMarkup =
      p.dark(leftBrace + rightBrace, bronzeDeep) +
      p.pencil(leftBrace, { color: timberBase, pressure: 0.44, angle: -42 }) +
      p.pencil(rightBrace, { color: timberBase, pressure: 0.44, angle: 42 }) +
      p.dark(leftPost + rightPost, bronzeDeep) +
      p.pencil(leftPost, { color: timberBase, pressure: 0.52, angle: 93 }) +
      p.pencil(rightPost, { color: timberBase, pressure: 0.52, angle: 87 }) +
      p.dark(beam, bronzeDeep) +
      p.pencil(beam, { color: timberBase, pressure: 0.58, angle: 2 }) +
      (p.tiny
        ? p.m(leftPostInner + rightPostInner + leftBraceCurve + rightBraceCurve + "M18 51.5H142")
        : p.m(leftPostInner + rightPostInner + leftBraceCurve + rightBraceCurve) +
          p.xf(leftPostOuter + rightPostOuter) +
          p.m(beam) +
          p.lf(beamLit) +
          p.pencil(pegs, { color: p.ink, pressure: 0.85 }));

    // Concentric sun bands built from staggered curved arcs + angled soft fills so outer edges stay round (zero scanline stair-stepping).
    const sunOuterArcs =
      arc(cx, horizon, 31.8, -86, 82) +
      arc(cx, horizon, 29.2, -80, 86) +
      arc(cx, horizon, 26.8, -87, 74);
    const sunMidArcs =
      arc(cx, horizon, 23.8, -85, 84) +
      arc(cx, horizon, 21.2, -78, 86) +
      arc(cx, horizon, 18.8, -86, 78);
    const sunInnerArcs = arc(cx, horizon, 16.0, -84, 84) + arc(cx, horizon, 13.4, -80, 82);

    const skyClip = p.id("sky");

    return (
      p.scumble(42, 74, 24, 22, { color: p.accent, pressure: 0.14, angle: -18 }) +
      p.scumble(122, 82, 22, 20, { color: p.accent, pressure: 0.14, angle: 16 }) +
      p.stars(
        starField([
          [80, 23, 2.2],
          [34, 30, 1.3],
          [126, 29, 1.4],
          [12, 41, 1],
          [148, 39, 1.1],
          [42, 74, 1.3],
          [118, 69, 1.4],
          [124, 88, 1.1],
          [10, 106, 1],
          [150, 98, 1.1],
        ]),
      ) +
      // Rising sun below: round concentric pressure-step bands & tapered ray strokes.
      `<clipPath id="${skyClip}"><rect x="-18" y="-10" width="196" height="${horizon + 10}"/></clipPath>` +
      `<g clip-path="url(#${skyClip})">` +
      p.scumble(cx, horizon - 4, 52, 28, { color: p.accent, pressure: 0.34, angle: 2 }) +
      p.glow(cx, horizon - 2, p.tiny ? 72 : 44, p.tiny ? 0.78 : 0.62, p.accent) +
      (p.tiny
        ? ""
        : p.line(longRays.join(""), {
            color: p.accent,
            weight: p.size === "medium" ? 1.85 : 1.55,
            opacity: 0.86,
            taper: "end",
          }) +
          p.line(longRaysCore.join(""), {
            color: p.light,
            weight: 1.0,
            opacity: 0.74,
            taper: "end",
          }) +
          p.line(shortRays.join(""), {
            color: p.light,
            weight: p.size === "medium" ? 1.35 : 1.15,
            opacity: 0.76,
            taper: "end",
          })) +
      // Step 1: outer warm band with staggered concentric arcs keeping a smooth round edge.
      p.pencil(semi(cx, horizon, 32.2), { color: p.accent, pressure: 0.44, angle: -24 }) +
      (p.tiny
        ? ""
        : p.line(sunOuterArcs, {
            color: p.accent,
            weight: p.size === "medium" ? 2.4 : 2.0,
            opacity: 0.72,
            pressed: false,
          })) +
      // Step 2: firmer mid band mixing accent and pale pencil in concentric arcs.
      p.pencil(semi(cx, horizon, 24.4), { color: p.accent, pressure: 0.82, angle: 18 }) +
      (p.tiny
        ? ""
        : p.line(sunMidArcs, {
            color: p.light,
            weight: p.size === "medium" ? 2.3 : 1.9,
            opacity: 0.64,
            pressed: false,
          })) +
      // Step 3: bright pale inner band.
      p.pencil(semi(cx, horizon, 17.2), { color: p.light, pressure: 0.96, angle: -12 }) +
      (p.tiny
        ? ""
        : p.line(sunInnerArcs, {
            color: "#FFFDF6",
            weight: p.size === "medium" ? 2.0 : 1.6,
            opacity: 0.72,
            pressed: false,
          })) +
      // Step 4: burnished hot horizon core.
      p.pencil(semi(cx, horizon, 10.6), { color: "#FFFDF6", pressure: 1, angle: 0 }) +
      `</g>` +
      // Calm dark water, crisp horizon, horizontal pencil reflection bands.
      p.dark(waterBox, waterDeep) +
      p.pencil(waterBox, { color: p.body, pressure: 0.36, angle: 2, fade: { top: 36 } }) +
      p.scumble(cx, horizon + 12, 36, 11, { color: p.accent, pressure: 0.26, angle: 1 }) +
      p.k(`M-16 ${horizon}H176`) +
      p.line(reflOuterStrokes, {
        color: p.accent,
        weight: p.tiny ? 2.6 : 2.1,
        opacity: 0.9,
        taper: "both",
      }) +
      p.line(reflInnerStrokes, {
        color: p.light,
        weight: p.tiny ? 1.8 : 1.45,
        opacity: 0.94,
        taper: "both",
      }) +
      (p.tiny ? "" : p.line(waterLines, { weight: "f", opacity: 0.62, taper: "both" })) +
      // Peal sound waves.
      p.line(pealMain, { color: p.accent, weight: p.weight("m"), taper: "both" }) +
      (p.tiny
        ? ""
        : p.line(pealFine, { color: p.light, weight: "f", opacity: 0.78, taper: "both" })) +
      frameMarkup +
      p.dark(stirrup, bronzeDeep) +
      p.m(stirrup) +
      // Swinging bell assembly.
      `<g transform="translate(${cx} ${pivotY}) rotate(${swing}) scale(0.86)">` +
      p.dark(yoke, bronzeDeep) +
      p.pencil(yoke, {
        color: timberBase,
        pressure: 0.62,
        angle: 3,
        over: { color: p.accent, pressure: 0.26, angle: -4, fade: { top: 5 } },
      }) +
      p.m(yoke) +
      p.m(straps) +
      // Cast bronze bell shaded strictly AROUND its curved form: solid mid-bronze body,
      // curved shoulder pale burnish shortening into shadow, darker curved lower lip.
      p.dark(bell, bronzeDark) +
      p.pencil(bell, { color: bronzeMid, pressure: 0.66, angle: 6 }) +
      // Soft cross-belly bronze shading on the right (keeps solid bronze mass, never black).
      p.pencil(bell, {
        color: bronzeDeep,
        pressure: 0.64,
        angle: -8,
        fade: { from: [34, 56], to: [-8, 52] },
      }) +
      // Soft warm shoulder base under the curved burnish strokes.
      p.pencil(bell, {
        color: bronzeBright,
        pressure: 0.74,
        angle: -10,
        fade: { at: [-16, 42], r: 24, hold: 0.24 },
      }) +
      // Darker bronze lip curving along the lower sound-bow.
      p.pencil(lowerLipBand, {
        color: lipDark,
        pressure: 0.74,
        angle: 3,
        within: bell,
      }) +
      // Curved form-following strokes around the bell body, pale shoulder burnish, and dark lip.
      (p.tiny
        ? ""
        : p.line(bellBronzeCurves, {
            color: p.accent,
            weight: p.size === "medium" ? 1.85 : 1.5,
            opacity: 0.58,
            pressed: false,
          }) +
          p.line(bellRightCurves, {
            color: bronzeDeep,
            weight: p.size === "medium" ? 1.95 : 1.6,
            opacity: 0.58,
            pressed: false,
          }) +
          p.line(shoulderPaleCurves, {
            color: p.light,
            weight: p.size === "medium" ? 2.3 : 1.95,
            opacity: 0.84,
            taper: "both",
          }) +
          p.line(shoulderCoreCurves, {
            color: "#FFFDF6",
            weight: p.size === "medium" ? 1.9 : 1.6,
            opacity: 0.9,
            taper: "both",
          }) +
          p.line(bellLipCurves, {
            color: SHADOW,
            weight: p.size === "medium" ? 1.85 : 1.5,
            opacity: 0.66,
            pressed: false,
          }) +
          p.line(shadowRimLight, {
            color: p.accent,
            weight: 1.15,
            opacity: 0.74,
            taper: "both",
          })) +
      p.m(bands) +
      p.k(bell) +
      // Dark interior mouth with warm back-lip reflection.
      p.dark(mouth, SHADOW) +
      p.pencil(mouthInnerGlow, { color: p.accent, pressure: 0.52, angle: 2 }) +
      p.k(mouthFrontRim) +
      p.line(mouthFrontRim, { color: p.light, weight: p.weight("m") * 0.9, opacity: 0.84 }) +
      p.k(mouthBackRim) +
      // Clapper sphere shaded with curved arcs.
      p.m(clapperRod) +
      p.dark(clapperBall, bronzeDeep) +
      p.pencil(clapperBall, { color: p.accent, pressure: 0.88 }) +
      (p.tiny
        ? ""
        : p.line(clapperShadeArc, { color: lipDark, weight: 1.8, opacity: 0.72, taper: "both" }) +
          p.line(clapperLitArc, { color: p.light, weight: 1.7, opacity: 0.96, taper: "both" })) +
      p.k(clapperBall) +
      `</g>` +
      // Pivot boss & bright axle pin.
      p.dark(circle(cx, pivotY, 3.8), bronzeDeep) +
      p.m(circle(cx, pivotY, 3.8)) +
      p.pencil(circle(cx, pivotY, 2), { color: p.light, pressure: 1 })
    );
  },
  reference: (k) => {
    const cx = 80;
    const horizon = 194;
    const sunR = 35;
    const pivotY = 60;
    const swing = 10;
    const vx0 = k.view.x;
    const vx1 = k.view.x + k.view.w;
    const isEmber = k.scheme.pattern === "ember";
    const isRoot = k.scheme.pattern === "root";

    // Natural local materials: warm metallic cast bronze bell (never olive on Root), weathered brown timber belfry, deep water.
    const bronze = k.tone(k.mix(k.local.brass, k.local.copper, 0.48));
    const bronzeWarmMid = isRoot ? "#8F6430" : k.mix(bronze.lit, bronze.mid, 0.35);
    const bronzeDeepShadow = isRoot ? "#2E2016" : bronze.deep;
    const wood = k.tone(k.local.wood);
    const darkWood = k.tone(k.local.darkWood);
    const water = k.tone(k.local.deepWater);

    // Timber belfry frame: simplified, clean bold headstock beam + sturdy posts.
    const leftPost = "M19 52H27.5L22 242H13Z";
    const rightPost = "M132.5 52H141L147 242H138Z";
    const leftBrace = "M27 53H45Q30 57 27 72H22Z";
    const rightBrace = "M133 53H115Q130 57 133 72H138Z";
    const beam = "M12 45H148L145 55H15Z";
    const stirrup = `M${cx - 4.8} 54H${cx + 4.8}L${cx + 3.6} ${pivotY + 3}H${cx - 3.6}Z`;

    // Swinging bell assembly in local space around pivot (0, 0).
    const yoke = "M-29 -2C-22 -7 22 -7 29 -2L27 8H-27Z";
    const bell =
      "M-33 83C-28 66 -27 42 -21.5 28C-17.5 20 -9 17 0 17C9 17 17.5 20 21.5 28C27 42 28 66 33 83L42 93A42 8.8 0 0 1 -42 93Z";
    const bellShoulder =
      "M-27 72C-24 55 -23 39 -18 28C-14 21 -7 19 -1 19C-8 23 -13 33 -15 47C-17 59 -19 69 -22 77Z";
    const bellRightRefl = "M16 42C21 53 25 69 31 84L38 91C32 76 28 58 23 42C20 35 16 32 13 31Z";
    const lowerLipBand = "M-36 80Q0 72 36 80L42 93A42 8.8 0 0 1 -42 93Z";
    const bellMouth = "M-41 93A41 8.6 0 0 0 41 93A41 8.6 0 0 0 -41 93Z";
    const clapperX = -11;
    const clapperY = 102;
    const clapperBall = circle(clapperX, clapperY, 6.8);
    const bellWrap = (svg: string) =>
      `<g transform="translate(${cx} ${pivotY}) rotate(${swing}) scale(0.87)">${svg}</g>`;

    const skyBox = `M${vx0} 0H${vx1}V${horizon}H${vx0}Z`;
    const waterBox = `M${vx0} ${horizon}H${vx1}V244H${vx0}Z`;
    const sunSemi = semi(cx, horizon, sunR);
    const sunMid = semi(cx, horizon, sunR * 0.72);
    const sunCore = semi(cx, horizon, sunR * 0.44);

    // Varied, organic asymmetric sunrise reflection bars across the calm dawn water.
    const reflGold =
      `M${cx - 35} ${horizon + 5.2}H${cx + 26}` +
      `M${cx - 21} ${horizon + 11.2}H${cx + 31}` +
      `M${cx - 24} ${horizon + 17.6}H${cx + 12}` +
      `M${cx - 8} ${horizon + 24.2}H${cx + 18}`;
    const reflCore =
      `M${cx - 16} ${horizon + 5.2}H${cx + 12}` + `M${cx - 9} ${horizon + 11.2}H${cx + 16}`;

    // Dawn stars high in the suit-coloured upper sky.
    const specks =
      k.fill(
        starField([
          [80, 22, 1.9],
          [34, 28, 1.4],
          [126, 27, 1.5],
          [12, 39, 1.3],
          [148, 37, 1.3],
          [-16, 48, 1.4],
          [174, 46, 1.4],
        ]),
        k.light,
      ) +
      bellWrap(
        k.fill(circle(-17, 36, 1.7) + circle(clapperX - 2.4, clapperY - 2.2, 1.4), "#FFFDF0"),
      );

    // Sunrise rose/orange/yellow bands in the lower sky regardless of suit; suit colour holds the upper sky and shadows.
    const bandRose = isEmber ? "#D8587E" : "#D46482";
    const bandOrange = "#F0822E";
    const bandYellow = "#FFD458";
    const bandCore = "#FFF7CF";

    const picture =
      // 1. Upper sky: deep suit colour carrying suit dominance (muted gently toward twilight grey-green on Root so the dark bronze bell separates cleanly).
      k.sky({
        horizon: 120,
        lift: isEmber ? 0.32 : isRoot ? 0.48 : 0.42,
        patches: 10,
      }) +
      (isRoot
        ? k.fill(
            `M${vx0} 0H${vx1}V134H${vx0}Z`,
            k.lin(
              [0, 0],
              [0, 134],
              [
                [0, k.mix(k.suit.dark, k.local.slate, 0.36), 0.52],
                [0.62, k.mix(k.suit.haze, "#A8B0BC", 0.36), 0.42],
                [1, "#7B6B86", 0.44],
              ],
            ),
          )
        : "") +
      // 2. Sunrise bands rising behind the bell (rose -> orange -> warm yellow), clipped cleanly above the horizon.
      k.clip(
        skyBox,
        k.fill(
          `M${vx0} 92H${vx1}V${horizon}H${vx0}Z`,
          k.lin(
            [0, 92],
            [0, horizon],
            [
              [0, k.suit.dark, 0],
              [0.24, bandRose, isEmber ? 0.72 : 0.64],
              [0.54, bandOrange, 0.84],
              [0.82, bandYellow, 0.95],
              [1, bandCore, 0.98],
            ],
          ),
        ) +
          // Soft horizontal sunrise cloud streaks catching rose & gold light.
          k.soft(
            `<ellipse cx="26" cy="144" rx="44" ry="7" fill="${bandRose}" opacity="0.55"/>` +
              `<ellipse cx="136" cy="138" rx="46" ry="7.5" fill="${bandRose}" opacity="0.54"/>` +
              `<ellipse cx="42" cy="164" rx="38" ry="6" fill="${bandOrange}" opacity="0.62"/>` +
              `<ellipse cx="122" cy="162" rx="40" ry="6" fill="${bandOrange}" opacity="0.6"/>`,
            3.5,
          ) +
          // Warm rising sun disc & atmospheric glow.
          k.glow(cx, horizon - 4, 62, bandOrange, 0.42) +
          k.glow(cx, horizon - 2, 42, bandYellow, 0.56) +
          k.fill(
            sunSemi,
            k.rad([cx, horizon], sunR, [
              [0, "#FFFFFF"],
              [0.48, bandCore],
              [0.8, bandYellow],
              [1, bandOrange],
            ]),
          ) +
          k.fill(sunMid, bandCore, 0.85) +
          k.fill(sunCore, "#FFFFFF", 0.95) +
          // Soft rose cloud breaking one side of the sun's concentric halo so it reads naturally painted.
          k.soft(
            `<ellipse cx="${cx + 26}" cy="${horizon - 22}" rx="30" ry="5.5" fill="${bandRose}" opacity="0.72"/>`,
            2.6,
          ),
      ) +
      // 3. Dark suit-shadowed water below horizon with varied broken sunrise reflections.
      k.fill(
        waterBox,
        k.lin(
          [0, horizon],
          [0, 244],
          [
            [0, k.mix(water.shadow, k.suit.mid, 0.45)],
            [0.35, k.mix(water.deep, k.suit.dark, 0.52)],
            [1, k.suit.deep],
          ],
        ),
      ) +
      k.soft(
        `<ellipse cx="${cx}" cy="${horizon + 10}" rx="42" ry="9" fill="${bandOrange}" opacity="0.48"/>`,
        3.5,
      ) +
      k.line(`M${vx0} ${horizon}H${vx1}`, bandYellow, 1.8, 0.72) +
      k.line(reflGold, bandYellow, 3.0, 0.86) +
      k.line(reflCore, "#FFFBE6", 1.8, 0.95) +
      // 4. Timber belfry frame: clean dark beam & sturdy posts with warm dawn rim on inner edges.
      k.fill(leftBrace, darkWood.shadow) +
      k.fill(rightBrace, darkWood.deep) +
      k.fill(leftPost, k.shaded(darkWood, [27, 130], [15, 130])) +
      k.fill(rightPost, k.shaded(darkWood, [132, 130], [146, 130])) +
      k.line("M27.2 54L22 240", bandOrange, 2.0, 0.78) +
      k.line("M132.8 54L138 240", bandOrange, 1.8, 0.72) +
      k.fill(
        beam,
        k.lin(
          [0, 45],
          [0, 55],
          [
            [0, darkWood.mid],
            [0.55, darkWood.shadow],
            [1, darkWood.deep],
          ],
        ),
      ) +
      k.line("M20 54.6H140", bandYellow, 1.8, 0.72) +
      k.fill(stirrup, bronzeDeepShadow) +
      // 5. Swinging cast-bronze bell: rich metallic bronze with bright warm shoulder & reflected sunrise glow on lower right!
      bellWrap(
        // Clean bold headstock yoke & bronze crown cannon.
        k.fill("M-11 7H11L14 21H-14Z", bronzeWarmMid) +
          k.fill(
            yoke,
            k.lin(
              [0, -7],
              [0, 8],
              [
                [0, wood.mid],
                [0.55, darkWood.shadow],
                [1, darkWood.deep],
              ],
            ),
          ) +
          k.line("M-12 -4V19M12 -4V19", bronzeDeepShadow, 2.4) +
          // Main bell body: rich metallic cast bronze carried across the belly with warm reflected sunrise light on the right curve.
          k.fill(
            bell,
            k.lin(
              [-36, 52],
              [38, 60],
              [
                [0, k.mix(bronze.lit, k.local.gold, 0.35)],
                [0.24, bronzeWarmMid],
                [0.56, k.mix(bronzeWarmMid, bronzeDeepShadow, 0.65)],
                [0.8, bronzeDeepShadow],
                [0.94, k.mix(bronzeWarmMid, bandOrange, 0.56)],
                [1, bandYellow],
              ],
            ),
          ) +
          // Darker curved sound-bow band, warm metallic shoulder glow, and warm sunrise bounce light on lower right.
          k.clip(
            bell,
            k.soft(k.fill(lowerLipBand, bronzeDeepShadow, 0.68), 1.4) +
              k.line("M-22 33Q0 28 22 33M-31 74Q0 66 31 74", bronzeDeepShadow, 1.8, 0.55) +
              k.soft(k.fill(bellShoulder, k.mix(k.local.gold, bandYellow, 0.58), 0.94), 1.6) +
              k.line("M-24 68C-22 53 -20 38 -15 28C-12 22 -8 20 -4 20", "#FFF5CE", 2.8, 0.9) +
              k.soft(k.fill(bellRightRefl, k.mix(bandOrange, k.local.gold, 0.45), 0.68), 2.2) +
              k.line("M26 48C29 63 32 76 38 89", bandYellow, 2.4, 0.84),
          ) +
          // Warm dark bronze interior mouth with reflected sunrise orange along the far inner lip (never black-green plastic).
          k.fill(
            bellMouth,
            k.lin(
              [0, 85],
              [0, 101],
              [
                [0, k.mix("#3C2214", bandOrange, 0.25)],
                [0.55, "#26150E"],
                [1, k.mix("#522C16", bandOrange, 0.34)],
              ],
            ),
          ) +
          k.soft(
            k.line(
              "M-39 92.5A40 8.2 0 0 1 39 92.5",
              k.mix(bandYellow, bandOrange, 0.35),
              2.0,
              0.72,
            ),
            0.6,
          ) +
          k.line(`M-2 84L${clapperX} ${clapperY - 5}`, bronzeDeepShadow, 2.6) +
          k.fill(clapperBall, k.ball(bronze, [clapperX, clapperY], 6.8)) +
          k.fill(circle(clapperX - 2.2, clapperY - 2.0, 2.2), bandCore, 0.78),
      ) +
      k.fill(circle(cx, pivotY, 4.0), k.ball(bronze, [cx, pivotY], 4.0));

    return {
      picture,
      salience:
        k.focus(76, 118, 44, 48) +
        k.focus(cx, horizon - 10, 42, 26, 0.86) +
        k.mark(beam + leftPost + rightPost + leftBrace + rightBrace, 0.66, 2.2) +
        bellWrap(k.mark(yoke, 0.78, 2)) +
        k.mark(reflGold, 0.6, 2.2),
      direction:
        k.dir(skyBox, 0, 0.72) +
        k.dir(waterBox, 1, 0.92) +
        k.dir(leftPost + rightPost, 90) +
        k.dir(beam, 0) +
        bellWrap(k.dir(yoke, 10) + k.dir(bell, 10)),
      crisp: bellWrap(k.mark(bell) + k.mark(clapperBall)) + k.mark(beam) + k.mark(sunSemi, 0.8),
      specks,
    };
  },
};
