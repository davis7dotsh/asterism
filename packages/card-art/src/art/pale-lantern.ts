import { circle, crescent, type Pen, star4, starField } from "../pen.ts";
import { hashStr, makeRng } from "../pencil.ts";
import type { ArtPiece } from "./types.ts";

const PALE = "#E4F0FF";
const PALE_CORE = "#FFFFFF";
const PALE_SOFT = "#F6FAFF";
const PALE_SILVER = "#AECAF0";
const PALE_DEEP = "#6F94CC";
const GOLD_WARM = "#F7D98A";
const GOLD_DEEP = "#8C6420";
const GOLD_DARK = "#5A3D10";
const BACK_BONE = "#E3D3AC";
const BACK_BONE_LIT = "#F6ECD4";
const BACK_INK = "#1D1838";
const FACE_TOP = "#423A98";
const FACE_BOT = "#1C174E";
const FACE_WIN = "#14103E";
const SHADOW = "#06051A";

const f1 = (v: number) => Math.round(v * 10) / 10;

type Pt = readonly [number, number];
type Quad = readonly [Pt, Pt, Pt, Pt]; // tl, tr, br, bl

const bilerp = ([tl, tr, br, bl]: Quad, u: number, v: number): Pt => {
  const tx = tl[0] + (tr[0] - tl[0]) * u;
  const ty = tl[1] + (tr[1] - tl[1]) * u;
  const bx = bl[0] + (br[0] - bl[0]) * u;
  const by = bl[1] + (br[1] - bl[1]) * u;
  return [f1(tx + (bx - tx) * v), f1(ty + (by - ty) * v)];
};

const polyPath = (pts: ReadonlyArray<Pt>) =>
  `M${pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L")}Z`;

const quadPath = (q: Quad) => polyPath(q);

/** Perspective face-down Asterism card drawn in bone and indigo pencil, catching lantern light on its upper edge. */
const cardBack = (p: Pen, q: Quad, boneColor: string, simplified = false) => {
  const pt = (u: number, v: number) => bilerp(q, u, v);
  const outer = quadPath(q);
  const inner = polyPath([pt(0.11, 0.08), pt(0.89, 0.08), pt(0.89, 0.92), pt(0.11, 0.92)]);
  const loz = polyPath([pt(0.5, 0.16), pt(0.82, 0.5), pt(0.5, 0.84), pt(0.18, 0.5)]);
  const lozInner = polyPath([pt(0.5, 0.26), pt(0.72, 0.5), pt(0.5, 0.74), pt(0.28, 0.5)]);
  const [cx, cy] = pt(0.5, 0.5);
  const [n1x, n1y] = pt(0.5, 0.34);
  const [s1x, s1y] = pt(0.5, 0.66);
  const rimW = p.tiny ? 2.4 : 1.5;
  return (
    p.dark(outer, BACK_INK) +
    p.pencil(outer, { color: boneColor, pressure: p.tiny ? 0.96 : 0.88, angle: -18 }) +
    p.line(outer, { color: BACK_INK, weight: rimW }) +
    (p.tiny || simplified
      ? ""
      : p.line(inner, { color: BACK_INK, weight: 0.6, opacity: 0.68, pressed: false })) +
    (p.tiny && simplified
      ? ""
      : p.dark(loz, BACK_INK) +
        (p.tiny ? "" : p.pencil(loz, { color: "#2C265C", pressure: 0.42, angle: 34 }))) +
    (p.tiny || simplified
      ? ""
      : p.line(lozInner, { color: boneColor, weight: 0.55, opacity: 0.78, pressed: false })) +
    (p.tiny && simplified
      ? ""
      : p.pencil(star4(cx, cy, p.tiny ? 2.6 : 2.2, 0.25), { color: boneColor, pressure: 1 })) +
    (p.tiny || simplified
      ? ""
      : p.pencil(circle(n1x, n1y, 0.65) + circle(s1x, s1y, 0.65), {
          color: boneColor,
          pressure: 0.9,
        }))
  );
};

