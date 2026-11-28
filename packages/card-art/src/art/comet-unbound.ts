import { circle, polar, type Pt, ribbon, sample, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const GOLD_DEEP = "#B97D1E";
const GOLD_WARM = "#E5A435";
const HOT = "#FFFBF0";
const VOID = "#090714";
const GROUND_INDIGO = "#1F1B4A";
const CARD_FACE = "#3D3272";
const CARD_SHADE = "#221B48";
const CHAIN_INK = "#D8D0C2";
const TRAJ_ANGLE = -71;

const f1 = (v: number) => Math.round(v * 10) / 10;

const polyPath = (pts: ReadonlyArray<Pt>) =>
  "M" + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L") + "Z";

/** Offset a polyline perpendicular to the trajectory, starting near the head and tapering up the tail. */
const streakCurve = (
  pts: ReadonlyArray<Pt>,
  fromFrac: number,
  toFrac: number,
  offStart: number,
  offEnd: number,
) => {
  const n = pts.length - 1;
  const i0 = Math.max(0, Math.floor(fromFrac * n));
  const i1 = Math.min(n, Math.ceil(toFrac * n));
  let d = "";
  for (let i = i0; i <= i1; i++) {
    const u = i1 === i0 ? 0 : (i - i0) / (i1 - i0);
    const [x, y] = pts[i]!;
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(n, i + 1)]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [nx, ny] = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
    const off = offStart + (offEnd - offStart) * u;
    d += `${i === i0 ? "M" : "L"}${f1(x + nx * off)} ${f1(y + ny * off)}`;
  }
  return d;
};

/**
 * The Comet Unbound: a blazing comet snaps its binding chain near the top of the sky and plunges
 * diagonally into the horizon in a dramatic starburst, shattering cards outward.
 */
