import { PALETTE, SUIT_SCHEMES } from "../palette.ts";
import { circle, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const f1 = (v: number) => Math.round(v * 10) / 10;

/**
 * Pointed arch path from (c - hw, base) up to spring y, curving to apex (c, apex),
 * and back down to (c + hw, base).
 */
const archPath = (
  c: number,
  hw: number,
  spring: number,
  apex: number,
  base: number,
  close = false,
) =>
  `M${f1(c - hw)} ${base}V${spring}` +
  `C${f1(c - hw)} ${f1(spring - (spring - apex) * 0.56)} ${f1(c - hw * 0.44)} ${f1(apex + (spring - apex) * 0.16)} ${c} ${apex}` +
  `C${f1(c + hw * 0.44)} ${f1(apex + (spring - apex) * 0.16)} ${f1(c + hw)} ${f1(spring - (spring - apex) * 0.56)} ${f1(c + hw)} ${spring}` +
  `V${base}${close ? "Z" : ""}`;

/**
 * The Choir of Lamps: four deep arched niches each holding a vivid suit-coloured flame in a
 * sanctuary lamp, directly paired with a hanging brass bell below so four separate pairs read at every size.
 */
export const choirOfLamps: ArtPiece = {
  box: { w: 216, h: 172 },
  draw: (p) => {
    const shelf = 116;
    const spring = 58;
    const apex = 18;
    const outerApex = 14;
    const valleyY = 42;
    const piers = [12, 60, 108, 156, 204];
    const centres = [36, 84, 132, 180];

    const stoneDark = "#12060C";
    const stoneWarm = "#4B2828";
    const nicheDark = "#070409";
    const brassDeep = PALETTE.goldDeep;
    const coreCream = "#FFFDF4";

    // Four suit flame palettes with distinct leans and heights.
    const baysMeta = [
      {
        scheme: SUIT_SCHEMES.ember,
        deepFlame: SUIT_SCHEMES.ember.rim,
        vividFlame: SUIT_SCHEMES.ember.accent,
        midFlame: SUIT_SCHEMES.ember.light,
        coreScale: 0.96,
        sway: 3.1,
        tall: 54.5,
      },
      {
        scheme: SUIT_SCHEMES.tide,
        deepFlame: SUIT_SCHEMES.tide.rim,
        vividFlame: SUIT_SCHEMES.tide.accent,
        midFlame: SUIT_SCHEMES.tide.light,
        coreScale: 0.92,
        sway: -2.2,
        tall: 58.0,
      },
      {
        scheme: SUIT_SCHEMES.root,
        deepFlame: "#62A92C",
        vividFlame: SUIT_SCHEMES.root.accent,
        midFlame: SUIT_SCHEMES.root.light,
        coreScale: 0.94,
        sway: 2.0,
        tall: 56.5,
      },
      {
        scheme: SUIT_SCHEMES.veil,
        deepFlame: "#7E48DC",
        vividFlame: SUIT_SCHEMES.veil.accent,
        midFlame: "#EAD4FF",
        coreScale: 0.9,
        sway: -3.2,
        tall: 54.0,
      },
    ] as const;

    const swArch = p.tiny ? 3.1 : p.weight("k");
    const swBell = p.tiny ? 2.2 : p.weight("m");

    const arcadeOutline =
      `M9 ${shelf + 2}V${spring}` +
      `C9 ${spring - 24} 25 ${outerApex + 7} 36 ${outerApex}` +
      `C46 ${outerApex + 7} 56 ${valleyY - 12} 60 ${valleyY}` +
      `C64 ${valleyY - 12} 74 ${outerApex + 7} 84 ${outerApex}` +
      `C94 ${outerApex + 7} 104 ${valleyY - 12} 108 ${valleyY}` +
      `C112 ${valleyY - 12} 122 ${outerApex + 7} 132 ${outerApex}` +
      `C142 ${outerApex + 7} 152 ${valleyY - 12} 156 ${valleyY}` +
      `C160 ${valleyY - 12} 170 ${outerApex + 7} 180 ${outerApex}` +
      `C191 ${outerApex + 7} 207 ${spring - 24} 207 ${spring}` +
      `V${shelf + 2}`;
    const arcadeMass = `${arcadeOutline}H9Z`;

    const bays = centres
      .map((c, i) => {
        const b = baysMeta[i]!;
        const s = b.scheme;
        const outerNiche = archPath(c, 21, spring, apex + 1.5, shelf, true);
        const innerNiche = archPath(c, 16.5, spring + 2, apex + 6.5, shelf, true);
        const outerArchCurve = archPath(c, 21, spring, apex + 1.5, spring, false);
        const innerArchCurve = archPath(c, 16.5, spring + 2, apex + 6.5, shelf - 5, false);

        const nicheFloor = `M${c - 21} ${shelf}L${c - 16.5} ${shelf - 5}H${c + 16.5}L${c + 21} ${shelf}Z`;
        const jambSeams =
          `M${c - 21} ${shelf}L${c - 16.5} ${shelf - 5}M${c + 21} ${shelf}L${c + 16.5} ${shelf - 5}` +
          `M${c - 21} ${spring}L${c - 16.5} ${spring + 2}M${c + 21} ${spring}L${c + 16.5} ${spring + 2}`;

        const baySill = `M${c - 19.5} ${shelf}H${c + 19.5}L${c + 17} ${shelf + 4}H${c - 17}Z`;
        const sillLip = `M${c - 19.5} ${shelf}H${c + 19.5}`;

        const lampFoot = `M${c - 7} ${shelf}L${c - 3.6} ${shelf - 4.5}H${c + 3.6}L${c + 7} ${shelf}Z`;
        const lampStem = `M${c - 2} ${shelf - 4.5}V${shelf - 8}H${c + 2}V${shelf - 4.5}Z`;
        const lampBowl =
          `M${c - 10.8} ${shelf - 13.5}` +
          `C${c - 9.8} ${shelf - 7.4} ${c - 5} ${shelf - 7} ${c} ${shelf - 7}` +
          `C${c + 5} ${shelf - 7} ${c + 9.8} ${shelf - 7.4} ${c + 10.8} ${shelf - 13.5}` +
          `C${c + 4.8} ${shelf - 11.8} ${c - 4.8} ${shelf - 11.8} ${c - 10.8} ${shelf - 13.5}Z`;
        const lampRim = `M${c - 9.8} ${shelf - 13.5}C${c - 4.4} ${shelf - 12} ${c + 4.4} ${shelf - 12} ${c + 9.8} ${shelf - 13.5}`;

        const fy = shelf - 13.5;
        const cs = p.tiny
          ? b.coreScale * 0.88
          : p.size === "medium"
            ? b.coreScale * 1.06
            : b.coreScale;
        const sway = b.sway;
        const h = b.tall;
        const flameAng = -86 + sway * 1.4;
        const flameOuter =
          `M${c} ${fy}` +
          `C${c - 8.4} ${fy - 4.5} ${f1(c - 10.5 - sway * 0.15)} ${fy - 15.5} ${f1(c - 7.5 + sway * 0.2)} ${fy - 27}` +
          `C${f1(c - 5.2 + sway * 0.45)} ${f1(fy - h * 0.64)} ${f1(c - 1.6 + sway * 0.65)} ${f1(fy - h * 0.82)} ${f1(c + sway)} ${f1(fy - h)}` +
          `C${f1(c + 1.8 + sway * 0.55)} ${f1(fy - h * 0.82)} ${f1(c + 5.6 + sway * 0.25)} ${f1(fy - h * 0.64)} ${f1(c + 7.8 + sway * 0.1)} ${fy - 27}` +
          `C${f1(c + 10.5 - sway * 0.15)} ${fy - 15.5} ${c + 8.4} ${fy - 4.5} ${c} ${fy}Z`;
        const flameMid =
          `M${c} ${f1(fy - 2.5)}` +
          `C${f1(c - 5.1 * cs)} ${f1(fy - 6)} ${f1(c - 6.2 * cs)} ${f1(fy - 14.5)} ${f1(c - 4.2 * cs + sway * 0.15)} ${f1(fy - 23.5)}` +
          `C${f1(c - 2.5 * cs + sway * 0.3)} ${f1(fy - 31 * cs - 4)} ${f1(c - 0.6 + sway * 0.45)} ${f1(fy - 37 * cs - 4)} ${f1(c + sway * 0.65)} ${f1(fy - 42 * cs - 4)}` +
          `C${f1(c + 0.8 + sway * 0.4)} ${f1(fy - 37 * cs - 4)} ${f1(c + 2.7 * cs + sway * 0.2)} ${f1(fy - 31 * cs - 4)} ${f1(c + 4.3 * cs + sway * 0.1)} ${f1(fy - 23.5)}` +
          `C${f1(c + 6.2 * cs)} ${f1(fy - 14.5)} ${f1(c + 5.1 * cs)} ${f1(fy - 6)} ${c} ${f1(fy - 2.5)}Z`;
        const flameCore =
          `M${c} ${f1(fy - 5.5)}` +
          `C${f1(c - 2.8 * cs)} ${f1(fy - 8.5)} ${f1(c - 3.2 * cs)} ${f1(fy - 15)} ${f1(c - 1.9 * cs + sway * 0.1)} ${f1(fy - 21)}` +
          `C${f1(c - 0.8 * cs + sway * 0.2)} ${f1(fy - 25 * cs - 4)} ${f1(c - 0.2 + sway * 0.28)} ${f1(fy - 28 * cs - 4)} ${f1(c + sway * 0.42)} ${f1(fy - 32 * cs - 4)}` +
          `C${f1(c + 0.3 + sway * 0.25)} ${f1(fy - 28 * cs - 4)} ${f1(c + 0.9 * cs + sway * 0.15)} ${f1(fy - 25 * cs - 4)} ${f1(c + 2.0 * cs + sway * 0.05)} ${f1(fy - 21)}` +
          `C${f1(c + 3.2 * cs)} ${f1(fy - 15)} ${f1(c + 2.8 * cs)} ${f1(fy - 8.5)} ${c} ${f1(fy - 5.5)}Z`;
        // Graceful curved pale stroke carrying upward from each flame's core along its lean.
        const coreSpine = `M${c} ${f1(fy - 8)}Q${f1(c + sway * 0.3)} ${f1(fy - h * 0.48)} ${f1(c + sway * 0.82)} ${f1(fy - h * 0.84)}`;

        // Focused pale suit-coloured light strokes falling on the inner arch stone edges near each flame.
        const jambLightNear =
          `M${c - 17.4} ${shelf - 6}V${spring + 10}` +
          `M${c - 16.6} ${spring + 14}V${spring + 2}C${c - 16.6} ${spring - 8} ${c - 11.5} ${apex + 22} ${c - 6.5} ${apex + 14}` +
          `M${c + 17.4} ${shelf - 6}V${spring + 10}` +
          `M${c + 16.6} ${spring + 14}V${spring + 2}C${c + 16.6} ${spring - 8} ${c + 11.5} ${apex + 22} ${c + 6.5} ${apex + 14}`;
        const jambLightSoft =
          `M${c - 19.2} ${shelf - 8}V${spring + 28}` + `M${c + 19.2} ${shelf - 8}V${spring + 28}`;

        // Hanging brass bell paired beneath the bay.
        const by = shelf + 9;
        const hangerStem = `M${c} ${shelf + 4}V${by + 1}`;
        const hangerRing = circle(c, by + 2.5, p.tiny ? 2.6 : 2.3);
        const bellBody =
          `M${c - 13} ${by + 25}` +
          `L${c - 9} ${by + 20.8}` +
          `C${c - 8.8} ${by + 10.5} ${c - 6.3} ${by + 4.4} ${c} ${by + 4.4}` +
          `C${c + 6.3} ${by + 4.4} ${c + 8.8} ${by + 10.5} ${c + 9} ${by + 20.8}` +
          `L${c + 13} ${by + 25}Z`;
        const bellLitLeft =
          `M${c - 9} ${by + 20.8}` +
          `C${c - 8.8} ${by + 10.5} ${c - 6.3} ${by + 4.4} ${c - 0.8} ${by + 4.4}` +
          `L${c - 2.4} ${by + 20.8}Z`;
        const bellRightShade =
          `M${c + 1.5} ${by + 4.6}` +
          `C${c + 6.3} ${by + 4.8} ${c + 8.8} ${by + 10.5} ${c + 9} ${by + 20.8}` +
          `L${c + 13} ${by + 25}H${c + 2.5}Z`;
        const bellLipBand = `M${c - 12.5} ${by + 24.7}L${c - 9} ${by + 20.8}H${c + 9}L${c + 12.5} ${by + 24.7}Z`;
        const bellMouth = `M${c - 11.8} ${by + 25}A11.8 2.6 0 0 0 ${c + 11.8} ${by + 25}A11.8 2 0 0 0 ${c - 11.8} ${by + 25}Z`;
        const bellShoulderGlint = `M${c - 4.8} ${by + 6.8}C${c - 6.0} ${by + 10.8} ${c - 6.2} ${by + 15.2} ${c - 7.1} ${by + 19.5}`;

        return (
          // Recessed arch reveal: clean dark stone base with pale suit-coloured light strokes on the inner stone!
          p.dark(outerNiche, stoneDark) +
          (p.tiny
            ? ""
            : `<path d="${jambLightSoft}" fill="none" stroke="${b.vividFlame}" stroke-width="1.35" stroke-linecap="round" opacity="0.42"/>` +
              `<path d="${jambLightNear}" fill="none" stroke="${b.midFlame}" stroke-width="1.3" stroke-linecap="round" opacity="0.72"/>`) +
          // Deep neutral-black recessed niche interior (bare dark paper in upper vault!).
          p.dark(innerNiche, nicheDark) +
          // Subtle back-wall reflection only at large (kept clear at medium so flames stay crisp and never ragged).
          (p.size === "large"
            ? p.pencil(innerNiche, {
                color: b.vividFlame,
                pressure: 0.24,
                angle: flameAng,
                fade: { at: [c, 88], r: 19, hold: 0.1 },
              })
            : "") +
          p.pencil(nicheFloor, {
            color: b.vividFlame,
            pressure: 0.38,
            angle: 2,
            within: innerNiche,
          }) +
          (p.tiny
            ? ""
            : p.line(outerArchCurve, { color: p.accent, weight: "f", opacity: 0.54 }) +
              p.line(innerArchCurve, { color: b.midFlame, weight: "f", opacity: 0.42 }) +
              p.f(jambSeams) +
              p.f(`M${c - 16.5} ${shelf - 5}H${c + 16.5}`)) +
          // Soft spill of flame light down behind the paired bell.
          p.scumble(c, shelf + 24, 13, 12, { color: b.vividFlame, pressure: 0.22, angle: 86 }) +
          // Slim bay sill.
          p.dark(baySill, stoneDark) +
          p.pencil(baySill, { color: p.accent, pressure: 0.58, angle: 3 }) +
          p.line(sillLip, { color: p.ink, weight: p.tiny ? 2 : "m" }) +
          (p.tiny ? "" : p.f(baySill)) +
          // Sanctuary lamp resting on the sill.
          p.dark(lampFoot + lampStem + lampBowl, stoneDark) +
          p.pencil(lampFoot + lampStem + lampBowl, { color: p.accent, pressure: 0.64, angle: 4 }) +
          (p.tiny
            ? p.line(lampFoot + lampBowl, { color: p.accent, weight: 1.6 })
            : p.line(lampFoot + lampBowl, { color: p.ink, weight: "m" }) +
              p.f(lampStem) +
              p.line(lampRim, { color: b.midFlame, weight: 1.2, opacity: 0.94 })) +
          // Focal flame: two suit pencils running straight up the flame (no diagonal candy-cane stripes in spent!).
          p.pencil(flameOuter, {
            color: b.deepFlame,
            pressure: 0.96,
            angle: flameAng,
            over: {
              color: b.vividFlame,
              pressure: 0.96,
              angle: flameAng + 2,
              fade: { from: [c, fy - 4], to: [c, fy - h * 0.92] },
            },
          }) +
          `<path d="${flameMid}" fill="${b.midFlame}" opacity="${p.tiny ? 0.92 : 0.88}"/>` +
          // Continuous smooth pale burnished core (no stepped bars!) + curved upward spine.
          `<path d="${flameCore}" fill="${coreCream}" opacity="${p.tiny ? 0.95 : 0.96}"/>` +
          (p.tiny
            ? ""
            : p.line(coreSpine, { color: "#FFFFFF", weight: 1.35, opacity: 0.9, taper: "end" }) +
              p.line(flameOuter, { color: b.midFlame, weight: "f", opacity: 0.74 }) +
              p.pencil(star4(c, apex + 14.5, 2.3, 0.24), { color: s.light, pressure: 1 })) +
          // Hanger stem & open ring.
          p.line(hangerStem, { color: p.ink, weight: p.tiny ? 2.4 : "m" }) +
          p.dark(hangerRing) +
          p.line(hangerRing, { color: p.ink, weight: p.tiny ? 1.8 : "f" }) +
          // Gleaming brass bell: gold body, pale burnished left highlight, ochre shade, suit-tinted lip & clapper.
          p.dark(bellBody, stoneDark) +
          p.pencil(bellBody, { color: p.accent, pressure: 0.76, angle: 84 }) +
          p.pencil(bellLitLeft, { color: p.light, pressure: 0.72, angle: 80, within: bellBody }) +
          p.pencil(bellRightShade, {
            color: brassDeep,
            pressure: 0.68,
            angle: 88,
            within: bellBody,
          }) +
          p.pencil(bellLipBand + bellMouth, { color: b.vividFlame, pressure: 0.78, angle: 3 }) +
          p.line(bellBody, { color: p.ink, weight: swBell }) +
          (p.tiny
            ? ""
            : p.line(bellShoulderGlint, {
                color: coreCream,
                weight: 1.5,
                opacity: 0.92,
                taper: "both",
              }) + p.f(`M${c - 8.6} ${by + 20.8}H${c + 8.6}`)) +
          p.pencil(circle(c, by + 28.2, p.tiny ? 3.2 : 2.7), { color: b.vividFlame, pressure: 1 }) +
          p.pencil(circle(c, by + 27.9, p.tiny ? 1.5 : 1.3), { color: coreCream, pressure: 1 })
        );
      })
      .join("");

    const innerPierSpines = piers
      .slice(1, 4)
      .map((x) => `M${x} ${spring + 1}V${shelf + 1}`)
      .join("");
    const pierCollars = piers
      .map((x) => `M${x - 4} ${spring - 1.4}H${x + 4}V${spring + 1.4}H${x - 4}Z`)
      .join("");
    const pierFootCaps = piers
      .map((x) => `M${x - 3.8} ${shelf + 2}H${x + 3.8}V${shelf - 0.5}H${x - 3.8}Z`)
      .join("");
    const spandrelStars = piers
      .slice(1, 4)
      .map((x) => star4(x, valleyY - 11, 2.4, 0.25))
      .join("");

    return (
      p.stars(
        starField([
          [10, 10, 1.2],
          [206, 10, 1.3],
          [108, 7, 1.4],
          [60, 9, 1],
          [156, 9, 1],
        ]),
      ) +
      // Arch stone lightly shaded in warm stone-brown (dark paper breathes through).
      p.dark(arcadeMass, stoneDark) +
      p.pencil(arcadeMass, { color: stoneWarm, pressure: 0.38, angle: -34 }) +
      bays +
      p.line(arcadeOutline, { color: p.ink, weight: swArch, restate: true }) +
      p.line(innerPierSpines, {
        color: p.ink,
        weight: p.tiny ? 2 : "m",
        opacity: p.tiny ? 0.8 : 0.78,
      }) +
      (p.tiny
        ? ""
        : p.dark(pierCollars + pierFootCaps, stoneDark) +
          p.pencil(pierCollars + pierFootCaps, { color: p.accent, pressure: 0.76, angle: 2 }) +
          p.x(pierCollars) +
          p.f(pierFootCaps) +
          p.pencil(spandrelStars, { color: p.light, pressure: 1 }))
    );
  },
  // Composed afresh for the standard 160×240 box: the painting does not use the wide `box` above.
  reference: (k) => {
    const [vx, vw] = [k.view.x, k.view.w];
    const stone = k.tone(k.local.stone);
    const brass = k.tone(k.local.brass);
    const gold = k.tone(k.local.gold);
    const white = "#FFFFFF";
    const [hw, rise, shoulder] = [34, 80, 45];
    // The wall is the Great Work's own wine-dark stone; grey is kept for the lit lips and sills.
    const wall = {
      lit: k.mix(stone.mid, k.suit.mid, 0.7),
      mid: k.mix(stone.shadow, k.suit.dark, 0.55),
      deep: k.mix(stone.deep, k.suit.deep, 0.7),
    };

    // Two niches over two: one flame of each suit, each lighting its own cell of the wall.
    const bays = [
      {
        c: 36,
        sill: 107,
        color: SUIT_SCHEMES.ember.accent,
        hot: k.local.ember,
        lean: 7,
        tall: 46,
        fat: 1.08,
        heat: 0.96,
      },
      {
        c: 124,
        sill: 107,
        color: SUIT_SCHEMES.tide.accent,
        hot: k.shift(SUIT_SCHEMES.tide.accent, 8, 1.1, 0.7),
        lean: -1.5,
        tall: 39,
        fat: 0.9,
        heat: 0.62,
      },
      {
        c: 36,
        sill: 200,
        color: k.mix(SUIT_SCHEMES.root.accent, "#58C846", 0.5),
        hot: k.shift(k.local.leaf, 0, 1.15, 0.9),
        lean: -6,
        tall: 43,
        fat: 1,
        heat: 0.66,
      },
      {
        c: 124,
        sill: 200,
        color: SUIT_SCHEMES.veil.accent,
        hot: k.shift(SUIT_SCHEMES.veil.accent, 0, 1.1, 0.72),
        lean: 3.5,
        tall: 35,
        fat: 1.16,
        heat: 0.6,
      },
    ].map((b) => {
      const base = b.sill - 12;
      const flame = (width: number, h: number, lean: number, lift = 0, w = width * b.fat) =>
        `M${b.c} ${base - lift}C${f1(b.c - w * 1.25)} ${f1(base - lift - h * 0.08)} ${f1(b.c - w)} ${f1(base - lift - h * 0.5)} ${f1(b.c + lean)} ${f1(base - lift - h)}` +
        `C${f1(b.c + w * 0.9)} ${f1(base - lift - h * 0.46)} ${f1(b.c + w * 1.25)} ${f1(base - lift - h * 0.08)} ${b.c} ${base - lift}Z`;
      return {
        ...b,
        base,
        niche: archPath(b.c, hw, b.sill - shoulder, b.sill - rise, b.sill, true),
        arch: archPath(b.c, hw, b.sill - shoulder, b.sill - rise, b.sill),
        slab: `M${b.c - 39} ${b.sill}H${b.c + 39}V${b.sill + 6.5}H${b.c - 39}Z`,
        bowl:
          `M${b.c - 15} ${base}C${b.c - 14} ${base + 7.4} ${b.c - 6} ${base + 9} ${b.c} ${base + 9}C${b.c + 6} ${base + 9} ${b.c + 14} ${base + 7.4} ${b.c + 15} ${base}Z` +
          `M${b.c - 3} ${base + 8.4}L${b.c - 8} ${b.sill}H${b.c + 8}L${b.c + 3} ${base + 8.4}Z`,
        outer: flame(11, b.tall, b.lean),
        body: flame(8.4, b.tall * 0.84, b.lean * 0.8, 0.6),
        inner: flame(5.8, b.tall * 0.62, b.lean * 0.6, 1.5),
        core: flame(3.2, b.tall * 0.36, b.lean * 0.3, 2.5),
        bell:
          `M${b.c - 4.6} ${b.sill - 65}C${b.c - 4.6} ${b.sill - 71.5} ${b.c - 2.6} ${b.sill - 74.5} ${b.c} ${b.sill - 74.5}` +
          `C${b.c + 2.6} ${b.sill - 74.5} ${b.c + 4.6} ${b.sill - 71.5} ${b.c + 4.6} ${b.sill - 65}L${b.c + 7.8} ${b.sill - 62.4}H${b.c - 7.8}Z`,
      };
    });
    const all = (pick: (b: (typeof bays)[number]) => string) => bays.map(pick).join("");
    // The bells are drawn small and hung larger, scaled from the point they hang by.
    const hang = (b: (typeof bays)[number], svg: string) =>
      `<g transform="translate(${b.c} ${b.sill - rise + 2}) scale(1.42) translate(${-b.c} ${-(b.sill - rise + 2)})">${svg}</g>`;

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
    const wallAll = `M${vx} 0H${vx + vw}V207H${vx}Z`;
    const floor = `M${vx} 207H${vx + vw}V240H${vx}Z`;

    const picture =
      `<rect x="${vx}" y="0" width="${vw}" height="240" fill="${k.lin(
        [0, 0],
        [0, 240],
        [
          [0, wall.deep],
          [0.45, wall.lit],
          [1, wall.mid],
        ],
      )}"/>` +
      k.soft(
        `<ellipse cx="80" cy="108" rx="130" ry="60" fill="${k.suit.bright}" opacity="0.16"/>` +
          `<rect x="${vx}" y="0" width="${vw}" height="22" fill="${k.suit.deep}" opacity="0.6"/>`,
        10,
      ) +
      blocks +
      // Each lamp's colour spills out of its niche onto the wall round it.
      bays.map((b) => k.glow(b.c, b.sill - 36, 56, b.color, 0.2)).join("") +
      // The floor: flagstones, the lower lamps pooling on them.
      k.fill(
        floor,
        k.lin(
          [0, 207],
          [0, 240],
          [
            [0, wall.lit],
            [1, wall.deep],
          ],
        ),
      ) +
      k.soft(k.fill(`M${vx} 207H${vx + vw}V210.5H${vx}Z`, stone.deep, 0.8), 1.2) +
      bays
        .slice(2)
        .map(
          (b) =>
            `<ellipse cx="${b.c}" cy="221" rx="54" ry="13" style="mix-blend-mode:screen" fill="${k.rad(
              [b.c, 221],
              54,
              [
                [0, b.color, 0.4],
                [0.5, b.color, 0.18],
                [1, b.color, 0],
              ],
            )}"/>`,
        )
        .join("") +
      bays
        .map(
          (b) =>
            // The recess: dark oxblood stone, the lamp's colour only where its light reaches.
            k.fill(
              b.niche,
              k.rad([b.c, b.sill - 20], 58, [
                [0, k.mix(b.color, k.suit.dark, 0.42)],
                [0.26, k.mix(b.color, k.suit.dark, 0.7)],
                [0.52, k.mix(b.color, k.suit.dark, 0.92)],
                [1, k.mix(k.suit.dark, k.suit.deep, 0.6)],
              ]),
            ) +
            // The inner face of the recess: a broad reveal of stone, dark under the crown and
            // taking the lamp's colour as it comes down to the sill.
            k.clip(
              b.niche,
              k.line(
                b.arch,
                k.lin(
                  [0, b.sill - rise],
                  [0, b.sill],
                  [
                    [0, k.mix(k.suit.dark, stone.shadow, 0.35)],
                    [0.5, k.mix(stone.shadow, b.color, 0.22)],
                    [1, k.mix(stone.mid, b.color, 0.5)],
                  ],
                ),
                13,
              ),
            ) +
            // The arch is carved stone, not a line: a broad surround, shadowed on its outer left
            // and under the crown, lit on the right, with only a breath of the lamp's colour.
            `<g transform="translate(-1.4 -1.2)">${k.line(b.arch, k.mix(stone.deep, k.suit.deep, 0.5), 7)}</g>` +
            k.line(
              b.arch,
              k.lin(
                [b.c - hw, b.sill - rise],
                [b.c + hw, b.sill],
                [
                  [0, k.mix(stone.shadow, k.suit.mid, 0.4)],
                  [0.45, k.mix(stone.mid, b.color, 0.1)],
                  [1, k.mix(stone.glint, b.color, 0.16)],
                ],
              ),
              6,
            ) +
            k.fill(circle(b.c, b.sill - rise - 0.6, 2.7), gold.glint) +
            // A small bell hangs in the crown of the arch.
            hang(
              b,
              k.line(`M${b.c} ${b.sill - rise + 2}V${b.sill - 74}`, brass.mid, 1.4) +
                k.fill(
                  b.bell,
                  k.lin(
                    [b.c - 6, 0],
                    [b.c + 6, 0],
                    [
                      [0, brass.lit],
                      [0.38, k.mix(brass.glint, white, 0.3)],
                      [0.7, brass.lit],
                      [1, brass.mid],
                    ],
                  ),
                ) +
                k.fill(circle(b.c, b.sill - 61.4, 1.5), brass.lit),
            ) +
            // The sill, lit along its top.
            k.fill(
              b.slab,
              k.lin(
                [0, b.sill],
                [0, b.sill + 6.5],
                [
                  [0, k.mix(stone.glint, b.color, 0.5)],
                  [0.3, k.mix(stone.lit, b.color, 0.35)],
                  [1, stone.shadow],
                ],
              ),
            ) +
            k.soft(
              k.fill(
                `M${b.c - 37} ${b.sill + 6.5}H${b.c + 37}V${b.sill + 10}H${b.c - 37}Z`,
                k.suit.deep,
                0.7,
              ),
              1.2,
            ) +
            `<ellipse cx="${b.c}" cy="${b.sill - 0.4}" rx="27" ry="3" fill="${k.mix(b.color, white, 0.4)}" opacity="0.8"/>` +
            // The lamp: a broad brass bowl on a foot, lit from above and on its left.
            k.fill(
              b.bowl,
              k.lin(
                [b.c - 15, 0],
                [b.c + 15, 0],
                [
                  [0, brass.lit],
                  [0.3, brass.glint],
                  [0.55, brass.lit],
                  [0.8, brass.mid],
                  [1, brass.shadow],
                ],
              ),
            ) +
            k.clip(
              b.bowl,
              k.fill(
                `M${b.c - 16} ${b.base + 5.4}H${b.c + 16}V${b.sill}H${b.c - 16}Z`,
                brass.shadow,
                0.6,
              ),
            ) +
            k.line(`M${b.c - 14.2} ${b.base}H${b.c + 14.2}`, k.mix(brass.glint, white, 0.4), 1.7) +
            // The flame, in its suit's own colour: four flat planes of paint, dark to light.
            k.glow(b.c, b.base - b.tall * 0.42, 24, b.color, 0.55) +
            k.soft(k.fill(b.outer, k.mix(b.hot, b.color, 0.45)), 0.9) +
            k.fill(b.body, b.color) +
            k.fill(b.inner, k.mix(b.color, white, 0.5)) +
            k.fill(b.core, k.mix(b.color, white, b.heat)),
        )
        .join("");

    return {
      picture,
      focus: [20, 216],
      salience:
        bays.map((b) => k.focus(b.c, b.sill - 30, 24, 38)).join("") +
        k.mark(
          all((b) => b.slab),
          0.6,
          1.5,
        ) +
        k.line(
          all((b) => b.arch),
          "#fff",
          9,
          0.55,
        ) +
        bays.map((b) => hang(b, k.mark(b.bell, 0.9, 2))).join(""),
      direction:
        k.dir(wallAll, 2, 0.8) +
        k.dir(floor, 2) +
        k.dir(
          all((b) => b.slab),
          0,
        ) +
        // Upright strokes in each recess, so the glow is not painted as rings round the flame.
        k.dir(
          all((b) => b.niche),
          86,
          0.7,
        ) +
        k.dir(
          all((b) => b.outer),
          88,
        ),
      crisp: k.mark(all((b) => b.inner + b.bowl)),
    };
  },
};
