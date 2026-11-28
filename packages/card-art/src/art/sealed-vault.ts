import { arc, circle, polar } from "../pen.ts";
import { hashStr, makeRng } from "../pencil.ts";
import type { ArtPiece } from "./types.ts";

const VOID = "#070309";
const STONE_HI = "#52283E";
const STONE_LO = "#10050C";
const IRON = "#140B14";
const IRON_HI = "#785368";
const IRON_MID = "#341F30";
const IRON_LO = "#0D050B";
const SLATE_LO = "#08141A";
const SLATE = "#15323E";
const SLATE_HI = "#2C5866";
const BRASS_DARK = "#5C3D1A";
const GOLD_OCHRE = "#C4821E";
const GOLD_SHADE = "#7D4910";
const GOLD_BRIGHT = "#FFE38C";
const PEWTER = "#DED4C2";
const CORE = "#FFFDF4";

const f1 = (v: number) => Math.round(v * 10) / 10;

const lozengePts = (cx: number, cy: number, r: number, a: number, rl: number, tw: number) => {
  const rad = (a * Math.PI) / 180;
  const rx = Math.sin(rad);
  const ry = -Math.cos(rad);
  const tx = Math.cos(rad);
  const ty = Math.sin(rad);
  const x = cx + rx * r;
  const y = cy + ry * r;
  return {
    c: [x, y] as const,
    o: [x + rx * rl, y + ry * rl] as const,
    r: [x + tx * tw, y + ty * tw] as const,
    i: [x - rx * rl, y - ry * rl] as const,
    l: [x - tx * tw, y - ty * tw] as const,
  };
};

const polyPath = (pts: ReadonlyArray<readonly [number, number]>) =>
  "M" + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L") + "Z";

/** Compact pencil-hatch path emitter (same lightweight format as pencil.ts's hatch). */
const hatchPath = (d: string, color: string, width: number, opacity: number) =>
  d
    ? `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f1(width)}" stroke-linecap="round" opacity="${opacity}"/>`
    : "";

/**
 * Radial pencil strokes inside a circular ring [r0..r1] centered at (cx, cy),
 * split into lit (upper-left) and mid/quiet-shadow passes so the metal door reads as radial
 * coloured pencil radiating outward from the lock with a broad quiet shadow lower-right.
 */
const radialRing = (
  cx: number,
  cy: number,
  r0: number,
  r1: number,
  count: number,
  seed: string,
  litDir = -45,
) => {
  const rnd = makeRng(hashStr(seed));
  let lit = "";
  let mid = "";
  let shade = "";
  const step = 360 / count;
  for (let i = 0; i < count; i++) {
    // Cluster radial strokes into organic reflected-light arcs, leaving quiet dark sectors (never a mechanical spoke grid).
    const a = i * step + (rnd() - 0.5) * step * 0.65;
    const diff = ((a - litDir) * Math.PI) / 180;
    const l = Math.cos(diff);
    const bounce = Math.cos(((a - (litDir + 150)) * Math.PI) / 180);
    if (l < -0.15 && bounce < 0.35 && rnd() < 0.55) continue;
    const ra = r0 + rnd() * 2.0;
    const rb = r1 - rnd() * 2.0;
    if (rb - ra < 1.2) continue;
    const [x0, y0] = polar(cx, cy, ra, a);
    const [x1, y1] = polar(cx, cy, rb, a);
    const seg = `M${x0} ${y0}L${x1} ${y1}`;
    if (l > 0.22 || bounce > 0.62) lit += seg;
    else if (l < -0.3) shade += seg;
    else mid += seg;
  }
  return { lit, mid, shade };
};

const radialSpoke = (cx: number, cy: number, a: number, r0: number, r1: number, hw: number) => {
  const rad = (a * Math.PI) / 180;
  const rx = Math.sin(rad);
  const ry = -Math.cos(rad);
  const tx = Math.cos(rad);
  const ty = Math.sin(rad);
  const pt = (rr: number, tt: number) => [cx + rx * rr + tx * tt, cy + ry * rr + ty * tt] as const;
  return {
    shaft: polyPath([pt(r0, -hw), pt(r1, -hw * 0.85), pt(r1, hw * 0.85), pt(r0, hw)]),
    joint: polyPath([
      pt(25.8, -(hw + 0.9)),
      pt(28.8, -(hw + 0.9)),
      pt(28.8, hw + 0.9),
      pt(25.8, hw + 0.9),
    ]),
  };
};

/** Small burnished gold stud/rivet dot with dark seat and crisp pale top glint. */
const goldStud = (x: number, y: number, r: number, p: Parameters<ArtPiece["draw"]>[0]) =>
  p.dark(circle(x, y, r + 0.65), VOID) +
  `<path d="${circle(x, y, r)}" fill="${p.accent}"/>` +
  `<path d="${circle(f1(x - r * 0.3), f1(y - r * 0.3), f1(r * 0.42))}" fill="${CORE}"/>`;

