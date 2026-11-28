import { circle, crescent, type Pt, star4 } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const ABYSS = "#030509";
const f1 = (v: number) => Math.round(v * 10) / 10;

type SpineSample = {
  readonly x: number;
  readonly y: number;
  readonly tx: number;
  readonly ty: number;
  readonly w: number;
  readonly lx: number;
  readonly ly: number;
  readonly rx: number;
  readonly ry: number;
};

/** Build a smoothly tapering serpent ribbon along a sampled spine, sliceable into depth-ordered runs. */
const buildSpine = (pts: ReadonlyArray<Pt>, w0: number, w1: number): ReadonlyArray<SpineSample> => {
  const last = pts.length - 1;
  return pts.map(([x, y], i) => {
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(last, i + 1)]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const tx = (b[0] - a[0]) / len;
    const ty = (b[1] - a[1]) / len;
    const u = i / last;
    const w = w0 + (w1 - w0) * Math.pow(u, 0.84);
    return {
      x,
      y,
      tx,
      ty,
      w,
      lx: x - ty * w,
      ly: y + tx * w,
      rx: x + ty * w,
      ry: y - tx * w,
    };
  });
};

const ribbonRun = (spine: ReadonlyArray<SpineSample>, from: number, to: number, ribStride = 2) => {
  const seg = spine.slice(from, to + 1);
  const left = seg.map((s) => `${f1(s.lx)} ${f1(s.ly)}`);
  const right = seg.map((s) => `${f1(s.rx)} ${f1(s.ry)}`);
  const hiOuter = seg.map((s) => `${f1(s.x + s.ty * s.w * 0.88)} ${f1(s.y - s.tx * s.w * 0.88)}`);
  const hiInner = seg.map((s) => `${f1(s.x + s.ty * s.w * 0.24)} ${f1(s.y - s.tx * s.w * 0.24)}`);
  // Smooth continuous ventral underside line (no stepped polygon blocks).
  const bellyPts = seg.map((s) => `${f1(s.x - s.ty * s.w * 0.56)} ${f1(s.y + s.tx * s.w * 0.56)}`);
  const bellyMidW = seg[Math.floor(seg.length / 2)]!.w;
  // Curved cross-contour strokes wrapping cleanly INSIDE the serpent's round underside.
  const ribs: string[] = [];
  for (let k = 1; k < seg.length - 1; k++) {
    const idx = from + k;
    const s = seg[k]!;
    if (idx % ribStride === 0 && s.w > 4.2) {
      const x0 = s.x - s.ty * s.w * 0.78;
      const y0 = s.y + s.tx * s.w * 0.78;
      const xc = s.x - s.ty * s.w * 0.14 + s.tx * s.w * 0.32;
      const yc = s.y + s.tx * s.w * 0.14 + s.ty * s.w * 0.32;
      const x1 = s.x + s.ty * s.w * 0.28;
      const y1 = s.y - s.tx * s.w * 0.28;
      ribs.push(`M${f1(x0)} ${f1(y0)}Q${f1(xc)} ${f1(yc)} ${f1(x1)} ${f1(y1)}`);
    }
  }
  const mid = seg[Math.floor(seg.length / 2)]!;
  // Along the coil's sweep so base strokes follow the sleek serpent form cleanly.
  const alongAngle = Math.round((Math.atan2(mid.ty, mid.tx) * 180) / Math.PI);
  return {
    outline: `M${left.join("L")}L${[...right].reverse().join("L")}Z`,
    rails: `M${left.join("L")}M${right.join("L")}`,
    rightRail: `M${right.join("L")}`,
    highlight: `M${hiOuter.join("L")}L${[...hiInner].reverse().join("L")}Z`,
    bellyLine: `M${bellyPts.join("L")}`,
    bellyMidW,
    ribs: ribs.join(""),
    alongAngle,
  };
};

/**
 * Undertow: beneath a breaking surface, a deep conical serpent-whirlpool drags a glowing card
 * down into a tightening, darkening funnel. Move an enemy card.
 */
