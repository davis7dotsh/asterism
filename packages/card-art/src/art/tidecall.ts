import { circle, type Pt, sample, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const NIGHT_DEEP = "#06090F";
const f1 = (v: number) => Math.round(v * 10) / 10;
const line = (pts: ReadonlyArray<Pt>) => "M" + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L");

/**
 * Rolling asymmetric ocean wave band: broad smooth troughs, gentle rising backs, steeper
 * forward-leaning fronts, gently lifted under `peakX` so the whole sea surges toward the moon.
 */
const oceanBand = (
  yBase: number,
  period: number,
  amp: number,
  phase: number,
  peakX: number,
  lift: number,
) => {
  const pts: Pt[] = [];
  for (let x = -100; x <= 260; x += 2) {
    const t = ((x + phase) / period) * Math.PI * 2;
    const d = (x - peakX) / 76;
    const swellLift = lift * Math.exp(-(d * d));
    // Asymmetric rolling wave: long smooth back, steeper front, rounded liquid crest (no sharp peaks).
    const wave = Math.sin(t + 0.52 * Math.sin(t));
    pts.push([x, yBase - swellLift - amp * wave]);
  }
  return pts;
};

/** Find local wave crest peaks within [xMin, xMax] so curling foam lips sit on exact peaks. */
const wavePeaks = (pts: ReadonlyArray<Pt>, xMin: number, xMax: number) => {
  const peaks: Pt[] = [];
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i]!;
    if (x < xMin || x > xMax) continue;
    if (y < pts[i - 1]![1] && y <= pts[i + 1]![1]) peaks.push([x, y]);
  }
  return peaks;
};

/**
 * Short, forward-curling woodcut wave lip perched on a crest peak (x, y).
 * Broad enough at `s >= 1.2` to survive the 72px tiny render; open taper, never a closed loop.
 */
const curlLip = (x: number, y: number, s = 1) =>
  `M${f1(x - 8 * s)} ${f1(y + 2.4 * s)}` +
  `C${f1(x - 2 * s)} ${f1(y - 2.4 * s)} ${f1(x + 5.2 * s)} ${f1(y - 3 * s)} ${f1(x + 8.6 * s)} ${f1(y + 1.2 * s)}` +
  `C${f1(x + 9.4 * s)} ${f1(y + 2.8 * s)} ${f1(x + 7.2 * s)} ${f1(y + 4 * s)} ${f1(x + 5.6 * s)} ${f1(y + 2.4 * s)}` +
  `C${f1(x + 5.2 * s)} ${f1(y + 1.2 * s)} ${f1(x + 3.4 * s)} ${f1(y + 0.4 * s)} ${f1(x - 0.8 * s)} ${f1(y + 0.8 * s)}` +
  `C${f1(x - 3.6 * s)} ${f1(y + 1.2 * s)} ${f1(x - 6 * s)} ${f1(y + 2 * s)} ${f1(x - 8 * s)} ${f1(y + 2.4 * s)}Z`;

/**
 * Horizontal moonlight water glint: one stroke of the pale pencil along the water, drawn with
 * `taper: "both"` so it swells in the middle and lifts off at each end. `h` bows it a little.
 */
const glint = (x: number, y: number, w: number, h: number) =>
  `M${f1(x - w)} ${f1(y)}Q${f1(x)} ${f1(y - h * 0.5)} ${f1(x + w)} ${f1(y)}`;

// --- Layer 1: Asymmetric, forward-leaning tidal swell heaped directly under the moon.
const swell = sample(
  [
    [-100, 170],
    [-24, 165],
    [10, 158],
    [36, 148],
    [66, 134],
    [91, 120],
    [104, 117],
    [116, 126],
    [130, 146],
    [152, 160],
    [182, 166],
    [260, 170],
  ],
  6,
);
// Asymmetric curling woodcut crest lip leaning forward off the moon-pulled peak (reads as water, never a dome cap).
const peakLip =
  "M85 125C92 115 103 111.5 112 116C117 118.5 118.5 124 114.5 127C111.5 129 108 127 109 124.2C109.6 122.4 108 120.5 104 120C98 119.5 91.5 122 85 125Z";
const peakFlick = "M113 119C119 123 123 129 125 134.5C120.5 130 116.5 126 112 123Z";

