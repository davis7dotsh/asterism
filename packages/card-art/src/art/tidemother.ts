import { circle, type Pt, ribbon, sample, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const HAIR = "#111A44";
const HAIR_MID = "#34529C";
const HAIR_LIT = "#89A8E4";
// Upper robe: royal midnight-indigo blue, distinct from the teal sea below.
const ROBE_TOP = "#1E3578";
const ROBE_TOP_LIT = "#3E62BA";
const ROBE_TOP_PALE = "#96B8EA";
const ROBE_TOP_DEEP = "#0C163B";
// Lower robe transition into sea-teal & foam.
const ROBE_WATER = "#166878";
const ROBE_FOAM = "#9CE0DA";
const SKIN = "#F2E7D2";
const SKIN_SHADE = "#7F7DA6";
const SKIN_HALO = "#FFE588";
const SEA_FAR = "#0A3F4E";
const SEA_MID = "#0E5664";
const SEA_MID_LIT = "#2A92A0";
const SEA_NEAR_LIT = "#1C7484";
const SEA_ABYSS = "#041621";
const SERPENT = "#217A7E";
const SERPENT_LIT = "#78D6CE";
const SERPENT_DEEP = "#0A3640";
const MOON_CORE = "#FFFDF2";
const MOON_SHADE = "#B8974A";
const MOON_DEEP = "#856728";
const DARK_INK = "#090B1A";

const f1 = (v: number) => Math.round(v * 10) / 10;
const line = (pts: ReadonlyArray<Pt>) => "M" + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L");

/** Circular arc on (cx, cy) of radius r between angles a0 and a1 (degrees, 0 = right, clockwise). */
const cArc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const r0 = (a0 * Math.PI) / 180;
  const r1 = (a1 * Math.PI) / 180;
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  return `M${f1(cx + r * Math.cos(r0))} ${f1(cy + r * Math.sin(r0))}A${f1(r)} ${f1(r)} 0 ${large} 1 ${f1(cx + r * Math.cos(r1))} ${f1(cy + r * Math.sin(r1))}`;
};

/** A smoothly tapered, curved finger from (x0,y0) through (cx,cy) to rounded tip (x1,y1). */
const curvedFinger = (
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  w0: number,
  w1 = 0.44,
) => {
  const n0 = Math.hypot(cx - x0, cy - y0) || 1;
  const nx0 = -(cy - y0) / n0;
  const ny0 = (cx - x0) / n0;
  const n1 = Math.hypot(x1 - cx, y1 - cy) || 1;
  const nx1 = -(y1 - cy) / n1;
  const ny1 = (x1 - cx) / n1;
  const tx1 = (x1 - cx) / n1;
  const ty1 = (y1 - cy) / n1;
  const wm = (w0 + w1) * 0.52;
  const nxm = (nx0 + nx1) * 0.5;
  const nym = (ny0 + ny1) * 0.5;
  const nm = Math.hypot(nxm, nym) || 1;
  const mx = nxm / nm;
  const my = nym / nm;
  return (
    `M${f1(x0 + nx0 * w0)} ${f1(y0 + ny0 * w0)}` +
    `Q${f1(cx + mx * wm)} ${f1(cy + my * wm)} ${f1(x1 + nx1 * w1)} ${f1(y1 + ny1 * w1)}` +
    `Q${f1(x1 + tx1 * w1 * 1.4)} ${f1(y1 + ty1 * w1 * 1.4)} ${f1(x1 - nx1 * w1)} ${f1(y1 - ny1 * w1)}` +
    `Q${f1(cx - mx * wm)} ${f1(cy - my * wm)} ${f1(x0 - nx0 * w0)} ${f1(y0 - ny0 * w0)}Z`
  );
};

const handPalm =
  "M-1.7 0.6C-2.5 -1.8 -2.8 -4.4 -2.4 -6.6C-1.0 -7.4 1.0 -7.3 2.4 -6.4C3.0 -4.4 2.7 -1.8 1.7 0.6Z";
const handFingers = [
  curvedFinger(-2.1, -6.2, -2.7, -8.8, -2.6, -11.2, 0.56, 0.36),
  curvedFinger(-0.8, -6.8, -0.5, -10.3, 0.2, -13.6, 0.62, 0.4),
  curvedFinger(0.5, -7.0, 1.3, -11.0, 2.5, -14.6, 0.66, 0.42),
  curvedFinger(1.8, -6.4, 3.2, -10.0, 4.7, -13.2, 0.62, 0.4),
  curvedFinger(2.1, -2.7, 4.4, -4.6, 6.7, -7.2, 0.68, 0.42),
].join("");
const handTiny =
  "M-1.9 0.6C-2.8 -2.6 -3.1 -6.8 -2.7 -11.2C-1.5 -13.2 0.8 -14.8 2.8 -14.6C4.6 -14.0 5.4 -11.6 4.6 -9.0C5.8 -8.2 6.8 -7.4 7.0 -6.4C6.6 -4.8 4.4 -2.2 1.9 0.6Z";

/**
 * Smooth quadratic sine wave across [x0..x1] with half-wave segments (~4x fewer bytes than polyline
 * sampling, and seamlessly full-bleed across tall, tarot, and poker crops).
 */
const makeWavePath = (y: number, amp: number, len: number, phase: number, x0 = -100, x1 = 260) => {
  const half = len / 2;
  const k0 = Math.floor((x0 + phase) / half) - 1;
  const k1 = Math.ceil((x1 + phase) / half) + 1;
  const atX = (k: number) => k * half - phase;
  let d = `M${f1(atX(k0))} ${f1(y)}`;
  for (let k = k0; k < k1; k++) {
    const sign = k % 2 === 0 ? 1 : -1;
    const xm = (atX(k) + atX(k + 1)) / 2;
    d += `Q${f1(xm)} ${f1(y + sign * amp * 1.55)} ${f1(atX(k + 1))} ${f1(y)}`;
  }
  return d;
};

/**
 * The Tidemother: risen from a scumbled teal sea in royal-blue strokes down her robe, raising her
 * arms toward the burnished lunar orb whose curved halo falls onto her arms, hands and face, echoed
 * by a sea serpent emerging from darker water beside her.
 */
