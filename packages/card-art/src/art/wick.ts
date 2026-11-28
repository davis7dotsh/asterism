import { circle, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const f1 = (v: number) => Math.round(v * 10) / 10;

// Candlestick dish and finger-ring holder with dark-sky clearance in all crops.
const dish = "M36 194C36 184.5 124 184.5 124 194C124 205 36 205 36 194Z";
const dishLit =
  "M38 194C38 187.2 74 185.5 84 186.2C63 187.8 48 190.5 48 195C48 200 66 202.2 86 203C56 204 38 200.4 38 194Z";
const dishShadow =
  "M84 203.5C107 203 122 199.4 122 194C122 188.6 107 185.8 89 185.8C105 187.4 114 190.4 114 194.6C114 199.2 101 202.2 84 203.5Z";
const dishRimBack = "M45 193.5C54 188.2 106 188.2 115 193.5";
const dishRimCatch = "M44 196.2C56 201.4 98 201.8 112 196.8";
const baseShadow = "M55 193.5C55 190 105 190 105 193.5C105 198 55 198 55 193.5Z";
const dishShade = "M89 201.4C100 201 109 199.4 116 197M96 203.4C105 202.6 113 200.9 119 198.4";
const handle = `M123 194H131.5${circle(138, 194, 6.5)}`;

// Candle body: hand-melted pillar with a gentle saddle dip beside the wick and curved foot.
const body =
  "M61 140C61.5 137.4 67 136.8 72.5 138.4C76.5 139.6 83.5 139.8 88 138.4C93 137 98.5 137.8 99 140.4L99.5 191A19.5 4.8 0 0 1 60.5 191Z";
// Clean engraved tonal planes: one saturated suit lit side, midtone core, crisp shadow side.
const litPlane = "M60 136H78.5C77.2 152 76.2 171 75.8 197H60Z";
const shadowPlane = "M85.5 136H101V198H84.5C85.5 174 86 155 85.5 136Z";
const shadowFlutes =
  "M91 151C91.5 164 91.5 178 91.2 191M94 148C94.5 162 94.5 177 94.2 190.5M97 146C97.5 161 97.5 176 97.2 189.8";

// Melted wax basin at the scooped top rim.
const meltedPool =
  "M64 139.8C68.5 138 74 139.4 80 140C86 140.4 91.5 138.4 96 139.8C91.5 143 68.5 143 64 139.8Z";
const meltedCenter = "M72 140.4C76 139.1 84 139.1 88 140.4C84 141.9 76 141.9 72 140.4Z";
const meltedLipCenter = "M76 142.4C79 143 83.5 143 87 142";

// Two organic wax runs of clearly different lengths: broad-shouldered long left run + short right bead.
const dripLeft =
  "M65.4 139.9C67.1 142.9 67.8 149.4 67.6 156.8C67.4 161.6 67.8 165.2 69.2 167.2C70.6 169 73.2 168.2 73.8 165.6C74.3 163.2 73.2 158.6 73.2 152.8C73.2 147.4 74.2 143.2 75.8 141.1Z";
const dripLeftLine =
  "M66.4 141.4C67.6 144.8 67.8 150.4 67.6 156.8C67.4 161.6 67.8 165.2 69.2 167.2C70.6 169 73.2 168.2 73.8 165.6C74.3 163.2 73.2 158.6 73.2 152.8C73.2 147.9 74 144 75.2 142";
const dripLeftShadow =
  "M74.6 142.6C74.1 147.4 74.2 152.8 74.6 158.2C75.2 162.6 75.2 166.4 73.8 168.4C72.4 170 69.6 169.8 68.8 167.8C70.2 169 73.1 168.4 73.8 165.6C74.3 163.2 73.2 158.6 73.2 152.8C73.2 147.8 74 144.2 74.6 142.6Z";

const dripRight =
  "M87.4 140.9C88.2 143.5 88.2 147 88.6 149.8C89 152.4 91.4 152.6 92.2 150C92.8 147.8 92.4 144 93.4 140.3Z";
const dripRightLine =
  "M87.9 142C88.3 144.5 88.3 147.2 88.6 149.8C89 152.4 91.4 152.6 92.2 150C92.7 148 92.5 144.4 93.1 141.5";

// Flame: unmistakable luminous teardrop focal point with three clean value zones.
const flame =
  "M80 131.2C68.2 126.2 65.8 114.2 69.3 101.6C72.3 90.8 77.4 80.2 80 69.5C82.6 80.2 87.7 90.8 90.7 101.6C94.2 114.2 91.8 126.2 80 131.2Z";
const innerFlame =
  "M80 127.4C73.4 124 72.3 115.4 74.4 107C76.1 100.2 78.6 94.6 80 88.4C81.4 94.6 83.9 100.2 85.6 107C87.7 115.4 86.6 124 80 127.4Z";
const hotCore =
  "M80 125.2C76.8 123.2 76.4 118.4 77.6 113.8C78.5 110.2 79.4 107.6 80 104.6C80.6 107.6 81.5 110.2 82.4 113.8C83.6 118.4 83.2 123.2 80 125.2Z";

// Deliberate rising spark trail: one clean contour-weight S-curve carrying two growing sparks
// into a luminous tilted card silhouette with generous headroom under the arch.
const trail = "M80 67.2C83.8 62.6 83.8 58.2 80 54.6C76.2 51 76.2 46.6 80 42.6";

/** Wick: a lone candle whose rising spark trail crystallizes into a drawn card. Draw cards. */
export const wick: ArtPiece = {
  focus: [18, 208],
  draw: (p) => {
    const stars = starField([
      [22, 54, 1.1],
      [138, 48, 1.2],
      [24, 114, 0.9],
      [136, 110, 1.0],
      [20, 162, 1.0],
      [142, 154, 1.1],
      [36, 28, 0.85],
      [124, 26, 0.85],
    ]);

    // Twelve evenly spaced, strictly symmetric rays in alternating long/short pairs.
    // Elliptical inner gap frames the flame cleanly; lowest rays stay well above the candle shoulders.
    const rayAngles = [38, 55, 72, 89, 106, 123];
    const buildRays = (long: boolean) => {
      let d = "";
      for (let i = 0; i < rayAngles.length; i++) {
        if ((i % 2 === 0) !== long) continue;
        const deg = rayAngles[i]!;
        const r1x = long ? 54 : 41;
        const r1y = long ? 55 : 42;
        for (const sign of [-1, 1]) {
          const rad = (sign * deg * Math.PI) / 180;
          const x0 = f1(80 + 25 * Math.sin(rad));
          const y0 = f1(105 - 29 * Math.cos(rad));
          const x1 = f1(80 + r1x * Math.sin(rad));
          const y1 = f1(105 - r1y * Math.cos(rad));
          d += `M${x0} ${y0}L${x1} ${y1}`;
        }
      }
      return d;
    };
    const longRays = buildRays(true);
    const shortRays = buildRays(false);

    const NIGHT = "#0B0910";
    // The pillar is round: strokes run down it, the dish is flat: strokes run along it.
    const DOWN = 87;
    const ALONG = 4;

    // Rays: single flicks of the pale pencil, pressed at the flame end and lifted off outward.
    const raysLayer = p.tiny
      ? ""
      : p.line(longRays, {
          color: p.light,
          weight: p.size === "medium" ? 1.9 : 1.6,
          opacity: 0.85,
          taper: "end",
        }) +
        p.line(shortRays, {
          color: p.light,
          weight: p.size === "medium" ? 1.5 : 1.25,
          opacity: 0.6,
          taper: "end",
        });

    const dishLayer =
      p.k(handle) +
      p.dark(dish) +
      p.pencil(dish, { pressure: 0.3, angle: ALONG }) +
      // Lit near side: the accent pressed harder, then the pale pencil over it.
      p.pencil(dishLit, {
        pressure: 0.55,
        angle: ALONG,
        within: dish,
        over: { color: p.light, pressure: 0.22, angle: -20 },
      }) +
      // Far side and the candle's cast shadow: a dark pencil over the colour, not a grey veil.
      p.pencil(dishShadow, { color: NIGHT, pressure: 0.55, angle: ALONG, within: dish }) +
      p.pencil(baseShadow, { color: NIGHT, pressure: 0.62, angle: ALONG, within: dish }) +
      p.h(dishShade) +
      p.k(dish) +
      p.m(dishRimBack) +
      // Warm rim catch of flame colour grounding the candlestick plate.
      (p.tiny ? "" : p.line(dishRimCatch, { color: p.accent, opacity: 0.8 }));

    const candleLayer =
      p.dark(body) +
      // One tone ramp across the pillar: the accent pressed hard on the lit flank and lifting off
      // toward the shadow flank. Stroke density does what a left-to-right gradient used to.
      p.pencil(body, { pressure: 0.5, angle: DOWN }) +
      p.pencil(body, { pressure: 0.9, angle: DOWN, fade: { from: [58, 165], to: [94, 165] } }) +
      // The pale pencil burnished over the brightest strip.
      p.pencil(litPlane, {
        color: p.light,
        pressure: 0.42,
        angle: DOWN,
        within: body,
        fade: { from: [60, 165], to: [78, 165] },
      }) +
      // Shadow flank: a deep umber of the suit's own body tint laid over the colour, densest at
      // the far edge, then a little of the night pencil right at the edge. Never plain black.
      p.pencil(shadowPlane, {
        color: p.mix(p.body, NIGHT, 0.35),
        pressure: 0.92,
        angle: DOWN,
        within: body,
        fade: { from: [101, 165], to: [81, 165] },
      }) +
      p.pencil(shadowPlane, {
        color: NIGHT,
        pressure: 0.5,
        angle: DOWN - 6,
        within: body,
        fade: { from: [101, 165], to: [92, 165] },
      }) +
      p.h(shadowFlutes) +
      p.k(body) +
      // Melted wax basin catching direct candlelight.
      p.pencil(meltedPool, {
        pressure: 0.8,
        angle: ALONG,
        over: { color: p.light, pressure: 0.3, angle: ALONG + 14 },
      }) +
      p.lfill(meltedCenter, 0.55) +
      p.f(meltedLipCenter) +
      // Primary long lit-side wax run.
      (p.tiny ? "" : p.pencil(dripLeftShadow, { color: NIGHT, pressure: 0.45, angle: DOWN })) +
      p.dark(dripLeft) +
      p.pencil(dripLeft, {
        pressure: 0.82,
        angle: DOWN,
        over: { color: p.light, pressure: 0.2, angle: DOWN - 12 },
      }) +
      (p.tiny ? "" : p.m(dripLeftLine) + p.lfill(circle(70.8, 165.6, 1.1), 0.88)) +
      // Secondary short shadow-side wax run (omitted at tiny).
      (p.tiny
        ? ""
        : p.dark(dripRight) +
          p.pencil(dripRight, { pressure: 0.4, angle: DOWN }) +
          p.f(dripRightLine));

    const wickAndFlameLayer =
      // Short dark charred wick stopping cleanly at the flame base.
      p.line("M80 140.8C79.6 137.4 80.2 134.2 80 131", {
        color: NIGHT,
        weight: p.tiny ? 3.2 : 2.5,
      }) +
      (p.tiny
        ? ""
        : p.line("M80 140.6C79.6 137.4 80.2 134.2 80 131.2", { color: p.body, weight: 1 }) +
          p.afill(circle(80, 131.4, 1.1), 0.9)) +
      // Three zones, each burnished and stroked the way a flame rises: suit accent outside, the
      // pale tint inside, a bone-white heart.
      p.pencil(flame, { pressure: 1, angle: -82 }) +
      p.pencil(innerFlame, { color: p.light, pressure: 1, angle: -86 }) +
      p.pencil(hotCore, { color: p.ink, pressure: 0.96, angle: -88 }) +
      (p.tiny ? p.m(flame) : p.k(flame));

    // Crown destination: luminous tilted card silhouette with a blazing star on its face.
    // Larger and simplified at tiny (single bright suit fill, bone outline, bold star pip).
    const cardW = p.tiny ? 15.8 : 12.6;
    const cardH = p.tiny ? 21.2 : 17;
    const rect = (w: number, h: number, rx: number) =>
      `M${f1(-w / 2 + rx)} ${f1(-h / 2)}H${f1(w / 2 - rx)}Q${f1(w / 2)} ${f1(-h / 2)} ${f1(w / 2)} ${f1(-h / 2 + rx)}V${f1(h / 2 - rx)}Q${f1(w / 2)} ${f1(h / 2)} ${f1(w / 2 - rx)} ${f1(h / 2)}H${f1(-w / 2 + rx)}Q${f1(-w / 2)} ${f1(h / 2)} ${f1(-w / 2)} ${f1(h / 2 - rx)}V${f1(-h / 2 + rx)}Q${f1(-w / 2)} ${f1(-h / 2)} ${f1(-w / 2 + rx)} ${f1(-h / 2)}Z`;
    const cardFace = rect(cardW, cardH, p.tiny ? 2.1 : 1.5);
    const drawnCard =
      `<g transform="translate(81.2 34.4) rotate(10)">` +
      p.pencil(cardFace, { pressure: 1, angle: -48 }) +
      (p.tiny
        ? ""
        : p.pencil(rect(cardW - 2, cardH - 2, 0.9), {
            color: p.light,
            pressure: 0.36,
            angle: 30,
          })) +
      p.line(cardFace, { weight: p.tiny ? 2.8 : p.weight("m") }) +
      p.pencil(star4(0, 0, p.tiny ? 5.4 : 5.0, p.tiny ? 0.28 : 0.24), {
        color: p.ink,
        pressure: 1,
      }) +
      (p.tiny ? "" : p.lfill(star4(8.0, -8.5, 2.3, 0.24), 0.9)) +
      `</g>`;

    const trailLayer =
      p.glow(81, 36, 22, 0.45) +
      // Deliberate contour-weight rising S-curve linking flame tip cleanly to the drawn card.
      p.line(trail, { color: p.accent, weight: p.tiny ? 3.8 : f1(p.weight("k") * 0.95) }) +
      p.line(trail, {
        color: p.light,
        weight: p.tiny ? 1.6 : f1(p.weight("m") * 0.65),
        opacity: 0.95,
      }) +
      // Two clearly growing sparks climbing the S-curve into the crowning card.
      p.lfill(
        star4(82.6, 60.2, p.tiny ? 4.2 : 3.8, 0.26) + star4(77.4, 48.8, p.tiny ? 5.8 : 5.4, 0.24),
      ) +
      (p.tiny
        ? ""
        : p.pencil(star4(82.6, 60.2, 1.8, 0.28) + star4(77.4, 48.8, 2.8, 0.26), {
            color: p.ink,
            pressure: 0.96,
          })) +
      drawnCard;

    return (
      p.stars(stars) +
      p.glow(80, 105, 52, 0.48) +
      p.glow(80, 107, 26, 0.52) +
      raysLayer +
      dishLayer +
      candleLayer +
      wickAndFlameLayer +
      trailLayer
    );
  },
  reference: (k) => {
    const wax = k.tone(k.local.wax);
    const brass = k.tone(k.local.brass);
    const table = k.tone(k.local.darkWood);
    const warm = k.mix(k.local.flame, k.light, 0.3);
    const tableTop = `M${k.view.x} 196H${k.view.x + k.view.w}V240H${k.view.x}Z`;
    const cardFace = "M-6.3 -8.5H6.3V8.5H-6.3Z";
    const place = (svg: string) =>
      `<g transform="translate(81.4 39.5) rotate(10) scale(1.35)">${svg}</g>`;
    const starDots = [
      [22, 54],
      [138, 48],
      [24, 114],
      [136, 110],
      [14, 162],
      [146, 150],
      [36, 26],
      [124, 24],
      [-18, 80],
      [176, 88],
    ]
      .map(([x, y]) => circle(x!, y!, 1.5))
      .join("");

    const picture =
      // The drawn piece's rays become what a painter would make of them: a wide glow in the air.
      // The glow is the suit's own bright colour; only close to the flame does it turn warm.
      k.sky({
        horizon: 176,
        lift: 0.5,
        glow: { at: [80, 104], r: 98, color: k.suit.bright, strength: 0.6 },
      }) +
      k.glow(80, 106, 40, k.local.flame, 0.5) +
      // The table: dark wood in the suit's shadow, with the candle's pool of light on it.
      k.fill(
        tableTop,
        k.lin(
          [0, 196],
          [0, 240],
          [
            [0, table.mid],
            [1, table.deep],
          ],
        ),
      ) +
      `<ellipse cx="80" cy="203" rx="78" ry="13" fill="${k.rad([80, 203], 78, [
        [0, table.lit, 0.95],
        [0.5, table.lit, 0.4],
        [1, table.lit, 0],
      ])}"/>` +
      k.soft(
        k.fill("M40 200C40 194 132 194 132 201C132 208 40 208 40 200Z", table.deep, 0.8),
        2.2,
      ) +
      // Brass dish and its ring.
      k.line(handle, brass.mid, 3.3) +
      k.line("M133.4 191.2A6.5 6.5 0 0 1 141 188.4", brass.glint, 1.3) +
      k.fill(dish, k.shaded(brass, [40, 190], [124, 198])) +
      k.clip(
        dish,
        k.fill(dishLit, brass.lit, 0.75) +
          k.fill(dishShadow, brass.deep, 0.6) +
          k.soft(k.fill(baseShadow, brass.deep, 0.95), 1.2),
      ) +
      k.line(dishRimBack, brass.glint, 1.2, 0.85) +
      k.line(dishRimCatch, brass.lit, 1.3, 0.9) +
      // The pillar: cream wax, lit from above by its own flame, its far flank in the suit's shadow.
      k.fill(body, k.shaded(wax, [62, 160], [100, 164])) +
      k.clip(
        body,
        k.fill(
          "M56 132H104V172H56Z",
          k.lin(
            [0, 136],
            [0, 172],
            [
              [0, warm, 0.75],
              [1, warm, 0],
            ],
          ),
        ) +
          k.fill(
            "M56 168H104V198H56Z",
            k.lin(
              [0, 168],
              [0, 196],
              [
                [0, wax.shadow, 0],
                [1, wax.shadow, 0.7],
              ],
            ),
          ) +
          k.fill(litPlane, wax.glint, 0.35),
      ) +
      k.fill(meltedPool, wax.glint) +
      k.fill(meltedCenter, k.local.flameCore, 0.9) +
      k.fill(dripLeftShadow, wax.shadow, 0.8) +
      k.fill(dripLeft, wax.glint) +
      k.fill(dripRight, wax.mid) +
      // Wick and flame: the one warm accent, whatever the suit.
      k.line("M80 140.8C79.6 137.4 80.2 134.2 80 131", k.local.ink, 2.2) +
      k.soft(k.fill(flame, k.local.flameEdge, 0.7), 3) +
      k.fill(
        flame,
        k.rad(
          [80, 104],
          36,
          [
            [0, k.local.flame],
            [0.55, k.local.flameEdge],
            [1, k.local.ember],
          ],
          [80, 118],
        ),
      ) +
      k.fill(innerFlame, k.local.flame) +
      k.fill(hotCore, k.local.flameCore) +
      k.soft(
        `<ellipse cx="80" cy="129" rx="3.6" ry="2" fill="${k.mix("#5D8BFF", k.tint, 0.3)}" opacity="0.6"/>`,
        0.8,
      ) +
      // Sparks climbing into the drawn card.
      k.glow(81, 40, 24, warm, 0.45) +
      k.line(trail, k.local.flameEdge, 2.6) +
      k.line(trail, k.local.flameCore, 1.1) +
      k.fill(star4(82.6, 60.2, 4.4, 0.3) + star4(77.4, 48.8, 6, 0.28), k.local.flame) +
      k.fill(star4(82.6, 60.2, 2, 0.3) + star4(77.4, 48.8, 3, 0.28), k.local.flameCore) +
      place(
        k.fill("M-7.6 -9.8H7.6V9.8H-7.6Z", k.tone(k.local.parchment).shadow) +
          k.fill(cardFace, k.shaded(k.local.parchment, [0, 9], [0, -9])) +
          k.fill(star4(0, 0, 5.2, 0.26), k.tint),
      );

    return {
      picture,
      salience:
        k.focus(80, 106, 30, 46) +
        k.focus(81, 41, 20, 22, 0.9) +
        k.mark(body, 0.6, 2) +
        k.mark(dish, 0.45, 3) +
        k.mark(handle, 0.6, 3),
      // The air round the flame is left to the painter: it circles the light of its own accord.
      direction: k.dir(tableTop, 2) + k.dir(dish, 4) + k.dir(body, 88) + k.dir(flame, 90),
      // The flame's outer edge is left to the brush; only its heart and the card are kept exact.
      crisp: k.mark(innerFlame) + k.mark(hotCore) + place(k.mark(cardFace)),
      specks: k.fill(starDots, k.light),
    };
  },
};
