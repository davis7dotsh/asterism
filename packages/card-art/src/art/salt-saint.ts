import { circle, type Pt, rays, sample, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

/** Poured salt: brightest white in the piece, kept for the drawn ring and the falling flecks. */
const SALT = "#F8FCFC";
const SALT_PURE = "#FFFFFF";
const SALT_GLOW = "#C4E4F8";
/** Inner white robe built from pale strokes down the folds with violet shadow pencil in creases. */
const ROBE_LIT = "#F3F8FD";
const ROBE = "#CAD7E6";
const VIOLET_SHADE = "#4D4084";
/** Outer veil and mantle: deep midnight-violet, leaving bare dark paper in the deepest folds. */
const MANTLE = "#282262";
const MANTLE_LIT = "#3B3388";
const MANTLE_DEEP = "#0D0A24";
const MANTLE_FOLD = "#7D84CE";
/** Sculpted face-veil, gripping hand, and carved bone vessel. */
const VEIL_RIM = "#F2F7FC";
const VEIL_LIT = "#D7E2EE";
const VEIL_MID = "#94A3BE";
const SKIN = "#E5D8BF";
const SKIN_SHADE = "#AD9C7F";
const BONE = "#ECDAB7";
const BONE_SHADE = "#967E58";
const INK = "#0C0A1E";
const DRAPE = 86;

const f1 = (v: number) => Math.round(v * 10) / 10;
const line = (pts: ReadonlyArray<Pt>) => "M" + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L");
const back = (pts: ReadonlyArray<Pt>) =>
  [...pts]
    .reverse()
    .map(([x, y]) => `${f1(x)} ${f1(y)}`)
    .join("L");

const cArc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const r0 = (a0 * Math.PI) / 180;
  const r1 = (a1 * Math.PI) / 180;
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  return `M${f1(cx + r * Math.cos(r0))} ${f1(cy + r * Math.sin(r0))}A${f1(r)} ${f1(r)} 0 ${large} 1 ${f1(cx + r * Math.cos(r1))} ${f1(cy + r * Math.sin(r1))}`;
};

/**
 * The Salt Saint: white-robed figure built from pale strokes down the folds with violet shadow pencil
 * in the creases and dark paper left in the deepest folds, pouring sparse salt flecks to close a drawn ring.
 */