export const tidemother: ArtPiece = {
  focus: [8, 184],
  draw: (p) => {
    const cx = 74;
    const moonX = 80;
    const FLAT = 2;
    const DOWN = 86;

    // --- Moon: the ONE burnished focal light, concentric curved halo arcs + curved spherical interior marks.
    const [mx, my, mr] = [moonX, 38, 13.5];
    const moonDisc = circle(mx, my, mr);

    // Uneven broken pale-gold halo arcs fading outward and opening cleanly between her hands (no spiderweb reticle!).
    const orbHaloArcsInner =
      cArc(mx, my, mr + 4.8, -162, -40) +
      cArc(mx, my, mr + 5.6, -12, 62) +
      cArc(mx, my, mr + 5.2, 130, 188);
    const orbHaloArcsMid =
      cArc(mx, my, mr + 9.2, -138, -22) +
      cArc(mx, my, mr + 9.8, 12, 48) +
      cArc(mx, my, mr + 9.4, 146, 202);
    const orbHaloArcsOuter = cArc(mx, my, mr + 14.2, -148, -68) + cArc(mx, my, mr + 14.8, -28, 34);

    // Curved spherical shading & maria arcs inside the moon (no horizontal bars!).
    const mariaArcs =
      `M${mx - 9.8} ${my - 4.4}C${mx - 7.4} ${my - 8.2} ${mx - 3.0} ${my - 9.2} ${mx - 1.0} ${my - 6.8}` +
      `M${mx - 10.6} ${my - 0.8}C${mx - 8.8} ${my - 4.8} ${mx - 5.2} ${my - 6.6} ${mx - 2.4} ${my - 4.6}` +
      `M${mx - 9.6} ${my + 3.0}C${mx - 7.8} ${my + 0.2} ${mx - 5.2} ${my - 1.0} ${mx - 3.6} ${my + 1.2}` +
      `M${mx - 2.2} ${my + 6.8}C${mx + 0.4} ${my + 5.6} ${mx + 2.6} ${my + 6.8} ${mx + 2.2} ${my + 9.0}`;
    const limbArcs =
      cArc(mx, my, mr - 1.4, -62, 78) +
      cArc(mx, my, mr - 3.2, -48, 66) +
      cArc(mx, my, mr - 5.2, -28, 52);

    const moon =
      (p.tiny
        ? p.glow(mx, my, 44, 0.78)
        : p.line(orbHaloArcsOuter, {
            color: p.accent,
            weight: 0.9,
            opacity: 0.28,
            pressed: false,
          }) +
          p.line(orbHaloArcsMid, {
            color: p.light,
            weight: 1.1,
            opacity: 0.44,
            pressed: false,
          }) +
          p.line(orbHaloArcsInner, {
            color: p.light,
            weight: 1.45,
            opacity: 0.64,
            pressed: false,
          })) +
      p.xf(circle(mx, my, mr + 3.4)) +
      (p.tiny
        ? ""
        : p.pencil(
            star4(mx, my - mr - 3.4, 2.0, 0.24) +
              star4(mx - mr - 3.4, my, 1.6, 0.24) +
              star4(mx + mr + 3.4, my, 1.6, 0.24),
            { color: p.light, pressure: 1 },
          )) +
      p.pencil(moonDisc, { color: MOON_CORE, pressure: 1, angle: -24 }) +
      (p.tiny
        ? ""
        : p.line(mariaArcs, { color: MOON_SHADE, weight: 1.45, opacity: 0.52, pressed: false }) +
          p.line(limbArcs, { color: MOON_DEEP, weight: 1.25, opacity: 0.54, pressed: false }) +
          p.line(cArc(mx, my, mr - 2.2, 130, 235), {
            color: "#FFFFFF",
            weight: 1.3,
            opacity: 0.85,
            pressed: false,
          })) +
      p.line(moonDisc, { color: p.accent, weight: p.tiny ? 2.6 : p.weight("m") });

    // --- Far sea: full-bleed dark base (-64..224) with horizontal pencil across visible water.
    const horizon = 143;
    const farSeaBase = `M-64 ${horizon}H224V166H-64Z`;
    const farSeaHatch = `M-48 ${horizon}H208V164H-48Z`;
    const glintLines = [
      [-12, 149, 11],
      [24, 150, 13],
      [112, 149, 10],
      [158, 150, 11],
      [12, 157, 10],
      [104, 156, 9],
    ]
      .map(([x, y, w]) => `M${f1(x! - w! / 2)} ${y}Q${x} ${f1(y! - 0.8)} ${f1(x! + w! / 2)} ${y}`)
      .join("");
    const farSea =
      p.dark(farSeaBase, SEA_ABYSS) +
      p.pencil(farSeaHatch, { color: SEA_FAR, pressure: p.tiny ? 0.94 : 0.64, angle: FLAT }) +
      p.line(glintLines, {
        color: p.accent,
        weight: p.tiny ? 2.0 : 1.35,
        opacity: 0.8,
        pressed: false,
      }) +
      p.line("M21 150H27M109 149H115", {
        color: p.light,
        weight: p.tiny ? 1.8 : 1.2,
        opacity: 0.88,
        pressed: false,
      }) +
      p.line(`M-64 ${horizon}H224`, { color: p.accent, weight: "m", pressed: false });

    // --- Wave Band 1 (Midground swell at y ≈ 162): full-bleed dark base, visible pencil & scumble.
    const b1Crest = makeWavePath(162, 4.2, 88, 16, -64, 224);
    const b1Base = `${b1Crest}L224 188L-64 188Z`;
    const b1Hatch = `${makeWavePath(162, 4.2, 88, 16, -48, 208)}L208 184L-48 184Z`;
    const b1Curls =
      "M-4 159C4 153 12 154 14 159C15 163 10 164 8 161" +
      "M86 159C94 153 102 154 104 159C105 163 100 164 98 161" +
      "M174 159C182 153 190 154 192 159";
    const b1Gold = "M-12 159.2C-2 156.6 8 156.8 16 159.6M80 159.2C90 156.6 100 156.8 108 159.6";

    // --- Sea Serpent rising from darker water on the right, with pale edge separating neck from sea.
    const coilPts: Pt[] = [
      [100, 170],
      [106, 155],
      [113, 151],
      [119, 157],
      [123, 171],
    ];
    const coilSp = sample(coilPts, 3);
    const coilRib = ribbon(coilSp, 4.1, 3.9);
    const coilLit = line(
      coilSp.slice(1, -1).map(([x, y], j): Pt => {
        const i = j + 1;
        const a = coilSp[Math.max(0, i - 1)]!;
        const b = coilSp[Math.min(coilSp.length - 1, i + 1)]!;
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [x + ((b[1] - a[1]) / l) * 2.1, y - ((b[0] - a[0]) / l) * 2.1];
      }),
    );

    const neckPts: Pt[] = [
      [122, 180],
      [133, 164],
      [135, 146],
      [128, 130],
      [124, 118],
    ];
    const neckSp = sample(neckPts, 3);
    const neckRib = ribbon(neckSp, 5.2, 2.9);
    const dorsalOuter = neckSp.slice(2, -1).map(([x, y], j): Pt => {
      const i = j + 2;
      const a = neckSp[Math.max(0, i - 1)]!;
      const b = neckSp[Math.min(neckSp.length - 1, i + 1)]!;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const t = j / Math.max(1, neckSp.length - 4);
      const w = 5.2 + ((2.9 - 5.2) * i) / (neckSp.length - 1);
      const fin = Math.sin(t * Math.PI) * 2.6 + 0.6 * (1 - t);
      return [x - ((b[1] - a[1]) / l) * (w + fin), y + ((b[0] - a[0]) / l) * (w + fin)];
    });
    const dorsalInner = neckSp.slice(2, -1).map(([x, y], j): Pt => {
      const i = j + 2;
      const a = neckSp[Math.max(0, i - 1)]!;
      const b = neckSp[Math.min(neckSp.length - 1, i + 1)]!;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const w = (5.2 + ((2.9 - 5.2) * i) / (neckSp.length - 1)) * 0.65;
      return [x - ((b[1] - a[1]) / l) * w, y + ((b[0] - a[0]) / l) * w];
    });
    const dorsalFin = `${line(dorsalOuter)}L${line([...dorsalInner].reverse()).slice(1)}Z`;
    const bellyLit = line(
      neckSp.slice(1, -1).map(([x, y], j): Pt => {
        const i = j + 1;
        const a = neckSp[Math.max(0, i - 1)]!;
        const b = neckSp[Math.min(neckSp.length - 1, i + 1)]!;
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const w = (5.2 + ((2.9 - 5.2) * i) / (neckSp.length - 1)) * 0.62;
        return [x + ((b[1] - a[1]) / l) * w, y - ((b[0] - a[0]) / l) * w];
      }),
    );

    const sHeadOpen =
      "M3.6 -3.3C-0.8 -5.0 -5.6 -5.2 -10.2 -4.2C-14.6 -3.2 -18.0 -1.6 -20.2 0.2C-18.0 2.0 -14.2 3.2 -9.4 3.6C-4.4 4.0 0.4 3.8 3.6 3.0";
    const sHeadFill = `${sHeadOpen}Z`;
    const sFin =
      "M-1.5 -4.4C3.0 -7.6 7.8 -9.0 12.0 -8.2C9.2 -5.8 7.6 -3.4 7.4 -1.4C4.6 -1.6 1.8 -2.0 -0.4 -2.2Z";
    const sMouth = "M-19.2 0.3C-14.6 0.6 -10.2 1.0 -6.4 1.6";
    const sEye = "M-10.2 -1.9C-8.8 -3.3 -6.8 -3.3 -5.6 -2.0C-7.0 -1.0 -8.8 -1.0 -10.2 -1.9Z";

    const serpentCoil =
      p.dark(coilRib.outline, SERPENT_DEEP) +
      p.pencil(coilRib.outline, { color: SERPENT, pressure: p.tiny ? 0.94 : 0.76, angle: -42 }) +
      (p.tiny
        ? ""
        : p.line(coilLit, { color: SERPENT_LIT, weight: "m", opacity: 0.92, pressed: false }) +
          p.line(coilRib.marks, { color: SERPENT_DEEP, weight: "f", opacity: 0.58 })) +
      p.m(coilRib.rails);

    const serpentNeck =
      p.pencil(dorsalFin, { color: SERPENT_DEEP, pressure: 0.92, angle: -28 }) +
      p.m(dorsalFin) +
      p.xf(line(dorsalOuter)) +
      p.dark(neckRib.outline, SERPENT_DEEP) +
      p.pencil(neckRib.outline, { color: SERPENT, pressure: p.tiny ? 0.94 : 0.78, angle: -72 }) +
      (p.tiny
        ? ""
        : p.line(bellyLit, {
            color: SERPENT_LIT,
            weight: p.weight("m") * 1.35,
            opacity: 0.96,
            pressed: false,
          }) +
          p.line("M121 167C126 161 129 152 128 140", {
            color: ROBE_FOAM,
            weight: 1.2,
            opacity: 0.9,
            pressed: false,
          }) +
          p.line(neckRib.marks, { color: SERPENT_DEEP, weight: "f", opacity: 0.56 })) +
      p.m(neckRib.rails) +
      `<g transform="translate(124.2 118.2) rotate(30) scale(0.92)">` +
      p.pencil(sFin, { color: SERPENT_DEEP, pressure: 0.92, angle: -24 }) +
      p.m(sFin) +
      p.x("M0.2 -5.0C4.2 -7.4 7.8 -8.4 11.2 -8.0") +
      p.dark(sHeadFill, SERPENT_DEEP) +
      p.pencil(sHeadFill, { color: SERPENT, pressure: p.tiny ? 0.96 : 0.8, angle: -12 }) +
      (p.tiny ? "" : p.line(sMouth, { color: DARK_INK, weight: 0.9 })) +
      p.m(sHeadOpen) +
      p.pencil(sEye, { color: p.accent, pressure: 1 }) +
      (p.tiny ? "" : p.line("M-7.9 -2.8V-1.2", { color: DARK_INK, weight: 0.75 })) +
      `</g>`;

    // --- The Figure: raised arms catching warm pale-yellow orb light on inner edges & fingertips,
    // cooler shadow on outer edges; royal-blue robe stroked down the body.
    const drawArm = (
      forearmPts: ReadonlyArray<Pt>,
      handAngle: number,
      flipHand: boolean,
      sleevePath: string,
      sleeveShade: string,
      sleeveFold: string,
      sleeveCuff: string,
      cuffArc: string,
      haloSide: 1 | -1,
    ) => {
      const sp = sample(forearmPts, 3);
      const rib = ribbon(sp, 2.7, 1.65);
      const offsetLine = (side: number, frac: number) =>
        line(
          sp.map(([x, y], i): Pt => {
            const a = sp[Math.max(0, i - 1)]!;
            const b = sp[Math.min(sp.length - 1, i + 1)]!;
            const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            const w = (2.7 + ((1.65 - 2.7) * i) / (sp.length - 1)) * frac * side;
            return [x + ((b[1] - a[1]) / l) * w, y - ((b[0] - a[0]) / l) * w];
          }),
        );
      const shadeLine = offsetLine(-haloSide, 0.56);
      const haloLine = offsetLine(haloSide, 0.52);
      const wrist = forearmPts[forearmPts.length - 1]!;
      const handShape = p.tiny ? handTiny : handFingers + handPalm;
      return (
        p.pencil(rib.outline, { color: SKIN, pressure: 0.98, angle: 76 }) +
        (p.tiny
          ? ""
          : // Cooler shadow along outer arm edge, warm pale-yellow halo along inner edge facing the orb.
            p.line(shadeLine, { color: SKIN_SHADE, weight: 1.35, opacity: 0.78, pressed: false }) +
            p.line(haloLine, { color: SKIN_HALO, weight: 1.75, opacity: 0.96, pressed: false })) +
        p.m(rib.rails) +
        (p.tiny ? "" : p.line(cuffArc, { color: DARK_INK, weight: 2.3 })) +
        p.x(cuffArc) +
        `<g transform="translate(${f1(wrist[0])} ${f1(wrist[1])}) rotate(${handAngle}) scale(${flipHand ? -1 : 1} 1)">` +
        p.line(handShape, {
          color: p.ink,
          weight: p.tiny ? 2.4 : p.weight("m") * 1.15,
          pressed: false,
        }) +
        p.pencil(handShape, { color: SKIN, pressure: 1, angle: 72 }) +
        (p.tiny
          ? ""
          : p.line(
              "M1.4 -1.2C1.7 -3.0 1.6 -4.8 1.2 -6.2M-1.4 -6.4L-1.2 -9.4M-0.1 -6.8L0.3 -10.4M1.3 -6.5L2.2 -10.0",
              { color: SKIN_SHADE, weight: 0.55, opacity: 0.72 },
            ) +
            // Warm pale-yellow moon glow catching the palm & fingertips facing the orb!
            p.line(
              "M1.8 -2.2Q4.2 -4.6 6.8 -7.2M1.5 -6.8Q3.2 -10.2 4.8 -13.4M0.6 -7.2Q1.6 -11.2 2.6 -14.6",
              {
                color: SKIN_HALO,
                weight: 1.25,
                opacity: 0.94,
                pressed: false,
              },
            )) +
        `</g>` +
        // Royal-blue bell sleeve stroked along its hanging drape.
        p.dark(sleevePath, ROBE_TOP_DEEP) +
        p.pencil(sleevePath, { color: ROBE_TOP, pressure: p.tiny ? 0.96 : 0.72, angle: 74 }) +
        (p.tiny
          ? ""
          : p.pencil(sleeveShade, {
              color: ROBE_TOP_DEEP,
              pressure: 0.56,
              angle: 78,
              within: sleevePath,
            }) +
            p.line(sleeveFold, {
              color: ROBE_TOP_PALE,
              weight: "f",
              opacity: 0.88,
              pressed: false,
            })) +
        p.m(sleevePath) +
        p.x(sleeveCuff)
      );
    };

    const leftArm = drawArm(
      [
        [cx - 28.0, 89.0],
        [cx - 32.5, 81.0],
        [cx - 32.0, 71.0],
        [cx - 27.0, 60.5],
      ],
      28,
      false,
      `M${cx - 11.5} 102.5C${cx - 21.0} 99.0 ${cx - 27.5} 93.5 ${cx - 32.5} 86.0C${cx - 33.5} 96.5 ${cx - 26.5} 111.5 ${cx - 13.8} 122.5C${cx - 11.8} 117.5 ${cx - 11.2} 110.5 ${cx - 11.5} 102.5Z`,
      `M${cx - 32.5} 86.0C${cx - 33.5} 96.5 ${cx - 26.5} 111.5 ${cx - 13.8} 122.5C${cx - 21.5} 112.5 ${cx - 27.5} 100.5 ${cx - 29.0} 89.5Z`,
      `M${cx - 27.5} 92.5C${cx - 26.5} 102.5 ${cx - 22.0} 112.0 ${cx - 15.0} 119.5`,
      `M${cx - 32.5} 86.0C${cx - 33.5} 96.5 ${cx - 26.5} 111.5 ${cx - 13.8} 122.5`,
      `M${f1(cx - 29.0)} ${f1(61.8)}Q${f1(cx - 26.6)} ${f1(63.4)} ${f1(cx - 24.6)} ${f1(61.2)}`,
      -1,
    );

    const rightArm = drawArm(
      [
        [cx + 30.0, 91.5],
        [cx + 34.5, 84.0],
        [cx + 34.5, 74.5],
        [cx + 30.0, 64.5],
      ],
      -26,
      true,
      `M${cx + 11.5} 103.0C${cx + 21.5} 100.0 ${cx + 28.5} 95.0 ${cx + 33.5} 88.0C${cx + 33.0} 99.0 ${cx + 25.5} 113.5 ${cx + 14.0} 124.0C${cx + 12.2} 118.5 ${cx + 11.5} 111.0 ${cx + 11.5} 103.0Z`,
      `M${cx + 33.5} 88.0C${cx + 33.0} 99.0 ${cx + 25.5} 113.5 ${cx + 14.0} 124.0C${cx + 22.0} 114.5 ${cx + 27.5} 103.5 ${cx + 29.8} 91.5Z`,
      `M${cx + 28.5} 94.5C${cx + 27.0} 104.0 ${cx + 22.5} 113.0 ${cx + 15.5} 120.5`,
      `M${cx + 33.5} 88.0C${cx + 33.0} 99.0 ${cx + 25.5} 113.5 ${cx + 14.0} 124.0`,
      `M${f1(cx + 27.8)} ${f1(65.4)}Q${f1(cx + 30.2)} ${f1(67.0)} ${f1(cx + 32.2)} ${f1(65.0)}`,
      1,
    );

    // Upturned head & neck facing the moon.
    const neckD =
      `M${cx - 4.6} 90.0C${cx - 5.0} 96.0 ${cx - 7.0} 101.0 ${cx - 11.5} 103.5` +
      `Q${cx + 0.5} 111.5 ${cx + 11.5} 103.8` +
      `C${cx + 7.2} 101.2 ${cx + 5.2} 96.0 ${cx + 4.8} 89.8Z`;
    const neckShadow =
      `M${cx - 4.6} 90.0C${cx - 1.0} 92.8 ${cx + 2.8} 92.8 ${cx + 4.8} 90.4` +
      `C${cx + 5.0} 94.2 ${cx + 5.8} 97.0 ${cx + 6.6} 98.8` +
      `C${cx + 1.8} 97.4 ${cx - 2.6} 96.6 ${cx - 5.2} 97.6C${cx - 4.8} 95.0 ${cx - 4.7} 92.4 ${cx - 4.6} 90.0Z`;

    const localFaceProfile =
      "M1.2 -10.8C4.4 -10.4 7.0 -8.8 8.2 -6.6C9.6 -5.0 10.9 -3.8 11.3 -2.9C11.4 -2.1 10.4 -1.5 9.4 -1.3" +
      "C9.8 -0.2 9.7 0.9 9.0 1.6C9.2 2.5 8.7 3.7 7.9 4.6C7.1 6.8 5.2 8.9 2.2 10.0";
    const localFaceFill = `${localFaceProfile}C-1.8 11.0 -5.6 9.8 -7.6 6.2C-9.2 2.2 -8.6 -4.6 -5.2 -8.4C-3.6 -10.1 -1.2 -11.0 1.2 -10.8Z`;
    const localFaceChinShade =
      "M-6.4 4.8C-4.6 8.8 -1.2 10.2 2.6 9.4C5.0 8.4 6.6 6.8 7.5 4.8" +
      "M-6.2 -5.8C-7.6 -1.8 -7.4 2.6 -5.2 6.0";
    const localFeatures =
      "M4.4 -4.2Q6.6 -5.2 8.4 -4.2" + "M4.0 -6.4Q6.4 -7.5 8.8 -6.5" + "M7.4 1.6L9.0 1.6";
    const localHair =
      "M2.0 -11.0C-4.2 -12.4 -11.0 -8.2 -12.0 -0.2C-12.8 7.4 -13.4 15.0 -14.2 22.8" +
      "C-10.2 25.0 -6.8 22.2 -4.6 10.2C-2.4 7.4 -2.6 1.8 -1.6 -2.8C-0.8 -6.6 1.0 -9.0 2.0 -11.0Z";
    const localHairStrands =
      "M-4.8 -8.4C-9.2 -1.0 -10.8 9.2 -11.8 20.6M-8.4 -4.8C-11.2 3.2 -12.2 12.2 -13.2 21.4";
    const localHairLit = "M-6.4 -6.8C-9.6 0.6 -11.0 9.6 -11.8 19.2";
    const localDiadem =
      "M-12.4 -15.4C-8.6 -7.4 -2.8 -4.4 3.4 -6.6C8.6 -8.4 12.4 -13.2 14.0 -19.2" +
      "C9.8 -13.4 5.8 -10.8 1.8 -10.2C-3.2 -9.4 -8.2 -11.6 -12.4 -15.4Z";

    const headGroup =
      `<g transform="translate(${f1(cx + 0.5)} 81.8) rotate(-20)">` +
      p.dark(localHair, HAIR) +
      p.pencil(localHair, { color: HAIR_MID, pressure: p.tiny ? 0.55 : 0.48, angle: 82 }) +
      (p.tiny
        ? ""
        : p.line(localHairStrands, { color: HAIR_MID, weight: 0.9, opacity: 0.9, taper: "end" }) +
          p.line(localHairLit, { color: HAIR_LIT, weight: 0.85, opacity: 0.78, taper: "both" })) +
      p.m(localHair) +
      p.pencil(localFaceFill, { color: SKIN, pressure: 0.98, angle: 66 }) +
      (p.tiny
        ? ""
        : // Clean curved shadow under jaw/back cheek + warm moonlit highlight on upturned profile.
          p.line(localFaceChinShade, {
            color: SKIN_SHADE,
            weight: 1.5,
            opacity: 0.68,
            pressed: false,
          }) +
          p.line(localFeatures, { color: DARK_INK, weight: 0.75 }) +
          p.line("M1.6 -10.2C5.2 -9.4 8.2 -6.6 10.6 -3.0", {
            color: SKIN_HALO,
            weight: 1.45,
            opacity: 0.94,
            pressed: false,
          })) +
      p.line(localFaceProfile, { color: p.ink, weight: p.tiny ? 2.4 : p.weight("m") * 0.95 }) +
      p.pencil(localDiadem, {
        color: p.accent,
        pressure: 0.95,
        angle: -10,
        over: { color: p.light, pressure: 0.42, angle: 8 },
      }) +
      p.m(localDiadem) +
      `</g>`;

    // --- Robe: royal-blue strokes running down her body, transitioning into teal water at the hem.
    const robeLeftSweep = `M${cx - 12} 104C${cx - 13} 118 ${cx - 14} 131 ${cx - 17} 142C${cx - 21} 152 ${cx - 34} 159 ${cx - 58} 160`;
    const robeRightEdge = `M${cx + 12} 104C${cx + 13} 118 ${cx + 13} 131 ${cx + 15} 143C${cx + 18} 154 ${cx + 24} 161 ${cx + 34} 165`;
    const robeUpperFill =
      `M${cx - 12} 104Q${cx + 0.5} 111 ${cx + 12} 104` +
      `C${cx + 13} 118 ${cx + 13} 131 ${cx + 15} 143C${cx + 18} 154 ${cx + 24} 161 ${cx + 34} 165` +
      `L${cx + 38} 178L${cx - 64} 178L${cx - 58} 160` +
      `C${cx - 34} 159 ${cx - 21} 152 ${cx - 17} 142C${cx - 14} 131 ${cx - 13} 118 ${cx - 12} 104Z`;
    const robeWaterBlend =
      `M${cx - 17} 142C${cx - 21} 152 ${cx - 34} 159 ${cx - 58} 160` +
      `L${cx - 62} 178L${cx + 36} 178L${cx + 34} 165` +
      `C${cx + 24} 161 ${cx + 18} 154 ${cx + 15} 143` +
      `C${cx + 9} 148 ${cx + 2} 144 ${cx - 4} 148C${cx - 10} 151 ${cx - 14} 146 ${cx - 17} 142Z`;
    const indigoSweepFold =
      `M${cx - 14} 132C${cx - 15} 143 ${cx - 21} 153 ${cx - 34} 159C${cx - 45} 163 ${cx - 55} 163 ${cx - 60} 163` +
      `C${cx - 44} 168 ${cx - 25} 167 ${cx - 12} 158C${cx - 8} 150 ${cx - 7} 141 ${cx - 8} 133Z`;
    const robeFolds =
      `M${cx - 8} 130C${cx - 11} 146 ${cx - 23} 157 ${cx - 48} 163` +
      `M${cx - 2} 134C${cx - 4} 149 ${cx - 12} 161 ${cx - 28} 168` +
      `M${cx + 4} 134C${cx + 5} 149 ${cx + 6} 160 ${cx + 10} 169` +
      `M${cx + 10} 130C${cx + 12} 145 ${cx + 17} 157 ${cx + 28} 165`;
    const goldCollar = `M${cx - 11.5} 105Q${cx + 0.5} 112 ${cx + 11.5} 105`;
    const goldGirdleBand = `M${cx - 13.5} 127Q${cx + 0.5} 133 ${cx + 13.2} 127L${cx + 13.6} 132Q${cx + 0.5} 138 ${cx - 13.9} 132Z`;
    const goldFoamLine =
      `M${cx - 50} 163.5C${cx - 36} 160.5 ${cx - 22} 161.5 ${cx - 8} 165.5` +
      `C${cx + 4} 168.5 ${cx + 16} 164.0 ${cx + 30} 166.5`;
    const hemFoamCurls =
      `M${cx - 36} 163C${cx - 28} 157 ${cx - 20} 158 ${cx - 17} 163C${cx - 16} 167 ${cx - 21} 168 ${cx - 23} 165` +
      `M${cx + 8} 165C${cx + 15} 160 ${cx + 23} 160 ${cx + 26} 165C${cx + 27} 168 ${cx + 23} 169 ${cx + 21} 166`;

    const figure =
      p.pencil(neckD, { color: SKIN, pressure: 0.98, angle: DOWN }) +
      (p.tiny ? "" : p.pencil(neckShadow, { color: SKIN_SHADE, pressure: 0.48, angle: 78 })) +
      p.dark(robeUpperFill, ROBE_TOP_DEEP) +
      p.pencil(robeUpperFill, { color: ROBE_TOP, pressure: p.tiny ? 0.94 : 0.68, angle: DOWN }) +
      p.pencil(robeUpperFill, {
        color: ROBE_TOP_LIT,
        pressure: 0.72,
        angle: DOWN - 4,
        fade: { from: [cx - 18, 108], to: [cx + 10, 140] },
      }) +
      (p.tiny
        ? ""
        : p.line(
            `M${cx + 3} 109C${cx + 4} 118 ${cx + 5} 126 ${cx + 6} 134M${cx + 9} 107C${cx + 10} 118 ${cx + 11} 128 ${cx + 12} 138M${cx - 5} 111C${cx - 6} 119 ${cx - 6} 127 ${cx - 7} 134`,
            { color: ROBE_TOP_DEEP, weight: 1.5, opacity: 0.75, pressed: false },
          )) +
      p.pencil(robeWaterBlend, {
        color: ROBE_WATER,
        pressure: p.tiny ? 0.9 : 0.76,
        angle: 8,
        within: robeUpperFill,
      }) +
      p.pencil(indigoSweepFold, {
        color: ROBE_TOP,
        pressure: p.tiny ? 0.85 : 0.7,
        angle: -16,
        within: robeUpperFill,
      }) +
      (p.tiny
        ? ""
        : p.line(robeFolds, { color: ROBE_FOAM, weight: "f", opacity: 0.76, pressed: false })) +
      p.x(goldCollar) +
      p.pencil(goldGirdleBand, {
        color: p.accent,
        pressure: 0.92,
        angle: FLAT,
        over: { color: p.light, pressure: 0.36, angle: 16 },
      }) +
      p.m(goldGirdleBand) +
      p.x(goldFoamLine) +
      p.k(robeLeftSweep + robeRightEdge) +
      (p.tiny ? "" : p.line(hemFoamCurls, { color: p.ink, weight: "m", pressed: false })) +
      leftArm +
      rightArm +
      headGroup;

    // --- Wave Band 2 (Foreground rhythmic swell lifted nearer to the hem at y ≈ 179, full-bleed base).
    const b2Crest = makeWavePath(179, 5.0, 92, 56, -64, 224);
    const b2Base = `${b2Crest}L224 218L-64 218Z`;
    const b2Hatch = `${makeWavePath(179, 5.0, 92, 56, -48, 208)}L208 210L-48 210Z`;
    const b2Line1 = makeWavePath(190, 4.2, 92, 50, -48, 208);
    const b2Curls =
      "M54 175C63 169 73 170 76 176C77 180 72 182 69 178" +
      "M146 175C155 169 165 170 168 176C169 180 164 182 161 178" +
      "M-38 175C-29 169 -19 170 -16 176";
    const b2Gold = "M46 176.2C58 173.4 71 173.6 82 177.0M138 176.2C150 173.4 163 173.6 174 177.0";

    const waveBand1Back =
      p.dark(b1Base, SEA_ABYSS) +
      p.pencil(b1Hatch, {
        color: SEA_MID,
        pressure: p.tiny ? 0.94 : 0.68,
        angle: FLAT,
      }) +
      p.scumble(36, 169, 44, 8, { color: SEA_MID_LIT, pressure: 0.42, angle: FLAT });

    const waveBand1Front =
      // Darker water trough tucked under the serpent + short pale foam edge where the neck emerges.
      p.scumble(124, 171, 28, 10, {
        color: SEA_ABYSS,
        pressure: p.tiny ? 0.78 : 0.88,
        angle: FLAT,
      }) +
      (p.tiny
        ? ""
        : p.line("M118 167.5Q126 165.5 135 167.5", {
            color: ROBE_FOAM,
            weight: 1.35,
            opacity: 0.88,
            pressed: false,
          })) +
      p.line(b1Gold, { color: p.light, weight: p.tiny ? 2.0 : "m", opacity: 0.9, pressed: false }) +
      p.line(b1Crest, {
        color: p.ink,
        weight: p.tiny ? 3.2 : p.weight("m") * 1.15,
        opacity: 0.9,
        pressed: false,
      }) +
      (p.tiny ? "" : p.line(b1Curls, { color: ROBE_FOAM, weight: "m", pressed: false }));

    const waveBand2 =
      p.dark(b2Base, SEA_ABYSS) +
      p.pencil(b2Hatch, {
        color: SEA_NEAR_LIT,
        pressure: p.tiny ? 0.64 : 0.42,
        angle: FLAT,
      }) +
      (p.tiny
        ? ""
        : p.line(b2Line1, {
            color: SEA_NEAR_LIT,
            weight: "f",
            opacity: 0.78,
          })) +
      p.line(b2Gold, {
        color: p.light,
        weight: p.tiny ? 2.2 : "m",
        opacity: 0.92,
        pressed: false,
      }) +
      p.line(b2Crest, { color: p.ink, weight: p.tiny ? 3.8 : p.weight("k"), pressed: false }) +
      (p.tiny ? "" : p.line(b2Curls, { color: ROBE_FOAM, weight: "m", pressed: false }));

    return (
      p.stars(
        starField([
          [16, 26, 1.2],
          [144, 28, 1.3],
          [20, 56, 2.2],
          [140, 54, 2.0],
          [12, 110, 1.1],
          [146, 94, 1.1],
          [34, 30, 1.0],
          [128, 22, 1.0],
        ]),
      ) +
      moon +
      farSea +
      serpentCoil +
      serpentNeck +
      waveBand1Back +
      waveBand1Front +
      figure +
      waveBand2
    );
  },
  // Composed for the window: the moon, her raised arms and her body make one tall Y above the sea.
  reference: (k) => {
    const [mx, my, mr] = [80, 40, 21];
    const skin = k.tone(k.local.skin);
    const gold = k.tone(k.local.gold);
    const water = k.tone(k.local.water);
    const scale = k.tone(k.mix(k.local.water, k.local.leaf, 0.35));
    const moonlight = k.mix(k.local.moon, "#FFFFFF", 0.4);
    // Foam is a pale turquoise, never white: white is kept for the moon.
    const foam = k.mix(k.local.foam, k.local.water, 0.26);
    // Kelp hair: the darkest thing on her, a deep green against the lit haze behind.
    const kelpDeep = k.mix(k.local.leaf, k.suit.deep, 0.8);
    const kelp = k.mix(k.local.leaf, k.suit.deep, 0.58);
    const kelpLit = k.mix(k.local.leaf, k.local.moon, 0.3);
    const skinShade = k.mix(skin.mid, k.local.violet, 0.2);
    const trough = k.mix(water.mid, k.suit.dark, 0.45);
    const deepSea = k.mix(water.shadow, k.suit.deep, 0.4);
    const seaLit = k.mix(water.lit, water.mid, 0.3);
    const [vx, vw] = [k.view.x, k.view.w];
    const at = (x: number, y: number, deg: number, flip: boolean, svg: string) =>
      `<g transform="translate(${x} ${y}) rotate(${deg})${flip ? " scale(-1 1)" : ""}">${svg}</g>`;

    const moonDisc = circle(mx, my, mr);
    const maria =
      `M${mx - 12} ${my - 5}C${mx - 9} ${my - 12} ${mx - 1} ${my - 12} ${mx} ${my - 7}C${mx + 1} ${my - 2} ${mx - 5} ${my + 1} ${mx - 8} ${my + 4}C${mx - 11} ${my + 6} ${mx - 14} ${my + 2} ${mx - 12} ${my - 5}Z` +
      `M${mx + 4} ${my + 2}C${mx + 9} ${my} ${mx + 13} ${my + 4} ${mx + 10} ${my + 8}C${mx + 7} ${my + 11} ${mx + 2} ${my + 8} ${mx + 4} ${my + 2}Z`;

    // --- The sea: bands of dark blue-green water, each crest lit and edged with foam.
    const band = (
      y: number,
      amp: number,
      len: number,
      phase: number,
      glow: number,
      foamed = 0.9,
    ) => {
      const crest = makeWavePath(y, amp, len, phase, -60, 220);
      const d = `${crest}L400 244L-300 244Z`;
      return {
        d,
        crest,
        svg:
          k.fill(
            d,
            k.lin(
              [0, y - 6],
              [0, y + 42],
              [
                [0, trough],
                [1, deepSea],
              ],
            ),
          ) +
          k.clip(d, k.soft(k.line(crest, seaLit, 13, glow), 4)) +
          k.line(crest, foam, 1.9, foamed),
      };
    };
    const farSea = `M${vx} 138H${vx + vw}V240H${vx}Z`;
    const back = band(151, 3.6, 84, 20, 0.6, 0.4);
    // The swell she rises through: one heaped crest across her hips, breaking into foam.
    const swellCrest =
      "M-60 171C-34 166 -6 173 22 166C42 160 60 155 84 157C106 159 124 171 148 169C170 167 192 173 220 168";
    const swell = `${swellCrest}L400 244L-300 244Z`;
    // Foam along the crest: a thin broken lip, thickest where the water parts round her.
    const swellFoam =
      "M30 164C40 159 50 156 60 155.5C66 156 70 158 64 160C54 161 44 164 36 166.5C32 167.5 27 166 30 164Z" +
      "M72 155.5C80 154.5 90 155 98 157.5C104 159.5 104 162.5 98 162C90 160 82 159 74 159.5C69 159.500 68 156.500 72 155.500Z" +
      "M110 163C116 165 122 168 130 169C134 170 132 172.500 127 172C120 171 114 168.500 109 166C106.500 164.500 107.500 162.500 110 163Z";
    const front = band(192, 6, 124, 34, 0.6, 0.7);
    const glints = [
      [56, 141.5, 13],
      [98, 142, 16],
      [80, 145.5, 22],
      [34, 144, 9],
      [124, 145, 10],
    ]
      .map(([x, y, w]) => `M${x! - w! / 2} ${y}h${w}`)
      .join("");

    // --- Her body.
    // Each arm starts inside the shoulder, so it grows out of the body; the far elbow is bent more.
    const armPtsL: Pt[] = [
      [59, 116],
      [45, 97],
      [49, 74],
      [60, 59],
    ];
    const armPtsR: Pt[] = [
      [101, 116],
      [123, 107],
      [113, 84],
      [95, 67],
    ];
    const armL = ribbon(sample(armPtsL, 4), 6.2, 2.7).outline;
    // The round of each shoulder, where the arm leaves the body.
    const shoulders = circle(59.5, 117.5, 5.4) + circle(100.5, 117.5, 5.4);
    const armR = ribbon(sample(armPtsR, 4), 6.2, 2.7).outline;
    const hand =
      "M-2.6 1C-4 -2.6 -4.2 -7 -2.6 -10.2C-1.4 -12.4 1.4 -12.6 2.6 -10.6C4 -7.8 3.8 -3 2.6 1Z" +
      "M2.4 -2.8C4.6 -4.2 6.6 -6.6 6.4 -8.6C5.4 -9.4 3.6 -7.8 2.4 -6Z";
    const chest =
      "M55 120C56 112 67 109 75 108L76 102H84L85 108C93 109 104 112 105 120C103 127 96 130 80 131C64 130 57 127 55 120Z";
    const bodice =
      "M61 123C66 127 74 126 80 121C86 126 94 127 99 123C99 133 93 141 92 150C92 160 98 168 103 180H57C62 168 68 160 68 150C67 141 61 133 61 123Z";
    const face =
      "M80 82.5C86.5 82.5 90 88 90 94.5C90 101.5 85.5 107.5 80 107.5C74.5 107.5 70 101.5 70 94.5C70 88 73.5 82.5 80 82.5Z";
    const hairBack =
      "M80 78.5C69 77.5 62.5 86 61.5 96C60.5 105 53 111 50 121C47 131 53 139 47 149C43 157 47 165 40 178H70C67 154 69 130 72 110L88 110C91 130 93 154 90 178H120C113 165 117 157 113 149C107 139 113 131 110 121C107 111 99.5 105 98.5 96C97.5 86 91 77.5 80 78.5Z";
    const hairCrown =
      "M69.4 94C68.6 85.4 73.4 80 80 80C86.6 80 91.4 85.4 90.6 94C88.4 88.6 84.6 86.4 80 86.4C75.4 86.4 71.600 88.600 69.400 94Z";
    // One broad lock falls forward across her shoulder and down over the bodice.
    const locks = "M70.6 90C66 100 62.5 108 60.5 118C58.5 130 61 144 56 160";
    // Loose locks lifting away from her shoulders like kelp in a current, so the hair is no hood.
    const looseL: Pt[] = [
      [63, 98],
      [52, 112],
      [45, 130],
      [33, 142],
      [30, 156],
    ];
    const looseR: Pt[] = [
      [97, 100],
      [108, 116],
      [118, 128],
      [124, 146],
    ];
    const adrift =
      ribbon(sample(looseL, 4), 4.2, 1.4).outline + ribbon(sample(looseR, 4), 3.8, 1.3).outline;
    const strands =
      "M65 90C60 102 56 114 53 130C51 142 52 154 48 170M95 90C100 102 104 114 107 130C109 142 108 154 112 170M58 122C56 138 58 152 55 170M102 122C104 138 102 152 105 170";
    const closedEyes = "M73 95.4Q75.6 97.3 78.2 95.6M81.8 95.6Q84.400 97.300 87 95.400";
    const brows = "M72.6 92.6Q75.4 91 78 92.4M82 92.4Q84.600 91 87.400 92.600";

    // --- The serpent: one coil arching out of the water, and the finned tail beyond it.
    const coilPts: Pt[] = [
      [105, 174],
      [114, 147],
      [132, 137],
      [147, 145],
      [152, 174],
    ];
    const tailPts: Pt[] = [
      [166, 176],
      [173, 152],
      [170, 130],
      [160, 115],
    ];
    const coil = ribbon(sample(coilPts, 5), 8.8, 5.2).outline;
    const tail = ribbon(sample(tailPts, 5), 5, 1.8).outline;
    const fin =
      "M0 2C-6 -2 -13 -9 -14 -19C-9 -15 -4 -13 0 -11.500C2 -15 7 -19 13 -20C11 -11 6 -3 0 2Z";
    const serpentPaint = k.lin(
      [0, 126],
      [0, 176],
      [
        [0, k.mix(scale.lit, foam, 0.45)],
        [0.25, scale.lit],
        [0.7, scale.mid],
        [1, scale.shadow],
      ],
    );
    // Foam where the serpent breaks the surface.
    const foamPatches =
      `<ellipse cx="108" cy="166" rx="9" ry="3" fill="${foam}"/>` +
      `<ellipse cx="151" cy="170" rx="9.5" ry="3" fill="${foam}"/>` +
      `<ellipse cx="167" cy="170.5" rx="7" ry="2.600" fill="${foam}" opacity="0.9"/>`;
    const stars = starField([
      [16, 30, 1.6],
      [142, 26, 1.6],
      [-10, 64, 1.5],
      [170, 70, 1.6],
      [26, 62, 2.4],
      [138, 96, 1.4],
      [10, 112, 1.5],
    ]);
    const flecks = [
      [40, 157, 1.3],
      [96, 151, 1.4],
      [58, 149.5, 1.2],
      [124, 162, 1.2],
      [158, 164, 1.3],
    ]
      .map(([x, y, r]) => circle(x!, y!, r!))
      .join("");

    const picture =
      k.sky({
        horizon: 138,
        lift: 0.5,
        glow: { at: [mx, my], r: 98, color: k.mix(k.suit.bright, moonlight, 0.25), strength: 0.55 },
      }) +
      // A lit haze behind her, so the dark hair and the warm skin both stand off the night.
      k.soft(
        `<ellipse cx="80" cy="102" rx="50" ry="46" fill="${k.suit.bright}" opacity="0.6"/>`,
        12,
      ) +
      k.glow(mx, my, 48, moonlight, 0.75) +
      // The moon: pearl white, the lightest thing in the picture.
      k.fill(
        moonDisc,
        k.rad(
          [mx, my],
          mr,
          [
            [0, "#FFFFFF"],
            [0.74, "#FFFDF0"],
            [1, k.local.moon],
          ],
          [mx - 6, my - 6],
        ),
      ) +
      k.soft(k.fill(maria, k.mix(k.local.slate, k.tint, 0.4), 0.2), 1.4) +
      // Far water, with the moon's road on it.
      k.fill(
        farSea,
        k.lin(
          [0, 138],
          [0, 170],
          [
            [0, k.mix(trough, k.suit.bright, 0.25)],
            [1, deepSea],
          ],
        ),
      ) +
      k.soft(`<ellipse cx="80" cy="144" rx="46" ry="4" fill="${foam}" opacity="0.3"/>`, 2.6) +
      k.line(glints, foam, 1.4, 0.5) +
      back.svg +
      // Hair first: it falls behind her shoulders into the water.
      k.fill(
        hairBack,
        k.lin(
          [0, 80],
          [0, 176],
          [
            [0, kelp],
            [0.5, kelpDeep],
            [1, k.mix(kelpDeep, deepSea, 0.5)],
          ],
        ),
      ) +
      k.clip(hairBack, k.line(strands, kelp, 3.4, 0.9) + k.line(strands, kelpLit, 1.4, 0.55)) +
      k.fill(
        adrift,
        k.lin(
          [0, 98],
          [0, 156],
          [
            [0, kelp],
            [0.6, k.mix(kelp, kelpLit, 0.35)],
            [1, kelpDeep],
          ],
        ),
      ) +
      // The serpent.
      k.fill(coil, serpentPaint) +
      k.clip(
        coil,
        k.soft(
          k.line("M112 150C118 138 132 130 147 147", k.mix(scale.glint, foam, 0.5), 3.4, 0.75),
          0.9,
        ),
      ) +
      k.fill(tail, serpentPaint) +
      at(
        160,
        115,
        -36,
        false,
        k.fill(
          fin,
          k.lin(
            [0, -20],
            [0, 2],
            [
              [0, k.mix(scale.lit, foam, 0.5)],
              [1, scale.mid],
            ],
          ),
        ),
      ) +
      // Shoulders and throat: warm skin, lit from above by the moon she holds.
      k.fill(
        chest,
        k.lin(
          [0, 104],
          [0, 131],
          [
            [0, skin.glint],
            [0.35, skin.lit],
            [1, k.mix(skin.lit, skin.mid, 0.6)],
          ],
        ),
      ) +
      k.clip(
        chest,
        k.soft(
          `<ellipse cx="80" cy="108.500" rx="6.500" ry="3" fill="${skinShade}" opacity="0.85"/>`,
          0.9,
        ),
      ) +
      // A bodice the colour of shallow water.
      k.fill(
        bodice,
        k.lin(
          [60, 0],
          [100, 0],
          [
            [0, water.mid],
            [0.28, water.glint],
            [0.5, water.lit],
            [0.78, water.mid],
            [1, water.shadow],
          ],
        ),
      ) +
      k.clip(
        bodice,
        k.soft(
          `<ellipse cx="80" cy="128" rx="17" ry="5" fill="${water.glint}" opacity="0.5"/>`,
          2,
        ) +
          k.fill(
            "M60 150H100V182H60Z",
            k.lin(
              [0, 150],
              [0, 172],
              [
                [0, deepSea, 0],
                [1, deepSea, 0.8],
              ],
            ),
          ),
      ) +
      k.line("M73 110.500Q80 117.500 87 110.500", gold.lit, 1.9) +
      k.fill(circle(80, 115.6, 2.3), gold.glint) +
      // The bodice turns from the light at its sides and under the breast.
      k.clip(
        bodice,
        k.soft(
          k.line("M62 126C66 140 67 156 62 178M98 126C94 140 93 156 98 178", water.shadow, 7, 0.7),
          2.2,
        ),
      ) +
      // Her face: eyes closed, turned up into the light.
      k.fill(
        face,
        k.lin(
          [0, 83],
          [0, 108],
          [
            [0, skin.glint],
            [0.4, skin.lit],
            [1, k.mix(skin.lit, skin.mid, 0.55)],
          ],
        ),
      ) +
      k.clip(face, k.soft(k.fill("M86 84C90 90 90 100 85 107H92V84Z", skinShade, 0.6), 1.4)) +
      k.line(brows, skinShade, 1.1, 0.7) +
      k.line(closedEyes, k.mix(k.local.wine, k.suit.deep, 0.4), 1.15) +
      // Lit from above: shadow in the eye sockets and under the nose, light down its bridge.
      k.clip(
        face,
        k.soft(
          `<ellipse cx="80" cy="95.4" rx="9" ry="2.300" fill="${skinShade}" opacity="0.55"/>`,
          0.9,
        ),
      ) +
      k.line("M80 93.500V99.600", skin.glint, 1.5, 0.9) +
      k.line("M78.6 100.6H81.4", skinShade, 1, 0.8) +
      k.line("M77.6 103.2Q80 104.6 82.4 103.2", k.mix(k.local.berry, skin.mid, 0.4), 1.4) +
      k.fill(hairCrown, kelp) +
      k.line("M72.5 84.5Q80 79.6 87.5 84.5", kelpLit, 1.7, 0.7) +
      k.line("M71.4 88.4Q80 83.2 88.6 88.4", gold.lit, 2.1) +
      k.fill(circle(80, 85.5, 1.8), moonlight) +
      // Arms raised to the moon: lit along the inside, where its light falls.
      k.fill(shoulders, k.mix(skin.lit, skin.mid, 0.3)) +
      k.fill(
        armL,
        k.lin(
          [62, 0],
          [42, 0],
          [
            [0, skin.glint],
            [0.35, skin.lit],
            [1, skinShade],
          ],
        ),
      ) +
      k.fill(
        armR,
        k.lin(
          [98, 0],
          [119, 0],
          [
            [0, skin.glint],
            [0.35, skin.lit],
            [1, skinShade],
          ],
        ),
      ) +
      at(
        60,
        59,
        32,
        false,
        k.fill(
          hand,
          k.lin(
            [-4, 0],
            [6, 0],
            [
              [0, k.mix(skin.lit, skin.mid, 0.45)],
              [1, skin.lit],
            ],
          ),
        ),
      ) +
      at(
        95,
        67,
        -50,
        true,
        k.fill(
          hand,
          k.lin(
            [-4, 0],
            [6, 0],
            [
              [0, k.mix(skin.lit, skin.mid, 0.45)],
              [1, skin.lit],
            ],
          ),
        ),
      ) +
      k.line(locks, kelpDeep, 6.4) +
      k.line(locks, kelp, 3, 0.9) +
      k.line("M69.6 93C65.5 102 62 110 60 119", kelpLit, 1.2, 0.6) +
      // Moonlight on her forearms and the crown of her head.
      k.clip(
        armL + armR + face,
        k.soft(
          `<ellipse cx="80" cy="66" rx="36" ry="17" fill="${k.mix(skin.glint, moonlight, 0.5)}" opacity="0.8"/>`,
          5,
        ),
      ) +
      // The swell she rises through, its crest breaking white-green against her.
      k.fill(
        swell,
        k.lin(
          [0, 152],
          [0, 200],
          [
            [0, trough],
            [1, deepSea],
          ],
        ),
      ) +
      k.clip(
        swell,
        k.soft(k.line(swellCrest, seaLit, 17, 0.9), 4.5) +
          // The trough behind the crest.
          k.soft(
            `<g transform="translate(0 15)">${k.line(swellCrest, k.mix(deepSea, k.suit.deep, 0.4), 9, 0.75)}</g>`,
            3.5,
          ),
      ) +
      `<path d="${swellCrest}" fill="none" stroke="${foam}" stroke-width="2" stroke-linecap="round" stroke-dasharray="26 7 14 5 34 9" opacity="0.9"/>` +
      k.soft(k.fill(swellFoam, foam, 0.4), 2) +
      k.fill(swellFoam, foam) +
      foamPatches +
      front.svg;

    return {
      picture,
      focus: [10, 190],
      salience:
        k.focus(80, 98, 28, 26) +
        k.focus(mx, my + 6, 36, 30, 0.9) +
        k.mark(armL + armR, 0.85, 1.5) +
        k.mark(bodice, 0.6, 1) +
        k.mark(hairBack, 0.5, 1) +
        k.mark(coil + tail, 0.65, 2) +
        at(160, 115, -36, false, k.mark(fin, 0.7, 1)) +
        `<path d="${swellCrest}" fill="none" stroke="#fff" stroke-width="6" opacity="0.5"/>` +
        k.mark(swellFoam, 0.7, 1.5) +
        k.mark(adrift, 0.7, 1.5),
      direction:
        k.dir(farSea, 2) +
        k.dir(moonDisc, -32) +
        k.flow(
          [
            [66, 86],
            [58, 110],
            [50, 140],
            [50, 174],
          ],
          15,
        ) +
        k.flow(
          [
            [94, 86],
            [102, 110],
            [110, 140],
            [110, 174],
          ],
          15,
        ) +
        k.dir(bodice, 86) +
        k.flow(armPtsL, 11) +
        k.flow(armPtsR, 11) +
        k.dir(swell, 3) +
        k.flow(
          [
            [-20, 169],
            [22, 166],
            [60, 156],
            [86, 157],
            [124, 168],
            [150, 169],
          ],
          14,
        ) +
        k.flow(looseL, 8) +
        k.flow(looseR, 8) +
        k.flow(coilPts, 13) +
        k.flow(tailPts, 10) +
        k.dir(front.d, 3),
      crisp:
        k.mark(moonDisc) +
        k.mark(face) +
        k.mark(armL + armR) +
        at(60, 59, 32, false, k.mark(hand)) +
        at(95, 67, -50, true, k.mark(hand)) +
        at(160, 115, -36, false, k.mark(fin)),
      specks: k.fill(stars, k.light) + k.fill(flecks, foam),
    };
  },
};
