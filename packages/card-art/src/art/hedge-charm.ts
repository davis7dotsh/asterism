import { circle, polar, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const SALT = "#FBF7EF";
const f1 = (v: number) => Math.round(v * 10) / 10;

/** One open or closed tubular briar strand following `rAt(deg)` with half-width `hw`. */
const strandPaths = (
  cx: number,
  cy: number,
  a0: number,
  a1: number,
  steps: number,
  hw: number,
  rAt: (a: number) => number,
  closed: boolean,
) => {
  const outer: string[] = [];
  const inner: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const r = rAt(a);
    const [ox, oy] = polar(cx, cy, r + hw, a);
    const [ix, iy] = polar(cx, cy, r - hw, a);
    outer.push(`${ox} ${oy}`);
    inner.push(`${ix} ${iy}`);
  }
  const fill = closed
    ? `M${outer.join("L")}ZM${[...inner].reverse().join("L")}Z`
    : `M${outer.join("L")}L${[...inner].reverse().join("L")}Z`;
  const rails = closed
    ? `M${outer.join("L")}ZM${inner.join("L")}Z`
    : `M${outer.join("L")}M${inner.join("L")}`;
  return { fill, rails };
};

/** Hedge Charm: a braided briar wreath sheltering a glowing sealed salt bottle, tied with a bow. Ward a card. */
export const hedgeCharm: ArtPiece = {
  focus: [34, 198],
  draw: (p) => {
    const cx = 80;
    const cy = 117;
    const R = 47.5;
    const waves = 4;
    const amp = 3.0;
    const hw = 3.4;
    const rStrand = (sign: 1 | -1) => (a: number) => {
      const rad = (a * Math.PI) / 180;
      return R + sign * amp * Math.sin(rad * waves);
    };
    const rOuterAt = (a: number) => Math.max(rStrand(1)(a), rStrand(-1)(a)) + hw;
    const outerR = R + amp + hw;
    const innerR = R - amp - hw;

    const envelopePath = (which: "outer" | "inner") => {
      const pts: string[] = [];
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * 360;
        const r =
          which === "outer"
            ? Math.max(rStrand(1)(a), rStrand(-1)(a)) + hw
            : Math.min(rStrand(1)(a), rStrand(-1)(a)) - hw;
        const [x, y] = polar(cx, cy, r, a);
        pts.push(`${x} ${y}`);
      }
      return `M${pts.join("L")}Z`;
    };

    const briarDark = p.mix(p.body, p.accent, 0.3);
    const briarLit = p.mix(p.body, p.accent, 0.56);

    const drawWreathBand = () => {
      if (p.tiny) {
        const band = `${circle(cx, cy, R + 5.8)}${circle(cx, cy, R - 5.8)}`;
        const weavePts: string[] = [];
        for (let i = 0; i <= 48; i++) {
          const a = (i / 48) * 360;
          const [x, y] = polar(cx, cy, R + 2.9 * Math.sin((a * Math.PI * waves) / 180), a);
          weavePts.push(`${x} ${y}`);
        }
        const weave = `M${weavePts.join("L")}Z`;
        return (
          `<path d="${band}" fill="${p.body}" fill-rule="evenodd"/>` +
          `<path d="${band}" fill="${p.accent}" fill-opacity="0.4" fill-rule="evenodd"/>` +
          p.m(weave) +
          p.k(circle(cx, cy, R + 5.8)) +
          p.m(circle(cx, cy, R - 5.8))
        );
      }
      // Two braided strands in contrasting pencil tones & angles so the weave separates organically.
      const sA = strandPaths(cx, cy, 0, 360, 48, hw, rStrand(1), true);
      const sB = strandPaths(cx, cy, 0, 360, 48, hw, rStrand(-1), true);
      const stepDeg = 360 / (waves * 2);
      const overA = Array.from({ length: waves }, (_, i) => {
        const aCross = i * 2 * stepDeg;
        return strandPaths(cx, cy, aCross - 15, aCross + 15, 6, hw, rStrand(1), false);
      });
      const overB = Array.from({ length: waves }, (_, i) => {
        const aCross = (i * 2 + 1) * stepDeg;
        return strandPaths(cx, cy, aCross - 15, aCross + 15, 6, hw, rStrand(-1), false);
      });
      const knockoutW = p.weight("m") + 1.8;
      const railW = p.size === "medium" ? 1.0 : 0.85;
      const drawFull = (s: { fill: string; rails: string }, color: string, angle: number) =>
        p.pencil(s.fill, { color, pressure: 0.68, angle }) +
        p.line(s.rails, { weight: railW, opacity: 0.72 });
      const drawOverBatch = (
        segs: ReadonlyArray<{ fill: string; rails: string }>,
        color: string,
        angle: number,
      ) => {
        const fill = segs.map((s) => s.fill).join("");
        const rails = segs.map((s) => s.rails).join("");
        return (
          p.line(rails, { color: p.body, weight: knockoutW, pressed: false }) +
          p.pencil(fill, { color, pressure: 0.72, angle }) +
          p.line(rails, { weight: railW, opacity: 0.78 })
        );
      };
      const backing = `${circle(cx, cy, outerR - 0.8)}${circle(cx, cy, innerR + 0.8)}`;
      return (
        `<path d="${backing}" fill="${p.body}" fill-rule="evenodd"/>` +
        drawFull(sA, briarDark, -42) +
        drawFull(sB, briarLit, 46) +
        drawOverBatch(overA, briarDark, -42) +
        drawOverBatch(overB, briarLit, 46) +
        p.line(envelopePath("outer"), { weight: p.size === "medium" ? 1.8 : 1.5, opacity: 0.86 }) +
        p.line(envelopePath("inner"), { weight: p.size === "medium" ? 1.25 : 1.0, opacity: 0.78 })
      );
    };

    const bottleCy = cy + 6;

    // Eight chunky curved briar thorns projecting boldly outward.
    const thorns = [20, 74, 96, 144, 216, 264, 286, 340]
      .map((a, i) => {
        const dir = a < 180 ? 1 : -1;
        const rBase = p.tiny ? R + 4.8 : rOuterAt(a) - 1.2;
        const reach = (p.tiny ? 9.5 : 8.6) + (i % 2) * 0.9;
        const [b1x, b1y] = polar(cx, cy, rBase, a - 5.2);
        const [b2x, b2y] = polar(cx, cy, rBase, a + 5.2);
        const [tx, ty] = polar(cx, cy, rBase + reach, a + dir * 2.5);
        const [c1x, c1y] = polar(cx, cy, rBase + reach * 0.45, a - dir * 1.2);
        const [c2x, c2y] = polar(cx, cy, rBase + reach * 0.45, a + dir * 3.8);
        return `M${b1x} ${b1y}Q${c1x} ${c1y} ${tx} ${ty}Q${c2x} ${c2y} ${b2x} ${b2y}Z`;
      })
      .join("");

    // Four lush botanical leaves: local X runs base->tip, so `angle: 3` strokes every leaf along its length.
    const leafShape = "M0 0C4.6 -5.6 12.6 -5.4 17.5 0C12.6 5.4 4.6 5.6 0 0Z";
    const leaves = (
      [
        [40, 18, 1.02],
        [114, 18, 1.0],
        [246, 18, 1.0],
        [320, 18, 1.02],
      ] as const
    )
      .map(([a, flare, k]) => {
        const dir = a < 180 ? 1 : -1;
        const [x, y] = polar(cx, cy, R + 2.6, a);
        const rot = dir > 0 ? a - flare : a + 180 + flare;
        return (
          `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})">` +
          p.dark(leafShape) +
          p.pencil(leafShape, {
            color: p.accent,
            pressure: 0.76,
            angle: 3,
            over: { color: p.light, pressure: 0.42, angle: -4, fade: { top: 5.2 } },
          }) +
          p.m(leafShape) +
          p.f("M1.5 0H15") +
          `</g>`
        );
      })
      .join("");

    // Compact mounting rosette, forged hook, and twin hanging cords.
    const rosetteY = 43.5;
    const rosette = circle(cx, rosetteY, 4.8);
    const petals = `M${cx} ${rosetteY - 3.8}V${rosetteY + 3.8}M${cx - 3.8} ${rosetteY}H${cx + 3.8}M${cx - 2.7} ${rosetteY - 2.7}L${cx + 2.7} ${rosetteY + 2.7}M${cx + 2.7} ${rosetteY - 2.7}L${cx - 2.7} ${rosetteY + 2.7}`;
    const hook = `M${cx} ${rosetteY + 4.8}V${rosetteY + 7.5}C${cx + 6.5} ${rosetteY + 7.5} ${cx + 6.5} ${rosetteY + 15.5} ${cx} ${rosetteY + 15.5}C${cx - 4.6} ${rosetteY + 15.5} ${cx - 4.6} ${rosetteY + 11} ${cx - 1.5} ${rosetteY + 11}`;
    const topCords = `M${cx} ${rosetteY + 14.5}L${cx - 10} ${f1(cy - R - 2)}M${cx} ${rosetteY + 14.5}L${cx + 10} ${f1(cy - R - 2)}`;

    // Sealed salt bottle (focal point), cleanly suspended from the wreath's inner top.
    const bTop = cy - 17.5;
    const bNeck = cy - 10;
    const bSh = cy;
    const bBelly = cy + 23.5;
    const bBot = cy + 31;
    const ringY = cy - 32.5;
    const hangCord =
      `M${cx} ${f1(cy - innerR)}V${f1(ringY - 2.2)}` +
      `M${cx - 2.2} ${f1(ringY + 1.6)}Q${cx - 10} ${f1(bTop - 4.5)} ${cx - 7.8} ${f1(bNeck - 1.5)}` +
      `M${cx + 2.2} ${f1(ringY + 1.6)}Q${cx + 10} ${f1(bTop - 4.5)} ${cx + 7.8} ${f1(bNeck - 1.5)}`;
    const hangRing = circle(cx, ringY, 2.3);

    const bottle = `M${cx - 7} ${bTop}H${cx + 7}V${bNeck}L${cx + 18} ${bSh}V${bBelly}L${cx + 10.5} ${bBot}H${cx - 10.5}L${cx - 18} ${bBelly}V${bSh}L${cx - 7} ${bNeck}Z`;
    const bottleLip = `M${cx - 8.8} ${bTop}H${cx + 8.8}`;
    const cork = `M${cx - 5.2} ${bTop - 7.8}Q${cx} ${bTop - 9.2} ${cx + 5.2} ${bTop - 7.8}L${cx + 5.8} ${bTop}H${cx - 5.8}Z`;

    const salt = `M${cx - 16.5} ${bSh + 9.5}L${cx - 9} ${bSh + 6.5}L${cx - 2} ${bSh + 9}L${cx + 4.5} ${bSh + 6}L${cx + 10.5} ${bSh + 8.5}L${cx + 16.5} ${bSh + 7.5}V${bBelly - 0.5}L${cx + 9.8} ${bBot - 1.2}H${cx - 9.8}L${cx - 16.5} ${bBelly - 0.5}Z`;
    const saltTopEdge = `M${cx - 16.2} ${bSh + 9.4}L${cx - 9} ${bSh + 6.5}L${cx - 2} ${bSh + 9}L${cx + 4.5} ${bSh + 6}L${cx + 10.5} ${bSh + 8.5}L${cx + 16.2} ${bSh + 7.5}`;
    const saltShade = `M${cx + 2.5} ${bSh + 7.5}L${cx + 4.5} ${bSh + 6}L${cx + 10.5} ${bSh + 8.5}L${cx + 16.5} ${bSh + 7.5}V${bBelly - 0.5}L${cx + 9.8} ${bBot - 1.2}H${cx - 9.8}L${cx - 13} ${bBelly - 3.2}H${cx + 3.5}Z`;
    const saltGrains = `M${cx - 8} ${cy + 22.5}l2 -2l2 2l-2 2ZM${cx + 4.5} ${cy + 24}l1.8 -1.8l1.8 1.8l-1.8 1.8Z`;
    const glassGlint = `M${cx - 14} ${bSh + 4}C${cx - 14} ${bSh - 0.5} ${cx - 11.2} ${bSh - 3} ${cx - 8.2} ${bNeck + 2.5}`;
    const glassHighlightPatch = `M${cx - 15.2} ${bSh + 5.5}C${cx - 15.4} ${bSh - 0.8} ${cx - 12} ${bSh - 4.2} ${cx - 8.4} ${bNeck + 1.5}L${cx - 6.2} ${bNeck + 3.4}C${cx - 9.4} ${bSh - 1.2} ${cx - 12} ${bSh + 0.8} ${cx - 12} ${bSh + 6.5}Z`;
    const glassRimStrokes = `M${cx + 14.5} ${bSh + 1.5}V${bSh + 7.5}M${cx + 9} ${bNeck + 2}L${cx + 14.5} ${bSh + 0.5}`;
    const glassSideGleam = `M${cx - 13.6} ${bSh + 10}V${bBelly - 2.5}`;

    const neckWrap = `M${cx - 7.8} ${bNeck - 1.5}H${cx + 7.8}`;
    const neckTails = `M${cx - 2} ${bNeck + 2.5}Q${cx - 6} ${bNeck + 6.2} ${cx - 9} ${bSh + 1}M${cx + 2} ${bNeck + 2.5}Q${cx + 6} ${bNeck + 6.2} ${cx + 9} ${bSh + 1}`;
    const waxSeal = circle(cx, bNeck + 1.5, 4.1);
    const waxStamp = circle(cx, bNeck + 1.5, 1.5);

    // Symmetrical ribbon bow below the wreath's lower arc.
    const by = cy + R + 5.5;
    const tail = (s: -1 | 1) =>
      `M${cx + s * 4.5} ${by + 2}C${cx + s * 10} ${by + 7.5} ${cx + s * 16} ${by + 13.5} ${cx + s * 20.5} ${by + 21.5}` +
      `L${cx + s * 13} ${by + 19.5}` +
      `L${cx + s * 9.5} ${by + 25.5}` +
      `C${cx + s * 6.5} ${by + 18.5} ${cx + s * 3.5} ${by + 12} ${cx + s * 0.6} ${by + 5}Z`;
    const tailCrease = (s: -1 | 1) =>
      `M${cx + s * 3.5} ${by + 5}Q${cx + s * 8.5} ${by + 12.5} ${cx + s * 12.8} ${by + 18.5}`;
    const loop = (s: -1 | 1) =>
      `M${cx + s * 3} ${by - 2.2}` +
      `C${cx + s * 11} ${by - 12} ${cx + s * 25} ${by - 9} ${cx + s * 23.5} ${by + 1.2}` +
      `C${cx + s * 22.4} ${by + 9} ${cx + s * 11} ${by + 9.4} ${cx + s * 3} ${by + 2.5}Z`;
    const loopFold = (s: -1 | 1) =>
      `M${cx + s * 5} ${by + 0.2}Q${cx + s * 11.5} ${by - 1.2} ${cx + s * 16.5} ${by + 0.8}`;
    const bowKnot = `M${cx - 4.6} ${by - 4.2}Q${cx} ${by - 5.4} ${cx + 4.6} ${by - 4.2}Q${cx + 5.4} ${by} ${cx + 4.6} ${by + 4.2}Q${cx} ${by + 5.4} ${cx - 4.6} ${by + 4.2}Q${cx - 5.4} ${by} ${cx - 4.6} ${by - 4.2}Z`;

    const tailL = tail(-1);
    const tailR = tail(1);
    const loopL = loop(-1);
    const loopR = loop(1);
    const bothTails = tailL + tailR;
    const bothLoops = loopL + loopR;
    const bottleHaloW = p.weight("k") + 2.6;
    const bowHaloW = p.weight("k") + 2.6;
    const bowDeep = p.mix(p.body, "#0B0910", 0.35);

    return (
      // Outer night sky: hand-placed stars only, no glow outside the wreath.
      p.stars(
        starField([
          [16, 30, 1.2],
          [144, 28, 1.4],
          [20, 62, 2.2],
          [140, 66, 2.1],
          [16, 194, 1.1],
          [144, 198, 1.2],
        ]),
      ) +
      // Centered protective sanctuary halo separating the bottle cleanly from the wreath at 150px.
      p.scumble(cx, cy + 4, 34, 34, { color: p.accent, pressure: 0.42, angle: -28 }) +
      p.glow(cx, bottleCy - 2, p.tiny ? 38 : 28, p.tiny ? 0.82 : 0.66, p.light) +
      // Compact top hanging mount and cords.
      p.dark(rosette) +
      p.pencil(rosette, { color: p.accent, pressure: 0.72, angle: -42 }) +
      p.m(rosette) +
      p.f(petals) +
      p.lfill(circle(cx, rosetteY, 1.4)) +
      p.k(hook) +
      p.m(topCords) +
      // Substantial braided briar wreath ring + outward thorns + four leaves stroked along their length.
      drawWreathBand() +
      p.line(thorns, { color: p.body, weight: p.tiny ? 2.0 : 1.3, pressed: false }) +
      p.pencil(thorns, { color: p.ink, pressure: 0.9, angle: -38 }) +
      leaves +
      // Inner suspension cord and ring.
      p.m(hangCord) +
      p.dark(hangRing) +
      p.m(hangRing) +
      // Tapered cork stopper in warm bone with vertical grain.
      p.line(cork, { color: p.body, weight: p.weight("m") + 2.0, pressed: false }) +
      p.dark(cork) +
      p.pencil(cork, {
        color: p.ink,
        pressure: 0.82,
        angle: 86,
        over: { color: p.accent, pressure: 0.22, angle: 4 },
      }) +
      // Bottle glass: mostly bare dark paper in the upper chamber with whisper-light strokes for transparency,
      // plus a crisp burnished highlight on the shoulder and crystalline salt below.
      p.line(bottle, { color: p.body, weight: bottleHaloW, pressed: false }) +
      p.dark(bottle, p.mix(p.body, "#060409", 0.52)) +
      p.pencil(bottle, { color: p.accent, pressure: 0.16, angle: 86 }) +
      (p.tiny
        ? ""
        : p.line(glassRimStrokes, {
            color: p.light,
            weight: 1.0,
            opacity: 0.56,
            taper: "both",
          })) +
      // Crystalline salt fill in the lower chamber: angled strokes leaving subtle paper tooth + crisp top meniscus.
      p.dark(salt, p.mix(p.body, "#060409", 0.4)) +
      p.pencil(salt, {
        color: SALT,
        pressure: 0.88,
        angle: -34,
        fade: { from: [cx - 10, bSh + 8], to: [cx + 22, bBot + 10] },
      }) +
      p.pencil(salt, {
        color: p.light,
        pressure: 0.58,
        angle: -24,
      }) +
      p.pencil(saltShade, { color: p.accent, pressure: 0.36, angle: -42, within: salt }) +
      p.line(saltTopEdge, { color: "#FFFFFF", weight: p.tiny ? 1.8 : 1.25, opacity: 0.92 }) +
      p.f(saltGrains) +
      // Burnished glass highlight on the left shoulder and cheek.
      (p.tiny
        ? ""
        : p.pencil(glassHighlightPatch, { color: "#FFFFFF", pressure: 0.96, angle: -52 })) +
      p.line(glassGlint, {
        color: "#FFFFFF",
        weight: p.tiny ? 2.4 : 2.1,
        opacity: 0.96,
        taper: "both",
      }) +
      (p.tiny
        ? ""
        : p.line(glassSideGleam, {
            color: p.light,
            weight: 1.35,
            opacity: 0.72,
            taper: "both",
          })) +
      p.k(bottle) +
      p.k(bottleLip) +
      // Twine collar and round wax seal medallion at the bottle throat.
      p.line(neckWrap, { color: p.body, weight: p.weight("m") + 1.6, pressed: false }) +
      p.m(neckWrap) +
      p.f(neckTails) +
      p.line(waxSeal, { color: p.body, weight: p.weight("m") + 1.6, pressed: false }) +
      p.dark(waxSeal) +
      p.pencil(waxSeal, {
        color: p.accent,
        pressure: 0.92,
        angle: -34,
        over: { color: p.light, pressure: 0.36, angle: 24 },
      }) +
      p.m(waxSeal) +
      p.lfill(waxStamp, 0.92) +
      // Symmetrical ribbon bow: two-pencil shading radiating from the knot into each loop, deep shadow at pinch.
      p.line(bothTails, { color: p.body, weight: p.weight("m") + 1.8, pressed: false }) +
      p.dark(bothTails) +
      p.pencil(tailL, {
        color: p.accent,
        pressure: 0.68,
        angle: -56,
        over: { color: bowDeep, pressure: 0.64, angle: -48, fade: { at: [cx, by + 2], r: 16 } },
      }) +
      p.pencil(tailR, {
        color: p.accent,
        pressure: 0.68,
        angle: 56,
        over: { color: bowDeep, pressure: 0.64, angle: 48, fade: { at: [cx, by + 2], r: 16 } },
      }) +
      p.line(bothTails, { weight: p.size === "medium" ? 1.3 : 1.15, opacity: 0.88 }) +
      p.f(tailCrease(-1) + tailCrease(1)) +
      p.line(bothLoops, { color: p.body, weight: bowHaloW - 0.6, pressed: false }) +
      p.dark(bothLoops) +
      p.pencil(loopL, {
        color: p.accent,
        pressure: 0.78,
        angle: -16,
        over: { color: p.light, pressure: 0.54, angle: -6, fade: { top: 7.5 } },
      }) +
      p.pencil(loopL, {
        color: bowDeep,
        pressure: 0.72,
        angle: 14,
        fade: { at: [cx - 2, by + 1], r: 13 },
      }) +
      p.pencil(loopR, {
        color: p.accent,
        pressure: 0.78,
        angle: 16,
        over: { color: p.light, pressure: 0.54, angle: 6, fade: { top: 7.5 } },
      }) +
      p.pencil(loopR, {
        color: bowDeep,
        pressure: 0.72,
        angle: -14,
        fade: { at: [cx + 2, by + 1], r: 13 },
      }) +
      p.m(bothLoops) +
      p.f(loopFold(-1) + loopFold(1)) +
      p.dark(bowKnot) +
      p.pencil(bowKnot, {
        color: p.accent,
        pressure: 0.86,
        angle: 86,
        over: { color: p.light, pressure: 0.42, angle: -30 },
      }) +
      p.m(bowKnot) +
      p.lfill(circle(cx - 1.2, by - 1.4, 1.2), 0.72)
    );
  },
  reference: (k) => {
    // Scaled up ~25% to fill the art window boldly at 107px, removing the tiny floating hook & bead.
    const cx = 80;
    const cy = 114;
    const R = 55;
    const suit = k.scheme.pattern;

    // 3-value green foliage palette: cool sage/emerald on Ember & pale olive lit side on Root so the wreath pops cleanly on every suit.
    const leafDark =
      suit === "ember" ? k.mix("#184A38", k.suit.deep, 0.32) : k.mix("#1B4424", k.suit.deep, 0.38);
    const leafMid = suit === "ember" ? "#2E7E5C" : suit === "root" ? "#4F8A36" : "#3B7E42";
    const leafLit = suit === "ember" ? "#72BA92" : suit === "root" ? "#B5D67C" : "#86C26E";
    const bark = k.tone(k.local.bark);
    const darkWood = k.tone(k.local.darkWood);
    const berry = k.tone(k.local.berry);
    const crimson = k.tone(k.local.crimson);
    // Ribbon bow: rich deep crimson on Root & Tide; rich warm muted brass/ochre on Ember so it never competes with the bright bottle!
    const ribbon = suit === "ember" ? k.tone(k.local.brass) : k.tone(k.local.crimson);
    const ribbonDeep = suit === "ember" ? k.tone(k.local.bark) : k.tone(k.local.wine);
    const glass = k.tone(k.local.glass);
    const saltTone = k.tone(k.local.salt);
    const corkTone = k.tone(k.local.wood);
    const rope = k.tone(k.local.rope);
    const bottleGlow = suit === "ember" ? k.local.ice : k.local.flameCore;

    // Braided woody briar core ring (two stretches left visible among uneven foliage clumps).
    const wreathRing = `${circle(cx, cy, R + 7.5)} ${circle(cx, cy, R - 7.5)}`;

    // Irregular organic overlapping foliage masses of varied sizes & angles (wild folk hedge, NEVER neat repeated ovals!).
    const irregularMass = (rx: number, ry: number, skew: number) =>
      `M${f1(-rx)} ${f1(skew)}C${f1(-rx * 0.55)} ${f1(-ry * 1.15)} ${f1(rx * 0.35)} ${f1(-ry * 0.85)} ${f1(rx)} ${f1(-skew * 0.7)}C${f1(rx * 0.6)} ${f1(ry * 1.1)} ${f1(-rx * 0.4)} ${f1(ry * 0.85)} ${f1(-rx)} ${f1(skew)}Z`;

    const foliageClusters: ReadonlyArray<readonly [number, number, number, number, number]> = [
      // [angle, dr, rx, ry, extraRot] — grouped unevenly into wild hedge masses with two twig stretches visible
      [6, 3, 14, 7.5, -18],
      [18, -2, 11, 5.5, 22],
      [29, 5, 13, 6.2, -10],
      [42, 0, 15, 7.8, 15],
      [56, -4, 10, 4.2, -28], // edge-on leaf
      [68, 4, 14, 7.2, 12],
      [82, -1, 13, 6.5, -16],
      [96, 5, 11, 4.5, 26],
      [110, 0, 15, 7.4, -8],
      [122, -3, 12, 6.0, 20],
      // Twig stretch 1 (134..164)
      [204, 2, 13, 6.8, -14],
      [218, -3, 14, 7.4, 18],
      [232, 5, 11, 4.4, -26], // edge-on
      [244, 0, 16, 8.0, 10],
      [258, -4, 12, 5.8, -18],
      [270, 4, 14, 7.2, 16],
      [282, 0, 10, 4.6, -24],
      // Twig stretch 2 (294..322)
      [332, 3, 15, 7.6, 14],
      [345, -2, 13, 6.4, -20],
      [355, 4, 11, 5.2, 10],
    ];
    let clumpsBack = "";
    let clumpsMid = "";
    let clumpsLit = "";
    let clumpsMark = "";
    for (let i = 0; i < foliageClusters.length; i++) {
      const [a, dr, rx, ry, extra] = foliageClusters[i]!;
      const rad = (a * Math.PI) / 180;
      const isLitSide = Math.sin(rad) < 0.25 && Math.cos(rad) > -0.65;
      const [bx, by] = polar(cx, cy, R + dr, a);
      const rot = a + 90 + extra;
      const skew = ((i % 3) - 1) * 1.6;
      const d = irregularMass(rx, ry, skew);
      clumpsBack += `<g transform="translate(${bx} ${by}) rotate(${f1(rot)})">${k.fill(d, leafDark, 0.94)}</g>`;
      const [mx, my] = polar(cx, cy, R + dr * 0.5 + (i % 2 === 0 ? -2.2 : 2.6), a + 3);
      const dMid = irregularMass(rx * 0.85, ry * 0.82, -skew);
      clumpsMid += `<g transform="translate(${mx} ${my}) rotate(${f1(rot + 14)})">${k.fill(dMid, leafMid, 0.94)}</g>`;
      if (isLitSide || i % 3 === 1) {
        const [lx, ly] = polar(cx, cy, R + (isLitSide ? 4.5 : 0.8), a - 4);
        const dLit = irregularMass(rx * 0.58, ry * 0.52, skew * 0.6);
        clumpsLit += `<g transform="translate(${lx} ${ly}) rotate(${f1(rot - 12)})">${k.fill(dLit, leafLit, isLitSide ? 0.9 : 0.64)}</g>`;
      }
      clumpsMark += `<g transform="translate(${bx} ${by}) rotate(${f1(rot)})">${k.mark(d, 0.72, 1.4)}</g>`;
    }

    // 4 uneven, bold organic clusters of glossy red berries with differently angled highlights.
    const berryGroups: ReadonlyArray<readonly [number, number, number]> = [
      [34, -1, 4.1],
      [41, 4, 3.6],
      [36, 7, 3.4],
      [112, 1, 4.0],
      [119, -4, 3.5],
      [117, 5, 3.3],
      [226, 2, 4.1],
      [233, -3, 3.7],
      [229, 7, 3.2],
      [338, 1, 4.0],
      [345, -3, 3.5],
    ];
    let berriesPic = "";
    let berriesMark = "";
    for (let i = 0; i < berryGroups.length; i++) {
      const [a, dr, r] = berryGroups[i]!;
      const [bx, by] = polar(cx, cy, R + dr, a);
      const d = `M${f1(bx - r)} ${f1(by)}C${f1(bx - r)} ${f1(by - r * 0.92)} ${f1(bx + r * 0.9)} ${f1(by - r)} ${f1(bx + r)} ${f1(by + 0.2)}C${f1(bx + r * 0.9)} ${f1(by + r)} ${f1(bx - r * 0.9)} ${f1(by + r * 0.95)} ${f1(bx - r)} ${f1(by)}Z`;
      const hxOff = (i % 2 === 0 ? -0.32 : -0.18) * r;
      const hyOff = (i % 3 === 0 ? -0.34 : -0.22) * r;
      berriesPic +=
        k.fill(
          d,
          k.rad(
            [bx, by],
            r,
            [
              [0, "#FF6C76"],
              [0.45, k.local.crimson],
              [0.82, berry.shadow],
              [1, k.suit.deep],
            ],
            [bx + hxOff, by + hyOff],
          ),
        ) + k.soft(k.fill(circle(bx + hxOff, by + hyOff, r * 0.22), "#FFE4E8", 0.78), 0.35);
      berriesMark += k.mark(d, 0.92, 1.2);
    }

    // Simple hanging twine from top frame into the wreath (no tiny floating hook/bead).
    const topTwine = `M${cx} 0V${f1(cy - R - 2)}`;

    // Larger, unmistakable glass bottle with wider neck, dark transparent upper glass, and smooth pale salt line!
    const bTop = cy - 23;
    const bNeck = cy - 12;
    const bSh = cy + 1;
    const bBelly = cy + 29;
    const bBot = cy + 37;
    const ringY = cy - 39;
    const hangCord =
      `M${cx} ${f1(cy - R + 6)}V${f1(ringY - 2)}` +
      `M${cx - 2.4} ${f1(ringY + 2)}Q${cx - 12} ${f1(bTop - 5)} ${cx - 9.8} ${f1(bNeck - 1.5)}` +
      `M${cx + 2.4} ${f1(ringY + 2)}Q${cx + 12} ${f1(bTop - 5)} ${cx + 9.8} ${f1(bNeck - 1.5)}`;
    const hangRing = circle(cx, ringY, 2.8);

    const bottle = `M${cx - 9.2} ${bTop}H${cx + 9.2}V${bNeck}L${cx + 22.5} ${bSh}V${bBelly}L${cx + 13.5} ${bBot}H${cx - 13.5}L${cx - 22.5} ${bBelly}V${bSh}L${cx - 9.2} ${bNeck}Z`;
    const bottleLip = `M${cx - 11.5} ${bTop}H${cx + 11.5}`;
    const cork = `M${cx - 7.0} ${bTop - 10}Q${cx} ${bTop - 11.5} ${cx + 7.0} ${bTop - 10}L${cx + 7.6} ${bTop}H${cx - 7.6}Z`;
    // Smooth natural salt fill leaving a clear dark glass chamber above it!
    const saltY = bSh + 11.5;
    const salt = `M${cx - 21} ${saltY}Q${cx} ${saltY + 3.2} ${cx + 21} ${saltY}V${bBelly - 0.8}L${cx + 12.6} ${bBot - 1.4}H${cx - 12.6}L${cx - 21} ${bBelly - 0.8}Z`;
    const saltMeniscus = `M${cx - 20.5} ${saltY}Q${cx} ${saltY + 3.2} ${cx + 20.5} ${saltY}`;
    const glassHighlightPatch = `M${cx - 19.2} ${bSh + 7}C${cx - 19.5} ${bSh - 1} ${cx - 15} ${bSh - 5.5} ${cx - 10.6} ${bNeck + 2}L${cx - 7.6} ${bNeck + 4}C${cx - 11.5} ${bSh - 1.2} ${cx - 15} ${bSh + 1.4} ${cx - 15} ${bSh + 8.5}Z`;
    const glassGlint = `M${cx - 17.5} ${bSh + 5}C${cx - 17.5} ${bSh - 0.5} ${cx - 14} ${bSh - 4} ${cx - 10.2} ${bNeck + 2.8}`;
    const waxSeal = circle(cx, bNeck + 1.8, 5.0);

    // Rustic folk ribbon bow tied slightly smaller & off-centre below the wreath (charm, not Christmas!).
    const by = cy + R + 4.5;
    const bxBow = cx - 2;
    const tail = (s: -1 | 1) =>
      `M${bxBow + s * 4} ${by + 2}C${bxBow + s * 9} ${by + 8} ${bxBow + s * 14} ${by + 14} ${bxBow + s * 17.5} ${by + 22}` +
      `L${bxBow + s * 11.5} ${by + 19.5}L${bxBow + s * 8} ${by + 25}` +
      `C${bxBow + s * 5.5} ${by + 18} ${bxBow + s * 3} ${by + 12} ${bxBow + s * 0.5} ${by + 5}Z`;
    const loop = (s: -1 | 1) =>
      `M${bxBow + s * 2.8} ${by - 2.2}` +
      `C${bxBow + s * 10} ${by - 10.5} ${bxBow + s * 22} ${by - 8} ${bxBow + s * 20.5} ${by + 1.2}` +
      `C${bxBow + s * 19.4} ${by + 8.2} ${bxBow + s * 10} ${by + 8.5} ${bxBow + s * 2.8} ${by + 2.4}Z`;
    const bowKnot = `M${bxBow - 4.4} ${by - 4}Q${bxBow} ${by - 5} ${bxBow + 4.4} ${by - 4}Q${bxBow + 5} ${by} ${bxBow + 4.4} ${by + 4}Q${bxBow} ${by + 5} ${bxBow - 4.4} ${by + 4}Q${bxBow - 5} ${by} ${bxBow - 4.4} ${by - 4}Z`;
    const tailL = tail(-1);
    const tailR = tail(1);
    const loopL = loop(-1);
    const loopR = loop(1);

    // Granular pale salt texture dabs inside the lower bottle so it paints as crystalline salt, not a flat rectangle.
    const saltGrains =
      `<ellipse cx="${cx - 9}" cy="${saltY + 7}" rx="5" ry="3.2" fill="#FFFFFF" opacity="0.72"/>` +
      `<ellipse cx="${cx + 5}" cy="${saltY + 11}" rx="6" ry="3.8" fill="${saltTone.mid}" opacity="0.45"/>` +
      `<ellipse cx="${cx - 4}" cy="${saltY + 16}" rx="6.5" ry="3.6" fill="#FFF8E4" opacity="0.65"/>` +
      `<ellipse cx="${cx + 9}" cy="${saltY + 18}" rx="4.5" ry="3.2" fill="${saltTone.shadow}" opacity="0.32"/>` +
      `<ellipse cx="${cx - 11}" cy="${saltY + 18}" rx="4.2" ry="2.8" fill="#FFFFFF" opacity="0.68"/>`;

    const picture =
      // 1. Suit twilight sky with warm luminous sanctuary glow inside the wreath.
      k.sky({
        horizon: 162,
        lift: 0.44,
        glow: { at: [cx, cy + 4], r: 94, color: k.suit.bright, strength: 0.56 },
      }) +
      k.soft(
        `<path d="${wreathRing}" fill="${k.suit.deep}" fill-rule="evenodd" opacity="0.68"/>`,
        3.8,
      ) +
      k.glow(cx, cy + 8, 46, bottleGlow, 0.54) +
      // 2. Top hanging twine.
      k.line(topTwine, rope.shadow, 2.4) +
      // 3. Braided woody briar core + irregular organic 3-value green foliage masses + uneven glossy red berry clusters.
      `<path d="${wreathRing}" fill="${darkWood.deep}" fill-rule="evenodd"/>` +
      k.line(circle(cx, cy, R), bark.mid, 6.2, 0.9) +
      k.line(circle(cx, cy, R - 2), bark.lit, 2.0, 0.55) +
      clumpsBack +
      clumpsMid +
      clumpsLit +
      berriesPic +
      // 4. Inner hanging cord and brass ring suspending the glass bottle.
      k.line(hangCord, rope.lit, 2.0) +
      k.line(hangRing, k.tone(k.local.brass).lit, 2.0) +
      // 5. Rounded tapered cork stopper wrapped with twine.
      k.fill(cork, k.shaded(corkTone, [cx - 6, bTop - 5], [cx + 7, bTop - 5])) +
      // 6. Real translucent glass bottle: dark transparent upper glass showing suit tint, granular glowing pale salt below, broken curved highlight.
      k.fill(
        bottle,
        k.lin(
          [cx - 22, bSh + 8],
          [cx + 22, bSh + 8],
          [
            [0, glass.mid, 0.62],
            [0.22, k.suit.deep, 0.66],
            [0.74, k.suit.deep, 0.72],
            [1, glass.mid, 0.74],
          ],
        ),
      ) +
      k.clip(bottle, k.soft(k.line(bottle, k.suit.deep, 4.5, 0.7), 1.4)) +
      k.fill(
        salt,
        k.lin(
          [cx - 16, saltY],
          [cx + 18, bBot],
          [
            [0, "#FFFDF6"],
            [0.42, saltTone.glint],
            [0.78, saltTone.lit],
            [1, saltTone.mid],
          ],
        ),
      ) +
      k.clip(salt, k.soft(saltGrains, 0.8)) +
      k.glow(cx, saltY + 12, 26, bottleGlow, 0.46) +
      k.line(saltMeniscus, "#FFFFFF", 1.8, 0.94) +
      // Broken curved glass reflection & lip highlight.
      k.line(bottleLip, glass.glint, 2.4, 0.9) +
      k.fill(glassHighlightPatch, "#FFFFFF", 0.92) +
      k.line(glassGlint, "#FFFFFF", 2.2, 0.95) +
      k.line(`M${cx + 18.8} ${bSh + 4}V${bBelly - 6}`, glass.glint, 1.4, 0.62) +
      // Multi-strand twine wrap & wax seal at bottle throat.
      k.line(
        `M${cx - 10} ${bNeck - 2}H${cx + 10}M${cx - 9.5} ${bNeck + 0.6}H${cx + 9.5}`,
        rope.lit,
        1.9,
      ) +
      k.fill(waxSeal, k.ball(crimson, [cx, bNeck + 2], 4.8, [cx - 1.5, bNeck + 0.4])) +
      // 7. Smaller rustic ribbon bow with broken painterly highlights.
      k.fill(tailL, k.shaded(ribbon, [bxBow - 14, by + 16], [bxBow - 2, by + 4])) +
      k.fill(tailR, k.shaded(ribbon, [bxBow + 14, by + 16], [bxBow + 2, by + 4])) +
      k.fill(loopL, k.shaded(ribbon, [bxBow - 15, by - 6], [bxBow - 3, by + 4])) +
      k.fill(loopR, k.shaded(ribbon, [bxBow + 15, by - 6], [bxBow + 3, by + 4])) +
      k.soft(k.fill(circle(bxBow, by + 1, 8.5), ribbonDeep.deep, 0.52), 1.6) +
      k.line(
        `M${bxBow - 6} ${by - 2}Q${bxBow - 12} ${by - 5} ${bxBow - 17} ${by - 1}`,
        ribbon.glint,
        1.4,
        0.68,
      ) +
      k.line(
        `M${bxBow + 7} ${by}Q${bxBow + 14} ${by - 3} ${bxBow + 18} ${by + 1}`,
        ribbon.glint,
        1.3,
        0.55,
      ) +
      k.fill(bowKnot, k.ball(ribbon, [bxBow, by], 4.8, [bxBow - 1.4, by - 1.5]));

    return {
      picture,
      focus: [38, 202],
      salience:
        k.focus(cx, cy + 8, 34, 42) +
        k.line(circle(cx, cy, R), "#FFFFFF", 18, 0.74) +
        clumpsMark +
        berriesMark +
        k.mark(loopL + loopR + tailL + tailR + bowKnot, 0.74, 2.2) +
        k.mark(hangCord, 0.75, 1.8),
      direction:
        k.around(cx, cy, 68, 68) +
        k.dir(circle(cx, cy, R - 13), 88, 0.22) +
        k.dir(bottle, 88) +
        k.dir(cork, 88) +
        k.dir(loopL, -16) +
        k.dir(loopR, 16) +
        k.dir(tailL, -56) +
        k.dir(tailR, 56),
      crisp:
        k.mark(bottle) +
        k.mark(salt) +
        k.mark(cork, 0.9) +
        k.mark(waxSeal, 0.9) +
        k.mark(bowKnot, 0.85) +
        berriesMark,
    };
  },
};
