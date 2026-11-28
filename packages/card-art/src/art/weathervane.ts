import { arc, circle, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const DARK = "#0B0910";
const ROOF_DARK = "#050408";
const n = (v: number) => Math.round(v * 10) / 10;

/** Smooth circular arc path centered on the pivot (degrees, 0 = up, clockwise). */
const swingLine = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const pts: string[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const rad = ((a0 + (a1 - a0) * (i / steps)) * Math.PI) / 180;
    pts.push(`${n(cx + r * Math.sin(rad))} ${n(cy - r * Math.cos(rad))}`);
  }
  return `M${pts.join("L")}`;
};

/** Weathervane: a forged vane on a dark rooftop ridge, caught mid-swing as the wind turns it clean around. Reverse a face-up card. */
export const weathervane: ArtPiece = {
  focus: [30, 188],
  draw: (p) => {
    const cx = 80;
    const ay = 92;
    const crossY = 140;
    const roofY = 172;
    const haloW = p.weight("k") + 3;

    const metalDeep = p.mix(p.body, DARK, 0.42);
    const metalMid = p.mix(p.body, p.accent, 0.58);
    const roofSlate = p.mix(p.body, ROOF_DARK, 0.45);

    const roof = `M-16 226L${cx} ${roofY}L176 226V250H-16Z`;
    const roofLeft = `M-16 226L${cx} ${roofY}V250H-16Z`;
    const roofRight = `M${cx} ${roofY}L176 226V250H${cx}Z`;
    const roofLine = `M-16 226L${cx} ${roofY}L176 226`;
    let shingles = "";
    for (let row = 0; row < 2; row++) {
      const y = roofY + 14 + row * 13;
      const half = (y - roofY) * 1.72;
      const offset = (row % 2) * 8;
      const xMin = Math.max(-14, cx - half + 2);
      const xMax = Math.min(174, cx + half - 14);
      for (let x = xMin - offset; x < xMax; x += 16) {
        if (x >= xMin - 2 && x + 16 <= xMax + 14) shingles += `M${n(x)} ${n(y)}q8 4.6 16 0`;
      }
    }
    const ridgeCap = `M${cx - 9.5} ${roofY + 5.5}V${roofY + 1}L${cx} ${roofY - 4}L${cx + 9.5} ${roofY + 1}V${roofY + 5.5}L${cx} ${roofY + 0.5}Z`;

    const mast = `M${cx} ${roofY}V66`;
    const orb = circle(cx, 65, 4.2);
    const orbGlint = arc(cx, 65, 2.5, -135, -35);
    const finial = `M${cx} 60.8L${cx - 3.2} 55.6L${cx} 50.5L${cx + 3.2} 55.6Z`;

    const crossBar = `M${cx - 40} ${crossY}H${cx + 40}`;
    const crossTipL = `M${cx - 48} ${crossY}l7.5 -5.8l7.5 5.8l-7.5 5.8Z`;
    const crossTipR = `M${cx + 48} ${crossY}l-7.5 -5.8l-7.5 5.8l7.5 5.8Z`;
    const crossTips = crossTipL + crossTipR;
    const crossTipsInner =
      `M${cx - 43.5} ${crossY}l3 -2.3l3 2.3l-3 2.3Z` +
      `M${cx + 43.5} ${crossY}l-3 -2.3l-3 2.3l3 2.3Z`;
    const crossCollar = circle(cx, crossY, 4.2);

    // Small storm bell hanging under the cardinal cross with a lightened shoulder so it reads clearly at 150px.
    const bx = cx + 14;
    const bellLoop = circle(bx, crossY + 2.8, 1.5);
    const bellBody =
      `M${bx - 4.4} ${crossY + 13.5}` +
      `C${bx - 4.2} ${crossY + 8.4} ${bx - 2.8} ${crossY + 4.4} ${bx} ${crossY + 4.4}` +
      `C${bx + 2.8} ${crossY + 4.4} ${bx + 4.2} ${crossY + 8.4} ${bx + 4.4} ${crossY + 13.5}` +
      `L${bx + 6} ${crossY + 15.6}H${bx - 6}Z`;
    const bellLip = `M${bx - 5.8} ${crossY + 15.6}Q${bx} ${crossY + 17.6} ${bx + 5.8} ${crossY + 15.6}`;
    const bellGlint = `M${bx - 2.6} ${crossY + 12.8}C${bx - 2.5} ${crossY + 9.0} ${bx - 1.7} ${crossY + 6.4} ${bx - 0.3} ${crossY + 5.6}`;
    const bellClapper = circle(bx, crossY + 17.2, 1.25);
    const bellStroke = n((p.weight("m") + p.weight("f")) * 0.5);
    const stormBell = p.tiny
      ? ""
      : `<g transform="rotate(-6 ${bx} ${crossY + 1.5})">` +
        p.line(bellLoop + bellBody, { color: DARK, weight: bellStroke + 2.0, pressed: false }) +
        p.f(bellLoop) +
        p.dark(bellBody, metalDeep) +
        p.pencil(bellBody, {
          color: p.accent,
          pressure: 0.7,
          angle: 84,
          over: {
            color: p.light,
            pressure: 0.58,
            angle: 80,
            fade: { from: [bx - 4, crossY + 9], to: [bx + 2, crossY + 11] },
          },
        }) +
        p.line(bellBody, { weight: bellStroke, opacity: 0.9 }) +
        p.line(bellLip, { weight: "f", opacity: 0.78 }) +
        p.line(bellGlint, { color: p.light, weight: 1.4, opacity: 0.94, taper: "both" }) +
        p.pencil(bellClapper, { color: p.light, pressure: 0.94 }) +
        p.f(bellClapper) +
        `</g>`;

    // Vane geometry centered on pivot (0, 0), pointing right (+x); angle 0 runs along its length.
    const shaft = "M-26 -2.2L42 -1.6V1.6L-26 2.2Z";
    const banner = "M-60 -13C-48 -11 -35 -9 -22 -8.5V8.5C-35 9 -48 11 -60 13L-48 0Z";
    const bannerTopSheen = "M-58 -12.5C-47 -10.7 -35 -8.9 -22.5 -8.3V0H-48Z";
    const bannerLines = "M-49 -6.5L-26 -4.5M-49 6.5L-26 4.5";
    const bannerCutout = "M-38 0l4 -3.2l4 3.2l-4 3.2Z";
    const head = "M64 0L34 -14Q41 -5 41 0Q41 5 34 14Z";
    const headTop = "M64 0L34 -14Q41 -5 41 0Z";
    const headBot = "M64 0L41 0Q41 5 34 14Z";
    const headSpine = "M41 0H60";
    const hub = circle(0, 0, 6);
    const hubGlint = arc(0, 0, 3.8, -138, -42);
    const hubCore = circle(0, 0, 2.4);

    const ghostOutline =
      "M62 0L34 -13.5Q40 -4.5 40 -1.6L-22 -2.1V-8.3C-35 -8.8 -48 -10.8 -59 -12.8L-47.5 0L-59 12.8C-48 10.8 -35 8.8 -22 8.3V2.1L40 1.6Q40 4.5 34 13.5Z";
    const ghost = p.tiny
      ? ""
      : `<g transform="translate(${cx} ${ay}) rotate(-146) scale(0.92)">` +
        p.pencil(ghostOutline, { color: p.light, pressure: 0.14, angle: 4 }) +
        p.line(ghostOutline, { color: p.light, weight: "f", opacity: 0.4 }) +
        `</g>`;

    // Wind & swing crescent: one firm tapered main arc that reads clearly at 150px, a faint
    // shorter wake fading out midway (never a rigid double hoop), and light curved wind strokes.
    const arcR = 59;
    const windAndSwing = p.tiny
      ? p.line(swingLine(cx, ay, arcR, -52, 66), { color: p.accent, weight: 5.4, opacity: 0.84 }) +
        p.line(swingLine(cx, ay, arcR + 0.8, -8, 64), {
          color: p.light,
          weight: 2.5,
          opacity: 0.94,
        })
      : // Faint short wake that fades midway rather than matching the main arc.
        p.line(swingLine(cx, ay, arcR - 3.0, -54, 14), {
          color: p.accent,
          weight: 1.25,
          opacity: 0.32,
          taper: "both",
        }) +
        // One confident main swing arc growing brighter toward the arrow tip, breaking softly near ends.
        p.line(swingLine(cx, ay, arcR, -50, 66), {
          color: p.accent,
          weight: p.size === "medium" ? 3.1 : 2.6,
          opacity: 0.88,
          taper: "both",
          restate: true,
        }) +
        p.line(swingLine(cx, ay, arcR + 0.8, 8, 65), {
          color: p.light,
          weight: p.size === "medium" ? 1.85 : 1.6,
          opacity: 0.92,
          taper: "both",
        }) +
        // Longer, more legible light tapered wind strokes across open sky, clear of the storm bell.
        p.line("M6 48C32 38 58 35 88 39", {
          color: p.light,
          weight: p.size === "medium" ? 1.35 : 1.1,
          opacity: 0.56,
          taper: "both",
        }) +
        p.line("M12 118C38 111 60 112 86 106", {
          color: p.light,
          weight: p.size === "medium" ? 1.2 : 1.0,
          opacity: 0.46,
          taper: "both",
        }) +
        p.line("M10 154C30 148 48 147 68 144", {
          color: p.light,
          weight: p.size === "medium" ? 1.15 : 0.95,
          opacity: 0.42,
          taper: "both",
        });

    // Focal arrow in two-pencil metal with strokes running along its length.
    const arrow =
      `<g transform="translate(${cx} ${ay}) rotate(-12)">` +
      p.line(banner + shaft + head, { color: DARK, weight: haloW, pressed: false }) +
      p.dark(banner, metalDeep) +
      p.pencil(banner, {
        color: p.accent,
        pressure: 0.68,
        angle: 2,
        over: {
          color: metalDeep,
          pressure: 0.56,
          angle: 8,
          fade: { from: [-40, 12], to: [-40, -3] },
        },
      }) +
      p.pencil(bannerTopSheen, { color: p.light, pressure: 0.44, angle: -2, within: banner }) +
      p.f(bannerLines) +
      (p.tiny ? "" : p.dark(bannerCutout) + p.f(bannerCutout)) +
      p.k(banner) +
      p.dark(shaft, metalDeep) +
      p.pencil(shaft, {
        color: p.accent,
        pressure: 0.64,
        angle: 0,
        over: { color: p.light, pressure: 0.42, angle: 0, fade: { top: 2.2 } },
      }) +
      p.k(shaft) +
      // Burnished arrowhead: the single brightest focal accent.
      p.dark(head, metalDeep) +
      p.pencil(headTop, {
        color: p.light,
        pressure: 0.98,
        angle: -6,
        over: {
          color: "#FFFFFF",
          pressure: 0.54,
          angle: -3,
          fade: { from: [64, 0], to: [38, -10] },
        },
      }) +
      p.pencil(headBot, {
        color: p.accent,
        pressure: 0.88,
        angle: 6,
        over: {
          color: metalDeep,
          pressure: 0.46,
          angle: 14,
          fade: { from: [38, 13], to: [56, 2] },
        },
      }) +
      p.f(headSpine) +
      p.k(head) +
      p.line(hub, { color: DARK, weight: p.weight("k") + 1.6, pressed: false }) +
      p.dark(hub, metalDeep) +
      p.pencil(hub, {
        color: p.accent,
        pressure: 0.78,
        angle: 2,
        over: {
          color: metalDeep,
          pressure: 0.45,
          angle: 12,
          fade: { from: [4, 4], to: [-3, -3] },
        },
      }) +
      (p.tiny
        ? ""
        : p.line(hubGlint, { color: p.light, weight: 1.0, opacity: 0.85, taper: "both" })) +
      p.k(hub) +
      p.pencil(hubCore, { color: p.light, pressure: 1 }) +
      `</g>`;

    return (
      // Unevenly scumbled sky kept quiet around the crescent so the swing arc pops cleanly.
      p.scumble(36, 56, 32, 22, { color: p.accent, pressure: 0.16, angle: -20 }) +
      p.scumble(122, 68, 32, 22, { color: p.accent, pressure: 0.18, angle: -12 }) +
      p.scumble(62, 128, 38, 22, { color: p.accent, pressure: 0.13, angle: -6 }) +
      p.scumble(cx, roofY - 12, 56, 16, { color: p.accent, pressure: 0.26, angle: 2 }) +
      p.stars(
        starField([
          [18, 28, 1.2],
          [32, 36, 0.9],
          [128, 34, 1],
          [18, 146, 1.1],
          [142, 148, 1.2],
          [26, 166, 0.9],
          [134, 166, 0.9],
        ]) + star4(142, 26, 2.6, 0.22),
      ) +
      // Focused glow behind the burnished arrowhead.
      p.scumble(122, 81, 20, 14, { color: p.accent, pressure: 0.24, angle: -12 }) +
      p.glow(128, 79, p.tiny ? 36 : 24, p.tiny ? 0.62 : 0.48, p.accent) +
      ghost +
      windAndSwing +
      // Gable roof with pitched slope strokes and shingle arcs.
      p.dark(roof, ROOF_DARK) +
      p.pencil(roofLeft, { color: roofSlate, pressure: 0.26, angle: -30, fade: { top: 28 } }) +
      p.pencil(roofRight, { color: roofSlate, pressure: 0.18, angle: 30, fade: { top: 24 } }) +
      (p.tiny ? "" : p.line(shingles, { color: p.accent, weight: "f", opacity: 0.34 })) +
      p.k(roofLine) +
      // Forged mast, ridge cap, cardinal cross (crisp two-tone diamond ends), storm bell, orb, finial.
      p.line(mast, { color: DARK, weight: haloW, pressed: false }) +
      p.line(mast, { color: p.accent, weight: p.weight("k") + 0.7, opacity: 0.85 }) +
      p.line(`M${cx - 0.6} ${roofY - 1}V67`, { color: p.ink, weight: p.weight("m") }) +
      p.dark(ridgeCap, metalDeep) +
      p.pencil(ridgeCap, {
        color: metalMid,
        pressure: 0.72,
        angle: 0,
        over: { color: p.light, pressure: 0.34, angle: -6, fade: { top: 3.5 } },
      }) +
      p.m(ridgeCap) +
      p.line(crossBar, { color: DARK, weight: p.weight("k") + 3.4, pressed: false }) +
      p.line(crossBar, { color: p.accent, weight: p.weight("k") + 1.0, opacity: 0.86 }) +
      p.line(`M${cx - 40} ${crossY - 0.5}H${cx + 40}`, {
        color: p.ink,
        weight: p.tiny ? p.weight("m") : p.weight("m") * 0.9,
      }) +
      // Clean high-contrast cross-arm diamonds with simple two-tone fill + crisp outline.
      p.line(crossTips, { color: DARK, weight: p.tiny ? 3.2 : 2.6, pressed: false }) +
      p.dark(crossTips, metalDeep) +
      p.pencil(crossTipL, { color: p.ink, pressure: 0.94, angle: 0 }) +
      p.pencil(crossTipR, { color: p.ink, pressure: 0.94, angle: 0 }) +
      (p.tiny ? "" : p.pencil(crossTipsInner, { color: p.accent, pressure: 0.96, angle: 0 })) +
      p.m(crossTips) +
      p.dark(crossCollar, metalDeep) +
      p.pencil(crossCollar, { color: metalMid, pressure: 0.68, angle: 0 }) +
      p.m(crossCollar) +
      stormBell +
      p.dark(orb, metalDeep) +
      p.pencil(orb, { color: metalMid, pressure: 0.72, angle: 88 }) +
      (p.tiny
        ? ""
        : p.line(orbGlint, { color: p.light, weight: 0.9, opacity: 0.85, taper: "both" })) +
      p.k(orb) +
      p.dark(finial, metalDeep) +
      p.pencil(finial, {
        color: p.accent,
        pressure: 0.86,
        angle: 88,
        over: {
          color: p.light,
          pressure: 0.45,
          angle: 84,
          fade: { from: [cx - 3, 55], to: [cx + 2, 56] },
        },
      }) +
      p.m(finial) +
      arrow
    );
  },
  reference: (k) => {
    const cx = 80;
    const ay = 78;
    const crossY = 119;
    const roofY = 158;
    const vx0 = k.view.x;
    const vx1 = k.view.x + k.view.w;

    // Local materials: rich hammered copper, organic verdigris green patina, gleaming brass bell, blue-grey slate roof.
    const copper = k.tone(k.local.copper);
    const patina = k.tone("#53A68E");
    const brass = k.tone(k.local.gold);
    const slate = k.tone(k.mix(k.local.slate, "#4B6988", 0.44));
    const isEmber = k.scheme.pattern === "ember";
    const cloudRim = isEmber ? "#FFEBB8" : k.mix(k.local.flame, k.local.flameCore, 0.36);
    const cloudMid = isEmber
      ? k.mix(k.suit.bright, k.local.flame, 0.28)
      : k.mix(k.suit.bright, k.local.rose, 0.22);

    // Gable blue-grey slate roof clearly visible at 107px and 140px.
    const roof = `M${vx0 - 4} 228L${cx} ${roofY}L${vx1 + 4} 228V244H${vx0 - 4}Z`;
    const roofLeft = `M${vx0 - 4} 228L${cx} ${roofY}V244H${vx0 - 4}Z`;
    const roofRight = `M${cx} ${roofY}L${vx1 + 4} 228V244H${cx}Z`;
    const roofLine = `M${vx0 - 4} 228L${cx} ${roofY}L${vx1 + 4} 228`;
    const ridgeCap = `M${cx - 12} ${roofY + 6.5}V${roofY + 1}L${cx} ${roofY - 5}L${cx + 12} ${roofY + 1}V${roofY + 6.5}L${cx} ${roofY + 0.5}Z`;

    // Tactile staggered blue-grey slate tile courses along both slopes.
    let tilePatches = "";
    for (let row = 0; row < 5; row++) {
      const yOff = 10 + row * 12;
      for (const side of [-1, 1] as const) {
        for (let col = 0; col < 7; col++) {
          const dist = 7 + col * 16 + (row % 2) * 7 + (k.rnd() - 0.5) * 3.5;
          const x = cx + side * dist;
          const y = roofY + dist * 0.56 + yOff;
          const w = 12 + k.rnd() * 4.5;
          const h = 7.5 + k.rnd() * 2;
          const ang = side * 29;
          const colTone =
            side < 0
              ? k.rnd() < 0.55
                ? slate.lit
                : slate.mid
              : k.rnd() < 0.45
                ? slate.mid
                : slate.deep;
          tilePatches += `<rect x="${n(x - w / 2)}" y="${n(y - h / 2)}" width="${n(w)}" height="${n(h)}" rx="1.6" transform="rotate(${ang} ${n(x)} ${n(y)})" fill="${colTone}" opacity="${n(0.32 + k.rnd() * 0.36)}"/>`;
        }
      }
    }

    // Wind-blown cloud banks: dark stormy deck behind arrow & bell, bright lit-from-below cloud edge low & sweeping past the roof flanks.
    const cloudUpper = `M${vx0 - 6} 58C14 48 52 38 92 42C126 46 154 32 182 38L${vx1 + 6} 34V104C150 110 110 106 72 112C32 118 2 110 ${vx0 - 6} 114Z`;
    const cloudLowBank = `M${vx0 - 6} 142C14 134 44 136 74 142C108 148 148 134 ${vx1 + 6} 138V172C164 176 122 174 82 178C38 182 10 172 ${vx0 - 6} 178Z`;
    const cloudLitUnderLeft = "M-24 152C8 144 36 146 66 150";
    const cloudLitUnderRight = "M128 148C152 142 176 144 202 138";
    const cloudLitTopEdge = "M-18 52C16 44 46 44 76 40";

    // Sturdy rooftop finial, mast, cardinal cross, and LARGE gleaming brass bell (clear focal accent!).
    const mast = `M${cx} ${roofY}V50`;
    const orb = circle(cx, 50, 5.2);
    const finial = `M${cx} 45L${cx - 4.4} 38.5L${cx} 32L${cx + 4.4} 38.5Z`;
    const crossBar = `M${cx - 40} ${crossY}H${cx + 42}`;
    const crossTipL = `M${cx - 48} ${crossY}l8 -5.8l8 5.8l-8 5.8Z`;
    const crossTipR = `M${cx + 50} ${crossY}l-8 -5.8l-8 5.8l8 5.8Z`;
    const crossCollar = circle(cx, crossY, 4.6);

    // Enlarged (~2x) sculpted brass storm bell hanging from the right cross-arm against darker cloud so it blazes at 107px!
    const bx = cx + 24;
    const bellBy = crossY + 2;
    const bellBody =
      `M${bx - 9.2} ${bellBy + 20.5}` +
      `C${bx - 8.6} ${bellBy + 11.0} ${bx - 5.4} ${bellBy + 4.2} ${bx} ${bellBy + 4.2}` +
      `C${bx + 5.4} ${bellBy + 4.2} ${bx + 8.6} ${bellBy + 11.0} ${bx + 9.2} ${bellBy + 20.5}` +
      `L${bx + 12.6} ${bellBy + 25.0}H${bx - 12.6}Z`;
    const bellShoulder =
      `M${bx - 6.8} ${bellBy + 19.2}C${bx - 6.0} ${bellBy + 11.5} ${bx - 3.6} ${bellBy + 6.4} ${bx - 0.4} ${bellBy + 5.6}` +
      `C${bx - 1.2} ${bellBy + 11.6} ${bx - 2.4} ${bellBy + 16.5} ${bx - 3.6} ${bellBy + 20.2}Z`;
    const bellMouth = `M${bx - 12.0} ${bellBy + 25.0}A12.0 3.2 0 0 0 ${bx + 12.0} ${bellBy + 25.0}A12.0 3.2 0 0 0 ${bx - 12.0} ${bellBy + 25.0}Z`;
    const bellClapper = circle(bx - 1.4, bellBy + 28.0, 3.0);
    const bellWrap = (svg: string) => `<g transform="rotate(-11 ${bx} ${crossY + 1})">${svg}</g>`;

    // ONE bold, fat, continuous hammered-copper weathervane arrow silhouette (seamless tail -> thick shaft -> wide sculpted arrowhead).
    const arrowFull =
      "M-68 -19C-50 -15 -34 -11 -18 -8.2L-18 -5.4L34 -4.6L28 -20L70 0L28 20L34 4.6L-18 5.4L-18 8.2C-34 11 -50 15 -68 19L-52 0Z";
    const arrowLitTop = "M-68 -19C-50 -15 -34 -11 -18 -8.2L-18 -5.4L34 -4.6L28 -20L70 0L-52 0Z";
    const arrowPatinaSoft =
      "M-56 -11C-44 -9 -32 -7.2 -20 -6.2V-1.2C-33 -1.5 -45 -4.2 -54 -7.5Z" +
      "M-14 -3.2H26V1.8H-14Z" +
      "M35 2.4L54 0.8L31 15.2Z";
    const arrowWrap = (svg: string) =>
      `<g transform="translate(${cx} ${ay}) rotate(-11)">${svg}</g>`;

    const windStreaks =
      "M-16 44C20 34 56 30 96 35" + "M-12 106C22 98 54 99 84 92" + "M108 48C132 44 156 38 182 32";

    const specks = k.fill(
      starField([
        [18, 28, 1.5],
        [138, 26, 1.5],
        [44, 22, 1.3],
        [116, 20, 1.3],
        [-16, 40, 1.4],
        [174, 42, 1.4],
      ]),
      k.light,
    );

    const picture =
      // 1. Stormy suit sky with deep moody storm bank behind the arrow and bell, and warm cloud-underside light lower down near the roof edges.
      k.sky({
        horizon: 152,
        lift: isEmber ? 0.36 : 0.44,
        glow: { at: [80, 148], r: 96, color: k.suit.bright, strength: 0.44 },
      }) +
      k.soft(
        k.fill(
          cloudUpper,
          k.lin(
            [0, 34],
            [0, 114],
            [
              [0, k.suit.deep],
              [0.55, k.suit.dark],
              [1, k.mix(k.suit.dark, k.suit.deep, 0.45)],
            ],
          ),
        ),
        6,
      ) +
      // Deep quiet cloud shadow specifically behind the arrow & hanging brass bell so BOTH pop sharply on Tide & Ember!
      k.soft(
        `<ellipse cx="82" cy="84" rx="82" ry="30" fill="${k.suit.deep}" opacity="${isEmber ? 0.8 : 0.6}"/>` +
          `<ellipse cx="${bx}" cy="${bellBy + 14}" rx="28" ry="20" fill="${k.suit.deep}" opacity="${isEmber ? 0.72 : 0.62}"/>`,
        7,
      ) +
      // Lower wind-blown clouds lit warmly from below, sweeping cleanly clear of the arrowhead & bell!
      k.soft(
        k.fill(
          cloudLowBank,
          k.lin(
            [0, 134],
            [0, 178],
            [
              [0, cloudMid],
              [0.55, cloudRim],
              [1, k.suit.dark],
            ],
          ),
        ),
        5,
      ) +
      k.soft(k.line(cloudLitUnderLeft + cloudLitUnderRight, cloudRim, 7.5, 0.78), 3.2) +
      k.soft(k.line(cloudLitTopEdge, cloudRim, 4.5, 0.45), 2.8) +
      k.line(windStreaks, k.light, 1.5, 0.34) +
      // 2. Blue-grey slate gable roof with staggered painted tile courses.
      k.fill(
        roofLeft,
        k.lin(
          [8, 172],
          [80, 226],
          [
            [0, slate.lit],
            [0.45, slate.mid],
            [1, slate.shadow],
          ],
        ),
      ) +
      k.fill(
        roofRight,
        k.lin(
          [80, 164],
          [160, 226],
          [
            [0, slate.mid],
            [0.52, slate.shadow],
            [1, slate.deep],
          ],
        ),
      ) +
      k.clip(roof, tilePatches) +
      k.line(`M${vx0 - 4} 228L${cx} ${roofY}`, slate.glint, 2.8, 0.86) +
      k.line(`M${cx} ${roofY}L${vx1 + 4} 228`, slate.mid, 2.2, 0.68) +
      // 3. Rooftop finial, ridge cap, mast, and cardinal cross in hammered copper with subtle patina.
      k.fill(ridgeCap, k.shaded(copper, [cx - 10, roofY], [cx + 10, roofY + 5])) +
      k.clip(
        ridgeCap,
        k.fill(`M${cx - 5} ${roofY - 2}H${cx + 4}V${roofY + 6}H${cx - 5}Z`, patina.mid, 0.52),
      ) +
      k.line(mast, copper.deep, 5.4) +
      k.line(`M${cx - 1.0} ${roofY}V50`, copper.lit, 2.6) +
      k.line(`M${cx + 1.1} ${roofY - 12}V94`, patina.mid, 1.4, 0.55) +
      k.line(crossBar, copper.deep, 4.4) +
      k.line(`M${cx - 40} ${crossY - 0.7}H${cx + 42}`, copper.lit, 2.1) +
      k.fill(crossTipL, k.shaded(copper, [cx - 46, crossY - 5], [cx - 34, crossY + 5])) +
      k.fill(crossTipR, k.shaded(copper, [cx + 36, crossY - 5], [cx + 48, crossY + 5])) +
      k.fill(crossCollar, k.ball(patina, [cx, crossY], 4.6)) +
      k.fill(orb, k.ball(copper, [cx, 50], 5.2)) +
      k.fill(finial, k.shaded(copper, [cx - 3, 34], [cx + 4, 45])) +
      // 4. Prominent gleaming brass storm bell with a clear dark-brass hanger stroke from the cross-arm.
      bellWrap(
        k.glow(bx, bellBy + 15, 22, k.local.gold, 0.42) +
          k.line(`M${bx + 1.2} ${crossY - 1}L${bx} ${bellBy + 6}`, "#3B220B", 3.2) +
          k.line(`M${bx + 0.6} ${crossY - 1}L${bx - 0.5} ${bellBy + 6}`, brass.lit, 1.3) +
          k.fill(
            bellBody,
            k.lin(
              [bx - 10, bellBy + 14],
              [bx + 11, bellBy + 16],
              [
                [0, "#FFF6CE"],
                [0.26, brass.lit],
                [0.62, brass.mid],
                [1, brass.deep],
              ],
            ),
          ) +
          k.clip(
            bellBody,
            k.soft(k.fill(bellShoulder, "#FFFCE2", 0.94), 0.7) +
              k.line(
                `M${bx - 9} ${bellBy + 21}Q${bx} ${bellBy + 18} ${bx + 9} ${bellBy + 21}`,
                brass.deep,
                1.8,
                0.52,
              ),
          ) +
          k.fill(bellMouth, k.mix(brass.deep, k.suit.deep, 0.55)) +
          k.line(
            `M${bx - 12.2} ${bellBy + 24.8}Q${bx} ${bellBy + 28.2} ${bx + 12.2} ${bellBy + 24.8}`,
            brass.deep,
            2.2,
            0.9,
          ) +
          k.line(
            `M${bx - 11.4} ${bellBy + 23.4}Q${bx - 2} ${bellBy + 25.4} ${bx + 8.5} ${bellBy + 23.6}`,
            "#FFF4C4",
            1.4,
            0.88,
          ) +
          k.fill(bellClapper, k.ball(brass, [bx - 1.4, bellBy + 28.0], 3.0)),
      ) +
      // 5. ONE bold continuous hammered-copper weathervane arrow: true warm copper body, broken copper highlights, patina only in recesses.
      arrowWrap(
        k.fill(
          arrowFull,
          k.lin(
            [0, -18],
            [0, 18],
            [
              [0, copper.glint],
              [0.3, copper.lit],
              [0.65, copper.mid],
              [1, copper.deep],
            ],
          ),
        ) +
          k.clip(
            arrowFull,
            k.soft(k.fill(arrowLitTop, copper.lit, 0.36), 1.5) +
              // Subtle oxidized green patina tucked into recesses & tail hollow (true copper dominates!).
              k.soft(k.fill(arrowPatinaSoft, patina.mid, 0.56), 1.5) +
              // Shorter hammered-copper highlights across the tail, shaft & arrowhead (no single flat cream stripe!).
              k.line("M-52 -7L-30 -4M8 -2.5L26 -2M40 -3L64 -0.5", "#FFE8B8", 2.0, 0.82) +
              k.fill(circle(0, 0, 6.2), k.ball(copper, [0, 0], 6.2)),
          ),
      );

    return {
      picture,
      salience:
        k.focus(84, 78, 60, 32) +
        k.focus(bx, bellBy + 15, 24, 24, 1) +
        k.mark(mast + crossBar + crossTipL + crossTipR + finial + orb, 0.78, 2.4) +
        k.mark(ridgeCap, 0.68, 2.2) +
        k.mark(roof, 0.48, 2),
      direction:
        k.dir(cloudUpper, -8, 0.75) +
        k.dir(cloudLowBank, -6, 0.75) +
        k.dir(roofLeft, -29) +
        k.dir(roofRight, 29) +
        k.dir(mast, 90) +
        k.dir(crossBar, 0) +
        arrowWrap(k.dir(arrowFull, -11)) +
        bellWrap(k.dir(bellBody, 78)),
      crisp:
        arrowWrap(k.mark(arrowFull, 0.9)) +
        bellWrap(k.mark(bellBody, 1, 0.8)) +
        k.mark(finial) +
        k.mark(roofLine, 0.85, 0.8),
      specks,
    };
  },
};
