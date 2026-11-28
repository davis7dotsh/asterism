import { PALETTE, SUIT_COLORS } from "../palette.ts";
import { circle, polar, star4, starField, starN } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const f1 = (v: number) => Math.round(v * 10) / 10;

/**
 * The Grand Orrery: a crowned brass sky-engine with a blazing golden sun and eight suit-coloured
 * worlds linked by one luminous constellation across two nested rings. Also the deck's emblem.
 */
export const grandOrrery: ArtPiece = {
  box: { w: 216, h: 172 },
  draw: (p) => {
    const cx = 108;
    const cy = 81;
    const tiny = p.tiny;
    const brassDeep = PALETTE.goldDeep;
    const standMid = "#7A541D";
    const standShade = "#3E2311";
    const sunAmber = "#F2A438";
    const ivory = "#FFFDF4";
    const night = PALETTE.bg;

    // Point on an ellipse centered at (cx, cy); t in degrees (0 = E, 90 = front, 180 = W, 270 = back).
    const at = (rx: number, ry: number, t: number) => {
      const a = (t * Math.PI) / 180;
      return [f1(cx + rx * Math.cos(a)), f1(cy + ry * Math.sin(a))] as const;
    };

    const eArc = (rx: number, ry: number, a0: number, a1: number) => {
      const [x0, y0] = at(rx, ry, a0);
      const [x1, y1] = at(rx, ry, a1);
      const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
      const sweep = a1 > a0 ? 1 : 0;
      return `M${x0} ${y0}A${f1(rx)} ${f1(ry)} 0 ${large} ${sweep} ${x1} ${y1}`;
    };

    const backArc = (rx: number, ry: number) => eArc(rx, ry, 178, 362);
    const frontArc = (rx: number, ry: number) => eArc(rx, ry, -2, 182);

    const ringBand = (rx: number, ry: number, halfW: number, isFront: boolean) => {
      const a0 = isFront ? 0 : 180;
      const a1 = isFront ? 180 : 360;
      const ox = rx + halfW;
      const oy = ry + halfW * 0.4;
      const ix = rx - halfW;
      const iy = ry - halfW * 0.4;
      const [ox0, oy0] = at(ox, oy, a0);
      const [ox1, oy1] = at(ox, oy, a1);
      const [ix1, iy1] = at(ix, iy, a1);
      const [ix0, iy0] = at(ix, iy, a0);
      return `M${ox0} ${oy0}A${f1(ox)} ${f1(oy)} 0 0 1 ${ox1} ${oy1}L${ix1} ${iy1}A${f1(ix)} ${f1(iy)} 0 0 0 ${ix0} ${iy0}Z`;
    };

    const R_IN = [52, 20.5] as const;
    const R_OUT = [88, 33.5] as const;
    const ARCH_RX = R_OUT[0];
    const ARCH_RY = 46;
    const archY = cy - ARCH_RY; // 35
    const meridianArch = `M${cx - ARCH_RX} ${cy}A${ARCH_RX} ${ARCH_RY} 0 0 1 ${cx + ARCH_RX} ${cy}`;

    type WorldSpec = {
      readonly ring: readonly [number, number];
      readonly deg: number;
      readonly color: string;
      readonly back: boolean;
      readonly r: number;
    };
    const worldSpecs: ReadonlyArray<WorldSpec> = [
      { ring: R_OUT, deg: 230, color: SUIT_COLORS.tide, back: true, r: 6.2 },
      { ring: R_OUT, deg: 310, color: SUIT_COLORS.ember, back: true, r: 6.2 },
      { ring: R_IN, deg: 2, color: SUIT_COLORS.root, back: false, r: 6.2 },
      { ring: R_OUT, deg: 22, color: SUIT_COLORS.veil, back: false, r: 6.7 },
      { ring: R_OUT, deg: 58, color: SUIT_COLORS.tide, back: false, r: 6.7 },
      { ring: R_OUT, deg: 122, color: SUIT_COLORS.root, back: false, r: 6.7 },
      { ring: R_OUT, deg: 158, color: SUIT_COLORS.ember, back: false, r: 6.7 },
      { ring: R_IN, deg: 178, color: SUIT_COLORS.veil, back: false, r: 6.2 },
    ];

    const worlds = worldSpecs.map((w) => ({
      ...w,
      rDraw: tiny ? w.r + 0.8 : w.r,
      pt: at(w.ring[0], w.ring[1], w.deg),
    }));

    const linkSeg = (i: number, j: number) => {
      const a = worlds[i]!;
      const b = worlds[j]!;
      const [x0, y0] = a.pt;
      const [x1, y1] = b.pt;
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const p0 = a.rDraw + 1.4;
      const p1 = b.rDraw + 1.4;
      return `M${f1(x0 + ux * p0)} ${f1(y0 + uy * p0)}L${f1(x1 - ux * p1)} ${f1(y1 - uy * p1)}`;
    };

    const drawLinks = (d: string) =>
      p.line(d, { color: p.body, weight: tiny ? 4.8 : 3.6, pressed: false }) +
      p.line(d, { color: p.ink, weight: tiny ? 2.1 : 1.35 });

    const backTopLink = linkSeg(0, 1);
    const frontLinks =
      linkSeg(7, 0) +
      linkSeg(1, 2) +
      linkSeg(2, 3) +
      linkSeg(3, 4) +
      linkSeg(4, 5) +
      linkSeg(5, 6) +
      linkSeg(6, 7);

    // Each planet: small burnished jewel accent in its own suit pencil, shaded around the sphere
    // away from the central star with a single crisp pale highlight (no uniform sticker rim).
    const drawWorld = (w: (typeof worlds)[number], idx: number) => {
      const [x, y] = w.pt;
      const r = w.rDraw;
      const disc = circle(x, y, r);
      const dx = cx - x;
      const dy = cy - y;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist;
      const uy = dy / dist;
      const hx = f1(x + ux * r * 0.4);
      const hy = f1(y + uy * r * 0.4);
      const sx = f1(x - ux * r * 0.72);
      const sy = f1(y - uy * r * 0.72);
      const deepColor = p.mix(w.color, night, 0.72);
      const rimColor = p.mix(w.color, p.light, 0.45);
      const paleColor = p.mix(w.color, ivory, 0.72);
      // Tangent angle perpendicular to the sun vector so shadow strokes curve around the sphere.
      const sphereAng = Math.round((Math.atan2(ux, -uy) * 180) / Math.PI);
      const sunDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      const litRimArc =
        `M${f1(x + Math.cos(((sunDeg - 55) * Math.PI) / 180) * r)} ${f1(y + Math.sin(((sunDeg - 55) * Math.PI) / 180) * r)}` +
        `A${f1(r)} ${f1(r)} 0 0 1 ${f1(x + Math.cos(((sunDeg + 55) * Math.PI) / 180) * r)} ${f1(y + Math.sin(((sunDeg + 55) * Math.PI) / 180) * r)}`;

      return (
        p.dark(circle(x, y, r + (tiny ? 2.1 : 1.7))) +
        p.pencil(disc, {
          color: w.color,
          pressure: tiny ? 0.96 : 0.92,
          angle: sphereAng + (idx % 2 === 0 ? 12 : -12),
          over: {
            color: deepColor,
            pressure: 0.78,
            angle: sphereAng,
            fade: { from: [sx, sy], to: [hx, hy] },
          },
        }) +
        (tiny
          ? p.line(disc, { color: p.ink, weight: 1.6 })
          : p.pencil(circle(hx, hy, r * 0.35), { color: paleColor, pressure: 1 }) +
            p.pencil(circle(f1(x + ux * r * 0.44), f1(y + uy * r * 0.44), r * 0.18), {
              color: ivory,
              pressure: 1,
            }) +
            p.line(litRimArc, { color: rimColor, weight: 0.95, opacity: 0.88, taper: "both" }))
      );
    };

    // Brass rings in layered ochre, yellow, and white-gold pencil; front lower arc gets an ivory catch.
    const drawHalfRings = (isFront: boolean) => {
      const arcFn = isFront ? frontArc : backArc;
      const innerD = arcFn(R_IN[0], R_IN[1]);
      const outerD = arcFn(R_OUT[0], R_OUT[1]);
      const frontKnock = (rx: number, ry: number, w: number) =>
        isFront ? p.line(eArc(rx, ry, 28, 152), { color: p.body, weight: w, pressed: false }) : "";

      if (tiny) {
        const drawTinyRing = (rx: number, ry: number, d: string, w: number, stroke: string) =>
          frontKnock(rx, ry, w + 3.4) + p.line(d, { color: stroke, weight: w });
        return isFront
          ? drawTinyRing(R_IN[0], R_IN[1], innerD, 2.8, brassDeep) +
              p.line(innerD, { color: p.accent, weight: 1.5 }) +
              drawTinyRing(R_OUT[0], R_OUT[1], outerD, 4.0, p.accent)
          : drawTinyRing(R_OUT[0], R_OUT[1], outerD, 3.8, p.accent) +
              drawTinyRing(R_IN[0], R_IN[1], innerD, 2.6, brassDeep) +
              p.line(innerD, { color: p.accent, weight: 1.4 });
      }

      const outerBand = ringBand(R_OUT[0], R_OUT[1], 2.5, isFront);
      const innerBand = ringBand(R_IN[0], R_IN[1], 1.7, isFront);
      const litArcOut = isFront
        ? eArc(R_OUT[0] + 2.1, R_OUT[1] + 0.85, 16, 164)
        : eArc(R_OUT[0] + 2.1, R_OUT[1] + 0.85, 198, 342);
      const litArcIn = isFront
        ? eArc(R_IN[0] + 1.4, R_IN[1] + 0.56, 20, 160)
        : eArc(R_IN[0] + 1.4, R_IN[1] + 0.56, 200, 340);
      // Warm starlight landing on the sun-facing inside edge of the inner ring.
      const innerSunCatch = isFront
        ? eArc(R_IN[0] - 1.4, R_IN[1] - 0.56, 42, 138)
        : eArc(R_IN[0] - 1.4, R_IN[1] - 0.56, 222, 318);
      // Crisp ivory highlight on the nearest lower arc so front separates cleanly from rear even in spent.
      const nearestIvory = isFront ? eArc(R_OUT[0] + 2.2, R_OUT[1] + 0.9, 54, 126) : "";

      const renderOuter =
        frontKnock(R_OUT[0], R_OUT[1], 8.2) +
        p.dark(outerBand, standShade) +
        p.pencil(outerBand, {
          color: brassDeep,
          pressure: 0.78,
          angle: isFront ? 5 : -6,
          over: { color: p.accent, pressure: 0.65, angle: isFront ? -9 : 8 },
        }) +
        p.line(outerD, { color: p.accent, weight: 1.85, restate: true }) +
        p.line(litArcOut, { color: p.light, weight: 1.0, opacity: 0.9, taper: "both" }) +
        (nearestIvory
          ? p.line(nearestIvory, { color: ivory, weight: 1.35, opacity: 0.95, taper: "both" })
          : "") +
        p.line(arcFn(R_OUT[0] - 2.2, R_OUT[1] - 0.88), {
          color: standShade,
          weight: 0.85,
          opacity: 0.75,
        });

      const renderInner =
        frontKnock(R_IN[0], R_IN[1], 6.0) +
        p.dark(innerBand, standShade) +
        p.pencil(innerBand, {
          color: brassDeep,
          pressure: 0.78,
          angle: isFront ? -5 : 5,
        }) +
        p.line(innerD, { color: p.accent, weight: 1.55 }) +
        p.line(litArcIn, { color: p.light, weight: 0.85, opacity: 0.84, taper: "both" }) +
        p.line(innerSunCatch, { color: ivory, weight: 0.9, opacity: 0.72, taper: "both" });

      return isFront ? renderInner + renderOuter : renderOuter + renderInner;
    };

    // Warm radiating starlight strokes: longer ochre & pale rays fading outward, kept cleanly
    // inside the instrument's silhouette at bottom so they never poke down past the rings/stand.
    const buildStarRays = () => {
      if (tiny) return "";
      let ochreRays = "";
      let goldRays = "";
      let paleRays = "";
      for (let i = 0; i < 28; i++) {
        const a = i * (360 / 28) + 6;
        const rad = (a * Math.PI) / 180;
        const sinA = Math.sin(rad); // +1 right, -1 left
        const cosA = -Math.cos(rad); // -1 up, +1 down (polar: 0=up)
        // Elliptical reach matching the orrery's wide horizontal silhouette and shorter downward clearance.
        const maxReach =
          cosA > 0.25
            ? 25 // stop cleanly short of the front brass orbit for clear depth separation
            : 38 + Math.abs(sinA) * 26 + (cosA < -0.5 ? 6 : 0);
        const r0 = 20 + (i % 3) * 2;
        const r1 = r0 + (maxReach - r0) * (i % 2 === 0 ? 0.96 : 0.66);
        const [x0, y0] = polar(cx, cy, r0, a);
        const [x1, y1] = polar(cx, cy, r1, a);
        const seg = `M${x0} ${y0}L${x1} ${y1}`;
        if (i % 3 === 0) ochreRays += seg;
        else if (i % 3 === 1) goldRays += seg;
        else paleRays += seg;
      }
      return (
        p.line(ochreRays, { color: brassDeep, weight: 1.85, opacity: 0.72, taper: "end" }) +
        p.line(goldRays, { color: p.accent, weight: 1.45, opacity: 0.74, taper: "end" }) +
        p.line(paleRays, { color: p.light, weight: 1.05, opacity: 0.76, taper: "end" })
      );
    };

    // Central brass spindle & turned-brass stand.
    const spindleD = `M${cx - 2.6} ${cy - 14}L${cx - 2.0} ${archY}H${cx + 2.0}L${cx + 2.6} ${cy - 14}Z`;
    const spindleCollar = `M${cx - 5.4} ${archY + 3.2}H${cx + 5.4}V${archY + 7.2}H${cx - 5.4}Z`;

    const stemD =
      `M${cx - 4.8} ${cy + 14}H${cx + 4.8}` +
      `L${cx + 4.0} ${cy + 40}` +
      `C${cx + 4.0} ${cy + 43} ${cx + 10.5} ${cy + 44} ${cx + 10.5} ${cy + 48.5}` +
      `C${cx + 10.5} ${cy + 53} ${cx + 5.2} ${cy + 54} ${cx + 5.6} ${cy + 58}` +
      `C${cx + 6.2} ${cy + 61} ${cx + 11.5} ${cy + 63} ${cx + 13} ${cy + 65}` +
      `H${cx - 13}` +
      `C${cx - 11.5} ${cy + 63} ${cx - 6.2} ${cy + 61} ${cx - 5.6} ${cy + 58}` +
      `C${cx - 5.2} ${cy + 54} ${cx - 10.5} ${cy + 53} ${cx - 10.5} ${cy + 48.5}` +
      `C${cx - 10.5} ${cy + 44} ${cx - 4.0} ${cy + 43} ${cx - 4.0} ${cy + 40}Z`;
    const stemShade =
      `M${cx + 0.5} ${cy + 14}H${cx + 4.8}` +
      `L${cx + 4.0} ${cy + 40}` +
      `C${cx + 4.0} ${cy + 43} ${cx + 10.5} ${cy + 44} ${cx + 10.5} ${cy + 48.5}` +
      `C${cx + 10.5} ${cy + 53} ${cx + 5.2} ${cy + 54} ${cx + 5.6} ${cy + 58}` +
      `C${cx + 6.2} ${cy + 61} ${cx + 11.5} ${cy + 63} ${cx + 13} ${cy + 65}` +
      `H${cx + 0.5}Z`;
    const stemLit = `M${cx - 2.2} ${cy + 20}V${cy + 41}`;
    const knopBand = `M${cx - 9.2} ${cy + 48.5}H${cx + 9.2}`;
    const knopLit = `M${cx - 8.2} ${cy + 47}Q${cx - 2} ${cy + 45.2} ${cx + 2} ${cy + 47}`;

    const plinthTop = `M${cx - 26} ${cy + 65}H${cx + 26}L${cx + 29} ${cy + 72}H${cx - 29}Z`;
    const plinthBase = `M${cx - 40} ${cy + 72}H${cx + 40}L${cx + 43} ${cy + 81}H${cx - 43}Z`;
    const plinthTopShade = `M${cx + 4} ${cy + 65}H${cx + 26}L${cx + 29} ${cy + 72}H${cx + 6}Z`;
    const plinthBaseShade = `M${cx + 8} ${cy + 72}H${cx + 40}L${cx + 43} ${cy + 81}H${cx + 10}Z`;

    // Central sun.
    const sunR = tiny ? 14.5 : 14.8;
    const primaryRays = starN(cx, cy, 8, tiny ? 23.0 : 24.5, 13.4, 22.5);
    const secondaryRays = tiny ? "" : starN(cx, cy, 8, 20.5, 13.6, 0);

    // 3-point royal crown seated at archY (35).
    const crownD =
      `M${cx - 15} ${archY + 1.8}` +
      `L${cx - 18.5} ${archY - 13.5}` +
      `Q${cx - 9.5} ${archY - 6.2} ${cx - 6.5} ${archY - 8.2}` +
      `L${cx} ${archY - 20.5}` +
      `L${cx + 6.5} ${archY - 8.2}` +
      `Q${cx + 9.5} ${archY - 6.2} ${cx + 18.5} ${archY - 13.5}` +
      `L${cx + 15} ${archY + 1.8}` +
      `Q${cx} ${archY - 1.4} ${cx - 15} ${archY + 1.8}Z`;
    const crownBand = `M${cx - 15.2} ${archY - 2.6}Q${cx} ${archY - 5.2} ${cx + 15.2} ${archY - 2.6}`;
    const crownUnderside = `M${cx - 13.5} ${archY + 1.3}Q${cx} ${archY - 1.1} ${cx + 13.5} ${archY + 1.3}`;
    const crownShade =
      `M${cx} ${archY - 20.5}L${cx + 6.5} ${archY - 8.2}Q${cx + 9.5} ${archY - 6.2} ${cx + 18.5} ${archY - 13.5}` +
      `L${cx + 15} ${archY + 1.8}Q${cx + 7.5} ${archY - 0.4} ${cx} ${archY - 0.4}Z`;

    return (
      // 1. Stars, warm ochre scumble inside the inner ellipse (warm heart, dark outer sky), & radiating rays.
      p.stars(
        starField([
          [16, 18, 1.3],
          [200, 18, 1.3],
          [34, 34, 2.0],
          [182, 34, 2.0],
          [18, 148, 1.2],
          [198, 148, 1.2],
          [42, 158, 1.0],
          [174, 158, 1.0],
          [66, 14, 1.0],
          [150, 14, 1.0],
        ]),
      ) +
      p.scumble(cx, cy, 42, 18, { color: brassDeep, pressure: 0.28, angle: -18 }) +
      buildStarRays() +
      // 2. Slim brass meridian arch in ochre, yellow, and pale highlight.
      p.line(meridianArch, { color: brassDeep, weight: tiny ? 2.6 : 2.3 }) +
      p.line(meridianArch, { color: p.accent, weight: tiny ? 1.3 : 1.1, opacity: 0.9 }) +
      (tiny
        ? ""
        : p.line(eArc(ARCH_RX, ARCH_RY, 225, 315), {
            color: p.light,
            weight: 0.85,
            opacity: 0.7,
            taper: "both",
          })) +
      // 3. Back halves of the two nested brass rings.
      drawHalfRings(false) +
      // 4. Back top constellation thread & two back worlds.
      drawLinks(backTopLink) +
      worlds
        .filter((w) => w.back)
        .map((w, i) => drawWorld(w, i))
        .join("") +
      // 5. Central spindle & turned-brass stand (layered ochre, yellow, and pale pencil).
      p.line(`M${cx} ${cy - 14}V${archY}`, {
        color: p.body,
        weight: tiny ? 8.5 : 6.8,
        pressed: false,
      }) +
      p.dark(spindleD, standShade) +
      p.pencil(spindleD, {
        color: p.accent,
        pressure: 0.85,
        angle: 88,
        over: {
          color: p.light,
          pressure: 0.35,
          angle: 82,
          fade: { from: [cx - 3, cy - 30], to: [cx + 2, cy - 30] },
        },
      }) +
      p.line(spindleD, { color: p.ink, weight: tiny ? 1.7 : 1.1 }) +
      (tiny
        ? ""
        : p.dark(spindleCollar, standShade) +
          p.pencil(spindleCollar, { color: brassDeep, pressure: 0.82, angle: 2 }) +
          p.f(spindleCollar)) +
      p.dark(stemD, standShade) +
      p.pencil(stemD, { color: brassDeep, pressure: 0.72, angle: 86 }) +
      p.pencil(stemD, {
        color: p.accent,
        pressure: 0.86,
        angle: 86,
        fade: { from: [cx - 10, cy + 45], to: [cx + 7, cy + 45] },
      }) +
      p.pencil(stemShade, { color: standShade, pressure: 0.72, angle: 82, within: stemD }) +
      p.line(stemLit, { color: p.light, weight: tiny ? 1.6 : 1.25, opacity: 0.9, taper: "both" }) +
      p.line(knopBand, { color: p.body, weight: tiny ? 2.6 : 1.9, pressed: false }) +
      p.line(knopLit, { color: p.light, weight: tiny ? 1.8 : 1.35, taper: "both" }) +
      p.line(stemD, { color: p.ink, weight: tiny ? 2.5 : "k", restate: true }) +
      p.dark(plinthTop + plinthBase, standShade) +
      p.pencil(plinthTop, {
        color: standMid,
        pressure: 0.78,
        angle: 3,
        over: {
          color: p.accent,
          pressure: 0.62,
          angle: -4,
          fade: { from: [cx - 28, cy + 68], to: [cx + 12, cy + 68] },
        },
      }) +
      p.pencil(plinthTopShade, { color: standShade, pressure: 0.72, angle: 5, within: plinthTop }) +
      p.pencil(plinthBase, {
        color: standMid,
        pressure: 0.74,
        angle: 2,
        over: {
          color: p.accent,
          pressure: 0.56,
          angle: -5,
          fade: { from: [cx - 42, cy + 76], to: [cx + 16, cy + 76] },
        },
      }) +
      p.pencil(plinthBaseShade, {
        color: standShade,
        pressure: 0.76,
        angle: 4,
        within: plinthBase,
      }) +
      p.line(`M${cx - 25} ${cy + 66.4}H${cx + 25}M${cx - 39} ${cy + 73.4}H${cx + 39}`, {
        color: p.light,
        weight: tiny ? 2.0 : 1.35,
        opacity: 0.88,
      }) +
      p.line(plinthTop + plinthBase, { color: p.ink, weight: tiny ? 2.5 : "k", restate: true }) +
      p.dark(star4(cx, cy + 76.8, tiny ? 3.8 : 3.4, 0.28)) +
      p.pencil(star4(cx, cy + 76.8, tiny ? 2.8 : 2.5, 0.26), { color: p.light, pressure: 1 }) +
      // 6. Blazing central sun: dark moat + layered ochre/amber/yellow/white pencil rays & core.
      p.dark(circle(cx, cy, sunR + (tiny ? 5.0 : 4.2))) +
      (tiny
        ? ""
        : p.pencil(secondaryRays, { color: brassDeep, pressure: 0.82, angle: -30 }) +
          p.line(secondaryRays, { color: p.accent, weight: 0.9 })) +
      p.dark(primaryRays) +
      p.line(primaryRays, { color: p.body, weight: tiny ? 3.0 : 2.2, pressed: false }) +
      p.pencil(primaryRays, {
        color: p.accent,
        pressure: 0.94,
        angle: -54,
        over: { color: p.light, pressure: 0.48, angle: 28 },
      }) +
      p.line(primaryRays, { color: p.light, weight: tiny ? 1.3 : 0.95 }) +
      p.dark(circle(cx, cy, sunR + (tiny ? 2.3 : 1.9))) +
      p.pencil(circle(cx, cy, sunR), {
        color: p.accent,
        pressure: 0.98,
        angle: -45,
        over: { color: sunAmber, pressure: 0.7, angle: 35, fade: { rim: 6 } },
      }) +
      p.pencil(circle(cx, cy, sunR * 0.72), { color: sunAmber, pressure: 0.92, angle: 12 }) +
      p.dark(starN(cx, cy, 8, tiny ? 9.6 : 9.8, tiny ? 4.4 : 4.2), standShade) +
      p.pencil(starN(cx, cy, 8, tiny ? 8.2 : 8.4, tiny ? 3.6 : 3.4), {
        color: p.light,
        pressure: 1,
      }) +
      p.pencil(circle(cx, cy, tiny ? 2.8 : 2.5), { color: "#FFFFFF", pressure: 1 }) +
      p.line(circle(cx, cy, sunR), { color: p.light, weight: tiny ? 2.0 : 1.45 }) +
      // 7. Front halves of the two nested rings.
      drawHalfRings(true) +
      // 8. Front constellation threads & front/equatorial worlds.
      drawLinks(frontLinks) +
      worlds
        .filter((w) => !w.back)
        .map((w, i) => drawWorld(w, i + 2))
        .join("") +
      // 9. Bold 3-point royal crown catching starlight on its underside.
      p.dark(crownD) +
      p.line(crownD, { color: p.body, weight: tiny ? 3.2 : 2.4, pressed: false }) +
      p.pencil(crownD, {
        color: p.accent,
        pressure: 0.88,
        angle: -38,
        over: {
          color: p.light,
          pressure: 0.5,
          angle: -18,
          fade: { from: [cx - 17, archY - 12], to: [cx + 6, archY] },
        },
      }) +
      p.pencil(crownShade, { color: brassDeep, pressure: 0.78, angle: 44, within: crownD }) +
      (tiny
        ? ""
        : p.line(crownBand, { color: p.light, weight: 1.15, opacity: 0.9 }) +
          p.line(crownUnderside, { color: ivory, weight: 1.1, opacity: 0.88, taper: "both" })) +
      p.line(crownD, { color: p.ink, weight: tiny ? 2.2 : 1.45, restate: true }) +
      p.pencil(star4(cx, archY - 21.0, tiny ? 4.2 : 3.8, 0.25), { color: p.light, pressure: 1 }) +
      (tiny
        ? ""
        : p.dark(circle(cx, archY - 3.6, 1.7)) +
          p.line(circle(cx, archY - 3.6, 1.7), { color: p.light, weight: 0.8 }))
    );
  },
  // Composed afresh for the standard 160×240 box: the painting does not use the wide `box` above.
  reference: (k) => {
    const [cx, cy] = [80, 102];
    const [vx, vw] = [k.view.x, k.view.w];
    const brass = k.tone(k.local.brass);
    const gold = k.tone(k.local.gold);
    const wood = k.tone(k.local.darkWood);

    // Three brass rings, nested and sharing one tilt, so they never cross. `t` runs round a ring in degrees: 0 at its right
    // end, 90 nearest the viewer, so 0..180 is the front half and 180..360 the back.
    const rings = [
      { rx: 86, ry: 32, rot: -11, w: 5.8 },
      { rx: 61, ry: 22.5, rot: -11, w: 4.8 },
      { rx: 37, ry: 13.5, rot: -11, w: 4 },
    ] as const;
    type Ring = (typeof rings)[number];
    const at = (ring: Ring, t: number) => {
      const [a, f] = [(t * Math.PI) / 180, (ring.rot * Math.PI) / 180];
      const [x, y] = [ring.rx * Math.cos(a), ring.ry * Math.sin(a)];
      return [
        f1(cx + x * Math.cos(f) - y * Math.sin(f)),
        f1(cy + x * Math.sin(f) + y * Math.cos(f)),
      ] as const;
    };
    const span = (ring: Ring, t0: number, t1: number) =>
      Array.from({ length: Math.round((t1 - t0) / 6) + 1 }, (_, i) => at(ring, t0 + i * 6));
    const pathOf = (pts: ReadonlyArray<readonly [number, number]>) =>
      "M" + pts.map(([x, y]) => `${x} ${y}`).join("L");
    const back = rings.map((r) => pathOf(span(r, 180, 360)));
    const front = rings.map((r) => pathOf(span(r, 0, 180)));
    const across = (r: Ring, stops: Parameters<typeof k.lin>[2]) =>
      k.lin([cx - r.rx, 0], [cx + r.rx, 0], stops);

    // Five worlds, one per suit and a pale moon, each lit on the side that faces the sun.
    const worlds = [
      { ring: 0, t: 150, r: 10, color: SUIT_COLORS.ember },
      { ring: 0, t: 318, r: 8.2, color: SUIT_COLORS.tide },
      { ring: 1, t: 36, r: 9.2, color: k.mix(SUIT_COLORS.root, "#58C846", 0.45) },
      { ring: 1, t: 214, r: 8.2, color: SUIT_COLORS.veil },
      { ring: 2, t: 168, r: 6.6, color: k.local.moon },
    ].map((w) => ({ ...w, at: at(rings[w.ring]!, w.t) }));
    // A world in planes of paint: a wine-dark shadow side, its own colour, and a lit patch that
    // warms toward the sun. No glint: these are painted stones, not glass.
    const jewel = (c: string, [x, y]: readonly [number, number], r: number) => {
      const d = Math.hypot(cx - x, cy - y);
      const [ux, uy] = [(cx - x) / d, (cy - y) / d];
      const body = circle(x, y, r);
      return (
        k.fill(body, k.mix(c, k.suit.dark, 0.62)) +
        k.clip(
          body,
          k.fill(circle(x + ux * r * 0.34, y + uy * r * 0.34 - r * 0.08, r * 0.88), c) +
            k.fill(
              circle(x + ux * r * 0.52, y + uy * r * 0.52 - r * 0.14, r * 0.46),
              k.mix(k.mix(c, "#FFFFFF", 0.4), k.local.flame, 0.16),
            ),
        )
      );
    };
    const orbs = worlds.map((w) => circle(w.at[0], w.at[1], w.r)).join("");

    // The sun: a white-hot disc and a ragged corona, no two flares alike.
    const flares = [20, 16, 22, 15, 19, 17, 21, 15]
      .map((len, i) => {
        const a = 8 + i * 45 + (i % 3) * 5;
        const [x0, y0] = polar(cx, cy, 11, a - 16);
        const [x1, y1] = polar(cx, cy, len, a);
        const [x2, y2] = polar(cx, cy, 11, a + 16);
        return `M${x0} ${y0}L${x1} ${y1}L${x2} ${y2}Z`;
      })
      .join("");
    const sun = circle(cx, cy, 13.5);

    const crown = "M67 52H93L96.5 34L87.5 43L80 28L72.5 43L63.5 34Z";
    const crownBalls = circle(63.5, 32.6, 2.6) + circle(80, 26.2, 3) + circle(96.5, 32.6, 2.6);
    const axis = `M${cx} 52V146`;
    const column =
      "M76 144C74 152 69 157 69 165C69 173 77 175 77 183L73 191H87L83 183C83 175 91 173 91 165C91 157 86 152 84 144Z";
    const collar = "M72 141.5H88V146.5H72Z";
    const disc = (y: number, rx: number, ry: number, h: number) =>
      `M${cx - rx} ${y}A${rx} ${ry} 0 0 0 ${cx + rx} ${y}V${y + h}A${rx} ${ry} 0 0 1 ${cx - rx} ${y + h}Z`;
    const top = (y: number, rx: number, ry: number) =>
      `M${cx - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
    const table = `M${vx} 190H${vx + vw}V240H${vx}Z`;
    const stars = starField([
      [-10, 50, 1.6],
      [14, 30, 1.4],
      [52, 38, 1.3],
      [112, 30, 1.6],
      [166, 44, 1.5],
      [172, 104, 1.4],
      [-12, 96, 1.4],
      [150, 160, 1.3],
      [8, 166, 1.4],
    ]);
    const metal = (x0: number, x1: number) =>
      k.lin(
        [x0, 0],
        [x1, 0],
        [
          [0, brass.mid],
          [0.28, brass.glint],
          [0.5, brass.lit],
          [1, brass.shadow],
        ],
      );

    const picture =
      k.sky({ horizon: 150, lift: 0.3 }) +
      // Wine-dark air: the sky's cooler patches pulled back to oxblood, and darker toward the edges.
      `<rect x="${vx}" y="0" width="${vw}" height="240" fill="${k.local.wine}" opacity="0.34"/>` +
      `<rect x="${vx}" y="0" width="${vw}" height="240" fill="${k.rad([cx, cy], 150, [
        [0.4, k.suit.deep, 0],
        [1, k.suit.deep, 0.8],
      ])}"/>` +
      k.glow(cx, cy, 104, k.suit.bright, 0.62) +
      k.glow(cx, cy, 46, k.local.flame, 0.62) +
      // The table: dark wood, the sun's light pooling round the foot of the stand.
      k.fill(
        table,
        k.lin(
          [0, 190],
          [0, 240],
          [
            [0, wood.mid],
            [1, wood.deep],
          ],
        ),
      ) +
      `<ellipse cx="${cx}" cy="204" rx="78" ry="13" fill="${k.rad([cx, 204], 78, [
        [0, wood.glint, 0.75],
        [0.5, wood.lit, 0.5],
        [1, wood.lit, 0],
      ])}"/>` +
      k.soft(`<ellipse cx="${cx + 6}" cy="210" rx="36" ry="5" fill="${wood.deep}"/>`, 2.2) +
      // Behind the sun: the far halves of the rings, the axis and the crown.
      rings
        .map((r, i) =>
          k.line(
            back[i]!,
            across(r, [
              [0, brass.shadow],
              [0.5, k.mix(brass.mid, k.local.flame, 0.3)],
              [1, brass.shadow],
            ]),
            r.w * 0.62,
          ),
        )
        .join("") +
      k.line(axis, brass.mid, 3.6) +
      k.line(`M${cx - 0.8} 52V90`, brass.glint, 1, 0.8) +
      k.fill(
        crown,
        k.lin(
          [64, 0],
          [97, 0],
          [
            [0, gold.lit],
            [0.35, gold.glint],
            [0.7, gold.lit],
            [1, gold.mid],
          ],
        ),
      ) +
      k.fill("M67 52H93L93.8 47.6H66.2Z", gold.mid, 0.7) +
      k.fill(crownBalls, gold.glint) +
      k.line("M67 52H93", gold.glint, 1.8) +
      // The stand: a turned brass column on two stepped feet, its head catching the sun.
      k.glow(cx, 144, 15, k.local.flame, 0.45) +
      k.fill(disc(199, 31, 7, 5), metal(49, 111)) +
      k.fill(top(199, 31, 7), k.shaded(brass, [60, 194], [108, 204])) +
      k.fill(disc(191, 17, 4.4, 5), metal(63, 97)) +
      k.fill(top(191, 17, 4.4), brass.lit) +
      k.fill(column, metal(69, 91)) +
      k.fill(collar, metal(72, 88)) +
      // The sun.
      k.soft(k.fill(circle(cx, cy, 19), k.local.flameEdge, 0.8), 3.4) +
      k.soft(
        k.fill(
          flares,
          k.rad([cx, cy], 22, [
            [0.4, k.local.flame],
            [1, k.local.flameEdge],
          ]),
        ),
        1.7,
      ) +
      k.fill(
        sun,
        k.rad(
          [cx, cy],
          13.5,
          [
            [0, "#FFFFFF"],
            [0.4, k.local.flameCore],
            [1, k.local.flame],
          ],
          [cx - 2.5, cy - 3],
        ),
      ) +
      // In front of it: the near halves, broader, each in three bands of brass: a pale top edge,
      // the lit face, and an umber underside.
      rings
        .map(
          (r, i) =>
            `<g transform="translate(0 ${f1(r.w * 0.36)})">${k.line(front[i]!, brass.shadow, r.w * 1.1)}</g>` +
            k.line(
              front[i]!,
              across(r, [
                [0, brass.mid],
                [0.3, brass.lit],
                [0.62, brass.lit],
                [1, brass.mid],
              ]),
              r.w * 0.94,
            ) +
            `<g transform="translate(0 ${f1(-r.w * 0.3)})">${k.line(pathOf(span(r, 24, 150)), brass.glint, r.w * 0.36)}</g>`,
        )
        .join("") +
      // The worlds ride the rings.
      k.soft(k.fill(orbs, k.suit.deep, 0.55), 1.6) +
      worlds.map((w) => jewel(w.color, w.at, w.r)).join("");

    return {
      picture,
      focus: [18, 218],
      salience:
        k.focus(cx, cy, 30, 28) +
        rings
          .map((_, i) => k.line(back[i]!, "#fff", 7, 0.7) + k.line(front[i]!, "#fff", 10, 0.88))
          .join("") +
        k.mark(orbs, 0.95, 2) +
        k.line(axis, "#fff", 7, 0.75) +
        k.mark(crown + crownBalls, 0.8, 2) +
        k.mark(column + disc(199, 31, 7, 5) + top(199, 31, 7), 0.6, 2),
      direction:
        k.dir(table, 2) +
        k.dir(column + collar, 90) +
        k.flow(
          [
            [cx, 52],
            [cx, 92],
          ],
          7,
        ) +
        k.dir(disc(199, 31, 7, 5) + top(199, 31, 7) + disc(191, 17, 4.4, 5), 3) +
        rings.map((r) => k.flow(span(r, 0, 360), 8)).join("") +
        k.dir(sun, -32),
      crisp: k.mark(sun) + k.mark(orbs) + k.mark(crown),
      specks: k.fill(stars, k.light),
    };
  },
};