// --- Boat: seated firmly onto the rising swell slope, mid-tone suit-tinted hull so sail & hull
// read as one vessel at 72px and in spent/dim, with a dark halo keeping bow-to-crest crisp.
const hull =
  "M-24 -9C-21 4.5 -9 10.5 4 9.5C17 8.5 25 0 28 -11C19 -5.5 8 -3.5 -4 -4.5C-13 -5 -20 -6.5 -24 -9Z";
const hullGap =
  "M-28 -8C-24 10 -9 18.5 5 17.5C20 16.5 30 5 33 -9C22 -2 9 1 -4 0C-14 -0.8 -22 -3.5 -28 -8Z";
const hullKeel = "M-21 0C-15 6.5 -5 10 5 9C15 8 22 2 25 -5C17 1 7 4 -4 3.5C-11 3 -17 2 -21 0Z";
const gunwale = "M-22 -7.5C-12 -4.5 -1 -3.6 10 -4.5C17 -5.4 22 -7 26 -9.6";
const strake = "M-18 -1C-8 2.2 5 2.6 17 -1";
const sail = "M-2 -51C14 -41 25 -25 21 -10Q9 -13.5 -2 -11.5Q1.5 -30 -2 -51Z";
const sailShade = "M-2 -51Q1.5 -30 -2 -11.5L5 -12.2Q8 -29 4 -46Z";
const sailSeams = "M0.5 -38C8 -35 15 -30 19 -24M0.2 -25C8 -23 15 -20 20 -16";
const pennant = "M-2 -52.5C3 -54 9 -52.5 15 -54.5L11.5 -51.5L15 -49.2C9 -50.2 3 -49.2 -2 -49.5Z";
const lanternHook = "M-2 -18H-8.5V-16.5";
const lantern = "M-10.5 -15L-8.5 -16.8L-6.5 -15V-11L-8.5 -9.2L-10.5 -11Z";

const spray = [
  [95, 107, 1.2],
  [101, 100, 1.1],
  [108, 106, 1.35],
  [115, 111, 1.05],
  [90, 112, 0.9],
]
  .map(([x, y, r]) => circle(x!, y!, r!))
  .join("");

// Subtle stern wake + uphill bow waterline wave (medium/large) seating the hull into the swell.
const wake = "M38 153C27 157 16 160 4 163" + "M44 157C33 160 22 163 12 166";
const waterlineCut =
  "M41 148.5C53 146 67 141 81 133.5C86 131 91 129.5 94 131.5C88 134.5 80 138.5 68 143.5C57 148 48 150 41 148.5Z";

/**
 * Tidecall: the full moon draws the sea into a great heaped swell that lifts and carries a
 * lantern skiff across the tide. Move one of your cards within your mat.
 */