/** Heavy forged vault hinge on the right rim. */
const rightHingeAt = (y: number, p: Parameters<ArtPiece["draw"]>[0]) => {
  const barrel = `M171.5 ${y - 9}Q176.2 ${y - 11} 181 ${y - 9}V${y + 9}Q176.2 ${y + 11} 171.5 ${y + 9}Z`;
  const barrelLit = `M172.3 ${y - 8.2}Q174.4 ${y - 9.8} 176.2 ${y - 9.4}V${y + 9.4}Q174.4 ${y + 9.8} 172.3 ${y + 8.2}Z`;
  const strap = `M172 ${y - 5.2}H161.2L157.5 ${y}L161.2 ${y + 5.2}H172Z`;
  const strapTop = `M171.5 ${y - 4.6}H161.6L158.8 ${y - 0.8}H171.5Z`;
  const shadow = `M173.5 ${y - 6.8}H183V${y + 11}Q178.2 ${y + 13} 173.5 ${y + 11}V${y + 7.2}H163.2L159.5 ${y + 2}L163.2 ${y - 3.2}H173.5Z`;
  return (
    p.dark(shadow, VOID) +
    p.dark(strap, IRON_LO) +
    p.pencil(strap, { color: IRON_MID, pressure: 0.78, angle: 2 }) +
    p.pencil(strapTop, { color: IRON_HI, pressure: 0.76, angle: 2, within: strap }) +
    (p.tiny
      ? ""
      : p.line(`M161.8 ${y - 4.3}H171.4`, { color: p.light, weight: 0.85, opacity: 0.58 })) +
    p.line(strap, { color: p.ink, weight: p.tiny ? 1.8 : 1.15 }) +
    p.dark(barrel, IRON_LO) +
    p.pencil(barrel, { color: IRON_MID, pressure: 0.78, angle: 88 }) +
    p.pencil(barrelLit, { color: IRON_HI, pressure: 0.78, angle: 88, within: barrel }) +
    (p.tiny
      ? ""
      : p.line(`M172 ${y - 3.2}H180.5M172 ${y + 3.2}H180.5`, { color: VOID, weight: 1.3 }) +
        p.line(`M173.3 ${y - 7.4}V${y + 7.4}`, { color: p.light, weight: 0.9, opacity: 0.5 })) +
    p.line(barrel, { color: p.ink, weight: p.tiny ? 1.9 : 1.25 }) +
    (p.tiny ? "" : goldStud(167.2, y, 1.5, p) + goldStud(162.4, y, 1.25, p))
  );
};

/** Flush dark-iron locking bolt & keeper clasp at 9 o'clock. */
const leftBoltClasp = (cy: number, p: Parameters<ArtPiece["draw"]>[0]) => {
  const bolt = `M51 ${cy - 4.4}H36.2L34 ${cy}L36.2 ${cy + 4.4}H51Z`;
  const boltTop = `M50.4 ${cy - 3.9}H36.6L35.2 ${cy - 1.1}H50.4Z`;
  const keeper = `M34.2 ${cy - 7.4}H43.4V${cy + 7.4}H34.2Z`;
  const keeperLit = `M34.9 ${cy - 6.7}H42.7V${cy - 1.4}H34.9Z`;
  const shadow = `M36.2 ${cy - 5.2}H45.4V${cy - 2.2}H52.8V${cy + 6.4}H45.4V${cy + 9.4}H36.2Z`;
  return (
    p.dark(shadow, VOID) +
    p.dark(bolt, IRON_LO) +
    p.pencil(bolt, { color: IRON_MID, pressure: 0.78, angle: 2 }) +
    p.pencil(boltTop, { color: IRON_HI, pressure: 0.78, angle: 2, within: bolt }) +
    p.line(`M36.8 ${cy - 3.8}H50.2`, {
      color: p.light,
      weight: p.tiny ? 1.1 : 0.85,
      opacity: 0.65,
    }) +
    p.line(bolt, { color: p.ink, weight: p.tiny ? 1.7 : 1.1 }) +
    p.dark(keeper, IRON_LO) +
    p.pencil(keeper, { color: IRON_MID, pressure: 0.78, angle: 88 }) +
    p.pencil(keeperLit, { color: IRON_HI, pressure: 0.78, angle: 88, within: keeper }) +
    p.line(`M35 ${cy - 6.6}H42.6`, { color: p.light, weight: 0.8, opacity: 0.55 }) +
    p.line(keeper, { color: p.ink, weight: p.tiny ? 1.8 : 1.2 }) +
    (p.tiny ? "" : goldStud(38.8, cy - 4.7, 1.2, p) + goldStud(38.8, cy + 4.7, 1.2, p))
  );
};

/**
 * The Sealed Vault: a heavy round metal vault door stroked radially outward from its lock in
 * slate-teal and dark iron, ringed by ten lozenge sigil seals (eight warm gold, two hollow dark
 * sockets) and burnished gold studs, with a solid blazing keyhole halo as the focal point.
 */
