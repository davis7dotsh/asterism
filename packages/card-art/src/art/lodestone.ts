import { circle, starField, type Pt } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const DARK = "#06040A";
const f1 = (v: number) => Math.round(v * 10) / 10;

const polyPath = (pts: ReadonlyArray<Pt>) =>
  `M${pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L")}Z`;

const cubic = (p0: Pt, p1: Pt, p2: Pt, p3: Pt) =>
  `M${f1(p0[0])} ${f1(p0[1])}C${f1(p1[0])} ${f1(p1[1])} ${f1(p2[0])} ${f1(p2[1])} ${f1(p3[0])} ${f1(p3[1])}`;

type KeyKind = "round" | "lozenge" | "focal";

/**
 * One bold, legible key hanging straight down from the top of its bow at (0, 0).
 * Local Y is along the shaft, so angle ~88 strokes straight down the shaft.
 */
const keyGeometry = (kind: KeyKind, bitSide: 1 | -1, scale: number, tiny: boolean) => {
  const s = scale;
  const ring = (cx: number, cy: number, rr: number) =>
    `M${f1(cx - rr)} ${f1(cy)}A${f1(rr)} ${f1(rr)} 0 1 0 ${f1(cx + rr)} ${f1(cy)}A${f1(rr)} ${f1(rr)} 0 1 0 ${f1(cx - rr)} ${f1(cy)}Z`;

  let bow: string;
  let hole: string;
  let bowRight: string;
  let bowH: number;

  if (kind === "round") {
    const r = 7.8 * s;
    bowH = r * 2;
    bow = ring(0, r, r);
    hole = ring(0, r, 3.8 * s);
    bowRight = `M0 0A${f1(r)} ${f1(r)} 0 0 1 0 ${f1(bowH)}Z`;
  } else if (kind === "lozenge") {
    const rx = 8.6 * s;
    const ry = 7.9 * s;
    bowH = ry * 2;
    bow = `M0 0L${f1(rx)} ${f1(ry)}L0 ${f1(bowH)}L${f1(-rx)} ${f1(ry)}Z`;
    hole = `M0 ${f1(ry - 3.7 * s)}L${f1(4.0 * s)} ${f1(ry)}L0 ${f1(ry + 3.7 * s)}L${f1(-4.0 * s)} ${f1(ry)}Z`;
    bowRight = `M0 0L${f1(rx)} ${f1(ry)}L0 ${f1(bowH)}Z`;
  } else {
    const r = 8.2 * s;
    bowH = r * 2;
    const spurL = `M${f1(-r + 1.1 * s)} ${f1(r - 2.6 * s)}L${f1(-r - 2.6 * s)} ${f1(r)}L${f1(-r + 1.1 * s)} ${f1(r + 2.6 * s)}Z`;
    const spurR = `M${f1(r - 1.1 * s)} ${f1(r - 2.6 * s)}L${f1(r + 2.6 * s)} ${f1(r)}L${f1(r - 1.1 * s)} ${f1(r + 2.6 * s)}Z`;
    bow = ring(0, r, r) + spurL + spurR;
    hole = ring(0, r, 4.1 * s);
    bowRight = `M0 0A${f1(r)} ${f1(r)} 0 0 1 0 ${f1(bowH)}Z` + spurR;
  }

  const y0 = bowH - 1.0 * s;
  const shaftLen = (kind === "focal" ? 26.8 : 21.4) * s;
  const w = (tiny ? 3.0 : 2.75) * s;
  const yEnd = y0 + shaftLen;

  const shaft = `M${f1(-w)} ${f1(y0)}H${f1(w)}V${f1(yEnd - 1.8 * s)}L0 ${f1(yEnd + 1.2 * s)}L${f1(-w)} ${f1(yEnd - 1.8 * s)}Z`;
  const collar = `M${f1(-3.6 * s)} ${f1(y0 + 1.6 * s)}H${f1(3.6 * s)}V${f1(y0 + 3.6 * s)}H${f1(-3.6 * s)}Z`;

  const bx0 = bitSide * (w - 0.3 * s);
  const by0 = yEnd - 12.2 * s;
  const bit = tiny
    ? `M${f1(bx0)} ${f1(by0 + 0.8 * s)}H${f1(bitSide * 12.4 * s)}V${f1(by0 + 7.2 * s)}H${f1(bx0)}Z`
    : `M${f1(bx0)} ${f1(by0)}` +
      `H${f1(bitSide * 11.6 * s)}V${f1(by0 + 3.2 * s)}` +
      `H${f1(bitSide * 7.2 * s)}V${f1(by0 + 5.6 * s)}` +
      `H${f1(bitSide * 10.4 * s)}V${f1(by0 + 8.6 * s)}` +
      `H${f1(bx0)}Z`;

  const shadowHalf =
    bowRight + `M0 ${f1(y0)}H${f1(w)}V${f1(yEnd - 1.8 * s)}L0 ${f1(yEnd + 1.2 * s)}Z`;
  const highlightEdge = `M${f1(-w * 0.45)} ${f1(y0 + 4.8 * s)}V${f1(yEnd - 2.6 * s)}`;

  return {
    body: bow + collar + shaft + bit,
    hole,
    shadowHalf,
    highlightEdge,
    length: yEnd + 1.2 * s,
  };
};

