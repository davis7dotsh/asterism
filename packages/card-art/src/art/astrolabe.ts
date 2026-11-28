import { arc, circle, polar, rays, star4, starField } from "../pen.ts";
import { makeRng } from "../pencil.ts";
import type { ArtPiece } from "./types.ts";

const GOLD_DEEP = "#8C6420";
const GOLD_SHADE = "#5A3D10";
const GOLD_BRIGHT = "#F6CE66";
const GOLD_WARM = "#D49E35";
const TRACK_DARK = "#1C152B";
const TRACK_SHEEN = "#312650";
const PLATE_INDIGO = "#241E58";
const PLATE_DEEP = "#131036";
const VOID = "#070614";
const RUBY = "#B8304E";
const HOT = "#FFF8DC";

const f1 = (v: number) => Math.round(v * 10) / 10;

/** Clockwise circle so `circle(R_OUT) + cwCircle(R_IN)` makes a true ring under non-zero winding. */
const cwCircle = (cx: number, cy: number, r: number) =>
  `M${f1(cx - r)} ${f1(cy)}a${f1(r)} ${f1(r)} 0 1 1 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 1 ${f1(-2 * r)} 0Z`;

const ring = (cx: number, cy: number, rOut: number, rIn: number) =>
  circle(cx, cy, rOut) + cwCircle(cx, cy, rIn);

/**
 * Path data for coloured-pencil strokes running around a circular ring: broken concentric arcs
 * with slight radial drift and optional angular light weighting. Routed through `p.line`.
 */
const ringArcPath = (
  cx: number,
  cy: number,
  rIn: number,
  rOut: number,
  o: {
    readonly tracks: number;
    readonly seed: number;
    readonly minSpan?: number;
    readonly maxSpan?: number;
    readonly biasDeg?: number;
    readonly biasPower?: number;
    readonly minKeep?: number;
  },
) => {
  const rnd = makeRng(o.seed);
  const { tracks, minSpan = 22, maxSpan = 54, biasDeg, biasPower = 1.4, minKeep = 0 } = o;
  const band = rOut - rIn;
  let d = "";
  for (let i = 0; i < tracks; i++) {
    const baseR = rIn + ((i + 0.5) / tracks) * band;
    let a = rnd() * 24;
    const end = a + 360;
    while (a < end) {
      const span = minSpan + rnd() * (maxSpan - minSpan);
      const a1 = Math.min(end, a + span);
      const mid = (a + a1) * 0.5;
      let keep = 0.86;
      if (biasDeg !== undefined) {
        const diff = ((mid - biasDeg) * Math.PI) / 180;
        const align = 0.5 + 0.5 * Math.cos(diff);
        keep = minKeep + (1 - minKeep) * align ** biasPower;
      }
      if (rnd() <= keep && a1 - a >= 6) {
        const r = baseR + (rnd() - 0.5) * Math.min(1.1, band * 0.36);
        d += arc(cx, cy, r, a, a1);
      }
      a = a1 + (rnd() * 8 - 2.5);
    }
  }
  return d;
};

/**
 * Slender curved star pointer (al-muri) rooted on the ecliptic ring at `base`
 * and tapering smoothly into a star seated right on its tip `tip`.
 */
const pointer = (
  base: readonly [number, number],
  tip: readonly [number, number],
  w: number,
  bend: number,
) => {
  const [bx, by] = base;
  const [tx, ty] = tip;
  const dx = tx - bx;
  const dy = ty - by;
  const len = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [-dy / len, dx / len];
  const mx = (bx + tx) * 0.5 + nx * bend;
  const my = (by + ty) * 0.5 + ny * bend;
  const [lx, ly] = [bx + nx * w, by + ny * w];
  const [rx, ry] = [bx - nx * w, by - ny * w];
  const [clx, cly] = [mx + nx * w * 0.42, my + ny * w * 0.42];
  const [crx, cry] = [mx - nx * w * 0.18, my - ny * w * 0.18];
  return (
    `M${f1(lx)} ${f1(ly)}Q${f1(clx)} ${f1(cly)} ${f1(tx)} ${f1(ty)}` +
    `Q${f1(crx)} ${f1(cry)} ${f1(rx)} ${f1(ry)}Z`
  );
};

/** Arc centered at `(cx, cy + dy)` clipped cleanly to circle `(cx, cy, clipR)` without a clipPath. */
const clippedLatArc = (cx: number, cy: number, dy: number, r: number, clipR: number) => {
  const cosA = (r * r + dy * dy - clipR * clipR) / (2 * r * dy);
  const clamped = Math.max(-1, Math.min(1, cosA));
  const deg = (Math.acos(clamped) * 180) / Math.PI;
  if (dy < 0) return arc(cx, cy + dy, r, deg + 1, 360 - deg - 1);
  return arc(cx, cy + dy, r, -deg + 1, deg - 1);
};

