import { circle, polar, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const f1 = (v: number) => Math.round(v * 10) / 10;
const NIGHT = "#07060F";

// The covered sun, high and a little right of the middle, and the low hill the crowd kneels on.
const [SX, SY, SR] = [82, 84, 33];
const disc = circle(SX, SY, SR);
const hill = (x0: number, x1: number) =>
  `M${x0} 193C${x0 + 36} 186 44 183.5 82 184C120 184.5 ${x1 - 34} 188 ${x1} 195L${x1} 246H${x0}Z`;

/** A small repeatable scatter, so the corona is ragged the same way every time. */
const rag = (i: number) => {
  const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * How far the corona reaches at `deg` (0 = up, clockwise). A real one is longest along a tilted
 * line through the sun and short over the poles, never the same on both sides.
 */
const reach = (deg: number) => {
  const a = ((deg - 68) * Math.PI) / 180;
  return 11 + 21 * Math.abs(Math.cos(a)) ** 2.4 + (Math.cos(a) > 0 ? 5 : 0);
};

/** The corona's body: a torn edge round the sun, `k` of its full reach. */
const corona = (k: number, salt: number) => {
  const pts: string[] = [];
  for (let i = 0; i < 46; i++) {
    const deg = (i / 46) * 360;
    const [x, y] = polar(
      SX,
      SY,
      SR + reach(deg) * k * (i % 2 ? 0.45 + 0.25 * rag(i + salt) : 0.8 + 0.5 * rag(i + salt)),
      deg,
    );
    pts.push(`${x} ${y}`);
  }
  return `M${pts.join("L")}Z`;
};

/**
 * Plumes of light leaving the rim. They all sweep a little toward the corona's long axis, the way
 * a real one combs out, so they read as torn silk and not as the rays of a drawn sun.
 */
const plume = (deg: number, long: number, sweep: number) => {
  const len = reach(deg) * long;
  const side = Math.sin(((deg - 68) * Math.PI) / 90) > 0 ? -1 : 1;
  const [x0, y0] = polar(SX, SY, SR - 1.5, deg);
  const [xm, ym] = polar(SX, SY, SR + len * 0.5, deg + side * sweep * 0.12);
  const [x1, y1] = polar(SX, SY, SR + len, deg + side * sweep);
  return `M${x0} ${y0}Q${xm} ${ym} ${x1} ${y1}`;
};
const PLUMES = Array.from({ length: 17 }, (_, i) =>
  plume((i / 17) * 360 + (rag(i) - 0.5) * 16, 0.9 + 0.9 * rag(i + 60), 9 + 12 * rag(i + 20)),
);
const THREADS = Array.from({ length: 22 }, (_, i) =>
  plume((i / 22) * 360 + (rag(i + 7) - 0.5) * 14, 0.7 + 1.1 * rag(i + 33), 8 + 14 * rag(i + 80)),
);

// --- The crowd. Each figure is drawn facing right with its knees at the origin.
const KNEEL =
  "M-10 1C-12.5 -4 -10 -8 -6.5 -9.5C-8.5 -15 -6.5 -21 -1.5 -23C2.5 -23.6 5.4 -20 5.4 -15C5.6 -11 9.6 -7 10 1Z";
const HEAD =
  "M-2 -23.6C-4.4 -28 -1.4 -32 2.4 -31.6C6.2 -31.2 7.2 -27 5 -24.4C3 -22.4 -0.4 -22 -2 -23.6Z";
const ARMS = "M0 -20.5C4.5 -20 9 -23 13 -28.5L14.6 -27C11.6 -20.6 6.6 -15.6 1.4 -15Z";
const BOW =
  "M-10 1C-14 -6 -11 -14 -4 -14.4C2 -14.6 6 -11 8.4 -8.4C9.6 -11.6 14.4 -11.8 15.6 -8.4C16.6 -5.4 15 -3 13 -2.4L22 -1.8C24 -1.4 23.6 1 21.6 1Z";
/** The edge of each figure that the corona lights. */
const KNEEL_RIM = "M-7.6 -15C-7 -20 -4.6 -22.6 -2.4 -24C-3.4 -28 -1 -31 2.4 -30.8";
const BOW_RIM =
  "M-10.6 -8C-9 -13 -3 -14 1.6 -12.2C4.6 -11 6.6 -9 8 -7.4M9.6 -9.4C11 -11 14 -10.6 14.8 -8.6";

type Figure = {
  readonly x: number;
  readonly y: number;
  readonly s: number;
  readonly pose: "kneel" | "reach" | "bow";
  readonly cloth: "wine" | "indigo" | "slate" | "moss" | "rust";
};
const CROWD: ReadonlyArray<Figure> = [
  { x: 66, y: 186, s: 0.5, pose: "kneel", cloth: "slate" },
  { x: 54, y: 187, s: 0.52, pose: "bow", cloth: "rust" },
  { x: 98, y: 186, s: 0.5, pose: "bow", cloth: "moss" },
  { x: 109, y: 187, s: 0.54, pose: "kneel", cloth: "indigo" },
  { x: 36, y: 189, s: 0.62, pose: "kneel", cloth: "indigo" },
  { x: -4, y: 191, s: 0.66, pose: "reach", cloth: "slate" },
  { x: -25, y: 194, s: 0.72, pose: "bow", cloth: "wine" },
  { x: 128, y: 189, s: 0.62, pose: "bow", cloth: "slate" },
  { x: 164, y: 191, s: 0.7, pose: "kneel", cloth: "moss" },
  { x: 186, y: 194, s: 0.7, pose: "bow", cloth: "rust" },
  { x: 17, y: 197, s: 0.98, pose: "reach", cloth: "rust" },
  { x: 145, y: 198, s: 1.02, pose: "reach", cloth: "wine" },
  { x: 44, y: 202, s: 0.88, pose: "bow", cloth: "indigo" },
  { x: 118, y: 202, s: 0.86, pose: "kneel", cloth: "slate" },
];
const outline = (f: Figure) =>
  f.pose === "bow" ? BOW : KNEEL + HEAD + (f.pose === "reach" ? ARMS : "");
/** Everyone faces the sun: those on the right are mirrored. */
const facing = (f: Figure) => (f.x > SX ? -f.s : f.s);

const STARS = starField([
  [14, 30, 1.4],
  [30, 62, 1.7],
  [146, 24, 1.5],
  [160, 58, 1.3],
  [-10, 74, 1.5],
  [172, 104, 1.4],
  [4, 116, 1.3],
  [-24, 36, 1.3],
  [186, 34, 1.4],
  [128, 146, 1.2],
]);
/** The bead of sun left at the rim. */
const [bx, by] = polar(SX, SY, SR + 1.8, 38);

/** The Eclipse: a black sun with a torn corona, and a small crowd on its knees beneath it. */
export const eclipse: ArtPiece = {
  focus: [24, 214],
  draw: (p) => {
    const ground = hill(-14, 174);
    return (
      p.stars(STARS) +
      p.glow(SX, SY, 74, 0.6) +
      p.pencil(corona(1.15, 0), { color: p.accent, pressure: 0.5, angle: -40 }) +
      (p.tiny
        ? ""
        : [...PLUMES, ...THREADS]
            .map((d) => p.line(d, { color: p.light, taper: "end" }))
            .join("")) +
      p.pencil(corona(0.6, 9), { color: p.light, pressure: 1, angle: -30 }) +
      p.dark(disc, NIGHT) +
      p.pencil(disc, {
        color: p.mix(p.body, p.accent, 0.12),
        pressure: 0.5,
        angle: -58,
        fade: { from: [SX - 30, SY + 30], to: [SX + 14, SY - 14] },
      }) +
      p.k(disc) +
      p.pencil(circle(bx, by, p.tiny ? 6 : 4.4), { color: p.ink, pressure: 1 }) +
      p.dark(ground) +
      p.pencil(ground, { color: p.accent, pressure: 0.46, angle: 3, fade: { top: 34 } }) +
      p.m(ground) +
      CROWD.map((f) => {
        const d = outline(f);
        return (
          `<g transform="translate(${f.x} ${f.y}) scale(${f1(facing(f) * 100) / 100} ${f.s})">` +
          p.dark(d, NIGHT) +
          p.pencil(d, {
            color: p.mix(p.body, p.accent, 0.4),
            pressure: 0.6,
            angle: 80,
            fade: { top: 20 },
          }) +
          p.line(f.pose === "bow" ? BOW_RIM : KNEEL_RIM, { color: p.light, weight: "k" }) +
          `</g>`
        );
      }).join("")
    );
  },
  reference: (k) => {
    const [x0, x1] = [k.view.x - 2, k.view.x + k.view.w + 2];
    const ground = hill(x0, x1);
    const earth = k.tone(k.mix(k.local.slate, k.local.wine, 0.3));
    const gold = k.tone(k.local.gold);
    const warm = k.mix(k.local.flame, k.local.flameCore, 0.5);
    const place = (f: Figure, content: string | (() => string)) =>
      k.at(f.x, f.y, 0, [facing(f), f.s], content);

    // Totality puts a sunset round the whole horizon: rose and saffron under the night, which is
    // also what the crowd is seen against.
    const dusk = `<rect x="${x0}" y="120" width="${x1 - x0}" height="78" fill="${k.lin(
      [0, 122],
      [0, 192],
      [
        [0, k.local.violet, 0],
        [0.45, k.mix(k.local.violet, k.local.rose, 0.45), 0.55],
        [0.78, k.mix(k.local.rose, k.local.flameEdge, 0.55), 0.85],
        [1, k.local.flame, 0.95],
      ],
    )}"/>`;
    const clouds = [
      [-6, 152, 46, 3.4],
      [150, 146, 54, 3],
      [30, 166, 40, 2.6],
      [128, 168, 60, 2.4],
    ] as const;

    const figures = CROWD.map((f) => {
      const cloth = k.tone(k.local[f.cloth]);
      const d = outline(f);
      const near = f.s > 0.75;
      return place(
        f,
        k.fill(
          d,
          k.lin(
            [0, -30],
            [0, 2],
            [
              [0, k.mix(cloth.mid, k.suit.dark, near ? 0.1 : 0.35)],
              [0.5, k.mix(cloth.shadow, k.suit.deep, 0.25)],
              [1, k.suit.deep],
            ],
          ),
        ) +
          k.taper(f.pose === "bow" ? BOW_RIM : KNEEL_RIM, [0.8, 2.6, 1], gold.glint, 0.95) +
          (f.pose === "reach"
            ? k.taper("M4 -20C8 -21 11 -24 13.6 -27.4", [0.8, 2.2, 1.4], gold.glint)
            : ""),
      );
    }).join("");

    const picture =
      k.sky({
        horizon: 170,
        lift: 0.3,
        glow: { at: [SX, SY], r: 128, color: k.suit.bright, strength: 0.75 },
      }) +
      dusk +
      k.soft(
        clouds
          .map(([x, y, w, t]) =>
            k.taper(
              `M${x - w} ${y + 2}Q${x} ${y - 3} ${x + w} ${y + 1}`,
              [0.4, t * 2, t, 0.4],
              k.mix(k.local.indigo, k.suit.deep, 0.5),
              0.8,
            ),
          )
          .join(""),
        0.8,
      ) +
      // The corona: a wide pale air, a torn body of light, and threads leaving it.
      k.glow(SX, SY, 92, k.mix(k.local.moon, k.suit.haze, 0.4), 0.6) +
      k.soft(
        k.fill(
          corona(1.25, 0),
          k.rad([SX, SY], SR + 40, [
            [0.42, k.local.flameCore],
            [0.66, k.local.gold],
            [1, k.local.flameEdge, 0],
          ]),
          0.9,
        ),
        2.2,
      ) +
      k.soft(
        PLUMES.map((d, i) =>
          k.taper(
            d,
            [11, 6.5, 0.6],
            i % 3 ? k.local.flame : k.mix(k.local.flame, k.local.rose, 0.4),
            0.8,
          ),
        ).join(""),
        1.1,
      ) +
      THREADS.map((d) =>
        k.taper(d, [4.4, 2.4, 0.4], k.mix(k.local.flame, k.local.flameCore, 0.7), 0.95),
      ).join("") +
      k.soft(k.line(circle(SX, SY, SR + 1), k.local.flameCore, 6), 1) +
      k.glow(bx, by, 26, "#FFFFFF", 0.95) +
      // The moon in front of it: the darkest thing in the picture, with a breath of earthshine.
      k.fill(
        disc,
        k.rad(
          [SX, SY],
          SR,
          [
            [0, "#1B1A3E"],
            [0.6, "#0C0B20"],
            [1, "#05040D"],
          ],
          [SX - 12, SY + 13],
        ),
      ) +
      // A thread of the sun's own red along one limb, and the last bead of it.
      k.line(
        `M${polar(SX, SY, SR - 0.8, 205).join(" ")}A${SR} ${SR} 0 0 1 ${polar(SX, SY, SR - 0.8, 275).join(" ")}`,
        k.local.ember,
        1.4,
      ) +
      // The hill, gilded along its brow.
      k.fill(
        ground,
        k.lin(
          [0, 184],
          [0, 226],
          [
            [0, k.mix(earth.lit, k.local.flame, 0.3)],
            [0.16, earth.mid],
            [0.5, earth.shadow],
            [1, earth.deep],
          ],
        ),
      ) +
      k.at(SX, 192, 0, [1, 0.16], k.glow(0, 0, 70, warm, 0.6)) +
      figures +
      k.fill(circle(bx, by, 4.6), "#FFFFFF");

    const all = (f: Figure) => place(f, k.mark(outline(f), f.s > 0.75 ? 0.9 : 0.7, 1.4));
    return {
      picture,
      salience:
        k.focus(SX, SY, 56, 52, 0.9) +
        k.mark(THREADS.map((d) => k.taperPath(d, 3)).join(""), 0.75, 1.2) +
        k.focus(bx, by, 14, 14) +
        CROWD.map(all).join(""),
      direction:
        k.dir(`M${x0} 128H${x1}V186H${x0}Z`, 0, 0.9) +
        k.rays(SX, SY, 62, 62, 0.8) +
        k.dir(disc, -40) +
        k.dir(ground, 2) +
        CROWD.map((f) => place(f, () => k.dir(outline(f), f.pose === "bow" ? 20 : 78))).join(""),
      crisp:
        k.mark(disc) +
        k.mark(circle(bx, by, 4.6)) +
        CROWD.map((f) => place(f, k.mark(outline(f)))).join(""),
      specks: k.fill(STARS, k.light),
    };
  },
};
