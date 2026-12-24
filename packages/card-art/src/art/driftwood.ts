import { type Pt, circle, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const NIGHT = "#05070C";
const f1 = (v: number) => Math.round(v * 10) / 10;

/**
 * The branch: a trunk washed in root first, one limb arched over the lantern it carries. Each
 * limb is a tapered stroke, `[path, widths]`, thick limbs last so the joints are covered.
 */
const LIMBS: ReadonlyArray<readonly [d: string, widths: ReadonlyArray<number>]> = [
  ["M14 187C6 182 0 178 -3 171L-12 160", [11, 8, 6, 4]],
  ["M12 189C2 194 -8 190 -15 186L-24 187", [10, 7.6, 6, 4]],
  ["M26 184C18 178 17 170 13 164L17 151", [10, 7, 5.6, 5]],
  ["M44 176C62 187 82 184 98 188L118 183L136 186", [13, 10.6, 9, 7.4, 6.4, 5]],
  ["M49 113C41 108 36 109 30 102L21 91", [6.4, 5.4, 4.4, 3.4]],
  ["M45 92C50 86 56 82 56 74L61 63", [5, 4.2, 3.4, 2.6]],
  ["M93 114C86 102 78 96 81 82L78 72L85 56", [9.4, 7, 5.6, 5, 3.4]],
  ["M108 71C110 62 119 56 119 47L127 35", [6, 5, 4, 2.8]],
  [
    "M66 162C69 146 58 134 55 122L46 110C41 100 47 92 43 82L45 68",
    [15, 11.6, 9.6, 8.4, 6.4, 5.4, 4.6],
  ],
  [
    "M2 189C22 189 40 184 58 170C74 160 80 146 87 132C95 120 91 108 98 94C101 82 104 74 112 67C120 60 131 62 137 73",
    [9, 18, 18.6, 15, 12.6, 11.6, 9, 8, 6, 5, 3.4],
  ],
];
/** The dark sockets where limbs broke away, and the splits the sea has worked into the wood. */
const KNOTS =
  "M37 178C39 172 47 171.4 49 175C50 179.4 41 184 37 178ZM84 143C84 138.6 89 135.6 90.6 138.4C92 142 87 148 84 143ZM51 121C52 117.6 56 118 56.4 121C56.6 125 51.4 125.6 51 121Z";
/** Where the wood is turned from the sky: along the underside of the thick limbs. */
const UNDERSIDE: typeof LIMBS = [
  [
    "M4 197C26 197 46 191 63 178C80 166 88 148 94 135C100 122 97 110 102.6 95C105 84 108 78 115 71",
    [3, 8, 9, 8, 7, 6, 5, 4, 2],
  ],
  ["M73 160C74 145 64 134 60 122L51 110C46 100 51 92 47 82", [7, 6, 5, 4, 2.4, 1]],
  ["M50 183C62 192 82 189 98 193L118 187L132 188", [3, 6, 5, 3, 1.4]],
  ["M97 112C90 101 82 96 84.6 83", [4, 3, 1.4]],
];
const GRAIN =
  "M10 186C26 186 36 183 48 175M54 170C66 161 74 150 79 138M62 157C63 146 56 137 52 126M20 190C36 189 44 185 56 177M94 108C97 98 99 88 104 78M62 180C76 184 88 183 104 184M86 131C91 122 90 114 92 106";

// --- The lantern, hung from the arch of the branch by a short cord.
const LX = 121;
const cord = `M${LX - 1} 63C${LX + 0.4} 70 ${LX} 74 ${LX} 79`;
const bail = `M${LX - 6} 90C${LX - 6} 78 ${LX + 6} 78 ${LX + 6} 90`;
const cap = `M${LX - 10.5} 95C${LX - 9} 89 ${LX - 5} 86.6 ${LX} 86.4C${LX + 5} 86.6 ${LX + 9} 89 ${LX + 10.5} 95Z`;
const glass = `M${LX - 8.6} 95H${LX + 8.6}L${LX + 9.6} 121H${LX - 9.6}Z`;
const foot = `M${LX - 11.4} 121H${LX + 11.4}L${LX + 9.4} 127H${LX - 9.4}Z`;
const bars = `M${LX - 9} 95L${LX - 9.8} 121M${LX + 9} 95L${LX + 9.8} 121`;
const flame = `M${LX} 99C${LX + 5} 106 ${LX + 5} 112 ${LX + 3.4} 116C${LX + 2} 119 ${LX - 2} 119 ${LX - 3.4} 116C${LX - 5} 112 ${LX - 4} 106 ${LX} 99Z`;

// --- Sea and shore. A breaking roller behind the branch, then the thin edge of the tide.
const wave = (y: number, amp: number, len: number, phase: number, x0: number, x1: number) => {
  const pts: Pt[] = [];
  for (let x = x0; x <= x1; x += 6)
    pts.push([
      x,
      f1(
        y + amp * Math.sin((x / len) * Math.PI * 2 + phase) + amp * 0.4 * Math.sin(x / 13 + phase),
      ),
    ]);
  return pts;
};
const line = (pts: ReadonlyArray<Pt>) => `M${pts.map(([x, y]) => `${x} ${y}`).join("L")}`;
const HORIZON = 112;
const tideEdge = (x0: number, x1: number) =>
  `M${x0} 176C-6 184 18 200 48 197C74 194 84 184 108 187C136 191 156 203 ${x1} 196`;
const wetSand = (x0: number, x1: number) => `${tideEdge(x0, x1)}V246H${x0}Z`;

const STARS = starField([
  [8, 36, 1.5],
  [66, 34, 1.4],
  [102, 30, 1.7],
  [154, 44, 1.6],
  [160, 88, 1.3],
  [-18, 62, 1.5],
  [6, 74, 1.2],
  [184, 60, 1.4],
  [30, 54, 1.2],
]);
/** The lantern's light lying on the wet shore. */
const GLINTS =
  "M110 195.4C117 194 126 194.4 134 196M114 202.4C120 201.2 127 201.6 131 203M106 209.6C116 208 130 208 141 210M116 217C121 216 128 216 133 217.4";

/** Driftwood: a bleached branch come ashore on the night tide, a lit lantern hung in its limbs. */
export const driftwood: ArtPiece = {
  focus: [28, 212],
  draw: (p) => {
    const sea = `M-14 ${HORIZON}H174V246H-14Z`;
    const roller = wave(146, 4, 74, 1.1, -14, 174);
    const wood = LIMBS.map(([d]) => d);
    return (
      p.stars(STARS) +
      p.dark(sea, p.mix(p.body, NIGHT, 0.2)) +
      p.pencil(sea, { color: p.accent, pressure: 0.42, angle: 1, fade: { top: 60 } }) +
      p.m(`M-14 ${HORIZON}H174`) +
      p.line(line(roller), { color: p.light, weight: "m" }) +
      p.pencil(wetSand(-14, 174), { color: p.mix(p.body, p.ink, 0.35), pressure: 0.7, angle: 3 }) +
      p.line(tideEdge(-14, 174), { color: p.ink, weight: "k" }) +
      p.glow(LX, 108, 44, 0.7, p.light) +
      // Every limb goes down in the dark first, then in bone, so the joints read as one piece.
      wood
        .map((d, i) =>
          p.line(d, { color: NIGHT, weight: LIMBS[i]![1][0]! * 0.86 + 3, pressed: false }),
        )
        .join("") +
      wood
        .map((d, i) => p.line(d, { color: p.ink, weight: LIMBS[i]![1][0]! * 1.05, taper: "end" }))
        .join("") +
      (p.tiny
        ? ""
        : p.line(GRAIN, { color: p.mix(p.body, p.accent, 0.3), weight: "f" }) + p.dark(KNOTS)) +
      p.line(cord + bail, { color: p.ink, weight: "f" }) +
      p.pencil(glass, { color: p.light, pressure: 1, angle: 88 }) +
      p.pencil(flame, { color: "#FFFFFF", pressure: 1 }) +
      p.dark(cap + foot) +
      p.pencil(cap + foot, { color: p.accent, pressure: 0.8, angle: 0 }) +
      p.m(cap + foot + bars) +
      p.l(GLINTS)
    );
  },
  reference: (k) => {
    const [x0, x1] = [k.view.x - 2, k.view.x + k.view.w + 2];
    const wood = k.pale(k.mix(k.mix(k.local.bone, k.local.ash, 0.4), k.local.wood, 0.14), 0.6);
    const water = k.tone(k.local.water);
    const sand = k.tone(k.local.sand);
    const brass = k.tone(k.local.brass);
    const under = (pts: ReadonlyArray<Pt>) => `${line(pts)}L${x1} 246L${x0} 246Z`;
    const limbs = LIMBS.map(([d, w]) => k.taperPath(d, w)).join("");
    const swellA = wave(124, 1.6, 60, 0.4, x0, x1 + 6);
    const roller = wave(147, 4.4, 86, 1.3, x0, x1 + 6);
    const roller2 = wave(165, 3, 64, 3.6, x0, x1 + 6);
    const [shore, wet] = [tideEdge(x0, x1), wetSand(x0, x1)];

    /** A band of water: lit along its crest, falling to the suit's dark before the next one. */
    const band = (pts: ReadonlyArray<Pt>, y: number, depth: number, lift: number) =>
      k.fill(
        under(pts),
        k.lin(
          [0, y],
          [0, y + depth],
          [
            [0, k.mix(k.mix(water.lit, k.suit.bright, 0.4), k.suit.mid, 1 - lift)],
            [0.4, k.mix(water.mid, k.suit.mid, 0.4)],
            [1, k.mix(water.deep, k.suit.deep, 0.4)],
          ],
        ),
      );
    const lit = (d: string, widths: ReadonlyArray<number>, o = 0.95) =>
      k.taper(d, widths, k.local.foam, o);

    const picture =
      k.sky({
        horizon: HORIZON,
        lift: 0.42,
        glow: { at: [LX - 26, 104], r: 108, color: k.suit.bright, strength: 0.55 },
      }) +
      // Low cloud along the horizon.
      k.soft(
        k.taper("M-42 96C0 90 30 97 70 93", [1, 8, 5, 1], k.suit.dark, 0.75) +
          k.taper("M96 102C130 96 160 101 202 95", [1, 6, 7, 2], k.suit.dark, 0.7),
        2.2,
      ) +
      band(
        [
          [x0, HORIZON],
          [x1, HORIZON],
        ],
        HORIZON,
        30,
        0.35,
      ) +
      band(swellA, 122, 26, 0.3) +
      k.taper(line(swellA.slice(3, 15)), [0.4, 1.6, 0.4], k.suit.haze, 0.8) +
      band(roller, 143, 22, 0.8) +
      lit(line(roller.slice(0, 18)), [0.6, 3.4, 2, 3.8, 0.8]) +
      lit(line(roller.slice(23)), [0.6, 3, 1.6, 3.4, 1]) +
      band(roller2, 162, 26, 0.6) +
      lit(line(roller2.slice(4, 20)), [0.4, 2, 1.2, 0.4], 0.7) +
      lit(line(roller2.slice(26)), [0.4, 2.2, 1.4, 1], 0.7) +
      // The shore: wet sand that still holds the sky, warm only under the lantern.
      k.fill(
        wet,
        k.lin(
          [0, 180],
          [0, 236],
          [
            [0, k.mix(sand.mid, k.suit.mid, 0.35)],
            [0.4, k.mix(sand.shadow, k.suit.dark, 0.25)],
            [1, sand.deep],
          ],
        ),
      ) +
      k.at(LX, 202, 0, [1, 0.34], k.glow(0, 0, 60, k.local.flame, 0.75)) +
      // Tide's edge: a broken lip of foam with its shadow under it.
      k.soft(k.line(shore, k.suit.deep, 5, 0.6), 1.6) +
      k.taper(shore, [3, 5.6, 2.8, 5, 6, 3, 4.4], k.local.foam) +
      k.taper(
        "M-42 188C-14 196 14 210 44 207C60 205 70 199 84 197",
        [0.6, 1.8, 1, 1.8, 0.4],
        k.local.foam,
        0.55,
      ) +
      // The branch's shadow on the sand.
      k.soft(
        k.fill(
          "M-6 197C24 200 60 192 84 190C108 189 126 190 136 189C126 198 80 200 50 204C24 206 0 204 -6 197Z",
          k.suit.deep,
          0.85,
        ),
        2,
      ) +
      k.glow(LX, 108, 60, k.local.flame, 0.55) +
      // The branch: bleached bone, warm where the lantern reaches it.
      k.fill(
        limbs,
        k.lin(
          [20, 80],
          [96, 200],
          [
            [0, wood.glint],
            [0.45, wood.lit],
            [1, wood.mid],
          ],
        ),
      ) +
      k.clip(
        limbs,
        k.soft(
          UNDERSIDE.map(([d, w]) => k.taper(d, w, k.mix(wood.shadow, wood.deep, 0.6))).join(""),
          0.9,
        ) +
          k.taper(GRAIN, [1, 2.8, 1.8, 0.9], wood.deep, 0.9) +
          k.fill(KNOTS, wood.deep) +
          k.fill(
            circle(LX, 106, 46),
            k.rad([LX, 106], 46, [
              [0, k.mix(k.local.flame, k.local.flameCore, 0.35), 0.95],
              [0.6, k.local.flame, 0.45],
              [1, k.local.flame, 0],
            ]),
          ),
      ) +
      // The lantern.
      k.line(cord, k.tone(k.local.rope).lit, 1.6) +
      k.line(bail, brass.lit, 1.7) +
      k.glow(LX, 108, 26, k.local.flame, 0.9) +
      k.fill(
        glass,
        k.rad([LX, 110], 16, [
          [0, k.local.flameCore],
          [0.45, k.local.flame],
          [1, k.local.flameEdge],
        ]),
      ) +
      k.fill(flame, "#FFFDF0") +
      k.line(bars, brass.deep, 2) +
      k.fill(
        cap,
        k.lin(
          [LX - 10, 0],
          [LX + 10, 0],
          [
            [0, brass.mid],
            [0.35, brass.glint],
            [1, brass.shadow],
          ],
        ),
      ) +
      k.fill(
        foot,
        k.lin(
          [LX - 10, 0],
          [LX + 10, 0],
          [
            [0, brass.mid],
            [0.35, brass.lit],
            [1, brass.shadow],
          ],
        ),
      ) +
      k.taper(GLINTS, [0.6, 2.6, 0.6], k.local.flame);

    return {
      picture,
      salience:
        k.focus(LX, 104, 30, 34) +
        k.focus(74, 134, 50, 60, 0.6) +
        k.mark(limbs, 0.75, 1.6) +
        k.mark(k.taperPath(shore, 6), 0.45, 1) +
        k.mark(k.taperPath(GLINTS, 3), 0.7, 1),
      direction:
        k.dir(`M${x0} ${HORIZON}H${x1}V246H${x0}Z`, 1) +
        k.flow(
          [
            [x0, 178],
            [18, 199],
            [48, 197],
            [84, 187],
            [108, 187],
            [150, 199],
            [x1, 196],
          ],
          12,
        ) +
        LIMBS.map(([d, w]) => {
          const pts = (d.match(/-?[\d.]+/g) ?? []).map(Number);
          return k.flow(
            Array.from(
              { length: pts.length / 2 },
              (_, i) => [pts[i * 2]!, pts[i * 2 + 1]!] as const,
            ),
            w[0]!,
          );
        }).join("") +
        k.dir(glass, 88),
      crisp: k.mark(limbs) + k.mark(KNOTS) + k.mark(glass + cap + foot),
      specks: k.fill(STARS, k.light),
    };
  },
};
