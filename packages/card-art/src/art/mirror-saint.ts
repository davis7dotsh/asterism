import { circle, rays, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const f1 = (v: number) => Math.round(v * 10) / 10;
const PALE_MOTH = "#BCD7F3";
const PALE_SPOT = "#F5FAFF";
const PALE_DEEP = "#283D5C";
const GOLD_MOTH = "#F0BC44";
const GOLD_DEEP = "#4A2B06";
const HOOD_LINING = "#6A203E";
const HOOD_SHADOW = "#220815";
const PLEAT = "#261852";
const PLEAT_SHADE = "#120A2C";
const ROBE_LIT = "#2E296F";
const ROBE_DEEP = "#0B0920";
const ROBE_LINE = "#747CC2";
const SKIN = "#F4E7CA";
const SKIN_SHADE = "#C7B28B";
const ROBE_MID = "#454092";
const NIGHT = "#0B0910";
const GLASS = "#DDEAF8";
const GLASS_SHADE = "#8FADD0";
/** Cloth is stroked the way it hangs; the hem band is stroked along its run. */
const DRAPE = 82;
const ALONG = 3;

const cx = 80;

// --- Silhouette: tall, slender hooded figure with a subtle pointed cowl peak and sculpted hem.
const hemY = 177.5;
const hemTop = 162.5;
const hemW = 50;
const hemWave =
  `Q${cx - 40} ${hemY - 2.4} ${cx - 29} ${hemY + 0.6}` +
  `Q${cx - 18} ${hemY + 2.2} ${cx - 8} ${hemY - 0.8}` +
  `Q${cx} ${hemY - 3.2} ${cx + 8} ${hemY - 0.8}` +
  `Q${cx + 18} ${hemY + 2.2} ${cx + 29} ${hemY + 0.6}` +
  `Q${cx + 40} ${hemY - 2.4} ${cx + hemW} ${hemY}`;
const robe =
  `M${cx} 19` +
  `C${cx - 17.5} 21.5 ${cx - 28.5} 39 ${cx - 27.5} 70` +
  `C${cx - 37} 86 ${cx - 42} 114 ${cx - 46} 145` +
  `C${cx - 48} 160 ${cx - 49} 170 ${cx - hemW} ${hemY}` +
  hemWave +
  `C${cx + 49} 170 ${cx + 48} 160 ${cx + 46} 145` +
  `C${cx + 42} 114 ${cx + 37} 86 ${cx + 27.5} 70` +
  `C${cx + 28.5} 39 ${cx + 17.5} 21.5 ${cx} 19Z`;

// Hood interior: thin deep-garnet/maroon lining framing the silver mirror, with a soft dark arch shadow.
const hoodEdge = `M${cx - 19.5} 79C${cx - 25} 52 ${cx - 15} 32 ${cx} 30.5C${cx + 15} 32 ${cx + 25} 52 ${cx + 19.5} 79`;
const lining = `${hoodEdge}C${cx + 11} 83.5 ${cx - 11} 83.5 ${cx - 19.5} 79Z`;
const hoodShadow =
  `M${cx - 19.5} 79C${cx - 25} 52 ${cx - 15} 32 ${cx} 30.5C${cx + 15} 32 ${cx + 25} 52 ${cx + 19.5} 79` +
  `L${cx + 15.8} 78C${cx + 19.8} 55 ${cx + 12.2} 37 ${cx} 36.2C${cx - 12.2} 37 ${cx - 19.8} 55 ${cx - 15.8} 78Z`;
const cowlDrape = `M${cx - 19.5} 79C${cx - 14} 83.5 ${cx - 7.5} 87 ${cx} 89C${cx + 7.5} 87 ${cx + 14} 83.5 ${cx + 19.5} 79`;

// --- Lower robe: tall midnight-indigo cloak with long confident sweeping folds and a narrow violet pleat.
const centerPleat =
  `M${cx - 4.8} 123C${cx - 5.8} 138 ${cx - 7.0} 152 ${cx - 8.4} ${hemTop + 1}` +
  `H${cx + 8.4}C${cx + 7.0} 152 ${cx + 5.8} 138 ${cx + 4.8} 123Z`;
const pleatShade =
  `M${cx - 1.9} 124C${cx - 2.3} 138 ${cx - 2.8} 152 ${cx - 3.3} ${hemTop + 1}` +
  `H${cx + 3.3}C${cx + 2.8} 152 ${cx + 2.3} 138 ${cx + 1.9} 124Z`;

const litRidges =
  `M${cx - 29} 112C${cx - 33} 130 ${cx - 36.5} 148 ${cx - 39.5} ${hemTop + 1}` +
  `L${cx - 28.5} ${hemTop + 1}C${cx - 26} 148 ${cx - 23.5} 132 ${cx - 21} 118Z` +
  `M${cx + 28.5} 113C${cx + 32.5} 131 ${cx + 36} 148 ${cx + 39} ${hemTop + 1}` +
  `L${cx + 29} ${hemTop + 1}C${cx + 26.5} 148 ${cx + 24} 132 ${cx + 21.5} 118Z` +
  `M${cx - 15.5} 122C${cx - 18} 137 ${cx - 20.5} 151 ${cx - 22.5} ${hemTop + 1}` +
  `L${cx - 13.5} ${hemTop + 1}C${cx - 11.8} 151 ${cx - 10.2} 137 ${cx - 8.8} 123Z` +
  `M${cx + 15.5} 122C${cx + 18} 137 ${cx + 20.5} 151 ${cx + 22.5} ${hemTop + 1}` +
  `L${cx + 13.5} ${hemTop + 1}C${cx + 11.8} 151 ${cx + 10.2} 137 ${cx + 8.8} 123Z`;
const shadowTroughs =
  `M${cx - 39.5} 112C${cx - 42.5} 132 ${cx - 45.5} 149 ${cx - 47.8} ${hemTop + 1}` +
  `L${cx - 40} ${hemTop + 1}C${cx - 37} 149 ${cx - 34} 132 ${cx - 31.5} 116Z` +
  `M${cx + 39} 112C${cx + 42.5} 132 ${cx + 45.5} 149 ${cx + 48} ${hemTop + 1}` +
  `L${cx + 39.5} ${hemTop + 1}C${cx + 36.5} 149 ${cx + 33.5} 132 ${cx + 30.5} 116Z` +
  `M${cx - 23} 120C${cx - 25.5} 137 ${cx - 27.5} 151 ${cx - 29} ${hemTop + 1}` +
  `L${cx - 22.5} ${hemTop + 1}C${cx - 20.2} 151 ${cx - 18.2} 137 ${cx - 16.5} 122Z` +
  `M${cx + 22.5} 120C${cx + 25} 137 ${cx + 27.5} 151 ${cx + 29.5} ${hemTop + 1}` +
  `L${cx + 22.5} ${hemTop + 1}C${cx + 20.2} 151 ${cx + 18.2} 137 ${cx + 16.5} 122Z`;

// Long confident drapery fold lines sweeping down into the hem band.
const primaryFolds =
  `M${cx - 35} 109C${cx - 38.5} 128 ${cx - 41.5} 146 ${cx - 43.8} ${hemTop - 0.3}` +
  `M${cx - 24} 122C${cx - 26.8} 137 ${cx - 29.2} 150 ${cx - 31} ${hemTop - 0.3}` +
  `M${cx - 12.8} 124C${cx - 14.5} 138 ${cx - 16.2} 150 ${cx - 17.8} ${hemTop - 0.5}` +
  `M${cx + 34.5} 110C${cx + 38.2} 129 ${cx + 41.2} 146 ${cx + 43.5} ${hemTop - 0.3}` +
  `M${cx + 24.5} 121C${cx + 27.2} 137 ${cx + 29.6} 150 ${cx + 31.5} ${hemTop - 0.3}` +
  `M${cx + 13} 124C${cx + 14.8} 138 ${cx + 16.5} 150 ${cx + 18} ${hemTop - 0.5}`;
const secondaryFolds =
  `M${cx - 29.5} 116C${cx - 32.8} 133 ${cx - 35.5} 148 ${cx - 37.5} ${hemTop - 0.3}` +
  `M${cx + 29.5} 116C${cx + 32.8} 133 ${cx + 35.5} 148 ${cx + 37.5} ${hemTop - 0.3}` +
  `M${cx} 126V${hemTop - 2.5}`;

// Narrow gold-trimmed central pleat piping.
const pleatTrim =
  `M${cx - 4.8} 124C${cx - 5.8} 138 ${cx - 7.0} 151 ${cx - 8.4} ${hemTop - 1.2}` +
  `M${cx + 4.8} 124C${cx + 5.8} 138 ${cx + 7.0} 151 ${cx + 8.4} ${hemTop - 1.2}`;
const pleatDiamonds = [138, 150]
  .map((y) => `M${cx} ${y - 2.2}L${cx + 1.8} ${y}L${cx} ${y + 2.2}L${cx - 1.8} ${y}Z`)
  .join("");

// --- Rich ornamental hem (y 160..178): slightly arched at center so the medium tag ribbon never hides the frieze.
const hemTopLine = `M${cx - 48} ${hemTop}Q${cx} ${hemTop - 4.2} ${cx + 48} ${hemTop}`;
const hemInnerLine = `M${cx - 48.6} ${hemTop + 2.7}Q${cx} ${hemTop - 1.5} ${cx + 48.6} ${hemTop + 2.7}`;
const hemBand =
  `M${cx - 48} ${hemTop}Q${cx} ${hemTop - 4.2} ${cx + 48} ${hemTop}` +
  `L${cx + hemW} ${hemY}` +
  `Q${cx + 40} ${hemY - 2.4} ${cx + 29} ${hemY + 0.6}` +
  `Q${cx + 18} ${hemY + 2.2} ${cx + 8} ${hemY - 0.8}` +
  `Q${cx} ${hemY - 3.2} ${cx - 8} ${hemY - 0.8}` +
  `Q${cx - 18} ${hemY + 2.2} ${cx - 29} ${hemY + 0.6}` +
  `Q${cx - 40} ${hemY - 2.4} ${cx - hemW} ${hemY}Z`;
const hemGoldEdge =
  `M${cx - hemW} ${hemY - 2.8}` +
  `Q${cx - 40} ${hemY - 5.2} ${cx - 29} ${hemY - 2.2}` +
  `Q${cx - 18} ${hemY - 0.6} ${cx - 8} ${hemY - 3.6}` +
  `Q${cx} ${hemY - 6.0} ${cx + 8} ${hemY - 3.6}` +
  `Q${cx + 18} ${hemY - 0.6} ${cx + 29} ${hemY - 2.2}` +
  `Q${cx + 40} ${hemY - 5.2} ${cx + hemW} ${hemY - 2.8}` +
  `L${cx + hemW} ${hemY + 0.8}` +
  `Q${cx + 40} ${hemY - 1.6} ${cx + 29} ${hemY + 1.4}` +
  `Q${cx + 18} ${hemY + 3.0} ${cx + 8} ${hemY}` +
  `Q${cx} ${hemY - 2.4} ${cx - 8} ${hemY}` +
  `Q${cx - 18} ${hemY + 3.0} ${cx - 29} ${hemY + 1.4}` +
  `Q${cx - 40} ${hemY - 1.6} ${cx - hemW} ${hemY + 0.8}Z`;
// Richer ornament placed prominently on the flanks and subtly lifted at center.
const hemLozenges = [-38, -24.5, -12, 0, 12, 24.5, 38]
  .map((dx) => {
    const y = 167.2 + (dx * dx) / 720;
    const r = dx === 0 ? 2.5 : 2.9;
    return `M${cx + dx} ${y - r}L${cx + dx + r * 0.88} ${y}L${cx + dx} ${y + r}L${cx + dx - r * 0.88} ${y}Z`;
  })
  .join("");
const hemDots = [-44.5, -31.2, -18.2, -6, 6, 18.2, 31.2, 44.5]
  .map((dx) => {
    const y = 167.2 + (dx * dx) / 720;
    return circle(cx + dx, y, 1.0);
  })
  .join("");

// --- Mirror face: brightest, cleanest shape in the piece (luminous silvered glass + crisp sheen).
const mirror =
  `M${cx} 39.5` +
  `C${cx + 11.8} 39.5 ${cx + 16.0} 49.0 ${cx + 16.0} 58.0` +
  `C${cx + 16.0} 68.0 ${cx + 10.8} 76.5 ${cx} 76.5` +
  `C${cx - 10.8} 76.5 ${cx - 16.0} 68.0 ${cx - 16.0} 58.0` +
  `C${cx - 16.0} 49.0 ${cx - 11.8} 39.5 ${cx} 39.5Z`;
const mirrorInnerBevel =
  `M${cx} 41.7` +
  `C${cx + 10.1} 41.7 ${cx + 13.8} 50.0 ${cx + 13.8} 58.0` +
  `C${cx + 13.8} 66.6 ${cx + 9.4} 74.3 ${cx} 74.3` +
  `C${cx - 9.4} 74.3 ${cx - 13.8} 66.6 ${cx - 13.8} 58.0` +
  `C${cx - 13.8} 50.0 ${cx - 10.1} 41.7 ${cx} 41.7Z`;
const sheenPrimary = `M${cx - 15} 65.5L${cx + 4.5} 37L${cx + 10.5} 37L${cx - 9} 67.5Z`;
const sheenThin = `M${cx - 4.4} 74.5L${cx + 13.6} 46L${cx + 16.2} 46L${cx - 1.8} 75.5Z`;

// --- Sleeves: slimmer shoulders, crisp outer silhouette, soft inner fold into the chest.
const sleeveL =
  `M${cx - 27.5} 72` +
  `C${cx - 44.5} 90 ${cx - 45.5} 115 ${cx - 29.5} 129` +
  `L${cx - 25.5} 119.5` +
  `C${cx - 35.5} 112 ${cx - 37.5} 96 ${cx - 27} 81Z`;
const sleeveR =
  `M${cx + 27.5} 72` +
  `C${cx + 44.5} 90 ${cx + 45.5} 115 ${cx + 29.5} 129` +
  `L${cx + 25.5} 119.5` +
  `C${cx + 35.5} 112 ${cx + 37.5} 96 ${cx + 27} 81Z`;
const sleeves = sleeveL + sleeveR;
const sleeveOuter =
  `M${cx - 27.5} 72C${cx - 44.5} 90 ${cx - 45.5} 115 ${cx - 29.5} 129` +
  `M${cx + 27.5} 72C${cx + 44.5} 90 ${cx + 45.5} 115 ${cx + 29.5} 129`;
const sleeveInner =
  `M${cx - 25.5} 119.5C${cx - 35.5} 112 ${cx - 37.5} 96 ${cx - 27} 81` +
  `M${cx + 25.5} 119.5C${cx + 35.5} 112 ${cx + 37.5} 96 ${cx + 27} 81`;
const sleeveLit =
  `M${cx - 29.5} 77C${cx - 42.5} 93 ${cx - 42.5} 113 ${cx - 29.5} 126L${cx - 27.5} 122C${cx - 38} 113 ${cx - 39.5} 96 ${cx - 29} 80Z` +
  `M${cx + 29.5} 77C${cx + 42.5} 93 ${cx + 42.5} 113 ${cx + 29.5} 126L${cx + 27.5} 122C${cx + 38} 113 ${cx + 39.5} 96 ${cx + 29} 80Z`;
const sleeveFolds =
  `M${cx - 37.5} 93C${cx - 39.2} 105 ${cx - 36} 115 ${cx - 28.5} 123.5` +
  `M${cx + 37.5} 93C${cx + 39.2} 105 ${cx + 36} 115 ${cx + 28.5} 123.5`;

// Sleek gold cuffs positioned slightly back on the forearm so each wrist/hand separates cleanly.
const cuffL = `M${cx - 31.2} 129.2L${cx - 26.8} 119.0L${cx - 24.4} 120.2L${cx - 28.8} 130.4Z`;
const cuffR = `M${cx + 31.2} 129.2L${cx + 26.8} 119.0L${cx + 24.4} 120.2L${cx + 28.8} 130.4Z`;
const cuffs = cuffL + cuffR;
const cuffSeam = `M${cx - 29.9} 129.8L${cx - 25.6} 119.6M${cx + 29.9} 129.8L${cx + 25.6} 119.6`;

// --- Enlarged (~20% bigger), clear thumb-plus-cupped-palm hands separated cleanly from cuffs.
// Wrist enters at (0, 0) with a clean dark shadow gap at the cuff; thumb rises unmistakably above palm bowl.
const handOutline =
  "M0.0 -1.8" +
  "C2.0 -2.0 3.6 -3.8 5.2 -7.8" +
  "C6.1 -9.8 8.0 -9.9 8.7 -8.2" +
  "C9.2 -6.8 8.0 -4.2 7.4 -2.2" +
  "C10.8 -1.9 15.2 -2.6 19.2 -4.9" +
  "C20.9 -5.9 22.1 -4.8 21.6 -3.0" +
  "C20.9 -0.5 18.2 2.4 13.8 4.2" +
  "C9.6 5.9 4.5 5.9 0.0 3.8Z";
const handUnderside =
  "M0.0 1.6C4.4 3.4 9.6 3.2 14.4 1.4C17.2 0.3 19.4 -1.2 21.3 -2.7" +
  "C20.6 -0.4 18.0 2.4 13.8 4.2C9.6 5.9 4.5 5.9 0.0 3.8Z";
const handCreases =
  "M9.4 -0.9C13.0 -0.8 16.8 -1.8 20.3 -3.5" +
  "M10.4 1.0C13.8 1.0 17.0 0.0 19.6 -1.5" +
  "M2.6 1.0C5.4 1.8 8.2 1.6 10.6 0.6";

// --- Mirrored pair of moths (left saturated gold, right cool moon-ice pale), bold and hovering freely.
const foreL =
  "M-0.4 -1.8C-3.8 -8.8 -12.4 -11.8 -17.2 -7.4C-18.4 -3.2 -14.0 0.8 -9.0 1.5C-5.2 2.0 -2.0 1.3 -0.5 0.9Z";
const hindL =
  "M-0.5 0.9C-7.4 1.5 -12.4 5.2 -10.5 9.5C-8.6 11.4 -5.2 10.2 -3.3 7.6C-1.8 5.5 -0.8 3.6 0 2.8Z";
const wingsL = foreL + hindL;
const mirrorPathX = (d: string) =>
  d.replace(
    /(-?\d+(\.\d+)?) (-?\d+(\.\d+)?)/g,
    (_, x: string, _a, y: string) => `${-Number(x)} ${y}`,
  );
const wings = wingsL + mirrorPathX(wingsL);
const wingVeinsL =
  "M-1.8 -2.2C-6.4 -6.4 -11.4 -8.0 -14.8 -6.6" +
  "M-1.6 -0.2C-6.0 -1.0 -9.6 -1.2 -12.8 -0.4" +
  "M-1.4 2.6C-4.6 4.4 -7.2 6.2 -8.4 8.0";
const wingVeins = wingVeinsL + mirrorPathX(wingVeinsL);
const wingSpots =
  `M-8.6 -4.7a2.4 1.55 -18 1 0 0.1 0Z` +
  `M8.6 -4.7a2.4 1.55 18 1 0 -0.1 0Z` +
  circle(-5.8, 5.6, 1.3) +
  circle(5.8, 5.6, 1.3);
const mothBody =
  "M0 -5.2C1.4 -5.2 1.6 -1.2 1.4 2.0C1.2 5.2 0.75 7.6 0 7.6C-0.75 7.6 -1.2 5.2 -1.4 2.0C-1.6 -1.2 -1.4 -5.2 0 -5.2Z";
const antennae = "M-0.5 -4.8C-1.9 -8.2 -4.0 -9.6 -5.8 -9.4M0.5 -4.8C1.9 -8.2 4.0 -9.6 5.8 -9.4";

/** The Mirror Saint: a tall hooded figure whose face is a gleaming mirror; above cupped palms a mirrored pair of moths, gold and pale, hover and cross in the air to trade hands. Swap two enemy cards. */
export const mirrorSaint: ArtPiece = {
  focus: [28, 160],
  draw: (p) => {
    // Silvered glass in three pencils: a pale blue burnished over the whole face, a deeper blue
    // gathered toward the lower rim, and white pressed hard into the upper left. Where a
    // gradient ran corner to corner, the tone now changes by how densely each pencil is laid.
    const mirrorFace =
      p.pencil(mirror, { color: GLASS, pressure: 1, angle: -56 }) +
      p.pencil(mirror, {
        color: GLASS_SHADE,
        pressure: 0.75,
        angle: -56,
        fade: { from: [cx + 13, 76], to: [cx - 5, 50] },
      }) +
      p.pencil(mirror, {
        color: "#FFFFFF",
        pressure: 0.85,
        angle: -56,
        fade: { from: [cx - 11, 43], to: [cx + 3, 62] },
      }) +
      // Sheen: two bands of white burnish, kept inside the glass without a clip path.
      p.pencil(sheenPrimary, { color: "#FFFFFF", pressure: 0.95, angle: -56, within: mirror }) +
      (p.tiny
        ? ""
        : p.pencil(sheenThin, { color: "#FFFFFF", pressure: 0.8, angle: -56, within: mirror }) +
          p.line(mirrorInnerBevel, { color: "#89A4C4", weight: 0.65, opacity: 0.55 }) +
          p.line(`M${cx - 11.8} 54.5C${cx - 12.0} 48.2 ${cx - 7.6} 43.8 ${cx - 2.2} 43.2`, {
            color: "#FFFFFF",
            weight: 0.95,
          }) +
          p.pencil(star4(cx - 5.4, 49.8, 3.9, 0.15), { color: "#FFFFFF", pressure: 1 })) +
      p.line(mirror, { color: NIGHT, weight: p.weight("k") + 1.4 }) +
      p.xk(mirror);

    const drawHand = (sx: -1 | 1) =>
      `<g transform="translate(${cx + sx * 25.4} 125.0) scale(${-sx} 1) rotate(-7)">` +
      p.dark(handOutline, NIGHT) +
      p.line(handOutline, { color: NIGHT, weight: p.tiny ? 3.0 : 2.0 }) +
      // Skin: bone burnished along the fingers, a warmer shade hatched into the underside.
      p.pencil(handOutline, { color: SKIN, pressure: 1, angle: -12 }) +
      (p.tiny ? "" : p.pencil(handUnderside, { color: SKIN_SHADE, pressure: 0.72, angle: 24 })) +
      p.line(handOutline, { weight: p.tiny ? 1.5 : p.weight("m") * 0.85 }) +
      (p.tiny ? "" : p.line(handCreases, { color: "#5A4535", weight: 0.65, opacity: 0.78 })) +
      `</g>`;

    const moth = (
      x: number,
      y: number,
      a: number,
      k: number,
      wing: string,
      spot: string,
      detail: string,
    ) =>
      `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">` +
      p.dark(wings, NIGHT) +
      p.line(wings, { color: NIGHT, weight: p.tiny ? 2.2 : 1.6 }) +
      // Wings: the wing colour burnished outward from the body, its deep tone hatched in at the root.
      p.pencil(wings, {
        color: wing,
        pressure: 1,
        angle: 12,
        over: { color: detail, pressure: 0.3, angle: 78, fade: { at: [0, 1], r: 9 } },
      }) +
      (p.tiny
        ? ""
        : p.pencil(wingSpots, { color: spot, pressure: 0.92, angle: -40 }) +
          p.line(wingVeins, { color: detail, weight: 0.55, opacity: 0.72 })) +
      p.line(wings, { weight: p.tiny ? 1.5 : p.weight("m") * 0.85 }) +
      p.pencil(mothBody, { color: detail, pressure: 1, angle: 88 }) +
      p.f(antennae) +
      `</g>`;

    // Airy, fainter dashed flight arcs that stop well short of palms and moths so the moths clearly hover.
    const goldArc = `M${cx + 10.5} 115.5C${cx + 5.5} 111.5 ${cx + 0.5} 109.2 ${cx - 4.8} 106.8C${cx - 8.0} 105.4 ${cx - 10.2} 104.0 ${cx - 11.8} 102.5`;
    const paleArc = `M${cx - 10.5} 115.5C${cx - 5.5} 111.5 ${cx - 0.5} 109.2 ${cx + 4.8} 106.8C${cx + 8.0} 105.4 ${cx + 10.2} 104.0 ${cx + 11.8} 102.5`;
    const swapArcs = p.tiny
      ? ""
      : p.line(paleArc, {
          color: PALE_MOTH,
          weight: p.size === "medium" ? 1.0 : 0.85,
          opacity: 0.62,
          dash: "1.8 2.8",
        }) +
        p.line(goldArc, {
          color: p.light,
          weight: p.size === "medium" ? 1.0 : 0.85,
          opacity: 0.7,
          dash: "1.8 2.8",
        });

    const mothK = p.tiny ? 1.12 : 0.92;
    const mothDx = p.tiny ? 18.8 : 18.0;
    const mothY = 95.5;

    return (
      p.stars(
        starField([
          [16, 16, 1.2],
          [146, 15, 1.4],
          [14, 132, 1],
          [148, 142, 1.1],
          [20, 54, 2.2],
          [140, 66, 2],
          [-12, 68, 1.6],
          [172, 60, 1.8],
        ]),
      ) +
      p.glow(cx, 54, 56, 0.58) +
      p.glow(cx, 97, 29, 0.3) +
      // Evenly spaced radial nimbus ticks around the hood (no ring), each a flick that lifts off.
      (p.tiny
        ? ""
        : p.line(rays(cx, 53.5, 24, 35, 42, 7.5), {
            color: p.accent,
            weight: p.weight("f") * 1.5,
            taper: "end",
          })) +
      // Robe: dark paper, then the cloth laid in strokes that follow its fall, with the paper
      // left showing between them: a mid indigo down the whole drape, and a paler pencil where
      // the light catches the hood and shoulders (`fade: { top }` follows the cowl's own curve).
      // Each fold is then worked up. Everything is kept inside the robe with `within`, so there
      // is no clip group.
      p.dark(robe) +
      p.pencil(robe, { color: ROBE_MID, pressure: 0.5, angle: DRAPE }) +
      p.pencil(robe, {
        color: ROBE_LINE,
        pressure: 0.42,
        angle: DRAPE - 9,
        fade: { top: 44 },
      }) +
      // Lit ridges: indigo pressed hard, with the pale blue-violet pencil glazed over it.
      p.pencil(litRidges, {
        color: ROBE_LIT,
        pressure: 0.88,
        angle: DRAPE,
        within: robe,
        over: { color: ROBE_LINE, pressure: 0.4, angle: DRAPE - 14 },
      }) +
      // Troughs: the near-black pencil over the indigo, never a grey veil.
      p.pencil(shadowTroughs, { color: ROBE_DEEP, pressure: 0.78, angle: DRAPE, within: robe }) +
      p.pencil(centerPleat, { color: PLEAT, pressure: 1, angle: 88, within: robe }) +
      p.pencil(pleatShade, { color: PLEAT_SHADE, pressure: 0.65, angle: 88, within: robe }) +
      (p.tiny
        ? ""
        : p.line(secondaryFolds, { color: ROBE_LINE, weight: 0.75, opacity: 0.65 }) +
          // Fold lines start as a hair at the shoulder and gain weight toward the hem.
          p.line(primaryFolds, {
            weight: p.size === "medium" ? 1.5 : 1.3,
            opacity: 0.8,
            taper: "start",
          })) +
      // Narrow gold central pleat trim.
      p.x(pleatTrim) +
      (p.tiny ? "" : p.afill(pleatDiamonds, 0.92)) +
      // Rich layered hem band: violet burnished along its run, darkened with the deep pencil.
      p.pencil(hemBand, {
        color: PLEAT,
        pressure: 1,
        angle: ALONG,
        within: robe,
      }) +
      p.x(hemTopLine) +
      p.xf(hemInnerLine) +
      (p.tiny ? "" : p.afill(hemLozenges, 0.95) + p.lfill(hemDots, 0.9)) +
      // Gold edge: ochre-gold laid first, the pale gold pressed over it.
      p.pencil(hemGoldEdge, {
        pressure: 0.96,
        angle: ALONG,
        within: robe,
        over: { color: p.light, pressure: 0.35, angle: ALONG + 20 },
      }) +
      // Robe key silhouette outline.
      p.k(robe) +
      // Hood interior: thin warm garnet-maroon lining framing the cool silver mirror, with the
      // shadow pencil gathered under the cowl's edge.
      p.pencil(lining, { color: HOOD_LINING, pressure: 1, angle: -70 }) +
      p.pencil(hoodShadow, { color: HOOD_SHADOW, pressure: 0.78, angle: -52 }) +
      p.xf(
        `M${cx - 17.8} 78.2C${cx - 22.8} 53 ${cx - 13.6} 34 ${cx} 32.8C${cx + 13.6} 34 ${cx + 22.8} 53 ${cx + 17.8} 78.2`,
      ) +
      p.m(hoodEdge) +
      (p.tiny ? "" : p.line(cowlDrape, { color: ROBE_LINE, weight: 0.85, opacity: 0.65 })) +
      // Brightest focal point: the silvered mirror face.
      mirrorFace +
      // Sleeves: sleek outer silhouette, soft inner fold into the dark chest.
      p.dark(sleeves) +
      p.pencil(sleeveLit, {
        color: ROBE_LIT,
        pressure: 0.8,
        angle: 64,
      }) +
      (p.tiny
        ? ""
        : p.line(sleeveFolds, { weight: 0.9, opacity: 0.72 }) +
          p.line(sleeveInner, { color: ROBE_LINE, weight: 0.95, opacity: 0.78 })) +
      p.k(sleeveOuter) +
      // Airy floating dashed swap arcs between hands and moths.
      swapArcs +
      // Enlarged, clearly separated cupped hands holding the space beneath the moths.
      drawHand(-1) +
      drawHand(1) +
      // Sleek gold wrist cuffs cleanly back from each hand.
      p.dark(cuffs, NIGHT) +
      p.line(cuffs, { color: NIGHT, weight: p.tiny ? 2.2 : 1.3 }) +
      p.afill(cuffs) +
      p.m(cuffs) +
      (p.tiny ? "" : p.line(cuffSeam, { color: GOLD_DEEP, weight: 0.65, opacity: 0.75 })) +
      // Bold mirrored pair of moths: saturated gold (left) and cool moon-ice pale (right).
      moth(cx - mothDx, mothY, -32, mothK, GOLD_MOTH, p.light, GOLD_DEEP) +
      moth(cx + mothDx, mothY, 32, mothK, PALE_MOTH, PALE_SPOT, PALE_DEEP)
    );
  },
  reference: (k) => {
    // Values first: a deep night, a disc of gold light, and against them a figure in a blue a
    // clear step lighter than the sky, so the whole silhouette reads at mat size.
    const cloth = k.pale(k.mix(k.local.indigo, k.local.azure, 0.55), 0.7);
    const gold = k.tone(k.local.gold);
    const skin = k.skin();
    const wine = k.tone(k.local.wine);
    const stone = k.tone(k.local.slate);
    const floor = `M${k.view.x} 171H${k.view.x + k.view.w}V240H${k.view.x}Z`;
    const stars = starField([
      [16, 16, 1.6],
      [146, 15, 1.7],
      [8, 128, 1.5],
      [152, 138, 1.5],
      [14, 70, 2.2],
      [148, 84, 2],
      [-16, 48, 1.9],
      [176, 60, 2],
      [-26, 22, 1.5],
      [186, 110, 1.5],
    ]);
    // The nimbus: a disc of gold light behind the hood, and uneven gilt rays beyond it, each one
    // tapered stroke. The rays over the crown are kept short, clear of the window's arch.
    const [hx, hy, hr] = [cx, 54, 38];
    const halo = circle(hx, hy, hr);
    let nimbus = "";
    for (let i = 0; i < 19; i++) {
      const a = ((-122 + i * (244 / 18) + (k.rnd() - 0.5) * 6) * Math.PI) / 180;
      const [r0, r1] = [hr + 3.5, hr + (Math.cos(a) > 0.75 ? 7 + k.rnd() * 2 : 9 + k.rnd() * 9)];
      nimbus += k.taperPath(
        `M${f1(hx + r0 * Math.sin(a))} ${f1(hy - r0 * Math.cos(a))}L${f1(hx + r1 * Math.sin(a))} ${f1(hy - r1 * Math.cos(a))}`,
        [2.8, 2, 0.5],
      );
    }
    // The two hands are not a matched pair: the far palm is turned a little more to us.
    const hand = (sx: -1 | 1, content: string) =>
      k.at(
        cx + sx * 25.4,
        sx > 0 ? 123.5 : 125,
        0,
        [-sx * 1.2, sx > 0 ? 0.9 : 1.2],
        k.at(0, 0, sx > 0 ? -22 : -7, 1, content),
      );
    // Nor the moths: the gold one is spread flat, the pale one caught with its wings half folded.
    const mothAt = (sx: -1 | 1, content: string) =>
      k.at(cx + sx * 20, sx > 0 ? 103 : 100.5, sx * 30, sx > 0 ? [0.86, 1.26] : 1.3, content);
    const moth = (sx: -1 | 1, wing: string, root: string, spot: string) =>
      mothAt(
        sx,
        k.fill(
          wings,
          k.rad([0, 1], 17, [
            [0, root],
            [0.38, wing],
            [1, k.mix(wing, "#FFFFFF", 0.4)],
          ]),
        ) +
          k.fill(wingSpots, spot, 0.95) +
          k.fill(mothBody, root) +
          k.taper(antennae, [0.9, 0.4], root),
      );
    const glint = `M${cx - 10.5} 66L${cx + 2.5} 43.5`;
    const chest = `M${cx - 30} 103a30 22 0 1 0 60 0a30 22 0 1 0 -60 0Z`;

    const picture =
      k.sky({
        horizon: 150,
        lift: 0.28,
        glow: { at: [hx, hy + 10], r: 96, color: k.suit.bright, strength: 0.4 },
      }) +
      // A stone floor, so the saint stands somewhere: slate in the suit's shadow, gilded under the hem.
      k.fill(
        floor,
        k.lin(
          [0, 171],
          [0, 240],
          [
            [0, stone.mid],
            [1, stone.deep],
          ],
        ),
      ) +
      `<ellipse cx="${cx}" cy="184" rx="90" ry="13" fill="${k.rad([cx, 184], 90, [
        [0, gold.mid, 0.85],
        [0.5, stone.lit, 0.5],
        [1, stone.lit, 0],
      ])}"/>` +
      k.soft(
        `<ellipse cx="${cx}" cy="180" rx="56" ry="6" fill="${stone.deep}" opacity="0.9"/>`,
        2.5,
      ) +
      // The nimbus.
      k.glow(hx, hy, 62, k.local.gold, 0.45) +
      k.fill(
        halo,
        k.rad([hx, hy], hr, [
          [0, k.local.flameCore],
          [0.55, k.local.gold],
          [1, gold.mid],
        ]),
      ) +
      k.line(circle(hx, hy, hr - 1.4), gold.glint, 1.6, 0.9) +
      k.fill(nimbus, k.local.gold) +
      // The robe: lit from the left by the nimbus, its far flank a blue still lighter than the night.
      k.fill(
        robe,
        k.lin(
          [cx - 46, 0],
          [cx + 48, 0],
          [
            [0, cloth.lit],
            [0.45, cloth.mid],
            [1, cloth.shadow],
          ],
        ),
      ) +
      k.clip(
        robe,
        k.fill(
          `M0 14H160V84H0Z`,
          k.lin(
            [0, 22],
            [0, 84],
            [
              [0, cloth.glint, 0.5],
              [1, cloth.glint, 0],
            ],
          ),
        ) +
          k.soft(k.fill(shadowTroughs, cloth.deep, 0.8), 1.3) +
          k.soft(k.fill(litRidges, cloth.glint, 0.5), 1.3) +
          // The chest falls into the hood's shadow: the dark the moths are seen against.
          k.soft(k.fill(chest, cloth.deep, 0.75), 6) +
          k.fill(centerPleat, cloth.shadow) +
          k.fill(pleatShade, cloth.deep, 0.8) +
          // A broad gilt hem: the largest piece of gold on the figure.
          k.fill(
            hemBand,
            k.lin(
              [cx - 50, 0],
              [cx + 50, 0],
              [
                [0, gold.lit],
                [0.5, gold.mid],
                [1, gold.shadow],
              ],
            ),
          ) +
          k.fill(hemGoldEdge, gold.glint) +
          k.fill(hemLozenges, cloth.shadow) +
          k.fill(hemDots, k.local.crimson),
      ) +
      k.taper(pleatTrim, [0.8, 2.2], gold.lit) +
      k.taper(hemTopLine, [1.2, 2, 1.2], gold.glint) +
      // Inside the hood: a wine lining, dark under the cowl's edge, round the glass.
      k.fill(lining, wine.lit) +
      k.soft(k.fill(hoodShadow, wine.deep, 0.9), 0.8) +
      k.taper(hoodEdge, [0.8, 2.2, 0.8], cloth.glint, 0.9) +
      // The mirror: half of it white with the nimbus, half the night it reflects, so it reads as
      // glass and not as a face or a lamp.
      k.fill(
        mirror,
        k.lin(
          [cx - 12, 44],
          [cx + 12, 74],
          [
            [0, "#FFFFFF"],
            [0.46, k.local.glass],
            [0.54, k.mix(k.local.deepWater, k.suit.mid, 0.5)],
            [1, k.suit.deep],
          ],
        ),
      ) +
      k.clip(
        mirror,
        k.taper(glint, [1.5, 5, 2.4], "#FFFFFF", 0.95) +
          k.fill(star4(cx + 6.5, 66, 3.4, 0.24), k.light) +
          k.taper(`M${cx + 2} 73.5L${cx + 11} 60`, [0.8, 1.8, 0.6], k.local.glass, 0.5),
      ) +
      // The gilt rim: bright where the nimbus catches it, lost in shadow on the far side.
      k.line(mirror, gold.shadow, 3) +
      `<path d="${mirror}" fill="none" stroke="${gold.lit}" stroke-width="3" stroke-linecap="round" pathLength="100" stroke-dasharray="60 40" stroke-dashoffset="-50"/>` +
      k.taper(
        `M${cx - 13} 50C${cx - 9.5} 42.5 ${cx - 3} 39.8 ${cx + 4} 40`,
        [0.6, 1.8, 0.6],
        gold.glint,
      ) +
      // Sleeves: a light-facing plane from elbow to wrist, so the arms stand off the robe.
      k.fill(sleeves, cloth.mid) +
      k.soft(k.fill(sleeveLit, k.mix(cloth.lit, cloth.glint, 0.5)), 0.5) +
      // Each hand throws a shadow on the robe below it, and the far one sits a tone darker.
      k.soft(
        k.at(
          0,
          3,
          0,
          1,
          hand(-1, k.fill(handOutline, cloth.deep, 0.85)) +
            hand(1, k.fill(handOutline, cloth.deep, 0.85)),
        ),
        1.2,
      ) +
      hand(-1, k.fill(handOutline, skin.lit) + k.fill(handUnderside, skin.mid)) +
      hand(
        1,
        k.fill(handOutline, k.mix(skin.lit, skin.mid, 0.35)) +
          k.fill(handUnderside, skin.shadow, 0.9),
      ) +
      k.fill(cuffs, gold.lit) +
      // The pair of moths, trading hands: one gold, one pale as ice.
      k.glow(cx, 102, 26, k.light, 0.2) +
      moth(-1, k.local.saffron, "#6A3A08", k.local.flameCore) +
      moth(1, k.local.ice, k.local.deepWater, "#FFFFFF");

    return {
      picture,
      // A little more of the figure than the drawn art shows, so the gilt hem clears the tag ribbon.
      focus: [24, 178],
      salience:
        k.focus(cx, 58, 27, 31) +
        k.focus(cx, 104, 50, 32, 0.95) +
        k.mark(robe, 0.5, 2) +
        k.mark(halo, 0.45) +
        k.mark(nimbus, 0.7, 1),
      direction:
        k.dir(floor, 2) +
        k.dir(robe, 86) +
        k.flow(
          [
            [cx - 28, 72],
            [cx - 44, 96],
            [cx - 38, 118],
            [cx - 28, 127],
          ],
          16,
        ) +
        k.flow(
          [
            [cx + 28, 72],
            [cx + 44, 96],
            [cx + 38, 118],
            [cx + 28, 127],
          ],
          16,
        ) +
        k.around(cx, 56, 26, 30) +
        k.dir(mirror, -60) +
        k.dir(hemBand, 2),
      crisp:
        k.mark(mirror, 1, 1) +
        hand(-1, k.mark(handOutline)) +
        hand(1, k.mark(handOutline)) +
        mothAt(-1, k.mark(wings)) +
        mothAt(1, k.mark(wings)) +
        k.mark(cuffs),
      specks: k.fill(stars, k.light),
    };
  },
};
