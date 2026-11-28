import { circle, crescent, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const DARK = "#0B0910";
const f1 = (v: number) => Math.round(v * 10) / 10;

const ovalPath = (cx: number, cy: number, rx: number, ry: number) => {
  const kx = f1(rx * 0.5523);
  const ky = f1(ry * 0.5523);
  return (
    `M${f1(cx)} ${f1(cy - ry)}` +
    `C${f1(cx + kx)} ${f1(cy - ry)} ${f1(cx + rx)} ${f1(cy - ky)} ${f1(cx + rx)} ${f1(cy)}` +
    `C${f1(cx + rx)} ${f1(cy + ky)} ${f1(cx + kx)} ${f1(cy + ry)} ${f1(cx)} ${f1(cy + ry)}` +
    `C${f1(cx - kx)} ${f1(cy + ry)} ${f1(cx - rx)} ${f1(cy + ky)} ${f1(cx - rx)} ${f1(cy)}` +
    `C${f1(cx - rx)} ${f1(cy - ky)} ${f1(cx - kx)} ${f1(cy - ry)} ${f1(cx)} ${f1(cy - ry)}Z`
  );
};

/** Open arc along an ellipse (degrees, 0 = top, clockwise). */
const ovalArc = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  a0: number,
  a1: number,
  steps = 12,
) => {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const rad = ((a0 + ((a1 - a0) * i) / steps) * Math.PI) / 180;
    pts.push(`${f1(cx + rx * Math.sin(rad))} ${f1(cy - ry * Math.cos(rad))}`);
  }
  return `M${pts.join("L")}`;
};

type FishGeom = {
  readonly silhouette: string;
  readonly dorsalFill: string;
  readonly dorsalStroke: string;
  readonly ventralFill: string;
  readonly ventralStroke: string;
  readonly pectoral: string;
  readonly belly: string;
  readonly gill: string;
  readonly scales: string;
  readonly rays: string;
  readonly dorsalSheen: string;
  readonly eye: readonly [number, number];
};

const makeFishGeom = (arch: "up" | "down"): FishGeom => {
  if (arch === "up") {
    return {
      silhouette:
        "M32 0.5C30.5 -3.2 26.5 -6.8 19 -9.4C8 -12.4 -6 -9 -19.5 1.2" +
        "C-25.5 -3.8 -31.5 -7.8 -36.5 -9.4C-32.5 -3.4 -30.2 0.4 -28 3.6" +
        "C-30.2 6.8 -32.2 11.6 -34.2 16.4C-29 13.4 -24 9.2 -19.2 5.4" +
        "C-3 3 16 8.8 28 4.4C30.8 3.2 32.4 2 32 0.5Z",
      dorsalFill:
        "M12.5 -8.8C5.5 -16.8 -4.5 -17.8 -13.5 -13.2C-9.2 -9.5 -7.5 -5.8 -9.2 -2.6L12.5 -7Z",
      dorsalStroke: "M12.5 -8.8C5.5 -16.8 -4.5 -17.8 -13.5 -13.2C-9.2 -9.5 -7.5 -5.8 -9.2 -2.6",
      ventralFill: "M-4.5 4.2C-7.8 9 -11.8 10.2 -15 9.2C-12 7 -11 5.4 -11 3.8Z",
      ventralStroke: "M-4.5 4.2C-7.8 9 -11.8 10.2 -15 9.2C-12 7 -11 5.4 -11 3.8",
      pectoral: "M15.5 3.6C11.5 11.6 4.8 14.8 -1.2 13.6C3 9.8 5.2 6.2 8.2 4.2Z",
      belly:
        "M-19.5 3.4C-2 0.6 17 4.2 31.2 1.2C27.5 4.8 18 7.6 5.5 6.4C-5 5.4 -13.5 4.6 -19.2 5.4Z",
      gill: "M16.8 -5.4C14.2 -1.2 14.2 2.2 16.6 4.8",
      scales: "M6.5 -4.2Q9.4 -0.2 6.5 3.4M-0.5 -3.4Q2.4 0.2 -0.5 3.4",
      rays: "M-21.5 2.5L-31.5 -5M-21.5 4.4L-30.5 11.8M5.5 -8.8L-2.5 -13.8",
      dorsalSheen: "M26 -3C17 -8.8 3 -9.6 -11.5 -1.4",
      eye: [22.4, -1.8],
    };
  }
  return {
    silhouette:
      "M32 -1C30.5 -4.4 26 -7 18.5 -8.2C7 -9.4 -6.5 -4.8 -19.5 -2.8" +
      "C-25.5 -7.6 -31.5 -11.2 -36.5 -12.4C-32.4 -6.6 -30.2 -3 -28 0.2" +
      "C-30.2 3.4 -32.2 8.2 -34.2 13C-29 10 -24 5.8 -19.2 1.8" +
      "C-3 10.2 17.5 8.2 28.4 2.8C31 1.4 32.4 0.2 32 -1Z",
    dorsalFill: "M12.5 -7.2C5.2 -14.6 -4.2 -14.4 -12.8 -10.4C-8.8 -7.4 -7.2 -5 -8.8 -3L12.5 -5.6Z",
    dorsalStroke: "M12.5 -7.2C5.2 -14.6 -4.2 -14.4 -12.8 -10.4C-8.8 -7.4 -7.2 -5 -8.8 -3",
    ventralFill: "M-4.5 5.4C-7.8 10 -11.8 11 -15 10C-12 7.8 -11 6.2 -11 4.6Z",
    ventralStroke: "M-4.5 5.4C-7.8 10 -11.8 11 -15 10C-12 7.8 -11 6.2 -11 4.6",
    pectoral: "M15.5 3.6C11.5 11.6 4.8 14.8 -1.2 13.6C3 9.8 5.2 6.2 8.2 4.6Z",
    belly:
      "M-19.2 -0.4C-2 6.2 17.5 4.8 31.2 -0.4C27.5 3.6 17.5 8 5 7.4C-5.5 7 -13.5 4.6 -19.2 1.8Z",
    gill: "M16.8 -5.4C14.2 -1.4 14.2 2 16.6 4.6",
    scales: "M6.5 -4Q9.4 0 6.5 4.2M-0.5 -3.4Q2.4 0.4 -0.5 4.2",
    rays: "M-21.5 -1.4L-31.5 -8.8M-21.5 0.5L-30.5 8.4M5.5 -7L-2.5 -11.8",
    dorsalSheen: "M26 -3.4C16.5 -6.8 3 -4.6 -11.5 -2.6",
    eye: [22.4, -2.8],
  };
};

