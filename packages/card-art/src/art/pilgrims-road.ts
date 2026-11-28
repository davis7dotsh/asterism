import { PALETTE } from "../palette.ts";
import { circle, type Pt, rays, sample, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

// Sky and terrain palette: dark twilight zenith warming to rose dusk behind the gate,
// hills as two overlapping scumbled purples leaving bare dark paper in the valleys.
const SKY_TOP = "#0B0514";
const SKY_LOW = "#68304E";
const SKY_HORIZON = "#BA6A50";

const PURPLE_HI = "#70518A";
const PURPLE_MID = "#482B66";
const PURPLE_DEEP = "#26123B";
const HILL_NEAR = "#0C0415";
const SHADOW = "#06020C";

// Road: pale burnish stroked ALONG the S-bend, thinning into the distance.
const ROAD_TOP = "#FFFDF2";
const ROAD_UPPER = "#F4E5BE";
const ROAD_MID = "#D8C6A2";
const ROAD_SHADE = "#7D6857";

const PORTAL_CORE = "#FFFDF6";
const PORTAL_MID = "#FFE38A";
const PORTAL_EDGE = "#B66A1E";
const BRASS_DEEP = PALETTE.goldDeep;

const f1 = (v: number) => Math.round(v * 10) / 10;

const perspectiveRoad = (pts: ReadonlyArray<Pt>, widthAt: (y: number) => number, bias = 0) => {
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i]!;
    const w = widthAt(y);
    left.push([x - w + w * bias, y]);
    right.push([x + w + w * bias, y]);
  }
  const poly = (list: ReadonlyArray<Pt>) => list.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L");
  return {
    left,
    right,
    outline: `M${poly(left)}L${poly([...right].reverse())}Z`,
    leftRail: `M${poly(left)}`,
    rightRail: `M${poly(right)}`,
    rails: `M${poly(left)}M${poly(right)}`,
  };
};

/** A single smooth curve running along the length of the S-bend road at lateral offset `u` in [-1..1]. */
const roadLane = (pts: ReadonlyArray<Pt>, widthAt: (y: number) => number, u: number) =>
  "M" +
  pts
    .map(([x, y]) => {
      const w = widthAt(y);
      return `${f1(x + w * u)} ${f1(y)}`;
    })
    .join("L");

