import { arc, circle, crescent, polar, type Pt, sample, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const SHADOW = "#0B0910";
const f1 = (v: number) => Math.round(v * 10) / 10;
const line = (pts: ReadonlyArray<Pt>) => "M" + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L");
const closed = (pts: ReadonlyArray<Pt>) => `${line(pts)}Z`;

/**
 * Shroud: a heavy embroidered cloth settling over a glowing scrying sphere on its taloned stand.
 * The cloth wraps smoothly over the dome and flares wide onto the table with a dark back skirt
 * pooling behind the stem and weighted corner tassels, while bright light escapes from the glass.
 * Flip a card face down.
 */
export const shroud: ArtPiece = {
  focus: [46, 214],
  draw: (p) => {
    const bx = 92;
    const by = 104;
    const br = 43;
    const tableTop = 188;
    const tableEdge = 198;
    const ball = circle(bx, by, br);

    // Cloth drape angle: follows the fabric sweeping from the dome down-left to the hem.
    const FALL = -71;
    const clothMid = p.mix(p.body, p.accent, 0.44);
    const foldDark = p.mix(p.body, SHADOW, 0.52);

    // --- Table: palette-native ledge trimmed to the art box, deep shadow below.
    const tablePlane = `M-14 ${tableTop}H174V${tableEdge}H-14Z`;
    const underTable = `M-14 ${tableEdge}H174V250H-14Z`;

    // --- Stand: sculpted pedestal with cradle collar and curved side talons.
    const stem =
      `M${bx - 12.5} ${by + 40}` +
      `C${bx - 10.5} ${by + 47} ${bx - 6.5} ${by + 52} ${bx - 5.5} ${by + 57.5}` +
      `C${bx - 9.5} ${by + 60} ${bx - 9.5} ${by + 66} ${bx - 6} ${by + 68.5}` +
      `C${bx - 7} ${by + 74.5} ${bx - 15} ${by + 80.5} ${bx - 22.5} ${by + 84.5}` +
      `Q${bx - 26} ${by + 86.5} ${bx - 23} ${by + 90}` +
      `H${bx + 23}` +
      `Q${bx + 26} ${by + 86.5} ${bx + 22.5} ${by + 84.5}` +
      `C${bx + 15} ${by + 80.5} ${bx + 7} ${by + 74.5} ${bx + 6} ${by + 68.5}` +
      `C${bx + 9.5} ${by + 66} ${bx + 9.5} ${by + 60} ${bx + 5.5} ${by + 57.5}` +
      `C${bx + 6.5} ${by + 52} ${bx + 10.5} ${by + 47} ${bx + 12.5} ${by + 40}Z`;

    const stemTiny =
      `M${bx - 12.5} ${by + 40}` +
      `C${bx - 8.5} ${by + 51} ${bx - 6.5} ${by + 63} ${bx - 7.5} ${by + 71.5}` +
      `C${bx - 9.5} ${by + 78} ${bx - 17} ${by + 83} ${bx - 23.5} ${by + 86}` +
      `L${bx - 23.5} ${by + 90}H${bx + 23.5}L${bx + 23.5} ${by + 86}` +
      `C${bx + 17} ${by + 83} ${bx + 9.5} ${by + 78} ${bx + 7.5} ${by + 71.5}` +
      `C${bx + 6.5} ${by + 63} ${bx + 8.5} ${by + 51} ${bx + 12.5} ${by + 40}Z`;

    const stemLit =
      `M${bx + 1} ${by + 42}` +
      `C${bx + 2} ${by + 50} ${bx + 2} ${by + 55} ${bx + 2} ${by + 58.5}` +
      `C${bx + 5} ${by + 61} ${bx + 5} ${by + 65} ${bx + 2} ${by + 67.5}` +
      `C${bx + 3} ${by + 75.5} ${bx + 10} ${by + 81.5} ${bx + 18} ${by + 87.5}` +
      `H${bx + 22.5}Q${bx + 24.5} ${by + 86.5} ${bx + 22} ${by + 84.5}` +
      `C${bx + 14.5} ${by + 80.5} ${bx + 7} ${by + 74.5} ${bx + 6} ${by + 68.5}` +
      `C${bx + 9.5} ${by + 66} ${bx + 9.5} ${by + 60} ${bx + 5.5} ${by + 57.5}` +
      `C${bx + 6.5} ${by + 52} ${bx + 10.5} ${by + 47} ${bx + 12.5} ${by + 40}Z`;

    const stemShade =
      `M${bx - 12.5} ${by + 40}` +
      `C${bx - 10.5} ${by + 47} ${bx - 6.5} ${by + 52} ${bx - 5.5} ${by + 57.5}` +
      `C${bx - 9.5} ${by + 60} ${bx - 9.5} ${by + 66} ${bx - 6} ${by + 68.5}` +
      `C${bx - 7} ${by + 74.5} ${bx - 15} ${by + 80.5} ${bx - 22.5} ${by + 84.5}` +
      `Q${bx - 26} ${by + 86.5} ${bx - 23} ${by + 90}` +
      `H${bx - 1}V${by + 42}Z`;

    const stemDetails =
      `M${bx - 8} ${by + 63}Q${bx} ${by + 65.5} ${bx + 8} ${by + 63}` +
      `M${bx - 18.5} ${by + 86.5}Q${bx} ${by + 89.2} ${bx + 18.5} ${by + 86.5}`;

    const collar =
      `M${bx - 14.5} ${by + 40.5}Q${bx} ${by + 45.8} ${bx + 14.5} ${by + 40.5}` +
      `L${bx + 12} ${by + 46.2}Q${bx} ${by + 50.5} ${bx - 12} ${by + 46.2}Z`;
    const talon = (sx: number) =>
      `M${bx + sx * 9.5} ${by + 41}` +
      `C${bx + sx * 20.5} ${by + 39} ${bx + sx * 30.5} ${by + 31} ${bx + sx * 35.5} ${by + 18}` +
      `C${bx + sx * 33} ${by + 27} ${bx + sx * 26} ${by + 37} ${bx + sx * 12} ${by + 46}Z`;
    const rightTalon = talon(1);
    const leftTalon = talon(-1);
    const cradle = p.tiny ? collar : collar + leftTalon + rightTalon;

    // --- Back skirt of the cloth hanging behind the sphere and stem.
    const backSkirt = closed([
      [58, 128],
      [78, 134],
      [84, 162],
      [88, 191.5],
      [61, 193],
    ]);

    // --- Front heavy cloth: continuous smooth curve over the dome, flaring wide to the hem.
    const outer = sample(
      [
        [14.5, 194],
        [20, 170],
        [29, 144],
        [39.5, 118],
        [46, 98],
        [50, 84],
        [60, 71],
        [74, 62],
        [90, 58.5],
        [104, 61.5],
      ],
      6,
    );
    const leading = sample(
      [
        [104, 61.5],
        [102.5, 65],
        [95, 79],
        [83, 102],
        [72, 129],
        [64.5, 160],
        [62.5, 194.5],
      ],
      6,
    );
    const hem = p.tiny
      ? ([
          [62.5, 194.5],
          [14.5, 194.5],
        ] as ReadonlyArray<Pt>)
      : sample(
          [
            [62.5, 194.5],
            [54, 196.5],
            [46, 193],
            [35.5, 199.5],
            [25, 194],
            [19.5, 196],
            [14.5, 194],
          ],
          4,
        );
    const cloth = closed([...outer, ...leading.slice(1), ...hem.slice(1)]);
    const hemUnderside = `M46 193Q50.5 197 54 197Q49.5 199.5 44 195.5Z`;

    // Shadow fold valleys radiating down the heavy drape.
    const frontShade = closed([
      ...leading,
      ...sample(
        [
          [46, 193],
          [50.5, 159],
          [58.5, 124],
          [71, 88],
          [87, 62],
          [102, 62],
        ],
        5,
      ),
    ]);

    const mainTrough = closed([
      ...sample(
        [
          [87, 61],
          [70.5, 86],
          [58, 124],
          [50, 159],
          [46, 193],
        ],
        5,
      ),
      ...sample(
        [
          [38, 199],
          [42.5, 159],
          [51, 123],
          [65, 85],
          [83, 60.5],
        ],
        5,
      ),
    ]);

    const outerTrough = closed([
      ...sample(
        [
          [72, 65],
          [55.5, 90],
          [42, 125],
          [31, 160],
          [25, 194],
        ],
        5,
      ),
      ...sample(
        [
          [20, 195.5],
          [26, 160],
          [37, 125],
          [50.5, 89],
          [67.5, 65],
        ],
        5,
      ),
    ]);

    // Raised fold ridges catching pale burnish along the cloth's fall.
    const domeSheen = closed([
      ...sample(
        [
          [81, 61],
          [64, 74],
          [51, 96],
          [43, 123],
        ],
        5,
      ),
      ...sample(
        [
          [51.5, 120],
          [60.5, 94],
          [72, 74],
          [87, 61],
        ],
        5,
      ),
    ]);

    const midSwell = closed([
      ...sample(
        [
          [80, 62],
          [64, 86],
          [50.5, 124],
          [42, 160],
          [37.5, 199],
        ],
        5,
      ),
      ...sample(
        [
          [27, 195],
          [32.5, 160],
          [42.5, 125],
          [56, 89],
          [73, 64],
        ],
        5,
      ),
    ]);

    const midRidgeCrest = closed([
      ...sample(
        [
          [77, 63],
          [61, 88],
          [48, 124],
          [38.5, 160],
          [34.5, 197],
        ],
        5,
      ),
      ...sample(
        [
          [30, 195],
          [34.5, 160],
          [44, 124],
          [57, 88],
          [73.5, 64],
        ],
        5,
      ),
    ]);

    const outerShade = closed([
      ...outer.slice(0, 38),
      ...sample(
        [
          [62, 72],
          [50, 92],
          [41, 120],
          [27, 158],
          [19, 195],
        ],
        5,
      ),
    ]);

    const mainFoldLine = line(
      sample(
        [
          [85, 62],
          [69.5, 87],
          [57.5, 124],
          [49.5, 159],
          [46, 193],
        ],
        5,
      ),
    );
    const outerFoldLine = line(
      sample(
        [
          [69, 67],
          [53.5, 92],
          [40.5, 127],
          [30, 161],
          [25, 194],
        ],
        5,
      ),
    );

    const panelBorder = (pts: ReadonlyArray<Pt>, dy: number) =>
      line(pts.map(([x, y]) => [x, y - dy] as Pt));
    const hemBorder =
      panelBorder(
        sample(
          [
            [15.5, 194],
            [19.5, 196],
            [23.5, 194.5],
          ],
          3,
        ),
        8.5,
      ) +
      panelBorder(
        sample(
          [
            [26.5, 195],
            [35.5, 199.5],
            [44.5, 194.5],
          ],
          3,
        ),
        9,
      ) +
      panelBorder(
        sample(
          [
            [47.5, 194.5],
            [54.5, 196.5],
            [61.5, 194.5],
          ],
          3,
        ),
        8.5,
      );
    const hemMotifs =
      star4(20, 180.5, 2.3, 0.24) + crescent(36, 183, 3.2, 1.45) + star4(54.5, 181, 2.6, 0.24);

    const tasselBody = (x: number, y: number) =>
      circle(x, y + 2, 2.1) +
      `M${f1(x - 2.3)} ${f1(y + 4.2)}L${f1(x - 3.5)} ${f1(y + 14)}Q${f1(x)} ${f1(y + 15.5)} ${f1(x + 3.5)} ${f1(y + 14)}L${f1(x + 2.3)} ${f1(y + 4.2)}Z`;
    const tasselStub = (x: number, y: number) =>
      `M${f1(x - 2.4)} ${f1(y + 1)}L${f1(x - 3.2)} ${f1(y + 11)}H${f1(x + 3.2)}L${f1(x + 2.4)} ${f1(y + 1)}Z`;
    const tasselStrands = (x: number, y: number) =>
      `M${f1(x - 1.4)} ${f1(y + 5.8)}L${f1(x - 2)} ${f1(y + 14)}` +
      `M${f1(x)} ${f1(y + 5.8)}V${f1(y + 14.5)}` +
      `M${f1(x + 1.4)} ${f1(y + 5.8)}L${f1(x + 2)} ${f1(y + 14)}`;
    const tassels = p.tiny
      ? tasselStub(16.5, 194.5) + tasselStub(61.5, 194.5)
      : tasselBody(16.5, 194) + tasselBody(62, 194.5);
    const fringes = tasselStrands(16.5, 194) + tasselStrands(62, 194.5);

    // Cast shadow from the heavy cloth falling onto the crystal surface beside the leading edge.
    const castShadow = closed([
      ...leading,
      ...sample(
        [
          [69, 194.5],
          [71.5, 160],
          [79, 129],
          [91, 102],
          [103, 79],
          [111, 63],
        ],
        5,
      ),
    ]);

    const rayAngles = [38, 51, 65, 79, 94, 110];
    const escapeRays = rayAngles
      .map((a, i) => {
        const [x0, y0] = polar(bx, by, br + 4.5, a);
        const [x1, y1] = polar(bx, by, br + (i % 2 === 0 ? 19 : 11.5), a);
        return `M${x0} ${y0}L${x1} ${y1}`;
      })
      .join("");

    const mist =
      `M${bx - 4} ${by - 9}C${bx + 9} ${by - 17} ${bx + 21} ${by - 7} ${bx + 32} ${by - 12}` +
      `M${bx - 8} ${by + 8}C${bx + 7} ${by + 1} ${bx + 18} ${by + 16} ${bx + 33} ${by + 7}` +
      `M${bx} ${by + 23}C${bx + 11} ${by + 18} ${bx + 21} ${by + 25} ${bx + 28} ${by + 20}`;

    const glassStars =
      star4(bx + 22, by - 14, 3.2, 0.22) +
      star4(bx + 13, by + 22, 2.4, 0.22) +
      star4(bx + 29, by + 13, 2, 0.22);

    const specArc = arc(bx, by, br - 7, 36, 80);
    const [spX, spY] = polar(bx, by, br - 7, 90);
    const bounceArc = arc(bx, by, br - 6, 122, 154);

    return (
      // Quiet night sky with soft suit scumble and hand-placed stars.
      p.scumble(36, 52, 24, 22, { color: p.accent, pressure: 0.14, angle: -24 }) +
      p.stars(
        starField([
          [144, 28, 1.5],
          [122, 34, 1.1],
          [150, 62, 2.2],
          [146, 166, 1.4],
          [34, 46, 2.1],
          [18, 86, 1.2],
          [16, 138, 1],
          [56, 30, 1.1],
          [-12, 74, 1.4],
          [172, 82, 1.5],
          [-10, 150, 1.2],
          [174, 154, 1.2],
        ]),
      ) +
      // Table ledge: horizontal strokes with cast shadow on the left and escaped orb light on the right.
      p.dark(tablePlane, SHADOW) +
      p.pencil(tablePlane, { color: p.accent, pressure: 0.18, angle: 2 }) +
      p.dark(underTable, SHADOW) +
      p.scumble(47, tableTop + 6.5, 34, 4.5, { color: SHADOW, pressure: 0.72, angle: 2 }) +
      p.scumble(bx + 20, tableTop + 5, 38, 5, { color: p.accent, pressure: 0.44, angle: 2 }) +
      p.scumble(bx + 18, tableTop + 5, 20, 2.6, { color: p.light, pressure: 0.4, angle: 1 }) +
      p.f(`M-14 ${tableTop}H174`) +
      p.m(`M-14 ${tableEdge}H174`) +
      p.lf(`M${bx - 6} ${tableEdge}H156`) +
      // Soft escaped halo behind the uncovered right crescent of the orb.
      p.scumble(bx + 20, by + 2, 38, 36, { color: p.accent, pressure: 0.28, angle: -38 }) +
      p.glow(bx + 20, by + 2, p.tiny ? 52 : 30, p.tiny ? 0.85 : 0.56, p.light) +
      (p.tiny
        ? ""
        : p.line(escapeRays, { color: p.light, weight: "f", opacity: 0.76, taper: "end" })) +
      // Back skirt of the cloth hanging behind the sphere and pedestal stem.
      p.dark(backSkirt, SHADOW) +
      p.pencil(backSkirt, { color: p.body, pressure: 0.36, angle: 82 }) +
      (p.tiny ? "" : p.m("M78 134L84 162L88 191.5")) +
      // Stand (pedestal + stem, shaded around its turned form and lit on the orb side).
      (p.tiny
        ? p.dark(stemTiny, SHADOW) +
          p.pencil(stemTiny, { color: p.accent, pressure: 0.38, angle: 88 }) +
          p.k(stemTiny)
        : p.dark(stem, SHADOW) +
          p.pencil(stem, { color: p.accent, pressure: 0.38, angle: 4 }) +
          p.pencil(stemShade, { color: foldDark, pressure: 0.72, angle: 6, within: stem }) +
          p.pencil(stemLit, { color: p.light, pressure: 0.62, angle: -4, within: stem }) +
          p.k(stem) +
          p.f(stemDetails)) +
      // Scrying sphere: curved strokes turning around the glass sphere + one crisp burnished glint.
      p.dark(ball, SHADOW) +
      p.pencil(ball, { color: p.body, pressure: 0.48, angle: 12 }) +
      p.pencil(ball, {
        color: p.accent,
        pressure: 0.72,
        angle: -16,
        fade: { at: [bx + 17, by - 4], r: 52, hold: 0.24 },
      }) +
      (p.tiny
        ? p.pencil(ball, {
            color: p.light,
            pressure: 0.82,
            fade: { at: [bx + 21, by - 8], r: 30, hold: 0.16 },
          })
        : // Curved concentric glass pencil arcs hugging the sphere's surface instead of straight diagonals.
          p.line(arc(bx, by, br - 3.5, 22, 152), {
            color: p.light,
            weight: 2.2,
            opacity: 0.54,
            taper: "both",
          }) +
          p.line(arc(bx, by, br - 8.5, 24, 136), {
            color: p.light,
            weight: 2.8,
            opacity: 0.62,
            taper: "both",
          }) +
          p.line(arc(bx, by, br - 14.5, 28, 122), {
            color: p.light,
            weight: 3.0,
            opacity: 0.54,
            taper: "both",
          }) +
          p.line(arc(bx, by, br - 20.5, 34, 108), {
            color: p.accent,
            weight: 2.6,
            opacity: 0.48,
            taper: "both",
          })) +
      // Single compact burnished white glint tucked behind the specular arc.
      p.pencil(circle(bx + 24, by - 14, p.tiny ? 8 : 6.2), {
        color: "#FFFFFF",
        pressure: 0.96,
        angle: -34,
        within: ball,
      }) +
      (p.tiny
        ? ""
        : p.line(mist, { color: "#FFFFFF", weight: 1.25, opacity: 0.76, taper: "both" })) +
      p.stars(glassStars) +
      p.line(specArc, {
        color: "#FFFFFF",
        weight: p.tiny ? 3.8 : 2.6,
        opacity: 0.98,
        taper: "both",
      }) +
      (p.tiny ? "" : p.pencil(circle(spX, spY, 1.4), { color: "#FFFFFF", pressure: 1 })) +
      (p.tiny
        ? ""
        : p.line(bounceArc, { color: p.light, weight: 1.2, opacity: 0.62, taper: "both" })) +
      // Cast shadow of the heavy cloth onto the glass beside the leading edge.
      p.pencil(castShadow, { color: SHADOW, pressure: 0.66, angle: FALL, within: ball }) +
      p.k(ball) +
      // Cradle collar and side talons gripping the sphere from below.
      p.dark(cradle, SHADOW) +
      p.pencil(cradle, { color: p.accent, pressure: 0.44, angle: 6 }) +
      (p.tiny ? "" : p.pencil(rightTalon, { color: p.light, pressure: 0.54, angle: -42 })) +
      (p.tiny ? p.line(collar, { weight: 2.6 }) : p.m(cradle)) +
      // --- Heavy embroidered cloth: strokes follow the fall, dark suit shadow in folds, pale burnish on ridges ---
      (p.tiny ? "" : p.dark(hemUnderside, SHADOW)) +
      p.dark(cloth, SHADOW) +
      p.pencil(cloth, { color: clothMid, pressure: 0.52, angle: FALL }) +
      // Orb underneath glowing softly through the fabric draped across the dome.
      p.pencil(cloth, {
        color: p.light,
        pressure: 0.46,
        angle: -54,
        fade: { at: [bx - 16, by - 10], r: 34, hold: 0.1 },
      }) +
      // Raised central swell & dome ridge catching pale burnish along the cloth's fall.
      p.pencil(midSwell, {
        color: p.accent,
        pressure: 0.68,
        angle: FALL - 2,
        within: cloth,
      }) +
      p.pencil(midRidgeCrest, {
        color: p.light,
        pressure: 0.56,
        angle: FALL - 3,
        within: cloth,
        fade: { from: [54, 90], to: [28, 202] },
      }) +
      p.pencil(domeSheen, {
        color: p.light,
        pressure: 0.56,
        angle: -56,
        within: cloth,
      }) +
      // Deep suit shadow pencil laid along the fold valleys so folds turn richly rather than reading as black stripes.
      p.pencil(outerShade, { color: foldDark, pressure: 0.68, angle: FALL + 3, within: cloth }) +
      p.pencil(frontShade, { color: foldDark, pressure: 0.74, angle: FALL - 3, within: cloth }) +
      p.pencil(outerTrough, { color: foldDark, pressure: 0.72, angle: FALL + 1, within: cloth }) +
      p.pencil(mainTrough, {
        color: foldDark,
        pressure: 0.82,
        angle: FALL - 2,
        within: cloth,
        over: { color: SHADOW, pressure: 0.36, angle: FALL - 6 },
      }) +
      // Reflected suit light kissing the cloth's leading edge where it crosses the glowing orb.
      p.pencil(frontShade, {
        color: p.accent,
        pressure: 0.52,
        angle: FALL - 2,
        within: cloth,
        fade: { at: [bx - 6, by - 2], r: 28 },
      }) +
      (p.tiny
        ? ""
        : p.line(mainFoldLine, { weight: "m", opacity: 0.9, taper: "start" }) +
          p.line(outerFoldLine, { weight: "f", opacity: 0.76, taper: "start" })) +
      (p.tiny
        ? ""
        : p.line(hemBorder, {
            color: p.light,
            weight: p.size === "medium" ? 1.15 : 0.95,
            opacity: 0.92,
          }) + p.lfill(hemMotifs, 0.96)) +
      p.k(cloth) +
      // Luminous catchlight right along the leading edge where dark cloth meets glowing glass.
      (p.tiny ? "" : p.line(line(leading), { color: p.light, weight: "f", opacity: 0.88 })) +
      // Weighted corner tassels.
      p.dark(tassels, SHADOW) +
      p.pencil(tassels, {
        color: p.accent,
        pressure: 0.84,
        angle: 88,
        over: { color: p.light, pressure: 0.34, angle: 80 },
      }) +
      p.line(tassels, { weight: p.tiny ? 2.4 : "m" }) +
      (p.tiny ? "" : p.f(fringes))
    );
  },
  reference: (k) => {
    // Scaled up ~16% and raised so the glowing orb & crimson velvet sit near the optical centre of the window!
    const bx = 92;
    const by = 104;
    const br = 43;
    const [vx, vw] = [k.view.x, k.view.w];
    const xEnd = vx + vw;
    const FALL = -71;
    const lift = (svg: string) =>
      `<g transform="translate(80 124) scale(1.16) translate(-80 -132)">${svg}</g>`;

    const ball = circle(bx, by, br);
    const velvet = k.tone(k.local.crimson);
    const velvetDeep = k.tone(k.local.wine);
    const brass = k.tone(k.local.brass);
    const gold = k.tone(k.local.gold);
    const wood = k.tone(k.local.darkWood);
    const glass = k.tone(k.local.glass);
    const orbCore = "#FFFFFF";
    const orbMid = k.mix(k.local.ice, k.light, 0.42);
    const orbGlow = k.mix(k.local.glass, k.light, 0.45);

    // Table geometry full bleed (placed at the lifted table height ~189).
    const tTop = 187;
    const tEdge = 199;
    const tablePlane = `M${vx} ${tTop}H${xEnd}V${tEdge}H${vx}Z`;
    const underTable = `M${vx} ${tEdge}H${xEnd}V244H${vx}Z`;
    const tableAll = `M${vx} ${tTop}H${xEnd}V244H${vx}Z`;

    // Pedestal stand & taloned cradle matching draw().
    const stem =
      `M${bx - 12.5} ${by + 40}` +
      `C${bx - 10.5} ${by + 47} ${bx - 6.5} ${by + 52} ${bx - 5.5} ${by + 57.5}` +
      `C${bx - 9.5} ${by + 60} ${bx - 9.5} ${by + 66} ${bx - 6} ${by + 68.5}` +
      `C${bx - 7} ${by + 74.5} ${bx - 15} ${by + 80.5} ${bx - 22.5} ${by + 84.5}` +
      `Q${bx - 26} ${by + 86.5} ${bx - 23} ${by + 90}` +
      `H${bx + 23}` +
      `Q${bx + 26} ${by + 86.5} ${bx + 22.5} ${by + 84.5}` +
      `C${bx + 15} ${by + 80.5} ${bx + 7} ${by + 74.5} ${bx + 6} ${by + 68.5}` +
      `C${bx + 9.5} ${by + 66} ${bx + 9.5} ${by + 60} ${bx + 5.5} ${by + 57.5}` +
      `C${bx + 6.5} ${by + 52} ${bx + 10.5} ${by + 47} ${bx + 12.5} ${by + 40}Z`;
    const collar =
      `M${bx - 14.5} ${by + 40.5}Q${bx} ${by + 45.8} ${bx + 14.5} ${by + 40.5}` +
      `L${bx + 12} ${by + 46.2}Q${bx} ${by + 50.5} ${bx - 12} ${by + 46.2}Z`;
    const talon = (sx: number) =>
      `M${bx + sx * 9.5} ${by + 41}` +
      `C${bx + sx * 20.5} ${by + 39} ${bx + sx * 30.5} ${by + 31} ${bx + sx * 35.5} ${by + 18}` +
      `C${bx + sx * 33} ${by + 27} ${bx + sx * 26} ${by + 37} ${bx + sx * 12} ${by + 46}Z`;
    const cradle = collar + talon(-1) + talon(1);

    // Back skirt & front draped velvet cloth with a rounded crown fold settling over the top of the orb.
    const backSkirt = closed([
      [58, 128],
      [78, 134],
      [84, 162],
      [88, 191.5],
      [61, 193],
    ]);
    const outer = sample(
      [
        [14.5, 194],
        [20, 170],
        [29, 144],
        [39.5, 118],
        [46, 98],
        [51, 82],
        [62, 68],
        [76, 59],
        [91, 56.5],
        [104, 61.5],
      ],
      6,
    );
    const leading = sample(
      [
        [104, 61.5],
        [102.5, 65],
        [95, 79],
        [83, 102],
        [72, 129],
        [64.5, 160],
        [62.5, 194.5],
      ],
      6,
    );
    const hem = sample(
      [
        [62.5, 194.5],
        [54, 196.5],
        [46, 193],
        [35.5, 199.5],
        [25, 194],
        [19.5, 196],
        [14.5, 194],
      ],
      4,
    );
    const cloth = closed([...outer, ...leading.slice(1), ...hem.slice(1)]);

    // Velvet fold ridges and deep shadow valleys (wide value range for plush velvet).
    const frontShade = closed([
      ...leading,
      ...sample(
        [
          [46, 193],
          [50.5, 159],
          [58.5, 124],
          [71, 88],
          [87, 62],
          [102, 62],
        ],
        5,
      ),
    ]);
    const mainTrough = closed([
      ...sample(
        [
          [87, 61],
          [70.5, 86],
          [58, 124],
          [50, 159],
          [46, 193],
        ],
        5,
      ),
      ...sample(
        [
          [38, 199],
          [42.5, 159],
          [51, 123],
          [65, 85],
          [83, 60.5],
        ],
        5,
      ),
    ]);
    const outerTrough = closed([
      ...sample(
        [
          [72, 65],
          [55.5, 90],
          [42, 125],
          [31, 160],
          [25, 194],
        ],
        5,
      ),
      ...sample(
        [
          [20, 195.5],
          [26, 160],
          [37, 125],
          [50.5, 89],
          [67.5, 65],
        ],
        5,
      ),
    ]);
    // Plush rounded fold crest resting directly over the sphere's crown.
    const crownFold =
      "M58 76C68 63 82 57 96 60C90 66 80 71 71 79C64 85 57 95 51 108C50 96 52 84 58 76Z";
    const midSwell = closed([
      ...sample(
        [
          [80, 62],
          [64, 86],
          [50.5, 124],
          [42, 160],
          [37.5, 199],
        ],
        5,
      ),
      ...sample(
        [
          [27, 195],
          [32.5, 160],
          [42.5, 125],
          [56, 89],
          [73, 64],
        ],
        5,
      ),
    ]);
    const outerShade = closed([
      ...outer.slice(0, 38),
      ...sample(
        [
          [62, 72],
          [50, 92],
          [41, 120],
          [27, 158],
          [19, 195],
        ],
        5,
      ),
    ]);
    const castShadow = closed([
      ...leading,
      ...sample(
        [
          [69, 194.5],
          [71.5, 160],
          [79, 129],
          [91, 102],
          [103, 79],
          [111, 63],
        ],
        5,
      ),
    ]);

    // Bold row of small painterly gold fringe dabs along the full draped hem (replaces peg-like corner tassels!).
    const hemFringeDabs =
      "M15 193.5L21 194.6L20 198.2L14 197Z" +
      "M23.5 194L30 196L29 199.4L22.5 197.4Z" +
      "M32.5 196.4L39.5 198.2L38.2 201.6L31.2 199.8Z" +
      "M42 195.4L49 193.2L49.5 197L42.5 199Z" +
      "M52.5 194.2L61.5 193.8L61.5 197.8L52.5 198.2Z";

    // Tapered single bright upper-right reflection mark so more of the orb's edge dissolves softly into the ground.
    const specGlint =
      `M${bx + 21} ${by - 28}C${bx + 29} ${by - 21} ${bx + 34} ${by - 12} ${bx + 34} ${by - 4}` +
      `C${bx + 30} ${by - 10} ${bx + 25} ${by - 18} ${bx + 18} ${by - 24}Z`;
    const bounceArc = arc(bx, by, br - 6.5, 124, 152);
    const mist =
      `M${bx - 4} ${by - 9}C${bx + 9} ${by - 17} ${bx + 21} ${by - 7} ${bx + 30} ${by - 12}` +
      `M${bx - 8} ${by + 8}C${bx + 7} ${by + 1} ${bx + 18} ${by + 16} ${bx + 31} ${by + 7}`;

    const picture =
      // 1. Suit night sky with soft halo behind the glowing orb and subtle lift behind crimson velvet.
      k.sky({
        horizon: 174,
        lift: 0.46,
        glow: { at: [bx + 18, by - 8], r: 96, color: k.suit.bright, strength: 0.58 },
      }) +
      k.soft(
        `<ellipse cx="42" cy="116" rx="48" ry="60" fill="${k.suit.bright}" opacity="0.28"/>`,
        8,
      ) +
      k.glow(bx + 24, by - 12, 42, orbGlow, 0.52) +
      // 2. Dark wooden tabletop with deep cool cast shadow under the cloth & pedestal + cool orb light reflection!
      k.fill(
        tablePlane,
        k.lin(
          [0, tTop],
          [0, tEdge],
          [
            [0, wood.mid],
            [1, wood.deep],
          ],
        ),
      ) +
      k.fill(underTable, k.mix(wood.deep, k.suit.deep, 0.65)) +
      `<ellipse cx="${bx + 28}" cy="${tTop + 7}" rx="64" ry="11" fill="${k.rad(
        [bx + 28, tTop + 7],
        64,
        [
          [0, orbMid, 0.72],
          [0.48, orbGlow, 0.36],
          [1, orbGlow, 0],
        ],
      )}"/>` +
      k.soft(
        `<ellipse cx="38" cy="${tTop + 9}" rx="48" ry="8" fill="${k.mix("#05040A", k.suit.deep, 0.5)}" opacity="0.96"/>`,
        2.5,
      ) +
      k.soft(
        `<ellipse cx="${bx + 2}" cy="${tTop + 10}" rx="34" ry="5.5" fill="${k.suit.deep}" opacity="0.9"/>`,
        2.2,
      ) +
      k.line(`M${bx - 16} ${tEdge}H176`, wood.lit, 1.6, 0.48) +
      // 3. Lifted & enlarged hero subject (stand, crystal ball, draped crimson velvet, painterly gold fringe).
      lift(
        k.fill(backSkirt, velvetDeep.deep) +
          k.fill(stem, k.shaded(brass, [bx + 14, by + 64], [bx - 16, by + 64])) +
          k.clip(
            stem,
            k.fill(`M${bx - 26} ${by + 40}H${bx - 2}V${by + 92}H${bx - 26}Z`, brass.deep, 0.68) +
              k.line(
                `M${bx + 5} ${by + 48}C${bx + 6} ${by + 62} ${bx + 10} ${by + 78} ${bx + 19} ${by + 86}`,
                gold.glint,
                2.2,
                0.85,
              ),
          ) +
          k.fill(
            ball,
            k.rad(
              [bx + 8, by + 2],
              br * 1.08,
              [
                [0, orbMid],
                [0.26, k.mix(glass.lit, k.local.azure, 0.38)],
                [0.58, k.mix(glass.shadow, k.suit.mid, 0.48)],
                [0.86, k.mix(k.local.deepWater, k.suit.dark, 0.62)],
                [1, k.suit.dark],
              ],
              [bx + 14, by - 4],
            ),
          ) +
          k.clip(
            ball,
            k.soft(
              `<ellipse cx="${bx + 14}" cy="${by + 2}" rx="19" ry="20" fill="${orbCore}" opacity="0.45"/>`,
              4.8,
            ) +
              k.soft(k.line(mist, "#FFFFFF", 3.2, 0.58), 2.0) +
              k.soft(k.fill(specGlint, "#FFFFFF", 0.96), 0.7) +
              k.soft(k.line(bounceArc, orbMid, 2.2, 0.72), 0.8) +
              // Cast shadow on the glass under the velvet drape & crown fold.
              k.soft(k.fill(castShadow, k.suit.deep, 0.86), 2.4) +
              k.soft(
                `<ellipse cx="${bx - 4}" cy="${by - 32}" rx="22" ry="12" fill="${k.suit.deep}" opacity="0.65"/>`,
                3.0,
              ),
          ) +
          k.fill(cradle, k.shaded(brass, [bx + 24, by + 30], [bx - 18, by + 46])) +
          k.line(
            `M${bx + 12} ${by + 43}C${bx + 22} ${by + 37} ${bx + 29} ${by + 30} ${bx + 34} ${by + 20}`,
            gold.glint,
            1.5,
            0.9,
          ) +
          // Heavy crimson velvet cloth: widened rounded crown fold, softer broken highlights down the drape (no stiff pink stripe!).
          k.fill(cloth, k.shaded(velvet, [54, 88], [24, 180])) +
          k.clip(
            cloth,
            k.fill(midSwell, velvet.lit, 0.94) +
              k.soft(k.fill(crownFold, k.mix("#EE5B6E", velvet.lit, 0.42), 0.92), 1.8) +
              // Break the lower fold highlight into two softer crimson-lit planes.
              k.soft(
                k.fill("M54 96L64 98L52 146L42 142Z", k.mix("#E8586B", velvet.lit, 0.5), 0.76),
                1.8,
              ) +
              k.soft(
                k.fill("M42 148L50 152L39 195L30 193Z", k.mix("#E8586B", velvet.lit, 0.55), 0.72),
                1.8,
              ) +
              k.soft(k.fill(outerShade, velvetDeep.deep, 0.88), 1.6) +
              k.soft(k.fill(frontShade, velvetDeep.shadow, 0.8), 1.4) +
              k.soft(k.fill(outerTrough, velvetDeep.deep, 0.92), 1.2) +
              k.soft(k.fill(mainTrough, k.mix(velvetDeep.deep, k.suit.deep, 0.4), 0.96), 1.2) +
              k.soft(k.line(line(leading), k.mix(velvet.glint, orbMid, 0.5), 4.2, 0.75), 1.2) +
              k.fill(hemFringeDabs, gold.lit) +
              k.soft(k.fill(hemFringeDabs, gold.glint, 0.55), 0.5),
          ),
      );

    return {
      picture,
      focus: [32, 206],
      salience: lift(
        k.focus(bx + 4, by, 44, 44) +
          k.focus(46, 148, 34, 48, 0.8) +
          k.mark(stem + cradle, 0.68, 2.5) +
          k.mark(hemFringeDabs, 0.82, 2.5),
      ),
      direction:
        k.dir(tableAll, 2) +
        lift(k.dir(ball, -30) + k.dir(stem, 4) + k.dir(cloth, FALL) + k.dir(crownFold, -34)),
      crisp: lift(
        k.mark(line(leading), 1, 1.4) + k.mark(specGlint, 0.9, 0.8) + k.mark(cradle, 0.85),
      ),
    };
  },
};