export const sealedVault: ArtPiece = {
  box: { w: 216, h: 172 },
  draw: (p) => {
    const cx = 108;
    const cy = 83;
    const frameR = 73.5;
    const seatR = 65;
    const doorR = 62.5;
    const rimInnerR = 55.5;
    const trackMidR = 45.2;
    const plateR = 34.8;
    const hubR = 20.5;
    const wellR = 15;

    // Quiet stone wall: two soft scumbled passages + a few hand-drawn mortar lines (no tiled rectangles!).
    const masonry = p.tiny
      ? ""
      : p.scumble(22, 26, 36, 28, { color: STONE_HI, pressure: 0.22, angle: -14 }) +
        p.scumble(194, 146, 38, 28, { color: STONE_HI, pressure: 0.2, angle: 16 }) +
        p.line(
          "M0 34H46M170 34H216M0 106H40M176 106H216M0 140H56M160 140H216M32 34V106M186 34V106",
          { color: VOID, weight: 1.25, opacity: 0.65 },
        );

    // Outer heavy stone frame: quiet dark stone surround with soft upper-left catch & voussoir joints.
    const voussoirs = Array.from({ length: 10 }, (_, i) => {
      const a = i * 36 + 18;
      const [x0, y0] = polar(cx, cy, seatR, a);
      const [x1, y1] = polar(cx, cy, frameR, a);
      return `M${x0} ${y0}L${x1} ${y1}`;
    }).join("");

    const frame =
      p.line(arc(cx + 4.5, cy + 5.5, frameR - 2, 18, 206), {
        color: VOID,
        weight: p.tiny ? 14 : 11,
        opacity: 0.6,
        taper: "both",
      }) +
      p.dark(circle(cx, cy, frameR), STONE_LO) +
      p.line(arc(cx, cy, frameR - 4.2, -140, 32), {
        color: STONE_HI,
        weight: p.tiny ? 7 : 6.2,
        opacity: 0.72,
        taper: "both",
      }) +
      p.line(arc(cx, cy, frameR - 4.2, -135, 25), {
        color: p.light,
        weight: p.tiny ? 2.6 : 1.6,
        opacity: p.tiny ? 0.28 : 0.22,
        taper: "both",
      }) +
      (p.tiny ? "" : p.line(voussoirs, { color: VOID, weight: 1.35, opacity: 0.65 })) +
      (p.tiny ? p.k(circle(cx, cy, frameR)) : p.m(circle(cx, cy, frameR))) +
      p.dark(circle(cx, cy, seatR), VOID);

    // Vault door bevelled outer rim: quiet shadowed metal + single pale burnished sheen arc top-left + burnished gold studs!
    const rimStuds = p.tiny
      ? ""
      : Array.from({ length: 10 }, (_, i) => {
          const a = i * 36 + 18;
          if (a === 54 || a === 126 || a === 270) return "";
          const [x, y] = polar(cx, cy, 59, a);
          return goldStud(x, y, 1.85, p);
        }).join("");

    const rimLitRad = p.tiny
      ? ""
      : (() => {
          const r = radialRing(cx, cy, rimInnerR + 0.6, doorR - 0.6, 56, "sv-rim");
          return (
            hatchPath(r.lit, IRON_HI, p.size === "large" ? 1.5 : 2.0, 0.82) +
            hatchPath(r.mid, IRON_MID, p.size === "large" ? 1.4 : 1.9, 0.6)
          );
        })();

    const doorRim =
      p.dark(circle(cx, cy, doorR), IRON) +
      rimLitRad +
      // Broad quiet shadow on lower-right rim, single pale burnished metal sheen top-left.
      p.line(arc(cx, cy, 59, -132, 32), {
        color: p.accent,
        weight: p.tiny ? 4.2 : 2.6,
        opacity: p.tiny ? 0.68 : 0.48,
        taper: "both",
      }) +
      p.line(arc(cx, cy, doorR - 1.5, -122, 20), {
        color: CORE,
        weight: p.tiny ? 2.4 : 1.75,
        opacity: p.tiny ? 0.9 : 0.86,
        taper: "both",
      }) +
      p.line(arc(cx, cy, 58.6, 50, 220), {
        color: VOID,
        weight: p.tiny ? 6 : 4.8,
        opacity: 0.68,
        taper: "both",
      }) +
      rimStuds +
      (p.tiny
        ? p.line(circle(cx, cy, doorR), { color: p.ink, weight: 3.2 })
        : p.k(circle(cx, cy, doorR))) +
      p.line(circle(cx, cy, rimInnerR), { color: GOLD_SHADE, weight: p.tiny ? 1.8 : 1.2 });

    // Whole metal door radial strokes grouped into reflected light arcs with dark sectors; fewer, heavier strokes at medium.
    const channelStrokes = p.tiny
      ? p.pencil(circle(cx, cy, rimInnerR), { color: SLATE, pressure: 0.85 })
      : (() => {
          const rTeal = radialRing(
            cx,
            cy,
            plateR + 0.6,
            rimInnerR - 0.6,
            p.size === "large" ? 76 : 44,
            "sv-track",
            -45,
          );
          const w = p.size === "large" ? 1.7 : 2.6;
          return (
            hatchPath(rTeal.lit, SLATE_HI, w, 0.94) +
            hatchPath(rTeal.mid, SLATE, w, 0.9) +
            hatchPath(rTeal.shade, SLATE, w, 0.48)
          );
        })();

    const sealChannel =
      p.dark(circle(cx, cy, rimInnerR), SLATE_LO) +
      channelStrokes +
      p.line(arc(cx, cy, rimInnerR - 1.4, -130, 35), {
        color: VOID,
        weight: 2.8,
        opacity: 0.72,
        taper: "both",
      }) +
      (p.tiny
        ? ""
        : p.line(circle(cx, cy, trackMidR), { color: VOID, weight: 2.0, opacity: 0.72 }) +
          p.line(arc(cx, cy, trackMidR, 0, 252), {
            color: GOLD_OCHRE,
            weight: 1.5,
            opacity: 0.45,
          }));

    // Inner metal bulkhead plate: grouped radial strokes with heavier stroke weight at medium.
    const plateStrokes = p.tiny
      ? ""
      : (() => {
          const r = radialRing(
            cx,
            cy,
            hubR + 0.5,
            plateR - 0.5,
            p.size === "large" ? 56 : 34,
            "sv-plate",
            -45,
          );
          const w = p.size === "large" ? 1.6 : 2.3;
          return (
            hatchPath(r.lit, SLATE_HI, w, 0.78) +
            hatchPath(r.mid, IRON_HI, w, 0.56) +
            hatchPath(r.shade, IRON_MID, w, 0.42)
          );
        })();

    const innerPlate =
      p.dark(circle(cx, cy, plateR), IRON) +
      plateStrokes +
      p.line(arc(cx, cy, plateR - 1.1, -125, 30), {
        color: IRON_HI,
        weight: 1.5,
        opacity: 0.6,
        taper: "both",
      }) +
      p.line(circle(cx, cy, plateR), { color: BRASS_DARK, weight: p.tiny ? 1.6 : 1.15 });

    const lockingBars = p.tiny
      ? ""
      : Array.from({ length: 10 }, (_, i) => {
          const a = i * 36;
          const lit = i < 8;
          const bar = radialSpoke(cx, cy, a, hubR - 0.5, plateR - 0.5, 1.65);
          return (
            `<path d="${bar.shaft}" fill="${lit ? BRASS_DARK : IRON_MID}" opacity="${lit ? 0.84 : 0.56}"/>` +
            p.line(bar.shaft, { color: VOID, weight: 0.85 }) +
            p.line(bar.joint, {
              color: lit ? GOLD_OCHRE : IRON_HI,
              weight: 0.65,
              opacity: lit ? 0.72 : 0.42,
            })
          );
        }).join("");

    // Ten lozenge sigil seals: NO muddy yellow scribble behind them!
    // Each of the 8 lit diamonds has one warm ochre face, one deep gold shadow face, and one
    // smaller pale facet (lower brightness than the white-hot keyhole); 2 dark sockets stay stark & countable.
    const seals = Array.from({ length: 10 }, (_, i) => {
      const a = i * 36;
      const lit = i < 8;
      const sock = lozengePts(cx, cy, trackMidR, a, 12.2, 8.6);
      const sockPath = polyPath([sock.o, sock.r, sock.i, sock.l]);
      if (!lit) {
        const rim = lozengePts(cx, cy, trackMidR, a, 10.9, 7.6);
        const rimPath = polyPath([rim.o, rim.r, rim.i, rim.l]);
        const inner = lozengePts(cx, cy, trackMidR, a, 5.2, 3.3);
        const innerPath = polyPath([inner.o, inner.r, inner.i, inner.l]);
        return (
          p.dark(sockPath, VOID) +
          p.dark(rimPath, "#09040A") +
          p.line(rimPath, { color: PEWTER, weight: p.tiny ? 2.8 : 1.85 }) +
          (p.tiny ? "" : p.line(innerPath, { color: STONE_HI, weight: 0.9, opacity: 0.72 }))
        );
      }
      const gem = lozengePts(cx, cy, trackMidR, a, 11.0, 7.7);
      const gemPath = polyPath([gem.o, gem.r, gem.i, gem.l]);
      const ochreHalf = polyPath([gem.o, gem.i, gem.l]);
      const shadeHalf = polyPath([gem.o, gem.r, gem.i]);
      const paleFacet = lozengePts(cx, cy, trackMidR, a, 5.6, 3.4);
      const paleFacetPath = polyPath([paleFacet.o, paleFacet.i, paleFacet.l]);
      return (
        p.dark(sockPath, VOID) +
        `<path d="${gemPath}" fill="${GOLD_OCHRE}"/>` +
        p.pencil(ochreHalf, { color: p.accent, pressure: 0.78, angle: a - 65, within: gemPath }) +
        p.pencil(shadeHalf, {
          color: GOLD_SHADE,
          pressure: 0.72,
          angle: a - 125,
          within: gemPath,
        }) +
        `<path d="${paleFacetPath}" fill="${GOLD_BRIGHT}" opacity="${p.tiny ? 0.85 : 0.82}"/>` +
        p.line(gemPath, { color: GOLD_BRIGHT, weight: p.tiny ? 1.4 : 0.95, opacity: 0.86 })
      );
    }).join("");

    const hardware = rightHingeAt(cy - 28, p) + rightHingeAt(cy + 28, p) + leftBoltClasp(cy, p);

    // Raised bevelled central hub + pitch-black escutcheon well + SOLID burnished keyhole & clean circular light halo!
    const keyhole =
      `M${cx} ${cy - 10.4}` +
      `C${cx + 3.6} ${cy - 10.4} ${cx + 6.0} ${cy - 7.8} ${cx + 6.0} ${cy - 4.3}` +
      `C${cx + 6.0} ${cy - 2} ${cx + 4.4} ${cy - 0.1} ${cx + 2.9} ${cy + 0.9}` +
      `L${cx + 5.8} ${cy + 12.0}H${cx - 5.8}L${cx - 2.9} ${cy + 0.9}` +
      `C${cx - 4.4} ${cy - 0.1} ${cx - 6.0} ${cy - 2} ${cx - 6.0} ${cy - 4.3}` +
      `C${cx - 6.0} ${cy - 7.8} ${cx - 3.6} ${cy - 10.4} ${cx} ${cy - 10.4}Z`;

    // Short radiating pale/gold light strokes fading outward from the keyhole (no plotted concentric rings!).
    const keyholeHalo = p.tiny
      ? p.line(circle(cx, cy, wellR - 2.5), { color: GOLD_BRIGHT, weight: 3.4, opacity: 0.42 })
      : (() => {
          let innerRays = "";
          let outerRays = "";
          for (let i = 0; i < 16; i++) {
            const a = i * 22.5 + (i % 2 ? 7 : -4);
            const [x0, y0] = polar(cx, cy, 8.0, a);
            const [x1, y1] = polar(cx, cy, i % 2 === 0 ? wellR - 0.4 : wellR - 2.6, a);
            innerRays += `M${x0} ${y0}L${x1} ${y1}`;
            if (i % 2 === 0) {
              const [ox0, oy0] = polar(cx, cy, hubR + 0.8, a);
              const [ox1, oy1] = polar(cx, cy, hubR + 6.5 + (i % 4 === 0 ? 3 : 0), a);
              outerRays += `M${ox0} ${oy0}L${ox1} ${oy1}`;
            }
          }
          return (
            p.line(innerRays, { color: GOLD_BRIGHT, weight: 1.25, opacity: 0.72, taper: "end" }) +
            p.line(outerRays, { color: p.accent, weight: 1.15, opacity: 0.46, taper: "end" })
          );
        })();
    const keyBladeWarm = `M${cx - 2.5} ${cy + 1.5}H${cx + 2.5}L${cx + 5.1} ${cy + 11.4}H${cx - 5.1}Z`;

    const hubStrokes = p.tiny
      ? ""
      : (() => {
          const r = radialRing(cx, cy, wellR + 0.5, hubR - 0.5, 40, "sv-hub");
          const w = p.size === "large" ? 1.35 : 1.8;
          return hatchPath(r.lit, IRON_HI, w, 0.88) + hatchPath(r.mid, IRON_MID, w, 0.76);
        })();

    const hub =
      p.dark(circle(cx + 2.4, cy + 3, hubR + 1), VOID) +
      p.dark(circle(cx, cy, hubR), IRON_LO) +
      hubStrokes +
      // Warm keyhole light catching the lock collar around the hub!
      p.line(arc(cx, cy, hubR - 2.2, -130, 30), {
        color: GOLD_BRIGHT,
        weight: p.tiny ? 2.4 : 1.75,
        opacity: 0.84,
        taper: "both",
      }) +
      p.line(arc(cx, cy, hubR - 2.2, 50, 220), {
        color: VOID,
        weight: p.tiny ? 4.2 : 3.0,
        opacity: 0.7,
        taper: "both",
      }) +
      p.line(circle(cx, cy, hubR), { color: p.accent, weight: p.tiny ? 2.4 : 1.45 }) +
      // Deep black escutcheon well + radiating halo + broken gold catch along lit lip + cream-warmed keyhole!
      p.dark(circle(cx, cy, wellR), VOID) +
      keyholeHalo +
      p.line(arc(cx, cy, wellR, -135, 35), {
        color: GOLD_BRIGHT,
        weight: p.tiny ? 2.0 : 1.5,
        opacity: 0.92,
        taper: "both",
      }) +
      p.line(arc(cx, cy, wellR, 65, 200), {
        color: GOLD_OCHRE,
        weight: p.tiny ? 1.4 : 0.95,
        opacity: 0.52,
        taper: "both",
      }) +
      `<path d="${keyhole}" fill="${CORE}"/>` +
      `<path d="${keyBladeWarm}" fill="${GOLD_BRIGHT}" opacity="0.45"/>` +
      p.line(keyhole, { color: "#FFFFFF", weight: p.tiny ? 1.4 : 0.95, opacity: 0.96 });

    return (
      masonry + frame + doorRim + sealChannel + innerPlate + lockingBars + seals + hardware + hub
    );
  },
  // Composed afresh for the standard 160×240 box: the painting does not use the wide `box` above.
  reference: (k) => {
    const [cx, cy] = [80, 114];
    const [vx, vw] = [k.view.x, k.view.w];
    const stone = k.tone(k.local.stone);
    const gold = k.tone(k.local.gold);
    const brass = k.tone(k.local.brass);
    // Cold blue-grey iron: it keeps its own colour in the light and sinks to the wine dark in shadow.
    const iron = {
      glint: k.mix(k.local.ice, "#FFFFFF", 0.35),
      lit: k.mix(k.local.slate, k.local.ice, 0.5),
      mid: k.mix(k.mix(k.local.slate, k.local.deepWater, 0.25), k.suit.mid, 0.14),
      shadow: k.mix(k.mix(k.local.slate, k.local.indigo, 0.2), k.suit.dark, 0.62),
      deep: k.mix(k.local.ink, k.suit.deep, 0.6),
    };
    const wall = {
      lit: k.mix(stone.mid, k.suit.mid, 0.7),
      mid: k.mix(stone.shadow, k.suit.dark, 0.55),
      deep: k.mix(stone.deep, k.suit.deep, 0.7),
    };
    // The door is drawn at full size round (cx, cy) and set into the wall a little smaller.
    const set = (svg: string) =>
      `<g transform="translate(${cx} ${cy}) scale(0.84) translate(${-cx} ${-cy})">${svg}</g>`;
    const ring = (r0: number, r1: number) => circle(cx, cy, r1) + circle(cx, cy, r0);
    const band = (r0: number, r1: number, paint: string) =>
      `<path d="${ring(r0, r1)}" fill-rule="evenodd" fill="${paint}"/>`;
    // Light from the upper left: the first stop is the face that looks at it.
    const across = (r: number, stops: Parameters<typeof k.lin>[2]) =>
      k.lin([cx - r * 0.7, cy - r * 0.72], [cx + r * 0.7, cy + r * 0.72], stops);

    // Courses of wall stone, every block a little lighter or darker than its neighbours.
    let blocks = "";
    for (let row = 0; row < 12; row++) {
      let x = vx - k.rnd() * 24;
      while (x < vx + vw) {
        const w = 30 + k.rnd() * 22;
        blocks += `<rect x="${f1(x + 1.2)}" y="${f1(row * 20.4 - 4)}" width="${f1(w - 2.4)}" height="18" rx="3" fill="${k.rnd() < 0.5 ? k.mix(stone.mid, k.suit.bright, 0.5) : k.suit.deep}" opacity="${f1(0.14 + k.rnd() * 0.22)}"/>`;
        x += w;
      }
    }
    const wallAll = `M${vx} 0H${vx + vw}V204H${vx}Z`;
    const floor = `M${vx} 204H${vx + vw}V240H${vx}Z`;
    const ledge = `M${vx} 199H${vx + vw}V204.6H${vx}Z`;

    // Ten sigil plates set into the door, one for each sigil the vault asks for.
    const plates = Array.from({ length: 10 }, (_, i) => {
      const a = i * 36 + 18;
      const z = lozengePts(cx, cy, 49.5, a, 10.4, 6.8);
      const face = lozengePts(cx, cy, 49.5, a, 6.4, 4.1);
      return {
        ...z,
        d: polyPath([z.o, z.r, z.i, z.l]),
        face: polyPath([face.o, face.r, face.i, face.l]),
      };
    });
    const plateShapes = plates.map((z) => z.d).join("");
    const studs = Array.from({ length: 16 }, (_, i) => polar(cx, cy, 67.5, i * 22.5 + 11.25));
    const studDots = studs.map(([x, y]) => circle(x, y, 3)).join("");
    const keyhole = `${circle(cx, cy - 3.4, 4.8)}M${cx - 2.6} ${cy - 1}L${cx - 4.2} ${cy + 10}H${cx + 4.2}L${cx + 2.6} ${cy - 1}Z`;
    const hub = circle(cx, cy, 18.5);
    const door = circle(cx, cy, 74.5);
    // Two strap hinges on the right, a bolt and its keeper on the left.
    const hinge = (y: number) => ({
      y,
      strap: `M${cx + 44} ${y - 7.2}H${cx + 86}V${y + 7.2}H${cx + 44}Q${cx + 38} ${y} ${cx + 44} ${y - 7.2}Z`,
      barrel: `M${cx + 82} ${y - 9.5}Q${cx + 82} ${y - 13.5} ${cx + 87} ${y - 13.5}Q${cx + 92} ${y - 13.5} ${cx + 92} ${y - 9.5}V${y + 9.5}Q${cx + 92} ${y + 13.5} ${cx + 87} ${y + 13.5}Q${cx + 82} ${y + 13.5} ${cx + 82} ${y + 9.5}Z`,
      pins: circle(cx + 54, y, 2.4) + circle(cx + 70, y, 2.4),
    });
    const hinges = [hinge(cy - 37), hinge(cy + 37)];
    const bolt = `M${cx - 92} ${cy - 4.6}H${cx - 60}V${cy + 4.6}H${cx - 92}Z`;
    const keeper = `M${cx - 74} ${cy - 8}H${cx - 64}V${cy + 8}H${cx - 74}Z`;
    // The gap round the door, where the light gets out: it pours from the lower right and only
    // glints here and there higher up. Angles run clockwise from the top.
    const gap = (a0: number, a1: number) => arc(cx, cy, 76.6, a0, a1);
    const glints = gap(286, 322) + gap(338, 352) + gap(14, 40) + gap(92, 106) + gap(262, 274);

    const picture =
      `<rect x="${vx}" y="0" width="${vw}" height="240" fill="${k.lin(
        [0, 0],
        [0, 240],
        [
          [0, wall.deep],
          [0.5, wall.lit],
          [1, wall.mid],
        ],
      )}"/>` +
      blocks +
      // Warm light on the stone: a little all round the door, most of it below.
      k.glow(cx, cy, 100, k.local.flameEdge, 0.2) +
      k.glow(cx + 14, cy + 60, 60, k.local.flame, 0.42) +
      k.fill(
        floor,
        k.lin(
          [0, 204],
          [0, 240],
          [
            [0, wall.lit],
            [1, wall.deep],
          ],
        ),
      ) +
      // A stone ledge under the door, lit along its top where the light spills out.
      k.fill(
        ledge,
        k.lin(
          [vx, 0],
          [vx + vw, 0],
          [
            [0, wall.mid],
            [0.3, k.mix(stone.lit, k.suit.mid, 0.35)],
            [0.5, k.mix(stone.glint, k.local.flame, 0.55)],
            [0.72, k.mix(stone.lit, k.suit.mid, 0.35)],
            [1, wall.mid],
          ],
        ),
      ) +
      k.soft(k.fill(`M${vx} 204.6H${vx + vw}V208.5H${vx}Z`, k.suit.deep, 0.8), 1.1) +
      `<ellipse cx="${cx + 16}" cy="214" rx="78" ry="12" style="mix-blend-mode:screen" fill="${k.rad(
        [cx + 16, 214],
        78,
        [
          [0, k.local.flame, 0.7],
          [0.5, k.local.flameEdge, 0.32],
          [1, k.local.flameEdge, 0],
        ],
      )}"/>` +
      // The light that gets out fans down the wall and across the floor.
      k.soft(
        `<path d="M92 176L136 160L172 240H34Z" style="mix-blend-mode:screen" fill="${k.lin(
          [110, 168],
          [104, 240],
          [
            [0, k.local.flame, 0.5],
            [0.5, k.local.flameEdge, 0.3],
            [1, k.local.flameEdge, 0],
          ],
        )}"/>`,
        5,
      ) +
      set(
        // The iron collar set in the stone, and the lit gap inside it.
        band(
          0,
          85,
          across(85, [
            [0, iron.lit],
            [0.4, iron.mid],
            [1, iron.deep],
          ]),
        ) +
          band(0, 78.6, iron.deep) +
          k.soft(k.line(gap(100, 226), k.local.flameEdge, 11, 0.9), 3) +
          k.line(gap(104, 224), k.mix(k.local.flameEdge, k.local.ember, 0.3), 2.8) +
          k.line(gap(116, 208), k.local.flame, 5) +
          k.line(gap(130, 190), k.local.flameCore, 2.6) +
          k.line(glints, k.mix(k.local.ember, k.suit.mid, 0.3), 1.6, 0.55) +
          // The door: an outer band, a sunk channel for the plates, and a domed middle.
          k.fill(
            door,
            across(74.5, [
              [0, iron.glint],
              [0.22, iron.lit],
              [0.6, iron.mid],
              [1, iron.shadow],
            ]),
          ) +
          band(
            0,
            60,
            across(60, [
              [0, iron.deep],
              [0.3, iron.shadow],
              [0.75, iron.mid],
              [1, iron.lit],
            ]),
          ) +
          band(
            0,
            58,
            across(58, [
              [0, iron.shadow],
              [0.45, k.mix(iron.mid, iron.shadow, 0.5)],
              [1, iron.mid],
            ]),
          ) +
          band(
            0,
            39,
            across(39, [
              [0, iron.lit],
              [0.4, iron.mid],
              [1, iron.deep],
            ]),
          ) +
          k.fill(
            circle(cx, cy, 37),
            k.rad(
              [cx, cy],
              37,
              [
                [0, iron.glint],
                [0.35, iron.lit],
                [0.75, iron.mid],
                [1, iron.shadow],
              ],
              [cx - 13, cy - 15],
            ),
          ) +
          // The wall's own red comes back off the lower right of the iron, away from the cold light.
          k.clip(door, k.glow(cx + 46, cy + 50, 58, k.suit.bright, 0.5)) +
          // Warm light from below creeps up the bottom of the outer band.
          k.clip(door, k.glow(cx + 30, cy + 70, 36, k.local.flame, 0.5)) +
          // Hinges and bolt.
          hinges
            .map(
              (h) =>
                // Every piece of ironwork throws its shadow the same way: down and to the right.
                `<g transform="translate(2.6 3.8)">${k.soft(k.fill(h.strap + h.barrel, iron.deep, 0.8), 1.3)}</g>` +
                k.fill(
                  h.strap,
                  k.lin(
                    [0, h.y - 7.5],
                    [0, h.y + 7.5],
                    [
                      [0, iron.lit],
                      [0.5, iron.mid],
                      [1, iron.shadow],
                    ],
                  ),
                ) +
                k.fill(
                  h.barrel,
                  k.lin(
                    [cx + 82, 0],
                    [cx + 91, 0],
                    [
                      [0, iron.mid],
                      [0.35, iron.glint],
                      [1, iron.deep],
                    ],
                  ),
                ) +
                k.fill(h.pins, gold.lit),
            )
            .join("") +
          k.fill(
            bolt,
            k.lin(
              [0, cy - 5],
              [0, cy + 5],
              [
                [0, iron.glint],
                [0.5, iron.mid],
                [1, iron.deep],
              ],
            ),
          ) +
          k.fill(
            keeper,
            k.lin(
              [0, cy - 8],
              [0, cy + 8],
              [
                [0, brass.lit],
                [1, brass.shadow],
              ],
            ),
          ) +
          // Gold studs round the rim: domes, each with its shadow and its light.
          k.soft(k.fill(studDots, iron.deep, 0.75), 1) +
          studs
            .map(
              ([x, y]) =>
                k.fill(circle(x, y, 3), brass.mid) +
                k.fill(circle(x - 0.5, y - 0.6, 2.2), gold.lit) +
                k.fill(circle(x - 1, y - 1.1, 0.9), gold.glint),
            )
            .join("") +
          // The plates: each sits in a dark seat, a gold rim round a paler face.
          // The plates: no outline, only the shadow each throws on the iron, down and to the right.
          `<g transform="translate(1.4 1.9)">${k.soft(k.fill(plateShapes, iron.deep, 0.85), 0.9)}</g>` +
          plates
            .map(
              (z) =>
                // Two facets along the plate's ridge: the one that looks up and left is lit.
                k.fill(z.d, k.mix(brass.lit, brass.mid, 0.55)) +
                k.fill(
                  polyPath([z.o, z.l[0] + z.l[1] < z.r[0] + z.r[1] ? z.l : z.r, z.i]),
                  k.mix(gold.lit, gold.glint, 0.35),
                ),
            )
            .join("") +
          // The lock: a gold boss, and the keyhole the light pours through.
          k.soft(k.fill(circle(cx + 1.5, cy + 2, 20), iron.deep, 0.75), 1.6) +
          k.fill(hub, k.ball(gold, [cx, cy], 18.5)) +
          band(13.5, 15.6, brass.shadow) +
          k.glow(cx, cy + 1, 30, k.local.flame, 0.7) +
          k.soft(k.fill(keyhole, k.local.flameEdge), 1.8) +
          k.fill(
            keyhole,
            k.rad([cx, cy], 12, [
              [0, "#FFFFFF"],
              [0.6, k.local.flameCore],
              [1, k.local.flame],
            ]),
          ),
      );

    return {
      picture,
      focus: [18, 214],
      salience:
        set(
          k.focus(cx, cy, 30, 30) +
            k.mark(plateShapes, 0.85, 1.6) +
            k.mark(studDots, 0.85, 1.2) +
            `<circle cx="${cx}" cy="${cy}" r="76.6" fill="none" stroke="#fff" stroke-width="12" opacity="0.78"/>` +
            k.mark(hinges.map((h) => h.strap + h.barrel).join("") + bolt + keeper, 0.6, 1),
        ) + k.mark(ledge, 0.45),
      direction:
        k.dir(wallAll, 2, 0.8) +
        k.dir(floor, 2) +
        k.dir(ledge, 0) +
        set(
          k.around(cx, cy, 85, 85, 0.75) +
            k.dir(circle(cx, cy, 37), -42) +
            k.dir(hinges.map((h) => h.strap).join("") + bolt, 0) +
            k.dir(hinges.map((h) => h.barrel).join(""), 90),
        ),
      crisp: set(k.mark(keyhole) + k.mark(plateShapes) + k.mark(hub)),
    };
  },
};
