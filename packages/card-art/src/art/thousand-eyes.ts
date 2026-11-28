import { circle, polar, rays, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

/** Alternating garnet & warm amber-rose irises for the watchers, amber-gold for the great eye (no blue). */
const GARNET = "#D44874";
const ROSE_GOLD = "#E28E4C";
const SCLERA_GREAT_HI = "#FAF2E2";
const SCLERA_GREAT_LO = "#CDB996";
const SCLERA_A = "#E6D7BA";
const SCLERA_B = "#F0DBBD";
const AMBER_CORE = "#FFF4C4";
const AMBER_MID = "#F4B340";
const AMBER_EDGE = "#C6741D";
const AMBER_STRIA = "#7D390E";
const VOID = "#0B0910";
const GLEAM = "#FFFDF5";

const n = (v: number) => Math.round(v * 10) / 10;

const lozenge = (x: number, y: number, rx: number, ry: number) =>
  `M${n(x)} ${n(y - ry)}L${n(x + rx)} ${n(y)}L${n(x)} ${n(y + ry)}L${n(x - rx)} ${n(y)}Z`;

/** Circular arc on (cx, cy) of radius r between angles a0 and a1 (degrees, 0 = right, clockwise). */
const cArc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const r0 = (a0 * Math.PI) / 180;
  const r1 = (a1 * Math.PI) / 180;
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  return `M${n(cx + r * Math.cos(r0))} ${n(cy + r * Math.sin(r0))}A${n(r)} ${n(r)} 0 ${large} 1 ${n(cx + r * Math.cos(r1))} ${n(cy + r * Math.sin(r1))}`;
};

/** Transform a local (lx, ly) into world space at (ox, oy) rotated by `deg`. */
const xform = (ox: number, oy: number, cos: number, sin: number, lx: number, ly: number) =>
  [n(ox + lx * cos - ly * sin), n(oy + lx * sin + ly * cos)] as const;

/**
 * Openness cadence (lid aperture / half-width) around each 12-eye ring.
 * Positions stay mathematically regular; wide and half-lidded watchers mix so the ring feels alive.
 */
const INNER_OPEN = [0.7, 0.41, 0.62, 0.72, 0.4, 0.64, 0.72, 0.42, 0.6, 0.7, 0.4, 0.62] as const;
const OUTER_OPEN = [0.42, 0.68, 0.4, 0.64, 0.7, 0.58, 0.58, 0.7, 0.41, 0.66, 0.42, 0.68] as const;

