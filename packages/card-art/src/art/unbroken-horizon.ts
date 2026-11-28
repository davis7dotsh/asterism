import { circle, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

// Dusk palette for the drawn version: bare dark paper overhead, wine and red laid toward the rim
// of the world, one burnished line of gold along it.
const SKY_TOP = "#0D0410";
const WINE = "#6E2440";
const DUSK_RED = "#B8402E";
const PLUM = "#5A3A72";
const ROSE = "#D98A78";
const PLAIN = "#12050B";
const PLAIN_LIT = "#7A2A32";
const SHADOW = "#060206";
const STONE_MID = "#6A5670";
const STONE_DEEP = "#1A0A16";
const CORE = "#FFFDF4";

const f1 = (v: number) => Math.round(v * 10) / 10;

// The scene is laid out once, in the painting's 160×240 box, and the drawing shifts it into its
// own wide box. `X0`..`X1` runs past both.
const CX = 80;
const HY = 136;
const STAR_Y = 105;
const [X0, X1] = [-46, 206];
/** The drawing's wide box shows the same scene moved by this much. */
const WIDE = "translate(28 -34)";

/** The horizon bows a hair in the middle, as the rim of a very large world does. */
const BOW = 1.8;
const horizon = `M${X0} ${HY + BOW}Q${CX} ${HY - BOW} ${X1} ${HY + BOW}`;
const horizonY = (x: number) => {
  const t = (x - X0) / (X1 - X0);
  return HY + BOW - 4 * BOW * t * (1 - t);
};
const sky = `${horizon}V-30H${X0}Z`;
const plain = `${horizon}V250H${X0}Z`;

/**
 * Eight standing stones, nearest in the middle and falling away to both sides. Each stands lower
 * than the eye, so no top reaches the horizon: the line of light runs over all of them unbroken.
 * [side, distance from the middle, how far below the horizon it stands, height share, width share, lean]
 */
const STONES = [
  [-1, 104, 6.6, 0.8, 0.56, 0],
  [1, 105, 7, 0.8, 0.52, 0],
  [-1, 88, 12, 0.8, 0.46, 0.3],
  [1, 87, 12.6, 0.84, 0.42, -0.2],
  [-1, 68, 20, 0.78, 0.44, 0.6],
  [1, 69, 22, 0.86, 0.38, -0.5],
  [-1, 46, 34, 0.86, 0.38, -0.8],
  [1, 44, 37, 0.76, 0.45, 1],
  [-1, 21.5, 60, 0.8, 0.37, 1.4],
  [1, 19.5, 53, 0.86, 0.4, -1],
].map(([side, off, drop, tall, wide, lean]) => {
  const x = CX + side! * off!;
  const by = f1(horizonY(x) + drop!);
  const h = drop! * tall!;
  const w = Math.max(3.4, h * wide!);
  const [l, r, t] = [x - w / 2, x + w / 2, by - h];
  const q = (px: number, py: number) => `${f1(px)} ${f1(py)}`;
  // A rough menhir: sides that lean in, a chipped top higher on one shoulder.
  const d =
    `M${q(l, by)}L${q(l + w * 0.08 + lean! * 0.4, by - h * 0.62)}` +
    `Q${q(l + w * 0.1 + lean!, t + h * 0.05)} ${q(x - w * 0.12 + lean!, t)}` +
    `L${q(x + w * 0.26 + lean!, t + h * 0.05)}` +
    `Q${q(r - w * 0.02 + lean! * 0.6, t + h * 0.16)} ${q(r - w * 0.05 + lean! * 0.3, by - h * 0.5)}` +
    `L${q(r, by)}Z`;
  // The light comes from the middle of the horizon: it catches the top and the inner flank.
  const inner = -side!;
  const flankX = inner > 0 ? r : l;
  // The cap of light on its top, and the light running out down the inner flank.
  const cap = `M${q(x - inner * w * 0.3 + lean!, t + h * 0.035)}Q${q(x + lean!, t + h * 0.015)} ${q(x + inner * w * 0.36 + lean!, t + h * 0.06)}`;
  const flank = `M${q(flankX - inner * w * 0.12 + lean! * 0.7, t + h * 0.07)}Q${q(flankX - inner * w * 0.06 + lean! * 0.4, t + h * 0.3)} ${q(flankX - inner * w * 0.05, by - h * 0.34)}`;
  const rim = cap + flank;
  // Its shadow runs straight away from the light, along the ground toward the viewer.
  const away = (px: number): readonly [number, number] => [
    px + (px - CX) * 1.5,
    by + (by - HY) * 1.5,
  ];
  const [fl, fr] = [away(l - w * 0.1), away(r + w * 0.1)];
  const shadow = `M${q(l, by)}L${q(r, by)}L${q(...fr)}L${q(...fl)}Z`;
  const tip = away(x);
  return {
    x,
    by,
    h,
    w,
    d,
    cap,
    flank,
    rim,
    shadow,
    tip,
    inner,
    deg: f1((Math.atan2(tip[1] - by, tip[0] - x) * 180) / Math.PI),
  };
});
const stonesD = STONES.map((s) => s.d).join("");

/** Long bars of cloud, thinner and closer together toward the horizon. [x, y, length, thickness, tilt] */
const CLOUDS = [
  [22, 50, 120, 9.5, -3],
  [150, 66, 104, 8, 2.5],
  [46, 87, 132, 6.4, 1.6],
  [160, 100, 84, 4.6, -1],
  [-10, 108, 72, 4.2, 1],
  [146, 121, 80, 2.8, 0.5],
  [6, 124, 68, 2.6, -0.4],
] as const;
const cloudPath = ([x, y, len, th, tilt]: (typeof CLOUDS)[number], dy = 0) =>
  `M${f1(x - len / 2)} ${f1(y + dy)}Q${x} ${f1(y - th * 0.35 + dy)} ${f1(x + len / 2)} ${f1(y + tilt + dy)}`;

/** The star's light lying on the plain: short dabs, longer and fainter toward the viewer. [drop, half length, thickness, strength, drift] */
const GLINTS = [
  [4.5, 7, 1.8, 0.85, 1],
  [9.5, 4.5, 1.7, 0.7, -3.5],
  [17, 9, 2.2, 0.55, 3],
  [30, 6, 2.2, 0.4, -4],
  [47, 10, 2.6, 0.3, 4.5],
] as const;
const glintPath = ([drop, half, , , drift]: (typeof GLINTS)[number]) =>
  `M${f1(CX + drift - half)} ${f1(HY + drop)}Q${f1(CX + drift)} ${f1(HY + drop - 0.6)} ${f1(CX + drift + half)} ${f1(HY + drop + 0.2)}`;

/**
 * The Unbroken Horizon: one line of gold light from edge to edge where a dark plain meets a red
 * dusk, a row of standing stones under it shrinking away to both sides, one star low over the
 * middle. One constellation across the whole width of the mat.
 */
export const unbrokenHorizon: ArtPiece = {
  box: { w: 216, h: 172 },
  draw: (p) => {
    const tiny = p.tiny;
    const star = star4(CX, STAR_Y, tiny ? 9 : 8, 0.22);
    const stones = [...STONES]
      .map((s) => {
        const big = s.h > 14;
        return (
          // The shadow first: dark strokes dragged away from the light.
          (big
            ? p.pencil(s.shadow, {
                color: SHADOW,
                pressure: 0.78,
                angle: s.deg,
                fade: { from: [s.x, s.by], to: [s.tip[0], s.tip[1]] },
                within: plain,
              })
            : "") +
          p.dark(s.d, STONE_DEEP) +
          p.pencil(s.d, {
            color: STONE_MID,
            pressure: 0.6,
            angle: 84,
            fade: {
              from: [s.x + s.inner * s.w * 0.5, s.by - s.h],
              to: [s.x - s.inner * s.w * 0.6, s.by - s.h * 0.2],
            },
          }) +
          (tiny || !big
            ? ""
            : p.line(s.rim, { color: p.accent, weight: 1.15, opacity: 0.95, pressed: false })) +
          p.line(s.d, {
            color: p.ink,
            weight: tiny ? (big ? 1.5 : 1) : big ? p.weight("m") : 0.8,
            opacity: big ? 1 : 0.8,
          })
        );
      })
      .join("");

    return (
      `<g transform="${WIDE}">` +
      // --- Sky: bare dark paper overhead, wine then red laid in flat strokes toward the rim.
      p.dark(sky, SKY_TOP) +
      p.scumble(CX, HY - 30, 118, 26, { color: WINE, pressure: 0.42, angle: -3 }) +
      p.scumble(CX, HY - 13, 112, 13, { color: DUSK_RED, pressure: 0.5, angle: 2 }) +
      p.scumble(CX, HY - 5, 70, 7, { color: p.accent, pressure: 0.42, angle: 0 }) +
      p.stars(
        starField([
          [14, 44, 1.1],
          [-6, 70, 1],
          [42, 58, 0.9],
          [122, 50, 1.1],
          [158, 76, 1],
          [176, 52, 0.9],
        ]),
      ) +
      // Bars of cloud: plum on top, the last light catching their undersides.
      (tiny
        ? ""
        : CLOUDS.map(
            (c) =>
              p.line(cloudPath(c), {
                color: PLUM,
                weight: Math.max(1.2, c[3] * 0.42),
                opacity: 0.72,
                taper: "both",
              }) +
              p.line(cloudPath(c, c[3] * 0.3), {
                color: ROSE,
                weight: Math.max(0.7, c[3] * 0.16),
                opacity: 0.7,
                taper: "both",
              }),
          ).join("")) +
      // --- The plain: dark paper, lit only where it runs up to the light.
      p.dark(plain, PLAIN) +
      p.pencil(plain, { color: PLAIN_LIT, pressure: 0.56, angle: 1, fade: { top: 44 } }) +
      p.scumble(CX, HY + 9, 78, 9, { color: DUSK_RED, pressure: 0.46, angle: 1 }) +
      (tiny
        ? ""
        : GLINTS.map((g) =>
            p.line(glintPath(g), {
              color: p.light,
              weight: Math.max(0.8, g[2] * 0.5),
              opacity: g[3],
              taper: "both",
            }),
          ).join("")) +
      stones +
      // --- The line itself: gold from edge to edge, burnished pale where the star stands over it.
      p.line(horizon, { color: p.body, weight: tiny ? 5.4 : 4.4, pressed: false }) +
      p.line(horizon, { color: p.accent, weight: tiny ? 3.2 : 2.5, pressed: false }) +
      p.line(horizon, { color: p.light, weight: tiny ? 1.5 : 1.15, pressed: false }) +
      p.line(
        `M${CX - 52} ${f1(horizonY(CX - 52))}Q${CX} ${HY - 0.4} ${CX + 52} ${f1(horizonY(CX + 52))}`,
        {
          color: CORE,
          weight: tiny ? 1.6 : 1.3,
          taper: "both",
        },
      ) +
      // --- The one star, low over the middle.
      p.glow(CX, STAR_Y, 16, 0.72, p.accent) +
      (tiny
        ? ""
        : p.line(`M${CX} ${STAR_Y - 17}V${STAR_Y + 15}M${CX - 13} ${STAR_Y}H${CX + 13}`, {
            color: p.light,
            weight: 0.8,
            opacity: 0.8,
            taper: "both",
          })) +
      p.pencil(star, { color: p.light, pressure: 1 }) +
      p.pencil(star4(CX, STAR_Y, 4, 0.3), { color: CORE, pressure: 1 }) +
      `</g>`
    );
  },
  // Composed in the standard 160×240 box: the painting does not use the wide `box` above.
  reference: (k) => {
    const [vx, vw] = [k.view.x, k.view.w];
    const stone = k.tone(k.local.stone);
    const earth = k.tone(k.local.earth);
    const rimLight = k.mix(k.local.flame, stone.glint, 0.3);
    const dusk = k.mix(k.local.rose, k.local.saffron, 0.45);
    const plum = k.mix(k.local.violet, k.suit.dark, 0.45);
    const band = (y0: number, y1: number, stops: Parameters<typeof k.lin>[2]) =>
      `<rect x="${vx}" y="${y0}" width="${vw}" height="${y1 - y0}" fill="${k.lin([0, y0], [0, y1], stops)}"/>`;
    const pool = (x: number, y: number, rx: number, ry: number, color: string, opacity: number) =>
      k.at(x, y, 0, [1, ry / rx], k.glow(0, 0, rx, color, opacity));

    // Value plan, light to dark: the line and the star; the dusk just over the line; the lit
    // plain under it; the red of the sky; the cloud bars; the stones and the foot of the plain.
    const clouds = k.soft(
      CLOUDS.map((c, i) => {
        const [, y, , th] = c;
        const low = Math.min(1, Math.max(0, (y - 46) / 80));
        const profile = [
          [0.25, 1, 0.6, 0.9, 0.45, 0.2],
          [0.2, 0.55, 1, 0.7, 0.85, 0.25],
          [0.3, 0.85, 1, 0.5, 0.3],
        ][i % 3]!;
        return (
          k.taper(
            cloudPath(c),
            profile.map((v) => v * th),
            k.mix(plum, k.suit.deep, low * 0.45),
          ) +
          // Lit from under, and more strongly the nearer the bar hangs to the light.
          k.taper(
            cloudPath(c, th * 0.3),
            profile.map((v) => v * th * 0.44),
            k.mix(k.mix(k.local.rose, k.suit.bright, 0.45), k.local.flame, 0.2 + low * 0.6),
          )
        );
      }).join(""),
      0.7,
    );

    const shadows = STONES.map((s) =>
      k.fill(
        s.shadow,
        k.lin(
          [s.x, s.by],
          [s.tip[0], s.tip[1]],
          [
            [0, k.suit.deep, 0.92],
            [0.45, k.suit.deep, 0.6],
            [1, k.suit.deep, 0],
          ],
        ),
      ),
    ).join("");

    const stones = STONES.map(
      (s) =>
        // Back-lit: a dark body cooled by the dusk overhead, warm only along top and inner flank.
        k.fill(
          s.d,
          k.lin(
            [0, s.by - s.h],
            [0, s.by],
            [
              [0, k.mix(stone.shadow, k.local.indigo, 0.3)],
              [0.4, k.mix(stone.deep, k.local.indigo, 0.18)],
              [1, k.mix(stone.deep, k.suit.deep, 0.7)],
            ],
          ),
        ) +
        (s.h > 9
          ? k.clip(
              s.d,
              k.soft(
                k.taper(s.cap, [s.w * 0.2, s.w * 0.34, s.w * 0.24], rimLight) +
                  k.taper(
                    s.flank,
                    [s.w * 0.34, s.w * 0.28, s.w * 0.16, 0.3],
                    k.mix(rimLight, k.local.flameEdge, 0.35),
                  ),
                0.45,
              ),
            )
          : ""),
    ).join("");

    // The star: a long upright point and a shorter cross arm, never a square diamond.
    const starD = `M${CX} ${STAR_Y - 21}Q${CX + 1.9} ${STAR_Y - 2.2} ${CX + 13.5} ${STAR_Y}Q${CX + 1.9} ${STAR_Y + 2.2} ${CX} ${STAR_Y + 17}Q${CX - 1.9} ${STAR_Y + 2.2} ${CX - 13.5} ${STAR_Y}Q${CX - 1.9} ${STAR_Y - 2.2} ${CX} ${STAR_Y - 21}Z`;
    const starHeart = circle(CX, STAR_Y, 4.6);
    const lineBand = k.taperPath(horizon, 7);
    const lineCore = k.taperPath(horizon, [1.7, 2.3, 3.3, 2.3, 1.7]);

    const picture =
      k.sky({
        horizon: HY,
        lift: 0.52,
        glow: { at: [CX, HY - 10], r: 110, color: k.suit.bright, strength: 0.45 },
      }) +
      // Overhead the red goes down to wine and a breath of indigo.
      band(0, 96, [
        [0, k.mix(k.local.indigo, k.suit.deep, 0.72), 0.85],
        [0.55, k.mix(k.local.indigo, k.suit.dark, 0.7), 0.3],
        [1, k.local.indigo, 0],
      ]) +
      // The last light: rose climbing off the rim of the world, amber close against it.
      band(HY - 34, HY + 2, [
        [0, dusk, 0],
        [0.6, dusk, 0.42],
        [0.86, k.mix(dusk, k.local.flame, 0.5), 0.78],
        [1, k.local.flame, 0.95],
      ]) +
      pool(CX, HY - 2, 84, 22, k.local.flame, 0.5) +
      clouds +
      // The star: a white heart, four long points, its light added to the red round it.
      k.glow(CX, STAR_Y, 32, k.local.star, 0.42) +
      k.glow(CX, STAR_Y, 13, "#FFFFFF", 0.75) +
      k.fill(starD, k.local.star) +
      k.soft(k.fill(starHeart, "#FFFFFF"), 0.8) +
      // The plain: dark earth, lit where it runs up to the horizon and in a lane under the star.
      k.fill(
        plain,
        k.lin(
          [0, HY],
          [0, 240],
          [
            [0, k.mix(earth.lit, k.local.flame, 0.45)],
            [0.05, k.mix(k.mix(earth.lit, k.local.ember, 0.5), k.suit.bright, 0.45)],
            [0.2, k.mix(k.mix(earth.lit, k.local.crimson, 0.5), k.suit.bright, 0.35)],
            [0.46, k.mix(k.mix(earth.mid, k.local.crimson, 0.4), k.suit.mid, 0.4)],
            [0.72, k.mix(earth.shadow, k.suit.dark, 0.5)],
            [1, k.mix(earth.deep, k.suit.deep, 0.5)],
          ],
        ),
      ) +
      k.clip(
        plain,
        pool(CX, HY + 3, 104, 26, k.mix(k.local.flame, k.local.ember, 0.45), 0.5) +
          pool(CX, HY + 26, 34, 74, k.mix(k.local.flame, k.local.ember, 0.25), 0.3) +
          // The corners fall away into the dark.
          k.soft(
            `<ellipse cx="${vx}" cy="236" rx="96" ry="54" fill="${k.suit.deep}" opacity="0.7"/>` +
              `<ellipse cx="${vx + vw}" cy="236" rx="96" ry="54" fill="${k.suit.deep}" opacity="0.7"/>`,
            12,
          ) +
          shadows +
          GLINTS.map((g) =>
            k.taper(
              glintPath(g),
              [0.4, g[2], 0.4],
              k.mix(k.local.flameCore, k.local.flame, 0.5),
              g[3],
            ),
          ).join(""),
      ) +
      stones +
      // The line of light, laid over everything: wide amber, then gold, then a white-gold core.
      k.soft(k.line(horizon, k.local.flameEdge, 8, 0.6), 2.6) +
      k.soft(k.line(horizon, k.local.flame, 4.4, 0.95), 0.9) +
      k.fill(lineCore, k.local.flameCore);

    return {
      picture,
      focus: [30, 212],
      salience:
        k.focus(CX, HY - 16, 46, 38) +
        k.mark(lineBand, 0.9) +
        k.mark(stonesD, 0.75, 1.6) +
        k.mark(GLINTS.map(glintPath).join(""), 0.6, 2.5),
      direction:
        k.dir(`M${vx} ${HY - 30}H${vx + vw}V${HY}H${vx}Z`, -1, 0.7) +
        k.dir(plain, 1) +
        STONES.map((s) => k.dir(s.shadow, s.deg, 0.8)).join("") +
        CLOUDS.map((c) => k.dir(k.taperPath(cloudPath(c), c[3] * 1.5), c[4] * 0.6)).join("") +
        k.dir(k.taperPath(horizon, 16), 0) +
        k.dir(stonesD, 86) +
        k.dir(starD, 90),
      crisp: k.mark(lineCore) + k.mark(stonesD) + k.mark(starHeart),
      specks:
        k.fill(circle(CX, STAR_Y, 2.2), "#FFFFFF") +
        k.fill(
          starField([
            [22, 30, 1.3],
            [-12, 66, 1.2],
            [118, 38, 1.3],
            [166, 82, 1.2],
            [58, 66, 1.2],
          ]),
          k.mix(k.local.star, k.suit.mid, 0.5),
        ),
    };
  },
};