/** Perspective face-up Asterism card drawn in royal-indigo pencil, gold rim, and burnished star. */
const cardFace = (p: Pen, q: Quad) => {
  const pt = (u: number, v: number) => bilerp(q, u, v);
  const outer = quadPath(q);
  const wBL = pt(0.14, 0.86);
  const wTL = pt(0.14, 0.32);
  const wPeak = pt(0.5, 0.1);
  const wTR = pt(0.86, 0.32);
  const wBR = pt(0.86, 0.86);
  const wMidL = pt(0.24, 0.16);
  const wMidR = pt(0.76, 0.16);
  const win =
    `M${wBL[0]} ${wBL[1]}L${wTL[0]} ${wTL[1]}` +
    `Q${wMidL[0]} ${wMidL[1]} ${wPeak[0]} ${wPeak[1]}` +
    `Q${wMidR[0]} ${wMidR[1]} ${wTR[0]} ${wTR[1]}` +
    `L${wBR[0]} ${wBR[1]}Z`;
  const [ex, ey] = pt(0.5, 0.52);
  const wVec = Math.hypot(wBR[0] - wBL[0], wBR[1] - wBL[1]);
  const hVec = Math.hypot(wBL[0] - wPeak[0], wBL[1] - wPeak[1]);
  const sy = Math.max(0.58, Math.min(0.88, (hVec / Math.max(1, wVec)) * 0.92));
  const starR = p.tiny ? 10.4 : 9.2;
  return (
    p.dark(outer, FACE_BOT) +
    p.pencil(outer, {
      color: FACE_TOP,
      pressure: p.tiny ? 0.92 : 0.78,
      angle: 78,
      fade: { from: [115, 178], to: [120, 206] },
    }) +
    p.line(outer, { color: p.accent, weight: p.tiny ? 3.2 : 1.8 }) +
    (p.tiny
      ? ""
      : p.dark(win, FACE_WIN) + p.line(win, { color: p.accent, weight: 0.7, opacity: 0.9 })) +
    p.scumble(ex, ey, starR * 1.15, starR * 0.85, {
      color: p.light,
      pressure: p.tiny ? 0.45 : 0.36,
    }) +
    `<g transform="translate(${ex} ${ey}) scale(1 ${f1(sy)})">` +
    p.pencil(star4(0, 0, starR, 0.28), { color: p.light, pressure: 1 }) +
    `</g>`
  );
};

const cx = 80;
const pivotY = 39;
const swing = 5;

const rot = (x: number, y: number): Pt => {
  const a = (swing * Math.PI) / 180;
  const dx = x - cx;
  const dy = y - pivotY;
  return [
    f1(cx + dx * Math.cos(a) - dy * Math.sin(a)),
    f1(pivotY + dx * Math.sin(a) + dy * Math.cos(a)),
  ];
};

// --- Chain from above.
const chainLinks =
  [-10, -2, 6, 14, 22, 30]
    .map((y, i) =>
      i % 2
        ? `M${cx} ${y - 3.3}V${y + 3.3}`
        : `M${cx - 2.4} ${y}a2.4 3.3 0 1 0 4.8 0a2.4 3.3 0 1 0 -4.8 0Z`,
    )
    .join("") + `M${cx} 33V38.5`;

// --- Lantern metalwork geometry.
const ring = circle(cx, 41, 3.6);
const bail = `M${cx - 4} 47.5L${cx} 44.5L${cx + 4} 47.5V51H${cx - 4}Z`;
const turret = `M${cx - 9} 55.5L${cx - 6.8} 50.5H${cx + 6.8}L${cx + 9} 55.5Z`;
const cupola =
  `M${cx - 27} 69.5C${cx - 22.5} 63 ${cx - 14.5} 57.5 ${cx - 9} 55.5` +
  `H${cx + 9}C${cx + 14.5} 57.5 ${cx + 22.5} 63 ${cx + 27} 69.5Z`;
const cupolaShade =
  `M${cx + 2} 55.5H${cx + 9}C${cx + 14.5} 57.5 ${cx + 22.5} 63 ${cx + 27} 69.5H${cx + 11}` +
  `C${cx + 9} 63 ${cx + 5.5} 57.5 ${cx + 2} 55.5Z`;
const cupolaRibs =
  `M${cx - 4.5} 55.5C${cx - 8} 61 ${cx - 11.5} 65.5 ${cx - 13.5} 69.5` +
  `M${cx + 4.5} 55.5C${cx + 8} 61 ${cx + 11.5} 65.5 ${cx + 13.5} 69.5` +
  `M${cx} 55.5V69.5`;