/**
 * Lodestone: a raw faceted magnetite stone hangs from above, pulling a chain of three keys end to end.
 * Faint curved field strokes arc from the stone's shoulders toward the pale burnished lowest key.
 */
export const lodestone: ArtPiece = {
  focus: [18, 196],
  draw: (p) => {
    const cx = 80;
    const stoneDeep = p.mix(p.body, DARK, 0.54);
    const keyDark = p.mix(p.body, DARK, 0.44);

    const skyLayer =
      p.scumble(34, 62, 26, 26, { color: p.accent, pressure: 0.14, angle: -24 }) +
      p.scumble(128, 122, 24, 28, { color: p.accent, pressure: 0.14, angle: 20 }) +
      p.stars(
        starField([
          [20, 28, 1.3],
          [140, 30, 1.4],
          [16, 100, 1.0],
          [144, 104, 1.1],
          [24, 176, 1.2],
          [136, 180, 1.1],
          [126, 24, 2.0],
          [30, 52, 1.5],
        ]),
      );

    // Hand-drawn, uneven, broken curved magnetic field strokes (avoiding rigid symmetric hairlines).
    const outerCurves =
      cubic([51, 47], [13, 75], [19, 132], [53, 165]) +
      cubic([109, 45], [147, 73], [141, 136], [107, 167]);
    const brokenEcho =
      cubic([46, 56], [19, 82], [23, 126], [49, 154]) +
      cubic([114, 52], [141, 79], [135, 132], [104, 160]);
    const innerWisps =
      cubic([58, 70], [34, 98], [38, 132], [60, 158]) +
      cubic([103, 66], [126, 95], [122, 130], [99, 154]);
    const fieldLayer = p.tiny
      ? p.line(outerCurves, { color: p.accent, weight: 2.8, opacity: 0.64 })
      : p.line(outerCurves, {
          color: p.accent,
          weight: p.size === "medium" ? 1.9 : 1.6,
          opacity: 0.56,
          taper: "both",
        }) +
        p.line(brokenEcho, {
          color: p.light,
          weight: 0.95,
          opacity: 0.36,
          dash: "14 5 22 7 10 6",
        }) +
        p.line(innerWisps, {
          color: p.accent,
          weight: 1.1,
          opacity: 0.34,
          dash: "11 6 18 5 9 7",
        });

    const cord = `M${cx} -12V13.5`;
    const ring = `M${cx - 3.6} 17A3.6 3.6 0 1 0 ${cx + 3.6} 17A3.6 3.6 0 1 0 ${cx - 3.6} 17Z`;

    // Raw irregular faceted magnetite stone: each of the 7 facets gets its own angle and pressure.
    const A: Pt = [66, 24];
    const B: Pt = [84, 21];
    const C: Pt = [96, 27];
    const C2: Pt = [94, 34];
    const D: Pt = [108, 44];
    const E: Pt = [104, 62];
    const E2: Pt = [90, 69];
    const F: Pt = [78, 73];
    const G: Pt = [58, 66];
    const H: Pt = [48, 52];
    const I: Pt = [52, 34];
    const M0: Pt = [76, 36];
    const M1: Pt = [83, 52];

    const stone = polyPath([A, B, C, C2, D, E, E2, F, G, H, I]);
    const fCrown = polyPath([A, B, M0]);
    const fLitTop = polyPath([A, M0, I]);
    const fLitMain = polyPath([I, M0, M1, H]);
    const fLitLow = polyPath([H, M1, F, G]);
    const fChipRight = polyPath([B, C, C2, M0]);
    const fDarkUpper = polyPath([M0, C2, D, M1]);
    const fDarkLow = polyPath([M1, D, E, E2, F]);

    const facetEdges =
      `M${A[0]} ${A[1]}L${M0[0]} ${M0[1]}L${B[0]} ${B[1]}` +
      `M${I[0]} ${I[1]}L${M0[0]} ${M0[1]}L${C2[0]} ${C2[1]}` +
      `M${M0[0]} ${M0[1]}L${M1[0]} ${M1[1]}` +
      `M${H[0]} ${H[1]}L${M1[0]} ${M1[1]}L${D[0]} ${D[1]}` +
      `M${M1[0]} ${M1[1]}L${F[0]} ${F[1]}`;

    const litCrest = `M${I[0] + 1.5} ${I[1] + 0.5}L${A[0] + 1} ${A[1] + 1.2}L${M0[0] - 0.5} ${M0[1] + 0.4}L${M1[0] - 0.8} ${M1[1] - 0.6}`;
    const mount = `M${cx - 2.4} 20L${A[0] + 2} ${A[1] + 1}M${cx + 2.4} 20L${B[0] + 3} ${B[1] + 2.4}`;

    const stoneLayer =
      p.scumble(cx, 48, 28, 24, { color: p.accent, pressure: 0.16, angle: -26 }) +
      p.line(cord, { color: p.body, weight: p.tiny ? 6.0 : 4.2, pressed: false }) +
      p.m(cord) +
      p.dark(ring, stoneDeep) +
      p.m(ring) +
      p.dark(stone, stoneDeep) +
      p.pencil(fDarkLow, {
        color: p.mix(p.body, p.accent, 0.28),
        pressure: 0.42,
        angle: 66,
      }) +
      p.pencil(fDarkUpper, {
        color: p.mix(p.body, p.accent, 0.36),
        pressure: 0.48,
        angle: 8,
      }) +
      p.pencil(fChipRight, {
        color: p.mix(p.body, p.accent, 0.52),
        pressure: 0.56,
        angle: 42,
      }) +
      p.pencil(fLitLow, {
        color: p.accent,
        pressure: 0.58,
        angle: 78,
        over: { color: p.body, pressure: 0.36, angle: 54 },
      }) +
      p.pencil(fLitMain, {
        color: p.accent,
        pressure: 0.78,
        angle: -62,
        over: {
          color: p.light,
          pressure: 0.28,
          angle: -46,
          fade: { from: [54, 40], to: [82, 54] },
        },
      }) +
      p.pencil(fLitTop, {
        color: p.accent,
        pressure: 0.86,
        angle: -26,
        over: { color: p.light, pressure: 0.42, angle: -10 },
      }) +
      p.pencil(fCrown, {
        color: p.mix(p.accent, p.light, 0.45),
        pressure: 0.92,
        angle: 14,
        over: { color: p.light, pressure: 0.46, angle: -4 },
      }) +
      p.lf(litCrest) +
      p.f(facetEdges) +
      p.k(stone) +
      p.m(mount);

    const keySpecs: ReadonlyArray<{
      kind: KeyKind;
      bitSide: 1 | -1;
      angle: number;
      scale: number;
      gap: number;
      tier: "top" | "mid" | "focal";
    }> = [
      { kind: "round", bitSide: 1, angle: -3, scale: 0.96, gap: -0.5, tier: "top" },
      { kind: "lozenge", bitSide: -1, angle: 3, scale: 0.96, gap: -0.4, tier: "mid" },
      { kind: "focal", bitSide: 1, angle: 0, scale: 1.02, gap: 4.2, tier: "focal" },
    ];

    let kx = F[0];
    let ky = F[1];
    const placedKeys: Array<{
      x: number;
      y: number;
      gapX: number;
      gapY: number;
      endX: number;
      endY: number;
      spec: (typeof keySpecs)[number];
      geo: ReturnType<typeof keyGeometry>;
    }> = [];

    for (const spec of keySpecs) {
      const prevX = kx;
      const prevY = ky;
      const rad = (spec.angle * Math.PI) / 180;
      kx -= Math.sin(rad) * spec.gap;
      ky += Math.cos(rad) * spec.gap;
      const startX = kx;
      const startY = ky;
      const geo = keyGeometry(spec.kind, spec.bitSide, spec.scale, p.tiny);
      kx -= Math.sin(rad) * geo.length;
      ky += Math.cos(rad) * geo.length;
      placedKeys.push({
        x: startX,
        y: startY,
        gapX: (prevX + startX) / 2,
        gapY: (prevY + startY) / 2,
        endX: kx,
        endY: ky,
        spec,
        geo,
      });
    }

    const focalKey = placedKeys[2]!;
    const focalCenterX = (focalKey.x + focalKey.endX) / 2;
    const focalCenterY = (focalKey.y + focalKey.endY) / 2;

    // Luminous pale radiating halo + broken curved pull wisps giving the lowest key clear focal pull.
    const keyAuraCurves =
      cubic(
        [focalCenterX - 17, focalCenterY - 21],
        [focalCenterX - 27, focalCenterY - 5],
        [focalCenterX - 25, focalCenterY + 13],
        [focalCenterX - 11, focalCenterY + 25],
      ) +
      cubic(
        [focalCenterX + 18, focalCenterY - 19],
        [focalCenterX + 27, focalCenterY - 4],
        [focalCenterX + 24, focalCenterY + 15],
        [focalCenterX + 12, focalCenterY + 24],
      );

    const focalGlow =
      p.glow(
        focalCenterX,
        focalCenterY,
        p.tiny ? 36 : 28,
        p.tiny ? 0.78 : 0.62,
        p.tiny ? p.accent : p.light,
      ) +
      (p.tiny
        ? ""
        : p.line(keyAuraCurves, {
            color: p.light,
            weight: p.size === "medium" ? 1.15 : 0.95,
            opacity: 0.42,
            taper: "both",
          }));

    const gapPull = p.tiny
      ? ""
      : p.line(
          `M${f1(focalKey.gapX - 6)} ${f1(focalKey.gapY - 5)}Q${f1(focalKey.gapX - 8.5)} ${f1(focalKey.gapY)} ${f1(focalKey.gapX - 5)} ${f1(focalKey.gapY + 5)}` +
            `M${f1(focalKey.gapX + 6)} ${f1(focalKey.gapY - 5)}Q${f1(focalKey.gapX + 8.5)} ${f1(focalKey.gapY)} ${f1(focalKey.gapX + 5)} ${f1(focalKey.gapY + 5)}`,
          { color: p.light, weight: 0.9, opacity: 0.54, taper: "both" },
        );

    const drawOrder = [placedKeys[2]!, placedKeys[1]!, placedKeys[0]!];
    const keyLayer = drawOrder
      .map(({ x, y, spec, geo }) => {
        const isFocal = spec.tier === "focal";
        const outlineW = p.tiny ? 1.8 : isFocal ? 1.85 : p.weight("k") * 0.95;
        const innerStrokeW = p.tiny ? 0 : 0.9;
        const rimColor = isFocal ? p.light : p.ink;

        // Clear vertical shaft strokes on all keys; upper two stay darker so lowest key owns the focal burnish.
        const keyFill =
          spec.tier === "top"
            ? p.pencil(geo.body, {
                color: p.mix(p.body, p.accent, 0.56),
                pressure: 0.76,
                angle: 88,
              }) +
              (p.tiny
                ? ""
                : p.pencil(geo.shadowHalf, {
                    color: keyDark,
                    pressure: 0.52,
                    angle: 86,
                    within: geo.body,
                  }))
            : spec.tier === "mid"
              ? p.pencil(geo.body, {
                  color: p.mix(p.body, p.accent, 0.78),
                  pressure: 0.82,
                  angle: 88,
                }) +
                (p.tiny
                  ? ""
                  : p.pencil(geo.shadowHalf, {
                      color: keyDark,
                      pressure: 0.46,
                      angle: 86,
                      within: geo.body,
                    }))
              : p.pencil(geo.body, {
                  color: p.light,
                  pressure: 0.98,
                  angle: 88,
                  over: {
                    color: "#FFFFFF",
                    pressure: 0.58,
                    angle: 88,
                    fade: { from: [-6, 18], to: [6, 22] },
                  },
                }) +
                (p.tiny
                  ? ""
                  : p.pencil(geo.shadowHalf, {
                      color: p.accent,
                      pressure: 0.42,
                      angle: 88,
                      within: geo.body,
                    }) +
                    p.line(geo.highlightEdge, {
                      color: "#FFFFFF",
                      weight: 1.3,
                      opacity: 0.92,
                      taper: "both",
                    }));

        return (
          `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${spec.angle})">` +
          p.line(geo.body, { color: p.body, weight: outlineW + 2.0, pressed: false }) +
          p.dark(geo.body, stoneDeep) +
          keyFill +
          (p.tiny || isFocal
            ? ""
            : p.line(geo.highlightEdge, {
                color: p.accent,
                weight: 1.15,
                opacity: 0.85,
                taper: "both",
              })) +
          p.line(geo.body, { color: rimColor, weight: outlineW }) +
          p.dark(geo.hole, p.body) +
          (innerStrokeW ? p.line(geo.hole, { color: rimColor, weight: innerStrokeW }) : "") +
          `</g>`
        );
      })
      .join("");

    // Hand-drawn pencil spark flicks bridging Key 2's tip to Key 3's bow (no rigid vector star4).
    const gx = focalKey.gapX;
    const gy = focalKey.gapY;
    const focalSpark = p.tiny
      ? p.pencil(circle(gx, gy, 2.2), { color: "#FFFFFF", pressure: 1 })
      : p.line(
          `M${f1(gx - 4.4)} ${f1(gy)}L${f1(gx + 4.4)} ${f1(gy)}` +
            `M${f1(gx)} ${f1(gy - 4.8)}L${f1(gx)} ${f1(gy + 4.8)}`,
          { color: p.light, weight: 1.4, opacity: 0.94, taper: "both" },
        ) + p.pencil(circle(gx, gy, 1.15), { color: "#FFFFFF", pressure: 1 });

    return skyLayer + fieldLayer + focalGlow + keyLayer + stoneLayer + gapPull + focalSpark;
  },
  reference: (k) => {
    const cx = 80;
    const vx0 = k.view.x;
    const vx1 = k.view.x + k.view.w;

    // Natural materials: DARK craggy iron-grey magnetite (darker top planes), thin rusty seams, rich antique brass key, dark tabletop.
    const iron = k.tone(k.mix(k.local.iron, "#4E5866", 0.52));
    const slate = k.tone(k.local.slate);
    const rust = k.tone(k.local.rust);
    const brass = k.tone(k.local.brass);
    const gold = k.tone(k.local.gold);
    const rope = k.tone(k.local.rope);
    const table = k.tone(k.local.darkWood);

    // Calm dark tabletop at bottom so the diagonal brass key clearly floats above it.
    const tableY = 196;
    const tableD = `M${vx0} ${tableY}H${vx1}V244H${vx0}Z`;

    // Sturdy hanging cord and iron suspension ring.
    const cord = `M${cx - 4} -8V22`;
    const ring = `M${cx - 9} 25.5A5 5 0 1 0 ${cx + 1} 25.5A5 5 0 1 0 ${cx - 9} 25.5Z`;

    // Craggy, asymmetric angular magnetite rock with a jagged off-axis fractured crown (never a round dome!).
    const A: Pt = [50, 36];
    const B: Pt = [68, 22];
    const B2: Pt = [83, 29];
    const C: Pt = [104, 27];
    const D: Pt = [121, 50];
    const E: Pt = [114, 73];
    const F: Pt = [95, 86];
    const G: Pt = [72, 91];
    const H: Pt = [47, 79];
    const I: Pt = [37, 57];
    const J: Pt = [43, 41];
    // Interior fracture ridge vertices.
    const R0: Pt = [67, 45];
    const R1: Pt = [92, 50];
    const R2: Pt = [79, 71];
    const R3: Pt = [53, 62];

    const stoneD = polyPath([A, B, B2, C, D, E, F, G, H, I, J]);
    const fTopLeft = polyPath([J, A, B, R0]);
    const fTopRight = polyPath([B, B2, C, R1, R0]);
    const fLitShelf = polyPath([I, J, R0, R3]);
    const fMidFront = polyPath([R3, R0, R1, R2]);
    const fDarkRight = polyPath([C, D, E, R1]);
    const fUnderRight = polyPath([R1, E, F, R2]);
    const fUnderLeft = polyPath([I, R3, R2, G, H]);
    const fUnderCenter = polyPath([R2, F, G]);

    // Thin jagged rusty red-brown mineral seams & tiny angular iron-oxide flecks along rock fractures.
    const rustSeams =
      "M54 44L64 49L61 56M68 45L78 43L87 49" +
      "M82 56L94 59L101 66M52 67L62 72L71 70" +
      "M96 40L108 47";
    const rustShards =
      "M57 45L64 47L61 52L55 49Z" +
      "M88 57L97 58L95 63L87 61Z" +
      "M63 70L72 71L69 76L61 74Z" +
      "M98 39L106 42L103 46L96 43Z";

    // Classic sculptural antique brass key tilted diagonally UP toward the lodestone:
    // rich unified brass gold bow (not flat cream), cylindrical shaft, and ONE solid brass bit with a crisp cut-in notch!
    const oval = (x: number, y: number, rx: number, ry: number) =>
      `M${f1(x - rx)} ${f1(y)}A${f1(rx)} ${f1(ry)} 0 1 0 ${f1(x + rx)} ${f1(y)}A${f1(rx)} ${f1(ry)} 0 1 0 ${f1(x - rx)} ${f1(y)}Z`;
    const bowOuter = oval(0, 14, 15.2, 13.2);
    const bowHole = oval(0, 14, 7.8, 6.4);
    const y0 = 25.5;
    const yEnd = 82;
    const shaft = `M-4.8 ${y0}H4.8V${yEnd - 2.5}L0 ${yEnd + 2.5}L-4.8 ${yEnd - 2.5}Z`;
    const collar =
      `M-7.8 ${y0 + 1.5}H7.8V${y0 + 6.5}H-7.8Z` + `M-6.2 ${y0 + 8.5}H6.2V${y0 + 11.4}H-6.2Z`;
    // Solid brass key bit joined seamlessly to the shaft with ONE clean deep cut-in notch between the two bold teeth!
    const bitY = yEnd - 25;
    const bit =
      `M3.2 ${bitY}` +
      `H27V${bitY + 8.5}` +
      `H16.5V${bitY + 13.8}` +
      `H25.5V${bitY + 22.2}` +
      `H3.2Z`;
    const keySolid = bowOuter + collar + shaft + bit;
    const keyLitEdge =
      `M-2.2 ${y0 + 11.5}V${yEnd - 3}` + `M4.5 ${bitY + 2.6}H25.5M4.5 ${bitY + 17.0}H24`;
    const keyWrap = (svg: string) => `<g transform="translate(64 114) rotate(-32)">${svg}</g>`;

    // Subtle delicate shimmer wisps converging cleanly onto the stone's lower fracture (never a green blob!).
    const fieldLines =
      cubic([65, 112], [65, 102], [67, 96], [71, 90]) +
      cubic([76, 114], [75, 103], [75, 96], [76, 90]) +
      cubic([85, 116], [85, 104], [83, 96], [81, 89]);

    // Tapered dark iron filings CLUSTERED right onto the stone's lower fracture & rising off the key's bow (never midair "raindrops"!).
    const filing = (x: number, y: number, len: number, deg: number) => {
      const rad = (deg * Math.PI) / 180;
      const dx = (Math.cos(rad) * len) / 2;
      const dy = (Math.sin(rad) * len) / 2;
      return `M${f1(x - dx)} ${f1(y - dy)}L${f1(x + dx)} ${f1(y + dy)}`;
    };
    const filingsHeavy =
      // Clinging tightly to the stone's bottom fracture pole, pointing toward the key bow.
      filing(68, 91, 5.2, 82) +
      filing(74, 92, 5.8, 88) +
      filing(80, 91, 5.4, -84) +
      filing(86, 89, 4.6, -72) +
      // Rising right off the key's upper bow rim toward the stone!
      filing(66, 108, 4.4, 78) +
      filing(75, 107, 4.8, 86);
    const filingsFine =
      filing(63, 88, 3.6, 68) +
      filing(91, 87, 3.4, -62) +
      filing(71, 98, 3.2, 85) +
      filing(81, 101, 3.0, -78) +
      filing(44, 200, 4.6, 12) +
      filing(114, 199, 4.2, -16);
    const filingsD = filingsHeavy + filingsFine;

    const specks = k.fill(
      starField([
        [18, 30, 1.3],
        [142, 32, 1.4],
        [144, 106, 1.2],
        [-16, 70, 1.3],
        [174, 74, 1.3],
      ]),
      k.light,
    );

    const picture =
      // 1. Calm dark vignette sky in suit hues (quiet background so both objects separate cleanly).
      k.sky({
        horizon: 112,
        lift: 0.34,
        patches: 8,
      }) +
      // Focused luminous suit halo behind the dark angular lodestone and narrow pull gap (muted so it's never a bright blob).
      k.glow(cx - 2, 62, 82, k.suit.bright, 0.7) +
      k.glow(cx - 2, 60, 66, k.suit.haze, 0.95) +
      k.glow(74, 100, 28, k.suit.haze, 0.5) +
      // 2. Quiet dark wooden tabletop at the base.
      k.fill(
        tableD,
        k.lin(
          [0, tableY],
          [0, 244],
          [
            [0, table.mid],
            [0.4, table.shadow],
            [1, table.deep],
          ],
        ),
      ) +
      k.soft(
        `<ellipse cx="94" cy="${tableY + 7}" rx="38" ry="5.5" fill="${k.suit.deep}" opacity="0.9"/>`,
        3,
      ) +
      // 3. Faint shimmer wisps converging into the stone's bottom fracture.
      k.soft(k.line(fieldLines, k.suit.haze, 2.2, 0.42), 1.2) +
      k.line(fieldLines, k.light, 0.95, 0.52) +
      // 4. Hanging cord, iron ring, and rough DARK iron-grey faceted lodestone with thin rusty mineral seams.
      k.line(cord, rope.shadow, 3.4) +
      k.line(`M${cx - 4.8} -8V22`, rope.lit, 1.4) +
      k.line(ring, iron.lit, 2.5) +
      k.fill(stoneD, iron.deep) +
      // Darker iron-grey mineral planes (dropped a full value step so it reads as heavy dark iron rock, not pale slate!).
      k.fill(
        fTopLeft,
        k.lin(
          [48, 30],
          [74, 45],
          [
            [0, iron.glint],
            [0.5, iron.lit],
            [1, iron.shadow],
          ],
        ),
      ) +
      k.fill(
        fTopRight,
        k.lin(
          [74, 26],
          [104, 48],
          [
            [0, iron.mid],
            [0.55, slate.shadow],
            [1, iron.deep],
          ],
        ),
      ) +
      k.fill(
        fLitShelf,
        k.lin(
          [38, 52],
          [66, 58],
          [
            [0, iron.glint],
            [0.48, iron.lit],
            [1, iron.shadow],
          ],
        ),
      ) +
      k.fill(fMidFront, k.shaded(iron, [58, 48], [92, 68])) +
      k.fill(
        fDarkRight,
        k.lin(
          [96, 42],
          [118, 68],
          [
            [0, iron.shadow],
            [0.6, iron.deep],
            [1, k.suit.deep],
          ],
        ),
      ) +
      k.fill(fUnderRight, k.mix(iron.deep, k.suit.deep, 0.55)) +
      k.fill(
        fUnderLeft,
        k.lin(
          [42, 62],
          [74, 88],
          [
            [0, iron.shadow],
            [0.55, iron.deep],
            [1, k.suit.deep],
          ],
        ),
      ) +
      k.fill(fUnderCenter, k.suit.deep) +
      // Thin jagged rusty mineral seams, small angular rust flecks, and thin crisp top rim highlight.
      k.clip(
        stoneD,
        k.line(rustSeams, rust.lit, 2.2, 0.9) +
          k.fill(rustShards, rust.mid, 0.88) +
          k.line(
            `M${I[0]} ${I[1]}L${J[0]} ${J[1]}L${A[0]} ${A[1]}L${B[0]} ${B[1]}`,
            iron.glint,
            1.8,
            0.78,
          ) +
          k.line(`M${R3[0]} ${R3[1]}L${R0[0]} ${R0[1]}L${R1[0]} ${R1[1]}`, iron.lit, 1.4, 0.55),
      ) +
      // 5. Fine dark iron filings clustered onto the lodestone fracture & rising from the key bow.
      k.line(filingsHeavy, "#141820", 2.0) +
      k.line(filingsFine, iron.deep, 1.45) +
      // 6. Sculptural antique brass key: unified warm antique brass metal across bow, shaft, and solid notched bit!
      k.glow(84, 146, 34, k.local.gold, 0.24) +
      keyWrap(
        k.soft(k.fill(keySolid, k.suit.deep, 0.68), 3.0) +
          k.fill(
            keySolid,
            k.lin(
              [-15, 14],
              [22, 74],
              [
                [0, gold.lit],
                [0.24, brass.lit],
                [0.58, brass.mid],
                [0.86, brass.shadow],
                [1, brass.deep],
              ],
            ),
          ) +
          k.clip(
            keySolid,
            // Unified warm brass highlight rim along shaft, upper bow arc, and solid bit teeth.
            k.line(keyLitEdge, "#FFF0B4", 2.2, 0.88) +
              k.line("M-12 7A14 12 0 0 1 7 3", "#FFF2B8", 2.1, 0.86) +
              // Darker bevel shadow inside the bow ring & along shaft/bit underside so bow and shaft read as ONE cast brass metal!
              k.line(oval(0, 14, 9.6, 8.2), brass.deep, 2.2, 0.72) +
              k.fill(`M1.8 ${y0}H6V${yEnd + 2}H1.8Z`, brass.deep, 0.52) +
              k.fill(`M3.2 ${bitY}H18V${bitY + 22}H3.2Z`, brass.lit, 0.42) +
              k.fill(
                `M3.8 ${bitY + 6.5}H27V${bitY + 8.8}H3.8ZM3.8 ${bitY + 20.0}H25.5V${bitY + 22.4}H3.8Z`,
                brass.deep,
                0.68,
              ),
          ) +
          k.fill(bowHole, k.suit.dark),
      );

    return {
      picture,
      salience:
        k.focus(74, 106, 32, 26) +
        k.focus(84, 148, 42, 46, 0.96) +
        k.focus(cx - 2, 58, 46, 36, 0.88) +
        k.mark(filingsD, 0.92, 2.2) +
        k.mark(cord + ring, 0.65, 2) +
        keyWrap(k.mark(keySolid, 1, 2.4)),
      direction:
        k.dir(tableD, 2) +
        k.dir(fTopLeft, -14) +
        k.dir(fTopRight, 20) +
        k.dir(fLitShelf, -56) +
        k.dir(fMidFront, 12) +
        k.dir(fDarkRight, 58) +
        k.dir(fUnderLeft, 24) +
        k.dir(fUnderRight, -28) +
        keyWrap(k.dir(shaft, 58) + k.dir(bit, -32) + k.around(0, 14, 16, 14)),
      crisp: keyWrap(k.mark(keySolid, 0.95) + k.mark(bowHole)) + k.mark(stoneD, 0.9),
      specks,
    };
  },
};