export const cometUnbound: ArtPiece = {
  focus: [34, 192],
  draw: (p) => {
    const tiny = p.tiny;
    const large = p.size === "large";
    const groundY = 182;
    const ix = 66;
    const iy = 177;
    const hx = 70;
    const hy = 167;

    // Monotonic diagonal trajectory from comet head up-right to a tapered wisp.
    const corePts = sample(
      [
        [hx, hy],
        [83, 127],
        [96, 86],
        [109, 48],
        [121, 18],
      ],
      4,
    );
    const plumeUpper = sample(
      [
        [hx - 3, hy - 4],
        [79, 126],
        [90, 86],
        [100, 48],
      ],
      4,
    );
    const plumeLong = sample(
      [
        [hx, hy - 2],
        [85, 124],
        [100, 80],
        [114, 40],
        [126, 12],
      ],
      4,
    );
    const detachedStreak = sample(
      [
        [82, 108],
        [92, 74],
        [102, 42],
      ],
      4,
    );

    // --- Broken chain in the upper third: lightly pencilled links snapping apart ---
    const linkW = p.weight("m") * 0.92;
    const ovalLink = (x: number, y: number, a: number) => {
      const d = "M-4.6 -3.8H4.6A3.8 3.8 0 0 1 4.6 3.8H-4.6A3.8 3.8 0 0 1 -4.6 -3.8Z";
      return (
        `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})">` +
        p.line(d, { color: VOID, weight: linkW + 1.8, pressed: false }) +
        p.line(d, { color: CHAIN_INK, weight: linkW, opacity: 0.68, pressed: false }) +
        `</g>`
      );
    };
    const pinLink = (x: number, y: number, a: number) => {
      const d = "M-5.2 0H5.2";
      return (
        `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})">` +
        p.line(d, { color: VOID, weight: linkW + 1.8, pressed: false }) +
        p.line(d, { color: CHAIN_INK, weight: linkW, opacity: 0.72, pressed: false }) +
        `</g>`
      );
    };
    const snappedEndLink = (x: number, y: number, a: number, flip = 1) => {
      const d = "M2.8 -4.4C-1 -5.2 -7.4 -4.6 -7.4 0C-7.4 4.6 -1 5.2 3.2 4.2";
      const tips = "M2.8 -4.4L6.4 -6.8M3.2 4.2L6.6 6.4";
      return (
        `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)}) scale(${flip} 1)">` +
        p.line(d, { color: VOID, weight: linkW + 2.0, pressed: false }) +
        p.line(d, { color: CHAIN_INK, weight: linkW, opacity: 0.74, pressed: false }) +
        p.line(tips, { color: p.light, weight: linkW * 0.95, taper: "end" }) +
        `</g>`
      );
    };

    const buildChainEnd = (
      ovals: ReadonlyArray<readonly [number, number, number]>,
      snapped: readonly [number, number, number],
      flip: 1 | -1,
    ) => {
      const all = [...ovals, snapped];
      const ovalSvg = ovals.map(([x, y, a]) => ovalLink(x, y, a)).join("");
      const snapSvg = snappedEndLink(snapped[0], snapped[1], snapped[2], flip);
      let pinSvg = "";
      for (let i = 0; i < all.length - 1; i++) {
        const [x0, y0] = all[i]!;
        const [x1, y1] = all[i + 1]!;
        const ang = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
        pinSvg += pinLink((x0 + x1) / 2, (y0 + y1) / 2, ang);
      }
      return ovalSvg + snapSvg + pinSvg;
    };

    const leftChain = buildChainEnd(
      [
        [20, 66, -16],
        [37, 60, -18],
      ],
      [54, 56, 12],
      1,
    );
    const rightChain = buildChainEnd(
      [
        [147, 84, 22],
        [134, 75, 28],
      ],
      [122, 66, 22],
      -1,
    );

    const looseLink = (x: number, y: number, a: number) =>
      `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})">` +
      p.line("M-5.4 -2.8C-1.2 -5.6 4.8 -3.8 5.8 1.0", {
        color: VOID,
        weight: linkW + 2.0,
        pressed: false,
      }) +
      p.line("M-5.4 -2.8C-1.2 -5.6 4.8 -3.8 5.8 1.0", {
        color: CHAIN_INK,
        weight: linkW * 0.92,
        opacity: 0.78,
        pressed: false,
      }) +
      `</g>`;

    const chainMarkup = tiny
      ? ""
      : leftChain +
        rightChain +
        looseLink(74, 44, -26) +
        p.pencil(star4(62, 57, 3.6, 0.24) + star4(115, 62, 3.2, 0.24), {
          color: p.light,
          pressure: 1,
        });

    // --- Dramatic radiating starburst on the horizon ---
    const burstPoly = (
      cx: number,
      cy: number,
      radii: ReadonlyArray<readonly [number, number]>,
      innerR: number,
    ) => {
      const pts: Pt[] = [];
      for (let i = 0; i < radii.length; i++) {
        const [ang, r] = radii[i]!;
        pts.push(polar(cx, cy, r, ang));
        const next = radii[(i + 1) % radii.length]!;
        let delta = next[0] - ang;
        if (delta <= 0) delta += 360;
        const midAng = ang + delta / 2;
        pts.push(polar(cx, cy, innerR, midAng));
      }
      return polyPath(pts);
    };

    const tinyBoost = tiny ? 1.15 : 1;
    const outerSpikes: ReadonlyArray<readonly [number, number]> = [
      [-88, 52 * tinyBoost],
      [-68, 40 * tinyBoost],
      [-48, 56 * tinyBoost],
      [-26, 38 * tinyBoost],
      [-6, 50 * tinyBoost],
      [18, 42 * tinyBoost],
      [44, 54 * tinyBoost],
      [68, 42 * tinyBoost],
      [87, 58 * tinyBoost],
      [118, 15 * tinyBoost],
      [168, 11 * tinyBoost],
      [-156, 11 * tinyBoost],
      [-114, 15 * tinyBoost],
    ];
    const innerSpikes: ReadonlyArray<readonly [number, number]> = outerSpikes.map(([a, r]) => [
      a,
      r * 0.56,
    ]);

    const outerBurst = burstPoly(ix, iy, outerSpikes, tiny ? 13 : 11.5);
    const innerBurst = burstPoly(ix, iy, innerSpikes, tiny ? 8 : 7);

    // Radiating impact light: tapered golden & pale pencil flicks shooting outward from the strike.
    const raySet = (specs: ReadonlyArray<readonly [number, number, number]>) =>
      specs
        .map(([a, r0, r1]) => {
          const [x0, y0] = polar(ix, iy, r0, a);
          const [x1, y1] = polar(ix, iy, r1, a);
          return `M${x0} ${y0}L${x1} ${y1}`;
        })
        .join("");

    const impactGoldRays = tiny
      ? ""
      : raySet([
          [-84, 18, 66],
          [-68, 22, 54],
          [-56, 18, 58],
          [-38, 22, 48],
          [-24, 18, 54],
          [38, 18, 56],
          [60, 22, 52],
          [82, 18, 70],
        ]);
    const impactPaleRays = tiny
      ? ""
      : raySet([
          [-76, 14, 46],
          [-48, 15, 58],
          [-8, 16, 48],
          [46, 15, 54],
          [74, 14, 48],
        ]);

    const motionTicks = (cx: number, cy: number, spread = 4.5, startDist = 18, len = 10) => {
      const dx = ix - cx;
      const dy = iy - cy;
      const d = Math.hypot(dx, dy) || 1;
      const ux = dx / d;
      const uy = dy / d;
      const nx = -uy;
      const ny = ux;
      return [-spread, spread]
        .map((off, i) => {
          const s = startDist + i * 2;
          const x0 = cx + ux * s + nx * off;
          const y0 = cy + uy * s + ny * off;
          const x1 = x0 + ux * (len - i * 2);
          const y1 = y0 + uy * (len - i * 2);
          return `M${f1(x0)} ${f1(y0)}L${f1(x1)} ${f1(y1)}`;
        })
        .join("");
    };

    // --- Three shattered 2:3 card fragments drawn in pencil with warm impact rim light ---
    const cardW = p.weight("k") * 0.88;

    const cardSplitLower = (cx: number, cy: number, rot: number) => {
      const shape = "M-13 -4L-5 -8L2 -3L13 -7V17Q13 19 11 19H-11Q-13 19 -13 17Z";
      const tear = "M-13 -4L-5 -8L2 -3L13 -7";
      const inner = "M9.5 -3.5V15.5H-9.5V-2.5";
      const rule = "M-7 6.5H7V13H-7Z";
      return (
        `<g transform="translate(${f1(cx)} ${f1(cy)}) rotate(${f1(rot)})">` +
        p.dark(shape, VOID) +
        p.line(shape, { color: VOID, weight: cardW + 2.4, pressed: false }) +
        p.pencil(shape, {
          color: CARD_FACE,
          pressure: 0.64,
          angle: 84,
          over: { color: CARD_SHADE, pressure: 0.4, angle: 66 },
        }) +
        p.pencil(shape, {
          color: p.accent,
          pressure: 0.56,
          angle: 82,
          fade: { from: [13, 4], to: [-4, 4] },
        }) +
        p.line(shape, { weight: cardW }) +
        p.xf(inner) +
        p.pencil(rule, { color: p.light, pressure: 0.28, angle: 4 }) +
        p.f(rule) +
        p.x(tear) +
        p.line("M13 -7V17", { color: p.light, weight: 1.25 }) +
        `</g>`
      );
    };

    const cardSplitUpper = (cx: number, cy: number, rot: number) => {
      const shape = "M-11 -19H11Q13 -19 13 -17V-7L2 -3L-5 -8L-13 -4V-17Q-13 -19 -11 -19Z";
      const tear = "M-13 -4L-5 -8L2 -3L13 -7";
      const inner = "M-9.5 -6V-15.5H9.5V-8.5";
      const arch = "M-6.5 -7.5V-11A6.5 4.2 0 0 1 6.5 -11V-6.5";
      return (
        `<g transform="translate(${f1(cx)} ${f1(cy)}) rotate(${f1(rot)}) translate(0 11)">` +
        p.dark(shape, VOID) +
        p.line(shape, { color: VOID, weight: cardW + 2.4, pressed: false }) +
        p.pencil(shape, {
          color: CARD_FACE,
          pressure: 0.64,
          angle: 84,
          over: { color: CARD_SHADE, pressure: 0.4, angle: 66 },
        }) +
        p.pencil(shape, {
          color: p.accent,
          pressure: 0.52,
          angle: 82,
          fade: { from: [13, -11], to: [-4, -11] },
        }) +
        p.line(shape, { weight: cardW }) +
        p.xf(inner) +
        p.f(arch) +
        p.pencil(star4(0, -11.5, 3.2, 0.24), { color: p.light, pressure: 1 }) +
        p.x(tear) +
        p.line("M13 -17V-7", { color: p.light, weight: 1.25 }) +
        `</g>`
      );
    };

    const cardRightShattered = (cx: number, cy: number, rot: number) => {
      const shape =
        "M-11 -19H11Q13 -19 13 -17V17Q13 19 11 19H2L-2 11L-7 9L-13 1V-17Q-13 -19 -11 -19Z";
      const tear = "M-13 1L-7 9L-2 11L2 19";
      const crack = "M-7 9L-1 2L4 -4";
      const inner = "M-9.5 -1V-15.5H9.5V15.5H3.5";
      const arch = "M-6.5 -1V-8.5A6.5 4.5 0 0 1 6.5 -8.5V-1";
      const crescent = "M1.6 -11A4 4 0 1 0 1.6 -4A3 3 0 1 1 1.6 -11Z";
      return (
        `<g transform="translate(${f1(cx)} ${f1(cy)}) rotate(${f1(rot)})">` +
        p.dark(shape, VOID) +
        p.line(shape, { color: VOID, weight: cardW + 2.4, pressed: false }) +
        p.pencil(shape, {
          color: CARD_FACE,
          pressure: 0.64,
          angle: 86,
          over: { color: CARD_SHADE, pressure: 0.4, angle: 68 },
        }) +
        p.pencil(shape, {
          color: p.accent,
          pressure: 0.56,
          angle: 84,
          fade: { from: [-13, 0], to: [5, 0] },
        }) +
        p.line(shape, { weight: cardW }) +
        p.xf(inner) +
        p.f(arch) +
        p.pencil(crescent, { color: p.light, pressure: 1 }) +
        p.x(tear) +
        p.line(crack, { color: p.light, weight: 1.0, taper: "end" }) +
        p.line("M-13 -17V1", { color: p.light, weight: 1.25 }) +
        `</g>`
      );
    };

    // --- Dark horizon ground with horizontal pencil strata + warm impact bounce light ---
    const horizon = `M-44 ${groundY}Q80 ${groundY - 4} 204 ${groundY}`;
    const groundFill = `M-44 ${groundY}Q80 ${groundY - 4} 204 ${groundY}L204 248L-44 248Z`;
    const groundHatch = `M-24 ${groundY}Q80 ${groundY - 4} 184 ${groundY}L184 236L-24 236Z`;

    // --- Comet tail: long confident pale and gold strokes thinning cleanly along the tail ---
    const coreWide = ribbon(corePts, tiny ? 12.2 : 11.5, 0.5).outline;
    const coreInner = ribbon(corePts, tiny ? 6.6 : 5.2, 0.25).outline;
    const tailStreakLayer = tiny
      ? p.pencil(ribbon(plumeLong, 16.5, 0.4).outline, { color: GOLD_DEEP, pressure: 0.55 }) +
        p.pencil(coreWide, { color: p.accent, pressure: 0.92 }) +
        p.pencil(coreInner, { color: p.light, pressure: 0.96 })
      : // Soft warm-gold outer wake stroked strictly along the trajectory and thinning out toward the top.
        p.pencil(ribbon(plumeLong, 15.5, 0.4).outline, {
          color: GOLD_DEEP,
          pressure: 0.54,
          angle: TRAJ_ANGLE,
          fade: { from: [hx, hy], to: [125, 14] },
        }) +
        p.pencil(ribbon(plumeUpper, 9.6, 0.3).outline, {
          color: GOLD_WARM,
          pressure: 0.58,
          angle: TRAJ_ANGLE - 3,
          fade: { from: [hx - 2, hy - 4], to: [101, 46] },
        }) +
        // Core trail: golden base fading along the length, then pale pencil near the head.
        p.pencil(coreWide, {
          color: p.accent,
          pressure: 0.85,
          angle: TRAJ_ANGLE,
          fade: { from: [hx, hy], to: [122, 16] },
        }) +
        p.pencil(coreInner, {
          color: p.light,
          pressure: 0.94,
          angle: TRAJ_ANGLE,
          fade: { from: [hx, hy], to: [118, 26] },
        }) +
        // Long confident tapered pale & hot-white strokes sweeping up and thinning out along the tail.
        p.line(streakCurve(corePts, 0, 0.98, 0, 0), {
          color: HOT,
          weight: large ? 2.6 : 3.0,
          opacity: 0.96,
          taper: "end",
        }) +
        p.line(
          streakCurve(corePts, 0.02, 0.86, -3.2, -1.2) + streakCurve(corePts, 0.03, 0.78, 3.0, 1.4),
          {
            color: p.light,
            weight: large ? 1.55 : 1.85,
            opacity: 0.88,
            taper: "end",
          },
        ) +
        p.line(
          streakCurve(corePts, 0.05, 0.64, -6.0, -3.2) +
            streakCurve(corePts, 0.06, 0.56, 5.8, 3.6) +
            streakCurve(corePts, 0.14, 0.96, 1.5, 0.8),
          {
            color: p.accent,
            weight: large ? 1.2 : 1.45,
            opacity: 0.82,
            taper: "end",
          },
        ) +
        p.line(streakCurve(detachedStreak, 0, 1, 0, 0), {
          color: p.light,
          weight: large ? 1.35 : 1.6,
          opacity: 0.76,
          taper: "both",
        });

    const headRays = tiny
      ? ""
      : [-126, -96, -66, -36, -6]
          .map((a, i) => {
            const [x0, y0] = polar(hx, hy, 11.5, a);
            const [x1, y1] = polar(hx, hy, i % 2 === 0 ? 22 : 16, a);
            return `M${x0} ${y0}L${x1} ${y1}`;
          })
          .join("");

    const headOrb = circle(hx, hy, tiny ? 11.2 : 10.2);

    return (
      // Quiet starry sky with one subtle diagonal midnight scumble.
      p.scumble(86, 62, 36, 26, { color: "#28225A", pressure: 0.2, angle: TRAJ_ANGLE }) +
      p.stars(
        starField([
          [24, 38, 1.3],
          [48, 26, 1.6],
          [74, 22, 1.2],
          [36, 46, 1.0],
          [16, 94, 1.1],
          [66, 78, 1.1],
          [144, 108, 1.2],
        ]),
      ) +
      chainMarkup +
      // Horizon earth: deep indigo horizontal pencil + warm impact spill across the ground.
      p.dark(groundFill, VOID) +
      p.pencil(groundHatch, {
        color: GROUND_INDIGO,
        pressure: 0.46,
        angle: 2,
        fade: { top: 28 },
      }) +
      p.pencil(groundHatch, {
        color: p.accent,
        pressure: 0.52,
        angle: 2,
        fade: { at: [ix, groundY], r: 52, hold: 0.12 },
      }) +
      p.k(horizon) +
      tailStreakLayer +
      // --- Radiating starburst impact on the horizon ---
      p.glow(ix, iy - 3, tiny ? 52 : 42, 0.8) +
      p.pencil(outerBurst, {
        color: GOLD_WARM,
        pressure: 0.84,
        angle: TRAJ_ANGLE,
        fade: { at: [ix, iy], r: 58, hold: 0.28 },
      }) +
      p.pencil(innerBurst, { color: p.light, pressure: 0.96, angle: TRAJ_ANGLE }) +
      (impactGoldRays
        ? p.line(impactGoldRays, {
            color: p.accent,
            weight: large ? 1.4 : 1.65,
            opacity: 0.88,
            taper: "end",
          })
        : "") +
      (impactPaleRays
        ? p.line(impactPaleRays, {
            color: p.light,
            weight: large ? 1.1 : 1.3,
            opacity: 0.85,
            taper: "end",
          })
        : "") +
      p.line(`M${ix - 40} ${groundY + 2}Q${ix} ${groundY - 9} ${ix + 40} ${groundY + 2}`, {
        color: p.light,
        weight: tiny ? 2.4 : 1.5,
        taper: "both",
      }) +
      p.pencil(star4(ix, iy - 2, tiny ? 16 : 12, 0.18), { color: HOT, pressure: 1 }) +
      // --- Burnished comet head making contact with the burst ---
      p.glow(hx, hy, tiny ? 24 : 19, 0.72, p.light) +
      (headRays
        ? p.line(headRays, { color: p.light, weight: 0.9, opacity: 0.85, taper: "end" })
        : "") +
      p.pencil(headOrb, { color: p.accent, pressure: 1, angle: TRAJ_ANGLE }) +
      p.pencil(circle(hx - 0.5, hy + 0.5, tiny ? 7.8 : 7.2), {
        color: p.light,
        pressure: 1,
        angle: TRAJ_ANGLE,
      }) +
      p.pencil(circle(hx - 0.8, hy + 0.8, tiny ? 4.8 : 4.5), { color: HOT, pressure: 1 }) +
      (tiny ? "" : p.line(headOrb, { weight: p.weight("m") * 1.05 })) +
      // --- Three shattered card fragments flung outward ---
      (tiny
        ? ""
        : p.line(
            motionTicks(43, 121, 4.2, 18, 11) +
              motionTicks(25, 92, 3.6, 15, 9) +
              motionTicks(122, 128, 4.5, 20, 11),
            { color: p.light, weight: "f", opacity: 0.82, taper: "end" },
          ) +
          cardSplitLower(43, 121, -28) +
          cardSplitUpper(25, 92, -46) +
          cardRightShattered(122, 128, 34))
    );
  },
  // The moment before the strike: the comet still in the air, its light on the cards and the
  // chain it has just broken, and an orange glow on the ground where it will land.
  reference: (k) => {
    const [vx, vw] = [k.view.x, k.view.w];
    const head: Pt = [62, 142];
    const end: Pt = [170, 2];
    const strike: Pt = [30, 184];
    const tailPts = sample([head, [90, 100], [124, 54], end], 5);
    const hot = k.local.flameCore;
    const rose = k.mix(k.local.ember, k.local.rose, 0.5);
    const violet = k.mix(k.local.violet, k.local.azure, 0.35);
    const along = (stops: ReadonlyArray<readonly [number, string, number?]>) =>
      k.lin(head, end, stops);
    const plume = ribbon(tailPts, 9, 38).outline;
    const body = ribbon(tailPts, 7.5, 11.5).outline;
    const core = ribbon(tailPts, 7.8, 1.6).outline;
    // The far tail breaks into wisps that spread and thin, the night showing between them.
    const beside = (from: number, to: number, off0: number, off1: number) => {
      const n = tailPts.length - 1;
      const [i0, i1] = [Math.floor(from * n), Math.ceil(to * n)];
      return tailPts.slice(i0, i1 + 1).map(([x, y], j, seg): Pt => {
        const a = tailPts[Math.max(0, i0 + j - 1)]!;
        const b = tailPts[Math.min(n, i0 + j + 1)]!;
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const off = off0 + ((off1 - off0) * j) / Math.max(1, seg.length - 1);
        return [x - ((b[1] - a[1]) / len) * off, y + ((b[0] - a[0]) / len) * off];
      });
    };
    const wisps = [
      { d: ribbon(beside(0.46, 1, -7, -27), 2.4, 5.4).outline, c: violet, from: 0.46 },
      {
        d: ribbon(beside(0.54, 0.97, 6, 21), 2.2, 6.6).outline,
        c: k.mix(violet, k.local.azure, 0.5),
        from: 0.54,
      },
      {
        d: ribbon(beside(0.62, 1, -1, -5), 2, 3.6).outline,
        c: k.mix(violet, "#FFFFFF", 0.4),
        from: 0.62,
      },
    ];
    const headDisc = circle(head[0], head[1], 9.5);
    const streaks = [
      { d: streakCurve(tailPts, 0.1, 0.7, -6.5, -9.5), c: k.local.flame, w: 1.9 },
      { d: streakCurve(tailPts, 0.22, 0.86, 7, 13), c: rose, w: 2 },
    ];

    const earth = k.tone(k.local.earth);
    const ground = `M${vx} 186C-4 179 30 190 76 183C120 177 160 188 ${vx + vw} 181V240H${vx}Z`;
    const ridge = `M${vx} 186L-20 165L2 177L33 153L60 179L96 168L127 181L158 158L${vx + vw} 178V196H${vx}Z`;

    // The chain: iron links, pale against the night, warm where the comet lights them.
    const iron = k.tone(k.local.iron);
    const steel = k.mix(k.mix(iron.lit, k.suit.haze, 0.5), k.suit.mid, 0.12);
    const warmEdge = k.mix(k.local.flame, iron.glint, 0.3);
    const oval = "M-4.4 -3.7H4.4A3.7 3.7 0 0 1 4.4 3.7H-4.4A3.7 3.7 0 0 1 -4.4 -3.7Z";
    const ovalLit = "M-4.4 3.7H4.4A3.7 3.7 0 0 0 8.1 0";
    const snapped = "M3 -3.9C-1 -4.9 -8 -4.4 -8 0C-8 4.4 -1 4.9 3.4 3.8";
    const at = (x: number, y: number, a: number, svg: string, s = 1) =>
      `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})${s === 1 ? "" : ` scale(${s})`}">${svg}</g>`;
    const brokenLink =
      k.line(snapped, steel, 2.8) + k.line("M-6.6 3C-3 4.8 0 4.6 3.4 3.8", warmEdge, 1.3);
    const chain = (from: Pt, to: Pt, sag: number, count: number, size: number) => {
      const pos = (u: number): Pt => [
        from[0] + (to[0] - from[0]) * u,
        from[1] + (to[1] - from[1]) * u + sag * Math.sin(Math.PI * u),
      ];
      let svg = "";
      let d = "";
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1);
        const [x, y] = pos(u);
        const [x2, y2] = pos(u + 0.01);
        const a = (Math.atan2(y2 - y, x2 - x) * 180) / Math.PI;
        d += `${i === 0 ? "M" : "L"}${f1(x)} ${f1(y)}`;
        svg += at(
          x,
          y,
          a,
          // The last link of each end is the one that gave: wrenched open and thrown askew.
          i === count - 1
            ? `<g transform="rotate(${size > 1.7 && count < 6 ? 14 : 40}) scale(1.15)">${brokenLink}</g>`
            : i % 2 === 0
              ? k.line(oval, steel, 2.6) + k.line(ovalLit, warmEdge, 1.3)
              : k.line("M-5.8 0H5.8", steel, 2.9) + k.line("M-4.6 1H4.6", warmEdge, 1.1),
          size,
        );
      }
      return { svg, d };
    };
    const chainL = chain([-46, 33], [84, 58], 6, 8, 1.75);
    const chainR = chain([184, 91], [159, 78], 0, 2, 1.75);
    const loose = at(112, 28, -34, brokenLink, 1.5) + at(150, 108, 48, brokenLink, 1.3);
    const looseAt = `M104 28H120M143 108H157`;

    // Cards thrown clear, each lit on the edge that faces the comet.
    const paper = k.tone(k.local.parchment);
    const gilt = k.tone(k.local.gold);
    const cardShape =
      "M-9.5 -16H9.5Q11.5 -16 11.5 -14V14Q11.5 16 9.5 16H-9.5Q-11.5 16 -11.5 14V-14Q-11.5 -16 -9.5 -16Z";
    const cardPanel = "M-7.6 -12.2H7.6V12.2H-7.6Z";
    const cardMark = "M0 -7.4L4.8 0L0 7.4L-4.8 0Z";
    const cards = [
      { x: 13, y: 112, rot: -24, s: 1.1, sx: 0.8, lit: 1, panel: k.tone(k.local.crimson) },
      { x: 123, y: 147, rot: 28, s: 1.14, sx: 0.76, lit: -1, panel: k.tone(k.local.indigo) },
      {
        x: 166,
        y: 132,
        rot: 64,
        s: 0.74,
        sx: 0.9,
        lit: -1,
        panel: k.tone(k.mix(k.local.water, k.local.leaf, 0.4)),
      },
    ] as const;
    // Each card is turned a little away from us, so it is a plane in the air and not a label.
    const cardAt = (c: (typeof cards)[number], svg: string) =>
      `<g transform="translate(${c.x} ${c.y}) rotate(${c.rot}) scale(${f1(c.s * c.sx * 100) / 100} ${c.s})">${svg}</g>`;
    const cardSvg = cards
      .map((c) =>
        cardAt(
          c,
          // Its thickness and its own shadow, on the side away from the comet.
          `<g transform="translate(${-c.lit * 1.3} 1.1)">${k.fill(cardShape, k.suit.deep, 0.85)}</g>` +
            k.fill(
              cardShape,
              k.lin(
                [c.lit * 11.5, 0],
                [-c.lit * 11.5, 0],
                [
                  [0, k.mix(paper.glint, k.local.flame, 0.55)],
                  [0.22, paper.lit],
                  [0.55, paper.mid],
                  [1, k.mix(paper.shadow, k.suit.mid, 0.5)],
                ],
              ),
            ) +
            k.fill(
              cardPanel,
              k.lin(
                [c.lit * 7.6, 0],
                [-c.lit * 7.6, 0],
                [
                  [0, c.panel.lit],
                  [0.6, c.panel.mid],
                  [1, c.panel.shadow],
                ],
              ),
            ) +
            k.fill(
              cardMark,
              k.lin(
                [c.lit * 4.8, 0],
                [-c.lit * 4.8, 0],
                [
                  [0, gilt.glint],
                  [1, gilt.mid],
                ],
              ),
            ) +
            k.line(`M${c.lit * 11.2} -13.5V13.5`, k.local.flame, 1.9),
        ),
      )
      .join("");

    // The lip of the hollow it will strike: dark rock, its upper edges catching the glow.
    const rocks =
      "M-36 201L-29 192L-17 188.5L-8 190L-2 195L5 201ZM40 202L47 195L58 191L66 192.5L71 196L80 203ZM10 206L17 200L27 198.5L34 201L39 206Z";
    const rockTops = "M-29 192L-17 188.5L-8 190M47 195L58 191L66 192.5M17 200L27 198.5";
    // Farther off the glow only just finds a stone or two.
    const farRocks = "M104 199L111 192L122 190L130 194L135 200ZM150 196L158 190L168 189L176 196Z";
    const farTops = "M111 192L122 190M158 190L168 189";

    const stars = starField([
      [-20, 20, 1.5],
      [4, 14, 1.3],
      [36, 26, 1.6],
      [62, 16, 1.3],
      [96, 20, 1.4],
      [-8, 76, 1.4],
      [40, 82, 1.3],
      [184, 30, 1.5],
      [188, 150, 1.4],
      [150, 170, 1.3],
      [92, 164, 1.3],
      [22, 54, 2.3],
    ]);
    const sparks =
      circle(48, 152, 1.5) +
      circle(74, 158, 1.4) +
      circle(44, 130, 1.3) +
      circle(80, 134, 1.3) +
      circle(56, 166, 1.6) +
      circle(96, 190, 1.3) +
      circle(138, 186, 1.2);

    const picture =
      k.sky({
        horizon: 172,
        lift: 0.46,
        glow: { at: [70, 126], r: 116, color: k.suit.bright, strength: 0.5 },
      }) +
      // A far ridge and dark open ground, with the glow of the coming strike on it.
      k.fill(
        ridge,
        k.lin(
          [0, 150],
          [0, 190],
          [
            [0, k.suit.dark],
            [1, k.mix(k.suit.dark, k.suit.deep, 0.6)],
          ],
        ),
      ) +
      k.fill(
        ground,
        k.lin(
          [0, 180],
          [0, 240],
          [
            [0, earth.shadow],
            [1, earth.deep],
          ],
        ),
      ) +
      k.clip(
        ground,
        `<ellipse cx="${strike[0]}" cy="${strike[1] + 4}" rx="74" ry="15" fill="${k.rad(
          [strike[0], strike[1] + 4],
          74,
          [
            [0, k.local.flame],
            [0.3, k.local.flameEdge, 0.9],
            [0.65, k.local.ember, 0.5],
            [1, k.local.ember, 0],
          ],
        )}"/>`,
      ) +
      k.glow(strike[0], strike[1] - 4, 46, k.local.flameEdge, 0.6) +
      k.fill(rocks, k.mix(earth.deep, k.suit.deep, 0.5)) +
      k.line(rockTops, k.local.flameEdge, 1.7, 0.95) +
      k.fill(farRocks, k.mix(earth.deep, k.suit.dark, 0.5)) +
      k.line(farTops, k.mix(k.local.ember, k.suit.mid, 0.35), 1.6, 0.85) +
      chainL.svg +
      chainR.svg +
      loose +
      // The tail: orange and red near the head, cooling through rose to blue-violet.
      k.soft(
        k.fill(
          plume,
          along([
            [0, k.local.flameEdge, 0.95],
            [0.2, k.local.ember, 0.85],
            [0.42, rose, 0.7],
            [0.6, violet, 0.5],
            [0.78, k.local.azure, 0.16],
            [0.92, k.local.azure, 0],
          ]),
        ),
        5,
      ) +
      k.soft(
        k.fill(
          body,
          along([
            [0, k.local.flame],
            [0.16, k.local.flameEdge],
            [0.36, k.local.ember, 0.95],
            [0.55, rose, 0.85],
            [0.7, violet, 0.6],
            [0.86, k.local.azure, 0],
          ]),
        ),
        1.2,
      ) +
      streaks.map((s) => k.line(s.d, s.c, s.w, 0.85)).join("") +
      wisps
        .map((w) =>
          k.fill(
            w.d,
            along([
              [w.from, w.c, 0],
              [w.from + 0.1, w.c, 0.8],
              [0.88, w.c, 0.6],
              [1, w.c, 0],
            ]),
          ),
        )
        .join("") +
      // The head: white-hot, in a tight warm glow.
      k.glow(head[0], head[1], 44, k.local.flame, 0.62) +
      k.soft(k.fill(circle(head[0], head[1], 13), k.local.flameEdge, 0.9), 2.2) +
      k.fill(
        headDisc,
        k.rad(
          head,
          9.5,
          [
            [0, "#FFFFFF"],
            [0.5, hot],
            [0.8, k.local.flame],
            [1, k.mix(k.local.flame, k.local.flameEdge, 0.5)],
          ],
          [head[0] - 1.5, head[1] + 2],
        ),
      ) +
      // The white heart runs on out of the head, so head and tail are one shape.
      k.fill(
        core,
        along([
          [0, "#FFFFFF"],
          [0.14, hot],
          [0.34, k.local.flame, 0.95],
          [0.56, k.mix(rose, hot, 0.45), 0.7],
          [0.82, k.mix(violet, "#FFFFFF", 0.35), 0],
        ]),
      ) +
      cardSvg;

    return {
      picture,
      focus: [24, 196],
      salience:
        k.focus(head[0], head[1], 30, 30) +
        k.mark(body, 0.55, 2) +
        k.line(chainL.d + chainR.d + looseAt, "#fff", 21, 0.62) +
        k.mark(rocks, 0.5, 1.5) +
        cards.map((c) => cardAt(c, k.mark(cardShape, 0.7, 1.5))).join("") +
        streaks.map((s) => k.line(s.d, "#fff", 5, 0.5)).join("") +
        wisps.map((w) => k.mark(w.d, 0.45, 1.5)).join(""),
      direction:
        k.dir(ground, 2) +
        k.flow(
          tailPts.filter((_, i) => i % 3 === 0),
          64,
        ),
      crisp: k.mark(headDisc) + cards.map((c) => cardAt(c, k.mark(cardShape))).join(""),
      specks: k.fill(stars, k.light) + k.fill(sparks, k.local.flame),
    };
  },
};
