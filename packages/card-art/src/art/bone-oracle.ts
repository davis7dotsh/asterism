import { circle, rays, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const f1 = (v: number) => Math.round(v * 10) / 10;

// Bone, white and grey-violet pencil palette harmonised with midnight and gold.
const BONE_BURNISH = "#FFFDF6";
const BONE_HI = "#F8F0DC";
const BONE = "#E6D7B8";
const BONE_MID = "#C2AD89";
const BONE_VIOLET = "#5C517B";
const BONE_VIOLET_DEEP = "#372F58";
const PAPER_DARK = "#0A081C";
const INK_DARK = "#120F2B";

// Drawn oracular ember flames nestled inside the bare dark-paper sockets.
const EMBER = "#F29C32";
const EMBER_DEEP = "#C95B1C";
const EMBER_CORE = "#FFF5CA";

// Nocturnal oxblood-plum velvet casting cloth: rich ceremonial tone, quieter than the skull.
const CLOTH = "#732346";
const CLOTH_LIT = "#9C3863";
const CLOTH_DEEP = "#260A19";

// Secondary cast bones: sculpted ivory with plum-violet underside shadow.
const QUIET_BONE = "#DFD0AE";
const QUIET_SHADE = "#5E2440";
const QUIET_INK = "#290E1D";

// -------------------------------------------------------------------------
// Skull anatomy (front view, sculpted cheekbones, solemn jaw & chin).
// -------------------------------------------------------------------------
const cranium =
  "M50.5 61" +
  "C49.5 39 62.5 28 80 28" +
  "C97.5 28 110.5 39 109.5 61" +
  "C109 66 107.8 69.5 108.8 73" +
  "C112.2 77 112.6 84.4 109.2 89" +
  "C106.6 92.8 101.8 94.8 99.4 98.8" +
  "C97.8 102.4 96.8 106.4 96 110" +
  "Q80 112.8 64 110" +
  "C63.2 106.4 62.2 102.4 60.6 98.8" +
  "C58.2 94.8 53.4 92.8 50.8 89" +
  "C47.4 84.4 47.8 77 51.2 73" +
  "C52.2 69.5 51 66 50.5 61Z";

const craniumOutline =
  "M62.4 104.2" +
  "C61.6 101.8 61.2 100.2 60.6 98.8" +
  "C58.2 94.8 53.4 92.8 50.8 89" +
  "C47.4 84.4 47.8 77 51.2 73" +
  "C52.2 69.5 51 66 50.5 61" +
  "C49.5 39 62.5 28 80 28" +
  "C97.5 28 110.5 39 109.5 61" +
  "C109 66 107.8 69.5 108.8 73" +
  "C112.2 77 112.6 84.4 109.2 89" +
  "C106.6 92.8 101.8 94.8 99.4 98.8" +
  "C98.8 100.2 98.4 101.8 97.6 104.2";

const mandibleFill =
  "M57.6 91.5" +
  "L58.4 112.5" +
  "C58.8 116.5 60.8 119.6 64 122.4" +
  "L69.6 127.8" +
  "C72 130.2 75.4 131.4 80 131.4" +
  "C84.6 131.4 88 130.2 90.4 127.8" +
  "L96 122.4" +
  "C99.2 119.6 101.2 116.5 101.6 112.5" +
  "L102.4 91.5" +
  "L95.4 105.5H64.6Z";
const mandibleOutline =
  "M58 95" +
  "L58.4 112.5" +
  "C58.8 116.5 60.8 119.6 64 122.4" +
  "L69.6 127.8" +
  "C72 130.2 75.4 131.4 80 131.4" +
  "C84.6 131.4 88 130.2 90.4 127.8" +
  "L96 122.4" +
  "C99.2 119.6 101.2 116.5 101.6 112.5" +
  "L102 95";

const ramusShadowL = "M58.2 95.5L61.2 99.5L65 109.5L66.4 116.5L62.2 118.2L58.6 112.5Z";
const ramusShadowR = "M101.8 95.5L98.8 99.5L95 109.5L93.6 116.5L97.8 118.2L101.4 112.5Z";

// Subtle anatomical hollows in grey-violet pencil.
const templeLeft =
  "M50.8 58C53 60.5 56.4 63.2 59 65.8C57.4 69 55 71.6 51.2 73C52.2 69.4 51 65.8 50.8 58Z";
const templeRight =
  "M109.2 58C107 60.5 103.6 63.2 101 65.8C102.6 69 105 71.6 108.8 73C107.8 69.4 109 65.8 109.2 58Z";
const browShadow =
  "M53.8 68.8C60.5 65 70.5 64.4 76.2 69C78.4 70.4 81.6 70.4 83.8 69C89.5 64.4 99.5 65 106.2 68.8" +
  "C100.2 67.4 92 67.6 85.2 72.2C82 74 78 74 74.8 72.2C68 67.6 59.8 67.4 53.8 68.8Z";
const chinHollow = "M71 122Q80 124.2 89 122Q80 126.2 71 122Z";

// Curved contour strokes following the cranium dome, right cheek edge, and jaw (leaving cheekbones lit).
const craniumShadowArcs =
  "M88.5 31.2C97.2 36.4 103 46.2 103 60" +
  "M93.5 34.0C101.4 40.6 105.8 50.2 105.6 62.8" +
  "M97.8 38.6C104.2 45.2 107.4 54.2 107.2 64" +
  "M63.5 32.6C57 38.4 53.6 46.8 53.4 56" +
  "M107.6 79.5C108.4 83.6 106.4 87.6 102.4 91" +
  "M98.4 113.5C96.2 118.4 92.6 122.6 87.4 127.2" +
  "M62.6 115.4C64.4 119 67 122.4 70.2 125.6";

// Focused curved white catch on the brow ridge + small curved upper-left dome highlight.
const domeWarmArcs =
  "M58.8 50.5C61.2 40.8 69.2 34.8 79.4 34.6" +
  "M56.2 56.8C58.2 46.8 66.2 39.8 77.6 39.2" +
  "M52.2 81.2C54.2 85.0 57.6 87.2 62.6 88.0" +
  "M107.8 81.2C106.0 84.4 103.2 86.4 99.0 87.4" +
  "M74 126.6Q80 128.8 86 126.6";

const browRidgeBurnish =
  "M60.2 61.6C66.4 58.2 73.6 57.8 80 59.6C86.2 57.8 93.2 58.6 98.4 61.6" +
  "M64.8 57.8C70.4 55.2 76.2 54.8 82.6 56.2";

const suture =
  "M61 44L63.5 42.4L66 43.4L69 41.3L72 41.9L75 40L77.8 40.8L80 39.4" +
  "L82.2 40.8L85 40L88 41.9L91 41.3L94 43.4L96.5 42.4L99 44" +
  "M80 28.8L79.4 32.5L80.6 35.8L80 39.4";

// Deep eye sockets left cleanly as bare dark paper.
const orbitL =
  "M55.2 75.2" +
  "C55.6 71.2 59.5 68.4 65.5 68.2" +
  "C71.2 68.1 75.6 70.2 76.4 73.6" +
  "C77 76.8 75.6 81 72 83.6" +
  "C67.8 86.4 61 86.2 57.6 83.2" +
  "C55.4 81.2 54.8 78.2 55.2 75.2Z";
const orbitR =
  "M104.8 75.2" +
  "C104.4 71.2 100.5 68.4 94.5 68.2" +
  "C88.8 68.1 84.4 70.2 83.6 73.6" +
  "C83 76.8 84.4 81 88 83.6" +
  "C92.2 86.4 99 86.2 102.4 83.2" +
  "C104.6 81.2 105.2 78.2 104.8 75.2Z";
const orbits = orbitL + orbitR;
const orbitUpperShade =
  "M55.4 73.4C56.2 69.6 60.4 67.1 66.2 67C71.8 67 75.8 69 76.8 72.2" +
  "C74.2 69.8 70.4 68.8 65.5 68.8C60.4 68.9 56.8 70.8 55.4 73.4Z" +
  "M104.6 73.4C103.8 69.6 99.6 67.1 93.8 67C88.2 67 84.2 69 83.2 72.2" +
  "C85.8 69.8 89.6 68.8 94.5 68.8C99.6 68.9 103.2 70.8 104.6 73.4Z";
const orbitLowerCatch =
  "M57 83.4C60.6 86.6 67.6 86.8 72.4 83.8M103 83.4C99.4 86.6 92.4 86.8 87.6 83.8";

const nasalOuter =
  "M80 83.6C77.5 88 74.5 93 74.7 97.8C74.9 99.8 76.5 100.6 78.2 99.6" +
  "L80 97.6L81.8 99.6C83.5 100.6 85.1 99.8 85.3 97.8C85.5 93 82.5 88 80 83.6Z";
const nasalRim =
  "M80 82.6C77.2 87.2 73.8 92.8 74 98.2C74.2 100.6 76.5 101.4 78.5 100.2" +
  "L80 98.6L81.5 100.2C83.5 101.4 85.8 100.6 86 98.2C86.2 92.8 82.8 87.2 80 82.6Z";

// Solemn, closed dental arch: crisp bone teeth separated cleanly by bare dark paper.
const archCurve = (x: number) => -(((x - 80) / 13.5) ** 2) * 1.9;
const dentalField = "M67 109.8Q80 112.4 93 109.8L91.8 118.8Q80 121 68.2 118.8Z";
const upperSpans: ReadonlyArray<readonly [number, number, number, boolean]> = [
  [68.4, 71.3, 3.8, true],
  [71.9, 75.2, 4.5, false],
  [75.7, 79.6, 4.9, false],
  [80.4, 84.3, 4.9, false],
  [84.8, 88.1, 4.5, false],
  [88.7, 91.6, 3.8, true],
];
const lowerSpans: ReadonlyArray<readonly [number, number, number, boolean]> = [
  [69.4, 72.1, 3.1, true],
  [72.7, 75.7, 3.5, false],
  [76.3, 79.6, 3.8, false],
  [80.4, 83.7, 3.8, false],
  [84.3, 87.3, 3.5, false],
  [87.9, 90.6, 3.1, true],
];
const makeTooth = (x0: number, x1: number, yBase: number, h: number, down: boolean) => {
  const xm = (x0 + x1) / 2;
  const hw = (x1 - x0) / 2;
  const y0 = yBase + archCurve(xm);
  const yTip = down ? y0 + h : y0 - h;
  const shoulder = down ? yTip - 0.85 : yTip + 0.85;
  return (
    `M${f1(x0)} ${f1(y0)}` +
    `L${f1(xm - hw * 0.82)} ${f1(shoulder)}` +
    `Q${f1(xm)} ${f1(yTip + (down ? 0.3 : -0.3))} ${f1(xm + hw * 0.82)} ${f1(shoulder)}` +
    `L${f1(x1)} ${f1(y0)}Z`
  );
};
const upperLitTeeth = upperSpans
  .filter(([, , , shaded]) => !shaded)
  .map(([x0, x1, h]) => makeTooth(x0, x1, 110.5, h, true))
  .join("");
const upperSideTeeth = upperSpans
  .filter(([, , , shaded]) => shaded)
  .map(([x0, x1, h]) => makeTooth(x0, x1, 110.5, h, true))
  .join("");
const lowerLitTeeth = lowerSpans
  .filter(([, , , shaded]) => !shaded)
  .map(([x0, x1, h]) => makeTooth(x0, x1, 119.3, h, false))
  .join("");
const lowerSideTeeth = lowerSpans
  .filter(([, , , shaded]) => shaded)
  .map(([x0, x1, h]) => makeTooth(x0, x1, 119.3, h, false))
  .join("");
const biteLine = "M68.6 114.6Q80 116.8 91.4 114.6";

const astragalus =
  "M-9.2 -4.6C-10.2 -8.2 -4.8 -8.6 -2.6 -6.2C-0.4 -5.2 2 -5.5 3.8 -6.8" +
  "C6.8 -8.4 10.4 -5.4 9.2 -1.6C10.4 2.2 8.8 6.8 4.2 6" +
  "C1.6 5 -1.2 5.4 -3.8 7C-8.2 8.2 -11 3.4 -9.2 -4.6Z";
const astragalusShade =
  "M-9.2 0.8C-5 3.6 1.8 3.4 9.4 -0.4C10 3 8.4 6.6 4.2 6C1.6 5 -1.2 5.4 -3.8 7C-7.6 8 -10 4.4 -9.2 0.8Z";
const astragalusTopCatch = "M-8.2 -5.4C-5.8 -7.8 -2.8 -7.2 0.6 -5.8C3.2 -5.8 6.2 -7.2 8.2 -4.8";

const shortBone =
  "M-11 -3.1C-13.6 -3.5 -14.2 -0.4 -12.6 0C-14.2 0.4 -13.6 3.5 -11 3.1" +
  "C-9.2 2.1 -7.4 1.7 -4.8 1.6L4.8 1.6C7.4 1.7 9.2 2.1 11 3.1" +
  "C13.6 3.5 14.2 0.4 12.6 0C14.2 -0.4 13.6 -3.5 11 -3.1" +
  "C9.2 -2.1 7.4 -1.7 4.8 -1.6L-4.8 -1.6C-7.4 -1.7 -9.2 -2.1 -11 -3.1Z";
const shortBoneShade =
  "M-12.4 0.8C-8.6 2 -5.6 1.6 4.8 1.6C7.4 1.7 9.2 2.1 11 3.1C13.2 3.3 13.8 1.2 12.8 0.1C9.6 0.8 6.8 0.5 4.8 0.4L-4.8 0.4C-7.6 0.4 -10 1.2 -12.4 0.8Z";

const chosenPhalanx =
  "M-18.5 -5.2C-22.8 -5.6 -23.6 -0.8 -21.2 0C-23.6 0.8 -22.8 5.6 -18.5 5.2" +
  "C-16.2 3.9 -13.6 3.1 -10 2.9L9.4 2.6C11.8 3.1 13.6 4.6 15.6 4.6" +
  "C20.2 4.6 20.2 -4.6 15.6 -4.6C13.6 -4.6 11.8 -3.1 9.4 -2.6" +
  "L-10 -2.9C-13.6 -3.1 -16.2 -3.9 -18.5 -5.2Z";
const chosenHighlight = "M-16.2 -2.6C-10 -1.4 3.8 -1.3 14.2 -2.4";
const chosenShade =
  "M-20.5 1.5C-15.6 3.4 -10 2.9 9.4 2.6C11.8 3.1 13.6 4.6 15.6 4.6" +
  "C18.4 4.6 19.6 1.8 19.4 0.2C15.2 1.5 11 1.1 9 0.9L-10.2 1C-14.2 1.1 -17.5 2.1 -20.5 1.5Z";

/** The Bone Oracle: skull in bone, grey-violet and white pencil shaded with curved strokes around the cranium, bare dark-paper sockets with drawn flame coals, quiet velvet cloth and cast bones below, the skull's brow the one burnish. */
export const boneOracle: ArtPiece = {
  focus: [24, 191],
  draw: (p) => {
    const cx = 80;
    const hy = 69;

    const haloStars = [0, 44, 316]
      .map((a) => {
        const r = (a * Math.PI) / 180;
        return star4(cx + Math.sin(r) * 47.5, hy - Math.cos(r) * 47.5, 3.2, 0.24);
      })
      .join("");

    // Drawn flame in each socket: distinct upward flame strokes (deep orange edge, amber mid, pale tip).
    const drawnFlame = (x: number) => {
      if (p.tiny) {
        const outer = `M${x} 83.4C${x - 4.8} 81 ${x - 4.2} 75.4 ${x} 71.0C${x + 4.2} 75.4 ${x + 4.8} 81 ${x} 83.4Z`;
        const inner = `M${x} 81.8C${x - 2.3} 80.2 ${x - 2} 77 ${x} 74.2C${x + 2} 77 ${x + 2.3} 80.2 ${x} 81.8Z`;
        return (
          p.pencil(outer, { color: EMBER, pressure: 1 }) +
          p.pencil(inner, { color: EMBER_CORE, pressure: 1 })
        );
      }
      const outerFlicks =
        `M${f1(x - 2.6)} 82.8C${f1(x - 4.2)} 79.4 ${f1(x - 2.8)} 75.6 ${f1(x - 0.3)} 71.2` +
        `M${f1(x + 2.6)} 82.8C${f1(x + 4.2)} 79.4 ${f1(x + 2.8)} 75.6 ${f1(x + 0.3)} 71.2`;
      const midFlame = `M${x} 83.0C${f1(x - 3.6)} 80.6 ${f1(x - 3.0)} 76.2 ${x} 71.8C${f1(x + 3.0)} 76.2 ${f1(x + 3.6)} 80.6 ${x} 83.0Z`;
      const coreFlick = `M${x} 81.8C${f1(x - 1.4)} 79.6 ${f1(x - 1.1)} 77.2 ${x} 74.2C${f1(x + 1.1)} 77.2 ${f1(x + 1.4)} 79.6 ${x} 81.8Z`;
      return (
        p.line(outerFlicks, { color: EMBER_DEEP, weight: 1.4, opacity: 0.9, taper: "end" }) +
        p.pencil(midFlame, { color: EMBER, pressure: 0.96, angle: 88 }) +
        p.pencil(coreFlick, { color: EMBER_CORE, pressure: 1, angle: 88 }) +
        p.line(`M${x} 81.4V73.2`, { color: EMBER_CORE, weight: 0.9, opacity: 0.92, taper: "end" })
      );
    };

    // -------------------------------------------------------------------------
    // Velvet casting cloth: rich ceremonial oxblood, clearly readable yet quieter than the skull.
    // -------------------------------------------------------------------------
    const cloth = "M14 189L28 139H132L146 189Z";
    const clothInnerTrim = "M19 185L30.8 143H129.2L141 185Z";
    const clothFringe =
      "M14 189H146" + Array.from({ length: 19 }, (_, i) => `M${f1(17 + i * 7)} 189v3.6`).join("");
    const ry = 164;
    const ellipsePath = (rx: number, ryy: number) =>
      `M${cx - rx} ${ry}A${rx} ${ryy} 0 1 0 ${cx + rx} ${ry}A${rx} ${ryy} 0 1 0 ${cx - rx} ${ry}Z`;
    const clothCornerStars = [
      [34.5, 146.5],
      [125.5, 146.5],
      [25, 181.2],
      [135, 181.2],
    ]
      .map(([x, y]) => star4(x!, y!, 1.9, 0.28))
      .join("");

    // -------------------------------------------------------------------------
    // Cast bones: two sculpted quiet bones on the left framing one warm gold chosen bone.
    // -------------------------------------------------------------------------
    const quietAstragalus = (x: number, y: number, deg: number, s = 1) =>
      `<g transform="translate(${x} ${y}) rotate(${deg}) scale(${s})">` +
      `<g transform="translate(1.2 2.4)">${p.dark(astragalus, CLOTH_DEEP)}</g>` +
      p.dark(astragalus, CLOTH_DEEP) +
      p.pencil(astragalus, { color: QUIET_BONE, pressure: p.tiny ? 0.94 : 0.84, angle: 6 }) +
      (p.tiny
        ? ""
        : p.pencil(astragalusShade, { color: QUIET_SHADE, pressure: 0.56, angle: 16 }) +
          p.line(astragalusTopCatch, {
            color: BONE_HI,
            weight: 0.95,
            opacity: 0.88,
            pressed: false,
          }) +
          p.line(
            "M-5 -5C-3 -1.8 -3 2 -5 5.2M5.2 -5.2C3.2 -1.8 3.2 1.8 4.8 4.8M-1.8 -1.2Q0.2 0.2 2.2 -1",
            { color: QUIET_INK, weight: 0.65, opacity: 0.58 },
          )) +
      p.line(astragalus, { color: QUIET_INK, weight: p.tiny ? 1.8 : 1.1 }) +
      `</g>`;

    const quietShortBone = (x: number, y: number, deg: number, s = 1) =>
      `<g transform="translate(${x} ${y}) rotate(${deg}) scale(${s})">` +
      `<g transform="translate(1.1 2.2)">${p.dark(shortBone, CLOTH_DEEP)}</g>` +
      p.dark(shortBone, CLOTH_DEEP) +
      p.pencil(shortBone, { color: QUIET_BONE, pressure: p.tiny ? 0.94 : 0.84, angle: 2 }) +
      (p.tiny
        ? ""
        : p.pencil(shortBoneShade, { color: QUIET_SHADE, pressure: 0.54, angle: 6 }) +
          p.line("M-9.5 -2.2Q0 -1.3 9.5 -2.2", {
            color: BONE_HI,
            weight: 0.85,
            opacity: 0.82,
            pressed: false,
          }) +
          p.line("M-10 -1.6C-9 -0.4 -9 0.6 -10 1.8M10 -1.6C9 -0.4 9 0.6 10 1.8", {
            color: QUIET_INK,
            weight: 0.6,
            opacity: 0.55,
          })) +
      p.line(shortBone, { color: QUIET_INK, weight: p.tiny ? 1.8 : 1.1 }) +
      `</g>`;

    const chosenTip = [112.8, 156.6] as const;

    const chosenBone =
      (p.tiny
        ? p.glow(96, 165.5, 24, 0.65)
        : p.scumble(96, 165.5, 24, 11, { color: p.accent, pressure: 0.3, angle: -28 })) +
      `<g transform="translate(96 165.5) rotate(-28)${p.tiny ? " scale(1.06)" : ""}">` +
      `<g transform="translate(1.4 2.8)">${p.dark(chosenPhalanx, CLOTH_DEEP)}</g>` +
      p.dark(chosenPhalanx, CLOTH_DEEP) +
      p.pencil(chosenPhalanx, { color: p.light, pressure: p.tiny ? 0.96 : 0.9, angle: 3 }) +
      (p.tiny
        ? p.line(chosenPhalanx, { color: p.accent, weight: 1.9 })
        : p.pencil(chosenShade, { color: p.accent, pressure: 0.64, angle: 6 }) +
          p.line(chosenHighlight, {
            color: BONE_BURNISH,
            weight: 1.1,
            opacity: 0.82,
            taper: "both",
          }) +
          p.line("M-18 -2.8C-16.6 -0.8 -16.6 1 -18 2.8M14.8 -2.8C13.4 -0.8 13.4 1 14.8 2.8", {
            color: "#7A5612",
            weight: 0.65,
            opacity: 0.7,
          }) +
          p.line(chosenPhalanx, { color: INK_DARK, weight: 1.35 }) +
          p.line(chosenPhalanx, { color: p.accent, weight: 1.05 })) +
      `</g>` +
      p.lfill(star4(chosenTip[0], chosenTip[1], p.tiny ? 7.2 : 5.4, 0.22), 0.92);

    const oracleMotes = p.tiny
      ? ""
      : p.lfill(
          star4(107, 144.5, 2.2, 0.26) + circle(103, 133.5, 1.15) + circle(99, 122.5, 0.9),
          0.88,
        );

    const skullContourW = p.tiny ? p.weight("k") * 0.8 : p.weight("m");

    return (
      // Sky stars
      p.stars(
        starField([
          [16, 28, 1.1],
          [144, 26, 1.3],
          [14, 114, 1],
          [147, 110, 1.1],
          [16, 46, 2.1],
          [145, 42, 2],
        ]),
      ) +
      // Quiet celestial nimbus behind the skull (no cross-hatched maze)
      (p.tiny ? p.glow(cx, hy, 46, 0.38) : "") +
      p.xf(circle(cx, hy, 45)) +
      p.xf(circle(cx, hy, 41.5)) +
      (p.tiny
        ? p.x(rays(cx, hy, 12, 46.5, 50.5, 15))
        : p.line(rays(cx, hy, 24, 46.5, 50.5, 7.5), {
            color: p.accent,
            weight: p.weight("f") * 1.3,
            opacity: 0.85,
            taper: "end",
          })) +
      p.afill(haloStars) +
      // -----------------------------------------------------------------------
      // Velvet casting cloth: soft perspective lay without wood-grain ruling
      // -----------------------------------------------------------------------
      p.dark(cloth, CLOTH_DEEP) +
      p.pencil(cloth, { color: CLOTH, pressure: p.tiny ? 0.94 : 0.84, angle: 7 }) +
      p.scumble(86, 165, 42, 12, { color: CLOTH_LIT, pressure: p.tiny ? 0.54 : 0.48, angle: 4 }) +
      p.pencil(cloth, {
        color: CLOTH_DEEP,
        pressure: 0.62,
        angle: 3,
        fade: { top: 10 },
      }) +
      p.line(cloth, { color: INK_DARK, weight: p.tiny ? 2.6 : 1.6 }) +
      (p.tiny
        ? p.line(cloth, { color: p.light, weight: 2.4, opacity: 0.9 })
        : p.xf(clothInnerTrim) +
          p.afill(clothCornerStars, 0.82) +
          p.xf(clothFringe) +
          p.line(ellipsePath(44, 14.5), { color: p.accent, weight: "f", opacity: 0.36 })) +
      // Cast bones below (quiet, sculpted, readable at 150px)
      quietAstragalus(44.5, 157.5, -26, 0.94) +
      quietShortBone(49, 176.5, -10, 0.96) +
      chosenBone +
      // -----------------------------------------------------------------------
      // Skull: bone, grey-violet and white pencil, curved cranium strokes, bare dark-paper sockets
      // -----------------------------------------------------------------------
      p.dark(mandibleFill, INK_DARK) +
      p.line(mandibleFill, { color: INK_DARK, weight: p.tiny ? 3.4 : 1.7 }) +
      p.dark(cranium, INK_DARK) +
      p.line(cranium, { color: INK_DARK, weight: p.tiny ? 3.4 : 1.7 }) +
      // Mandible: smooth bone lay + soft right grey-violet shadow
      p.pencil(mandibleFill, { color: BONE, pressure: 0.98, angle: -24 }) +
      p.pencil(mandibleFill, {
        color: BONE_VIOLET,
        pressure: 0.5,
        angle: 72,
        fade: { from: [104, 120], to: [82, 114] },
      }) +
      (p.tiny ? "" : p.pencil(chinHollow, { color: BONE_VIOLET, pressure: 0.38, angle: 4 })) +
      p.pencil(ramusShadowL, { color: BONE_VIOLET_DEEP, pressure: 0.72, angle: 86 }) +
      p.pencil(ramusShadowR, { color: BONE_VIOLET_DEEP, pressure: 0.84, angle: 86 }) +
      p.line(mandibleOutline, { color: p.ink, weight: skullContourW }) +
      // Cranium & maxilla: smooth bone base (no vertical planks), one soft grey-violet passage on right
      p.pencil(cranium, { color: BONE, pressure: 0.97, angle: -28 }) +
      p.pencil(cranium, {
        color: BONE_MID,
        pressure: 0.44,
        angle: 66,
        fade: { from: [112, 68], to: [84, 62] },
      }) +
      p.pencil(cranium, {
        color: BONE_VIOLET,
        pressure: 0.68,
        angle: 76,
        fade: { from: [113, 68], to: [92, 62] },
      }) +
      (p.tiny
        ? ""
        : p.pencil(templeLeft, { color: BONE_VIOLET, pressure: 0.38, angle: -64 }) +
          p.pencil(templeRight, { color: BONE_VIOLET_DEEP, pressure: 0.52, angle: 66 }) +
          p.pencil(browShadow, { color: BONE_VIOLET, pressure: 0.42, angle: 3 })) +
      // THE ONE BURNISH: soft feathered ivory dome highlight + crisp curved white brow ridge (no bandage bar!)
      p.pencil(cranium, {
        color: BONE_HI,
        pressure: 0.72,
        angle: -24,
        fade: { at: [75, 53], r: 22, hold: 0.16 },
      }) +
      // Continuous curved strokes wrapping the dome, cheekbones, brow ridge, and jaw
      (p.tiny
        ? ""
        : p.line(craniumShadowArcs, {
            color: BONE_VIOLET,
            weight: 0.95,
            opacity: 0.56,
            taper: "both",
          }) +
          p.line(domeWarmArcs, {
            color: BONE_HI,
            weight: 1.05,
            opacity: 0.78,
            taper: "both",
          }) +
          p.line(browRidgeBurnish, {
            color: BONE_BURNISH,
            weight: 1.55,
            opacity: 0.94,
            taper: "both",
          }) +
          p.line(suture, { color: BONE_VIOLET_DEEP, weight: 0.55, opacity: 0.4 })) +
      p.line(craniumOutline, { color: p.ink, weight: skullContourW, restate: true }) +
      // Deep sockets left cleanly as bare dark paper + crisp drawn flame coals
      (p.tiny
        ? ""
        : p.pencil(orbitUpperShade, { color: BONE_VIOLET_DEEP, pressure: 0.62, angle: 4 }) +
          p.line(orbitLowerCatch, {
            color: BONE_HI,
            weight: 0.85,
            opacity: 0.75,
            pressed: false,
          })) +
      p.dark(orbits, PAPER_DARK) +
      drawnFlame(65.8) +
      drawnFlame(94.2) +
      // Piriform nasal cavity as bare dark paper
      (p.tiny ? "" : p.pencil(nasalRim, { color: BONE_VIOLET, pressure: 0.46, angle: 86 })) +
      p.dark(nasalOuter, PAPER_DARK) +
      (p.tiny ? "" : p.line("M80 85.8V97.2", { color: BONE_VIOLET, weight: 0.8, opacity: 0.68 })) +
      // Solemn closed dental arch: crisp bone crowns against bare dark paper (no muddy tooth hatching)
      p.dark(dentalField, PAPER_DARK) +
      (p.tiny
        ? p.pencil(
            "M68.5 110.2Q80 112.4 91.5 110.2L91 114.4Q80 116.4 69 114.4ZM69.5 118.8Q80 120.8 90.5 118.8L90.2 116.2Q80 118.2 69.8 116.2Z",
            { color: BONE, pressure: 1 },
          )
        : p.pencil(upperSideTeeth + lowerSideTeeth, { color: BONE_MID, pressure: 0.92 }) +
          p.pencil(upperLitTeeth + lowerLitTeeth, { color: BONE_HI, pressure: 0.98 }) +
          p.line(biteLine, { color: PAPER_DARK, weight: 1.2 })) +
      oracleMotes
    );
  },
  // The skull fills the window: ivory against the night, lit warm from the left, on a red cloth.
  reference: (k) => {
    const bone = k.tone(k.local.bone);
    const cloth = k.tone(k.local.crimson);
    const gold = k.tone(k.local.gold);
    // Bone turned from the light: a violet grey that still stands well clear of the night.
    const violet = k.mix(k.mix(k.local.violet, k.local.slate, 0.45), k.suit.bright, 0.25);
    const boneTurn = k.mix(bone.lit, violet, 0.55);
    const boneDark = k.mix(violet, k.suit.deep, 0.45);
    const socket = k.mix(k.suit.deep, k.local.wine, 0.4);
    const clothLit = k.mix(cloth.lit, k.local.ember, 0.18);
    const [vx, vw] = [k.view.x, k.view.w];
    const S = 1.3;
    /** The skull's own paths, enlarged so its jaw rests on the cloth. */
    const skull = (svg: string) =>
      `<g transform="translate(80 151) scale(${S}) translate(-80 -131.4)">${svg}</g>`;
    const place = (x: number, y: number, deg: number, s: number, svg: string) =>
      `<g transform="translate(${x} ${y}) rotate(${deg}) scale(${s})">${svg}</g>`;

    // The cloth's far edge rides up and down over its own folds.
    const clothTop = `M${vx} 141C-20 135 0 140 20 137C38 134 54 138 72 136.500C94 135 110 132 128 136C150 141 172 134 ${vx + vw} 138V240H${vx}Z`;
    const folds =
      "M-28 150C-4 162 6 184 -8 238M148 144C170 162 176 192 164 238M66 160C56 182 60 208 46 238M118 158C130 178 126 210 140 238";

    // A flame in each socket, not quite a matched pair.
    const flame = (x: number, lean: number, h: number) =>
      `M${x} 84.8C${f1(x - 6.2)} 82 ${f1(x - 5 + lean)} 76 ${f1(x + lean)} ${f1(70.4 - h)}C${f1(x + 1.6 + lean)} 74 ${f1(x + 5.8)} 77 ${f1(x + 5.2)} 81C${f1(x + 4.8)} 83.4 ${f1(x + 2.6)} 84.8 ${x} 84.8Z`;
    const flameIn = (x: number, lean: number) =>
      `M${x} 84C${f1(x - 3.3)} 82.4 ${f1(x - 2.6 + lean)} 78.6 ${f1(x + lean * 0.6)} 75C${f1(x + 2.8)} 78.6 ${f1(x + 3.1)} 82.2 ${x} 84Z`;
    const flames = flame(65.6, -1.8, -2.4) + flame(94.4, 1.3, 1.4);
    const flamesIn = flameIn(65.6, -1.4) + flameIn(94.4, 0.9);
    const cores = `M64.2 82.2a1.5 2 0 1 0 3 0a1.5 2 0 1 0 -3 0ZM93 82.2a1.5 2 0 1 0 3 0a1.5 2 0 1 0 -3 0Z`;
    // Teeth as a painter would put them down: one curved ridge of ivory above, a dimmer one below,
    // and only a couple of dark separations near the middle. The back teeth are lost in shadow.
    const upperRidge = "M67.5 113.4Q80 106.8 92.5 113.4Q80 118.6 67.5 113.4Z";
    const lowerRidge = "M70 116.8Q80 120 90 116.8Q80 124.6 70 116.8Z";
    const toothGaps = "M77.4 109.2L77.6 116.2M82.6 109.3L82.4 116.4";
    const faintGaps =
      "M73.4 110.6L73.8 115.2M86.6 110.8L86.2 115.4M76.6 118.8V122.6M80 119.2V123.4M83.4 118.8V122.6";
    // The mouth narrows to its corners, so the back teeth are slivers lost in shadow.
    const mouth = "M65.5 114.2Q80 105.4 94.5 114.2Q80 126.4 65.5 114.2Z";
    // Planes of the face: the lit left flank, the brow ridge, the cheekbones, the hollows under them.
    const litFlank = "M50 56C49 78 52 94 62 110H75C68 96 65 76 67 54Z";
    const browRidge =
      "M54 66C61 60 72 59.5 80 63.5C88 59.5 99 60 106 66C98 63.5 88 64.5 80 68.5C72 64.5 62 63.5 54 66Z";
    const cheekHollow =
      "M52 89C56 93 60 97 61 104L64 110H74C70 104 64 96 58 91ZM108 89C104 93 100 97 99 104L96 110H86C90 104 96 96 102 91Z";
    const boneWarm = k.mix(bone.lit, k.local.copper, 0.22);

    const coin = "M109 175a11 6.2 0 1 0 22 0a11 6.2 0 1 0 -22 0Z";
    const coinEdge = "M109 175a11 6.2 0 0 0 22 0v2.6a11 6.2 0 0 1 -22 0Z";
    const castBone = (x: number, y: number, deg: number, s: number, shape: string, shade: string) =>
      k.soft(place(x + 2.6, y + 2.8, deg, s, k.fill(shape, cloth.deep, 0.9)), 1.2) +
      place(
        x,
        y,
        deg,
        s,
        k.fill(
          shape,
          k.lin(
            [0, -6],
            [0, 6],
            [
              [0, bone.glint],
              [0.45, bone.lit],
              [1, boneTurn],
            ],
          ),
        ) + k.fill(shade, violet, 0.75),
      );
    const stars = starField([
      [14, 34, 1.6],
      [148, 30, 1.7],
      [-12, 70, 1.5],
      [172, 78, 1.6],
      [22, 18, 1.4],
      [136, 60, 2.4],
      [6, 108, 1.5],
      [164, 116, 1.5],
    ]);

    const picture =
      // Night, kept dark behind the pale skull; candle-warmth coming in low from the left.
      k.sky({
        horizon: 128,
        lift: 0.42,
        glow: { at: [-26, 104], r: 96, color: k.suit.bright, strength: 0.45 },
      }) +
      k.glow(-36, 112, 58, k.local.flameEdge, 0.42) +
      // The cloth: deep red, brightest where the light pools to the left of the skull.
      k.fill(
        clothTop,
        k.lin(
          [0, 128],
          [0, 240],
          [
            [0, cloth.mid],
            [0.3, k.mix(cloth.lit, cloth.mid, 0.55)],
            [0.62, k.mix(cloth.mid, k.suit.dark, 0.5)],
            [1, k.mix(cloth.shadow, k.suit.deep, 0.5)],
          ],
        ),
      ) +
      k.clip(
        clothTop,
        k.soft(`<ellipse cx="34" cy="166" rx="74" ry="24" fill="${clothLit}" opacity="0.9"/>`, 9) +
          k.soft(k.line(folds, cloth.deep, 10, 0.6), 3) +
          k.soft(
            `<g transform="translate(-7 0)">${k.line(folds, k.mix(clothLit, k.local.rose, 0.3), 5.5, 0.55)}</g>`,
            2.4,
          ) +
          // Away from the light the cloth sinks into the night's own colour.
          k.soft(
            `<ellipse cx="184" cy="206" rx="64" ry="56" fill="${k.mix(cloth.shadow, k.suit.dark, 0.5)}" opacity="0.5"/>`,
            14,
          ) +
          // The skull's shadow: dark and close under the jaw, thrown soft to the right.
          k.soft(`<ellipse cx="86" cy="152.5" rx="27" ry="4.6" fill="${cloth.deep}"/>`, 1.3) +
          k.soft(
            `<ellipse cx="104" cy="154" rx="54" ry="10" fill="${cloth.deep}" opacity="0.95"/>`,
            3,
          ),
      ) +
      // Cast bones and one gold coin.
      castBone(28, 176, -14, 1.2, chosenPhalanx, chosenShade) +
      castBone(152, 164, 22, 1.35, astragalus, astragalusShade) +
      castBone(-2, 157, 26, 1.7, shortBone, shortBoneShade) +
      k.soft(
        `<ellipse cx="123.5" cy="180" rx="12" ry="6" fill="${cloth.deep}" opacity="0.9"/>`,
        1.2,
      ) +
      k.fill(
        coinEdge,
        k.lin(
          [109, 0],
          [131, 0],
          [
            [0, gold.lit],
            [0.5, gold.mid],
            [1, gold.shadow],
          ],
        ),
      ) +
      k.fill(
        coin,
        k.lin(
          [110, 171],
          [131, 179],
          [
            [0, gold.glint],
            [0.4, gold.lit],
            [1, k.mix(gold.lit, gold.mid, 0.6)],
          ],
        ),
      ) +
      `<ellipse cx="120" cy="175" rx="6.4" ry="3.4" fill="none" stroke="${k.mix(gold.lit, gold.mid, 0.7)}" stroke-width="1.3"/>` +
      // A little of the night's lighter blue close behind the skull, so no dark ring hugs the bone.
      k.soft(
        `<ellipse cx="80" cy="84" rx="50" ry="60" fill="${k.suit.bright}" opacity="0.32"/>`,
        9,
      ) +
      // The skull.
      skull(
        k.fill(
          mandibleFill,
          k.lin(
            [58, 112],
            [103, 117],
            [
              [0, bone.lit],
              [0.42, boneTurn],
              [1, violet],
            ],
          ),
        ) +
          k.clip(
            mandibleFill,
            k.soft(k.fill(ramusShadowL, violet, 0.7) + k.fill(ramusShadowR, boneDark, 0.9), 0.8) +
              k.soft(
                k.fill("M62 118L70 128Q80 133 90 128L98 118Q80 127 62 118Z", boneDark, 0.6),
                1.2,
              ),
          ) +
          k.fill(
            cranium,
            k.rad(
              [80, 70],
              62,
              [
                [0, bone.glint],
                [0.26, bone.lit],
                [0.6, boneTurn],
                [1, violet],
              ],
              [61, 47],
            ),
          ) +
          k.clip(
            cranium,
            // Lit from the left: a warm flank, then the far side falling into violet shadow.
            k.soft(k.fill(litFlank, k.mix(bone.glint, k.local.flame, 0.2), 0.85), 3) +
              k.soft(k.fill("M87 26H118V114H91C98 88 96 52 87 26Z", violet, 0.92), 2.4) +
              k.soft(k.fill(templeLeft, boneWarm, 0.9) + k.fill(templeRight, boneDark, 0.9), 0.9) +
              // The brow ridge catches the light; under it the sockets sit in their own shadow.
              k.soft(
                k.fill(
                  browRidge,
                  k.lin(
                    [54, 0],
                    [106, 0],
                    [
                      [0, bone.glint],
                      [0.5, bone.lit],
                      [1, boneTurn],
                    ],
                  ),
                ),
                0.7,
              ) +
              k.soft(k.fill(browShadow, violet, 0.8), 0.7) +
              // Cheekbones, and the hollows under them.
              k.soft(
                `<ellipse cx="57.5" cy="87" rx="6" ry="3.4" fill="${bone.glint}" opacity="0.9"/>` +
                  `<ellipse cx="102" cy="87.5" rx="5" ry="3" fill="${boneTurn}" opacity="0.9"/>`,
                0.9,
              ) +
              k.soft(k.fill(cheekHollow, k.mix(violet, boneDark, 0.35), 0.8), 1.3) +
              // Each socket's fire warms the bone round it.
              k.glow(65.6, 82, 17, k.local.flame, 0.5) +
              k.glow(94.4, 82, 17, k.local.flame, 0.42),
          ) +
          k.fill(orbits, socket) +
          k.clip(
            orbits,
            k.glow(65.6, 80, 10.5, k.local.flameEdge, 0.9) +
              k.glow(94.4, 80, 10.5, k.local.flameEdge, 0.9) +
              k.fill(flames, k.local.flameEdge) +
              k.fill(flamesIn, k.local.flame) +
              k.fill(cores, k.local.flameCore),
          ) +
          // Firelight on the lower rim of each socket.
          k.line(orbitLowerCatch, k.mix(k.local.flame, bone.lit, 0.25), 1.5, 0.85) +
          k.fill(nasalOuter, socket) +
          k.fill(mouth, k.suit.deep) +
          k.clip(
            mouth,
            k.fill(
              upperRidge,
              k.lin(
                [67, 0],
                [93, 0],
                [
                  [0, violet],
                  [0.2, bone.lit],
                  [0.42, bone.glint],
                  [0.7, boneTurn],
                  [1, boneDark],
                ],
              ),
            ) +
              k.fill(
                lowerRidge,
                k.lin(
                  [70, 0],
                  [90, 0],
                  [
                    [0, violet],
                    [0.3, bone.lit],
                    [0.6, boneTurn],
                    [1, boneDark],
                  ],
                ),
              ) +
              k.line(toothGaps, k.suit.deep, 0.8, 0.9) +
              k.line(faintGaps, k.suit.deep, 0.6, 0.5),
          ),
      );

    return {
      picture,
      focus: [10, 190],
      salience:
        // Exact strokes for the sockets and the teeth; the dome and jaw are left to broader paint.
        k.focus(80, 86, 42, 21) +
        k.focus(80, 131, 24, 12, 0.85) +
        skull(k.mark(cranium + mandibleFill, 0.5, 1.5)) +
        place(28, 176, -14, 1.2, k.mark(chosenPhalanx, 0.55, 1)) +
        place(152, 164, 22, 1.35, k.mark(astragalus, 0.5, 1)) +
        place(-2, 157, 26, 1.7, k.mark(shortBone, 0.5, 1)) +
        k.mark(coin + coinEdge, 0.75, 1.5),
      direction:
        k.dir(clothTop, 5) +
        k.flow(
          [
            [-28, 150],
            [0, 172],
            [-8, 238],
          ],
          22,
        ) +
        k.flow(
          [
            [148, 144],
            [172, 178],
            [164, 238],
          ],
          22,
        ) +
        k.flow(
          [
            [66, 160],
            [58, 196],
            [46, 238],
          ],
          18,
        ) +
        k.flow(
          [
            [118, 158],
            [128, 196],
            [140, 238],
          ],
          18,
        ) +
        skull(
          // Strokes turn with the planes: round the dome, down each cheek, along the brow.
          k.dir(mandibleFill, 84) +
            k.dir(cranium, 86) +
            k.clip(cranium, k.around(80, 66, 40, 40) + k.dir(browRidge + browShadow, 3)) +
            k.dir("M50 72H66V110H56Z", 74) +
            k.dir("M110 72H94V110H104Z", 106) +
            k.dir(orbits, 88),
        ) +
        place(28, 176, -14, 1.2, k.dir(chosenPhalanx, -14)) +
        place(-2, 157, 26, 1.7, k.dir(shortBone, 26)),
      crisp:
        skull(k.mark(orbits) + k.mark(nasalOuter) + k.mark(mouth) + k.mark(flamesIn)) +
        k.mark(coin),
      specks: k.fill(stars, k.light),
    };
  },
};
