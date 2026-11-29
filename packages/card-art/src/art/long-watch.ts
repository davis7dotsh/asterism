import { circle, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const STONE_LIT = "#A9BBDC";
const STONE = "#5F6C9C";
const STONE_DEEP = "#1B1F4A";
const SLATE = "#3A4680";
const CLIFF = "#2C386E";
const CLIFF_TOP = "#4E6A86";
const SEA = "#33508E";
const WARM = "#FFE9A8";
const WARM_CORE = "#FFF8DC";
const INK = "#0A0920";

const HORIZON = 148;

// --- The tower: a tapering shaft, a corbelled watch room and a slate cap.
const shaft = "M33 164L38 78H72L77 164Z";
const shaftShade = "M57 78H72L77 164H60Z";
const corbel = "M29 74H81L72 85H38Z";
const room = "M29 50H81V74H29Z";
const roomShade = "M57 50H81V74H57Z";
const roof = "M22 52L55 26L88 52Z";
const roofLit = "M22 52L55 26L63 52Z";
const roofShade = "M55 26L88 52H63Z";
const finial = "M55 27V20.5";
const tower = shaft + corbel + room + roof;
const slits = "M47 102h3.8v11h-3.8ZM51 133h3.8v11h-3.8Z";
const courses = "M37 100H55M36 121H50M35 144H57M31 62H52";

// --- The one lit window, and the watcher in it.
const win = "M60 72V62.5a5.5 5.5 0 0 1 11 0V72Z";
const watcher =
  circle(65.5, 64.4, 2.3) + "M61.6 72C61.8 68.4 63.4 67 65.5 67C67.6 67 69.2 68.4 69.4 72Z";

// --- The beam, sweeping out over the sea to the right.
const beam = "M67 57L200 86V172L67 72Z";
const beamCore = "M67 61L200 112V144L67 69Z";

// --- The cliff the tower stands on, and the sea below.
const cliff = "M-40 156L8 159L44 163L86 164L97 169L92 180L103 189L97 203L110 216L107 240H-40Z";
const cliffTop = "M-40 156L8 159L44 163L86 164L97 169L60 172L20 169L-40 167Z";
const cliffFacets =
  "M70 172L92 180L85 198L72 192ZM78 204L97 203L105 222L84 230ZM28 180L52 178L58 204L34 212Z";
const cliffEdge = "M-40 156L8 159L44 163L86 164L97 169L92 180L103 189L97 203L110 216L107 240";
const foam = "M105 212Q115 208 126 212M111 228Q125 222 139 228M101 196Q108 193 114 196";
const waves =
  "M118 160H150M140 168H196M112 176H146M150 182H200M118 194H170M134 208H196M150 226H200";
/** Where the beam lies on the water: [x, y, half length]. */
const glitter: ReadonlyArray<readonly [number, number, number]> = [
  [176, 152.5, 7],
  [156, 155, 5],
  [190, 157, 8],
  [168, 159.5, 7.5],
  [144, 161, 4.5],
  [183, 164, 7],
  [160, 167, 6],
  [194, 170, 5],
  [172, 173.5, 6.5],
  [150, 176, 4.5],
  [185, 180, 5.5],
  [165, 185, 5],
];
const dash = ([x, y, r]: readonly [number, number, number]) => `M${x - r} ${y}H${x + r}`;
const glitterD = glitter.map(dash).join("");

const stars = starField([
  [12, 42, 1.5],
  [98, 36, 1.6],
  [128, 50, 1.4],
  [152, 34, 1.6],
  [-8, 86, 1.4],
  [112, 74, 2.2],
  [8, 120, 1.3],
  [168, 66, 1.4],
]);

/** The Long Watch: a lone tower on a sea cliff, one lit window and its beam out over the dark water. */
export const longWatch: ArtPiece = {
  focus: [32, 182],
  draw: (p) => {
    const key = (d: string) => p.line(d, { color: p.ink, weight: p.tiny ? 2.6 : "m" });
    const sea = p.tiny
      ? p.line(`M-30 ${HORIZON}H190`, { color: SEA, weight: 2, opacity: 0.8 })
      : p.line(`M-30 ${HORIZON}H190`, { color: SEA, weight: "m", opacity: 0.85 }) +
        p.line(waves, { color: SEA, weight: 1.1, opacity: 0.7, taper: "both" });
    return (
      p.stars(stars) +
      sea +
      // The beam: pale gold strokes laid along it, thinning with distance.
      p.pencil(beam, {
        color: p.light,
        pressure: p.tiny ? 0.5 : 0.46,
        angle: 22,
        fade: { from: [68, 64], to: [196, 132] },
      }) +
      p.pencil(beamCore, {
        color: WARM_CORE,
        pressure: 0.5,
        angle: 22,
        fade: { from: [68, 64], to: [150, 108] },
      }) +
      (p.tiny
        ? p.scumble(172, 164, 24, 7, { color: WARM, pressure: 0.6 })
        : p.line(glitterD, { color: WARM, weight: 1.5, taper: "both" })) +
      // The cliff: dark paper, a blue lay worked down from its lip, a paler plateau.
      p.dark(cliff, INK) +
      p.pencil(cliff, { color: CLIFF, pressure: 0.6, angle: 74, fade: { top: 46 } }) +
      p.pencil(cliffTop, { color: CLIFF_TOP, pressure: 0.7, angle: 4 }) +
      (p.tiny
        ? ""
        : p.pencil(cliffFacets, { color: STONE, pressure: 0.4, angle: 68 }) +
          p.line(foam, { color: STONE_LIT, weight: 1.2, opacity: 0.85, taper: "both" })) +
      p.k(cliffEdge) +
      // The tower: stone lit from the left by the night sky, its seaward side left dark.
      p.dark(tower, STONE_DEEP) +
      p.pencil(shaft, {
        color: STONE,
        pressure: p.tiny ? 0.9 : 0.8,
        angle: 86,
        over: { color: STONE_LIT, pressure: 0.6, fade: { from: [33, 118], to: [58, 118] } },
      }) +
      p.pencil(shaftShade, { color: STONE_DEEP, pressure: 0.6, angle: 80, within: shaft }) +
      p.pencil(room + corbel, {
        color: STONE,
        pressure: p.tiny ? 0.9 : 0.8,
        angle: 4,
        over: { color: STONE_LIT, pressure: 0.6, fade: { from: [29, 62], to: [56, 62] } },
      }) +
      p.pencil(roomShade, { color: STONE_DEEP, pressure: 0.6, angle: 80, within: room }) +
      p.pencil(roof, { color: SLATE, pressure: 0.85, angle: -42 }) +
      p.pencil(roofShade, { color: STONE_DEEP, pressure: 0.6, angle: 42, within: roof }) +
      (p.tiny
        ? ""
        : p.dark(slits, INK) +
          p.line(courses, { color: STONE_DEEP, weight: "f", opacity: 0.7 }) +
          p.x(finial)) +
      key(shaft) +
      key(corbel) +
      key(room) +
      p.k(roof) +
      // The window: the one warm thing, and the watcher dark against it.
      p.glow(65.5, 66, p.tiny ? 20 : 17, 0.7, p.light) +
      p.pencil(win, { color: WARM, pressure: 1 }) +
      p.dark(watcher, INK) +
      p.line(win, { color: p.accent, weight: p.tiny ? 1.6 : "m" })
    );
  },
  // Values first: a tower pale on its landward side and dark to seaward, against a night sky a
  // clear step between the two; the window and its beam are the only warm things in the picture.
  reference: (k) => {
    const [vx, vw] = [k.view.x, k.view.w];
    // Lamp light as paint: pale gold at the window, an olive gold where it thins over the sea.
    // (Laid as light over the blue it goes pink, so the beam is opaque paint with a soft edge.)
    const lamp = k.mix(k.local.gold, k.local.flameCore, 0.6);
    const lampMid = k.mix(k.local.gold, k.local.flameCore, 0.4);
    const lampFar = k.mix(k.mix(k.local.gold, k.local.moss, 0.18), k.suit.mid, 0.3);
    // Stone under a cool night sky, not under the suit's gold: the gold is kept for the lamp.
    const lit = k.mix(k.local.ice, k.suit.bright, 0.34);
    const mid = k.mix(k.local.slate, k.suit.bright, 0.5);
    const dark = k.mix(k.suit.deep, k.local.slate, 0.14);
    const seaTop = k.mix(k.suit.bright, k.local.deepWater, 0.5);
    const seaMid = k.mix(k.suit.mid, k.local.deepWater, 0.35);
    const turf = k.mix(k.local.moss, k.suit.bright, 0.5);
    const sea = `M${vx} ${HORIZON}H${vx + vw}V240H${vx}Z`;
    const stone = (x0: number, x1: number) =>
      k.lin(
        [x0, 0],
        [x1, 0],
        [
          [0, lit],
          [0.34, k.mix(lit, mid, 0.6)],
          [0.56, mid],
          [0.7, dark],
          [1, k.mix(dark, k.suit.deep, 0.5)],
        ],
      );

    const picture =
      k.sky({
        horizon: HORIZON,
        lift: 0.8,
        glow: { at: [40, 70], r: 90, color: k.suit.bright, strength: 0.5 },
      }) +
      // Long banks of cloud, to break the sky into more than one blue.
      k.soft(
        k.taper("M84 44Q140 34 204 46", [2, 9, 5], k.suit.cool, 0.55) +
          k.taper("M-40 104Q-6 96 26 102", [6, 8, 2], k.suit.warm, 0.5) +
          k.taper("M-40 132Q-10 126 22 132", [5, 7, 2], k.suit.dark, 0.5),
        3.5,
      ) +
      // The sea: bluer and greener than the sky, lightest under the horizon.
      k.fill(
        sea,
        k.lin(
          [0, HORIZON],
          [0, 240],
          [
            [0, seaTop],
            [0.3, seaMid],
            [1, k.suit.deep],
          ],
        ),
      ) +
      k.soft(
        k.line(`M${vx} ${HORIZON}H${vx + vw}`, k.mix(seaTop, k.local.ice, 0.3), 2.4, 0.6),
        1.6,
      ) +
      k.taper("M112 180Q134 176 160 180", [0.6, 2.6, 0.6], seaTop, 0.8) +
      k.taper("M128 198Q160 192 198 199", [0.6, 3, 1], seaTop, 0.7) +
      k.taper("M120 222Q156 215 200 224", [0.8, 3.4, 1.2], seaMid, 0.9) +
      // The beam.
      k.soft(
        k.fill(
          beam,
          k.lin(
            [67, 64],
            [200, 130],
            [
              [0, lampMid, 0.95],
              [0.4, lampFar, 0.9],
              [1, lampFar, 0.5],
            ],
          ),
        ),
        3,
      ) +
      k.soft(
        k.fill(
          beamCore,
          k.lin(
            [67, 65],
            [200, 128],
            [
              [0, lamp],
              [0.45, lampMid, 0.85],
              [1, lampMid, 0.3],
            ],
          ),
        ),
        1.8,
      ) +
      // Where it falls on the water.
      k.soft(`<ellipse cx="172" cy="165" rx="40" ry="12" fill="${lampFar}" opacity="0.75"/>`, 4.5) +
      glitter
        .map((g, i) => k.taper(dash(g), [0.7, 2.5, 0.7], i % 3 === 0 ? lamp : lampMid))
        .join("") +
      // The cliff: the darkest mass, its turf catching the sky.
      k.fill(
        cliff,
        k.lin(
          [0, 158],
          [0, 240],
          [
            [0, k.mix(dark, mid, 0.3)],
            [0.4, dark],
            [1, k.suit.deep],
          ],
        ),
      ) +
      k.fill(cliffFacets, k.mix(mid, dark, 0.45), 0.9) +
      k.fill(
        cliffTop,
        k.lin(
          [-40, 0],
          [98, 0],
          [
            [0, k.mix(turf, lit, 0.2)],
            [0.6, turf],
            [1, k.mix(turf, dark, 0.5)],
          ],
        ),
      ) +
      k.taper("M105 213Q115 208 126 213", [0.6, 2.6, 0.8], k.local.foam, 0.9) +
      k.taper("M111 229Q125 222 140 229", [0.8, 3, 0.8], k.local.foam, 0.8) +
      // The tower's shadow, thrown along the turf to seaward.
      k.soft(k.fill("M60 162L100 166L98 170L58 168Z", k.suit.deep, 0.7), 1.6) +
      // The tower.
      k.fill(shaft, stone(33, 77)) +
      k.fill(room, stone(29, 81)) +
      k.fill(corbel, k.mix(dark, mid, 0.25)) +
      k.clip(shaft, k.soft(k.fill("M30 82H80V94H30Z", k.suit.deep, 0.55), 2.4)) +
      k.fill(roofLit, k.mix(lit, k.local.azure, 0.4)) +
      k.fill(roofShade, k.mix(k.suit.deep, k.local.ink, 0.35)) +
      k.line(finial, k.mix(lit, mid, 0.4), 1.8) +
      k.fill(slits, k.suit.deep) +
      // The window: lamp light on the stone round it, then the lamp, then the watcher.
      k.glow(65.5, 66, 18, k.local.flame, 0.7) +
      k.fill(
        win,
        k.rad([65.5, 67], 10, [
          [0, k.local.flameCore],
          [0.6, lamp],
          [1, k.local.flame],
        ]),
      ) +
      k.fill(watcher, k.mix(k.suit.deep, k.local.ink, 0.5));

    return {
      picture,
      salience:
        k.focus(60, 58, 34, 38) +
        k.mark(tower, 0.6, 1.5) +
        k.mark(beamCore, 0.3) +
        k.mark(glitter.map((g) => k.taperPath(dash(g), 2.5)).join(""), 0.8, 1.4) +
        k.mark(cliffTop, 0.4, 1),
      direction:
        k.dir(sea, 2) +
        k.dir(beam, 26, 0.8) +
        k.dir(cliff, 78, 0.7) +
        k.dir(cliffTop, 4) +
        k.dir(shaft, 88) +
        k.dir(room + corbel, 2) +
        k.dir(roofShade, 40) +
        k.dir(roofLit, -40),
      crisp: k.mark(win) + k.mark(watcher) + k.mark(roof) + k.mark(room),
      specks: k.fill(stars, "#EAF2FF"),
    };
  },
};