export const undertow: ArtPiece = {
  focus: [52, 214],
  draw: (p) => {
    const cx = 79;
    const deep = p.mix(p.body, ABYSS, 0.72);
    const abyss = p.mix(p.body, ABYSS, 0.93);
    const seaLip = p.mix(p.body, p.accent, 0.32);
    const farSea = p.mix(p.body, p.accent, 0.22);
    const lowerSea = p.mix(p.body, ABYSS, 0.48);
    const splashBody = p.mix(p.body, p.accent, 0.68);
    const cardFace = p.mix(p.ink, p.light, 0.22);
    const cardShade = p.mix(p.body, p.accent, 0.38);

    // --- Sky: crescent moon in open upper-right sky + sparse 4-point stars.
    const moonX = 119;
    const moonY = 39;
    const skyStars = p.tiny
      ? ""
      : p.lfill(
          star4(32, 34, 2.8, 0.2) +
            star4(56, 24, 2.1, 0.2) +
            star4(94, 22, 2.4, 0.2) +
            star4(24, 54, 2.0, 0.2) +
            star4(138, 54, 2.2, 0.2),
          0.74,
        );
    const sky =
      p.scumble(moonX - 4, moonY + 4, 22, 14, { color: p.accent, pressure: 0.14, angle: -12 }) +
      skyStars +
      p.glow(moonX, moonY, p.tiny ? 20 : 15, p.tiny ? 0.54 : 0.44, p.light) +
      p.pencil(crescent(moonX, moonY, 6.8, 1.44), { color: p.light, pressure: 1, angle: -34 });

    // --- Far sea swell behind the plunging waterline.
    const farCrest = "M-14 67.5C6 65.5 26 66 46 69C68 72 92 72 116 68C136 64.5 156 65.5 174 67.5";
    const farWaterShape = `${farCrest}L174 88L-14 88Z`;
    const moonShimmer = "M112 73H125M115 77H126";
    const farWater =
      p.dark(farWaterShape, deep) +
      p.pencil(farWaterShape, { color: farSea, pressure: 0.54, angle: 2 }) +
      (p.tiny
        ? ""
        : p.line(farCrest, { color: p.light, weight: "f", opacity: 0.46 }) +
          p.line(moonShimmer, { color: p.light, weight: "f", opacity: 0.54, taper: "both" }));

    // --- Foreground plunging waterline & horizontal scumbled sea all the way down.
    const surfaceLine =
      "M-14 74.5C4 72 20 71 36 74C50 76 59 85 73 88C88 90 102 77 122 74C138 71 156 72 174 74.5";
    const waterVolume = `${surfaceLine}L174 248L-14 248Z`;
    const upperSea = `${surfaceLine}L174 148L-14 148Z`;
    const crestGlints =
      "M6 79Q22 77 38 80M116 80Q134 77 152 79M12 87Q28 86 42 89M118 88Q134 86 148 88";

    const sea =
      p.dark(waterVolume, deep) +
      // Full-height horizontal sea strokes so lower water never falls back to bare diagonal sky.
      p.pencil(waterVolume, { color: lowerSea, pressure: 0.36, angle: 2 }) +
      p.pencil(upperSea, {
        color: seaLip,
        pressure: 0.52,
        angle: 2,
        fade: { top: 24 },
      }) +
      p.scumble(24, 96, 34, 14, { color: seaLip, pressure: 0.36, angle: 2 }) +
      p.scumble(136, 94, 32, 14, { color: seaLip, pressure: 0.36, angle: -2 }) +
      (p.tiny
        ? ""
        : p.line(crestGlints, { color: p.light, weight: "f", opacity: 0.52, taper: "both" }));

    // --- Tapered conical whirlpool funnel with swirling elliptical scumbles & pale crest arcs.
    const funnelCone =
      "M8 86C24 128 46 168 68 202C74 211 77 217 79 221C81 217 84 211 90 202C112 168 134 128 150 86Z";

    const funnelRings = [
      { cy: 112, rx: 62, ry: 18, rim: 0.62 },
      { cy: 140, rx: 47, ry: 14.5, rim: 0.68 },
      { cy: 168, rx: 34, ry: 11, rim: 0.6 },
      { cy: 191, rx: 22, ry: 7.2, rim: 0.46 },
    ] as const;

    const funnel =
      p.pencil(funnelCone, { color: abyss, pressure: 0.72, angle: 2 }) +
      p.scumble(cx, 112, 58, 17, { color: seaLip, pressure: 0.42, angle: 2 }) +
      p.scumble(cx, 142, 44, 13, {
        color: p.mix(p.body, p.accent, 0.28),
        pressure: 0.38,
        angle: -2,
      }) +
      (p.tiny
        ? ""
        : funnelRings
            .map((r, i) => {
              const backArc = `M${f1(cx - r.rx * 0.92)} ${f1(r.cy + r.ry * 0.08)}A${r.rx} ${r.ry} 0 0 1 ${f1(cx + r.rx * 0.92)} ${f1(r.cy + r.ry * 0.08)}`;
              const frontArc = `M${f1(cx - r.rx * 0.86)} ${f1(r.cy + r.ry * 0.22)}A${r.rx} ${r.ry} 0 0 0 ${f1(cx + r.rx * 0.86)} ${f1(r.cy + r.ry * 0.22)}`;
              return (
                p.line(backArc, {
                  color: p.light,
                  weight: i < 2 ? 1.35 : 1.0,
                  opacity: r.rim * 0.82,
                  taper: "both",
                }) +
                p.line(frontArc, {
                  color: i < 2 ? p.light : p.accent,
                  weight: i < 2 ? 1.6 : 1.25,
                  opacity: Math.min(0.92, r.rim + 0.14),
                  taper: "both",
                })
              );
            })
            .join(""));

    const currentArc = (r0: number, y0: number, turns: number, rot: number) => {
      const pts: string[] = [];
      for (let i = 0; i <= 22; i++) {
        const u = i / 22;
        const a = rot + u * Math.PI * 2 * turns;
        const r = r0 * (1 - u * 0.82);
        const y = y0 + u * 96;
        pts.push(`${f1(cx + r * Math.cos(a))} ${f1(y + r * 0.36 * Math.sin(a))}`);
      }
      return "M" + pts.join("L");
    };
    const currents = p.tiny
      ? ""
      : p.line(currentArc(68, 104, 1.05, 0.3) + currentArc(64, 110, 1.05, 3.45), {
          color: p.light,
          weight: "f",
          opacity: 0.44,
        });

    // --- Deep tapering conical serpent helix: 2.25 turns plunging from y=118 to y=214.
    const turns = 2.25;
    const startA = -0.05 * Math.PI;
    const spanA = turns * Math.PI * 2;
    const steps = 46;
    const rawPts: Pt[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = startA + u * spanA;
      const r = 59 * Math.pow(1 - 0.85 * u, 1.04);
      const yCenter = 119 + 96 * Math.pow(u, 0.94);
      const sy = 0.41 - 0.04 * u;
      rawPts.push([cx + r * Math.cos(a), yCenter + r * sy * Math.sin(a)]);
    }
    const spine = buildSpine(rawPts, 9.6, 2.2);
    const total = spine.length - 1;
    const idxAt = (angle: number) =>
      Math.max(0, Math.min(total, Math.round(((angle - startA) / spanA) * total)));

    const iFront1End = idxAt(Math.PI);
    const iBack1End = idxAt(Math.PI * 2);
    const iFront2End = idxAt(Math.PI * 3);
    const iBack2End = idxAt(Math.PI * 4);

    // Sleek body strokes along the coil + pale burnished upper ridge + deep ventral shadow + curved wrap ribs staying inside.
    const drawCoil = (
      from: number,
      to: number,
      fillColor: string,
      opts: {
        back?: boolean;
        pressure?: number;
        railScale?: number;
        railColor?: string;
        railOpacity?: number;
        sculpted?: boolean;
        nearHighlightOnly?: boolean;
      } = {},
    ) => {
      const padFrom = Math.max(0, from - 1);
      const padTo = Math.min(total, to + 1);
      const run = ribbonRun(spine, padFrom, padTo, opts.back ? 5 : 2);
      const rw = p.weight("k") * (opts.railScale ?? 1);
      const strokeColor = opts.railColor ?? p.ink;
      const strokeOpacity = opts.railOpacity ?? 1;
      const baseP = opts.pressure ?? 0.76;

      const bodyFill =
        p.dark(run.outline, deep) +
        p.pencil(run.outline, {
          color: fillColor,
          pressure: baseP,
          angle: run.alongAngle,
        }) +
        (opts.sculpted && !p.tiny
          ? p.pencil(run.highlight, {
              color: p.light,
              pressure: 0.82,
              angle: run.alongAngle - 6,
              within: run.outline,
            })
          : "") +
        (opts.sculpted
          ? p.line(run.bellyLine, {
              color: deep,
              weight: f1(run.bellyMidW * (p.tiny ? 0.56 : 0.68)),
              opacity: p.tiny ? 0.54 : 0.72,
              taper: "both",
            })
          : "");

      const wrapRibs =
        p.tiny || opts.back || opts.nearHighlightOnly
          ? ""
          : p.line(run.ribs, {
              color: deep,
              weight: p.size === "medium" ? 0.95 : 0.8,
              opacity: 0.52,
              taper: "end",
            });
      const railsSvg = opts.nearHighlightOnly
        ? p.line(run.rails, {
            color: p.mix(p.body, p.accent, 0.45),
            weight: f1(rw * 0.8),
            opacity: 0.38,
          }) +
          p.line(run.rightRail, {
            color: p.ink,
            weight: f1(rw * 0.85),
            opacity: 0.72,
          })
        : p.line(run.rails, {
            color: strokeColor,
            weight: f1(rw),
            opacity: strokeOpacity,
            restate: !opts.back && (opts.railScale ?? 1) >= 0.95,
          });
      return bodyFill + wrapRibs + railsSvg;
    };

    const back2 = drawCoil(iFront2End, iBack2End, p.mix(p.body, ABYSS, 0.46), {
      back: true,
      pressure: 0.48,
      railScale: 0.62,
      railColor: p.mix(p.body, p.accent, 0.42),
      railOpacity: 0.44,
    });
    const back1 = drawCoil(iFront1End, iBack1End, p.mix(p.body, p.accent, 0.34), {
      back: true,
      pressure: 0.56,
      railScale: 0.78,
      railColor: p.mix(p.ink, p.accent, 0.38),
      railOpacity: 0.64,
    });
    const front3 = drawCoil(iBack2End, total, p.mix(p.body, ABYSS, 0.34), {
      pressure: 0.52,
      railScale: 0.68,
      nearHighlightOnly: true,
    });
    const front2 = drawCoil(iBack1End, iFront2End, p.mix(p.body, p.accent, 0.64), {
      pressure: 0.68,
      railScale: 0.86,
      railOpacity: 0.88,
      sculpted: true,
    });
    const front1 = drawCoil(0, iFront1End, p.accent, {
      pressure: 0.8,
      railScale: 1,
      sculpted: true,
    });

    // --- Serpent head: clean luminous cheek & crisp eye/mouth, shadow kept strictly along the lower jaw.
    const s0 = spine[0]!;
    const s1 = spine[1]!;
    const htx = -s0.tx;
    const hty = -s0.ty;
    const hx = s0.x;
    const hy = s0.y;
    const ax = f1(s0.lx);
    const ay = f1(s0.ly);
    const bx = f1(s0.rx);
    const by = f1(s0.ry);
    const cax = f1(s0.lx + htx * 5);
    const cay = f1(s0.ly + hty * 5);
    const cbx = f1(s0.rx + htx * 6.5);
    const cby = f1(s0.ry + hty * 6.5);
    const headFillPath =
      `M${bx} ${by}` +
      `C${cbx} ${cby} ${f1(hx + 2)} ${f1(hy - 15)} ${f1(hx - 7)} ${f1(hy - 19)}` +
      `L${f1(hx + 4)} ${f1(hy - 23)}` +
      `Q${f1(hx - 8)} ${f1(hy - 24)} ${f1(hx - 20)} ${f1(hy - 18)}` +
      `Q${f1(hx - 29)} ${f1(hy - 15)} ${f1(hx - 37)} ${f1(hy - 9.5)}` +
      `Q${f1(hx - 30)} ${f1(hy - 5.5)} ${f1(hx - 20)} ${f1(hy - 6.5)}` +
      `L${f1(hx - 29)} ${f1(hy + 3)}` +
      `Q${f1(hx - 19)} ${f1(hy + 7.5)} ${f1(hx - 9)} ${f1(hy + 4.5)}` +
      `Q${cax} ${cay} ${ax} ${ay}` +
      `L${f1(s1.lx)} ${f1(s1.ly)}L${f1(s1.rx)} ${f1(s1.ry)}Z`;
    const headStrokePath = headFillPath.replace(/L[^L]*L[^L]*Z$/, "");
    // Narrow lower-jaw underside shadow clear of the eye and cheek.
    const jawShade =
      `M${f1(hx - 29)} ${f1(hy + 3)}Q${f1(hx - 19)} ${f1(hy + 7.5)} ${f1(hx - 9)} ${f1(hy + 4.5)}` +
      `Q${cax} ${cay} ${ax} ${ay}L${f1(hx - 11)} ${f1(hy + 0.5)}Q${f1(hx - 20)} ${f1(hy + 3.2)} ${f1(hx - 29)} ${f1(hy + 3)}Z`;
    const mouthCavity =
      `M${f1(hx - 34)} ${f1(hy - 8.2)}Q${f1(hx - 27)} ${f1(hy - 5.5)} ${f1(hx - 20)} ${f1(hy - 6.5)}` +
      `L${f1(hx - 28.5)} ${f1(hy + 2.2)}Q${f1(hx - 32)} ${f1(hy - 2.5)} ${f1(hx - 34)} ${f1(hy - 8.2)}Z`;
    const eyeSocket = p.tiny
      ? circle(hx - 17.5, hy - 12.2, 3.2)
      : `M${f1(hx - 22)} ${f1(hy - 11.8)}Q${f1(hx - 17.5)} ${f1(hy - 15.2)} ${f1(hx - 13)} ${f1(hy - 12.2)}Q${f1(hx - 17.5)} ${f1(hy - 9.4)} ${f1(hx - 22)} ${f1(hy - 11.8)}Z`;
    const eyeGlow = circle(hx - 18.2, hy - 12, p.tiny ? 1.45 : 1.7);
    const fangs = p.tiny
      ? ""
      : p.pencil(
          `M${f1(hx - 32.5)} ${f1(hy - 7.8)}L${f1(hx - 31.2)} ${f1(hy - 4.2)}L${f1(hx - 29)} ${f1(hy - 6.8)}Z`,
          { color: p.ink, pressure: 1 },
        );
    const head =
      p.dark(mouthCavity, abyss) +
      p.dark(headFillPath, deep) +
      p.pencil(headFillPath, {
        color: p.accent,
        pressure: 0.84,
        angle: -18,
        over: {
          color: p.light,
          pressure: 0.58,
          angle: -12,
          fade: { from: [hx - 14, hy - 22], to: [hx - 14, hy - 4] },
        },
      }) +
      p.pencil(jawShade, { color: deep, pressure: 0.72, angle: -8, within: headFillPath }) +
      (p.tiny
        ? ""
        : p.line(
            `M${f1(hx - 12)} ${f1(hy - 18.5)}Q${f1(hx - 23)} ${f1(hy - 15.8)} ${f1(hx - 33)} ${f1(hy - 10)}`,
            { color: p.light, weight: 1.4, opacity: 0.78, taper: "both" },
          )) +
      fangs +
      p.k(headStrokePath) +
      p.dark(eyeSocket, abyss) +
      p.pencil(eyeGlow, { color: "#FFFFFF", pressure: 1 });

    // --- Dragged card: clean luminous upper face so the occult diamond reads crisply at 150px.
    const cardX = 72;
    const cardY = 134;
    const cardOuter = "M-14 -20H14V20H-14Z";
    const cardInner = "M-10.2 -16H10.2V16H-10.2Z";
    const cardDiamond = "M0 -12.5L6.2 -3.5L0 5.5L-6.2 -3.5Z";
    const cardEmblem = star4(0, -3.5, 4.8, 0.28);
    const draggedCard =
      p.glow(cardX, cardY - 4, p.tiny ? 42 : 25, p.tiny ? 0.78 : 0.5, p.tiny ? p.accent : p.light) +
      `<g transform="translate(${cardX} ${cardY}) rotate(-23)">` +
      p.dark(cardOuter, abyss) +
      p.line(cardOuter, { color: abyss, weight: p.tiny ? 5 : 3.4, pressed: false }) +
      p.pencil(cardOuter, { color: cardFace, pressure: 0.98, angle: 66 }) +
      p.pencil("M-14 6.5H14V20H-14Z", {
        color: cardShade,
        pressure: 0.44,
        angle: 6,
        within: cardOuter,
      }) +
      (p.tiny
        ? p.dark(cardDiamond, p.body)
        : p.line(cardInner, { color: p.body, weight: 1.35, opacity: 0.88 }) +
          p.pencil(cardDiamond, { color: p.body, pressure: 0.96, angle: -42 }) +
          p.pencil(cardEmblem, { color: p.accent, pressure: 1 }) +
          p.pencil(circle(0, -14.2, 1.05), { color: p.body, pressure: 0.85 })) +
      p.line(cardOuter, { weight: p.tiny ? 1.8 : 1.4 }) +
      `</g>`;

    const plungeStreak = p.tiny
      ? ""
      : p.pencil("M68 88C64 97 62 104 62 112C65 104 68 97 73 89Z", {
          color: p.light,
          pressure: 0.58,
          angle: -74,
        }) + p.lfill(circle(58, 99, 1.8) + circle(79, 98, 1.4), 0.78);

    // --- Breaking splash flaring asymmetrically out of the plunging surface trough.
    const splashLobes =
      "M51 85C47 79 44 74 37 72C44 71 49 74 53 78" +
      "C54 70 57 61 65 55C63 62 63 68 66 75" +
      "C71 66 79 58 90 56C85 62 82 69 81 76" +
      "C87 71 93 69 100 70C94 73 91 79 89 85" +
      "C80 90 61 90 51 85Z";
    const splashCrestOutline =
      "M51 85C47 79 44 74 37 72C44 71 49 74 53 78" +
      "C54 70 57 61 65 55C63 62 63 68 66 75" +
      "C71 66 79 58 90 56C85 62 82 69 81 76" +
      "C87 71 93 69 100 70C94 73 91 79 89 85";
    const splashTinyLobes =
      "M50 85C53 74 57 64 66 57C64 65 65 71 68 76C73 67 81 60 91 58C87 66 86 75 88 85C79 90 60 90 50 85Z";
    const foamCollar = "M54 85C64 90.5 81 90.5 89 85C81 87.2 64 87.2 54 85Z";
    const splashHi = "M57 73C58 67 60 62 64 57M71 73C75 66 80 61 88 58";
    const splashDrops = p.tiny ? "" : p.lfill(circle(61, 50, 1.5) + circle(95, 53, 1.5), 0.88);

    const splash = p.tiny
      ? p.pencil(splashTinyLobes, { color: splashBody, pressure: 0.88 }) +
        p.line(splashTinyLobes, { weight: p.weight("m") * 0.85 })
      : p.dark(splashLobes, deep) +
        p.pencil(splashLobes, {
          color: splashBody,
          pressure: 0.72,
          angle: 82,
          over: { color: p.light, pressure: 0.48, angle: -70, fade: { top: 15 } },
        }) +
        p.pencil(foamCollar, { color: p.light, pressure: 0.86, angle: 4 }) +
        p.line(splashHi, { color: p.light, weight: "f", opacity: 0.8, taper: "end" }) +
        p.m(splashCrestOutline) +
        p.line("M54 85C64 90 81 90 89 85", { weight: p.weight("m") * 0.85 }) +
        splashDrops;

    const surfaceRim =
      p.line(surfaceLine, { color: p.light, weight: p.tiny ? 2.4 : 2.1, opacity: 0.54 }) +
      p.k(surfaceLine);

    return (
      sky +
      farWater +
      sea +
      funnel +
      currents +
      back2 +
      back1 +
      plungeStreak +
      draggedCard +
      front3 +
      front2 +
      front1 +
      head +
      surfaceRim +
      splash
    );
  },
  reference: (k) => {
    const cx = 79;
    const [vx, vw] = [k.view.x, k.view.w];
    const xEnd = vx + vw;
    const suit = k.scheme.pattern;

    // Suit-harmonized dark water: on Ember push water to rich deep oxblood/red-orange instead of muddy brown!
    const sea = k.tone(k.local.water);
    const deepSea = k.tone(k.local.deepWater);
    const waterTopCol =
      suit === "ember" ? k.mix(k.suit.mid, k.local.wine, 0.35) : k.mix(sea.mid, k.suit.mid, 0.5);
    const waterMidCol =
      suit === "ember"
        ? k.mix(k.suit.dark, k.local.wine, 0.42)
        : k.mix(deepSea.mid, k.suit.dark, 0.54);
    const waterDeepCol = suit === "ember" ? k.suit.deep : k.mix(deepSea.deep, k.suit.deep, 0.68);
    const crestSheenCol = suit === "ember" ? k.mix(k.suit.bright, k.local.flame, 0.25) : sea.lit;

    // Serpent local colours: green-gold / blue-green scales (cool teal-jade on Ember for hue contrast),
    // pale cream belly (tapered, never a rigid stripe), fiery orange-red crest on head & upper neck.
    const scaleBase =
      suit === "ember"
        ? k.tone(k.mix(k.local.water, "#20A49A", 0.65))
        : k.tone(k.mix(k.local.water, k.local.moss, 0.5));
    const scaleLit =
      suit === "ember" ? k.tone("#6AD2C8") : k.tone(k.mix(k.local.saffron, k.local.leaf, 0.48));
    const belly = k.tone(k.local.bone);
    const cardTone = k.tone(k.local.parchment);
    const finLit = suit === "ember" ? k.local.flame : k.local.flameEdge;
    const finMid = suit === "ember" ? k.local.flameEdge : k.local.ember;
    const finDeep = k.mix(k.local.crimson, k.suit.deep, 0.45);
    const moonlight = k.mix(k.local.moon, k.light, 0.25);

    // 1. Sky & crescent moon.
    const moonX = 119;
    const moonY = 39;

    // 2. Full-bleed sea & lowered plunging waterline.
    const farCrest = `M${vx} 69C6 67 26 67.5 46 70.5C68 73.5 92 73.5 116 69.5C136 66 162 67 ${xEnd} 69`;
    const farWaterShape = `${farCrest}L${xEnd} 92L${vx} 92Z`;
    const surfaceLine = `M${vx} 76.5C4 74 20 73.5 36 76C50 78 60 87 74 90C89 92 103 79 122 76C138 73 162 74 ${xEnd} 76.5`;
    const waterVolume = `${surfaceLine}L${xEnd} 244L${vx} 244Z`;
    const funnelCone =
      "M10 88C26 128 46 168 68 202C74 211 77 217 79 221C81 217 84 211 90 202C112 168 132 128 148 88Z";

    // 3. Conical serpent helix spine matching draw().
    const turns = 2.25;
    const startA = -0.05 * Math.PI;
    const spanA = turns * Math.PI * 2;
    const steps = 46;
    const rawPts: Pt[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = startA + u * spanA;
      const r = 59 * Math.pow(1 - 0.85 * u, 1.04);
      const yCenter = 119 + 96 * Math.pow(u, 0.94);
      const sy = 0.41 - 0.04 * u;
      rawPts.push([cx + r * Math.cos(a), yCenter + r * sy * Math.sin(a)]);
    }
    const spine = buildSpine(rawPts, 10.2, 2.5);
    const total = spine.length - 1;
    const idxAt = (angle: number) =>
      Math.max(0, Math.min(total, Math.round(((angle - startA) / spanA) * total)));

    const iFront1End = idxAt(Math.PI);
    const iBack1End = idxAt(Math.PI * 2);
    const iFront2End = idxAt(Math.PI * 3);
    const iBack2End = idxAt(Math.PI * 4);

    /** Tapered tubular strip along a slice of spine, swelling in the middle and pinching cleanly to zero at ends. */
    const taperedStrip = (
      seg: ReadonlyArray<SpineSample>,
      offsetFrac: number,
      maxHalfW: number,
      startFrac: number,
      endFrac: number,
    ) => {
      const sub = seg.slice(
        Math.floor(seg.length * startFrac),
        Math.max(2, Math.ceil(seg.length * endFrac)),
      );
      if (sub.length < 2) return "";
      const a: string[] = [];
      const b: string[] = [];
      for (let j = 0; j < sub.length; j++) {
        const s = sub[j]!;
        const t = j / (sub.length - 1);
        const env = Math.sin(t * Math.PI);
        const hw = s.w * maxHalfW * env;
        const cx0 = s.x + s.ty * s.w * offsetFrac;
        const cy0 = s.y - s.tx * s.w * offsetFrac;
        a.push(`${f1(cx0 - s.ty * hw)} ${f1(cy0 + s.tx * hw)}`);
        b.push(`${f1(cx0 + s.ty * hw)} ${f1(cy0 - s.tx * hw)}`);
      }
      return `M${a.join("L")}L${[...b].reverse().join("L")}Z`;
    };

    const paintCoil = (
      from: number,
      to: number,
      tier: "back2" | "back1" | "front3" | "front2" | "front1",
    ) => {
      const padFrom = Math.max(0, from - 1);
      const padTo = Math.min(total, to + 1);
      const run = ribbonRun(spine, padFrom, padTo, 2);
      const seg = spine.slice(padFrom, padTo + 1);

      if (tier === "back2" || tier === "back1") {
        // Back coil rises visibly behind the left edge of the card so the wrapping action reads clearly at 107px!
        const col =
          tier === "back1"
            ? k.mix(scaleBase.lit, waterDeepCol, suit === "veil" ? 0.14 : 0.22)
            : k.mix(scaleBase.mid, waterDeepCol, 0.48);
        const topLit = taperedStrip(seg, -0.35, 0.44, 0.04, 0.82);
        return (
          k.fill(run.outline, col) +
          (topLit
            ? k.clip(
                run.outline,
                k.soft(
                  k.fill(
                    topLit,
                    scaleLit.lit,
                    tier === "back1" ? (suit === "veil" ? 0.85 : 0.74) : 0.35,
                  ),
                  1.3,
                ),
              )
            : "")
        );
      }

      // Cylindrical 3D form with painterly scale variation patches (never a flat airbrushed tube).
      const baseGrad =
        tier === "front1"
          ? k.lin(
              [136, 118],
              [22, 140],
              [
                [0, scaleBase.lit],
                [0.45, scaleBase.mid],
                [0.82, scaleBase.shadow],
                [1, k.mix(scaleBase.deep, waterDeepCol, 0.55)],
              ],
            )
          : tier === "front2"
            ? k.lin(
                [112, 160],
                [44, 174],
                [
                  [0, scaleBase.lit],
                  [0.55, scaleBase.mid],
                  [1, waterDeepCol],
                ],
              )
            : scaleBase.deep;

      const topLitPlane = taperedStrip(seg, 0.22, 0.44, 0.05, 0.78);
      const bellyPlane = taperedStrip(seg, -0.58, 0.32, 0.06, 0.7);
      const undersideShade = taperedStrip(seg, 0.68, 0.36, 0.14, 0.96);
      // Varied brushy scale dabs along the coil so the painter lays rich textured strokes along the body!
      let scaleDabs = "";
      if (tier === "front1" || tier === "front2") {
        for (let j = 2; j < seg.length - 2; j += 2) {
          const s = seg[j]!;
          const tone = j % 4 === 0 ? scaleLit.glint : scaleBase.deep;
          const op = j % 4 === 0 ? 0.45 : 0.32;
          scaleDabs += `<ellipse cx="${f1(s.x)}" cy="${f1(s.y)}" rx="${f1(s.w * 0.72)}" ry="${f1(s.w * 0.32)}" transform="rotate(${f1((Math.atan2(s.ty, s.tx) * 180) / Math.PI)} ${f1(s.x)} ${f1(s.y)})" fill="${tone}" opacity="${op}"/>`;
        }
      }

      let dorsalFin = "";
      if (tier === "front1") {
        const finSeg = seg.slice(0, Math.min(seg.length, 6));
        const basePts = finSeg.map(
          (s) => `${f1(s.x + s.ty * s.w * 0.55)} ${f1(s.y - s.tx * s.w * 0.55)}`,
        );
        const tipPts = finSeg.map((s, j) => {
          const t = j / Math.max(1, finSeg.length - 1);
          const h = (1 - t) * 7.5 + 1.0;
          const jag = j % 2 === 0 ? 1.12 : 0.72;
          return `${f1(s.x + s.ty * (s.w + h * jag))} ${f1(s.y - s.tx * (s.w + h * jag))}`;
        });
        const finPath = `M${basePts.join("L")}L${[...tipPts].reverse().join("L")}Z`;
        dorsalFin = k.fill(
          finPath,
          k.lin(
            [140, 118],
            [116, 152],
            [
              [0, finLit],
              [0.55, finMid],
              [1, finDeep],
            ],
          ),
        );
      }

      const castShadow =
        tier === "front1"
          ? `<g transform="translate(0 7)">${k.soft(k.fill(run.outline, waterDeepCol, 0.62), 3.2)}</g>`
          : "";

      return (
        castShadow +
        dorsalFin +
        k.fill(run.outline, baseGrad) +
        k.clip(
          run.outline,
          (topLitPlane
            ? k.soft(k.fill(topLitPlane, scaleLit.lit, tier === "front1" ? 0.82 : 0.52), 1.4)
            : "") +
            (bellyPlane
              ? k.soft(k.fill(bellyPlane, belly.lit, tier === "front1" ? 0.78 : 0.48), 1.1)
              : "") +
            k.soft(scaleDabs, 0.8) +
            (undersideShade ? k.soft(k.fill(undersideShade, waterDeepCol, 0.68), 1.6) : "") +
            (tier === "front1"
              ? k.soft(
                  `<ellipse cx="22" cy="134" rx="16" ry="16" fill="${waterDeepCol}" opacity="0.72"/>`,
                  4,
                )
              : ""),
        )
      );
    };

    // 4. Sleek sculpted serpent head (no cartoon grin/fang!) with broad lit snout plane and interrupted neck crest.
    const s0 = spine[0]!;
    const s1 = spine[1]!;
    const s2 = spine[2]!;
    const htx = -s0.tx;
    const hty = -s0.ty;
    const hx = s0.x;
    const hy = s0.y;
    const ax = f1(s0.lx);
    const ay = f1(s0.ly);
    const bx = f1(s0.rx);
    const by = f1(s0.ry);
    const cax = f1(s0.lx + htx * 5);
    const cay = f1(s0.ly + hty * 5);
    const cbx = f1(s0.rx + htx * 6.5);
    const cby = f1(s0.ry + hty * 6.5);
    const headPath =
      `M${bx} ${by}` +
      `C${cbx} ${cby} ${f1(hx + 4)} ${f1(hy - 13)} ${f1(hx - 6)} ${f1(hy - 19)}` +
      `C${f1(hx - 15)} ${f1(hy - 23)} ${f1(hx - 27)} ${f1(hy - 19)} ${f1(hx - 37)} ${f1(hy - 10.5)}` +
      `C${f1(hx - 32)} ${f1(hy - 5)} ${f1(hx - 21)} ${f1(hy - 2.5)} ${f1(hx - 12)} ${f1(hy + 1.5)}` +
      `Q${cax} ${cay} ${ax} ${ay}` +
      `L${f1(s1.lx)} ${f1(s1.ly)}L${f1(s1.rx)} ${f1(s1.ry)}Z`;
    const neckBridge = `M${f1(s0.lx)} ${f1(s0.ly)}L${f1(s2.lx)} ${f1(s2.ly)}L${f1(s2.rx)} ${f1(s2.ry)}L${f1(s0.rx)} ${f1(s0.ry)}Z`;
    const headCrest =
      `M${f1(hx - 15)} ${f1(hy - 18.5)}` +
      `C${f1(hx - 4)} ${f1(hy - 29)} ${f1(hx + 5)} ${f1(hy - 29)} ${f1(hx + 12)} ${f1(hy - 26)}` +
      `L${f1(hx + 7)} ${f1(hy - 19)}` +
      `L${f1(hx + 15)} ${f1(hy - 15)}` +
      `L${f1(hx + 9)} ${f1(hy - 9)}` +
      `L${f1(hx + 2)} ${f1(hy - 6)}Z`;
    const headLitPlane =
      `M${f1(hx - 36)} ${f1(hy - 10.5)}C${f1(hx - 25)} ${f1(hy - 20)} ${f1(hx - 12)} ${f1(hy - 22)} ${f1(hx - 2)} ${f1(hy - 16)}` +
      `C${f1(hx - 9)} ${f1(hy - 10)} ${f1(hx - 22)} ${f1(hy - 8)} ${f1(hx - 36)} ${f1(hy - 10.5)}Z`;
    const headShadowPlane =
      `M${f1(hx - 31)} ${f1(hy - 5)}C${f1(hx - 21)} ${f1(hy - 1)} ${f1(hx - 11)} ${f1(hy + 2)} ${ax} ${ay}` +
      `L${f1(hx - 3)} ${f1(hy - 4)}C${f1(hx - 12)} ${f1(hy - 4)} ${f1(hx - 22)} ${f1(hy - 5)} ${f1(hx - 31)} ${f1(hy - 5)}Z`;
    const eyeSocket = circle(hx - 18.5, hy - 13, 2.4);
    const eyeIris = circle(hx - 19, hy - 13, 1.35);

    // 5. Dragged sunken card (the brightest value in the underwater scene, with a real coil shadow across its lower edge).
    const cardX = 72;
    const cardY = 132;
    const placeCard = (svg: string) =>
      `<g transform="translate(${cardX} ${cardY}) rotate(-23)">${svg}</g>`;
    const cardOuter = "M-15 -21H15V21H-15Z";
    const cardInner = "M-11 -17H11V17H-11Z";
    const cardDiamond = "M0 -12.5L6.5 -3.5L0 5.5L-6.5 -3.5Z";
    const cardEmblem = star4(0, -3.5, 4.4, 0.28);

    // 6. Broken asymmetric foam spray trailing to the right & sweeping diagonally down toward the card (no symmetric crown or round droplets!).
    const foamBase = "M46 86C58 80 78 78 98 83C94 89 76 92 58 90Z";
    const foamPlume =
      "M50 86C56 77 68 70 84 68C79 74 80 78 88 79C96 76 105 76 112 78C100 84 82 88 50 86Z";
    const plungeTrail = "M76 85C68 95 61 105 56 116C64 108 72 99 82 87Z";
    const brokenSpray = "M86 66L94 63L91 67ZM98 71L107 69L103 73ZM58 75L64 71L62 76Z";

    // Subtle pulling current arcs sweeping down into the whirlpool around the card.
    const swirlArcs = k.soft(
      `<path d="M24 114A58 16 0 0 0 134 114" fill="none" stroke="${crestSheenCol}" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="16 14 10 18" opacity="0.4"/>` +
        `<path d="M38 144A44 13 0 0 0 120 144" fill="none" stroke="${crestSheenCol}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="14 16 14 14" opacity="0.32"/>` +
        `<path d="M50 172A30 9 0 0 0 108 172" fill="none" stroke="${crestSheenCol}" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="10 12 12 10" opacity="0.28"/>`,
      1.8,
    );

    const front1Run = ribbonRun(spine, 0, Math.min(total, iFront1End + 1), 2);
    const front2Run = ribbonRun(
      spine,
      Math.max(0, iBack1End - 1),
      Math.min(total, iFront2End + 1),
      2,
    );
    const plungeFlowPts: ReadonlyArray<Pt> = [
      [88, 72],
      [74, 86],
      [64, 102],
      [58, 116],
    ];

    const picture =
      // 1. Suit night sky & crescent moon.
      k.sky({
        horizon: 74,
        lift: 0.46,
        glow: { at: [moonX, moonY], r: 62, color: moonlight, strength: 0.42 },
      }) +
      k.fill(crescent(moonX, moonY, 6.5, 1.44), "#FFFDF4") +
      // 2. Far sea & rich suit-dominant underwater volume.
      k.fill(
        farWaterShape,
        k.lin(
          [0, 68],
          [0, 90],
          [
            [0, waterTopCol],
            [1, waterDeepCol],
          ],
        ),
      ) +
      k.line(farCrest, k.mix(k.local.foam, k.light, 0.35), 1.2, 0.48) +
      k.fill(
        waterVolume,
        k.lin(
          [0, 76],
          [0, 240],
          [
            [0, waterTopCol],
            [0.24, waterMidCol],
            [0.64, waterDeepCol],
            [1, k.suit.deep],
          ],
        ),
      ) +
      k.clip(waterVolume, k.soft(k.line(surfaceLine, crestSheenCol, 14, 0.52), 4.5)) +
      // Plunging whirlpool funnel depth & soft pulling current wisps.
      k.soft(k.fill(funnelCone, k.suit.deep, 0.78), 3.8) +
      k.glow(cx, 126, 52, k.suit.bright, 0.24) +
      swirlArcs +
      // 3. Back coils of the serpent wrapping visibly behind the left edge of the submerging card!
      paintCoil(iFront2End, iBack2End, "back2") +
      paintCoil(iFront1End, iBack1End, "back1") +
      // Diagonal broken foam plunge trail pulling down toward the sinking card.
      k.soft(k.fill(plungeTrail, k.local.foam, 0.65), 1.4) +
      // 4. Bright sunken card being pulled under, with cast shadow across its lower edge from the wrapping front coil.
      k.glow(cardX, cardY - 4, 30, k.light, 0.45) +
      placeCard(
        k.soft(k.fill("M-17 -23H17V23H-17Z", waterDeepCol, 0.85), 2.0) +
          k.fill(
            cardOuter,
            k.lin(
              [-12, -20],
              [14, 20],
              [
                [0, "#FFFDF6"],
                [0.45, cardTone.glint],
                [0.82, cardTone.lit],
                [1, cardTone.mid],
              ],
            ),
          ) +
          k.line(cardInner, k.suit.mid, 1.2, 0.68) +
          k.fill(cardDiamond, k.suit.dark) +
          k.fill(cardEmblem, k.local.flameCore, 0.9) +
          k.clip(cardOuter, k.soft(k.fill("M-18 6H18V24H-18Z", waterDeepCol, 0.62), 2.8)),
      ) +
      // 5. Front coils turning through 3D shadow + fiery crest + sculpted serpent head.
      paintCoil(iBack2End, total, "front3") +
      paintCoil(iBack1End, iFront2End, "front2") +
      paintCoil(0, iFront1End, "front1") +
      // Fiery orange-red dorsal crest crowning the head (interrupted near jaw so the head leads the eye).
      k.fill(
        headCrest,
        k.lin(
          [hx + 6, hy - 28],
          [hx - 8, hy - 8],
          [
            [0, k.local.flame],
            [0.42, finLit],
            [0.82, finMid],
            [1, finDeep],
          ],
        ),
      ) +
      k.line(
        `M${f1(hx - 8)} ${f1(hy - 21)}L${f1(hx + 8)} ${f1(hy - 26)}`,
        k.local.flameCore,
        1.2,
        0.82,
      ) +
      // Sleek sculpted serpent head with broad lit snout plane and shadowed jaw.
      k.fill(neckBridge, scaleBase.mid) +
      k.fill(
        headPath,
        k.lin(
          [hx - 24, hy - 20],
          [hx - 4, hy + 8],
          [
            [0, scaleBase.lit],
            [0.52, scaleBase.mid],
            [1, scaleBase.mid],
          ],
        ),
      ) +
      k.clip(
        headPath,
        k.soft(k.fill(headLitPlane, scaleLit.glint, 0.9), 1.0) +
          k.soft(k.fill(headShadowPlane, scaleBase.deep, 0.72), 1.2),
      ) +
      k.fill(eyeSocket, k.suit.deep) +
      k.fill(eyeIris, k.local.flame) +
      k.fill(circle(hx - 19.2, hy - 13.3, 0.65), "#FFFFFF") +
      // 6. Broken asymmetric foaming splash trailing off to one side.
      k.soft(k.line(surfaceLine, k.local.foam, 2.2, 0.72), 0.7) +
      k.soft(k.fill(foamBase, k.local.foam, 0.82), 1.6) +
      k.fill(
        foamPlume,
        k.lin(
          [82, 68],
          [64, 90],
          [
            [0, "#FFFFFF"],
            [0.55, k.local.foam],
            [1, crestSheenCol],
          ],
        ),
      ) +
      k.soft(k.fill(brokenSpray, "#FFFFFF", 0.85), 0.5);

    return {
      picture,
      salience:
        k.focus(80, 128, 48, 44) +
        k.focus(70, 80, 32, 18, 0.78) +
        k.mark(front1Run.outline, 0.82, 2.5) +
        k.mark(front2Run.outline, 0.62, 2) +
        k.mark(headPath + headCrest, 0.95, 2.5) +
        placeCard(k.mark(cardOuter, 1, 2.5)),
      direction:
        k.dir(waterVolume, 2) +
        k.around(cx, 138, 66, 36, 0.5) +
        k.flow(plungeFlowPts, 18) +
        k.flow(rawPts.slice(0, iFront1End + 1), 22) +
        k.flow(rawPts.slice(iBack1End, iFront2End + 1), 16) +
        k.dir(headPath, -18) +
        k.dir(headCrest, -28) +
        placeCard(k.dir(cardOuter, 67)),
      crisp:
        placeCard(k.mark(cardOuter) + k.mark(cardDiamond)) +
        k.mark(headPath, 0.82) +
        k.mark(headCrest, 0.85) +
        k.mark(eyeSocket, 1, 0.6),
    };
  },
};