/** The Thousand Eyes: a burnished great eye ringed by quick two-stroke watchers in alternating pencils, with light glowing charms over bare midnight sky. */
export const thousandEyes: ArtPiece = {
  focus: [14, 197],
  draw: (p) => {
    const cx = 80;
    const cy = 90;
    const tiny = p.tiny;
    const medium = p.size === "medium";

    // -------------------------------------------------------------------------
    // Watcher rings: each small eye is a quick two-stroke drawing in alternating
    // pencils — open dark paper showing in the whites, a sketched iris dab,
    // heavier upper lid stroke and lighter/broken lower lid stroke.
    // -------------------------------------------------------------------------
    const rInner = 41.5;
    const wInner = 7.8;
    const rOuter = 56;
    const wOuter = 7.0;

    let scleraA = "";
    let irisStrokesA = "";
    let irisStrokesB = "";
    let tinySclera = "";
    let tinyIris = "";
    let pupils = "";
    let gleams = "";
    let upperLids = "";
    let upperHeavyLids = "";
    let lowerLids = "";

    const addWatcher = (
      x: number,
      y: number,
      w: number,
      deg: number,
      open: number,
      alt: boolean,
    ) => {
      // Keep every watcher open enough that both lids, pale white corners & iris dab always read at 150px.
      const effOpen = tiny ? 0.64 : Math.max(open, 0.56);
      const h = w * effOpen;
      const rad = (deg * Math.PI) / 180;
      const [cos, sin] = [Math.cos(rad), Math.sin(rad)];
      const pt = (lx: number, ly: number) => xform(x, y, cos, sin, lx, ly);

      const [lx, ly] = pt(-w, 0);
      const [rx, ry] = pt(w, 0);
      const [ux, uy] = pt(0, -h * 1.6);
      const [dx, dy] = pt(0, h * 1.6);
      const irisR = w * (tiny ? 0.42 : 0.46);
      const pupilR = irisR * 0.46;

      if (tiny) {
        tinySclera += `M${lx} ${ly}Q${ux} ${uy} ${rx} ${ry}Q${dx} ${dy} ${lx} ${ly}Z`;
        tinyIris += circle(x, y, irisR);
        pupils += circle(x, y, pupilR);
        return;
      }

      // Sliver of pale paper on both eye corners (leaving bare dark paper breathing around the iris).
      const [wl0, wy0] = pt(-w * 0.78, 0.05);
      const [wl1, wy1] = pt(-irisR * 0.85, -h * 0.22);
      const [wr0, wyr0] = pt(irisR * 0.85, -h * 0.22);
      const [wr1, wyr1] = pt(w * 0.78, 0.05);
      scleraA += `M${wl0} ${wy0}L${wl1} ${wy1}M${wr0} ${wyr0}L${wr1} ${wyr1}`;

      // Sketched iris dab in alternating garnet and warm rose-gold pencils.
      const iDab =
        cArc(x, y, irisR * 0.78, deg - 150, deg + 150) +
        cArc(x, y, irisR * 0.44, deg - 100, deg + 165);
      if (alt) irisStrokesB += iDab;
      else irisStrokesA += iDab;

      pupils += circle(x, y, pupilR);
      gleams += circle(x - irisR * 0.34, y - irisR * 0.34, Math.max(0.8, irisR * 0.24));

      // Unified two-stroke lid drawing in bone ink so every watcher reads unmistakably as an eye
      // while alternating iris pencils carry the colour rhythm.
      const [ulx, uly] = pt(-w * 1.08, 0.2);
      const [urx, ury] = pt(w * 1.08, 0.2);
      const upperStroke = `M${ulx} ${uly}Q${ux} ${uy} ${urx} ${ury}`;

      const [llx, lly] = pt(-w * 0.94, 0.08);
      const [lrx, lry] = pt(w * 0.94, 0.08);
      const lowerStroke = `M${llx} ${lly}Q${dx} ${dy} ${lrx} ${lry}`;

      if (open <= 0.46) upperHeavyLids += upperStroke;
      else upperLids += upperStroke;
      lowerLids += lowerStroke;
    };

    if (tiny) {
      for (let i = 0; i < 12; i++) {
        const a = i * 30;
        const [x, y] = polar(cx, cy, 48.5, a);
        addWatcher(x, y, 9.4, a + 90, 0.64, i % 2 === 1);
      }
    } else {
      for (let i = 0; i < 12; i++) {
        const a = i * 30 + 15;
        const [x, y] = polar(cx, cy, rOuter, a);
        addWatcher(x, y, wOuter, a + 90, OUTER_OPEN[i]!, i % 2 === 0);
      }
      for (let i = 0; i < 12; i++) {
        const a = i * 30;
        const [x, y] = polar(cx, cy, rInner, a);
        addWatcher(x, y, wInner, a + 90, INNER_OPEN[i]!, i % 2 === 1);
      }
    }

    const watchersLayer = tiny
      ? p.pencil(tinySclera, { color: p.ink, pressure: 1 }) +
        p.pencil(tinyIris, { color: GARNET, pressure: 1 }) +
        p.dark(pupils, VOID)
      : p.line(scleraA, {
          color: SCLERA_A,
          weight: medium ? 2.4 : 2.1,
          opacity: 0.78,
          pressed: false,
        }) +
        p.line(irisStrokesA, {
          color: GARNET,
          weight: medium ? 2.15 : 1.95,
          opacity: 0.96,
          pressed: false,
        }) +
        p.line(irisStrokesB, {
          color: ROSE_GOLD,
          weight: medium ? 2.1 : 1.9,
          opacity: 0.94,
          pressed: false,
        }) +
        p.dark(pupils, VOID) +
        p.pencil(gleams, { color: GLEAM, pressure: 1 }) +
        p.line(upperLids, {
          color: p.ink,
          weight: medium ? 1.45 : 1.25,
          opacity: 0.95,
          pressed: false,
        }) +
        p.line(upperHeavyLids, {
          color: p.ink,
          weight: medium ? 1.95 : 1.65,
          opacity: 0.98,
          pressed: false,
        }) +
        p.line(lowerLids, {
          color: SCLERA_B,
          weight: medium ? 0.95 : 0.82,
          opacity: 0.78,
          pressed: false,
        });

    // -------------------------------------------------------------------------
    // Great central eye: THE burnished bright focal point.
    // -------------------------------------------------------------------------
    const W = tiny ? 27.5 : 24.5;
    const lidUpCtrl = tiny ? 27 : 24;
    const lidDnCtrl = tiny ? 24 : 21;
    const irisY = cy - 0.3;
    const irisR = tiny ? 13.2 : 11.6;
    const pupilR = tiny ? 5.3 : 4.7;
    const almond = `M${cx - W} ${cy}Q${cx} ${cy - lidUpCtrl} ${cx + W} ${cy}Q${cx} ${cy + lidDnCtrl} ${cx - W} ${cy}Z`;
    const lidShadow = `M${cx - W} ${cy}Q${cx} ${cy - lidUpCtrl} ${cx + W} ${cy}Q${cx} ${cy - (tiny ? 18 : 15)} ${cx - W} ${cy}Z`;
    const upperBand = `M${cx - W - 1.5} ${cy}Q${cx} ${cy - (tiny ? 35 : 30.2)} ${cx + W + 1.5} ${cy}Q${cx} ${cy - (lidUpCtrl - 0.8)} ${cx - W - 1.5} ${cy}Z`;
    const lowerBand = `M${cx - W - 1} ${cy}Q${cx} ${cy + (tiny ? 29 : 24.2)} ${cx + W + 1} ${cy}Q${cx} ${cy + (lidDnCtrl - 0.6)} ${cx - W - 1} ${cy}Z`;
    const upperRim = `M${cx - W - 1.5} ${cy}Q${cx} ${cy - 30.2} ${cx + W + 1.5} ${cy}`;
    const upperInnerEdge = `M${cx - W} ${cy}Q${cx} ${cy - (lidUpCtrl - 0.4)} ${cx + W} ${cy}`;
    const lowerRim = `M${cx - W - 1} ${cy}Q${cx} ${cy + 24.2} ${cx + W + 1} ${cy}`;
    const foldUp = `M${cx - W + 3} ${cy - 7}Q${cx} ${cy - 33.4} ${cx + W - 3} ${cy - 7}`;
    const foldDown = `M${cx - W + 6} ${cy + 6.5}Q${cx} ${cy + 27.4} ${cx + W - 6} ${cy + 6.5}`;

    const irisDisc = circle(cx, irisY, irisR);
    const irisCore = circle(cx, irisY, irisR * 0.64);
    const irisRimArcs =
      cArc(cx, irisY, irisR - 1.1, -30, 145) + cArc(cx, irisY, irisR - 1.8, 165, 320);

    const irisDetail = tiny
      ? ""
      : p.line(irisRimArcs, { color: AMBER_EDGE, weight: 1.6, opacity: 0.78, taper: "both" }) +
        p.line(rays(cx, irisY, 12, 5.2, 10.9, 0), {
          color: AMBER_STRIA,
          weight: medium ? 0.95 : 0.8,
          opacity: 0.7,
          taper: "end",
        }) +
        p.line(rays(cx, irisY, 8, 5.1, 9.6, 22.5), {
          color: p.light,
          weight: medium ? 0.9 : 0.75,
          opacity: 0.82,
          taper: "end",
        }) +
        p.line(circle(cx, irisY, 6.8), { color: AMBER_CORE, weight: 0.75, opacity: 0.72 });

    const catchlightD = tiny
      ? circle(cx - 4.8, cy - 4.0, 2.9)
      : `M${n(cx - 6.3)} ${n(cy - 2.3)}Q${n(cx - 4.9)} ${n(cy - 6.1)} ${n(cx - 1.6)} ${n(cy - 5.3)}Q${n(cx - 3.8)} ${n(cy - 3.7)} ${n(cx - 4.5)} ${n(cy - 1.4)}Z`;

    const lashOffsets = tiny ? [] : medium ? [-11, 0, 11] : [-16, -8, 0, 8, 16];
    const lashes = lashOffsets
      .map((dx) => {
        const t = (dx + W + 1.5) / (2 * (W + 1.5));
        const y = cy - 60.4 * t * (1 - t);
        const len = 4.6 - Math.abs(dx) * 0.08;
        const sx = (dx / W) * 2.0;
        return `M${n(cx + dx)} ${n(y - 0.5)}l${n(sx)} ${n(-len)}`;
      })
      .join("");

    // Subtle radial pale-gold glow fanning softly from the central eye inside & just past the inner ring.
    const eyeHalo = tiny
      ? p.glow(cx, cy, 56, 0.62)
      : p.line(rays(cx, cy, 18, 22, 28, 10), {
          color: p.light,
          weight: 1.0,
          opacity: 0.34,
          taper: "end",
        }) +
        p.line(rays(cx, cy, 24, 29.5, 35.5, 7.5), {
          color: p.light,
          weight: 0.9,
          opacity: 0.44,
          taper: "end",
        });

    // -------------------------------------------------------------------------
    // Light hanging charms: bare dark paper interior, crisp pale-gold rim & bright glyph.
    // -------------------------------------------------------------------------
    const tipR = rInner + wInner;
    const [lx, ly] = polar(cx, cy, tipR, 210);
    const [mx, my] = polar(cx, cy, tipR, 180);
    const [rxPos, ryPos] = polar(cx, cy, tipR, 150);
    const drops = [
      { x: lx, topY: tiny ? 137 : ly, ty: 170, rx: 6.5, ry: 9.0 },
      { x: mx, topY: tiny ? 148 : my, ty: 185, rx: 8.2, ry: 10.8 },
      { x: rxPos, topY: tiny ? 137 : ryPos, ty: 170, rx: 6.5, ry: 9.0 },
    ] as const;

    const threadPaths = drops
      .map(({ x, topY, ty, ry }) => `M${n(x)} ${n(topY)}V${n(ty - ry - (tiny ? 1.5 : 2.8))}`)
      .join("");
    const jumpRings = drops.map(({ x, ty, ry }) => circle(x, ty - ry - 1.5, 1.4)).join("");

    const pendantThreads = tiny
      ? p.line(threadPaths, { color: p.light, weight: 1.7, opacity: 0.78 })
      : p.line(threadPaths, { color: p.light, weight: 0.9, opacity: 0.88, dash: "1.8 2.4" }) +
        p.line(jumpRings, { color: p.light, weight: 0.85, opacity: 0.86 });

    const pendantBodies = drops
      .map(({ x, ty, rx, ry }) => {
        const outerD = lozenge(x, ty, rx, ry);
        const litTopEdge = `M${n(x - rx)} ${n(ty)}L${n(x)} ${n(ty - ry)}L${n(x + rx)} ${n(ty)}`;
        const sigilMark = tiny
          ? p.pencil(lozenge(x, ty, rx * 0.42, ry * 0.42), { color: p.light, pressure: 1 })
          : p.line(
              `M${n(x)} ${n(ty - ry * 0.5)}V${n(ty + ry * 0.5)}M${n(x - rx * 0.38)} ${n(ty + ry * 0.22)}H${n(x + rx * 0.38)}`,
              { color: GLEAM, weight: medium ? 1.45 : 1.25 },
            ) + p.pencil(circle(x, ty - ry * 0.2, rx * 0.22), { color: GLEAM, pressure: 1 });
        return (
          p.dark(outerD) +
          (tiny ? p.pencil(outerD, { color: p.accent, pressure: 0.5 }) : "") +
          p.line(outerD, { color: p.accent, weight: tiny ? 3.4 : p.weight("m") * 1.25 }) +
          (tiny
            ? ""
            : p.line(litTopEdge, { color: p.light, weight: 1.05, opacity: 0.95, pressed: false })) +
          sigilMark
        );
      })
      .join("");

    return (
      // Bare midnight sky with a few hand-placed stars so the eye pattern reads cleanly.
      p.stars(
        starField([
          [14, 22, 1.2],
          [146, 20, 1.4],
          [14, 206, 1.0],
          [146, 206, 1.1],
          [18, 150, 1.0],
          [142, 150, 1.0],
        ]),
      ) +
      eyeHalo +
      (p.size === "large"
        ? p.line(circle(cx, cy, 49), {
            color: p.accent,
            weight: "f",
            opacity: 0.36,
            restate: true,
          })
        : "") +
      p.line(circle(cx, cy, tiny ? 33.2 : 29), {
        color: p.accent,
        weight: p.weight("m"),
        opacity: tiny ? 1 : 0.86,
        restate: true,
      }) +
      pendantThreads +
      watchersLayer +
      // Great central eye: burnished ivory sclera, radiant amber-gold iris, dark pupil, bright catchlight.
      p.dark(almond, VOID) +
      p.pencil(almond, { color: SCLERA_GREAT_HI, pressure: 1, angle: 3 }) +
      (tiny
        ? ""
        : p.pencil(almond, {
            color: SCLERA_GREAT_LO,
            pressure: 0.45,
            angle: 8,
            fade: { rim: 5.5 },
          })) +
      p.pencil(irisDisc, { color: AMBER_MID, pressure: 1, angle: -24, within: almond }) +
      p.pencil(irisCore, { color: AMBER_CORE, pressure: 1, angle: 12, within: almond }) +
      irisDetail +
      p.line(irisDisc, { color: VOID, weight: tiny ? 1.7 : 1.15 }) +
      p.dark(circle(cx, irisY, pupilR), VOID) +
      p.pencil(lidShadow, {
        color: VOID,
        pressure: tiny ? 0.26 : 0.44,
        angle: 3,
        within: almond,
      }) +
      p.pencil(catchlightD, { color: GLEAM, pressure: 1 }) +
      (tiny ? "" : p.pencil(circle(cx + 4.4, cy + 3.2, 1.05), { color: p.light, pressure: 1 })) +
      // Weighted gold lids with dark lash line, pale rim highlights & tapered lashes.
      p.pencil(upperBand, {
        color: p.accent,
        pressure: 0.94,
        angle: 2,
        over: { color: p.light, pressure: 0.34, angle: 16 },
      }) +
      p.pencil(lowerBand, { color: p.accent, pressure: 0.88, angle: -2 }) +
      p.line(upperInnerEdge, { color: VOID, weight: tiny ? 1.2 : 1.05 }) +
      (tiny
        ? ""
        : p.line(upperRim, { color: p.light, weight: "f" }) +
          p.line(lowerRim, { color: p.light, weight: n(p.weight("f") * 0.85), opacity: 0.85 }) +
          p.line(foldUp, { color: p.accent, weight: medium ? 1.1 : 1.15, opacity: 0.88 }) +
          p.line(foldDown, { color: p.accent, weight: "f", opacity: 0.65 }) +
          p.line(lashes, { color: p.accent, weight: p.weight("f") * 1.25, taper: "end" })) +
      pendantBodies +
      p.pencil(star4(cx, 20, 4.2), { color: p.light, pressure: 1 })
    );
  },
  // One great eye and a wheel of eight watchers, each big enough to read as an eye on the mat.
  reference: (k) => {
    const [cx, cy] = [80, 104];
    const iy = cy - 1;
    const ivory = k.tone(k.local.wax);
    const lid = k.tone(k.local.rose);
    const gold = k.tone(k.local.gold);
    const lash = k.mix(k.local.wine, k.suit.deep, 0.45);
    const teal = k.mix(k.local.water, k.local.glass, 0.2);

    // --- The great eye.
    const W = 44;
    const almond = `M${cx - W} ${cy}Q${cx} ${cy - 40} ${cx + W} ${cy}Q${cx} ${cy + 36} ${cx - W} ${cy}Z`;
    const upperLid = `M${cx - W - 4} ${cy + 1}Q${cx} ${cy - 59} ${cx + W + 4} ${cy + 1}Q${cx} ${cy - 40} ${cx - W - 4} ${cy + 1}Z`;
    const upperRim = `M${cx - W - 4} ${cy + 1}Q${cx} ${cy - 59} ${cx + W + 4} ${cy + 1}`;
    const lashLine = `M${cx - W} ${cy}Q${cx} ${cy - 40} ${cx + W} ${cy}`;
    const lowerLid = `M${cx - W - 3} ${cy}Q${cx} ${cy + 49} ${cx + W + 3} ${cy}Q${cx} ${cy + 36} ${cx - W - 3} ${cy}Z`;
    const lidShade = `M${cx - W} ${cy}Q${cx} ${cy - 40} ${cx + W} ${cy}Q${cx} ${cy - 20} ${cx - W} ${cy}Z`;
    const iris = circle(cx, iy, 20);
    const pupil = circle(cx, iy, 8.2);
    // Lashes: tapered gold flicks, unevenly spaced, short at the inner corner and long and
    // sweeping at the outer one.
    const lashes = [0.1, 0.19, 0.31, 0.46, 0.57, 0.67, 0.76, 0.84, 0.91]
      .map((t) => {
        const x = (1 - t) ** 2 * (cx - W - 4) + 2 * t * (1 - t) * cx + t ** 2 * (cx + W + 4);
        const y = (1 - t) ** 2 * (cy + 1) + 2 * t * (1 - t) * (cy - 59) + t ** 2 * (cy + 1);
        const [dx, dy] = [x - cx, y - (cy + 26)];
        const l = Math.hypot(dx, dy);
        const [ux, uy] = [dx / l, dy / l];
        // Along the lid, toward the outer corner.
        const [tx, ty] = [-uy, ux];
        const len = 3.5 + 10 * t ** 1.6 + k.rnd() * 2.5;
        const w = 0.9 + t * 0.9;
        const [mx, my] = [x + ux * len * 0.55, y + uy * len * 0.55];
        const [ex, ey] = [x + ux * len + tx * len * 0.5, y + uy * len + ty * len * 0.5];
        return `M${n(x - tx * w)} ${n(y - ty * w)}Q${n(mx - tx * w * 0.5)} ${n(my - ty * w * 0.5)} ${n(ex)} ${n(ey)}Q${n(mx + tx * w * 1.2)} ${n(my + ty * w * 1.2)} ${n(x + tx * w)} ${n(y + ty * w)}Z`;
      })
      .join("");
    // Striations in the iris: a few uneven spokes of darker amber.
    const spokes = Array.from({ length: 11 }, (_, i) => {
      const a = ((i * (360 / 11) + (k.rnd() - 0.5) * 16) * Math.PI) / 180;
      const [r0, r1] = [9.2 + k.rnd() * 1.5, 12.5 + k.rnd() * 3];
      return `M${n(cx + r0 * Math.cos(a))} ${n(iy + r0 * Math.sin(a))}L${n(cx + r1 * Math.cos(a))} ${n(iy + r1 * Math.sin(a))}`;
    }).join("");

    // --- The watchers: eight eyes on a ring, each iris its own jewel colour.
    const [ringRx, ringRy] = [76, 71];
    const GROW = 1.14;
    const jewels = [
      k.local.berry,
      k.local.leaf,
      k.local.azure,
      k.local.ember,
      k.local.violet,
      k.local.water,
      k.local.copper,
      k.local.rose,
    ];
    // Two of the watchers are half shut.
    const lift = [15, 17, 7.5, 16, 17, 13, 8, 15];
    // Not evenly spaced: two crowd together, and one is turned half away.
    const angles = [22.5, 71, 110, 157.5, 204, 246, 292.5, 334];
    const narrow = [1, 1, 1, 1, 1, 0.7, 1, 1];
    const watchers = jewels.map((jewel, i) => {
      const a = angles[i]!;
      const rad = (a * Math.PI) / 180;
      const [x, y] = [n(cx + ringRx * Math.sin(rad)), n(cy - ringRy * Math.cos(rad))];
      // Tilted half way to the ring's tangent, so each still sits upright enough to read as an eye.
      const turn = a > 180 ? a - 360 : a;
      const deg = n((Math.abs(turn) > 90 ? turn - Math.sign(turn) * 180 : turn) * 0.5);
      const up = lift[i]!;
      // Each iris looks in toward the great eye.
      const [gx, gy] = [cx - x, cy - y];
      const gl = Math.hypot(gx, gy);
      const [c, s] = [Math.cos((-deg * Math.PI) / 180), Math.sin((-deg * Math.PI) / 180)];
      const [ix, iyy] = [n(((gx * c - gy * s) / gl) * 2), n(((gx * s + gy * c) / gl) * 1.2 - 0.4)];
      return {
        jewel,
        up,
        place: (svg: string) =>
          `<g transform="translate(${x} ${y}) rotate(${deg}) scale(${n(GROW * narrow[i]!)} ${GROW})">${svg}</g>`,
        almond: `M-14.5 0Q0 ${-up} 14.5 0Q0 13 -14.5 0Z`,
        lid: `M-16.5 0.6Q0 -27.5 16.5 0.6Q0 ${-up} -16.5 0.6Z`,
        lashLine: `M-14.5 0Q0 ${-up} 14.5 0`,
        iris: circle(ix, iyy, 6.8),
        pupil: circle(ix, iyy, 3),
        // Where its catchlight falls, in the picture's own coordinates.
        glint: [
          n(x + ((ix - 2.2) * c + (iyy - 2.4) * s) * GROW),
          n(y + (-(ix - 2.2) * s + (iyy - 2.4) * c) * GROW),
        ] as const,
      };
    });
    const paleIvory = k.mix(ivory.lit, ivory.mid, 0.3);
    // The white of the eye turns a cool grey in its corners and under the lid.
    const coolGrey = k.mix(k.mix(k.local.slate, k.suit.haze, 0.6), ivory.lit, 0.25);

    // The wheel's thread, brushed: between each pair of watchers one stroke of gold that swells and
    // thins, no two alike, and one of them missing.
    const thread = watchers
      .map((_, i) => {
        if (i === 5) return "";
        const next = i === 7 ? angles[0]! + 360 : angles[i + 1]!;
        const [a0, a1] = [angles[i]! + 9 + k.rnd() * 3, next - 9 - k.rnd() * 4];
        const wide = 1.4 + k.rnd() * 1.3;
        const swell = 0.3 + k.rnd() * 0.4;
        const edge = (side: 1 | -1) =>
          Array.from({ length: 9 }, (__, j) => {
            const t = j / 8;
            const a = ((a0 + (a1 - a0) * t) * Math.PI) / 180;
            const w = side * wide * Math.sin(Math.PI * t ** (swell * 2)) ** 0.8;
            return `${n(cx + (ringRx + w) * Math.sin(a))} ${n(cy - (ringRy + w) * Math.cos(a))}`;
          });
        return `M${edge(1).join("L")}L${edge(-1).reverse().join("L")}Z`;
      })
      .join("");
    // The great eye, a little larger than drawn above.
    const big = (svg: string) =>
      `<g transform="translate(${cx} ${cy}) scale(1.13) translate(${-cx} ${-cy})">${svg}</g>`;
    const stars = starField([
      [80, 20, 2.6],
      [-12, 104, 1.6],
      [172, 104, 1.6],
      [36, 58, 1.4],
      [126, 150, 1.4],
      [80, 164, 1.5],
      [20, 204, 1.5],
      [146, 212, 1.6],
    ]);

    const picture =
      k.sky({
        horizon: 112,
        lift: 0.42,
        glow: { at: [cx, cy], r: 100, color: k.suit.bright, strength: 0.6 },
      }) +
      k.glow(cx, cy, 54, k.local.gold, 0.3) +
      k.fill(thread, k.mix(gold.lit, gold.mid, 0.3)) +
      watchers
        .map((w) =>
          w.place(
            k.fill(
              w.almond,
              k.lin(
                [-14, 0],
                [14, 0],
                [
                  [0, k.mix(paleIvory, lid.mid, 0.3)],
                  [0.3, paleIvory],
                  [0.75, paleIvory],
                  [1, k.mix(paleIvory, lid.mid, 0.4)],
                ],
              ),
            ) +
              k.clip(
                w.almond,
                k.fill(
                  w.iris,
                  k.rad([0, 0], 7.4, [
                    [0, k.mix(w.jewel, "#FFFFFF", 0.3)],
                    [0.55, w.jewel],
                    [1, k.mix(w.jewel, k.local.ink, 0.6)],
                  ]),
                ) +
                  k.fill(w.pupil, k.local.ink) +
                  k.soft(
                    k.line(w.lashLine, k.mix(k.suit.deep, k.local.violet, 0.25), 4.6, 0.6),
                    0.9,
                  ),
              ) +
              k.fill(
                w.lid,
                k.lin(
                  [0, -15],
                  [0, 0],
                  [
                    [0, lid.glint],
                    [0.45, lid.lit],
                    [1, k.mix(lid.mid, lid.shadow, 0.45)],
                  ],
                ),
              ) +
              k.line(w.lashLine, lash, 1.3),
          ),
        )
        .join("") +
      // The great eye: ivory, an amber-gold iris ringed in teal, rose lids rimmed with gold.
      big(
        k.fill(
          lowerLid,
          k.lin(
            [0, cy + 14],
            [0, cy + 25],
            [
              [0, lid.mid],
              [1, k.mix(lid.mid, lid.shadow, 0.5)],
            ],
          ),
        ) +
          k.fill(
            almond,
            k.rad([cx, cy], 47, [
              [0, ivory.glint],
              [0.5, ivory.lit],
              [0.8, k.mix(ivory.lit, coolGrey, 0.6)],
              [1, coolGrey],
            ]),
          ) +
          k.clip(
            almond,
            k.fill(
              iris,
              k.rad([cx, iy], 20, [
                [0.4, k.local.flameCore],
                [0.52, k.local.flame],
                [0.64, k.local.saffron],
                [0.71, k.mix(k.local.saffron, k.local.rust, 0.55)],
                [0.76, teal],
                [0.9, k.mix(teal, k.local.deepWater, 0.55)],
                [1, k.mix(k.local.deepWater, k.local.ink, 0.6)],
              ]),
            ) +
              k.line(spokes, k.mix(k.local.rust, k.local.saffron, 0.25), 1.5, 0.8) +
              // The white of the eye turns from warm on the lit side to cool on the far side.
              k.fill(
                almond,
                k.lin(
                  [cx - 44, 0],
                  [cx + 44, 0],
                  [
                    [0, k.local.flameCore, 0.35],
                    [0.4, coolGrey, 0],
                    [1, coolGrey, 0.7],
                  ],
                ),
              ) +
              k.fill(
                iris,
                k.lin(
                  [cx - 20, 0],
                  [cx + 20, 0],
                  [
                    [0.4, k.local.ink, 0],
                    [1, k.local.ink, 0.32],
                  ],
                ),
              ) +
              k.fill(pupil, k.local.ink) +
              // The lid's shadow across the top of the eyeball.
              k.soft(k.fill(lidShade, k.mix(k.suit.mid, lid.shadow, 0.35), 0.82), 1.6) +
              // Deeper down the far side, where it swallows part of the teal rim.
              k.soft(
                `<ellipse cx="${cx + 20}" cy="${cy - 13}" rx="25" ry="13" transform="rotate(24 ${cx + 20} ${cy - 13})" fill="${k.mix(k.suit.dark, lid.shadow, 0.3)}" opacity="0.72"/>`,
                2.6,
              ) +
              `<ellipse cx="${cx - 7.5}" cy="${iy - 8}" rx="4.2" ry="3.2" transform="rotate(-28 ${cx - 7.5} ${iy - 8})" fill="#FFFFFF"/>` +
              k.fill(circle(cx + 6.5, iy + 7, 1.7), k.light, 0.9),
          ) +
          k.fill(
            upperLid,
            k.lin(
              [cx - 30, cy - 34],
              [cx + 34, cy - 4],
              [
                [0, lid.lit],
                [0.6, k.mix(lid.lit, lid.mid, 0.5)],
                [1, lid.mid],
              ],
            ),
          ) +
          // The lid's own planes: a pale crown where the light lands, a deeper rose toward the far corner.
          k.clip(
            upperLid,
            k.soft(
              k.line(
                `M${cx - 34} ${cy - 16}Q${cx - 12} ${cy - 45} ${cx + 8} ${cy - 41}`,
                lid.glint,
                4.5,
                0.6,
              ),
              1.4,
            ) +
              k.soft(
                k.line(
                  `M${cx + 22} ${cy - 32}Q${cx + 40} ${cy - 16} ${cx + 48} ${cy}`,
                  lid.shadow,
                  6,
                  0.5,
                ),
                2,
              ),
          ) +
          k.line(lashLine, lash, 1.8) +
          k.line(upperRim, gold.lit, 2.2) +
          k.fill(lashes, gold.lit),
      );

    return {
      picture,
      focus: [10, 190],
      salience:
        k.focus(cx, cy - 2, 62, 45) +
        // The watchers are painted more loosely than the great eye.
        watchers.map((w) => w.place(k.mark(w.lid + w.almond, 0.62, 1.5))).join("") +
        k.mark(thread, 0.7, 1.6) +
        big(k.mark(lashes, 0.8, 1.6)),
      direction:
        k.clip(thread, k.around(cx, cy, ringRx + 6, ringRy + 6)) +
        big(k.dir(almond, 4) + k.rays(cx, iy, 20, 20, 0.85)) +
        big(
          k.flow(
            [
              [cx - 48, cy],
              [cx - 26, cy - 22],
              [cx, cy - 30],
              [cx + 26, cy - 22],
              [cx + 48, cy],
            ],
            11,
          ) +
            k.flow(
              [
                [cx - 46, cy + 2],
                [cx - 24, cy + 17],
                [cx, cy + 22],
                [cx + 24, cy + 17],
                [cx + 46, cy + 2],
              ],
              7,
            ),
        ),
      crisp:
        big(k.mark(almond) + k.mark(pupil)) +
        watchers.map((w) => w.place(k.mark(w.pupil))).join(""),
      specks:
        k.fill(stars, k.light) +
        watchers.map((w) => k.fill(circle(w.glint[0], w.glint[1], 1.4), "#FFFFFF")).join(""),
    };
  },
};