export const tidecall: ArtPiece = {
  focus: [18, 198],
  draw: (p) => {
    const mx = 100;
    const my = 52;
    const mr = 17.5;
    // Sea fills are cut to just past the art box: strokes laid off the card are wasted.
    const below = (pts: ReadonlyArray<Pt>) => {
      const seen = pts.filter(([x]) => x >= -14 && x <= 174);
      return line(seen) + "L174 252L-14 252Z";
    };

    // Water is stroked flat, along the surface; light falls in near-vertical strokes.
    const FLAT = 3;
    const FALL = 86;
    /**
     * One sea layer, built the way it would be in pencil: a deep sea tone as the dark ground (so
     * the strokes above never strobe against black), the accent pressed hard along the crest and
     * lifting off into the depth, then the pale pencil burnished just under the crest line.
     * `fade: { top }` follows the wave's own upper edge, which a top-to-bottom gradient never
     * could.
     */
    const DEEP = p.mix(NIGHT_DEEP, p.mix(p.body, p.accent, 0.3), 0.8);
    const sea = (pts: ReadonlyArray<Pt>, depth: number, glow: number) => {
      const d = below(pts);
      return (
        p.dark(d, DEEP) +
        p.pencil(d, { pressure: 0.62, angle: FLAT, fade: { top: depth } }) +
        p.pencil(d, { color: p.light, pressure: glow, angle: FLAT - 9, fade: { top: 9 } })
      );
    };
    /** Foam and spray: the pale pencil burnished along the water. Small bright accents, laid solid. */
    const foam = (d: string, pressure: number) =>
      p.pencil(d, { color: p.light, pressure: p.tiny ? pressure : 1, angle: FLAT + 8 });

    // --- Moon: full engraved disc with organic maria, crescent limb shade, and tidal pull rays.
    const moonDisc = circle(mx, my, mr);
    const maria =
      `M${mx - 11.5} ${my - 4}C${mx - 9.5} ${my - 9.8} ${mx - 2.8} ${my - 10.6} ${mx - 1} ${my - 6.8}C${mx + 1} ${my - 3} ${mx - 3.8} ${my + 1} ${mx - 5.8} ${my + 4.8}C${mx - 7.8} ${my + 7.8} ${mx - 12.5} ${my + 5.8} ${mx - 11.5} ${my - 4}Z` +
      `M${mx - 1} ${my + 5.8}C${mx + 2} ${my + 3.8} ${mx + 5.4} ${my + 5.8} ${mx + 4.4} ${my + 9.2}C${mx + 3} ${my + 12} ${mx - 1.4} ${my + 10.6} ${mx - 1} ${my + 5.8}Z`;
    const limb = `M${mx + 4.8} ${my - mr + 0.8}A${mr} ${mr} 0 0 1 ${mx + 4.8} ${my + mr - 0.8}A${mr * 1.25} ${mr * 1.25} 0 0 0 ${mx + 4.8} ${my - mr + 0.8}Z`;
    const terminator = [-12, -8, -4, 0, 4, 8, 12]
      .map((dy) => {
        const w = Math.sqrt(Math.max(0, mr * mr - dy * dy));
        return `M${f1(mx + w * 0.42)} ${f1(my + dy)}H${f1(mx + w - 1.4)}`;
      })
      .join("");
    const pullRays =
      `M${mx - 9} ${my + mr + 2}C${mx - 10} 87 ${mx - 13} 102 ${mx - 15} 122` +
      `M${mx} ${my + mr + 1}V116` +
      `M${mx + 9} ${my + mr + 2}C${mx + 10} 87 ${mx + 13} 102 ${mx + 15} 122`;

    const boat =
      `<g transform="translate(63 139.5) rotate(-14)">` +
      // Dark halo behind hull so bow tip cleanly interrupts the swell crest behind it at 72px tiny.
      // A dark gap under and round the hull: bare paper, so the boat reads as one shape before
      // the eye picks up the water's strokes.
      p.dark(hullGap, NIGHT_DEEP) +
      p.dark(hull, NIGHT_DEEP) +
      p.line(hull, { color: NIGHT_DEEP, weight: p.tiny ? 7.2 : 5 }) +
      // Mast, pennant, billowing sail, and tucked deck lantern.
      (p.tiny ? "" : p.lfill(pennant, 0.92)) +
      // Sail: a dark gap round it, then bone burnished along the cloth's fall, with the accent
      // hatched into its luff.
      p.line(sail, { color: NIGHT_DEEP, weight: p.tiny ? 0 : 4.6, pressed: false }) +
      p.pencil(sail, { color: p.ink, pressure: 1, angle: 66 }) +
      p.pencil(sailShade, { pressure: 0.3, angle: 80 }) +
      p.f(sailSeams) +
      p.m(sail) +
      p.k("M-2 -5V-53") +
      (p.tiny
        ? ""
        : p.f("M-2 -51L26 -10M-2 -11.5H21") +
          p.glow(-8.5, -13, 7.5, 0.65) +
          p.f(lanternHook) +
          p.lfill(lantern) +
          p.f(lantern)) +
      // Mid-tone suit-tinted hull fill (reads clearly with sail as one boat at 72px & spent/dim).
      p.ablend(hull, 0.44) +
      p.pencil(hullKeel, { color: NIGHT_DEEP, pressure: 0.5, angle: 8 }) +
      p.f(strake) +
      (p.tiny ? "" : p.lf(gunwale)) +
      p.m(hull) +
      `</g>`;

    // --- Layers 2 & 3: Regular rolling ocean waves with clear asymmetric forward-curling lips.
    // Phases align mid crests around x=24, 90 and foreground crests at x=44 and x=120 (lower right),
    // leaving a broad concave foreground trough directly under the moon (x≈94..100) for reflections.
    const midPts = oceanBand(174, 66, 5.4, 53, mx, 6);
    const nearPts = oceanBand(199, 76, 6.4, 45, mx, 3);

    const midPeaks = wavePeaks(midPts, 10, 152);
    const nearPeaks = wavePeaks(nearPts, 10, 154);

    const midFoam = midPeaks.map(([x, y]) => curlLip(x, y, 0.96)).join("");
    // Distinguish the lower-right foreground crest (x≈120) with a bold forward-curling lip (survives 72px tiny!).
    const nearFoam = nearPeaks.map(([x, y]) => curlLip(x, y, x > 80 ? 1.55 : 0.96)).join("");
    const nearHeroCurl = nearPeaks
      .filter(([x]) => x > 80)
      .map(([x, y]) => curlLip(x, y, 1.65))
      .join("");

    // Irregular reflected moonlight glitter path under the moon (bone/pale glints across all 3 layers).
    const swellGlints =
      glint(mx - 1, 134, 9.5, 1.8) +
      (p.tiny ? "" : glint(mx + 6, 144, 6, 1.4) + glint(mx - 5, 153, 8, 1.5));
    const midGlints =
      glint(mx + 2, 178, 13, 2.0) +
      (p.tiny ? "" : glint(mx - 7, 185, 7, 1.4) + glint(mx + 11, 184, 4.5, 1.1));
    const nearGlints =
      glint(mx - 3, 208, 19, 2.3) +
      (p.tiny ? "" : glint(mx + 4, 215, 11, 1.6) + glint(mx - 12, 213.5, 6, 1.2));

    const crestStroke = p.tiny ? 2.2 : p.weight("m");
    const glints = (d: string, weight: number, opacity: number) =>
      p.line(d, { color: p.light, weight: p.tiny ? weight * 1.5 : weight, opacity, taper: "both" });

    return (
      p.stars(
        starField([
          [20, 30, 1.3],
          [38, 56, 2.2],
          [60, 24, 1.1],
          [138, 28, 1.2],
          [146, 84, 2.0],
          [16, 98, 1.1],
        ]),
      ) +
      // Lunar mist: a soft scumble of the pale pencil falling from the moon, then three pull rays
      // linking the moon to the heaped crest, each gone over twice.
      // It is kept narrow, clear of the sail: the sail is the strongest light shape under the moon.
      p.scumble(mx + 3, 90, 15, 36, { color: p.light, pressure: 0.24, angle: FALL }) +
      p.line(pullRays, {
        color: p.light,
        weight: p.tiny ? 1.2 : 1.0,
        opacity: p.tiny ? 0.55 : 0.8,
        restate: true,
      }) +
      // Moon.
      p.glow(mx, my, 48, 0.72) +
      (p.tiny
        ? ""
        : p.line(circle(mx, my, mr + 5), { color: p.light, weight: 0.8, opacity: 0.45 }) +
          p.line(circle(mx, my, mr + 10), { color: p.light, weight: 0.6, opacity: 0.22 })) +
      // Disc: the pale pencil burnished, the accent hatched in for the seas and round the limb.
      p.pencil(moonDisc, { color: p.light, pressure: 1, angle: -32 }) +
      p.pencil(maria, { pressure: 0.42, angle: -32 }) +
      p.pencil(limb, { pressure: 0.3, angle: 58, within: moonDisc }) +
      (p.tiny ? "" : p.line(terminator, { color: p.accent, weight: 0.85, opacity: 0.65 })) +
      p.m(moonDisc) +
      // Layer 1: Great asymmetric heaped swell.
      sea(swell, 48, 0.3) +
      p.line(line(swell), { color: p.light, weight: crestStroke }) +
      foam(peakLip, 0.94) +
      (p.tiny ? "" : foam(peakFlick, 0.82)) +
      foam(spray, 0.92) +
      glints(swellGlints, 3.2, p.tiny ? 0.78 : 0.9) +
      // The water under and behind the hull is shaded back with the night pencil, so the boat
      // sits on a dark trough instead of a bright crest.
      p.scumble(60, 150, 40, 16, { color: NIGHT_DEEP, pressure: 1, angle: FLAT }) +
      // Boat seated cleanly on the rising swell, with subtle wake & uphill waterline cut at medium/large.
      p.lf(wake) +
      boat +
      (p.tiny ? "" : p.pencil(waterlineCut, { color: p.light, pressure: 0.36, angle: -22 })) +
      // Layer 2: Mid rolling ocean wave band.
      sea(midPts, 30, 0.46) +
      p.line(line(midPts), { color: p.light, weight: crestStroke }) +
      (p.tiny ? "" : foam(midFoam, 0.88)) +
      glints(midGlints, 3.4, p.tiny ? 0.84 : 0.9) +
      // Layer 3: Foreground rolling wave band with bold lower-right curling lip (survives 72px tiny).
      sea(nearPts, 34, 0.52) +
      p.line(line(nearPts), { color: p.light, weight: crestStroke }) +
      foam(p.tiny ? nearHeroCurl : nearFoam, 0.94) +
      glints(nearGlints, 3.8, p.tiny ? 0.88 : 0.92)
    );
  },
  reference: (k) => {
    const [mx, my, mr] = [100, 52, 17.5];
    const water = k.tone(k.local.water);
    const wood = k.tone(k.local.wood);
    const cloth = k.tone(k.local.sailcloth);
    const moonlight = k.mix(k.local.moon, k.light, 0.25);
    const [x0, x1] = [k.view.x - 2, k.view.x + k.view.w + 2];
    const seen = (pts: ReadonlyArray<Pt>) => pts.filter(([x]) => x >= x0 && x <= x1);
    const below = (pts: ReadonlyArray<Pt>) => `${line(seen(pts))}L${x1} 244L${x0} 244Z`;
    const every = (pts: ReadonlyArray<Pt>, step: number) =>
      seen(pts).filter((_, i) => i % step === 0);
    /** One band of sea: deep water, the crest's light worked down from its own edge, a pale crest line. */
    const sea = (pts: ReadonlyArray<Pt>, top: number, depth: number, glow: number) => {
      const d = below(pts);
      return (
        // The troughs belong to the suit; the lit faces keep the sea's own blue-green.
        k.fill(
          d,
          k.lin(
            [0, top],
            [0, top + depth],
            [
              [0, k.mix(water.mid, k.suit.mid, 0.4)],
              [1, k.mix(water.deep, k.suit.deep, 0.4)],
            ],
          ),
        ) +
        k.clip(d, k.soft(k.line(line(seen(pts)), water.lit, 16, glow), 5)) +
        k.line(line(seen(pts)), k.local.foam, 1.5, 0.9)
      );
    };
    const boat = (svg: string) => `<g transform="translate(63 139.5) rotate(-14)">${svg}</g>`;
    const midPts = oceanBand(174, 66, 5.4, 53, mx, 6);
    const nearPts = oceanBand(199, 76, 6.4, 45, mx, 3);
    const lips = (pts: ReadonlyArray<Pt>, s: number) =>
      wavePeaks(pts, -30, 190)
        .map(([x, y]) => curlLip(x, y, x > 80 && pts === nearPts ? 1.6 : s))
        .join("");
    const stars = starField([
      [20, 30, 1.6],
      [38, 56, 2.6],
      [60, 24, 1.5],
      [138, 28, 1.6],
      [146, 84, 2.4],
      [16, 98, 1.5],
      [-20, 60, 1.6],
      [178, 44, 1.6],
    ]);
    const maria =
      `M${mx - 11.5} ${my - 4}C${mx - 9.5} ${my - 9.8} ${mx - 2.8} ${my - 10.6} ${mx - 1} ${my - 6.8}C${mx + 1} ${my - 3} ${mx - 3.8} ${my + 1} ${mx - 5.8} ${my + 4.8}C${mx - 7.8} ${my + 7.8} ${mx - 12.5} ${my + 5.8} ${mx - 11.5} ${my - 4}Z` +
      `M${mx - 1} ${my + 5.8}C${mx + 2} ${my + 3.8} ${mx + 5.4} ${my + 5.8} ${mx + 4.4} ${my + 9.2}C${mx + 3} ${my + 12} ${mx - 1.4} ${my + 10.6} ${mx - 1} ${my + 5.8}Z`;
    const glints =
      glint(mx - 1, 134, 9.5, 1.8) +
      glint(mx + 6, 144, 6, 1.4) +
      glint(mx - 5, 153, 8, 1.5) +
      glint(mx + 2, 180, 13, 2) +
      glint(mx - 7, 187, 7, 1.4) +
      glint(mx - 3, 209, 19, 2.3) +
      glint(mx + 5, 217, 11, 1.6);
    const moonDisc = circle(mx, my, mr);

    const picture =
      k.sky({
        horizon: 160,
        lift: 0.55,
        glow: { at: [mx, my], r: 84, color: moonlight, strength: 0.5 },
      }) +
      // Moonlight falling to the heaped crest.
      k.soft(
        `<ellipse cx="${mx + 2}" cy="94" rx="15" ry="38" fill="${moonlight}" opacity="0.3"/>`,
        7,
      ) +
      // The moon: the lightest thing in the picture, cream against the suit's sky.
      k.fill(
        moonDisc,
        k.rad(
          [mx, my],
          mr,
          [
            [0, "#FFFDF2"],
            [0.7, k.local.moon],
            [1, k.mix(k.local.moon, k.tint, 0.3)],
          ],
          [mx - 5, my - 5],
        ),
      ) +
      k.soft(k.fill(maria, k.mix(k.local.slate, k.tint, 0.4), 0.5), 0.9) +
      // The great swell, lifted under the moon.
      sea(swell, 117, 80, 0.75) +
      k.soft(
        `<ellipse cx="${mx}" cy="137" rx="24" ry="13" fill="${k.local.foam}" opacity="0.4"/>`,
        5,
      ) +
      k.fill(peakLip + peakFlick + spray, k.local.foam) +
      k.soft(`<ellipse cx="58" cy="151" rx="38" ry="12" fill="${water.deep}" opacity="0.85"/>`, 4) +
      // Dark water between the bow and the breaking crest, so the boat never melts into the foam.
      k.soft(`<ellipse cx="90" cy="127" rx="9" ry="7" fill="${water.deep}" opacity="0.95"/>`, 1.6) +
      k.line(wake, k.local.foam, 1.3, 0.6) +
      // The skiff: warm wood, a cream sail catching the moon, one lantern.
      boat(
        k.line("M-2 -5V-53", wood.shadow, 1.8) +
          k.fill(pennant, k.tone(k.local.crimson).lit) +
          k.fill(sail, k.shaded(cloth, [20, -30], [-4, -30])) +
          k.fill(sailShade, cloth.shadow, 0.55) +
          // One warm ivory plane along the leech, where the moon catches the cloth.
          k.fill("M21 -10C25 -25 14 -41 -2 -51C11 -40 19 -26 16.6 -10.8Z", "#FFF4D6", 0.95) +
          k.glow(-8.5, -13, 11, k.local.flame, 0.8) +
          k.line(lanternHook, wood.deep, 0.9) +
          k.fill(lantern, k.local.flameCore) +
          k.fill(hull, k.shaded(wood, [0, -10], [0, 10])) +
          k.fill(hullKeel, wood.deep) +
          k.fill("M10 6.5C17 5 23 -1 27 -9.5C24 0 19 6.5 10 9Z", k.suit.deep, 0.75) +
          k.line(gunwale, wood.glint, 1.1, 0.9),
      ) +
      k.fill(waterlineCut, k.local.foam, 0.45) +
      // Nearer water, darker and richer as it comes forward.
      sea(midPts, 166, 46, 0.7) +
      k.fill(lips(midPts, 1), k.local.foam, 0.95) +
      sea(nearPts, 190, 50, 0.8) +
      k.fill(lips(nearPts, 1), k.local.foam) +
      k.line(glints, moonlight, 2.2, 0.9);

    return {
      picture,
      salience:
        k.focus(66, 122, 40, 44) +
        k.focus(mx, my, 27, 27, 0.85) +
        k.mark(peakLip, 0.8, 3) +
        k.mark(lips(nearPts, 1), 0.5, 2),
      direction:
        // Broad oblique patches across the moon's face; the sky is left to the painter.
        k.dir(moonDisc, -32) +
        k.dir(below(swell), 0, 0.9) +
        k.flow(
          every(swell, 5).map(([x, y]) => [x, y + 12] as const),
          34,
        ) +
        k.flow(
          every(midPts, 4).map(([x, y]) => [x, y + 9] as const),
          26,
        ) +
        k.flow(
          every(nearPts, 4).map(([x, y]) => [x, y + 12] as const),
          34,
        ) +
        boat(k.dir(sail, 52) + k.dir(hull, -10)),
      // The moon's rim is left soft: it is a light, not an object.
      crisp: boat(k.mark(sail) + k.mark(hull) + k.mark(lantern, 1, 1)),
      specks: k.fill(stars, k.light),
    };
  },
};