export const saltSaint: ArtPiece = {
  focus: [10, 188],
  draw: (p) => {
    const edge = (d: string) =>
      p.line(d, { color: p.ink, weight: p.tiny ? 3.0 : p.weight("m") * 0.85 });

    // --- Nimbus: ray-only gold crown with soft curved arcs (no cross-hatched maze behind rays!).
    const [hx, hy] = [88, 46];
    const nimbusArcs =
      cArc(hx, hy, 24.5, -155, -20) + cArc(hx, hy, 25.5, 15, 130) + cArc(hx, hy, 31.5, -130, 30);
    const nimbus = p.tiny
      ? p.glow(hx, hy, 42, 0.72) +
        p.line(rays(hx, hy, 12, 20.5, 28.5, 15), { color: p.accent, weight: 2.2, opacity: 0.95 })
      : p.line(nimbusArcs, { color: p.light, weight: 1.0, opacity: 0.34, taper: "both" }) +
        p.line(rays(hx, hy, 24, 20.5, 28.5, 7.5), {
          color: p.accent,
          weight: p.size === "medium" ? 1.3 : 1.05,
          taper: "end",
        });

    // --- Bare dark-paper floor (no p.dark diagonal ochre hatch!) and hand-drawn salt ring.
    const [rcx, rcy, rx, ry] = [80, 170, 55, 10.5];
    const at = (deg: number): Pt => [
      rcx + rx * Math.cos((deg * Math.PI) / 180),
      rcy + ry * Math.sin((deg * Math.PI) / 180),
    ];
    const ringArc = (a0: number, a1: number, steps = 30) =>
      line(Array.from({ length: steps + 1 }, (_, i) => at(a0 + ((a1 - a0) * i) / steps)));

    const footShadow = "M62 170.8H116M68 172.8H108M58 169.4H92";
    const ground =
      (p.tiny
        ? ""
        : p.line("M-20 158Q80 152 180 158", { color: "#2D295E", weight: "f", opacity: 0.44 }) +
          p.scumble(rcx, rcy, rx * 0.85, ry * 0.9, {
            color: SALT_GLOW,
            pressure: 0.14,
            angle: 2,
          })) +
      p.line(footShadow, { color: "#04030E", weight: 2.0, opacity: 0.65, pressed: false });

    // Hand-drawn salt ring: soft cool under-stroke + firm uneven white pencil circle.
    const ringStroke = (d: string, front: boolean) =>
      p.line(d, {
        color: SALT_GLOW,
        weight: p.tiny ? 5.0 : front ? 3.4 : 2.6,
        opacity: front ? 0.34 : 0.22,
        pressed: false,
      }) +
      p.line(d, {
        color: front ? SALT_PURE : SALT,
        weight: p.tiny ? 2.8 : front ? 2.1 : 1.55,
        opacity: front ? 0.98 : 0.88,
        restate: front,
      });

    const openTipD = ringArc(165, 177, 8);
    const openTip =
      p.line(openTipD, {
        color: SALT,
        weight: p.tiny ? 2.1 : 1.35,
        opacity: 0.8,
        taper: "start",
      }) +
      (p.tiny
        ? ""
        : p.pencil(circle(...at(162), 0.75) + circle(...at(159.5), 0.5), {
            color: SALT,
            pressure: 0.9,
          }));

    const glints = (specs: ReadonlyArray<readonly [number, number]>) =>
      p.tiny
        ? ""
        : p.pencil(
            specs
              .map(([deg, r]) => {
                const [x, y] = at(deg);
                return star4(x, y, r, 0.22);
              })
              .join(""),
            { color: SALT_PURE, pressure: 1 },
          );

    // --- The veiled figure: tall, slender left-facing profile standing squarely inside the ring.
    const robe =
      "M81 70C75 73 71 79 69.5 87L66.5 107C64 128 61 150 57 169Q81 173 106 169L100 94C98 83 94 75 88 71Z";
    const robeLit =
      "M81 70C75 73 71 79 69.5 87L66.5 107C64 128 61 150 57 169Q65 171 73.5 171C73.5 148 75 126 76.8 108C77.8 95 79.5 82 81 70Z";
    const robeShadow =
      "M88 71C94 75 98 83 100 94L106 169Q98 170.6 90.5 170.4C89.5 146 88 123 86.5 106C87.5 91 88.5 80 88 71Z";
    const robeFolds =
      "M72.5 106C71.2 126 68.8 146 66.6 165.4" +
      "M81.5 105C81.8 126 81.3 146 80.4 166.4" +
      "M90 108C91.6 128 93.2 147 94.4 165.6";
    const robeFoldLit =
      "M65.8 112C64.2 130 61.8 148 59.8 164.5" + "M74.2 108C73.0 127 70.6 146 68.5 165";
    const robeHemTrim = "M58.6 164.8Q81 168.4 104.6 164.8";

    const mantle =
      "M76.6 36.4C80 28.8 89.2 27.4 96 31.4C102 35 103.4 42.4 102.4 50.6C101.6 58 100.8 64 102.8 71.5C108 88 113 121 118 150C119.4 158 120.5 163.8 121.5 168.6Q111 171.4 99.5 169.4C98 142 96.4 112 94.8 91C93.8 81 91 75.5 87.2 72L87.4 62.2C89 56.6 89.4 50.6 88.6 45.2C87.6 39.8 83.2 36 76.6 36.4Z";
    const mantleLitBand =
      "M88.6 45.2C89.4 50.6 89 56.6 87.4 62.2L87.2 72C91 75.5 93.8 81 94.8 91C96.4 112 98 142 99.5 169.4Q104.5 170.2 108.8 170C106.6 142 103.5 111 100.4 86C98.2 71 97.6 56 98.4 41C95.4 35.2 89.8 33.2 84.8 34.6C87.2 37.2 88.2 40.8 88.6 45.2Z";
    const mantleFolds =
      "M97.4 52C96.8 72 99.4 97 104.4 128C106.6 142 108.6 156 110 169" +
      "M100.6 70C104.6 93 109 122 113.4 148C114.8 156 116 163 116.8 168.8";
    const mantleTrim =
      "M76.6 36.4C83.2 36 87.6 39.8 88.6 45.2C89.4 50.6 89 56.6 87.4 62.2L87.2 72C91 75.5 93.8 81 94.8 91C96.4 112 98 142 99.5 169.4";
    const mantleStuds = [
      [95.4, 103],
      [96.8, 126],
      [98.2, 149],
    ]
      .map(([x, y]) => star4(x!, y!, 2, 0.3))
      .join("");

    const faceVeil =
      "M76.6 36.4C75.4 38.8 74.8 41.4 74.8 43.4C74.6 44.6 74.0 45.6 73.2 47.0C72.2 48.4 71.1 49.6 71.2 50.6C71.3 51.4 72.3 52.0 73.0 52.8C72.8 54.2 73.1 55.6 73.9 56.6C74.2 57.4 74.0 58.4 74.0 59.8C74.2 63.2 74.8 67.2 75.4 71.6C79.4 73.2 83.8 73.2 87.4 71.8L87.6 62.2C89 56.6 89.4 50.6 88.6 45.2C87.6 39.8 83.2 36 76.6 36.4Z";
    const faceVeilLit =
      "M76.6 36.4C75.4 38.8 74.8 41.4 74.8 43.4C74.6 44.6 74.0 45.6 73.2 47.0C72.2 48.4 71.1 49.6 71.2 50.6C71.3 51.4 72.3 52.0 73.0 52.8C72.8 54.2 73.1 55.6 73.9 56.6C74.2 57.4 74.0 58.4 74.0 59.8C74.2 63.2 74.8 67.2 75.4 71.6C76.8 72.1 78.2 72.4 79.6 72.4C78.4 64.8 78.0 58.2 78.4 52.0C78.8 46.2 78.4 40.4 76.6 36.4Z";
    const faceVeilShade =
      "M80.4 40.6C82.4 47.2 82.6 55.8 80.6 64.0L80.2 72.5C82.8 72.6 85.4 72.4 87.4 71.8L87.6 62.2C89 56.6 89.4 50.6 88.6 45.2C87.8 41.4 84.4 39.2 80.4 40.6Z";
    const faceVeilRim =
      "M76.2 37.8C75.2 40.2 74.8 42.4 74.8 44.0C74.2 46.2 72.4 48.4 71.8 50.4C72.2 51.6 73.4 52.6 73.6 54.6C74.4 58.8 75.2 64.4 75.8 70.6";
    const faceVeilFold = "M79.2 40.8C79.4 50.0 79.8 60.8 80.6 72.0";
    const browFillet = "M75.0 40.4C79.4 39.4 84.4 41.2 88.6 45.6";

    const sleeve =
      "M86.2 72C91.0 77.6 91.4 87.2 87.0 95.0C82.2 102.6 73.8 106.8 65.4 107.6C62.2 107.8 60.6 105.4 60.8 101.6C61.0 98.0 60.2 94.6 59.0 91.8L60.4 83.2C66.2 82.8 72.4 82.0 78.0 80.6C81.2 79.6 83.0 76.0 82.6 72.5Z";
    const sleeveTopLit = "M61.5 84.6C67.4 84.2 73.4 83.2 79.2 81.2C82.4 80.0 84.0 77.2 84.4 74.0";
    const sleeveElbowCrease = "M87.4 88.2C83.8 96.4 76.4 102.0 65.2 104.8";
    const cuffD = "M60.4 83.0Q58.6 87.4 59.0 91.9";

    // --- Carved bone pouring vessel.
    const hornPts = sample(
      [
        [58.4, 83.0],
        [51.2, 86.2],
        [44.4, 91.0],
        [39.8, 97.6],
      ],
      6,
    );
    const hornSide = (s: number) =>
      hornPts.map(([x, y], i): Pt => {
        const a = hornPts[Math.max(0, i - 1)]!;
        const b = hornPts[Math.min(hornPts.length - 1, i + 1)]!;
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const t = i / (hornPts.length - 1);
        const w = 1.9 + 2.8 * t + 4.3 * t * t;
        return [x - ((b[1] - a[1]) / l) * w * s, y + ((b[0] - a[0]) / l) * w * s];
      });
    const hl = hornSide(1);
    const hr = hornSide(-1);
    const horn = `${line(hl)}L${back(hr)}Z`;
    const hornShade = `${line(hr)}L${back(hornPts)}Z`;
    const hornBand = (() => {
      const idx = 13;
      const [a, b] = [hl[idx]!, hr[idx]!];
      const [mx, my] = [(a[0] + b[0]) / 2 + 1.8, (a[1] + b[1]) / 2 + 1.8];
      return `M${f1(a[0])} ${f1(a[1])}Q${f1(mx)} ${f1(my)} ${f1(b[0])} ${f1(b[1])}`;
    })();
    const [ml, mr] = [hl[hl.length - 1]!, hr[hr.length - 1]!];
    const mouth = { x: (ml[0] + mr[0]) / 2, y: (ml[1] + mr[1]) / 2 };
    const mouthR = Math.hypot(mr[0] - ml[0], mr[1] - ml[1]) / 2;
    const mouthDeg = (Math.atan2(mr[1] - ml[1], mr[0] - ml[0]) * 180) / Math.PI;
    const mouthD = `M${f1(ml[0])} ${f1(ml[1])}A${f1(mouthR)} 3.6 ${f1(mouthDeg)} 0 0 ${f1(mr[0])} ${f1(mr[1])}A${f1(mouthR)} 3.6 ${f1(mouthDeg)} 0 0 ${f1(ml[0])} ${f1(ml[1])}Z`;
    const hornSalt = `M${f1(mr[0] - 0.6)} ${f1(mr[1] - 0.2)}Q${f1(mouth.x + 0.6)} ${f1(mouth.y + 0.4)} ${f1(ml[0] + 1.4)} ${f1(ml[1] + 0.4)}Q${f1(mouth.x - 1.2)} ${f1(mouth.y + 4.4)} ${f1(mr[0] - 0.6)} ${f1(mr[1] - 0.2)}Z`;

    // --- Pouring hand.
    const handUnder = "M59.2 88.2C56.2 91.4 53.0 93.4 50.0 92.8L51.0 89.0L58.8 86.6Z";
    const handGrip =
      "M60.2 83.4" +
      "C57.0 81.2 52.8 80.8 49.8 82.4" +
      "C47.4 83.6 46.4 85.6 46.8 87.4" +
      "C47.2 88.9 49.0 89.6 51.0 88.9" +
      "C50.6 90.2 51.4 91.6 53.2 91.8" +
      "C55.6 92.0 57.8 91.2 59.4 89.8Z";
    const handShade =
      "M47.0 87.4C47.6 88.9 49.2 89.6 51.0 88.9C50.6 90.2 51.4 91.6 53.2 91.8C55.6 92.0 57.8 91.2 59.4 89.8L59.8 87.2C57.0 89.0 53.8 89.4 51.2 87.8C49.4 86.8 47.8 86.6 47.0 87.4Z";
    const fingerCreases =
      "M49.0 85.0C50.8 85.8 52.6 86.0 54.4 85.6" + "M50.8 88.8C52.8 89.2 54.8 89.0 56.6 88.0";

    // --- Falling salt: 3-4 tapering vertical pencil strokes breaking early into sparse flecks!
    const pourAngle = 138;
    const [gx, gy] = at(pourAngle);
    const sx0 = mouth.x - 0.2;
    const sy0 = mouth.y + 3.8;
    const midY = sy0 + (gy - sy0) * 0.34;
    const midX = gx + 0.1;

    // Drawn tapering pour wisps immediately below the vessel lip (no solid vector bar).
    const pourStrokes =
      `M${f1(sx0 - 0.9)} ${f1(sy0)}C${f1(sx0 - 1.1)} ${f1(sy0 + 7)} ${f1(midX - 0.7)} ${f1(sy0 + 13)} ${f1(midX - 0.6)} ${f1(midY)}` +
      `M${f1(sx0 + 0.2)} ${f1(sy0 + 0.4)}C${f1(sx0)} ${f1(sy0 + 8)} ${f1(midX + 0.2)} ${f1(sy0 + 15)} ${f1(midX + 0.1)} ${f1(midY + 4.5)}` +
      `M${f1(sx0 + 1.0)} ${f1(sy0 + 1.2)}L${f1(sx0 + 0.8)} ${f1(sy0 + 11.5)}`;
    const upperAura = `M${f1(sx0 - 0.1)} ${f1(sy0)}C${f1(sx0 - 0.5)} ${f1(sy0 + 10)} ${f1(midX)} ${f1(midY - 6)} ${f1(midX)} ${f1(midY)}`;

    const tinyUpper =
      `M${f1(sx0 - 2.2)} ${f1(sy0)}` +
      `C${f1(sx0 - 2.4)} ${f1(sy0 + 14)} ${f1(midX - 1.2)} ${f1(midY - 4)} ${f1(midX - 0.9)} ${f1(midY + 6)}` +
      `L${f1(midX + 0.9)} ${f1(midY + 6)}` +
      `C${f1(midX + 1.2)} ${f1(midY - 4)} ${f1(sx0 + 1.4)} ${f1(sy0 + 14)} ${f1(sx0 + 2.0)} ${f1(sy0)}Z`;
    const tinyClusters =
      circle(f1(gx - 0.4), f1(midY + 14.5), 1.85) +
      circle(f1(gx + 0.6), f1(midY + 25.5), 1.7) +
      circle(f1(gx - 0.3), f1(gy - 9.0), 1.9);

    const lowerFlecks =
      `M${f1(midX - 0.5)} ${f1(midY + 7.2)}L${f1(gx - 0.7)} ${f1(midY + 11.8)}` +
      `M${f1(gx + 0.8)} ${f1(midY + 17.0)}L${f1(gx + 0.4)} ${f1(midY + 21.8)}` +
      `M${f1(gx - 0.4)} ${f1(midY + 29.0)}L${f1(gx - 0.1)} ${f1(gy - 5.2)}`;
    const fallingGrains = [
      [sx0 - 2.1, sy0 + 10.5, 0.58],
      [sx0 + 1.6, sy0 + 14.2, 0.55],
      [gx - 1.7, midY + 4.0, 0.78],
      [gx + 1.5, midY + 7.5, 0.65],
      [gx - 0.4, midY + 12.8, 0.85],
      [gx + 1.9, midY + 16.5, 0.72],
      [gx - 2.0, midY + 20.5, 0.68],
      [gx + 0.7, midY + 24.8, 0.82],
      [gx - 1.8, midY + 29.5, 0.76],
      [gx + 1.8, gy - 7.8, 0.66],
      [gx - 2.4, gy - 4.8, 0.72],
      [gx + 1.4, gy - 3.6, 0.78],
      [gx - 4.8, gy - 1.1, 0.92],
      [gx - 7.2, gy - 2.1, 0.66],
    ]
      .map(([x, y, r]) => circle(f1(x!), f1(y!), r!))
      .join("");

    const heap = `M${f1(gx - 5.2)} ${f1(gy + 1.2)}Q${f1(gx)} ${f1(gy - 4.2)} ${f1(gx + 5.2)} ${f1(gy + 1.2)}Q${f1(gx)} ${f1(gy + 2.4)} ${f1(gx - 5.2)} ${f1(gy + 1.2)}Z`;

    const saint =
      // Inner white robe: clean bright burnished front passage, grouped violet fold troughs (no barcode stripes!).
      p.dark(robe, MANTLE_DEEP) +
      p.pencil(robe, { color: ROBE, pressure: p.tiny ? 0.94 : 0.86, angle: DRAPE }) +
      p.pencil(robeLit, {
        color: ROBE_LIT,
        pressure: 0.98,
        angle: DRAPE - 2,
        within: robe,
      }) +
      p.pencil(robeShadow, {
        color: VIOLET_SHADE,
        pressure: 0.64,
        angle: DRAPE + 3,
        within: robe,
      }) +
      (p.tiny
        ? ""
        : p.line(robeFoldLit, { color: SALT_PURE, weight: 1.35, opacity: 0.9, taper: "both" }) +
          p.line(robeFolds, { color: VIOLET_SHADE, weight: 1.8, opacity: 0.72, taper: "start" }) +
          p.line(robeFolds, { color: INK, weight: 0.72, opacity: 0.62 })) +
      p.x(robeHemTrim) +
      p.k(robe) +
      // Outer midnight-violet mantle: dark paper left untouched in the deepest back fold.
      p.dark(mantle, MANTLE_DEEP) +
      p.pencil(mantle, { color: MANTLE, pressure: p.tiny ? 0.88 : 0.46, angle: 80 }) +
      p.pencil(mantleLitBand, {
        color: MANTLE_LIT,
        pressure: p.tiny ? 0.6 : 0.58,
        angle: 82,
        within: mantle,
      }) +
      p.pencil(mantle, {
        color: SALT_GLOW,
        pressure: 0.34,
        angle: 82,
        fade: { from: [110, 170], to: [110, 150] },
      }) +
      (p.tiny
        ? ""
        : p.line(mantleFolds, { color: MANTLE_FOLD, weight: 1.05, opacity: 0.74, taper: "both" })) +
      p.k(mantle) +
      // Sculpted veiled profile: pale strokes down the front, violet shadow behind.
      p.dark(faceVeil, "#252152") +
      p.pencil(faceVeil, { color: VEIL_MID, pressure: p.tiny ? 0.92 : 0.76, angle: DRAPE }) +
      p.pencil(faceVeilLit, {
        color: VEIL_LIT,
        pressure: p.tiny ? 0.96 : 0.96,
        angle: DRAPE,
        within: faceVeil,
      }) +
      p.pencil(faceVeilShade, {
        color: VIOLET_SHADE,
        pressure: 0.62,
        angle: DRAPE - 3,
        within: faceVeil,
      }) +
      (p.tiny
        ? ""
        : p.line(faceVeilRim, { color: VEIL_RIM, weight: 1.2, opacity: 0.92 }) +
          p.line(faceVeilFold, { color: INK, weight: 0.85, opacity: 0.68 })) +
      p.k(faceVeil) +
      p.x(browFillet) +
      p.x(mantleTrim) +
      (p.tiny ? "" : p.afill(mantleStuds, 0.92)) +
      // Underside fingers & carved bone pouring vessel.
      p.pencil(handUnder, { color: SKIN_SHADE, pressure: 0.82 }) +
      p.dark(horn, INK) +
      p.pencil(horn, { color: BONE, pressure: p.tiny ? 0.96 : 0.84, angle: -34 }) +
      p.pencil(hornShade, {
        color: BONE_SHADE,
        pressure: 0.64,
        angle: -34,
        within: horn,
      }) +
      (p.tiny ? "" : p.x(hornBand)) +
      edge(horn) +
      p.dark(mouthD, INK) +
      p.pencil(hornSalt, { color: SALT_PURE, pressure: 1 }) +
      edge(mouthD) +
      // Bell sleeve: clean white drape stroked along its fall with ONE tapered violet elbow crease (no striping).
      p.pencil(sleeve, { color: ROBE_LIT, pressure: 0.98, angle: 66 }) +
      (p.tiny
        ? ""
        : p.line(sleeveTopLit, { color: SALT_PURE, weight: 1.5, opacity: 0.95, taper: "both" }) +
          p.line(sleeveElbowCrease, {
            color: VIOLET_SHADE,
            weight: 1.85,
            opacity: 0.78,
            taper: "end",
          })) +
      p.k(sleeve) +
      // Pouring hand gripping the vessel from above.
      p.dark(handGrip, INK) +
      p.line(handGrip, { color: INK, weight: p.tiny ? 2.4 : 2.2 }) +
      p.pencil(handGrip, { color: SKIN, pressure: p.tiny ? 1 : 0.9, angle: -12 }) +
      (p.tiny
        ? ""
        : p.pencil(handShade, { color: SKIN_SHADE, pressure: 0.64, angle: -10, within: handGrip }) +
          p.line(fingerCreases, { color: INK, weight: 0.6, opacity: 0.72 })) +
      edge(handGrip) +
      // Flush gold wrist cuff.
      p.line(cuffD, { color: INK, weight: p.tiny ? 5.2 : 4.2 }) +
      p.line(cuffD, { color: p.accent, weight: p.tiny ? 2.8 : 2.1 });

    // Focal bright: tapering salt strokes breaking early into sparse flecks & burnished landing heap.
    const stream =
      (p.tiny
        ? p.line(upperAura, { color: SALT_GLOW, weight: 4.8, opacity: 0.34 }) +
          p.pencil(tinyUpper, { color: SALT_PURE, pressure: 1 }) +
          p.pencil(tinyClusters, { color: SALT_PURE, pressure: 1 })
        : p.line(upperAura, { color: SALT_GLOW, weight: 3.0, opacity: 0.22, pressed: false }) +
          p.line(pourStrokes, { color: SALT_PURE, weight: 1.35, opacity: 0.95, taper: "end" }) +
          p.line(lowerFlecks, { color: SALT, weight: 1.0, opacity: 0.88, taper: "both" }) +
          p.pencil(fallingGrains, { color: SALT_PURE, pressure: 1 })) +
      p.scumble(gx, gy - 0.6, p.tiny ? 6.8 : 8.5, p.tiny ? 4.2 : 5.2, {
        color: SALT_GLOW,
        pressure: p.tiny ? 0.56 : 0.44,
        angle: 3,
      }) +
      p.pencil(heap, { color: SALT_PURE, pressure: 1 }) +
      (p.tiny ? "" : p.pencil(star4(gx, gy - 1.2, 3.6, 0.22), { color: SALT_PURE, pressure: 1 }));

    return (
      p.stars(
        starField([
          [16, 22, 1.2],
          [144, 20, 1.3],
          [22, 50, 2.2],
          [140, 82, 2.1],
          [15, 126, 1.1],
          [146, 134, 1.1],
          [34, 28, 1.0],
          [134, 46, 1.0],
        ]),
      ) +
      nimbus +
      ground +
      // Back arc of the drawn salt circle.
      openTip +
      ringStroke(ringArc(174, 390, 32), false) +
      glints([
        [208, 2.4],
        [334, 2.3],
      ]) +
      saint +
      // Front arc of the drawn salt circle.
      ringStroke(ringArc(30, 138, 26), true) +
      glints([
        [56, 2.8],
        [92, 3.1],
      ]) +
      stream
    );
  },
  // Value first: the robed figure is the lightest shape, against night and a dark floor; the
  // poured ring glows cool at its feet. Composed for the window with broad, simple planes.
  reference: (k) => {
    const robe = k.tone(k.local.salt);
    const gold = k.tone(k.local.gold);
    const bone = k.tone(k.local.bone);
    const skin = k.tone(k.local.skin);
    // A rosier skin than the gold light gives, so the hand is not taken for the cuff or the horn.
    const flesh = k.mix(skin.lit, k.local.rose, 0.22);
    const slate = k.tone(k.local.slate);
    const white = "#FFFDF4";
    const blueViolet = k.mix(k.local.violet, k.local.azure, 0.48);
    // Folds: pale blue-violet, and a deeper one that still sits well above the night in value.
    const lilac = k.mix(blueViolet, robe.glint, 0.5);
    const lilacDeep = k.mix(blueViolet, k.suit.bright, 0.35);
    const glowBlue = k.local.ice;
    const [vx, vw] = [k.view.x, k.view.w];

    // Everything but the sky sits a little high in the box, so the ring clears the tag ribbon.
    const up = (svg: string) => `<g transform="translate(0 -8)">${svg}</g>`;
    const floor = `M${vx} 148H${vx + vw}V252H${vx}Z`;
    // The ring on the floor, seen from a little above.
    const [rcx, rcy, rrx, rry] = [88, 172, 78, 13];
    const ringPts = (a0: number, a1: number, steps = 24) =>
      Array.from({ length: steps + 1 }, (_, i): Pt => {
        const a = ((a0 + ((a1 - a0) * i) / steps) * Math.PI) / 180;
        return [f1(rcx + rrx * Math.cos(a)), f1(rcy + rry * Math.sin(a))];
      });
    // Not yet closed: the gap is just ahead of where the salt lands.
    const backPts = ringPts(180, 360, 30);
    const frontPts = [ringPts(0, 96, 18), ringPts(127, 180, 12)] as const;
    const backArc = line(backPts);
    const frontArc = frontPts.map(line).join("");
    const [lx, ly] = ringPts(127, 127, 1)[0]!;

    const body =
      "M99 62C91 68 88 84 85 104C82 128 77 152 72 171Q104 181 141 171C138 148 134 112 128 84C126 74 123 67 119 63Z";
    const mantle =
      "M112 62C118 60 122 62 124 66C130 80 134 110 137 140C139 154 140 163 141 171L127 175.500C125 148 121 116 116 90C114 80 112 70 112 62Z";
    const mantleEdge =
      "M112 62C115 72 115 80 118 90C124 108 120 130 124 148C126 158 126 166 127 175";
    const foldShade =
      "M92 104C90 130 86 154 84 174.500L90 176C91 154 93 130 94 104Z" +
      "M102 98C102 130 101 156 100 177.500L107 177.500C107 156 106 130 105 98Z";
    const foldLit =
      "M86 110C83 134 79 156 76 172.500L81 174C83 156 87 134 89 110Z" +
      "M96.500 106C96.500 132 95.500 156 94.500 176.500L98.500 177C99 156 99.500 132 99.500 106Z";
    const hood =
      "M99 62C96 56 95 50 96 44C97 36 102 31 108 31C115 31 120 36 120 44C120 52 118 57 119 63C113 66.500 104 66.500 99 62Z";
    const veil =
      "M95.6 42.5C94.8 49 96 56 98.6 61C102.4 58.5 104.6 52.5 104 46C103.4 41 99.4 39.2 95.6 42.5Z";
    const profile =
      "M96 44.5C95 47 94.2 49.5 93.6 51.2C94.4 51.8 95.2 52 95.4 52.8C95.2 54 95.6 55.2 96.4 56C97 57.6 98 59 99 60C100.6 56.5 101.2 51.5 100.4 47.5C99.8 45 98 44 96 44.5Z";
    const sleeve = "M101 65C91 68 78 76 65 84L69 97C74 102 80 108 87 113C93 104 100 88 101 65Z";
    const cuff = "M65 84L69 97L72 95.800L68 82.600Z";
    const handD =
      "M68 85.5C63 83.5 57.5 84.5 55 87.5C53.6 90.5 55.2 94 58.8 95C63 95.8 67.5 94.5 70 92.5Z";
    const vessel =
      "M62 84.5C54 84.5 45 89 39.5 96C37 99.5 38 103.8 41.8 105C44.8 105.8 47.6 104 49.6 101C53.5 96.5 59 94.8 64 94Z";
    // The salt leaves the horn as one thread, then breaks into falling clusters with dark between.
    // The salt leaves the horn as a thin thread and at once breaks into fine grains, the fall
    // widening as it drops: dry, not a liquid.
    const stream = `M39.6 103C39.8 109 40.2 115 40.5 121H41.9C42.1 115 42.4 109 42.6 103Z`;
    const fall = `M40 119L${f1(lx - 5.5)} ${f1(ly - 4)}H${f1(lx + 5.5)}L42.4 119Z`;
    const fine = Array.from({ length: 30 }, (_, i) => {
      const t = (i + k.rnd() * 0.8) / 30;
      const half = 0.6 + 4.4 * t;
      const x = 41.2 + (lx - 41.2) * t + (k.rnd() * 2 - 1) * half;
      return circle(f1(x), f1(121 + (ly - 7 - 121) * t), f1(0.85 + k.rnd() * 0.45));
    }).join("");
    // A small, lopsided heap where it lands.
    const heap = `M${f1(lx - 9)} ${f1(ly + 1.6)}C${f1(lx - 6)} ${f1(ly - 2)} ${f1(lx - 3)} ${f1(ly - 6.5)} ${f1(lx - 0.5)} ${f1(ly - 6.2)}C${f1(lx + 2)} ${f1(ly - 5.8)} ${f1(lx + 3)} ${f1(ly - 2.6)} ${f1(lx + 6.5)} ${f1(ly - 1.6)}C${f1(lx + 9)} ${f1(ly - 0.8)} ${f1(lx + 10.5)} ${f1(ly + 2)} ${f1(lx + 7)} ${f1(ly + 3.4)}Q${lx} ${f1(ly + 4.6)} ${f1(lx - 9)} ${f1(ly + 1.6)}Z`;
    const fingers = "M57 86.6L55 92.4M60.6 85.4L58.8 92.8M64.2 85.2L62.8 93";
    const thumb = "M63.5 94.4C60 97.6 55.6 98 53.4 95.8C55 94.2 59.4 94.6 62.6 92.8Z";
    // Salt lies thicker in places along the near side of the ring.
    const deposits = (
      [
        [18, 4.4, 1.7],
        [44, 3.2, 1.4],
        [71, 5, 1.9],
        [92, 3, 1.4],
        [150, 4, 1.6],
        [170, 3, 1.4],
      ] as const
    )
      .map(([a, rx, ry]) => {
        const [x, y] = ringPts(a, a, 1)[0]!;
        return `M${f1(x - rx)} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
      })
      .join("");
    const halo = circle(108, 45, 19.5);

    const stars = starField([
      [14, 30, 1.6],
      [150, 24, 1.6],
      [26, 62, 2.4],
      [158, 86, 1.5],
      [-10, 104, 1.5],
      [62, 28, 1.4],
      [172, 128, 1.5],
    ]);
    const [gx, gy] = ringPts(71, 71, 1)[0]!;
    const grains =
      fine +
      circle(f1(lx - 12.5), f1(ly + 0.5), 1.25) +
      circle(f1(lx + 13.5), f1(ly + 2.5), 1.25) +
      star4(gx, gy, 3, 0.2);

    const ringGlow = (d: string, w: number, o: number) =>
      k.soft(k.line(d, glowBlue, w * 3.4, 0.5 * o), 3);
    // The far side of the ring is dimmer and bluer than the near side.
    const farSalt = k.mix(lilac, glowBlue, 0.45);

    const picture =
      k.sky({
        horizon: 140,
        lift: 0.42,
        glow: { at: [66, 90], r: 96, color: k.suit.bright, strength: 0.4 },
      }) +
      up(
        // The floor: dark slate, the ring's light pooling inside it.
        k.fill(
          floor,
          k.lin(
            [0, 148],
            [0, 240],
            [
              [0, k.mix(slate.mid, k.suit.mid, 0.45)],
              [1, slate.deep],
            ],
          ),
        ) +
          k.soft(
            `<ellipse cx="${rcx}" cy="${rcy}" rx="${rrx - 6}" ry="${rry - 2}" fill="${glowBlue}" opacity="0.16"/>`,
            4,
          ) +
          ringGlow(backArc, 1.8, 0.5) +
          k.line(backArc, farSalt, 1.9, 0.9) +
          // Her shadow, thrown away from the light.
          k.soft(
            `<ellipse cx="128" cy="172" rx="30" ry="5" fill="${k.suit.deep}" opacity="0.85"/>`,
            2.6,
          ) +
          // A gold nimbus behind the hood.
          k.glow(108, 45, 32, k.local.gold, 0.32) +
          k.line(halo, gold.lit, 2.7) +
          // The robe: warm white where the light meets it, blue-violet in the folds and down the back.
          k.fill(
            body,
            k.lin(
              [74, 0],
              [140, 0],
              [
                [0, robe.glint],
                [0.16, white],
                [0.42, robe.lit],
                [0.7, lilac],
                [1, lilacDeep],
              ],
            ),
          ) +
          k.clip(
            body,
            k.soft(k.fill(foldShade, lilac, 0.9), 1.1) +
              k.soft(k.fill(foldLit, white, 0.75), 1) +
              // The one broad white plane: the front of the robe, facing the light.
              k.soft(
                k.fill("M79 110C77 132 74 154 71 170L82 174.5C83 152 85 130 87 108Z", white, 0.85),
                1.6,
              ) +
              // One broad fold from the reaching shoulder to the waist, opening toward the hem.
              k.soft(
                k.fill(
                  "M100 68C98 86 94 104 91 120C87 142 81 160 77 172L88 175.500C91 158 95 140 97 122C99 104 102 86 104 70Z",
                  lilac,
                  0.75,
                ),
                1.5,
              ) +
              // The arm's shadow across the breast.
              k.soft(`<g transform="translate(3 6)">${k.fill(sleeve, lilacDeep, 0.6)}</g>`, 2.2) +
              // The ring lights the hem from below, cool.
              k.soft(
                `<ellipse cx="104" cy="178" rx="36" ry="7" fill="${glowBlue}" opacity="0.5"/>`,
                3,
              ),
          ) +
          k.fill(
            mantle,
            k.lin(
              [0, 62],
              [0, 176],
              [
                [0, lilac],
                [0.5, k.mix(lilac, lilacDeep, 0.6)],
                [1, lilacDeep],
              ],
            ),
          ) +
          k.clip(
            mantle,
            k.soft(
              k.fill(
                "M124 66C132 84 137 120 141 171H134C131 124 127 90 119 64Z",
                k.mix(lilacDeep, k.suit.mid, 0.4),
                0.7,
              ),
              1.6,
            ),
          ) +
          k.line(mantleEdge, k.mix(gold.lit, gold.mid, 0.3), 1.8) +
          k.fill(
            hood,
            k.lin(
              [95, 40],
              [121, 54],
              [
                [0, white],
                [0.35, robe.lit],
                [0.72, lilac],
                [1, lilacDeep],
              ],
            ),
          ) +
          k.soft(k.line("M112.500 36C116.500 44 116.500 54 113.500 63", lilacDeep, 2.6, 0.5), 1) +
          k.fill(veil, k.mix(k.local.wine, k.suit.deep, 0.65)) +
          k.fill(profile, k.mix(skin.lit, skin.mid, 0.5)) +
          // The one lit plane of the face: brow, nose and cheek.
          k.fill(
            "M96 45.2C95.200 47.400 94.600 49.600 94.200 51C95 51.600 95.800 52 96 53C97.200 51 97.800 47.600 97.400 45.400Z",
            k.mix(skin.glint, flesh, 0.4),
          ) +
          // The pouring arm: a wide sleeve, a gold cuff, a carved horn of bone.
          k.fill(
            vessel,
            k.lin(
              [48, 86],
              [54, 103],
              [
                [0, k.mix(bone.lit, k.local.rope, 0.35)],
                [0.45, k.mix(bone.lit, k.local.rope, 0.7)],
                [1, k.mix(k.local.rope, lilacDeep, 0.6)],
              ],
            ),
          ) +
          `<ellipse cx="40.8" cy="101" rx="4" ry="2.3" transform="rotate(-52 40.8 101)" fill="${k.mix(lilacDeep, k.suit.dark, 0.5)}"/>` +
          `<ellipse cx="40.4" cy="102.2" rx="2.6" ry="1.5" transform="rotate(-52 40.4 102.2)" fill="#FFFFFF"/>` +
          k.fill(
            sleeve,
            k.lin(
              [72, 74],
              [92, 110],
              [
                [0, white],
                [0.45, robe.lit],
                [1, lilac],
              ],
            ),
          ) +
          k.clip(sleeve, k.soft(k.line("M97 72C91 86 83 96 72 101", lilac, 3, 0.7), 1.1)) +
          k.fill(thumb, k.mix(flesh, skin.mid, 0.55)) +
          k.fill(
            handD,
            k.lin(
              [0, 84],
              [0, 95],
              [
                [0, k.mix(flesh, skin.glint, 0.45)],
                [0.55, flesh],
                [1, k.mix(flesh, skin.mid, 0.6)],
              ],
            ),
          ) +
          k.line(fingers, k.mix(flesh, skin.shadow, 0.45), 0.9, 0.8) +
          k.fill(cuff, gold.lit) +
          // The front of the ring, the falling salt and where it lands.
          ringGlow(frontArc, 3, 1) +
          `<path d="${frontArc}" fill="none" stroke="${white}" stroke-width="2.3" stroke-linecap="round" stroke-dasharray="52 2.6 31 2.2 70 3"/>` +
          k.fill(deposits, white) +
          k.soft(k.line(`M41.2 105V${f1(ly - 2)}`, glowBlue, 9, 0.3), 3.5) +
          k.soft(k.fill(fall, white, 0.3), 1.4) +
          k.fill(stream, "#FFFFFF") +
          k.glow(lx, ly, 15, glowBlue, 0.7) +
          k.fill(
            heap,
            k.lin(
              [lx - 9, 0],
              [lx + 10, 0],
              [
                [0, "#FFFFFF"],
                [0.6, white],
                [1, k.mix(white, lilac, 0.5)],
              ],
            ),
          ),
      );

    return {
      picture,
      focus: [10, 190],
      salience: up(
        k.focus(58, 94, 32, 24) +
          k.focus(108, 47, 26, 25, 0.9) +
          k.mark(body + sleeve + mantle, 0.6, 1) +
          `<path d="${backArc + frontArc}" fill="none" stroke="#fff" stroke-width="7" opacity="0.8"/>` +
          k.mark(stream, 0.95, 2.5) +
          k.mark(fall, 0.7, 1) +
          k.mark(heap, 0.9, 2),
      ),
      direction: up(
        k.dir(floor, 2) +
          k.flow(backPts, 7) +
          k.flow(frontPts[0], 8) +
          k.flow(frontPts[1], 8) +
          k.dir(body, 84) +
          k.dir(mantle, 80) +
          k.dir(hood, 76) +
          k.flow(
            [
              [100, 67],
              [84, 79],
              [68, 91],
            ],
            16,
          ) +
          k.dir(stream, 90),
      ),
      crisp: up(
        k.mark(stream) +
          k.mark(heap) +
          k.mark(vessel) +
          k.mark(handD) +
          k.mark(cuff) +
          k.mark(hood) +
          k.mark(sleeve),
      ),
      specks: k.fill(stars, k.light) + up(k.fill(grains, "#FFFFFF")),
    };
  },
};