/** Pilgrim's Road: a winding pale-burnished salt road past seven wayside lanterns to a glowing gate shrine. */
export const pilgrimsRoad: ArtPiece = {
  box: { w: 216, h: 172 },
  draw: (p) => {
    const cx = 108;
    const xL = p.tiny ? -26 : -10;
    const xR = p.tiny ? 242 : 226;
    const yBot = p.tiny ? 238 : 180;
    const yTop = p.tiny ? -64 : -10;

    // --- Five stepped terrain ridges interleaved with the winding road.
    const farRidge = `M${xL} 70C2 56 28 53 54 63C74 71 92 74 108 73C124 74 142 69 162 59C188 49 214 55 ${xR} 68`;
    const shrineRidge = `M${xL} 88C8 83 44 84 74 79C90 76 126 76 142 79C172 84 208 82 ${xR} 87`;
    const midLeftSpur = `M${xL} 95C10 92 42 93 68 99C84 103 100 110 118 119C128 124 138 128 148 132`;
    const midRightSpur = `M${xR} 105C206 103 178 110 156 121C140 129 126 134 110 138`;
    const nearLeftBank = `M${xL} 132C12 135 44 146 72 162C84 169 92 178 100 ${yBot}`;
    const nearRightBank = `M${xR} 136C206 140 176 151 150 166C138 173 128 182 120 ${yBot}`;

    const farShape = `${farRidge}L${xR} 86H${xL}Z`;
    const shrineShape = `${shrineRidge}L${xR} 106H${xL}Z`;
    const midLeftShape = `${midLeftSpur}L148 142H${xL}Z`;
    const midRightShape = `${midRightSpur}L110 148H${xR}Z`;
    const nearLeftShape = `${nearLeftBank}H${xL}Z`;
    const nearRightShape = `${nearRightBank}H${xR}Z`;
    const skyPath = `${farRidge}L${xR} ${yTop}H${xL}Z`;

    // --- Hero winding salt road.
    const knots: ReadonlyArray<Pt> = p.tiny
      ? [
          [108, 82],
          [98, 90],
          [79, 99],
          [96, 108],
          [126, 115],
          [142, 123],
          [130, 136],
          [108, 154],
          [102, 174],
          [98, 206],
          [106, 238],
        ]
      : [
          [108, 82],
          [98, 90],
          [79, 99],
          [96, 108],
          [126, 115],
          [142, 123],
          [130, 136],
          [108, 154],
          [102, 174],
          [100, 184],
        ];
    const per = 7;
    const centre = sample(knots, per);
    const roadW = (y: number) => 7.4 + 35.5 * Math.pow(Math.max(0, (y - 82) / 90), 1.48);

    const segUpper = centre.slice(0, 17);
    const segMid = centre.slice(14, 38);
    const segNear = centre.slice(35);

    // Road drawn with LONG strokes turning through the S-bend (never horizontal stairs/piano keys!):
    // heavy pale burnish in the foreground/lit crown, thinning into the distance, dark shadow edge on right.
    const drawRoadSegment = (pts: ReadonlyArray<Pt>, isNear: boolean, isUpper = false) => {
      const full = perspectiveRoad(pts, roadW);
      const lit = perspectiveRoad(pts, (y) => roadW(y) * 0.84, -0.11);
      const crown = perspectiveRoad(pts, (y) => roadW(y) * 0.44, -0.14);

      if (p.tiny) {
        return (
          p.line(full.rails, { color: SHADOW, weight: 5.8, pressed: false }) +
          p.dark(full.outline, ROAD_SHADE) +
          `<path d="${lit.outline}" fill="${ROAD_UPPER}"/>` +
          `<path d="${crown.outline}" fill="${ROAD_TOP}" opacity="0.72"/>` +
          p.line(full.leftRail, { color: p.ink, weight: 3.2 }) +
          p.line(full.rightRail, { color: SHADOW, weight: 2.4, opacity: 0.9 })
        );
      }

      // Uneven, organic pale burnish turning through the S-bend (no mechanical parallel stripes or hard shadow strip).
      const litLanes = isUpper
        ? roadLane(pts, roadW, -0.35) + roadLane(pts, roadW, 0.1)
        : roadLane(pts, roadW, -0.56) + roadLane(pts, roadW, -0.18) + roadLane(pts, roadW, 0.16);
      const shadeEdge = roadLane(pts, roadW, 0.72) + roadLane(pts, roadW, 0.88);
      const laneW = isNear ? 4.4 : isUpper ? 1.5 : 2.6;

      return (
        p.line(full.rails, { color: SHADOW, weight: p.weight("k") + 1.8, pressed: false }) +
        `<path d="${full.outline}" fill="${ROAD_MID}"/>` +
        `<path d="${lit.outline}" fill="${ROAD_UPPER}" opacity="${isUpper ? 0.95 : 0.88}"/>` +
        `<path d="${crown.outline}" fill="${ROAD_TOP}" opacity="${isNear ? 0.82 : isUpper ? 0.88 : 0.78}"/>` +
        `<path d="${litLanes}" fill="none" stroke="${ROAD_TOP}" stroke-width="${f1(laneW)}" stroke-linecap="round" stroke-linejoin="round" opacity="${isNear ? 0.65 : 0.56}"/>` +
        p.line(shadeEdge, {
          color: ROAD_SHADE,
          weight: isNear ? 2.4 : 1.5,
          opacity: 0.62,
          dash: isNear ? "14 6 9 4" : "8 4",
        }) +
        p.line(full.leftRail, { color: p.ink, weight: "k", restate: true }) +
        p.line(full.rightRail, { color: SHADOW, weight: p.weight("m") * 1.1, opacity: 0.85 })
      );
    };

    const glints =
      p.size === "large"
        ? [10, 24, 44, 54]
            .map((i) => {
              const pt = centre[i];
              if (!pt) return "";
              const s = 1.2 + (i / 60) * 1.3;
              return star4(f1(pt[0] + (i % 2 ? 2.4 : -2.6)), f1(pt[1]), f1(s), 0.28);
            })
            .join("")
        : "";

    // --- Monumental Gate Shrine (warm golden focal accent).
    const columns = "M83 78V47H93.5V78ZM122.5 78V47H133V78Z";
    const innerJambs = "M90.5 78V48H93.5V78ZM122.5 78V48H125.5V78Z";
    const colDetails = "M83 52H93.5M122.5 52H133M83 73H93.5M122.5 73H133M87.5 52V73M128.5 52V73";
    const lintel = "M77 47V41.5H139V47Z";
    const eave = "M74 41.5L79 38H137L142 41.5Z";
    const crest = "M94 38L101 34H115L122 38Z";
    const finials = "M79 38L81.5 33.5L84 38ZM132 38L134.5 33.5L137 38Z";
    const keystone = "M103.5 35H112.5L111 47H105Z";
    const stepTop = "M80 78H136V81H80Z";
    const stepLow = "M77 81H139V84H77Z";
    const portalArch = "M93.5 78V58.5C93.5 48.5 122.5 48.5 122.5 58.5V78Z";
    const portalInnerArch = "M97 78V59.5C97 52 119 52 119 59.5V78Z";
    const keyhole = "M108 54.4A5.1 5.1 0 1 1 107.9 54.4ZM104.8 63L101.6 78H114.4L111.2 63Z";

    // --- Seven wayside lanterns: crisp warmth at the pane + light strokes on nearby ground/road (no boxy halos!).
    const lanterns: ReadonlyArray<readonly [number, number, number]> = [
      [164, 157, 9.8],
      [62, 147, 9.0],
      [176, 128, 7.8],
      [88, 130, 6.7],
      [156, 109, 5.7],
      [46, 103, 5.0],
      [133, 96, 4.4],
    ];

    const drawLantern = ([x, y, s]: readonly [number, number, number], idx: number) => {
      const sw = p.tiny
        ? Math.min(2.4, Math.max(1.2, s * 0.32))
        : Math.max(0.85, p.weight("m") * (0.65 + s * 0.036));
      const plinthW = s * 0.92;
      const shaftW = s * 0.44;
      const headW = s * 0.68;
      const capW = s * 0.92;
      const shaftTop = y - s * 1.06;
      const headTop = y - s * 2.02;
      const roofPeak = y - s * 2.52;
      const winCy = y - s * 1.54;

      const base = `M${f1(x - plinthW)} ${f1(y)}H${f1(x + plinthW)}V${f1(y + s * 0.28)}H${f1(x - plinthW)}Z`;
      const shaft = `M${f1(x - shaftW * 1.15)} ${f1(y)}L${f1(x - shaftW)} ${f1(shaftTop)}H${f1(x + shaftW)}L${f1(x + shaftW * 1.15)} ${f1(y)}Z`;
      const chamber = `M${f1(x - headW)} ${f1(shaftTop)}V${f1(headTop)}H${f1(x + headW)}V${f1(shaftTop)}Z`;
      const roof = `M${f1(x - capW)} ${f1(headTop)}L${f1(x)} ${f1(roofPeak)}L${f1(x + capW)} ${f1(headTop)}Z`;
      const win = `M${f1(x - headW * 0.64)} ${f1(shaftTop - s * 0.08)}V${f1(headTop + s * 0.34)}A${f1(headW * 0.64)} ${f1(headW * 0.64)} 0 0 1 ${f1(x + headW * 0.64)} ${f1(headTop + s * 0.34)}V${f1(shaftTop - s * 0.08)}Z`;
      const flame = star4(x, winCy, s * 0.5, 0.28);

      // A few light radiating strokes around the pane + warm strokes on the ground beside the lantern (no boxy scumble!).
      const paneRays = p.tiny ? "" : rays(x, winCy, 6, s * 0.72, s * 1.32, 30);
      const groundWarmth =
        !p.tiny && idx < 4
          ? `M${f1(x - s * 1.5)} ${f1(y + s * 0.35)}H${f1(x + s * 1.5)}` +
            `M${f1(x - s * 1.05)} ${f1(y + s * 0.58)}H${f1(x + s * 1.05)}`
          : "";

      return (
        (groundWarmth
          ? p.line(groundWarmth, { color: p.light, weight: 1.1, opacity: 0.48, taper: "both" })
          : "") +
        (paneRays
          ? p.line(paneRays, { color: p.accent, weight: 0.9, opacity: 0.56, taper: "end" })
          : "") +
        p.dark(base + shaft + chamber + roof, SHADOW) +
        p.pencil(roof, { color: p.accent, pressure: 0.72, angle: 4 }) +
        p.pencil(base, { color: BRASS_DEEP, pressure: 0.72, angle: 2 }) +
        p.line(base + shaft + chamber + roof, { color: p.accent, weight: f1(sw) }) +
        `<path d="${win}" fill="${PORTAL_MID}" opacity="0.95"/>` +
        p.pencil(flame, { color: PORTAL_CORE, pressure: 1 })
      );
    };

    // --- Seven-star sky asterism.
    const asterism: ReadonlyArray<Pt> = [
      [20, 44],
      [44, 27],
      [68, 28],
      [108, 16],
      [148, 26],
      [172, 20],
      [196, 36],
    ];
    const asterOuter = `M20 44L44 27L68 28M148 26L172 20L196 36`;
    const asterInner = `M68 28L108 16L148 26`;

    return (
      // --- Sky: bare dark zenith paper, one dusk plum + warm horizon scumble behind the shrine.
      p.dark(skyPath, SKY_TOP) +
      p.scumble(cx, 64, 90, 17, { color: SKY_LOW, pressure: 0.34, angle: -3 }) +
      p.scumble(cx, 69, 54, 10, { color: SKY_HORIZON, pressure: 0.38, angle: 2 }) +
      p.stars(
        starField([
          [14, 14, 1.0],
          [32, 11, 0.9],
          [58, 12, 1.0],
          [84, 15, 0.85],
          [132, 14, 0.9],
          [158, 10, 1.0],
          [186, 11, 1.1],
          [206, 20, 0.95],
          [12, 52, 0.85],
          [204, 48, 0.85],
        ]),
      ) +
      (p.tiny
        ? ""
        : p.line(asterOuter, { color: p.light, weight: "f", opacity: 0.72, dash: "2.3 2.8" }) +
          p.line(asterInner, {
            color: p.light,
            weight: p.weight("f") * 0.78,
            opacity: 0.5,
            dash: "2 3.2",
          })) +
      asterism
        .filter(([x]) => x !== cx)
        .map(([x, y]) =>
          p.pencil(star4(x, y, p.tiny ? 2.5 : 3.2, 0.24), { color: p.light, pressure: 1 }),
        )
        .join("") +
      // Crowning Guiding Star (#4).
      p.glow(cx, 16, 15, 0.72, p.accent) +
      p.line(rays(cx, 16, 8, 8.5, 13.5, 22.5), { color: p.light, weight: "f", taper: "end" }) +
      p.pencil(star4(cx, 16, p.tiny ? 8.8 : 7.8, 0.22), { color: p.light, pressure: 1 }) +
      p.pencil(star4(cx, 16, 4.0, 0.28), { color: PORTAL_CORE, pressure: 1 }) +
      // --- Layer 1: Far hills — two broad lilac scumbles along crests, bare dark plum below.
      p.dark(farShape, PURPLE_DEEP) +
      p.scumble(36, 65, 48, 12, { color: PURPLE_HI, pressure: 0.44, angle: -8 }) +
      p.scumble(180, 62, 48, 12, { color: PURPLE_HI, pressure: 0.44, angle: 10 }) +
      (p.tiny ? "" : p.line(farRidge, { color: p.ink, weight: 0.9, opacity: 0.34 })) +
      // --- Layer 2: Shrine hilltop ridge — quieter plum scumble leaving bare dark paper in valleys.
      p.dark(shrineShape, HILL_NEAR) +
      p.scumble(48, 86, 48, 10, { color: PURPLE_MID, pressure: 0.4, angle: -5 }) +
      p.scumble(168, 86, 48, 10, { color: PURPLE_MID, pressure: 0.4, angle: 6 }) +
      p.line(shrineRidge, { color: p.ink, weight: p.tiny ? 1.4 : 1.0, opacity: 0.44 }) +
      // --- Road Upper Run + warm gate spill.
      drawRoadSegment(segUpper, false, true) +
      p.scumble(cx, 86, 20, 7, { color: p.light, pressure: 0.48, angle: 2 }) +
      // --- Layer 3a: Mid-Left Hill Spur — single focused two-purple passage, dark paper below.
      p.dark(midLeftShape, HILL_NEAR) +
      p.scumble(36, 106, 48, 14, { color: PURPLE_MID, pressure: 0.42, angle: 12 }) +
      p.line(midLeftSpur, { color: p.ink, weight: p.tiny ? 1.6 : 1.05, opacity: 0.5 }) +
      // --- Road Mid Run.
      drawRoadSegment(segMid, false) +
      // --- Layer 3b: Mid-Right Hill Spur — opposite angle passage, dark paper below.
      p.dark(midRightShape, HILL_NEAR) +
      p.scumble(182, 116, 46, 14, { color: PURPLE_MID, pressure: 0.4, angle: -12 }) +
      p.line(midRightSpur, { color: p.ink, weight: p.tiny ? 1.6 : 1.05, opacity: 0.5 }) +
      // --- Layer 4: Foreground framing banks (bare dark paper with crisp crest line).
      p.dark(nearLeftShape, HILL_NEAR) +
      p.line(nearLeftBank, { color: p.ink, weight: p.tiny ? 1.5 : 1.0, opacity: 0.38 }) +
      p.dark(nearRightShape, HILL_NEAR) +
      p.line(nearRightBank, { color: p.ink, weight: p.tiny ? 1.5 : 1.0, opacity: 0.38 }) +
      // --- Road Foreground Run (sweeping pale burnish along the S-bend).
      drawRoadSegment(segNear, true) +
      (glints ? p.pencil(glints, { color: p.light, pressure: 0.9 }) : "") +
      // --- Monumental Glowing Gate Shrine (warm gold accent).
      p.glow(cx, 60, 26, 0.6, p.accent) +
      p.dark(stepLow + stepTop, SHADOW) +
      p.pencil(stepLow, { color: BRASS_DEEP, pressure: 0.72, angle: 2 }) +
      p.pencil(stepTop, { color: p.accent, pressure: 0.68, angle: 2 }) +
      p.line(stepLow + stepTop, { color: p.accent, weight: p.tiny ? 1.6 : "m" }) +
      p.dark(columns + lintel + eave + crest + finials, SHADOW) +
      p.pencil(columns, { color: BRASS_DEEP, pressure: 0.74, angle: 88 }) +
      p.pencil(lintel, { color: p.accent, pressure: 0.78, angle: 2 }) +
      p.pencil(eave + crest + finials, { color: p.accent, pressure: 0.84, angle: 3 }) +
      p.pencil(innerJambs, { color: p.light, pressure: 0.8, angle: 88 }) +
      p.line(columns + lintel + eave + crest + finials, {
        color: p.accent,
        weight: p.tiny ? 2.4 : "k",
        restate: true,
      }) +
      p.f(colDetails) +
      p.dark(portalArch, PORTAL_EDGE) +
      p.pencil(portalArch, {
        color: PORTAL_MID,
        pressure: 0.94,
        angle: 86,
        fade: { at: [cx, 66], r: 22, hold: 0.35 },
      }) +
      p.line(portalArch, { color: p.ink, weight: p.tiny ? 2.0 : "m" }) +
      (p.tiny ? "" : p.line(portalInnerArch, { color: PORTAL_EDGE, weight: "f", opacity: 0.82 })) +
      `<path d="${keyhole}" fill="${PORTAL_CORE}"/>` +
      (p.tiny ? "" : p.line(keyhole, { color: PORTAL_EDGE, weight: 0.85, opacity: 0.75 })) +
      p.dark(keystone, SHADOW) +
      p.pencil(keystone, { color: p.accent, pressure: 0.9, angle: 88 }) +
      p.line(keystone, { color: p.ink, weight: p.tiny ? 1.5 : "m" }) +
      p.pencil(star4(cx, 41, 2.4, 0.26), { color: p.light, pressure: 1 }) +
      // --- Seven Wayside Lanterns (back-to-front).
      lanterns
        .map((l, idx) => ({ l, idx }))
        .reverse()
        .map(({ l, idx }) => drawLantern(l, idx))
        .join("")
    );
  },
  // Composed afresh for the standard 160×240 box: the painting does not use the wide `box` above.
  reference: (k) => {
    const [vx, xR] = [k.view.x, k.view.x + k.view.w];
    const stone = k.tone(k.local.stone);
    const brass = k.tone(k.local.brass);
    const gold = k.tone(k.local.gold);
    const moss = k.tone(k.local.moss);
    // The road: pale chalk under the last of the dusk light, the palest thing after the lights.
    const pale = k.mix(k.local.chalk, k.suit.haze, 0.2);
    const road = {
      lit: pale,
      mid: k.mix(pale, k.suit.mid, 0.34),
      shadow: k.mix(pale, k.suit.dark, 0.62),
    };

    // Five ranges of hills, back to front: blue and pale far off, wine-dark close to.
    const ranges = [
      `M${vx} 90C-14 78 12 72 36 80C52 86 64 88 80 85C104 80 126 70 150 76C170 81 186 86 ${xR} 82V240H${vx}Z`,
      `M${vx} 106C-8 102 28 100 52 91C70 84 80 73.5 92 73C104 73.5 116 85 136 93C160 101 184 101 ${xR} 105V240H${vx}Z`,
      `M${vx} 124C0 116 30 113 58 119C84 125 100 129 124 125C150 120 176 113 ${xR} 119V240H${vx}Z`,
      `M${vx} 152C-4 146 30 147 60 155C90 163 120 161 146 151C166 144 184 143 ${xR} 149V240H${vx}Z`,
      `M${vx} 188C0 182 24 185 48 195C70 204 96 207 126 197C152 188 178 183 ${xR} 189V240H${vx}Z`,
    ];
    // Each range is broken into overlapping slopes: a lit face falling one way, a shadowed one
    // the other, so the hills are not flat bands.
    const slopes: ReadonlyArray<readonly [range: number, d: string, lit: boolean, deg: number]> = [
      [1, `M${xR} 105C184 101 160 101 136 93C128 97 123 104 120 114H${xR}Z`, false, -14],
      [1, `M${vx} 106C-8 102 28 100 52 91C56 98 58 106 58 116H${vx}Z`, true, 12],
      [2, `M${vx} 124C0 116 30 113 58 119C74 123 86 132 96 147H${vx}Z`, true, 16],
      [2, `M${xR} 119C176 113 150 120 124 125C132 132 138 140 140 150H${xR}Z`, false, -13],
      [3, `M${vx} 152C-4 146 30 147 60 155C50 164 44 174 42 186H${vx}Z`, false, 14],
      [3, `M${xR} 149C184 143 166 144 146 151C134 157 126 168 122 184H${xR}Z`, true, -17],
      [4, `M${vx} 188C0 182 24 185 48 195C40 208 36 222 36 240H${vx}Z`, true, 16],
    ];
    const far = k.mix(k.local.indigo, k.suit.haze, 0.3);
    const plum = k.mix(k.local.wine, k.local.violet, 0.2);
    const hills: ReadonlyArray<readonly [crest: string, foot: string, top: number]> = [
      // Each crest is dark against the paler mist lying at the foot of the range behind it, and
      // every range back is a step lighter and bluer.
      [k.mix(far, k.suit.mid, 0.22), k.mix(far, k.suit.haze, 0.3), 74],
      [k.mix(plum, k.suit.mid, 0.35), k.mix(plum, k.suit.haze, 0.34), 73],
      [k.mix(k.local.wine, k.suit.dark, 0.3), k.mix(k.local.wine, k.suit.bright, 0.5), 113],
      [k.mix(k.suit.dark, k.suit.mid, 0.25), k.mix(k.suit.mid, k.suit.bright, 0.3), 143],
      [k.mix(k.suit.deep, moss.shadow, 0.25), k.suit.deep, 182],
    ];

    const knots: ReadonlyArray<Pt> = [
      [92, 73],
      [88, 82],
      [72, 94],
      [84, 108],
      [112, 120],
      [124, 137],
      [100, 156],
      [62, 176],
      [52, 200],
      [66, 224],
      [82, 246],
    ];
    const centre = sample(knots, 7);
    const roadW = (y: number) => 2.1 + 28 * Math.pow(Math.max(0, (y - 73) / 170), 1.75);
    const from = (y: number) => centre.filter((pt) => pt[1] >= y);
    const stretch = (y: number) => {
      const pts = from(y);
      return {
        body: perspectiveRoad(pts, roadW).outline,
        // The right-hand side of the road lies in the shadow of its own bank.
        shade: perspectiveRoad(pts, (v) => roadW(v) * 0.3, 2.3).outline,
        ruts: roadLane(pts, roadW, -0.34) + roadLane(pts, roadW, 0.22),
      };
    };
    const whole = stretch(0);
    const paintRoad = (y: number) => {
      const s = stretch(y);
      return (
        k.fill(
          s.body,
          k.lin(
            [0, 73],
            [0, 240],
            [
              // Gold where the shrine's light lies on it, cool and dim through the middle hills,
              // warm cream at the viewer's feet.
              [0, k.mix(road.lit, k.local.flame, 0.6)],
              [0.1, k.mix(road.lit, k.local.flame, 0.2)],
              [0.34, k.mix(road.mid, k.local.violet, 0.14)],
              [0.62, k.mix(road.lit, road.mid, 0.4)],
              [1, k.mix(k.local.chalk, k.local.parchment, 0.45)],
            ],
          ),
        ) +
        k.clip(
          s.body,
          k.fill(s.shade, road.shadow, 0.75) + k.line(s.ruts, road.mid, 1.4, y > 140 ? 0.8 : 0),
        )
      );
    };

    // Wayside lanterns, alternating sides, smaller with distance.
    const lanterns = [
      [86, 1],
      [97, -1],
      [112, 1],
      [128, -1],
      [147, 1],
      [169, -1],
      [198, 1],
    ].map(([y, side]) => {
      const towardRoad = -side!;
      const pt = centre.reduce((best, c) =>
        Math.abs(c[1] - y!) < Math.abs(best[1] - y!) ? c : best,
      );
      const s = 0.55 + ((y! - 73) / 170) * 2.2;
      const x = f1(pt[0] + side! * (roadW(y!) + 3 + s * 3.2));
      return {
        x,
        y: y!,
        s,
        towardRoad,
        lamp: circle(x, f1(y! - 10 * s), Math.max(1.7, 2.8 * s)),
      };
    });

    const cypress = (x: number, y: number, h: number) =>
      `M${x} ${y}C${f1(x - h * 0.2)} ${f1(y - h * 0.2)} ${f1(x - h * 0.16)} ${f1(y - h * 0.7)} ${x} ${f1(y - h)}C${f1(x + h * 0.16)} ${f1(y - h * 0.7)} ${f1(x + h * 0.2)} ${f1(y - h * 0.2)} ${x} ${y}Z`;
    const treesFar = cypress(24, 117, 17) + cypress(33, 118, 12) + cypress(152, 121, 15);
    const treesNear =
      cypress(-2, 152, 30) + cypress(10, 151, 21) + cypress(148, 153, 27) + cypress(166, 149, 18);

    // The shrine, lit from the left by the last of the sky and from inside by its lamp.
    const sx = (x: number) => f1(92 + (x - 92) * 1.38);
    const sy = (y: number) => f1(73.6 + (y - 73.6) * 1.38);
    const steps = `M${sx(73)} 73.6H${sx(111)}V${sy(70)}H${sx(73)}Z`;
    const pillarL = `M${sx(77)} ${sy(70)}V${sy(51.5)}H${sx(82)}V${sy(70)}Z`;
    const pillarR = `M${sx(102)} ${sy(70)}V${sy(51.5)}H${sx(107)}V${sy(70)}Z`;
    const pillars = pillarL + pillarR;
    const cella = `M${sx(82)} ${sy(70)}V${sy(51.5)}H${sx(102)}V${sy(70)}Z`;
    const door = `M${sx(86)} ${sy(70)}V${sy(58.5)}C${sx(86)} ${sy(52)} ${sx(98)} ${sy(52)} ${sx(98)} ${sy(58.5)}V${sy(70)}Z`;
    const lintel = `M${sx(74.5)} ${sy(51.5)}H${sx(109.5)}V${sy(47.6)}H${sx(74.5)}Z`;
    const roof = `M${sx(72)} ${sy(47.6)}L92 ${sy(35)}L${sx(112)} ${sy(47.6)}Z`;
    const roofShade = `M92 ${sy(35)}L${sx(112)} ${sy(47.6)}H${sx(96)}Z`;

    const picture =
      k.sky({
        horizon: 84,
        lift: 0.42,
        glow: { at: [92, 76], r: 96, color: k.suit.haze, strength: 0.46 },
      }) +
      // Dusk: wine overhead with a breath of blue, and a thin line of rose and amber behind the shrine.
      `<rect x="${vx}" y="0" width="${k.view.w}" height="90" fill="${k.lin(
        [0, 0],
        [0, 90],
        [
          [0, k.mix(k.local.indigo, k.suit.deep, 0.8), 0.7],
          [0.5, k.mix(k.local.indigo, k.suit.dark, 0.8), 0.2],
          [1, k.local.indigo, 0],
        ],
      )}"/>` +
      k.soft(
        `<ellipse cx="92" cy="74" rx="92" ry="6.5" fill="${k.mix(k.local.rose, k.local.saffron, 0.5)}" opacity="0.6"/>`,
        5,
      ) +
      k.glow(92, 50, 46, k.local.flame, 0.5) +
      k.glow(46, 36, 9, k.local.star, 0.5) +
      // Hills and road, back to front, so each crest hides the bend behind it.
      ranges
        .map((d, i) => {
          const [crest, foot, top] = hills[i]!;
          return (
            k.fill(
              d,
              k.lin(
                [0, top],
                [0, top + 46],
                [
                  [0, crest],
                  [1, foot],
                ],
              ),
            ) +
            slopes
              .filter(([range]) => range === i)
              .map(([, sd, lit]) => {
                const tone = lit ? k.mix(foot, k.suit.haze, 0.1) : k.mix(crest, k.suit.deep, 0.3);
                return k.fill(
                  sd,
                  k.lin(
                    [0, top],
                    [0, top + 44],
                    [
                      [0, tone, lit ? 0.9 : 0.8],
                      [1, tone, 0],
                    ],
                  ),
                );
              })
              .join("") +
            (i === 2 ? k.fill(treesFar, k.mix(moss.shadow, k.suit.dark, 0.4)) : "") +
            (i === 3
              ? k.fill(
                  treesNear,
                  k.lin(
                    [0, 122],
                    [0, 152],
                    [
                      [0, k.mix(moss.mid, k.suit.dark, 0.3)],
                      [1, k.mix(moss.deep, k.suit.deep, 0.5)],
                    ],
                  ),
                )
              : "") +
            (i === 0 ? "" : paintRoad([0, 0, 117, 147, 185][i]!))
          );
        })
        .join("") +
      // Light from the shrine door lies on the head of the road. The shrine stands on the crest:
      // its shadow on the hill under the sill, and one pale step down to the road.
      k.glow(92, 78, 16, k.local.flame, 0.5) +
      k.soft(
        `<ellipse cx="${f1(sx(73) - 1)}" cy="76" rx="13" ry="2.6" fill="${k.suit.deep}" opacity="0.75"/>` +
          `<ellipse cx="${f1(sx(111) + 2)}" cy="76.4" rx="15" ry="3" fill="${k.suit.deep}" opacity="0.85"/>`,
        1.1,
      ) +
      k.fill("M82.5 73.4H101.5L100.2 77.2H84Z", k.mix(stone.lit, k.local.flame, 0.4)) +
      // The shrine: pale stone, a gilt roof, the lit doorway.
      k.fill(
        steps,
        k.lin(
          [sx(73), 0],
          [sx(111), 0],
          [
            [0, stone.glint],
            [0.5, stone.lit],
            [1, stone.mid],
          ],
        ),
      ) +
      k.fill(cella, stone.deep) +
      // The left pillar takes the sky's light; the right one stands in shadow, its inner face warm.
      k.fill(pillarL, stone.glint) +
      k.fill(pillarR, stone.shadow) +
      k.line(`M${sx(102.6)} ${sy(69)}V${sy(53)}`, k.mix(stone.lit, k.local.flame, 0.5), 1.5) +
      k.line(`M${sx(81.4)} ${sy(69)}V${sy(53)}`, k.mix(stone.mid, k.local.flame, 0.35), 1.3) +
      k.fill(
        door,
        k.rad([92, sy(66)], 14, [
          [0, "#FFFFFF"],
          [0.5, k.local.flameCore],
          [1, k.local.flame],
        ]),
      ) +
      k.fill(
        lintel,
        k.lin(
          [sx(74.5), 0],
          [sx(109.5), 0],
          [
            [0, stone.glint],
            [0.55, stone.lit],
            [1, stone.shadow],
          ],
        ),
      ) +
      k.fill(roof, k.mix(gold.glint, brass.lit, 0.45)) +
      k.fill(roofShade, brass.shadow) +
      k.line(`M${sx(72.6)} ${sy(47.4)}L92 ${sy(35.3)}`, gold.glint, 1.4) +
      k.fill(circle(92, sy(33.4), 2.5), gold.glint) +
      // Lanterns: a dark post, a brass cap, and the warm light they keep.
      lanterns
        .map(
          (l) =>
            k.glow(l.x, l.y - 10 * l.s, 10 * l.s + 4, k.local.flame, 0.62) +
            // Only the near ones show their posts; far off a lantern is a warm dot.
            (l.s > 1.1
              ? k.line(`M${l.x} ${l.y}V${f1(l.y - 7 * l.s)}`, k.suit.deep, 1.1 * l.s)
              : "") +
            k.fill(l.lamp, k.local.flame) +
            // The near ones also throw a pool of light across the road's edge.
            (l.s > 1.5
              ? `<ellipse cx="${f1(l.x + l.towardRoad * 7 * l.s)}" cy="${f1(l.y + 1.5)}" rx="${f1(9 * l.s)}" ry="${f1(2.2 * l.s)}" style="mix-blend-mode:screen" fill="${k.rad(
                  [l.x + l.towardRoad * 7 * l.s, l.y + 1.5],
                  9 * l.s,
                  [
                    [0, k.local.flame, 0.55],
                    [1, k.local.flameEdge, 0],
                  ],
                )}"/>`
              : ""),
        )
        .join("");

    return {
      picture,
      focus: [14, 214],
      salience:
        k.focus(92, 48, 38, 40) +
        k.mark(whole.body, 0.6, 2) +
        k.mark(lanterns.map((l) => circle(l.x, l.y - 9 * l.s, 4 * l.s + 2)).join(""), 0.9) +
        k.mark(treesFar + treesNear, 0.5, 1),
      direction:
        ranges.map((d, i) => k.dir(d, [3, -4, 4, -5, 5][i]!)).join("") +
        slopes.map(([, sd, , deg]) => k.dir(sd, deg)).join("") +
        k.dir(treesFar + treesNear, 88) +
        k.flow(centre, 14) +
        k.flow(from(150), 40),
      crisp: k.mark(roof + door + pillars + lintel) + k.mark(lanterns.map((l) => l.lamp).join("")),
      specks:
        k.fill(star4(46, 36, 4.4, 0.3), k.local.star) +
        k.fill(
          starField([
            [8, 26, 1.2],
            [150, 30, 1.2],
            [-14, 56, 1.2],
          ]),
          k.mix(k.local.star, k.suit.mid, 0.55),
        ) +
        k.fill(
          lanterns.map((l) => circle(l.x, f1(l.y - 10.5 * l.s), Math.max(1.2, 1.3 * l.s))).join(""),
          k.local.flameCore,
        ),
    };
  },
};
