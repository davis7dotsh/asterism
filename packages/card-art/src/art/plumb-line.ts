import { circle, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const DARK = "#060810";
const f1 = (v: number) => Math.round(v * 10) / 10;

const cx = 80;
// Water horizon sits well behind the ripple ring so the still dark pool has clear perspective depth.
const waterY = 143;
const touchY = 169;

/** Elliptical arc on (x, y) with radii (rx, ry) between angles a0 and a1 in degrees. */
const eArc = (x: number, y: number, rx: number, ry: number, a0: number, a1: number) => {
  const r0 = (a0 * Math.PI) / 180;
  const r1 = (a1 * Math.PI) / 180;
  const x0 = f1(x + rx * Math.cos(r0));
  const y0 = f1(y + ry * Math.sin(r0));
  const x1 = f1(x + rx * Math.cos(r1));
  const y1 = f1(y + ry * Math.sin(r1));
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  return `M${x0} ${y0}A${f1(rx)} ${f1(ry)} 0 ${large} 1 ${x1} ${y1}`;
};

const ellipse = (x: number, y: number, rx: number, ry: number) =>
  `M${f1(x - rx)} ${f1(y)}A${f1(rx)} ${f1(ry)} 0 1 0 ${f1(x + rx)} ${f1(y)}A${f1(rx)} ${f1(ry)} 0 1 0 ${f1(x - rx)} ${f1(y)}Z`;

// Taut plumb cord hanging dead straight from top edge down to the suspension ring.
const cordTop = `M${cx} -8V66.5`;
const ringOuter = circle(cx, 70.5, 4.4);
const ringInner = circle(cx, 70.5, 2.0);

// Turned stepped brass cap, bevelled collar, and tapered conical plumb bob kissing the water at (80, 169).
const capNeck = `M73 74.5H87L90 80.5H70Z`;
const capCollar = `M64 80.5C64 78.2 96 78.2 96 80.5V86.2C96 88.8 64 88.8 64 86.2Z`;
const bobBody = `M63 86.2C57.8 90.2 56.2 97 58 104.2L59.4 108.5L${cx} ${touchY}L100.6 108.5L102 104.2C103.8 97 102.2 90.2 97 86.2Z`;
const bobGrooveUpper = "M58.3 103.6C68 107.6 92 107.6 101.7 103.6";
const bobGrooveLower = "M59.4 107.8C68.5 111.4 91.5 111.4 100.6 107.8";
const bobUpperCrown = "M64 86.5C71 89.2 89 89.2 96 86.5";
const bobTipCollar = "M76.5 156.5C78.4 157.6 81.6 157.6 83.5 156.5";

// Highlight ridge & shadow flank on the turned conical brass bob.
const bobLitStrip = `M68.5 87.5C65.4 94 65 100.5 66.2 106.5L78.4 164.5L74.2 107C72.8 100.5 73.2 94 75 88.2Z`;
const bobShadowFlank = `M82.5 86H104V${touchY + 2}H80L83.5 108Z`;
const bobSpecularLine = "M69.6 89.5C67.4 95 67.2 101 68.4 106.5L78.6 162";

// Single elliptical ripple ring spreading outward from the point of contact (80, 169).
const rippleRx = 52;
const rippleRy = 12.2;
const rippleFull = ellipse(cx, touchY, rippleRx, rippleRy);
const rippleFrontLeft = eArc(cx, touchY, rippleRx, rippleRy, 72, 174);
const rippleFrontRight = eArc(cx, touchY, rippleRx, rippleRy, 8, 66);
const rippleBackLeft = eArc(cx, touchY, rippleRx, rippleRy, 190, 290);
const rippleBackRight = eArc(cx, touchY, rippleRx, rippleRy, 306, 354);
const rippleInnerTrough = ellipse(cx, touchY, rippleRx - 4.2, rippleRy - 1.4);
const meniscusRing = ellipse(cx, touchY, 5.2, 1.5);

/** Plumb Line: a brass plumb bob hanging dead straight on a taut cord over still dark water, its point kissing the surface and sending out one ring of ripples. */
export const plumbLine: ArtPiece = {
  focus: [22, 206],
  draw: (p) => {
    const waterDraw = `M-14 ${waterY}H174V250H-14Z`;
    const waterHorizon = `M-14 ${waterY}H174`;
    const waterDeep = p.mix(p.body, DARK, 0.56);
    const bobDeep = p.mix(p.body, DARK, 0.42);
    const FLAT = 2;

    const skyLayer =
      p.stars(
        starField([
          [22, 34, 1.1],
          [138, 30, 1.2],
          [130, 68, 1.7],
          [26, 84, 1.0],
          [144, 114, 1.0],
          [18, 118, 0.9],
        ]),
      ) +
      p.scumble(cx, 116, 42, 46, { color: p.accent, pressure: 0.24, angle: 86 }) +
      p.glow(cx, 118, 42, 0.52, p.light);

    const waterLayer =
      p.dark(waterDraw, waterDeep) +
      p.pencil(waterDraw, {
        color: p.mix(p.body, p.accent, 0.32),
        pressure: 0.62,
        angle: FLAT,
        fade: { top: 44 },
      }) +
      p.line(waterHorizon, { color: p.light, weight: p.tiny ? 1.8 : 1.0, opacity: 0.52 }) +
      // Subtle vertical reflection of the brass bob below the point.
      (p.tiny
        ? ""
        : p.scumble(cx, 194, 12, 22, { color: p.accent, pressure: 0.34, angle: FLAT }) +
          p.line("M72 184H88M75 192H85M77 200H83", {
            color: p.light,
            weight: 1.2,
            opacity: 0.52,
            taper: "both",
          })) +
      // One crisp elliptical ring of ripples radiating from the contact point.
      p.line(rippleInnerTrough, {
        color: DARK,
        weight: p.tiny ? 3.2 : 2.2,
        opacity: 0.72,
        pressed: false,
      }) +
      p.line(rippleFull, {
        color: p.accent,
        weight: p.tiny ? 3.0 : 2.0,
        opacity: 0.78,
      }) +
      p.line(rippleFrontLeft + rippleFrontRight, {
        color: p.light,
        weight: p.tiny ? 2.6 : 1.85,
        opacity: 0.96,
        taper: "both",
      }) +
      (p.tiny
        ? ""
        : p.line(rippleBackLeft, {
            color: p.light,
            weight: 1.35,
            opacity: 0.72,
            taper: "both",
          })) +
      p.pencil(meniscusRing, { color: "#FFFFFF", pressure: 0.98 });

    const cordAndBobLayer =
      // Taut vertical cord.
      p.line(cordTop, { color: p.body, weight: p.tiny ? 5.6 : 4.2, pressed: false }) +
      p.line(cordTop, { color: p.ink, weight: p.tiny ? 2.4 : 1.75, pressed: false }) +
      // Suspension ring.
      p.dark(ringOuter, bobDeep) +
      p.m(ringOuter) +
      p.dark(ringInner, p.body) +
      // Cap & turned collar.
      p.line(capNeck + capCollar + bobBody, {
        color: p.body,
        weight: p.weight("k") + 2.2,
        pressed: false,
      }) +
      p.dark(capNeck + capCollar + bobBody, bobDeep) +
      p.pencil(capNeck, { color: p.accent, pressure: 0.8, angle: 88 }) +
      p.pencil(capCollar, {
        color: p.accent,
        pressure: 0.88,
        angle: 3,
        over: {
          color: p.light,
          pressure: 0.48,
          angle: -4,
          fade: { from: [64, 83], to: [88, 83] },
        },
      }) +
      // Main conical brass body: strong left-to-right metallic turn.
      p.pencil(bobBody, { color: p.accent, pressure: 0.82, angle: 86 }) +
      p.pencil(bobBody, {
        color: p.light,
        pressure: 0.9,
        angle: 88,
        fade: { from: [60, 118], to: [86, 118] },
      }) +
      p.pencil(bobLitStrip, {
        color: "#FFFFFF",
        pressure: 0.92,
        angle: 88,
        within: bobBody,
      }) +
      p.pencil(bobShadowFlank, {
        color: bobDeep,
        pressure: 0.88,
        angle: 86,
        within: bobBody,
        fade: { from: [102, 118], to: [78, 118] },
      }) +
      p.pencil(bobShadowFlank, {
        color: DARK,
        pressure: 0.56,
        angle: 82,
        within: bobBody,
        fade: { from: [103, 118], to: [90, 118] },
      }) +
      // Turned grooves, collar lines, and specular ridge.
      (p.tiny
        ? ""
        : p.line(bobGrooveUpper, { color: DARK, weight: 1.5, opacity: 0.85 }) +
          p.line(bobGrooveLower, { color: p.light, weight: 1.1, opacity: 0.82 }) +
          p.line(bobUpperCrown, { color: p.light, weight: 1.0, opacity: 0.72 }) +
          p.line(bobTipCollar, { color: DARK, weight: 1.0, opacity: 0.72 }) +
          p.line(bobSpecularLine, {
            color: "#FFFFFF",
            weight: 1.4,
            opacity: 0.94,
            taper: "both",
          })) +
      p.m(capNeck + capCollar) +
      p.k(bobBody);

    return skyLayer + waterLayer + cordAndBobLayer;
  },
  reference: (k) => {
    const vx0 = k.view.x;
    const vx1 = k.view.x + k.view.w;
    const waterFull = `M${vx0 - 2} ${waterY}H${vx1 + 2}V246H${vx0 - 2}Z`;
    const horizonLine = `M${vx0 - 2} ${waterY}H${vx1 + 2}`;

    // Natural materials: gleaming warm brass/gold focal accent over deep cool dark still water.
    const brass = k.tone(k.local.brass);
    const gold = k.tone(k.local.gold);
    const copper = k.tone(k.local.copper);
    const rope = k.pale(k.local.rope, 0.82);
    const deepWater = k.tone(k.local.deepWater);
    const water = k.tone(k.local.water);

    const bobBounce = k.mix(k.suit.bright, k.light, 0.35);

    // Liquid wave crest tones: water-sky tinted rather than a stark uniform wire hoop,
    // with bright specular catches on the front-left and right wave shoulders.
    const crestMid = k.mix(k.light, water.lit, 0.32);
    const crestBright = k.mix(k.light, "#FFFFFF", 0.45);
    const rippleCrestFrontL = k.taper(
      rippleFrontLeft,
      [0.5, 2.1, 2.8, 2.2, 0.5],
      crestBright,
      0.86,
    );
    const rippleCrestFrontR = k.taper(rippleFrontRight, [0.4, 1.9, 2.3, 0.5], crestMid, 0.8);
    const rippleCrestBackL = k.taper(rippleBackLeft, [0.3, 1.7, 1.4, 0.3], k.suit.haze, 0.68);
    const rippleCrestBackR = k.taper(rippleBackRight, [0.3, 1.2, 0.3], k.suit.haze, 0.46);
    const rippleCrestMask =
      k.taperPath(rippleFrontLeft, [1.0, 2.8, 3.2, 2.6, 1.0]) +
      k.taperPath(rippleFrontRight, [0.9, 2.4, 2.8, 0.9]) +
      k.taperPath(rippleBackLeft, [0.8, 2.2, 1.8, 0.8]) +
      k.taperPath(rippleBackRight, [0.7, 1.6, 0.7]);

    // Soft vertical reflection of the brass bob shimmering in the still dark water below the tip.
    const reflCone = `M78.5 ${touchY + 2}L66 218H94L81.5 ${touchY + 2}Z`;

    // Lit-to-shadow groove gradient so the turned equatorial groove behaves like real metal, not a black stripe.
    const groovePaint = k.lin(
      [58, 105],
      [102, 105],
      [
        [0, copper.mid],
        [0.34, copper.shadow],
        [0.72, brass.deep],
        [1, k.suit.deep],
      ],
    );
    const tipCollarPaint = k.lin(
      [76, 156],
      [84, 156],
      [
        [0, copper.mid],
        [0.45, copper.shadow],
        [1, brass.deep],
      ],
    );

    const stars = starField([
      [20, 32, 1.2],
      [140, 28, 1.3],
      [128, 66, 1.5],
      [24, 86, 1.1],
      [-18, 54, 1.2],
      [176, 58, 1.2],
    ]);

    const picture =
      // 1. Quiet moody suit twilight sky: darkest above, soft atmospheric lift near the distant water horizon.
      k.sky({
        horizon: waterY - 4,
        lift: 0.4,
        patches: 9,
        glow: { at: [cx, 114], r: 88, color: k.suit.bright, strength: 0.46 },
      }) +
      // Soft atmospheric mist right along the horizon so the dark water plane cuts cleanly across.
      k.soft(
        `<ellipse cx="${cx}" cy="${waterY - 3}" rx="130" ry="13" fill="${k.suit.haze}" opacity="0.32"/>`,
        6,
      ) +
      // Subtle warm radiance immediately behind the brass plumb bob.
      k.glow(cx, 116, 42, k.local.gold, 0.28) +
      // 2. Still dark glassy water plane (full k.view width) with clear depth behind the ripple.
      k.fill(
        waterFull,
        k.lin(
          [0, waterY],
          [0, 240],
          [
            [0, k.mix(deepWater.shadow, k.suit.dark, 0.48)],
            [0.2, k.mix(deepWater.deep, k.suit.deep, 0.52)],
            [0.65, k.mix(k.suit.deep, "#050B12", 0.55)],
            [1, "#050910"],
          ],
        ),
      ) +
      k.line(horizonLine, k.suit.haze, 1.3, 0.38) +
      // Subtle watery shimmer reflection of the warm brass bob directly beneath its point.
      k.clip(
        waterFull,
        k.soft(
          k.fill(
            reflCone,
            k.lin(
              [0, touchY + 2],
              [0, 222],
              [
                [0, k.local.gold, 0.64],
                [0.4, brass.mid, 0.34],
                [1, brass.deep, 0],
              ],
            ),
          ),
          3.2,
        ) +
          // Horizontal water glints breaking the warm reflection.
          k.taper("M73 176Q80 177.2 87 176", [0.4, 1.6, 0.4], gold.lit, 0.68) +
          k.taper("M69 188Q80 189.6 91 188", [0.4, 1.8, 0.4], brass.lit, 0.54) +
          k.taper("M72 199Q80 200.2 88 199", [0.4, 1.4, 0.4], brass.mid, 0.42) +
          // 3. Single liquid ring of ripples spreading out from the point (80, 169).
          // Soft dark trough shadow beside the liquid wave crest, then broken painterly crest arcs.
          k.soft(k.line(rippleInnerTrough, "#03060C", 4.6, 0.85), 1.5) +
          k.soft(k.line(rippleFull, water.lit, 3.8, 0.45), 1.8) +
          rippleCrestFrontL +
          rippleCrestFrontR +
          rippleCrestBackL +
          rippleCrestBackR +
          // Crisp warm-pale surface-tension glint right where the brass point kisses the water.
          k.glow(cx, touchY, 15, k.local.flameCore, 0.34) +
          k.soft(
            k.fill(ellipse(cx, touchY, 8.2, 2.3), k.mix(k.light, k.local.gold, 0.35), 0.68),
            1.0,
          ) +
          k.fill(meniscusRing, "#FFF9DE", 0.9),
      ) +
      // 4. Taut dead-straight vertical braided cord from top edge down to the brass ring.
      k.line(`M${cx + 0.8} -4V67`, rope.shadow, 2.9) +
      k.line(`M${cx - 0.5} -4V67`, rope.glint, 1.65) +
      // Small cord knot tying onto the suspension ring.
      k.fill(circle(cx, 65.5, 2.6), rope.shadow) +
      k.fill(circle(cx - 0.7, 65, 1.35), rope.glint, 0.85) +
      // 5. Gleaming turned brass plumb bob — the unmistakable warm focal accent!
      k.line(ringOuter, brass.lit, 2.8) +
      k.line("M76.5 68A4.4 4.4 0 0 1 82.5 66.5", "#FFF5C6", 1.3, 0.88) +
      k.fill(
        capNeck,
        k.lin(
          [70, 77],
          [90, 77],
          [
            [0, gold.lit],
            [0.32, "#FFF3BE"],
            [0.64, brass.mid],
            [1, brass.deep],
          ],
        ),
      ) +
      k.fill(
        capCollar,
        k.lin(
          [64, 83],
          [96, 83],
          [
            [0, brass.lit],
            [0.24, "#FFF5C4"],
            [0.54, gold.lit],
            [0.82, copper.shadow],
            [1, brass.deep],
          ],
        ),
      ) +
      k.line("M65.5 81.4C73 83.4 87 83.4 94.5 81.4", "#FFF8D4", 1.35, 0.82) +
      // Main conical plumb bob body with rich metallic cylindrical shading.
      k.fill(
        bobBody,
        k.lin(
          [56, 118],
          [104, 118],
          [
            [0, brass.mid],
            [0.18, gold.lit],
            [0.34, "#FFF4C2"],
            [0.54, k.local.brass],
            [0.78, copper.shadow],
            [0.92, brass.deep],
            [1, bobBounce],
          ],
        ),
      ) +
      k.clip(
        bobBody,
        k.soft(
          k.fill(
            "M56 85H104V92H56Z",
            k.lin(
              [0, 85],
              [0, 92],
              [
                [0, brass.deep, 0.68],
                [1, brass.deep, 0],
              ],
            ),
          ),
          1.0,
        ) +
          // Gleaming vertical highlight ribbon down the left meridian of the turned brass cone.
          k.soft(k.fill(bobLitStrip, "#FFF8D8", 0.88), 1.0) +
          k.taper(bobSpecularLine, [1.5, 2.3, 1.7, 0.5], "#FFFFFF", 0.9) +
          // Turned equatorial groove shaded across the cone's light-to-shadow turn.
          k.line(bobGrooveUpper, groovePaint, 1.85, 0.88) +
          k.line(bobGrooveLower, "#FFF2BA", 1.45, 0.82) +
          // Subtle cool reflected rim along the far-right tapered edge.
          k.taper("M100.5 106L82.5 162", [1.7, 1.2, 0.4], bobBounce, 0.5) +
          // Subtle turned tip collar near the point.
          k.line(bobTipCollar, tipCollarPaint, 1.2, 0.74),
      );

    return {
      picture,
      salience:
        k.focus(cx, 114, 34, 48) +
        k.focus(cx, touchY, 56, 18, 0.92) +
        k.mark(cordTop, 0.85, 2.0) +
        k.mark(ringOuter + capNeck + capCollar + bobBody, 0.96, 2.0) +
        k.mark(rippleCrestMask, 0.88, 1.8),
      direction:
        k.dir(waterFull, 1, 0.85) +
        k.around(cx, touchY, rippleRx + 10, rippleRy + 6, 0.92) +
        k.dir(`M${cx - 5} 0H${cx + 5}V68H${cx - 5}Z`, 90) +
        k.dir(capCollar, 2) +
        k.dir(bobBody, 88),
      crisp:
        k.mark(bobBody) +
        k.mark(capCollar + capNeck, 0.95) +
        k.mark(`M${cx - 1.4} 0H${cx + 1.4}V68H${cx - 1.4}Z`, 0.9) +
        k.mark(meniscusRing, 0.9),
      specks: k.fill(stars, k.light),
    };
  },
};