const eaves = `M${cx - 30.5} 69.5H${cx + 30.5}L${cx + 27} 73.5H${cx - 27}Z`;
const scrolls =
  `M${cx - 29.5} 70C${cx - 35.5} 68.5 ${cx - 35.5} 62.5 ${cx - 30.5} 62.5C${cx - 28.2} 62.5 ${cx - 27.6} 64.6 ${cx - 29.3} 65.4` +
  `M${cx + 29.5} 70C${cx + 35.5} 68.5 ${cx + 35.5} 62.5 ${cx + 30.5} 62.5C${cx + 28.2} 62.5 ${cx + 27.6} 64.6 ${cx + 29.3} 65.4`;

// Glass cage & warm-shaded right pane (separates the glowing white crescent cleanly without a dark outline).
const cage = `M${cx - 25.5} 73.5H${cx + 25.5}L${cx + 20.5} 122H${cx - 20.5}Z`;
const rightGlassPane = `M${cx + 12.6} 73.5H${cx + 25.5}L${cx + 20.5} 122H${cx + 10.2}Z`;
const bars = `M${cx - 12.6} 73.5L${cx - 10.2} 122M${cx + 12.6} 73.5L${cx + 10.2} 122`;
const tracery =
  `M${cx - 12.6} 83Q${cx - 6.8} 75.5 ${cx} 74Q${cx + 6.8} 75.5 ${cx + 12.6} 83` +
  `M${cx - 24.8} 82Q${cx - 18.8} 75.5 ${cx - 12.6} 82` +
  `M${cx + 12.6} 82Q${cx + 18.8} 75.5 ${cx + 24.8} 82` +
  `M${cx - 21} 117.2H${cx + 21}`;

const plinth = `M${cx - 23.8} 122H${cx + 23.8}L${cx + 21.5} 126H${cx - 21.5}Z`;
const bowl = `M${cx - 20.2} 126H${cx + 20.2}L${cx + 11.2} 133H${cx - 11.2}Z`;
const bowlShade = `M${cx + 3.5} 126H${cx + 20.2}L${cx + 11.2} 133H${cx + 1}Z`;
const dropFinial = `M${cx - 5} 133H${cx + 5}L${cx + 2.2} 136.8L${cx} 141.5L${cx - 2.2} 136.8Z`;

const boneHighlights =
  `M${cx - 26.5} 69C${cx - 22} 62.8 ${cx - 14.5} 57.5 ${cx - 9} 55.5H${cx + 2}` +
  `M${cx - 30} 69.5H${cx + 29.5}` +
  `M${cx - 25.5} 73.5L${cx - 20.5} 122` +
  `M${cx - 12.6} 73.5L${cx - 10.2} 122` +
  `M${cx + 12.6} 73.5L${cx + 10.2} 122` +
  `M${cx - 23.2} 122H${cx + 22.5}` +
  `M${cx - 19.6} 126L${cx - 11} 133`;

const crescentD = crescent(cx + 3.8, 98, 12.8, 1.38);