const FISH_UP = makeFishGeom("up");
const FISH_DOWN = makeFishGeom("down");

/** Mirrorglass: a crafted standing oval mirror; a pale fish leaps up and out of the glass while a bright twin dives down and in, trading places. Swap two cards. */
export const mirrorglass: ArtPiece = {
  focus: [26, 198],
  draw: (p) => {
    const cx = 76;
    const cy = 98;
    const floorY = 194;

    const frameMid = p.mix(p.body, p.accent, 0.42);
    const frameDark = p.mix(p.body, DARK, 0.45);
    const fishBackDark = p.mix(p.body, p.accent, 0.42);
    const glassPaper = p.mix(p.body, "#05040A", 0.5);

    const frameOuter = ovalPath(cx, cy, 45, 58);
    const frameChannel = ovalPath(cx, cy, 40.5, 53.5);
    const glass = ovalPath(cx, cy, 36, 49);
    const frameHighlight = `M${cx - 38} ${cy - 20}C${cx - 34} ${cy - 40} ${cx - 18} ${cy - 53} ${cx - 2} ${cy - 55.5}`;

    // Curved pencil strokes wrapping around the oval frame.
    const frameBaseArcs =
      ovalArc(cx, cy, 42.6, 55.6, -172, 16, 18) +
      ovalArc(cx, cy, 39.2, 52.2, -162, 26, 16) +
      ovalArc(cx, cy, 41.2, 54.2, 24, 174, 16) +
      ovalArc(cx, cy, 38.6, 51.6, 36, 166, 14);
    const frameLitArcs =
      ovalArc(cx, cy, 42.8, 55.8, -118, -10, 14) + ovalArc(cx, cy, 39.6, 52.6, -104, -22, 12);
    const frameShadeArcs =
      ovalArc(cx, cy, 42.4, 55.4, 56, 164, 12) + ovalArc(cx, cy, 39.0, 52.0, 74, 154, 10);

    const beadAngles = [-150, -130, -110, -70, -50, -30, 24, 156];
    const beads = beadAngles
      .map((deg) => {
        const rad = (deg * Math.PI) / 180;
        return circle(cx + 40.5 * Math.sin(rad), cy - 53.5 * Math.cos(rad), 1.55);
      })
      .join("");

    const claspW = `M${cx - 45} ${cy}l4.2 -5.2l4.2 5.2l-4.2 5.2Z`;
    const claspE = `M${cx + 45} ${cy}l-4.2 -5.2l-4.2 5.2l4.2 5.2Z`;
    const claspS = `M${cx} ${cy + 58}l-4.8 -4.2l4.8 -4.2l4.8 4.2Z`;

    const crest =
      `M${cx - 16} ${cy - 54.8}` +
      `C${cx - 14} ${cy - 62.5} ${cx - 8.5} ${cy - 65.5} ${cx - 4} ${cy - 63.8}` +
      `C${cx - 1.8} ${cy - 66.8} ${cx + 1.8} ${cy - 66.8} ${cx + 4} ${cy - 63.8}` +
      `C${cx + 8.5} ${cy - 65.5} ${cx + 14} ${cy - 62.5} ${cx + 16} ${cy - 54.8}` +
      `C${cx + 9.5} ${cy - 57.5} ${cx - 9.5} ${cy - 57.5} ${cx - 16} ${cy - 54.8}Z`;
    const crestScrolls =
      `M${cx - 12} ${cy - 57.5}C${cx - 10.8} ${cy - 61.5} ${cx - 7} ${cy - 62} ${cx - 6} ${cy - 59.8}` +
      `M${cx + 12} ${cy - 57.5}C${cx + 10.8} ${cy - 61.5} ${cx + 7} ${cy - 62} ${cx + 6} ${cy - 59.8}`;
    const crestMoon = crescent(cx, cy - 70, 4.4, 1.45);

    const footY = floorY - 0.8;
    const standBody =
      `M${cx - 12.5} ${cy + 55.8}` +
      `C${cx - 10.5} ${cy + 62} ${cx - 7} ${cy + 64.5} ${cx - 6} ${cy + 67}` +
      `C${cx - 8} ${cy + 68} ${cx - 8} ${cy + 70.2} ${cx - 5.6} ${cy + 71.2}` +
      `C${cx - 9} ${cy + 73.8} ${cx - 9} ${cy + 80.2} ${cx - 5.6} ${cy + 82.8}` +
      `C${cx - 8.2} ${cy + 83.8} ${cx - 8.2} ${cy + 85.8} ${cx - 6.6} ${cy + 86.8}` +
      `C${cx - 15.5} ${cy + 87.2} ${cx - 24.8} ${cy + 89.2} ${cx - 30} ${footY - 2.2}` +
      `C${cx - 31} ${footY - 1.4} ${cx - 31} ${footY} ${cx - 29.2} ${footY}` +
      `H${cx - 19}` +
      `C${cx - 14.2} ${footY - 3.4} ${cx - 7.4} ${footY - 4.2} ${cx} ${footY - 4.2}` +
      `C${cx + 7.4} ${footY - 4.2} ${cx + 14.2} ${footY - 3.4} ${cx + 19} ${footY}` +
      `H${cx + 29.2}` +
      `C${cx + 31} ${footY} ${cx + 31} ${footY - 1.4} ${cx + 30} ${footY - 2.2}` +
      `C${cx + 24.8} ${cy + 89.2} ${cx + 15.5} ${cy + 87.2} ${cx + 6.6} ${cy + 86.8}` +
      `C${cx + 8.2} ${cy + 85.8} ${cx + 8.2} ${cy + 83.8} ${cx + 5.6} ${cy + 82.8}` +
      `C${cx + 9} ${cy + 80.2} ${cx + 9} ${cy + 73.8} ${cx + 5.6} ${cy + 71.2}` +
      `C${cx + 8} ${cy + 70.2} ${cx + 8} ${cy + 68} ${cx + 6} ${cy + 67}` +
      `C${cx + 7} ${cy + 64.5} ${cx + 10.5} ${cy + 62} ${cx + 12.5} ${cy + 55.8}Z`;
    const standDetail =
      `M${cx - 5.6} ${cy + 69.1}H${cx + 5.6}` +
      `M${cx - 6} ${cy + 84.8}H${cx + 6}` +
      `M${cx - 3.5} ${cy + 73}C${cx - 5.6} ${cy + 75.4} ${cx - 5.6} ${cy + 78.6} ${cx - 3.5} ${cy + 81}` +
      `M${cx - 17} ${footY - 3.5}C${cx - 10} ${footY - 6.2} ${cx + 10} ${footY - 6.2} ${cx + 17} ${footY - 3.5}`;
    const baseBeads = circle(cx - 24.5, footY - 2.4, 1.45) + circle(cx + 24.5, footY - 2.4, 1.45);
    const floor = `M${cx - 46} ${floorY}H${cx + 46}`;

    // Glass reflection: mostly bare dark paper with clear slanting pale reflection strokes (legible on veil & tide).
    const sheenPrimary =
      `M${cx - 25} ${cy - 36}L${cx - 6} ${cy + 32}` + `M${cx - 18} ${cy - 42}L${cx - 1} ${cy + 20}`;
    const sheenSecondary =
      `M${cx - 31} ${cy - 17}L${cx - 17} ${cy + 35}` +
      `M${cx - 13} ${cy - 34}L${cx + 3} ${cy + 24}` +
      `M${cx - 27} ${cy - 23}L${cx - 13} ${cy + 28}`;

    // Two bright burnished fish showing distinct two-pencil mixing (shaded dorsal back + burnished belly).
    const renderFish = (geom: FishGeom, transform: string, pale: boolean, submerged: boolean) => {
      const outlineWeight = p.tiny ? p.weight("k") * 0.88 : p.weight("m") * 1.12;
      const finWeight = p.tiny ? p.weight("k") * 0.8 : p.weight("m");
      const strokeOp = submerged && !p.tiny ? 0.78 : 1;
      const allFill = geom.dorsalFill + geom.ventralFill + geom.silhouette;
      const bodyAngle = pale ? -8 : 6;

      const bodyFill = p.tiny
        ? pale
          ? p.pencil(allFill, { color: p.light, pressure: 1 })
          : p.pencil(allFill, { color: p.accent, pressure: 1 }) +
            p.pencil(geom.silhouette, { color: p.light, pressure: 0.48 })
        : pale
          ? p.pencil(allFill, {
              color: p.light,
              pressure: submerged ? 0.72 : 0.96,
              angle: bodyAngle,
              over: {
                color: p.accent,
                pressure: submerged ? 0.44 : 0.56,
                angle: bodyAngle - 16,
                fade: { from: [2, -11], to: [4, 4] },
              },
            }) +
            p.pencil(geom.belly, {
              color: "#FFFFFF",
              pressure: submerged ? 0.52 : 0.92,
              angle: bodyAngle + 6,
            }) +
            (submerged
              ? ""
              : p.line(geom.dorsalSheen, {
                  color: "#FFFFFF",
                  weight: 1.5,
                  opacity: 0.9,
                  taper: "both",
                }))
          : p.pencil(allFill, {
              color: p.accent,
              pressure: submerged ? 0.78 : 0.96,
              angle: bodyAngle,
              over: {
                color: fishBackDark,
                pressure: submerged ? 0.42 : 0.52,
                angle: bodyAngle + 18,
                fade: { from: [2, -10], to: [4, 4] },
              },
            }) +
            p.pencil(geom.belly, {
              color: p.light,
              pressure: submerged ? 0.6 : 0.94,
              angle: bodyAngle - 6,
            }) +
            p.line(geom.dorsalSheen, {
              color: p.light,
              weight: p.size === "medium" ? 1.45 : 1.25,
              opacity: submerged ? 0.65 : 0.92,
              taper: "both",
            });

      const pecFill = p.tiny
        ? pale
          ? p.pencil(geom.pectoral, { color: p.light, pressure: 1 })
          : p.pencil(geom.pectoral, { color: p.accent, pressure: 1 })
        : pale
          ? p.pencil(geom.pectoral, {
              color: p.light,
              pressure: submerged ? 0.72 : 0.96,
              angle: -24,
            })
          : p.pencil(geom.pectoral, {
              color: p.accent,
              pressure: submerged ? 0.78 : 0.96,
              angle: 22,
              over: { color: p.light, pressure: 0.36, angle: 6 },
            });

      const detail = p.tiny
        ? ""
        : p.line(geom.gill, {
            color: p.body,
            weight: p.weight("f") * 1.1,
            opacity: submerged ? 0.64 : 0.88,
          }) +
          p.line(geom.scales, {
            color: p.body,
            weight: p.weight("f") * 0.85,
            opacity: submerged ? 0.34 : 0.48,
          }) +
          (submerged
            ? ""
            : p.line(geom.rays, { color: p.body, weight: p.weight("f") * 0.8, opacity: 0.52 }));

      const [ex, ey] = geom.eye;
      const eyeSvg =
        p.dark(circle(ex, ey, p.tiny ? 2.5 : 2.1), p.body) +
        (p.tiny
          ? ""
          : p.pencil(circle(ex + 0.6, ey - 0.6, 0.75), {
              color: "#FFFFFF",
              pressure: submerged ? 0.8 : 1,
            }));

      const tinyHalo = p.tiny
        ? p.line(geom.silhouette, {
            color: DARK,
            weight: f1(outlineWeight + 3.2),
            pressed: false,
          })
        : "";

      return (
        `<g transform="${transform}">` +
        tinyHalo +
        p.dark(allFill, DARK) +
        bodyFill +
        detail +
        p.line(geom.dorsalStroke + geom.ventralStroke, {
          weight: f1(finWeight),
          opacity: strokeOp,
        }) +
        p.line(geom.silhouette, { weight: f1(outlineWeight), opacity: strokeOp }) +
        p.dark(geom.pectoral, DARK) +
        pecFill +
        p.line(geom.pectoral, { weight: f1(finWeight), opacity: strokeOp }) +
        eyeSvg +
        `</g>`
      );
    };

    const fishATransform = `translate(107 74) rotate(-14)`;
    const fishBTransform = `translate(94 121) scale(-1 1) rotate(11)`;

    const bxA = 99;
    const byA = 76;
    const bxB = 101;
    const byB = 120;

    const subClipA = `M0 0H${bxA + 1.4}V${byA - 14}Q${bxA - 4.2} ${byA} ${bxA + 1.4} ${byA + 14}V240H0Z`;
    const airClipA = `M${bxA + 0.8} 0H160V240H${bxA + 0.8}V${byA + 14}Q${bxA - 4.6} ${byA} ${bxA + 0.8} ${byA - 14}Z`;
    const subClipB = `M0 0H${bxB + 1.4}V${byB - 13}Q${bxB - 3.8} ${byB} ${bxB + 1.4} ${byB + 13}V240H0Z`;
    const airClipB = `M${bxB + 0.8} 0H160V240H${bxB + 0.8}V${byB + 13}Q${bxB - 4.2} ${byB} ${bxB + 0.8} ${byB - 13}Z`;

    const rippleA = p.tiny
      ? ""
      : p.line(ovalPath(bxA, byA, 4, 9.8), {
          color: p.light,
          weight: f1(p.weight("m") * 0.85),
          opacity: 0.88,
        });
    const rippleB = p.tiny
      ? ""
      : p.line(ovalPath(bxB, byB, 3.6, 8.6), {
          color: p.light,
          weight: f1(p.weight("m") * 0.85),
          opacity: 0.88,
        });

    const droplets =
      circle(141, 59, 1.45) + circle(146, 65, 1.05) + circle(136, 54, 0.9) + circle(144, 73, 0.85);
    const bubbles = circle(67, 114, 1.3) + circle(71, 107, 1) + circle(66, 100, 0.75);

    const glassClipId = p.id("glass");
    const subClipAId = p.id("subA");
    const airClipAId = p.id("airA");
    const subClipBId = p.id("subB");
    const airClipBId = p.id("airB");

    return (
      `<defs>` +
      `<clipPath id="${glassClipId}"><path d="${glass}"/></clipPath>` +
      `<clipPath id="${subClipAId}"><path d="${subClipA}"/></clipPath>` +
      `<clipPath id="${airClipAId}"><path d="${airClipA}"/></clipPath>` +
      `<clipPath id="${subClipBId}"><path d="${subClipB}"/></clipPath>` +
      `<clipPath id="${airClipBId}"><path d="${airClipB}"/></clipPath>` +
      `</defs>` +
      // Clean dark night sky with hand-placed stars (no blotchy corner scumbles).
      p.stars(
        starField([
          [18, 30, 1.3],
          [142, 28, 2.2],
          [16, 126, 1.1],
          [22, 174, 1.2],
          [144, 170, 1.3],
        ]),
      ) +
      p.pencil(
        star4(-14, 92, 3, 0.24) +
          star4(174, 96, 3, 0.24) +
          star4(-12, 140, 2, 0.28) +
          star4(172, 144, 2, 0.28),
        { color: p.light, pressure: 0.72 },
      ) +
      // Floor line and soft scumbled cast shadow.
      p.line(floor, { weight: f1(p.tiny ? 2.4 : p.weight("m") * 0.95), opacity: 0.88 }) +
      p.scumble(cx, floorY + 0.5, 30, 2.5, { color: "#05040A", pressure: 0.76, angle: 2 }) +
      // Turned stand.
      p.dark(standBody, frameDark) +
      p.pencil(standBody, {
        color: frameMid,
        pressure: 0.64,
        angle: 86,
        over: {
          color: p.light,
          pressure: 0.3,
          angle: 82,
          fade: { from: [cx - 18, cy + 75], to: [cx + 8, cy + 75] },
        },
      }) +
      p.k(standBody) +
      p.lf(standDetail) +
      (p.tiny ? "" : p.pencil(baseBeads, { color: p.light, pressure: 0.88 })) +
      // Top crest & upright crescent finial.
      p.dark(crest, frameDark) +
      p.pencil(crest, {
        color: frameMid,
        pressure: 0.66,
        angle: 4,
        over: { color: p.light, pressure: 0.32, angle: -10, fade: { top: 6 } },
      }) +
      p.k(crest) +
      p.lf(crestScrolls) +
      `<g transform="rotate(-90 ${cx} ${cy - 70})">` +
      p.line(crestMoon, { color: DARK, weight: p.tiny ? 3.8 : 1.9, pressed: false }) +
      p.pencil(crestMoon, { color: p.light, pressure: 0.96, angle: 0 }) +
      `</g>` +
      // Oval mirror frame in curved strokes wrapping around its oval.
      p.dark(frameOuter, frameDark) +
      (p.tiny
        ? p.pencil(frameOuter, { color: frameMid, pressure: 0.52 })
        : p.line(frameBaseArcs, {
            color: frameMid,
            weight: p.size === "medium" ? 4.4 : 3.6,
            opacity: 0.78,
            taper: "both",
          }) +
          p.line(frameLitArcs, {
            color: p.light,
            weight: p.size === "medium" ? 2.2 : 1.8,
            opacity: 0.56,
            taper: "both",
          }) +
          p.line(frameShadeArcs, {
            color: DARK,
            weight: p.size === "medium" ? 2.6 : 2.1,
            opacity: 0.56,
            taper: "both",
          })) +
      p.k(frameOuter) +
      p.m(frameChannel) +
      p.lf(frameHighlight) +
      (p.tiny
        ? ""
        : p.pencil(beads, { color: p.light, pressure: 0.78 }) +
          p.dark(claspW + claspE + claspS, frameDark) +
          p.pencil(claspW + claspE + claspS, { color: p.light, pressure: 0.9 }) +
          p.f(claspW + claspE + claspS)) +
      // Mirror glass: mostly bare dark paper with clear slanting pale reflection strokes.
      p.dark(glass, glassPaper) +
      `<g clip-path="url(#${glassClipId})">` +
      (p.tiny
        ? p.glow(cx + 2, cy, 38, 0.42, p.accent)
        : p.scumble(cx - 2, cy - 4, 24, 30, { color: p.accent, pressure: 0.2, angle: 74 })) +
      `<g clip-path="url(#${subClipAId})">${renderFish(FISH_UP, fishATransform, true, true)}</g>` +
      `<g clip-path="url(#${subClipBId})">${renderFish(FISH_DOWN, fishBTransform, false, true)}</g>` +
      (p.tiny
        ? p.line(sheenPrimary, { color: p.light, weight: 2.0, opacity: 0.3 })
        : p.line(sheenSecondary, {
            color: p.light,
            weight: p.size === "medium" ? 2.2 : 1.75,
            opacity: 0.38,
            taper: "both",
          }) +
          p.line(sheenPrimary, {
            color: p.light,
            weight: p.size === "medium" ? 1.65 : 1.3,
            opacity: 0.78,
            taper: "both",
          })) +
      p.stars(bubbles) +
      rippleA +
      rippleB +
      `</g>` +
      p.m(glass) +
      `<g clip-path="url(#${airClipAId})">${renderFish(FISH_UP, fishATransform, true, false)}</g>` +
      `<g clip-path="url(#${airClipBId})">${renderFish(FISH_DOWN, fishBTransform, false, false)}</g>` +
      (p.tiny ? "" : p.pencil(droplets, { color: p.light, pressure: 0.94 }))
    );
  },
  reference: (k) => {
    const cx = 80;
    const cy = 104;
    const floorY = 192;
    const vx0 = k.view.x;
    const vx1 = k.view.x + k.view.w;
    const isVeil = k.scheme.pattern === "veil";

    // True rich antique gilt gold (deep ochre-bronze shadow, warm gold mid, hot specular glint) — never beige plastic!
    const giltHot = "#FFF6CC";
    const giltLit = "#F2C652";
    const giltMid = "#C88C24";
    const giltShadow = k.mix("#683F12", k.suit.deep, 0.42);
    const giltDeep = k.mix("#381E0A", k.suit.deep, 0.58);
    const floorWood = k.tone(k.local.darkWood);
    // Suit-harmonized pale water-light (violet-blue tint on Veil, pale aqua-teal on Tide).
    const waterCenter = isVeil ? "#E6ECFC" : "#E4F8FA";
    const waterMid = isVeil ? "#8FB4DC" : "#8ED0DF";
    const waterEdge = isVeil ? "#485898" : "#3E89A6";
    const waterDeep = isVeil
      ? k.mix("#262258", k.suit.deep, 0.4)
      : k.mix("#184C68", k.suit.deep, 0.35);

    const frameOuter = ovalPath(cx, cy, 46, 57);
    const frameInner = ovalPath(cx, cy, 38.5, 49.5);
    const glass = ovalPath(cx, cy, 37, 48);

    const crest =
      `M${cx - 18} ${cy - 53.5}` +
      `C${cx - 15} ${cy - 62} ${cx - 8.5} ${cy - 65} ${cx - 4.2} ${cy - 63}` +
      `C${cx - 1.8} ${cy - 66.5} ${cx + 1.8} ${cy - 66.5} ${cx + 4.2} ${cy - 63}` +
      `C${cx + 8.5} ${cy - 65} ${cx + 15} ${cy - 62} ${cx + 18} ${cy - 53.5}` +
      `C${cx + 10.5} ${cy - 56.5} ${cx - 10.5} ${cy - 56.5} ${cx - 18} ${cy - 53.5}Z`;
    const crestMoon = crescent(cx, cy - 69.5, 4.4, 1.48);

    const footY = floorY + 2;
    const standBody =
      `M${cx - 13.5} ${cy + 53}` +
      `C${cx - 11} ${cy + 60} ${cx - 7} ${cy + 63} ${cx - 6.2} ${cy + 66}` +
      `C${cx - 8.8} ${cy + 67.5} ${cx - 8.8} ${cy + 70} ${cx - 5.8} ${cy + 71}` +
      `C${cx - 9.5} ${cy + 74} ${cx - 9.5} ${cy + 80} ${cx - 5.8} ${cy + 83}` +
      `C${cx - 15.5} ${cy + 83.5} ${cx - 26} ${cy + 86} ${cx - 32} ${footY - 2.2}` +
      `C${cx - 33} ${footY - 1.1} ${cx - 33} ${footY} ${cx - 30.5} ${footY}` +
      `H${cx - 19.5}` +
      `C${cx - 14.5} ${footY - 3.5} ${cx - 7.5} ${footY - 4.5} ${cx} ${footY - 4.5}` +
      `C${cx + 7.5} ${footY - 4.5} ${cx + 14.5} ${footY - 3.5} ${cx + 19.5} ${footY}` +
      `H${cx + 30.5}` +
      `C${cx + 33} ${footY} ${cx + 33} ${footY - 1.1} ${cx + 32} ${footY - 2.2}` +
      `C${cx + 26} ${cy + 86} ${cx + 15.5} ${cy + 83.5} ${cx + 5.8} ${cy + 83}` +
      `C${cx + 9.5} ${cy + 80} ${cx + 9.5} ${cy + 74} ${cx + 5.8} ${cy + 71}` +
      `C${cx + 8.8} ${cy + 70} ${cx + 8.8} ${cy + 67.5} ${cx + 6.2} ${cy + 66}` +
      `C${cx + 7} ${cy + 63} ${cx + 11} ${cy + 60} ${cx + 13.5} ${cy + 53}Z`;

    const floorD = `M${vx0} ${floorY - 6}H${vx1}V244H${vx0}Z`;
    const wainscotD = `M${vx0} 144H${vx1}V${floorY - 6}H${vx0}Z`;

    // Asymmetric swimming poses (breaking paired mirrored profiles: upper fish arches higher, lower fish turns deeper away).
    const fishWarmWrap = (svg: string) =>
      `<g transform="translate(${cx + 3} ${cy - 17}) rotate(-18) scale(0.95)">${svg}</g>`;
    const fishCoolWrap = (svg: string) =>
      `<g transform="translate(${cx - 4} ${cy + 20}) scale(-0.88 0.84) rotate(-4)">${svg}</g>`;

    // Painterly 3-value modelled fish (lit top/shoulder, rich mid-tone, suit-tinted belly shadow; never flat vector fills).
    const drawPaintedFish = (geom: FishGeom, variant: "warm" | "cool") => {
      const litBack = variant === "warm" ? "#FFE684" : "#F0FAFF";
      const midBody = variant === "warm" ? "#F48A20" : "#6FA2D2";
      const deepTone = variant === "warm" ? "#B43C10" : "#224B80";
      const shadowBelly =
        variant === "warm"
          ? k.mix("#8E3416", k.suit.dark, 0.45)
          : k.mix("#2A4B78", k.suit.dark, 0.48);
      const finBase = variant === "warm" ? "#CC4E14" : "#306298";
      const finTip = variant === "warm" ? "#FFCC60" : "#B8DCF6";
      const [ex, ey] = geom.eye;

      return (
        k.fill(
          geom.dorsalFill,
          k.lin(
            [0, -17],
            [0, -4],
            [
              [0, finTip],
              [0.5, finBase],
              [1, deepTone],
            ],
          ),
        ) +
        k.fill(geom.ventralFill, shadowBelly, 0.88) +
        // 3-value rounded body shading (lit upper back turning to suit-tinted belly shadow).
        k.fill(
          geom.silhouette,
          k.lin(
            [6, -11],
            [-4, 10],
            [
              [0, litBack],
              [0.32, midBody],
              [0.72, deepTone],
              [1, shadowBelly],
            ],
          ),
        ) +
        k.clip(
          geom.silhouette,
          // Soft mottled brushwork variation along the back & tail, plus belly shadow.
          k.soft(
            `<ellipse cx="8" cy="-4" rx="14" ry="5" fill="${litBack}" opacity="0.65"/>` +
              `<ellipse cx="-16" cy="4" rx="14" ry="7" fill="${variant === "cool" ? waterMid : deepTone}" opacity="${variant === "cool" ? 0.55 : 0.42}"/>`,
            2.2,
          ) +
            k.soft(k.fill(geom.belly, shadowBelly, 0.56), 1.4) +
            k.line(geom.gill, deepTone, 1.2, variant === "cool" ? 0.36 : 0.62),
        ) +
        k.fill(
          geom.pectoral,
          k.lin(
            [14, 3],
            [0, 14],
            [
              [0, finBase],
              [0.65, midBody],
              [1, finTip],
            ],
          ),
        ) +
        // Single small dark painterly stroke for the eye (no crisp cartoon dot-with-highlight).
        k.line(
          `M${f1(ex - 0.8)} ${f1(ey + 0.3)}L${f1(ex + 1.1)} ${f1(ey - 0.5)}`,
          "#141824",
          1.7,
          0.88,
        )
      );
    };

    const waterLightShafts =
      `M${cx - 24} ${cy - 36}L${cx - 6} ${cy + 34}` + `M${cx - 12} ${cy - 44}L${cx + 8} ${cy + 28}`;

    const specks = k.fill(
      circle(cx - 21, cy - 2, 1.2) + circle(cx + 21, cy + 9, 1.1) + circle(cx + 15, cy + 17, 1.0),
      "#F0FCFF",
    );

    const picture =
      // 1. Deep dark room in the suit's hues so the luminous glass glows strongly.
      k.sky({
        horizon: 146,
        lift: 0.16,
        patches: 10,
        glow: { at: [cx, cy], r: 80, color: k.suit.mid, strength: 0.36 },
      }) +
      k.fill(
        wainscotD,
        k.lin(
          [0, 144],
          [0, floorY - 6],
          [
            [0, k.mix(k.suit.dark, floorWood.deep, 0.35)],
            [1, k.suit.deep],
          ],
        ),
      ) +
      k.line(`M${vx0} 144H${vx1}`, k.suit.mid, 2.0, 0.34) +
      // Dark wooden floorboards with strong cast shadow & pale water-light mirror reflection pool.
      k.fill(
        floorD,
        k.lin(
          [0, floorY - 6],
          [0, 244],
          [
            [0, floorWood.shadow],
            [0.4, floorWood.deep],
            [1, k.suit.deep],
          ],
        ),
      ) +
      `<ellipse cx="${cx}" cy="${floorY + 12}" rx="68" ry="15" fill="${k.rad(
        [cx, floorY + 12],
        68,
        [
          [0, waterMid, 0.44],
          [0.55, waterEdge, 0.2],
          [1, waterEdge, 0],
        ],
      )}"/>` +
      k.soft(
        `<ellipse cx="${cx + 4}" cy="${footY + 1}" rx="40" ry="6.5" fill="${k.suit.deep}" opacity="0.96"/>`,
        2.2,
      ) +
      // 2. Turned antique gilt stand and carved crest with deep ochre shadows & hot gold highlights.
      k.fill(
        standBody,
        k.lin(
          [cx - 28, cy + 68],
          [cx + 28, cy + 76],
          [
            [0, giltHot],
            [0.24, giltLit],
            [0.56, giltMid],
            [0.82, giltShadow],
            [1, giltDeep],
          ],
        ),
      ) +
      k.fill(
        crest,
        k.lin(
          [cx - 14, cy - 65],
          [cx + 15, cy - 53],
          [
            [0, giltHot],
            [0.35, giltLit],
            [0.72, giltMid],
            [1, giltShadow],
          ],
        ),
      ) +
      `<g transform="rotate(-90 ${cx} ${cy - 69.5})">` +
      k.fill(
        crestMoon,
        k.lin(
          [cx - 4, cy - 71.5],
          [cx + 4, cy - 67.5],
          [
            [0, giltHot],
            [0.55, giltLit],
            [1, giltShadow],
          ],
        ),
      ) +
      `</g>` +
      // 3. Ornate oval antique gilt frame: rich ochre-brown shadows on right/bottom, warm gold mid, two crisp hot specular highlights on lit left bevel!
      k.fill(
        frameOuter,
        k.lin(
          [cx - 44, cy - 46],
          [cx + 38, cy + 44],
          [
            [0, giltHot],
            [0.2, giltLit],
            [0.46, giltMid],
            [0.72, giltShadow],
            [1, giltDeep],
          ],
        ),
      ) +
      k.line(ovalArc(cx, cy, 43.2, 54.2, -118, -42, 14), giltHot, 2.8, 0.96) +
      k.line(ovalArc(cx, cy, 43.2, 54.2, -162, -134, 8), giltLit, 2.0, 0.78) +
      // Dark inner bezel carrying reflected suit hue so the gilt frame belongs to the dark room.
      k.fill(frameInner, k.mix(giltDeep, k.suit.mid, 0.38)) +
      k.line(ovalArc(cx, cy, 39.2, 50.2, 42, 152, 14), k.suit.bright, 1.8, 0.45) +
      // 4. Suit-harmonized luminous pale water-light glass with two painterly modelled fish inside.
      k.glow(cx, cy, 50, waterMid, 0.28) +
      k.fill(
        glass,
        k.rad(
          [cx, cy],
          52,
          [
            [0, waterCenter],
            [0.42, waterMid],
            [0.76, waterEdge],
            [1, waterDeep],
          ],
          [cx - 8, cy - 14],
        ),
      ) +
      k.clip(
        glass,
        k.soft(k.line(waterLightShafts, "#FFFFFF", 7.0, 0.28), 2.8) +
          k.soft(
            `<ellipse cx="${cx}" cy="${cy + 34}" rx="34" ry="15" fill="${waterDeep}" opacity="0.56"/>`,
            5,
          ) +
          fishWarmWrap(drawPaintedFish(FISH_UP, "warm")) +
          fishCoolWrap(drawPaintedFish(FISH_DOWN, "cool")) +
          // One bold sweeping pale diagonal glass reflection crossing the glass & upper dorsal fin so both fish sit clearly behind glass!
          k.soft(
            `<path d="M${cx - 38} ${cy - 8}L${cx + 8} ${cy - 48}L${cx + 18} ${cy - 36}L${cx - 28} ${cy + 8}Z" fill="#FFFFFF" opacity="0.42"/>`,
            1.4,
          ) +
          k.line(`M${cx - 30} ${cy + 4}L${cx + 12} ${cy - 38}`, "#FFFFFF", 2.2, 0.36),
      ) +
      k.line(ovalArc(cx, cy, 39.6, 50.6, -124, -22, 16), giltHot, 2.0, 0.88);

    return {
      picture,
      salience:
        k.focus(cx, cy, 40, 50) +
        k.mark(frameOuter, 0.72, 2.5) +
        k.mark(crest + standBody, 0.66, 2) +
        k.mark(crestMoon, 0.75, 2),
      direction:
        k.dir(floorD, 1) +
        k.dir(wainscotD, 0, 0.65) +
        k.around(cx, cy, 48, 59) +
        k.dir(glass, -54, 0.52) +
        k.dir(standBody, 90) +
        // Stroke flow along each fish's curved spine & flowing fins so they paint organically, not as flat vector shapes.
        fishWarmWrap(
          k.flow(
            [
              [-32, 4],
              [-14, 2],
              [6, -3],
              [28, 0],
            ],
            14,
            0.9,
          ),
        ) +
        fishCoolWrap(
          k.flow(
            [
              [-32, 0],
              [-12, -1],
              [8, 1],
              [28, -1],
            ],
            14,
            0.9,
          ),
        ),
      // Keep fish edges painterly (crisp only on inner mirror glass bezel & fish heads, not sticker outlines).
      crisp:
        fishWarmWrap(k.mark(circle(21, -1.5, 9), 0.75)) +
        fishCoolWrap(k.mark(circle(21, -2.2, 9), 0.75)) +
        k.mark(glass, 0.9) +
        k.mark(frameOuter, 0.78),
      specks,
    };
  },
};
