import { circle, type Pt, sample, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const f1 = (v: number) => Math.round(v * 10) / 10;
const line = (pts: ReadonlyArray<Pt>) => "M" + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L");
const seg = (ps: ReadonlyArray<Pt>) => ps.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L");

// Warm hazel wood pencils, kept distinct from the suit-coloured crystal glow and gloved grips.
const WOOD_LIT = "#D2B790";
const WOOD_MID = "#947450";
const WOOD_DARK = "#453121";
const EARTH_DARK = "#060409";

/**
 * Dowsing Rod: a bold, bowed forked hazel rod held from above by suit-gloved hands and draped
 * cuffs, its sturdy flexed stem dipping over unbroken earth toward an uneven glowing crystal
 * cluster buried beneath three calm suit-tinted strata. Search your deck for a tagged card.
 */
export const dowsingRod: ArtPiece = {
  focus: [2, 196],
  draw: (p) => {
    // -----------------------------------------------------------------------
    // 1. Hero forked hazel rod: sturdy organic wood holding its width and warm
    //    wood tone all the way down to a bowed dipping tip at (81.5, 134.5).
    // -----------------------------------------------------------------------
    const leftOuter = sample(
      [
        [30, 54],
        [46, 66],
        [62, 81],
        [73.2, 96],
        [77.6, 110],
        [78.6, 122],
        [78.4, 133.5],
      ],
      5,
    );
    const rightOuter = sample(
      [
        [84.6, 133.8],
        [86.8, 122],
        [87.8, 109],
        [86.6, 95],
        [98, 80],
        [114, 65],
        [130, 53],
      ],
      5,
    );
    const innerFork = sample(
      [
        [123.5, 45],
        [107, 57],
        [92.5, 71],
        [83.5, 83],
        [80, 86],
        [76.5, 83],
        [67.5, 71],
        [53, 57],
        [36.5, 45],
      ],
      5,
    );

    const branch =
      `M${seg(leftOuter)}` +
      `Q81.5 137.4 ${f1(rightOuter[0]![0])} ${f1(rightOuter[0]![1])}` +
      `L${seg(rightOuter.slice(1))}` +
      `L${seg(innerFork)}Z`;

    const leftArmZone = "M24 42L44 40L80 84L76 96L24 58Z";
    const rightArmZone = "M136 42L116 40L80 84L84 96L136 58Z";
    const stemZone = "M73 86H91V140H73Z";

    const rodShadowRightArm = "M81 91Q102 70 126 49L132 54Q106 78 88 97Z";
    const rodShadowStem = "M80 91L88 96L87 137H82Q84.8 113 80 91Z";
    const rodShadowLeftArm = "M31 51Q55 71 75 94L72 97Q52 75 28 54Z";

    const grain =
      `M40 56Q56 68 72 85` +
      `M120 55Q104 67 88 84` +
      `M79.8 98Q82.8 111 81.4 127` +
      `M84 101Q85.4 112 84.2 123`;

    const budStem = `M54 74C51 76 48.5 78 47 80.5`;
    const budLeaf = `M47 80.5C41.5 80.5 38.5 84 38 88.5C43.5 88 46.5 84.5 47 80.5Z`;
    const budVein = `M47 80.5C43.5 83 41 85.5 38.5 88`;

    // -----------------------------------------------------------------------
    // 2. Draped sleeves, ornate cuffs, and dark suit-gloved grips.
    // -----------------------------------------------------------------------
    const sleeveTone = p.mix(p.body, p.accent, 0.24);
    const cuffTone = p.mix(p.body, p.accent, 0.58);
    const gloveTone = p.mix(p.body, p.accent, 0.34);

    const cuffGrip = (side: -1 | 1) => {
      const gx = side < 0 ? 34 : 126;
      const gy = 49;
      const t = `translate(${gx} ${gy}) scale(${side < 0 ? 1 : -1} 1)`;
      const stub = `M-4 -4L-11.5 -9.5L-8.5 -13.5L-0.5 -7.5Z`;
      const stubEnd = `M-11.5 -9.5L-8.5 -13.5L-6.6 -12.1L-9.6 -8.1Z`;
      const sleeve = `M-36 -42L-1 -44C-2 -30 -1 -19 0 -9L-17 -5.5C-22 -17 -28 -29 -36 -42Z`;
      const fold = `M-22 -37C-18 -25 -15 -15 -11 -7.5M-10 -37C-8 -26 -6.5 -16 -5 -9.5`;
      const cuff = `M-18 -7L1.5 -10.5L2.5 -4L-17 -0.5Z`;
      const cuffTrim = `M-17 -3.8L1.8 -7.2`;
      const glove =
        `M-10.5 -2L0.5 -4.5C4.5 -4.5 7.5 -1.2 7.2 2.4` +
        `C7 4.4 5.5 6 3.5 6.4C2.4 7.8 0.2 8.2 -1.6 7.4` +
        `C-3.4 8.2 -5.8 7.6 -7 6C-9.5 4.8 -11 1.8 -10.5 -2Z`;
      const thumb = `M-2.2 -4.2C1.5 -5.4 6 -3.8 7.4 -0.4C8.2 1.6 6.4 3.4 4 2.8C1.6 2.2 -0.8 0.8 -2.8 -0.6Z`;
      const knuckles =
        `M-6.2 1.8C-3.8 0.2 -0.5 -0.2 2.4 1.2` + `M-4.6 4.8C-2.2 3.2 0.8 2.8 3.2 4.0`;
      return (
        `<g transform="${t}">` +
        p.dark(stub, WOOD_DARK) +
        p.pencil(stub, { color: WOOD_MID, pressure: 0.82, angle: 38 }) +
        p.pencil(stubEnd, { color: WOOD_LIT, pressure: 0.94, angle: -42 }) +
        p.m(stub) +
        p.dark(sleeve, EARTH_DARK) +
        p.pencil(sleeve, {
          color: sleeveTone,
          pressure: 0.56,
          angle: 78,
          over: { color: p.body, pressure: 0.45, angle: 85 },
        }) +
        p.h(fold) +
        p.m(sleeve) +
        p.dark(cuff, EARTH_DARK) +
        p.pencil(cuff, {
          color: cuffTone,
          pressure: 0.72,
          angle: -10,
          over: { color: p.light, pressure: 0.24, angle: -4 },
        }) +
        p.m(cuff) +
        p.lf(cuffTrim) +
        p.dark(glove, EARTH_DARK) +
        p.pencil(glove, {
          color: gloveTone,
          pressure: 0.58,
          angle: 28,
          over: { color: p.body, pressure: 0.42, angle: 16 },
        }) +
        p.m(glove) +
        (p.tiny ? "" : p.f(knuckles)) +
        p.dark(thumb, EARTH_DARK) +
        p.pencil(thumb, { color: p.mix(p.body, p.accent, 0.46), pressure: 0.68, angle: 16 }) +
        (p.tiny ? p.f(thumb) : p.m(thumb)) +
        `</g>`
      );
    };

    // -----------------------------------------------------------------------
    // 3. Three calm earth strata: organic scumbled shading darkening downward.
    // -----------------------------------------------------------------------
    const ground = sample(
      [
        [-20, 146.5],
        [24, 144.2],
        [60, 145.6],
        [83, 146],
        [108, 145.2],
        [138, 143.8],
        [180, 146],
      ],
      4,
    );
    const s1 = sample(
      [
        [-20, 175.5],
        [24, 173.5],
        [83, 178],
        [138, 174],
        [180, 176],
      ],
      4,
    );
    const s2 = sample(
      [
        [-20, 201.5],
        [28, 199.5],
        [83, 204],
        [136, 200],
        [180, 202],
      ],
      4,
    );
    const clipX = (ps: ReadonlyArray<Pt>) => ps.filter(([x]) => x >= -14 && x <= 174);
    const bandBetween = (top: ReadonlyArray<Pt>, bot: ReadonlyArray<Pt>) => {
      const a = clipX(top);
      const b = clipX(bot)
        .map(([x, y]) => [x, y + 2] as Pt)
        .reverse();
      return line(a) + "L" + line(b).slice(1) + "Z";
    };
    const stratum0 = bandBetween(ground, s1);
    const stratum1 = bandBetween(s1, s2);
    const stratum2 = line(clipX(s2)) + "L174 248L-14 248Z";

    const s1Left = line(s1.filter(([x]) => x >= -14 && x <= 48));
    const s1Right = line(s1.filter(([x]) => x >= 118 && x <= 174));
    const s2Line = line(clipX(s2));

    const grass =
      `M15 144.8Q12 139.5 9.5 137.5M18 144.4Q18.8 139 21 136.8M22 144.2Q24.5 141 27 140` +
      `M134 144Q132.5 141 130.5 139.8M138 143.8Q139.2 138.8 138 136M142 144.2Q145 140.8 147.5 138.8`;

    // -----------------------------------------------------------------------
    // 4. Buried crystal treasure: high-contrast faceted burnish in a deep pit.
    // -----------------------------------------------------------------------
    const gx = 83;
    const gy = 179;

    const hollowOuter =
      `M${gx - 32} ${gy + 4}L${gx - 28} ${gy - 7.5}L${gx - 17} ${gy - 15.5}` +
      `L${gx - 1.5} ${gy - 18.5}L${gx + 15} ${gy - 16}L${gx + 27} ${gy - 8}` +
      `L${gx + 31.5} ${gy + 4}L${gx + 24} ${gy + 13.5}L${gx + 11} ${gy + 17}` +
      `L${gx - 8} ${gy + 16.5}L${gx - 24} ${gy + 13}Z`;
    const cavity =
      `M${gx - 27} ${gy + 3.5}L${gx - 24} ${gy - 6}L${gx - 14} ${gy - 13}` +
      `L${gx - 1} ${gy - 15.5}L${gx + 13} ${gy - 13.5}L${gx + 23} ${gy - 6.5}` +
      `L${gx + 27} ${gy + 3.5}L${gx + 20} ${gy + 11}L${gx + 9} ${gy + 14.2}` +
      `L${gx - 7} ${gy + 14}L${gx - 20} ${gy + 10.5}Z`;
    const hollowCracks =
      `M${gx - 28} ${gy - 7.5}L${gx - 24} ${gy - 6}M${gx - 17} ${gy - 15.5}L${gx - 14} ${gy - 13}` +
      `M${gx + 15} ${gy - 16}L${gx + 13} ${gy - 13.5}M${gx + 27} ${gy - 8}L${gx + 23} ${gy - 6.5}` +
      `M${gx + 24} ${gy + 13.5}L${gx + 20} ${gy + 11}M${gx - 24} ${gy + 13}L${gx - 20} ${gy + 10.5}`;

    const crystal = (bx: number, by: number, w: number, h: number, lean: number, tipH: number) => {
      const tx = bx + lean;
      const ty = by - h;
      const sL: Pt = [tx - w * 0.52, ty + tipH];
      const sR: Pt = [tx + w * 0.52, ty + tipH];
      const bL: Pt = [bx - w * 0.45, by];
      const bR: Pt = [bx + w * 0.45, by];
      const ridge: Pt = [tx - w * 0.08, ty + tipH * 1.18];
      const bM: Pt = [bx - w * 0.08, by];
      const outer = `M${f1(bL[0])} ${f1(bL[1])}L${f1(sL[0])} ${f1(sL[1])}L${f1(tx)} ${f1(ty)}L${f1(sR[0])} ${f1(sR[1])}L${f1(bR[0])} ${f1(bR[1])}Z`;
      const rightFace = `M${f1(bM[0])} ${f1(bM[1])}L${f1(ridge[0])} ${f1(ridge[1])}L${f1(tx)} ${f1(ty)}L${f1(sR[0])} ${f1(sR[1])}L${f1(bR[0])} ${f1(bR[1])}Z`;
      const litFace = `M${f1(bL[0])} ${f1(bL[1])}L${f1(sL[0])} ${f1(sL[1])}L${f1(tx)} ${f1(ty)}L${f1(ridge[0])} ${f1(ridge[1])}L${f1(bM[0])} ${f1(bM[1])}Z`;
      const crownLit = `M${f1(sL[0])} ${f1(sL[1])}L${f1(tx)} ${f1(ty)}L${f1(ridge[0])} ${f1(ridge[1])}Z`;
      const facets =
        `M${f1(tx)} ${f1(ty)}L${f1(ridge[0])} ${f1(ridge[1])}L${f1(bM[0])} ${f1(bM[1])}` +
        `M${f1(sL[0])} ${f1(sL[1])}L${f1(ridge[0])} ${f1(ridge[1])}L${f1(sR[0])} ${f1(sR[1])}`;
      const tilt = Math.round(lean * 1.5);
      return { outer, rightFace, litFace, crownLit, facets, tilt };
    };

    const cCenter = crystal(gx, gy + 12.5, 14.5, 29.5, -1.5, 7.8);
    const cLeft = crystal(gx - 10.5, gy + 11.5, 10.5, 23, -10, 6.2);
    const cRight = crystal(gx + 10.5, gy + 12, 10, 19, 7, 5.4);
    const cFarL = crystal(gx - 18, gy + 10, 6.8, 12, -7.5, 3.8);
    const cFarR = crystal(gx + 17.5, gy + 10.5, 6.4, 13.5, 9, 4);

    // High-contrast faceted burnish: deep shadowy right face beside a near-white burnished left face.
    const drawCrystal = (c: ReturnType<typeof crystal>, tier: "hero" | "mid" | "far") => {
      const shP = tier === "hero" ? 0.38 : tier === "mid" ? 0.44 : 0.36;
      const litColor = tier === "hero" ? "#FFFDF7" : p.light;
      const litP = tier === "hero" ? 1 : tier === "mid" ? 0.94 : 0.78;
      return (
        p.dark(c.outer, p.mix(p.body, EARTH_DARK, 0.4)) +
        p.pencil(c.rightFace, {
          color: p.accent,
          pressure: shP,
          angle: 82 + c.tilt,
        }) +
        p.pencil(c.litFace, {
          color: litColor,
          pressure: litP,
          angle: -66 + c.tilt,
          ...(tier === "hero"
            ? {
                over: {
                  color: p.light,
                  pressure: 0.42,
                  angle: -42,
                  fade: { from: [gx - 4, gy + 12], to: [gx - 2, gy - 8] },
                },
              }
            : {}),
        }) +
        p.pencil(c.crownLit, { color: "#FFFFFF", pressure: 1, angle: -24 + c.tilt }) +
        (p.tiny ? "" : p.f(c.facets)) +
        (tier === "hero" ? p.m(c.outer) : p.tiny ? p.m(c.outer) : p.f(c.outer))
      );
    };

    const rockBed =
      `M${gx - 22} ${gy + 9.5}L${gx - 12} ${gy + 7.5}L${gx - 4} ${gy + 10.8}` +
      `L${gx + 7} ${gy + 8.5}L${gx + 16} ${gy + 10.5}L${gx + 22} ${gy + 9}` +
      `L${gx + 20} ${gy + 11.8}L${gx + 9} ${gy + 14.8}L${gx - 7} ${gy + 14.5}L${gx - 20} ${gy + 11}Z`;

    const pullRays =
      `M81.5 161.5V137.5` + `M71.5 164Q75.5 148 80 137` + `M91.5 164.5Q87.5 148.5 83 137`;
    const quiver = `M69.5 118Q66.5 124.5 70.5 130.5M93.5 117Q96.5 123.5 92.5 130`;
    const litHorizon = `M60 145.6Q82 146.4 104 145.4`;
    const motes =
      circle(71, 141, 1.0) + circle(92, 140.5, 0.95) + circle(74, 152, 0.9) + circle(90, 153, 0.85);

    const earthTop = p.mix(p.body, p.accent, 0.36);
    const earthMid = p.mix(p.body, p.accent, 0.2);

    return (
      // Quiet night sky with soft suit scumble and hand-placed stars.
      p.scumble(80, 44, 34, 20, { color: p.accent, pressure: 0.14, angle: -18 }) +
      p.stars(
        starField([
          [80, 31, 2.3],
          [56, 25, 1.1],
          [104, 27, 1.2],
          [18, 95, 1.2],
          [143, 91, 1.2],
          [24, 122, 1.0],
          [137, 119, 1.1],
        ]),
      ) +
      (p.tiny ? "" : p.afill(star4(80, 31, 4.2, 0.2), 0.8)) +
      // 3 calm earth strata: organic scumbled shading that fades darker toward the bottom.
      p.dark(stratum0, "#0E0A0C") +
      p.pencil(stratum0, { color: earthTop, pressure: 0.44, angle: 4, fade: { top: 26 } }) +
      p.scumble(32, 160, 36, 12, { color: earthTop, pressure: 0.28, angle: -6 }) +
      p.scumble(128, 160, 36, 12, { color: earthTop, pressure: 0.28, angle: 6 }) +
      p.dark(stratum1, "#09070B") +
      p.pencil(stratum1, { color: earthMid, pressure: 0.34, angle: -4, fade: { top: 22 } }) +
      p.dark(stratum2, EARTH_DARK) +
      p.pencil(stratum2, { color: p.body, pressure: 0.24, angle: 3, fade: { top: 24 } }) +
      (p.tiny
        ? p.line(s1Left + s1Right, { color: p.light, weight: 1.3, opacity: 0.26 })
        : p.line(s1Left + s1Right, { color: p.light, weight: "f", opacity: 0.38 }) +
          p.line(s2Line, { color: p.light, weight: "f", opacity: 0.28 })) +
      // Warm halo of crystal light radiating out into the surrounding soil.
      p.scumble(gx, gy - 3, 42, 20, { color: p.accent, pressure: 0.48, angle: 4 }) +
      p.glow(gx, gy - 3, p.tiny ? 48 : 30, p.tiny ? 0.88 : 0.68, p.tiny ? p.accent : p.light) +
      // Deep dark rocky hollow so the burnished crystals pop cleanly at 150px.
      p.dark(hollowOuter, "#050308") +
      p.pencil(hollowOuter, { color: p.body, pressure: 0.32, angle: 10, fade: { rim: 4.5 } }) +
      p.dark(cavity, "#040207") +
      // Buried mineral crystal cluster.
      (p.tiny ? "" : drawCrystal(cFarL, "far") + drawCrystal(cFarR, "far")) +
      drawCrystal(cLeft, "mid") +
      drawCrystal(cRight, "mid") +
      drawCrystal(cCenter, "hero") +
      // Stepped bedrock cradling the crystal roots + rim cracks.
      p.dark(rockBed, "#040207") +
      p.pencil(rockBed, { color: p.body, pressure: 0.36, angle: 4 }) +
      p.line(rockBed, { weight: p.tiny ? 1.2 : "f", opacity: 0.45 }) +
      (p.tiny ? "" : p.f(hollowCracks)) +
      p.line(cavity, { color: p.light, weight: p.tiny ? 1.6 : "f", opacity: 0.52 }) +
      (p.tiny ? "" : p.line(hollowOuter, { weight: "f", opacity: 0.32 })) +
      p.lfill(star4(gx - 2.5, gy - 10, p.tiny ? 4.2 : 3.4, 0.22)) +
      // Unbroken ground horizon.
      p.m(line(clipX(ground))) +
      p.line(litHorizon, { color: p.light, weight: p.tiny ? 2.0 : 1.5, opacity: 0.8 }) +
      p.f(grass) +
      // Three pull rays rising from the crystal up to the dipping rod tip + clear pale rod-tip halo.
      p.glow(81.5, 139.5, p.tiny ? 16 : 16, p.tiny ? 0.85 : 0.76, p.tiny ? p.accent : p.light) +
      p.line(pullRays, {
        color: p.light,
        weight: p.tiny ? 2.2 : 1.3,
        opacity: 0.94,
        taper: "end",
      }) +
      p.line(quiver, {
        color: p.light,
        weight: p.tiny ? 1.8 : 1.1,
        opacity: p.tiny ? 0.54 : 0.7,
        taper: "both",
      }) +
      p.pencil(star4(81.5, 140.5, p.tiny ? 5.0 : 4.2, 0.24), { color: "#FFFFFF", pressure: 1 }) +
      (p.tiny ? "" : p.lfill(motes, 0.84)) +
      // Hero forked hazel rod: two wood pencils stroked along the grain of each arm & stem.
      p.dark(branch, "#221710") +
      p.pencil(leftArmZone, {
        color: WOOD_MID,
        pressure: 0.8,
        angle: 44,
        within: branch,
        over: {
          color: WOOD_LIT,
          pressure: 0.78,
          angle: 42,
          fade: { from: [58, 60], to: [44, 78] },
        },
      }) +
      p.pencil(rightArmZone, {
        color: WOOD_MID,
        pressure: 0.8,
        angle: -44,
        within: branch,
        over: {
          color: WOOD_LIT,
          pressure: 0.78,
          angle: -42,
          fade: { from: [102, 60], to: [116, 78] },
        },
      }) +
      p.pencil(stemZone, {
        color: WOOD_MID,
        pressure: 0.82,
        angle: 88,
        within: branch,
        over: {
          color: WOOD_LIT,
          pressure: 0.82,
          angle: 86,
          fade: { from: [76, 112], to: [87, 112] },
        },
      }) +
      p.pencil(rodShadowLeftArm, {
        color: WOOD_DARK,
        pressure: 0.78,
        angle: 46,
        within: branch,
        over: { color: p.body, pressure: 0.26, angle: 40 },
      }) +
      p.pencil(rodShadowRightArm, {
        color: WOOD_DARK,
        pressure: 0.78,
        angle: -46,
        within: branch,
        over: { color: p.body, pressure: 0.26, angle: -40 },
      }) +
      p.pencil(rodShadowStem, {
        color: WOOD_DARK,
        pressure: 0.76,
        angle: 88,
        within: branch,
        over: { color: p.body, pressure: 0.26, angle: 82 },
      }) +
      // Tight reflected pale suit glint on the dipping rod tip.
      p.pencil(branch, {
        color: p.light,
        pressure: 0.88,
        angle: 88,
        fade: { from: [81.5, 136.5], to: [81.5, 125] },
      }) +
      (p.tiny ? "" : p.line(grain, { color: WOOD_DARK, weight: 0.95, opacity: 0.68 })) +
      (p.tiny
        ? ""
        : p.m(budStem) +
          p.pencil(budLeaf, { pressure: 0.86, angle: -40 }) +
          p.f(budLeaf + budVein)) +
      p.k(branch) +
      cuffGrip(-1) +
      cuffGrip(1)
    );
  },
  reference: (k) => {
    const [vx, vw] = [k.view.x, k.view.w];
    const xEnd = vx + vw;
    const suit = k.scheme.pattern;

    // Crystals contrast strongly with each suit: warm amber on Tide, golden-citrine on Veil,
    // glowing coral-ruby on Root, cool aqua on Ember.
    const crystalPal =
      suit === "ember"
        ? {
            core: "#F0FFFF",
            glint: "#AEF9FF",
            lit: "#54DFEC",
            mid: "#1F9AB4",
            deep: "#0E4258",
            glow: "#58E8F4",
          }
        : suit === "root"
          ? {
              core: "#FFF6EB",
              glint: "#FFD2A8",
              lit: "#FF8652",
              mid: "#D4403A",
              deep: "#631822",
              glow: "#FF8C52",
            }
          : suit === "veil"
            ? {
                core: "#FFFDF0",
                glint: "#FFF0A0",
                lit: "#FFD048",
                mid: "#D48218",
                deep: "#66340C",
                glow: "#FFC842",
              }
            : {
                core: "#FFF9E6",
                glint: "#FFE088",
                lit: "#FFB038",
                mid: "#D86218",
                deep: "#69280B",
                glow: "#FFAC38",
              };

    // Genuine warm hazel brown bark (kept richly brown even on cool Tide/Veil skies!).
    const hazelGlint = k.mix("#E8BC84", k.light, 0.16);
    const hazelLit = k.mix("#B87B44", k.tint, 0.1);
    const hazelMid = k.mix("#834E27", k.suit.dark, 0.18);
    const hazelShadow = k.mix("#4A2914", k.suit.deep, 0.34);
    const hazelDeep = k.mix("#2A160B", k.suit.deep, 0.45);
    const cutCream = "#F4E5C8";
    const cutPith = "#C79B68";

    // Genuine earthy brown soil (warm umber/chestnut, never olive/teal mud).
    const soilLit = k.mix("#8D603D", k.suit.mid, 0.18);
    const soilMid = k.mix("#5E3C24", k.suit.dark, 0.28);
    const soilShadow = k.mix("#382214", k.suit.deep, 0.48);
    const soilDeep = k.mix("#20120B", k.suit.deep, 0.65);
    const leaf = k.tone(k.local.leaf);

    // 1. Whip-like organic forked hazel switch: crooked asymmetric arms tapering toward pale cut ends (not a rigid slingshot!).
    const leftOuter = sample(
      [
        [20, 44],
        [37, 52],
        [52, 68],
        [69, 91],
        [75.5, 108],
        [77.8, 122],
        [78.5, 135],
      ],
      5,
    );
    const rightOuter = sample(
      [
        [84.8, 135.2],
        [87.4, 121],
        [88.6, 107],
        [87.2, 91],
        [103, 76],
        [123, 58],
        [142, 37],
      ],
      5,
    );
    const innerFork = sample(
      [
        [136, 32],
        [116, 51],
        [96, 68],
        [84, 80],
        [79.5, 84],
        [74, 78],
        [58, 60],
        [41, 46],
        [24, 38],
      ],
      5,
    );
    const branch =
      `M${seg(leftOuter)}` +
      `Q81.5 139 ${f1(rightOuter[0]![0])} ${f1(rightOuter[0]![1])}` +
      `L${seg(rightOuter.slice(1))}` +
      `L${seg(innerFork)}Z`;
    const leftCutEnd =
      "M19.4 44.2C18.2 42 20 38.4 22.8 37.2C25 36.4 26.6 37.6 26.2 39.8C25.8 42 22.5 44.8 19.4 44.2Z";
    const rightCutEnd =
      "M142.2 37.4C143.4 35.4 141.6 31.8 139 30.8C136.8 30 135 31.2 135.4 33.4C135.8 35.6 139.2 38 142.2 37.4Z";
    const leftArmZone = "M10 26L34 24L80 84L74 96L10 48Z";
    const rightArmZone = "M150 26L126 24L80 84L86 96L150 48Z";
    const stemZone = "M72 84H92V142H72Z";
    const budStem = "M52 68C48 71 45.5 74 44 77";
    const budLeaf = "M44 77C38 77 35 81 34.5 86C40.5 85.5 43.5 81.5 44 77Z";

    // Broken earthy clods & pebbles to break up the horizontal soil strata.
    const soilClods = k.soft(
      `<ellipse cx="28" cy="162" rx="14" ry="5" transform="rotate(-12 28 162)" fill="${soilShadow}" opacity="0.65"/>` +
        `<ellipse cx="52" cy="172" rx="11" ry="4.5" transform="rotate(14 52 172)" fill="${soilLit}" opacity="0.52"/>` +
        `<ellipse cx="122" cy="160" rx="15" ry="5.2" transform="rotate(10 122 160)" fill="${soilShadow}" opacity="0.6"/>` +
        `<ellipse cx="136" cy="178" rx="12" ry="4.8" transform="rotate(-14 136 178)" fill="${soilLit}" opacity="0.45"/>` +
        `<ellipse cx="42" cy="192" rx="16" ry="5.5" transform="rotate(8 42 192)" fill="${soilDeep}" opacity="0.72"/>`,
      1.2,
    );

    // 2. Full-bleed earthy brown ground with subtle horizon roll & natural grass tufts.
    const groundPts = sample(
      [
        [vx - 4, 146.5],
        [24, 144.2],
        [60, 145.6],
        [83, 146],
        [108, 145.2],
        [138, 143.8],
        [xEnd + 4, 146],
      ],
      4,
    );
    const s1Pts = sample(
      [
        [vx - 4, 177],
        [28, 174],
        [83, 179],
        [136, 174.5],
        [xEnd + 4, 177],
      ],
      4,
    );
    const belowFull = (pts: ReadonlyArray<Pt>) => `${line(pts)}L${xEnd + 4} 244L${vx - 4} 244Z`;
    const earthAll = belowFull(groundPts);
    const earthLower = belowFull(s1Pts);

    const grass =
      "M14 145.5Q10 138 6 135M18 144.8Q19 137 22 134M22 145Q26 140 30 138.5" +
      "M130 144.5Q127 139.5 124 137.5M136 144.2Q138 136.5 136.5 133M141 144.5Q145.5 139 149 136.5" +
      "M-12 146Q-15 139 -18 136M168 145.5Q171 138 175 135";

    // 3. Buried rocky cavity & faceted glowing crystal cluster at (83, 179).
    const gx = 83;
    const gy = 179;
    const hollowOuter =
      `M${gx - 35} ${gy + 4}L${gx - 29} ${gy - 8.5}L${gx - 18} ${gy - 16.5}` +
      `L${gx - 1.5} ${gy - 19.5}L${gx + 16} ${gy - 17}L${gx + 28} ${gy - 8.5}` +
      `L${gx + 34} ${gy + 4.5}L${gx + 25} ${gy + 15}L${gx + 11} ${gy + 18.5}` +
      `L${gx - 9} ${gy + 18}L${gx - 25} ${gy + 14.5}Z`;
    const cavity =
      `M${gx - 28} ${gy + 3.5}L${gx - 24} ${gy - 6.5}L${gx - 14.5} ${gy - 13.5}` +
      `L${gx - 1} ${gy - 16}L${gx + 13.5} ${gy - 14}L${gx + 23.5} ${gy - 7}` +
      `L${gx + 28} ${gy + 3.5}L${gx + 20.5} ${gy + 11.5}L${gx + 9} ${gy + 15}` +
      `L${gx - 7.5} ${gy + 14.5}L${gx - 20.5} ${gy + 11}Z`;
    const rockBed =
      `M${gx - 24} ${gy + 9.5}L${gx - 12} ${gy + 7.5}L${gx - 4} ${gy + 10.8}` +
      `L${gx + 7} ${gy + 8.5}L${gx + 16} ${gy + 10.5}L${gx + 24} ${gy + 9}` +
      `L${gx + 21} ${gy + 13}L${gx + 9} ${gy + 16}L${gx - 8} ${gy + 15.5}L${gx - 21} ${gy + 11.5}Z`;

    const mkCrystal = (
      bx: number,
      by: number,
      w: number,
      h: number,
      lean: number,
      tipH: number,
    ) => {
      const tx = bx + lean;
      const ty = by - h;
      const sL: Pt = [tx - w * 0.52, ty + tipH];
      const sR: Pt = [tx + w * 0.52, ty + tipH];
      const bL: Pt = [bx - w * 0.46, by];
      const bR: Pt = [bx + w * 0.46, by];
      const ridge: Pt = [tx - w * 0.08, ty + tipH * 1.18];
      const bM: Pt = [bx - w * 0.08, by];
      const outer = `M${f1(bL[0])} ${f1(bL[1])}L${f1(sL[0])} ${f1(sL[1])}L${f1(tx)} ${f1(ty)}L${f1(sR[0])} ${f1(sR[1])}L${f1(bR[0])} ${f1(bR[1])}Z`;
      const rightFace = `M${f1(bM[0])} ${f1(bM[1])}L${f1(ridge[0])} ${f1(ridge[1])}L${f1(tx)} ${f1(ty)}L${f1(sR[0])} ${f1(sR[1])}L${f1(bR[0])} ${f1(bR[1])}Z`;
      const litFace = `M${f1(bL[0])} ${f1(bL[1])}L${f1(sL[0])} ${f1(sL[1])}L${f1(tx)} ${f1(ty)}L${f1(ridge[0])} ${f1(ridge[1])}L${f1(bM[0])} ${f1(bM[1])}Z`;
      const crownLit = `M${f1(sL[0])} ${f1(sL[1])}L${f1(tx)} ${f1(ty)}L${f1(ridge[0])} ${f1(ridge[1])}Z`;
      const angle = Math.round(90 + lean * 1.4);
      return { outer, rightFace, litFace, crownLit, angle, bx, by, tx, ty };
    };

    const cCenter = mkCrystal(gx, gy + 12.5, 16.5, 32.5, -1.5, 8.4);
    const cLeft = mkCrystal(gx - 11.4, gy + 11.5, 11.6, 25, -10.5, 6.6);
    const cRight = mkCrystal(gx + 11.4, gy + 12, 11.2, 21, 7.5, 5.8);
    const cFarL = mkCrystal(gx - 19.2, gy + 10.5, 7.6, 13.8, -8, 4.0);
    const cFarR = mkCrystal(gx + 18.8, gy + 10.5, 7.4, 14.8, 9.5, 4.2);

    const paintCrystal = (c: ReturnType<typeof mkCrystal>, tier: "hero" | "mid" | "far") =>
      k.fill(
        c.outer,
        k.lin(
          [c.tx, c.ty],
          [c.bx, c.by],
          [
            [0, crystalPal.lit],
            [0.6, crystalPal.mid],
            [1, crystalPal.deep],
          ],
        ),
      ) +
      k.fill(
        c.rightFace,
        k.lin(
          [c.tx, c.ty],
          [c.bx + 4, c.by],
          [
            [0, crystalPal.mid],
            [0.7, crystalPal.deep],
            [1, k.suit.deep],
          ],
        ),
        0.92,
      ) +
      k.fill(
        c.litFace,
        k.lin(
          [c.tx, c.ty],
          [c.bx - 2, c.by],
          [
            [0, tier === "hero" ? crystalPal.core : crystalPal.glint],
            [0.45, crystalPal.lit],
            [1, crystalPal.mid],
          ],
        ),
      ) +
      k.fill(
        c.crownLit,
        tier === "far" ? crystalPal.glint : "#FFFFFF",
        tier === "hero" ? 0.96 : 0.82,
      );

    const picture =
      // 1. Suit night sky: richer suit saturation, soft glow behind the Y-fork for clean silhouette separation.
      k.sky({
        horizon: 142,
        lift: suit === "tide" ? 0.54 : 0.48,
        glow: { at: [81, 112], r: 96, color: k.suit.bright, strength: 0.54 },
      }) +
      // 2. Warm earthy brown soil with grass tufts and a warm pool of crystal glow.
      k.fill(
        earthAll,
        k.lin(
          [0, 144],
          [0, 186],
          [
            [0, soilLit],
            [0.55, soilMid],
            [1, soilShadow],
          ],
        ),
      ) +
      k.fill(
        earthLower,
        k.lin(
          [0, 174],
          [0, 240],
          [
            [0, soilShadow],
            [0.55, soilDeep],
            [1, k.suit.deep],
          ],
        ),
      ) +
      soilClods +
      // Soft pool of warm/contrasting light spreading across the brown soil from the crystals.
      `<ellipse cx="${gx}" cy="166" rx="68" ry="22" fill="${k.rad([gx, 166], 68, [
        [0, crystalPal.glow, 0.52],
        [0.52, crystalPal.mid, 0.22],
        [1, crystalPal.mid, 0],
      ])}"/>` +
      k.line(line(groundPts), k.mix(soilLit, hazelGlint, 0.35), 2.0, 0.55) +
      k.line(grass, leaf.shadow, 2.8) +
      k.line(grass, leaf.lit, 1.4, 0.85) +
      // 3. Crystal cavity & grounded cast shadow beneath the cluster.
      k.soft(k.fill(hollowOuter, soilDeep, 0.88), 2.6) +
      k.fill(cavity, k.mix(k.local.ink, k.suit.deep, 0.65)) +
      k.soft(
        `<ellipse cx="${gx + 4}" cy="${gy + 16}" rx="34" ry="7" fill="${k.suit.deep}" opacity="0.9"/>`,
        2.8,
      ) +
      k.glow(gx, gy - 4, 46, crystalPal.glow, 0.5) +
      k.soft(
        `<ellipse cx="${gx}" cy="146" rx="28" ry="5.5" fill="${crystalPal.glint}" opacity="0.58"/>`,
        3,
      ) +
      // 4. Faceted crystal cluster + bedrock.
      paintCrystal(cFarL, "far") +
      paintCrystal(cFarR, "far") +
      paintCrystal(cLeft, "mid") +
      paintCrystal(cRight, "mid") +
      paintCrystal(cCenter, "hero") +
      k.fill(rockBed, soilDeep) +
      k.line(rockBed, soilLit, 1.2, 0.45) +
      // 5. Soft organic luminous shimmer rising from the crystals to the dipping tip.
      k.soft(
        k.fill(
          "M67 164Q77 148 81.5 135Q86 148 97 164Z",
          k.lin(
            [82, 164],
            [82, 134],
            [
              [0, crystalPal.glow, 0.58],
              [0.55, crystalPal.glint, 0.55],
              [1, crystalPal.core, 0.78],
            ],
          ),
        ),
        3.4,
      ) +
      k.glow(81.5, 139, 22, crystalPal.glow, 0.62) +
      // 6. Hero forked hazel switch: broken painterly warm/cool bark strokes turning around the fork knot.
      k.fill(
        branch,
        k.lin(
          [30, 46],
          [124, 128],
          [
            [0, hazelLit],
            [0.5, hazelMid],
            [1, hazelShadow],
          ],
        ),
      ) +
      k.clip(
        branch,
        // Broken textured warm/cool bark strokes instead of one smooth airbrushed cylinder highlight!
        k.soft(
          k.line("M26 42L45 52M54 64L72 82M76 92L78 118", hazelGlint, 5.4, 0.88) +
            k.line("M135 35L114 54M102 64L86 80", hazelGlint, 4.8, suit === "tide" ? 0.9 : 0.76) +
            k.line("M36 50L60 72M120 50L94 74", k.mix(hazelLit, k.suit.haze, 0.35), 3.6, 0.52),
          1.4,
        ) +
          k.soft(
            k.line("M20 46Q48 68 74 96M142 39Q112 68 88 96Q88 114 85.8 136", hazelDeep, 5.8, 0.88),
            1.5,
          ) +
          k.soft(
            `<ellipse cx="80" cy="87" rx="4.5" ry="6.5" fill="${hazelDeep}" opacity="0.72"/>`,
            1.0,
          ) +
          k.line(
            "M32 48Q52 64 72 86M126 46Q108 63 88 85M80.5 96Q83 111 81.5 129",
            hazelDeep,
            1.4,
            0.68,
          ) +
          k.fill(
            "M72 118H92V142H72Z",
            k.lin(
              [82, 138],
              [82, 120],
              [
                [0, crystalPal.glint, 0.92],
                [0.6, crystalPal.glow, 0.45],
                [1, crystalPal.glow, 0],
              ],
            ),
          ),
      ) +
      // Prominent angled pale cut wooden ends with warm heartwood pith.
      k.fill(leftCutEnd, cutCream) +
      k.fill(circle(22.8, 40.6, 1.8), cutPith, 0.62) +
      k.fill(rightCutEnd, cutCream) +
      k.fill(circle(138.8, 34.4, 1.8), cutPith, 0.62) +
      k.line(budStem, hazelMid, 1.6) +
      k.fill(budLeaf, k.shaded(leaf, [42, 77], [35, 86]));

    return {
      picture,
      focus: [12, 206],
      salience:
        k.focus(gx, gy - 4, 38, 28) +
        k.focus(81.5, 114, 30, 38, 0.92) +
        k.mark(branch, 0.82, 2.5) +
        k.mark(leftCutEnd + rightCutEnd, 0.95, 2.2),
      direction:
        k.dir(earthAll, 2) +
        k.dir(leftArmZone, 42) +
        k.dir(rightArmZone, -42) +
        k.dir(stemZone, 88) +
        k.dir(cCenter.outer, cCenter.angle) +
        k.dir(cLeft.outer, cLeft.angle) +
        k.dir(cRight.outer, cRight.angle),
      crisp:
        k.mark(cCenter.outer) +
        k.mark(cLeft.outer) +
        k.mark(cRight.outer) +
        k.mark(branch, 0.78) +
        k.mark(leftCutEnd + rightCutEnd, 0.95, 0.6),
    };
  },
};