/** The Pale Lantern: a hanging moon-lantern with burnished pale-and-warm glass, ochre-and-gold metalwork, and an organic cone of varied light-pressure strokes landing on the flipping cards below. */
export const paleLantern: ArtPiece = {
  focus: [14, 208],
  draw: (p) => {
    // Three-pencil gold metalwork helper: ochre shadow, yellow-gold body, pale left edge.
    const metal = (d: string, angle: number, wide = false) =>
      p.dark(d, SHADOW) +
      p.pencil(d, { color: p.accent, pressure: p.tiny ? 0.94 : 0.8, angle }) +
      (wide
        ? p.pencil(d, {
            color: GOLD_DEEP,
            pressure: 0.68,
            angle: angle + 6,
            fade: { from: [cx + 26, 95], to: [cx - 4, 95] },
          }) +
          (p.tiny
            ? ""
            : p.pencil(d, {
                color: p.light,
                pressure: 0.46,
                angle: angle - 6,
                fade: { from: [cx - 28, 95], to: [cx - 4, 95] },
              }))
        : p.tiny
          ? ""
          : p.pencil(d, { color: GOLD_DEEP, pressure: 0.44, angle: angle + 10 }));

    // --- Organic cone of light: irregular spacing, varied lengths & pressure, densest near lantern,
    // mostly fading before the cards with a few long wisps reaching down into the light pool.
    const [blTop, btTop] = rot(cx - 20.5, 112);
    const [brTop, brtTop] = rot(cx + 20.5, 112);
    const mainCone = `M${blTop} ${btTop}L14 201Q80 216 146 201L${brTop} ${brtTop}Z`;

    const buildLightCone = () => {
      if (p.tiny) {
        return (
          p.pencil(mainCone, {
            color: PALE,
            pressure: 0.36,
            fade: { from: [80, 112], to: [80, 212] },
          }) + p.scumble(80, 197, 56, 13, { color: PALE_SOFT, pressure: 0.38 })
        );
      }
      const rnd = makeRng(hashStr("pale-lantern-cone-v3"));
      const count = p.size === "large" ? 18 : 14;
      let warmCone = "";
      let paleCone = "";

      for (let i = 0; i < count; i++) {
        const jitter = (rnd() - 0.5) * 0.85;
        const u = Math.max(0.04, Math.min(0.96, (i + 0.5 + jitter) / count));
        const center = Math.max(0, 1 - Math.abs(2 * u - 1) ** 1.35);
        if (center < 0.2 && rnd() < 0.35) continue;

        const x0 = blTop + (brTop - blTop) * u;
        const y0 = btTop + (brtTop - btTop) * u + 4 + rnd() * 6;
        const xEnd = 14 + (146 - 14) * u + (rnd() - 0.5) * 7;
        const yEnd = 196 + 10 * Math.sin(u * Math.PI);

        // Stop rays above the mid-flip card & directional arrow (u in 0.32..0.60) so dark paper frames the turn!
        const overFlip = u > 0.3 && u < 0.62;
        const maxReach = overFlip ? 0.34 : 0.72;
        const reach = Math.min(maxReach, 0.24 + 0.38 * center + rnd() * 0.16);
        const seg = `M${f1(x0)} ${f1(y0)}L${f1(x0 + (xEnd - x0) * reach)} ${f1(y0 + (yEnd - y0) * reach)}`;
        if (i % 2 === 0) warmCone += seg;
        else paleCone += seg;
      }

      return (
        p.line(paleCone, { color: PALE_SOFT, weight: 1.5, opacity: 0.28, taper: "end" }) +
        p.line(warmCone, { color: p.light, weight: 1.45, opacity: 0.26, taper: "end" }) +
        p.scumble(80, 197, 52, 10, { color: PALE_SOFT, pressure: 0.28, angle: 2 })
      );
    };

    // --- Three cards on the tabletop: Face-down (left) -> Mid-flip (center) -> Face-up (right).
    const cLeft: Quad = [
      [22, 180],
      [52, 178],
      [47, 205],
      [15, 203],
    ];
    const cFlipBack: Quad = [
      [60, 156],
      [72.5, 155],
      [79, 196],
      [66.5, 192],
    ];
    const cFlipFace: Quad = [
      [72.5, 155],
      [78.5, 159.5],
      [83.5, 198],
      [79, 196],
    ];
    const flipFacePath = quadPath(cFlipFace);
    const flipFaceRim = `M72.5 155L78.5 159.5L83.5 198L79 196`;
    const flipContact = `M64 194L84.5 198.5L80.5 202L60.5 197.5Z`;
    const flipTrail = `M54 164C54 154 61 148 73 149`;
    const cRight: Quad = [
      [96, 178],
      [133, 180],
      [141, 205],
      [99, 204],
    ];

    const motes =
      circle(46, 145, 1.1) +
      circle(108, 150, 1) +
      circle(96, 165, 0.9) +
      star4(116, 159, 2.2, 0.22) +
      star4(40, 161, 2, 0.22);

    const kDark = p.weight("k") + 1.4;
    const [ffCx, ffCy] = bilerp(cFlipFace, 0.52, 0.52);

    // Warm-pale lantern light catching the upper edges & lit faces of the three cards below.
    const cardLightHits = p.tiny
      ? ""
      : p.line(`M${cLeft[0][0]} ${cLeft[0][1]}L${cLeft[1][0]} ${cLeft[1][1]}L50.5 186`, {
          color: PALE_CORE,
          weight: 1.55,
          opacity: 0.92,
          pressed: false,
        }) +
        p.line("M26 183L49 181.5M23 186L47 185", {
          color: p.light,
          weight: 1.1,
          opacity: 0.58,
          pressed: false,
        }) +
        p.line(`M${cRight[0][0]} ${cRight[0][1]}L${cRight[1][0]} ${cRight[1][1]}`, {
          color: PALE_CORE,
          weight: 1.65,
          opacity: 0.94,
          pressed: false,
        }) +
        p.line("M97.5 182L131 183.5M98 186L119 187", {
          color: p.light,
          weight: 1.0,
          opacity: 0.45,
          pressed: false,
        });

    return (
      // --- Night sky stars.
      p.stars(
        starField([
          [16, 22, 1.1],
          [144, 20, 1.3],
          [20, 114, 1],
          [140, 110, 1.1],
          [24, 62, 2.2],
          [136, 68, 2],
        ]),
      ) +
      // --- Organic cone of varied light-pressure strokes thinning downward (clear of turning card).
      buildLightCone() +
      (p.tiny ? "" : p.pencil(motes, { color: PALE_CORE, pressure: 0.92 })) +
      // --- Suspension chain.
      p.line(chainLinks, { color: SHADOW, weight: p.weight("m") + 1.6 }) +
      p.x(chainLinks) +
      (p.tiny ? "" : p.line(chainLinks, { color: p.light, weight: 0.5, opacity: 0.58 })) +
      // --- Hanging lantern (swung gently on its ring).
      `<g transform="rotate(${swing} ${cx} ${pivotY})">` +
      // Soft scumbled halo around the lantern glass (no dial circle or cross-hatch).
      (p.tiny
        ? p.glow(cx, 97, 46, 0.55) + p.scumble(cx, 97, 26, 26, { color: PALE_CORE, pressure: 0.52 })
        : p.scumble(cx, 97, 36, 32, { color: p.light, pressure: 0.24, angle: -42 })) +
      // Ring, bail & turret in ochre and gold.
      p.line(ring, { color: SHADOW, weight: p.weight("m") + 1.6 }) +
      p.x(ring) +
      metal(bail, 3) +
      p.x(bail) +
      metal(turret, 3) +
      p.x(turret) +
      // Cupola cap & scroll eaves.
      p.line(scrolls, { color: SHADOW, weight: p.weight("m") + 1.6 }) +
      p.line(scrolls, { color: p.accent, weight: p.weight("m") }) +
      metal(cupola, -16, true) +
      p.pencil(cupolaShade, { color: GOLD_DARK, pressure: 0.52, angle: 34, within: cupola }) +
      (p.tiny ? "" : p.line(cupolaRibs, { color: GOLD_DARK, weight: 0.8, opacity: 0.7 })) +
      p.line(cupola, { color: SHADOW, weight: kDark, opacity: 0.55 }) +
      p.xk(cupola) +
      metal(eaves, 2) +
      p.x(eaves) +
      // Focal lantern glass: cool moon-blue behind the crescent so its crisp white silhouette pops cleanly,
      // warm ochre-gold on the right side pane and perimeter.
      p.dark(cage, "#2A3C72") +
      p.pencil(cage, { color: PALE_DEEP, pressure: p.tiny ? 0.92 : 0.84, angle: 86 }) +
      (p.tiny
        ? p.pencil(cage, {
            color: PALE_CORE,
            pressure: 0.92,
            fade: { at: [cx, 97], r: 24, hold: 0.35 },
          }) +
          p.line(crescentD, { color: "#2A3C72", weight: 2.2 }) +
          p.pencil(crescentD, { color: PALE_CORE, pressure: 1 })
        : p.pencil(rightGlassPane, {
            color: GOLD_WARM,
            pressure: 0.62,
            angle: 84,
            within: cage,
          }) +
          p.pencil(cage, {
            color: p.light,
            pressure: 0.58,
            angle: 82,
            fade: { rim: 9.0 },
          }) +
          p.pencil(cage, {
            color: PALE_SILVER,
            pressure: 0.6,
            angle: 88,
            fade: { from: [cx - 24, 97], to: [cx + 8, 97] },
          }) +
          p.pencil(crescentD, { color: PALE_CORE, pressure: 1, angle: 86 })) +
      // Gothic tracery, cage frame & mullions stroked along the bars in ochre and yellow.
      (p.tiny ? "" : p.line(tracery, { color: p.accent, weight: 0.8, opacity: 0.9 })) +
      p.line(cage, { color: SHADOW, weight: kDark, opacity: 0.48 }) +
      p.xk(cage) +
      p.line(bars, { color: SHADOW, weight: p.weight("m") + 1.4, opacity: 0.5 }) +
      p.line(bars, { color: GOLD_DEEP, weight: p.weight("m") * 1.15 }) +
      p.line(bars, { color: p.accent, weight: p.weight("m") * 0.82 }) +
      // Lower plinth, bowl & drop finial.
      metal(plinth, 2) +
      p.x(plinth) +
      metal(bowl, 3, true) +
      p.pencil(bowlShade, { color: GOLD_DARK, pressure: 0.52, angle: 16, within: bowl }) +
      p.xk(bowl) +
      metal(dropFinial, 88) +
      p.x(dropFinial) +
      (p.tiny ? "" : p.line(boneHighlights, { color: p.light, weight: 0.72, opacity: 0.78 })) +
      `</g>` +
      // --- Cards on the table: grounded contact shadows + three cards + warm light hits on top edges.
      `<g transform="translate(-0.8 2)">${p.pencil(quadPath(cLeft), { color: SHADOW, pressure: 0.62, angle: 3 })}</g>` +
      `<g transform="translate(0.8 2)">${p.pencil(quadPath(cRight), { color: SHADOW, pressure: 0.64, angle: 3 })}</g>` +
      p.pencil(flipContact, { color: SHADOW, pressure: 0.58, angle: 3 }) +
      cardBack(p, cLeft, BACK_BONE) +
      cardFace(p, cRight) +
      cardLightHits +
      // Center card: mid-flip catching the brightest lantern light along its top & turning edges.
      p.dark(flipFacePath, FACE_BOT) +
      p.pencil(flipFacePath, { color: FACE_TOP, pressure: p.tiny ? 0.9 : 0.78, angle: 82 }) +
      (p.tiny
        ? ""
        : p.pencil(star4(ffCx, ffCy, 4.2, 0.28), {
            color: p.light,
            pressure: 1,
            within: flipFacePath,
          })) +
      p.line(flipFaceRim, { color: p.accent, weight: p.tiny ? 2.4 : 1.4 }) +
      cardBack(p, cFlipBack, BACK_BONE_LIT, true) +
      p.line(
        `M${cFlipBack[0][0]} ${cFlipBack[0][1]}L${cFlipBack[1][0]} ${cFlipBack[1][1]}L${cFlipBack[2][0]} ${cFlipBack[2][1]}`,
        {
          color: PALE_CORE,
          weight: p.tiny ? 1.5 : 1.45,
          opacity: 0.96,
          pressed: false,
        },
      ) +
      // Directional flip arc: tapered from faint tail to bright tip.
      (p.tiny
        ? ""
        : p.line(flipTrail, { color: PALE_SOFT, weight: 1.35, opacity: 0.9, taper: "start" }) +
          p.pencil(star4(75, 149.2, 2.1, 0.24), { color: PALE_CORE, pressure: 1 }))
    );
  },
  // Warm brass round a cool light: the lantern hangs large over a dark table, and its cone picks
  // four cards out of the dark, each in its own suit colour.
  reference: (k) => {
    const brass = k.tone(k.local.brass);
    const wood = k.tone(k.local.darkWood);
    const paper = k.tone(k.local.parchment);
    // The lantern's light is the one cool white in the picture; it is never toned by the gold.
    const cool = k.mix(k.local.ice, "#FFFFFF", 0.55);
    const glass = k.mix(k.local.ice, k.local.azure, 0.4);
    const backlit = k.mix(brass.mid, brass.shadow, 0.45);
    const slateBlue = k.mix(k.mix(k.local.slate, k.local.azure, 0.45), glass, 0.25);
    const leftGlassPane = `M${cx - 25.5} 73.5H${cx - 12.6}L${cx - 10.2} 122H${cx - 20.5}Z`;
    const midGlassPane = `M${cx - 12.6} 73.5H${cx + 12.6}L${cx + 10.2} 122H${cx - 10.2}Z`;
    const [vx, vw] = [k.view.x, k.view.w];
    /** The lantern's own paths, enlarged and swung a little on its ring. */
    const hung = (svg: string) =>
      `<g transform="translate(80 16) rotate(4) scale(1.08) translate(-80 -41)">${svg}</g>`;
    const metal = (d: string) =>
      k.fill(
        d,
        k.lin(
          [cx - 28, 0],
          [cx + 28, 0],
          [
            [0, brass.glint],
            [0.25, brass.lit],
            [0.62, brass.mid],
            [1, brass.shadow],
          ],
        ),
      );

    const tableTop = `M${vx} 146H${vx + vw}V240H${vx}Z`;
    const cone = "M52 102L96 105L156 168H0Z";
    const coneL = "M52 102L67 103L50 168H0Z";
    const coneM = "M67 103L82 104L104 168H50Z";
    const coneR = "M82 104L96 105L156 168H104Z";

    // Four cards lying face up in the pool of light, one of each suit, seen foreshortened on the
    // table; the red one lies across a corner of the green.
    const cards: ReadonlyArray<readonly [Quad, string]> = [
      [
        [
          [8, 153],
          [35, 151],
          [37, 165],
          [5, 168],
        ],
        k.local.violet,
      ],
      [
        [
          [73, 150],
          [104, 152],
          [107, 166],
          [72, 164],
        ],
        k.local.leaf,
      ],
      [
        [
          [45, 159],
          [79, 154],
          [86, 170],
          [48, 177],
        ],
        k.local.ember,
      ],
      [
        [
          [113, 160],
          [144, 157],
          [151, 172],
          [116, 177],
        ],
        k.local.water,
      ],
    ];
    const inset = (q: Quad, a: number, b: number) =>
      polyPath([bilerp(q, a, a), bilerp(q, b, a), bilerp(q, b, b), bilerp(q, a, b)]);
    const lozenge = (q: Quad) =>
      polyPath([
        bilerp(q, 0.5, 0.26),
        bilerp(q, 0.72, 0.5),
        bilerp(q, 0.5, 0.74),
        bilerp(q, 0.28, 0.5),
      ]);
    const cardAt = ([q, hue]: readonly [Quad, string]) => {
      // Away from the lantern the light falls off, so the outer cards are a tone deeper.
      const far = Math.min(1, Math.abs(bilerp(q, 0.5, 0.5)[0] - 78) / 62);
      const lit = k.mix(k.mix(hue, cool, 0.32 * (1 - far)), k.suit.dark, far * 0.42);
      return (
        k.soft(
          `<g transform="translate(${f1((bilerp(q, 0.5, 0.5)[0] - 78) * 0.06)} 2.4)">${k.fill(quadPath(q), wood.deep, 0.95)}</g>`,
          1.1,
        ) +
        k.fill(quadPath(q), k.mix(paper.glint, k.suit.mid, far * 0.5)) +
        k.fill(
          inset(q, 0.1, 0.9),
          k.lin(
            [0, q[0][1]],
            [0, q[2][1]],
            [
              [0, lit],
              [1, k.mix(lit, k.suit.dark, 0.3)],
            ],
          ),
        ) +
        k.fill(lozenge(q), k.mix(k.mix(paper.glint, hue, 0.2), k.suit.mid, far * 0.4))
      );
    };
    const quads = cards.map(([q]) => quadPath(q)).join("");
    const stars = starField([
      [14, 30, 1.6],
      [148, 26, 1.6],
      [-12, 84, 1.5],
      [170, 92, 1.6],
      [24, 70, 2.4],
      [140, 62, 1.4],
      [10, 128, 1.4],
      [162, 138, 1.5],
    ]);
    const motes = [
      [58, 128, 1.3],
      [92, 136, 1.4],
      [70, 143, 1.2],
      [112, 147, 1.3],
      [42, 146, 1.2],
    ]
      .map(([x, y, r]) => circle(x!, y!, r!))
      .join("");

    const picture =
      k.sky({
        horizon: 146,
        lift: 0.42,
        glow: { at: [76, 78], r: 104, color: k.suit.bright, strength: 0.6 },
      }) +
      k.glow(76, 78, 54, cool, 0.85) +
      // The table: dark wood, lit in a pool under the lantern.
      k.fill(
        tableTop,
        k.lin(
          [0, 146],
          [0, 240],
          [
            [0, wood.mid],
            [0.4, k.mix(wood.shadow, k.suit.dark, 0.55)],
            [1, k.suit.deep],
          ],
        ),
      ) +
      k.clip(
        tableTop,
        k.soft(
          `<ellipse cx="76" cy="166" rx="78" ry="19" fill="${k.mix(k.mix(wood.lit, k.local.wood, 0.45), k.suit.mid, 0.2)}" opacity="0.9"/>`,
          7,
        ) +
          // The lantern's own cool light, in a shallow pool under the middle cards.
          k.soft(
            `<ellipse cx="78" cy="163" rx="52" ry="11" fill="${k.mix(k.local.wood, cool, 0.72)}" opacity="0.95"/>`,
            4.5,
          ),
      ) +
      // The table's far edge is lost in the dark, not ruled.
      k.soft(k.line(`M${vx} 146H${vx + vw}`, k.suit.mid, 7, 0.7), 3) +
      // The cone of light in the air.
      k.soft(
        k.fill(
          cone,
          k.lin(
            [0, 102],
            [0, 168],
            [
              [0, cool, 0.52],
              [1, cool, 0.22],
            ],
          ),
        ),
        4.5,
      ) +
      cards.map(cardAt).join("") +
      hung(
        k.line(chainLinks, brass.mid, 1.7) +
          k.line(ring, brass.lit, 1.9) +
          metal(bail) +
          metal(turret) +
          k.line(scrolls, brass.mid, 2.2) +
          metal(cupola) +
          k.fill(cupolaShade, brass.shadow, 0.5) +
          k.line(cupolaRibs, brass.shadow, 0.9, 0.55) +
          k.line(
            `M${cx - 25} 68C${cx - 21} 62.500 ${cx - 14} 58 ${cx - 8} 56.500`,
            brass.glint,
            1.3,
            0.9,
          ) +
          metal(eaves) +
          // The glass: lit from within, palest at its heart, blue toward the frame.
          k.fill(
            cage,
            k.rad([cx + 1, 98], 36, [
              [0, cool],
              [0.3, k.mix(cool, glass, 0.4)],
              [0.62, glass],
              [1, slateBlue],
            ]),
          ) +
          // The side panes are seen at a slant: slate blue, the light kept to the middle.
          k.fill(leftGlassPane, slateBlue, 0.6) +
          k.fill(rightGlassPane, k.mix(slateBlue, k.suit.mid, 0.3), 0.72) +
          k.glow(cx + 1, 98, 17, "#FFFFFF", 0.5) +
          k.fill(circle(cx + 3.8, 98, 12.8), k.mix(k.local.azure, k.suit.bright, 0.4), 0.42) +
          k.fill(crescentD, "#FFFFFF") +
          k.line(tracery, backlit, 1.4) +
          k.line(bars, backlit, 2.3) +
          k.line(cage, brass.mid, 2.5) +
          k.line(`M${cx - 25.5} 73.500L${cx - 20.5} 122`, brass.lit, 1.7) +
          metal(plinth) +
          metal(bowl) +
          k.fill(bowlShade, brass.shadow, 0.45) +
          metal(dropFinial),
      );

    return {
      picture,
      focus: [10, 190],
      salience:
        k.focus(76, 78, 38, 46) +
        hung(
          k.mark(cupola + eaves + plinth + bowl + dropFinial + bail + turret, 0.75, 1.5) +
            k.mark(chainLinks, 0.7, 1.8),
        ) +
        k.mark(quads, 0.8, 1.5),
      direction:
        k.dir(tableTop, 2) +
        k.dir(coneL, -64, 0.7) +
        k.dir(coneM, 90, 0.7) +
        k.dir(coneR, 64, 0.7) +
        hung(
          k.dir(leftGlassPane + rightGlassPane, 86) +
            k.dir(midGlassPane, -54) +
            k.dir(plinth + bowl + eaves, 2),
        ) +
        cards
          .map(([q]) =>
            k.dir(quadPath(q), (Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]) * 180) / Math.PI),
          )
          .join(""),
      crisp: hung(k.mark(cage) + k.mark(crescentD) + k.mark(cupola)) + k.mark(quads),
      specks: k.fill(stars, k.light) + k.fill(motes, cool),
    };
  },
};