/** The Astrolabe: a crowned sky-reckoner whose open eye at the hub lends every chain more reach. */
export const astrolabe: ArtPiece = {
  focus: [32, 201],
  draw: (p) => {
    const cx = 80;
    const tiny = p.tiny;
    const large = p.size === "large";
    const cy = tiny ? 142 : 140;
    const R_OUT = 56.5;
    const R_BEZEL = 53.2;
    const R_IN = 48.2;

    const ringStrokes = (
      rcx: number,
      rcy: number,
      rIn: number,
      rOut: number,
      color: string,
      o: {
        readonly tracks: number;
        readonly weight: number;
        readonly opacity: number;
        readonly seed: number;
        readonly minSpan?: number;
        readonly maxSpan?: number;
        readonly biasDeg?: number;
        readonly biasPower?: number;
        readonly minKeep?: number;
      },
    ) => {
      const d = ringArcPath(rcx, rcy, rIn, rOut, o);
      return d === ""
        ? ""
        : p.line(d, { color, weight: o.weight, opacity: o.opacity, pressed: false });
    };

    // Layered brass ring: dark-ochre pencil lay + circumferential ochre, yellow and white strokes.
    const brassRing = (
      rcx: number,
      rcy: number,
      rIn: number,
      rOut: number,
      seed: number,
      tracks: number,
      sw: number,
    ) => {
      const band = ring(rcx, rcy, rOut, rIn);
      if (tiny) return p.pencil(band, { color: p.accent, pressure: 0.92 });
      const w = large ? sw : sw * 1.2;
      const tr = large ? tracks : Math.max(1, Math.round(tracks * 0.55));
      return (
        p.pencil(band, { color: GOLD_SHADE, pressure: 0.52, angle: -38 }) +
        ringStrokes(rcx, rcy, rIn + 0.25, rOut - 0.35, GOLD_DEEP, {
          tracks: tr,
          weight: w * 1.15,
          opacity: 0.9,
          seed: seed + 1,
          minSpan: 28,
          maxSpan: 64,
          biasDeg: 145,
          biasPower: 0.8,
          minKeep: 0.52,
        }) +
        ringStrokes(rcx, rcy, rIn + 0.35, rOut - 0.25, p.accent, {
          tracks: tr,
          weight: w * 0.98,
          opacity: 0.92,
          seed: seed + 17,
          minSpan: 28,
          maxSpan: 64,
          biasDeg: -35,
          biasPower: 0.75,
          minKeep: 0.48,
        }) +
        ringStrokes(rcx, rcy, rIn + 0.5, rOut - 0.35, HOT, {
          tracks: Math.max(1, tr - 1),
          weight: w * 0.76,
          opacity: 0.9,
          seed: seed + 33,
          minSpan: 22,
          maxSpan: 48,
          biasDeg: -32,
          biasPower: 1.9,
          minKeep: 0.08,
        }) +
        (large
          ? p.line(circle(rcx, rcy, rIn + 0.2), {
              color: GOLD_SHADE,
              weight: 0.9,
              opacity: 0.85,
              pressed: false,
            })
          : "")
      );
    };

    // --- Layer 1: Outer limb (mater) — brass bezel + dark engraved degree track.
    const limbFull = ring(cx, cy, R_OUT, R_IN);
    const limbTrack = ring(cx, cy, R_BEZEL, R_IN);

    let majorTicks = "";
    let minorTicks = "";
    for (let deg = 0; deg < 360; deg += 10) {
      const major = deg % 30 === 0;
      const [x0, y0] = polar(cx, cy, R_IN + 0.5, deg);
      const [x1, y1] = polar(cx, cy, major ? R_BEZEL - 0.4 : R_IN + 3.0, deg);
      const seg = `M${x0} ${y0}L${x1} ${y1}`;
      if (major) majorTicks += seg;
      else minorTicks += seg;
    }
    const cardinalStuds = [90, 180, 270]
      .map((a) => {
        const [x, y] = polar(cx, cy, (R_OUT + R_BEZEL) * 0.5, a);
        return circle(x, y, 1.05);
      })
      .join("");

    // --- Layer 2: Engraved stereographic grid on the recessed tympan (no clipPath needed).
    const grid = tiny
      ? ""
      : p.line(circle(cx, cy, 36) + circle(cx, cy, 23), {
          weight: large ? 0.55 : 0.65,
          opacity: 0.3,
          pressed: false,
        }) +
        p.line(
          clippedLatArc(cx, cy, -34, 54, R_IN - 1) +
            clippedLatArc(cx, cy, -22, 42, R_IN - 1) +
            clippedLatArc(cx, cy, -14, 30, R_IN - 1) +
            clippedLatArc(cx, cy, 32, 44, R_IN - 1),
          {
            weight: large ? 0.55 : 0.65,
            opacity: 0.32,
            pressed: false,
          },
        ) +
        p.line(
          `M${f1(cx - R_IN + 0.8)} ${cy}H${f1(cx + R_IN - 0.8)}M${cx} ${f1(cy - R_IN + 0.8)}V${f1(cy + R_IN - 0.8)}`,
          { weight: large ? 0.55 : 0.65, opacity: 0.34, pressed: false },
        );

    // --- Layer 3: Pierced rete — eccentric brass ecliptic ring + 4 slender curved star pointers.
    const ex = cx;
    const ey = cy - 10;
    const E_OUT = 29.8;
    const E_IN = 26.8;
    const eclipticTicks = tiny ? "" : rays(ex, ey, 12, E_IN, E_OUT, 15);
    const nadirFiligree = `M${cx - 5.5} ${ey + E_OUT - 0.5}Q${cx} ${ey + E_OUT + 5.5} ${cx + 5.5} ${ey + E_OUT - 0.5}`;

    const starDefs: ReadonlyArray<{
      base: readonly [number, number];
      tip: readonly [number, number];
      w: number;
      bend: number;
      r: number;
    }> = [
      {
        base: polar(ex, ey, E_OUT - 0.8, 302),
        tip: polar(cx, cy, 42, 330),
        w: 1.9,
        bend: -3.8,
        r: 3.6,
      },
      {
        base: polar(ex, ey, E_OUT - 0.8, 42),
        tip: polar(cx, cy, 42, 22),
        w: 1.9,
        bend: 3.4,
        r: 3.6,
      },
      {
        base: polar(ex, ey, E_OUT - 0.8, 134),
        tip: polar(cx, cy, 41.5, 118),
        w: 1.9,
        bend: -3.5,
        r: 3.6,
      },
      {
        base: polar(ex, ey, E_OUT - 0.8, 200),
        tip: polar(cx, cy, 41.5, 214),
        w: 1.9,
        bend: 3.4,
        r: 3.5,
      },
    ];
    const retePointers = starDefs.map((s) => pointer(s.base, s.tip, s.w, s.bend)).join("");
    const reteStars = starDefs.map((s) => star4(s.tip[0], s.tip[1], s.r, 0.22)).join("");

    const reteLayer = tiny
      ? p.line(circle(ex, ey, (E_OUT + E_IN) * 0.5), {
          color: p.accent,
          weight: 1.6,
          opacity: 0.55,
        })
      : p.line(nadirFiligree, { color: p.accent, weight: 1.1, pressed: false }) +
        p.line(circle(ex, ey, (E_OUT + E_IN) * 0.5), {
          color: VOID,
          weight: 4.0,
          opacity: 0.82,
          pressed: false,
        }) +
        brassRing(ex, ey, E_IN, E_OUT, 209, 3, 1.05) +
        p.line(eclipticTicks, { color: GOLD_SHADE, weight: 0.7, opacity: 0.78, pressed: false }) +
        p.line(circle(ex, ey, E_OUT), {
          color: p.light,
          weight: 0.65,
          opacity: 0.75,
          pressed: false,
        }) +
        p.dark(retePointers, VOID) +
        p.line(retePointers, { color: VOID, weight: 1.4, opacity: 0.82, pressed: false }) +
        p.pencil(retePointers, {
          color: p.accent,
          pressure: 0.78,
          over: { color: GOLD_DEEP, pressure: 0.4 },
        }) +
        p.line(retePointers, { color: p.light, weight: 0.55, opacity: 0.82, pressed: false }) +
        p.pencil(reteStars, { color: p.light, pressure: 0.96 });

    // --- Layer 4: The Rule (Alidade) — layered brass pointer arm with strokes along its length.
    const bladeR = "M22 -2.1L46 -1.9L51 -3.3L64 0L51 3.3L46 1.9L22 2.1Z";
    const bladeRUp = "M22 -2.1L46 -1.9L51 -3.3L64 0H22Z";
    const bladeRLo = "M22 2.1L46 1.9L51 3.3L64 0H22Z";
    const bladeL = "M-22 -2.1L-46 -1.9L-51 -3.3L-64 0L-51 3.3L-46 1.9L-22 2.1Z";
    const bladeLUp = "M-22 -2.1L-46 -1.9L-51 -3.3L-64 0H-22Z";
    const bladeLLo = "M-22 2.1L-46 1.9L-51 3.3L-64 0H-22Z";
    const blades = bladeL + bladeR;

    const vane = (sx: number) => `M${sx - 2.0} -6.5H${sx + 2.0}L${sx + 2.2} 6.5H${sx - 2.2}Z`;
    const vanes = vane(-40.5) + vane(40.5);
    const vaneHoles =
      circle(-40.5, -4.0, 0.85) +
      circle(-40.5, 4.0, 0.85) +
      circle(40.5, -4.0, 0.85) +
      circle(40.5, 4.0, 0.85);

    const alidadeLayer =
      `<g transform="translate(${cx} ${cy}) rotate(-22)">` +
      p.dark(blades, VOID) +
      p.line(blades, { color: VOID, weight: tiny ? 3.2 : 2.2, opacity: 0.88, pressed: false }) +
      (tiny
        ? p.pencil(blades, { color: p.accent, pressure: 0.9 }) + p.line(blades, { weight: 1.6 })
        : p.dark(vanes, VOID) +
          p.line(vanes, { color: VOID, weight: 1.6, opacity: 0.82, pressed: false }) +
          p.pencil(vanes, {
            color: p.accent,
            pressure: 0.72,
            angle: 88,
            over: { color: GOLD_DEEP, pressure: 0.45, angle: 82 },
          }) +
          p.line(vanes, { weight: 0.9, pressed: false }) +
          p.dark(vaneHoles, VOID) +
          p.pencil(bladeLUp + bladeRUp, {
            color: p.accent,
            pressure: 0.82,
            angle: 2,
            over: { color: p.light, pressure: 0.35, angle: -4 },
          }) +
          p.pencil(bladeLLo + bladeRLo, {
            color: GOLD_DEEP,
            pressure: 0.82,
            angle: 2,
            over: { color: GOLD_SHADE, pressure: 0.45, angle: 8 },
          }) +
          p.line("M-61 0H-22M22 0H61", {
            color: p.light,
            weight: 0.75,
            opacity: 0.88,
            taper: "both",
          }) +
          p.line(blades, { weight: large ? 1.1 : 1.3 }) +
          p.dark(circle(-50.5, 0, 1.15) + circle(50.5, 0, 1.15), VOID) +
          p.pencil(circle(-50.5, 0, 0.65) + circle(50.5, 0, 0.65), {
            color: p.light,
            pressure: 1,
          })) +
      `</g>`;

    // --- Layer 5: The Central Eye — THE ONE BURNISHED FOCAL POINT.
    const EW = tiny ? 22.5 : 21;
    const EH = tiny ? 25 : 19.5;
    const eyeUp = `M${cx - EW} ${cy}Q${cx} ${cy - EH} ${cx + EW} ${cy}`;
    const eyeAlmond = `${eyeUp}Q${cx} ${cy + EH} ${cx - EW} ${cy}Z`;
    const eyeBezel = `M${cx - EW - 2.6} ${cy}Q${cx} ${cy - EH - 3.2} ${cx + EW + 2.6} ${cy}Q${cx} ${cy + EH + 3.2} ${cx - EW - 2.6} ${cy}Z`;
    const eyeFoldUp = `M${cx - EW + 3} ${cy - 4}Q${cx} ${cy - EH - 4.4} ${cx + EW - 3} ${cy - 4}`;
    const eyeFoldDown = `M${cx - EW + 5} ${cy + 4.4}Q${cx} ${cy + EH + 2.8} ${cx + EW - 5} ${cy + 4.4}`;
    const irisR = tiny ? 7.5 : 7.8;
    const irisCircle = circle(cx, cy, irisR);
    const irisStriae = tiny ? "" : rays(cx, cy, 16, 3.6, irisR - 0.5, 11.25);

    const eyeLayer =
      // One crisp warm halo right behind the eye + tapered golden rays.
      p.glow(cx, cy, tiny ? 34 : 36, tiny ? 0.85 : 0.65) +
      (tiny
        ? ""
        : p.line(rays(cx, cy, 16, 15.5, 22.5, 11.25), {
            color: p.accent,
            weight: 0.9,
            opacity: 0.78,
            taper: "end",
          })) +
      // Brass bezel framing the eye.
      p.dark(eyeBezel, VOID) +
      p.line(eyeBezel, { color: VOID, weight: tiny ? 3.2 : 2.2, opacity: 0.88, pressed: false }) +
      p.pencil(eyeBezel, {
        color: GOLD_DEEP,
        pressure: 0.82,
        angle: 6,
        over: { color: p.accent, pressure: 0.72, angle: -8 },
      }) +
      p.line(eyeBezel, { weight: tiny ? 1.8 : large ? 1.2 : 1.35, restate: true }) +
      // Burnished luminous sclera + subtle upper lid shadow using `within` (no clipPath).
      p.pencil(eyeAlmond, { color: p.light, pressure: 1, angle: 6 }) +
      (tiny
        ? ""
        : p.pencil(eyeAlmond, {
            color: "#FFFFFF",
            pressure: 0.75,
            angle: 2,
            fade: { at: [cx - 4, cy + 1], r: 16, hold: 0.15 },
          }) +
          p.pencil(eyeAlmond, {
            color: GOLD_WARM,
            pressure: 0.42,
            angle: 4,
            fade: { top: 6.5 },
          })) +
      // Burnished three-pencil golden iris (ochre rim -> warm gold -> bright yellow -> cream glint).
      p.pencil(circle(cx, cy, irisR + 0.7), { color: GOLD_SHADE, pressure: 1, within: eyeAlmond }) +
      p.pencil(irisCircle, {
        color: GOLD_WARM,
        pressure: 1,
        angle: -42,
        within: eyeAlmond,
      }) +
      p.pencil(irisCircle, {
        color: GOLD_BRIGHT,
        pressure: 0.95,
        angle: -48,
        within: eyeAlmond,
        fade: { at: [cx - 1.5, cy - 1.5], r: irisR * 0.95, hold: 0.2 },
      }) +
      p.pencil(irisCircle, {
        color: HOT,
        pressure: 0.88,
        angle: -38,
        within: eyeAlmond,
        fade: { at: [cx - 2.2, cy - 2.0], r: irisR * 0.56, hold: 0.1 },
      }) +
      (tiny
        ? ""
        : p.line(irisStriae, { color: HOT, weight: 0.55, opacity: 0.78, pressed: false })) +
      // Midnight pupil + burnished white catchlights.
      p.dark(circle(cx, cy, tiny ? 3.8 : 3.3), VOID) +
      p.pencil(circle(cx - 2.3, cy - 2.1, tiny ? 1.55 : 1.45), { color: "#FFFDF5", pressure: 1 }) +
      (tiny ? "" : p.pencil(circle(cx + 2.1, cy + 1.8, 0.75), { color: p.light, pressure: 1 })) +
      p.line(eyeAlmond, { color: GOLD_SHADE, weight: tiny ? 1.5 : 1.0, pressed: false }) +
      (tiny
        ? ""
        : p.line(eyeFoldUp, { color: p.light, weight: 0.75, opacity: 0.78, taper: "both" }) +
          p.line(eyeFoldDown, { color: GOLD_DEEP, weight: 0.65, opacity: 0.68, taper: "both" }) +
          p.pencil(circle(cx - EW - 2.4, cy, 1.3) + circle(cx + EW + 2.4, cy, 1.3), {
            color: p.light,
            pressure: 1,
          }));

    // --- Layer 6: Sculptural 3-Point Jeweller's Crown & Turned Hanging Ring.
    const seatY = f1(cy - 52.0);
    const crownBase =
      `M57.9 ${seatY}` +
      `C58.6 ${f1(cy - 60.5)} 60.8 ${f1(cy - 68.5)} 64.2 ${f1(cy - 73.5)}` +
      `C67.4 ${f1(cy - 68.5)} 70.6 ${f1(cy - 66.2)} 74.0 ${f1(cy - 66.8)}` +
      `C76.2 ${f1(cy - 71.5)} 77.9 ${f1(cy - 76.8)} 80 ${f1(cy - 81.5)}` +
      `C82.1 ${f1(cy - 76.8)} 83.8 ${f1(cy - 71.5)} 86.0 ${f1(cy - 66.8)}` +
      `C89.4 ${f1(cy - 66.2)} 92.6 ${f1(cy - 68.5)} 95.8 ${f1(cy - 73.5)}` +
      `C99.2 ${f1(cy - 68.5)} 101.4 ${f1(cy - 60.5)} 102.1 ${seatY}` +
      `A${R_OUT} ${R_OUT} 0 0 0 57.9 ${seatY}Z`;

    const chasedRibs =
      `M65.8 ${f1(cy - 70.0)}Q69.0 ${f1(cy - 63.5)} 72.5 ${f1(cy - 60.8)}` +
      `M94.2 ${f1(cy - 70.0)}Q91.0 ${f1(cy - 63.5)} 87.5 ${f1(cy - 60.8)}` +
      `M80 ${f1(cy - 76.5)}V${f1(cy - 66.5)}`;
    const coronetArc = arc(cx, cy, R_OUT + 3.2, -20, 20);
    const gemY = f1(cy - 61.8);
    const gemCenter = `M80 ${f1(cy - 65.4)}L82.8 ${gemY}L80 ${f1(cy - 58.2)}L77.2 ${gemY}Z`;
    const crownPearls = circle(64.2, cy - 74.6, 1.85) + circle(95.8, cy - 74.6, 1.85);

    const ringCy = cy - 96.2;
    const ringOuter = 7.2;
    const ringInner = 4.5;
    const shackleBody =
      `M77.6 ${f1(cy - 80.5)}C76.6 ${f1(cy - 83.2)} 77.1 ${f1(cy - 86.5)} 78.6 ${f1(cy - 88.6)}` +
      `L80 ${f1(cy - 89.8)}L81.4 ${f1(cy - 88.6)}` +
      `C82.9 ${f1(cy - 86.5)} 83.4 ${f1(cy - 83.2)} 82.4 ${f1(cy - 80.5)}Z`;
    const collar = `M77.0 ${f1(cy - 79.8)}H83.0L82.1 ${f1(cy - 82.0)}H77.9Z`;

    const crownLayer =
      // Turned hanging ring with circumferential brass strokes.
      p.line(circle(cx, ringCy, ringOuter), {
        color: VOID,
        weight: tiny ? 3.2 : 2.2,
        opacity: 0.85,
        pressed: false,
      }) +
      brassRing(cx, ringCy, ringInner, ringOuter, 701, 2, 1.0) +
      (tiny
        ? p.line(circle(cx, ringCy, ringOuter), { weight: 2.2 })
        : p.line(circle(cx, ringCy, ringOuter), { weight: large ? 1.2 : 1.4 }) +
          p.line(circle(cx, ringCy, ringInner), {
            color: GOLD_SHADE,
            weight: 0.85,
            pressed: false,
          })) +
      // 3-point crown throne in layered ochre & yellow pencil (held back so the eye stays the one burnished focal point).
      p.dark(crownBase, VOID) +
      p.line(crownBase, { color: VOID, weight: tiny ? 3.0 : 2.0, opacity: 0.88, pressed: false }) +
      p.pencil(crownBase, { color: GOLD_DEEP, pressure: 0.62, angle: 84 }) +
      p.pencil(crownBase, {
        color: p.accent,
        pressure: 0.68,
        angle: 88,
        fade: { from: [60, cy - 72], to: [104, cy - 56] },
      }) +
      (tiny
        ? p.line(crownBase, { weight: 2.4 }) +
          p.pencil(shackleBody, { color: p.accent, pressure: 0.9 }) +
          p.line(shackleBody, { weight: 1.5 })
        : p.pencil(crownBase, {
            color: p.light,
            pressure: 0.42,
            angle: 78,
            fade: { from: [62, cy - 74], to: [82, cy - 64] },
          }) +
          p.pencil(crownBase, {
            color: GOLD_SHADE,
            pressure: 0.64,
            angle: 80,
            fade: { from: [102, cy - 56], to: [76, cy - 68] },
          }) +
          p.line(chasedRibs, {
            color: GOLD_SHADE,
            weight: 0.85,
            opacity: 0.78,
            pressed: false,
          }) +
          p.line(coronetArc, {
            color: GOLD_SHADE,
            weight: 0.85,
            opacity: 0.85,
            pressed: false,
          }) +
          p.line(arc(cx, cy, R_OUT + 1.3, -21, 21), {
            color: p.light,
            weight: 0.7,
            opacity: 0.78,
            taper: "both",
          }) +
          p.pencil(gemCenter, { color: RUBY, pressure: 1 }) +
          p.line(gemCenter, { color: GOLD_SHADE, weight: 0.85, pressed: false }) +
          p.pencil(circle(79.1, cy - 63.0, 1.05), { color: p.ink, pressure: 1 }) +
          p.line(crownBase, { weight: large ? 1.35 : 1.5, restate: true }) +
          p.pencil(crownPearls, { color: p.light, pressure: 1 }) +
          p.line(crownPearls, { color: GOLD_SHADE, weight: 0.65, pressed: false }) +
          p.dark(shackleBody, VOID) +
          p.pencil(shackleBody, { color: p.accent, pressure: 0.82, angle: 88 }) +
          p.line(shackleBody, { weight: 1.0, pressed: false }) +
          p.pencil(collar, { color: GOLD_DEEP, pressure: 0.88 }) +
          p.pencil(circle(cx, cy - 84.3, 1.3) + circle(cx, cy - 89.4, 1.2), {
            color: p.light,
            pressure: 1,
          }));

    const plateDisc = circle(cx, cy, R_IN);

    return (
      // Hand-placed stars on the renderer's deep indigo paper sky.
      p.stars(
        starField([
          [18, 30, 1.2],
          [142, 26, 1.4],
          [24, 68, 1.0],
          [138, 72, 1.1],
          [16, 214, 1.2],
          [144, 218, 1.1],
          [32, 225, 2.2],
          [132, 204, 2.3],
          [44, 42, 0.9],
          [116, 40, 0.9],
        ]),
      ) +
      // Recessed tympan plate: dark indigo paper with radial light-pressure indigo pencil.
      p.dark(circle(cx, cy, R_OUT + 1.2), VOID) +
      p.dark(plateDisc, PLATE_DEEP) +
      p.pencil(plateDisc, {
        color: PLATE_INDIGO,
        pressure: 0.48,
        angle: -54,
        fade: { at: [cx, cy], r: R_IN, hold: 0.2 },
      }) +
      grid +
      (tiny
        ? ""
        : p.line(circle(cx, cy, R_IN - 0.8), {
            color: VOID,
            weight: 1.8,
            opacity: 0.58,
            pressed: false,
          })) +
      // Outer limb: brass bezel with strokes running around the ring + dark engraved degree track.
      (tiny
        ? p.pencil(limbFull, { color: p.accent, pressure: 0.92 })
        : brassRing(cx, cy, R_BEZEL, R_OUT, 103, 3, 1.2) +
          p.pencil(cardinalStuds, { color: p.light, pressure: 1 }) +
          p.dark(limbTrack, TRACK_DARK) +
          ringStrokes(cx, cy, R_IN + 0.5, R_BEZEL - 0.5, TRACK_SHEEN, {
            tracks: large ? 3 : 2,
            weight: large ? 1.1 : 1.35,
            opacity: 0.55,
            seed: 419,
          }) +
          p.line(circle(cx, cy, R_BEZEL), {
            color: GOLD_SHADE,
            weight: 0.8,
            pressed: false,
          }) +
          p.line(minorTicks, {
            weight: large ? 0.85 : 0.95,
            opacity: 0.86,
            pressed: false,
          }) +
          p.line(majorTicks, {
            weight: large ? 1.25 : 1.4,
            opacity: 0.96,
            pressed: false,
          })) +
      p.k(circle(cx, cy, R_OUT)) +
      p.m(circle(cx, cy, R_IN)) +
      reteLayer +
      alidadeLayer +
      eyeLayer +
      crownLayer
    );
  },
  // Composed for the near-square window: the disc a little larger, the crown and ring drawn in.
  reference: (k) => {
    const cx = 80;
    const cy = 130;
    const R = 66;
    const RB = 61;
    const RI = 54.5;
    const brass = k.tone(k.local.brass);
    const gold = k.tone(k.local.gold);
    const bone = k.tone(k.local.bone);
    const indigo = k.tone(k.local.indigo);
    // The night thrown back on the metal's shadow side.
    const cool = k.mix(k.mix(k.local.azure, k.suit.haze, 0.4), k.local.slate, 0.4);
    const iris = k.mix(k.local.water, k.local.leaf, 0.42);
    // Round metal: a cream highlight where the light strikes, copper in the turn, umber in shadow.
    const cream = k.mix(brass.glint, "#FFF6D8", 0.5);
    const copper = k.tone(k.local.copper);
    const umber = k.mix(k.local.darkWood, k.suit.deep, 0.42);
    const metal = (from: readonly [number, number], to: readonly [number, number]) =>
      k.lin(from, to, [
        [0, cream],
        [0.13, brass.lit],
        [0.4, k.mix(brass.lit, copper.mid, 0.45)],
        [0.68, k.mix(brass.mid, umber, 0.55)],
        [1, umber],
      ]);
    const across = metal([cx - 46, cy - 48], [cx + 48, cy + 46]);

    const disc = circle(cx, cy, R);
    const limb = ring(cx, cy, R, RB);
    const track = ring(cx, cy, RB, RI);
    const plate = circle(cx, cy, RI);
    const ex = cx;
    const ey = cy - 9;
    const reteRing = ring(ex, ey, 37.5, 32.5);
    const pointerDefs = (
      [
        [302, 330, -4.6],
        [44, 24, 4.2],
        [134, 118, -4.2],
        [202, 214, 4.2],
      ] as const
    ).map(([a0, a1, bend]) => ({
      base: polar(ex, ey, 36, a0),
      tip: polar(cx, cy, 46.5, a1),
      bend,
    }));
    const pointers = pointerDefs.map((s) => pointer(s.base, s.tip, 4.2, s.bend)).join("");
    const tipStar = (s: (typeof pointerDefs)[number]) => star4(s.tip[0], s.tip[1], 5.6, 0.3);
    const tipStars = pointerDefs.map(tipStar).join("");
    // The one deepest in the shadow is dull bronze, with a touch of the night on its edge.
    const [shadeStar, litStars] = [pointerDefs[2]!, pointerDefs.filter((_, i) => i !== 2)];

    // Twelve hour marks cut into the limb: pale where the light finds them, lost in the shadow.
    const ticks = Array.from({ length: 12 }, (_, i) => {
      const a = i * 30 + 15;
      const [x0, y0] = polar(cx, cy, RI + 1.6, a);
      const [x1, y1] = polar(cx, cy, RB - 1.2, a);
      const lit = 0.5 - 0.5 * Math.cos(((a + 45) * Math.PI) / 180);
      return k.line(
        `M${x0} ${y0}L${x1} ${y1}`,
        lit > 0.5 ? brass.deep : k.mix(brass.mid, brass.glint, 0.5),
        2.1,
      );
    }).join("");

    const blade = "M33 -3.8L57 -3.3L62 -5.8L73 0L62 5.8L57 3.3L33 3.8Z";
    const blades = blade + "M-33 -3.8L-57 -3.3L-62 -5.8L-73 0L-62 5.8L-57 3.3L-33 3.8Z";
    const onRule = (svg: string, dx = 0, dy = 0) =>
      `<g transform="translate(${cx + dx} ${cy + dy}) rotate(-22)">${svg}</g>`;

    const EW = 27;
    const almond = `M${cx - EW} ${cy}Q${cx} ${cy - 27} ${cx + EW} ${cy}Q${cx} ${cy + 27} ${cx - EW} ${cy}Z`;
    const bezel = `M${cx - EW - 4.2} ${cy}Q${cx} ${cy - 33} ${cx + EW + 4.2} ${cy}Q${cx} ${cy + 33} ${cx - EW - 4.2} ${cy}Z`;
    const lidShade = `M${cx - EW} ${cy}Q${cx} ${cy - 27} ${cx + EW} ${cy}Q${cx + 9} ${cy - 8.5} ${cx - EW} ${cy}Z`;
    const irisDisc = circle(cx, cy, 11);
    const pupil = circle(cx, cy, 4.6);

    const crown =
      `M56.3 68.4C57 60 59.5 52.5 63 46.5C66.5 52 70 55 73.5 54.5C76 49 78 44 80 38.5` +
      `C82 44 84 49 86.5 54.5C90 55 93.5 52 97 46.5C100.5 52.5 103 60 103.7 68.4A${R} ${R} 0 0 0 56.3 68.4Z`;
    const crownShade = `M80 38.5C82 44 84 49 86.5 54.5C90 55 93.5 52 97 46.5C100.5 52.5 103 60 103.7 68.4A${R} ${R} 0 0 0 84 64.2Z`;
    const gem = "M80 53.4L83.6 58.4L80 63.4L76.4 58.4Z";
    const shackle = "M77 40.5L78.2 33.5H81.8L83 40.5Z";
    const hangRing = ring(cx, 27.5, 7.4, 4.3);
    const stars = starField([
      [-24, 30, 1.6],
      [6, 18, 1.4],
      [34, 44, 1.3],
      [128, 24, 1.7],
      [160, 52, 1.4],
      [186, 22, 1.5],
      [-18, 96, 1.5],
      [-30, 160, 1.4],
      [178, 112, 1.6],
      [190, 176, 1.4],
      [4, 196, 1.5],
      [150, 204, 2.4],
      [-6, 54, 2.3],
    ]);

    const picture =
      k.sky({
        horizon: 196,
        lift: 0.46,
        glow: { at: [cx - 6, cy - 8], r: 112, color: k.suit.bright, strength: 0.6 },
      }) +
      // The cord it hangs from, and the turned ring.
      k.line(`M${cx} 0V22`, k.tone(k.local.rope).mid, 1.8) +
      k.fill(hangRing, metal([cx - 6, 21], [cx + 7, 35])) +
      k.fill(shackle, brass.mid) +
      // The mater: a brass limb round a recessed plate of night-blue enamel.
      k.soft(k.fill(circle(cx + 3, cy + 4, R + 1), k.suit.deep, 0.55), 4) +
      k.fill(disc, across) +
      k.fill(
        track,
        k.lin(
          [cx - 44, cy - 44],
          [cx + 44, cy + 44],
          [
            [0, k.mix(brass.lit, copper.mid, 0.6)],
            [0.5, k.mix(brass.mid, umber, 0.6)],
            [1, k.mix(umber, k.suit.deep, 0.4)],
          ],
        ),
      ) +
      ticks +
      k.fill(
        plate,
        k.rad(
          [cx, cy],
          RI,
          [
            [0, k.mix(indigo.shadow, k.suit.mid, 0.4)],
            [0.55, k.mix(k.suit.dark, k.suit.deep, 0.4)],
            [1, k.suit.deep],
          ],
          [cx + 12, cy + 16],
        ),
      ) +
      k.clip(
        plate,
        // The limb's shadow on the plate, and two engraved circles of the sky.
        k.soft(k.line(circle(cx + 2.5, cy + 3, RI + 1.5), k.suit.deep, 7, 0.85), 2.2) +
          `<path d="${circle(cx, cy + 14, 30)}" fill="none" stroke="${k.mix(brass.mid, k.suit.mid, 0.45)}" stroke-width="1.7" stroke-dasharray="26 9 40 12" opacity="0.8"/>` +
          k.line(`M${cx - RI} ${cy + 22}H${cx + RI}`, k.mix(brass.mid, k.suit.mid, 0.5), 1.4, 0.5) +
          // The rete and the rule throw their shadows on the plate.
          k.soft(
            `<g transform="translate(2.4 3.2)">${k.fill(reteRing + pointers, k.suit.deep, 0.8)}</g>`,
            1.2,
          ),
      ) +
      // Glints along the limb where the light strikes it; a cool edge where the night does.
      k.line(arc(cx, cy, R - 1.5, -66, -34), brass.glint, 2.2, 0.95) +
      k.line(arc(cx, cy, R - 1.5, -23, -13), brass.glint, 1.8, 0.85) +
      k.line(arc(cx, cy, R - 1.5, -97, -90), brass.glint, 1.6, 0.7) +
      // The lower right of the rim is lost in the night for a stretch, then finds the blue again.
      k.soft(k.line(arc(cx, cy, R - 2.5, 108, 132), k.suit.dark, 6.5, 0.85), 1.6) +
      // The night thrown back on the shadow side: soft, broken, never one bright stripe.
      k.soft(
        k.line(arc(cx, cy, R - 2.2, 140, 162) + arc(cx, cy, R - 2.2, 170, 184), cool, 3.6, 0.85) +
          k.line(arc(cx, cy, R - 2, 88, 100), cool, 3, 0.65),
        0.9,
      ) +
      k.line(arc(cx, cy, R - 2.5, 196, 236), copper.lit, 2.4, 0.55) +
      k.line(arc(cx, cy, RB, -60, 40), brass.deep, 1.3, 0.7) +
      // The rete: an eccentric ring with four star pointers.
      k.fill(reteRing, metal([ex - 27, ey - 27], [ex + 28, ey + 27])) +
      k.line(arc(ex, ey, 36.4, -62, -24), cream, 1.7, 0.9) +
      k.fill(
        pointers,
        k.lin(
          [cx - 46, cy - 46],
          [cx + 46, cy + 46],
          [
            [0, brass.lit],
            [0.55, brass.mid],
            [1, brass.shadow],
          ],
        ),
      ) +
      k.fill(litStars.map(tipStar).join(""), gold.glint) +
      k.fill(tipStar(shadeStar), k.mix(brass.mid, umber, 0.4)) +
      k.line(
        `M${shadeStar.tip[0] + 1.2} ${shadeStar.tip[1] + 3.6}L${shadeStar.tip[0] + 4.4} ${shadeStar.tip[1] + 0.6}`,
        cool,
        1.2,
        0.85,
      ) +
      // The rule, lit along its upper edge.
      k.soft(onRule(k.fill(blades, k.suit.deep, 0.7), 2, 3.4), 1.3) +
      onRule(
        k.fill(
          blades,
          k.lin(
            [0, -5.5],
            [0, 5.5],
            [
              [0, brass.glint],
              [0.42, brass.lit],
              [0.56, brass.mid],
              [1, brass.shadow],
            ],
          ),
        ) + k.fill(circle(-50, 0, 1.9) + circle(50, 0, 1.9), brass.deep),
      ) +
      // The eye at the hub: the one green thing under all that gold.
      k.soft(k.fill(bezel, k.suit.deep, 0.8), 2.4) +
      k.glow(cx, cy, 36, k.local.flame, 0.5) +
      k.fill(
        bezel,
        k.lin(
          [cx, cy - 17],
          [cx, cy + 17],
          [
            [0, brass.glint],
            [0.3, brass.lit],
            [0.7, brass.mid],
            [1, brass.shadow],
          ],
        ),
      ) +
      k.fill(
        almond,
        k.lin(
          [cx - 20, cy - 8],
          [cx + 22, cy + 10],
          [
            [0, "#FFFBEC"],
            [0.55, bone.lit],
            [1, k.mix(bone.mid, k.suit.bright, 0.45)],
          ],
        ),
      ) +
      k.clip(
        almond,
        k.fill(circle(cx, cy, 12.4), k.mix(iris, k.local.ink, 0.72)) +
          k.fill(
            irisDisc,
            k.rad(
              [cx, cy],
              11,
              [
                [0, k.mix(iris, k.local.flameCore, 0.55)],
                [0.45, k.mix(iris, "#FFFFFF", 0.12)],
                [1, k.mix(iris, k.local.deepWater, 0.55)],
              ],
              [cx + 2.5, cy + 4.5],
            ),
          ) +
          k.fill(pupil, k.mix(k.local.ink, k.suit.deep, 0.5)) +
          // The lid's shadow on the white: a rosy grey, never a flat cut-out.
          k.soft(
            k.fill(lidShade, k.mix(k.tone(k.local.rose).shadow, k.local.slate, 0.35), 0.78),
            1.2,
          ),
      ) +
      // The crown it wears: gold, a ruby at its brow.
      k.fill(
        crown,
        k.lin(
          [58, 48],
          [104, 64],
          [
            [0, gold.glint],
            [0.3, gold.lit],
            [0.65, gold.mid],
            [1, gold.shadow],
          ],
        ),
      ) +
      k.clip(
        crown,
        k.fill(crownShade, gold.shadow, 0.5) +
          k.line(arc(cx, cy, R + 2.4, -22, 22), gold.shadow, 2.6, 0.8),
      ) +
      k.fill(
        gem,
        k.rad(
          [80, 58.4],
          5.5,
          [
            [0, k.local.rose],
            [0.5, k.local.berry],
            [1, k.local.wine],
          ],
          [78.8, 56.6],
        ),
      );

    return {
      picture,
      focus: [30, 206],
      salience:
        k.focus(cx, cy, 36, 24) +
        k.mark(disc, 0.5, 2) +
        k.mark(limb + track, 0.25, 1) +
        k.mark(reteRing + pointers + tipStars, 0.3, 1) +
        onRule(k.mark(blades, 0.4, 1)) +
        k.mark(crown + hangRing, 0.72, 1.5),
      direction:
        k.around(cx, cy, R + 2, R + 2, 0.85) +
        onRule(k.dir(blades, -22)) +
        k.dir(bezel, 3) +
        k.dir(crown, 84),
      crisp: k.mark(almond) + k.mark(irisDisc) + onRule(k.mark(blades)) + k.mark(crown),
      specks:
        k.fill(stars, k.light) +
        k.fill(circle(cx - 3.8, cy - 4, 2), "#FFFFFF") +
        k.fill(circle(78.6, 56.4, 1.3), "#FFE6EC") +
        k.fill(circle(63, 45.2, 1.8) + circle(97, 45.2, 1.8) + circle(80, 37, 1.9), bone.glint),
    };
  },
};
