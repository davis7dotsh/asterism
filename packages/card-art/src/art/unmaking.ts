import { circle, type Pt, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const VOID = "#030106";
const HALO = "#08040C";
const BONE = "#F3E8CE";
const BONE_MID = "#DECFA9";
const BONE_SHADE = "#8F7D5E";
const ASH_DARK = "#1E0E17";
const ASH_MID = "#482838";
const ASH_RIM = "#D9C7B2";
const EMBER = "#E87A2C";

const f1 = (v: number) => Math.round(v * 10) / 10;
const polyPath = (pts: ReadonlyArray<Pt>) =>
  "M" + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L") + "Z";
const linePath = (pts: ReadonlyArray<Pt>) =>
  "M" + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L");

/** Carved bone segment: waisted shaft swelling into condyles at both ends. */
const boneShape = (a: Pt, b: Pt, w: number) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / l, dy / l];
  const [nx, ny] = [-uy, ux];
  const at = (t: number, s: number): Pt => [a[0] + dx * t + nx * s, a[1] + dy * t + ny * s];
  const r0 = at(0.04, w * 0.84);
  const r1 = at(0.2, w * 0.56);
  const r2 = at(0.5, w * 0.48);
  const r3 = at(0.8, w * 0.56);
  const r4 = at(0.96, w * 0.84);
  const l0 = at(0.96, -w * 0.84);
  const l1 = at(0.8, -w * 0.56);
  const l2 = at(0.5, -w * 0.48);
  const l3 = at(0.2, -w * 0.56);
  const l4 = at(0.04, -w * 0.84);
  const [ex, ey] = [ux * w * 0.72, uy * w * 0.72];
  return (
    `M${f1(r0[0])} ${f1(r0[1])}` +
    `Q${f1(r1[0])} ${f1(r1[1])} ${f1(r2[0])} ${f1(r2[1])}` +
    `Q${f1(r3[0])} ${f1(r3[1])} ${f1(r4[0])} ${f1(r4[1])}` +
    `Q${f1(b[0] + ex)} ${f1(b[1] + ey)} ${f1(l0[0])} ${f1(l0[1])}` +
    `Q${f1(l1[0])} ${f1(l1[1])} ${f1(l2[0])} ${f1(l2[1])}` +
    `Q${f1(l3[0])} ${f1(l3[1])} ${f1(l4[0])} ${f1(l4[1])}` +
    `Q${f1(a[0] - ex)} ${f1(a[1] - ey)} ${f1(r0[0])} ${f1(r0[1])}Z`
  );
};

/** Single underside shadow stroke along the side of a bone facing away from the rift. */
const boneShadeStroke = (a: Pt, b: Pt, w: number) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [-dy / l, dx / l];
  const sx = nx < 0 ? nx : -nx;
  const sy = nx < 0 ? ny : -ny;
  const p0: Pt = [a[0] + dx * 0.16 + sx * w * 0.24, a[1] + dy * 0.16 + sy * w * 0.24];
  const p1: Pt = [a[0] + dx * 0.84 + sx * w * 0.24, a[1] + dy * 0.84 + sy * w * 0.24];
  return `M${f1(p0[0])} ${f1(p0[1])}L${f1(p1[0])} ${f1(p1[1])}`;
};

type CardSpec = {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly rot: number;
  readonly side: 1 | -1;
  readonly stage: "whole" | "breaking";
  readonly keepTiny: boolean;
};

/**
 * The Unmaking: a stark tear of bare black paper with a hot burnished gold edge, pulling in
 * lightly pencilled torn cards while a skeletal hand reaches out of quiet ash.
 */
export const unmaking: ArtPiece = {
  box: { w: 216, h: 172 },
  draw: (p) => {
    const tx = 115;
    const ty = 69;

    const tearPts: Pt[] = [
      [tx + 5, 14],
      [tx - 7, 33],
      [tx - 24, 49],
      [tx - 13, 60],
      [tx - 22, 79],
      [tx - 10, 96],
      [tx - 5, 125],
      [tx + 5, 102],
      [tx + 24, 80],
      [tx + 14, 68],
      [tx + 26, 52],
      [tx + 9, 38],
      [tx + 14, 27],
    ];
    const tear = polyPath(tearPts);

    const cracks = [
      linePath([
        [tx + 5, 14],
        [tx + 8, 7],
      ]),
      linePath([
        [tx - 24, 49],
        [tx - 33, 45],
        [tx - 39, 48],
      ]),
      linePath([
        [tx + 26, 52],
        [tx + 36, 47],
        [tx + 42, 50],
      ]),
      linePath([
        [tx + 24, 80],
        [tx + 33, 85],
      ]),
    ].join("");

    // Pale card shards swallowed inside the bare black void.
    const swallowedShard = polyPath([
      [tx - 1, 66],
      [tx + 7, 63],
      [tx + 5, 73],
      [tx - 2, 74],
    ]);
    const swallowedShardSmall = polyPath([
      [tx - 6, 53],
      [tx - 1, 50],
      [tx - 2, 57],
    ]);
    const voidStars =
      circle(tx - 3, ty - 24, 1.1) + circle(tx + 4, ty + 20, 1) + star4(tx - 2, ty + 10, 2.4, 0.22);

    const cards: ReadonlyArray<CardSpec> = [
      { x: 28, y: 36, w: 20, h: 28, rot: -30, side: 1, stage: "whole", keepTiny: true },
      { x: 189, y: 35, w: 20, h: 28, rot: 30, side: -1, stage: "whole", keepTiny: true },
      { x: 158, y: 71, w: 16, h: 22, rot: -16, side: -1, stage: "breaking", keepTiny: true },
      { x: 180, y: 109, w: 17, h: 24, rot: -38, side: -1, stage: "breaking", keepTiny: true },
      { x: 71, y: 49, w: 15, h: 21, rot: 20, side: 1, stage: "breaking", keepTiny: false },
    ];

    const renderCard = (c: CardSpec, idx: number) => {
      if (p.tiny && !c.keepTiny) return "";
      const scale = p.tiny ? 1.1 : 1;
      const hw = (c.w * scale) / 2;
      const hh = (c.h * scale) / 2;
      const s = c.side;
      const fill = c.stage === "whole" ? (p.tiny ? BONE_MID : BONE) : BONE_MID;

      let body = "";
      let tornEdge = "";
      let tornShade = "";
      let chunks = "";
      let motif = "";

      if (c.stage === "whole") {
        body = polyPath([
          [-s * hw, -hh],
          [s * hw, -hh],
          [s * hw, hh],
          [-s * hw, hh],
        ]);
        const pip = `M0 ${f1(-4.6)}L${f1(3.2)} 0L0 ${f1(4.6)}L${f1(-3.2)} 0Z`;
        if (p.tiny) {
          motif = p.dark(pip, p.body);
        } else {
          const iw = hw - 2.6;
          const ih = hh - 2.8;
          motif =
            p.line(`M${f1(-s * iw)} ${f1(-ih)}H${f1(s * iw)}V${f1(ih)}H${f1(-s * iw)}Z`, {
              color: p.body,
              weight: 0.9,
              opacity: 0.85,
            }) +
            p.dark(pip, p.body) +
            p.pencil(star4(0, 0, 2.2, 0.24), { color: p.accent, pressure: 1 });
        }
      } else {
        const pts: Pt[] = [
          [-s * hw, -hh],
          [s * (hw * 0.12), -hh],
          [s * (hw * 0.3), -hh * 0.42],
          [s * (hw * 0.02), -hh * 0.04],
          [s * (hw * 0.65), hh * 0.22],
          [s * (hw * 0.48), hh],
          [-s * hw, hh],
        ];
        body = polyPath(pts);
        tornEdge = linePath(pts.slice(1, 6));
        // Single subtle shadow line just inside the torn edge so the card face stays clean & readable at 150px.
        tornShade = linePath(pts.slice(1, 6).map(([px, py]): Pt => [px - s * 1.4, py]));
        chunks =
          polyPath([
            [s * (hw * 0.56), -hh * 0.92],
            [s * (hw * 1.18), -hh * 0.72],
            [s * (hw * 0.95), -hh * 0.22],
            [s * (hw * 0.46), -hh * 0.4],
          ]) +
          (p.tiny
            ? ""
            : polyPath([
                [s * (hw * 0.85), hh * 0.02],
                [s * (hw * 1.38), -hh * 0.08],
                [s * (hw * 1.24), hh * 0.38],
                [s * (hw * 0.78), hh * 0.32],
              ]));
        if (!p.tiny) {
          const iw = hw - 2.4;
          const ih = hh - 2.6;
          motif =
            p.line(
              `M${f1(-s * iw * 0.05)} ${f1(-ih)}H${f1(-s * iw)}V${f1(ih)}H${f1(s * iw * 0.25)}`,
              {
                color: p.body,
                weight: 0.85,
                opacity: 0.82,
              },
            ) +
            p.dark(
              `M${f1(-s * 2.2)} ${f1(-3.4)}L${f1(-s * 2.2 + 2.2)} 0L${f1(-s * 2.2)} ${f1(3.4)}L${f1(-s * 2.2 - 2.2)} 0Z`,
              p.body,
            );
        }
      }

      const haloW = p.tiny ? 3.4 : 2.1;
      const edgeW = p.tiny ? 2.4 : 1.5;
      return (
        `<g transform="translate(${f1(c.x)} ${f1(c.y)}) rotate(${c.rot})">` +
        p.dark(body, HALO) +
        p.line(body, { color: HALO, weight: haloW, pressed: false }) +
        // Clean lightly pencilled card face: solid pale paper on whole cards so the diamond pip
        // never gets crossed by barcode hatch stripes, light shading along the edges.
        (c.stage === "whole"
          ? `<path d="${body}" fill="${fill}" opacity="${p.tiny ? 0.92 : 0.88}"/>` +
            (p.tiny
              ? ""
              : p.pencil(body, {
                  color: BONE_SHADE,
                  pressure: 0.34,
                  angle: -40 + idx * 14,
                  fade: { rim: 3.5 },
                }))
          : p.pencil(body, {
              color: fill,
              pressure: p.tiny ? 0.92 : 0.86,
              angle: -40 + idx * 14,
            })) +
        p.line(body, { color: BONE, weight: p.tiny ? 1.0 : "f", opacity: 0.84 }) +
        motif +
        (tornShade && !p.tiny
          ? p.line(tornShade, { color: BONE_SHADE, weight: 1.15, opacity: 0.65 })
          : "") +
        (tornEdge
          ? p.line(tornEdge, { color: p.accent, weight: edgeW }) +
            (p.tiny ? "" : p.line(tornEdge, { color: p.light, weight: 0.75, opacity: 0.9 }))
          : "") +
        (chunks
          ? p.dark(chunks, HALO) +
            p.pencil(chunks, { color: BONE, pressure: p.tiny ? 0.94 : 0.86, angle: -24 }) +
            p.line(chunks, { color: HALO, weight: p.tiny ? 2.2 : 1.0, pressed: false })
          : "") +
        `</g>`
      );
    };

    const pullStreaks = p.tiny
      ? ""
      : p.line("M42 26Q68 26 96 40M174 27Q154 33 134 48M164 112Q146 102 131 86", {
          color: p.accent,
          weight: 1.85,
          opacity: 0.74,
          taper: "start",
        }) +
        p.line("M52 28Q74 29 94 40M168 30Q152 36 136 48", {
          color: p.light,
          weight: 0.85,
          opacity: 0.5,
          taper: "start",
        });

    const riftSparks = [
      [tx + 24, 65, 3.6],
      [tx - 22, 52, 3.2],
      [tx + 21, 84, 2.5],
    ] as const;

    // --- Skeletal hand: lightly pencilled bones with clean underside shadow strokes.
    const wx = 56;
    const wy = 141;
    const tilt = (28 * Math.PI) / 180;
    const rot = ([x, y]: Pt): Pt => [
      wx + (x * Math.cos(tilt) - y * Math.sin(tilt)),
      wy + (x * Math.sin(tilt) + y * Math.cos(tilt)),
    ];
    type Bone = { a: Pt; b: Pt; w: number; keepTiny: boolean };
    const bones: Bone[] = [];
    const deg = (d: number) => (d * Math.PI) / 180;
    const finger = (
      start: Pt,
      angle: number,
      lens: ReadonlyArray<number>,
      curl: number,
      w: number,
      keepTiny: boolean,
    ) => {
      let [x, y] = start;
      let a = angle;
      for (const [i, l] of lens.entries()) {
        const nx = x + Math.sin(a) * l;
        const ny = y - Math.cos(a) * l;
        bones.push({
          a: rot([x, y]),
          b: rot([nx, ny]),
          w: w * (1 - i * 0.14),
          keepTiny,
        });
        x = nx;
        y = ny;
        a += curl;
      }
    };

    bones.push({ a: rot([-7.5, 32]), b: rot([-6, -1]), w: 8.0, keepTiny: true });
    bones.push({ a: rot([7.5, 32]), b: rot([6, -1]), w: 7.0, keepTiny: true });
    finger([11, -15], deg(26), [15, 11], deg(7), 5.0, false);
    finger([4, -19], deg(12), [20, 14], deg(6), 5.7, true);
    finger([-3.5, -20], deg(-2), [23, 16], deg(6), 6.0, true);
    finger([-11, -17], deg(-16), [19, 13], deg(7), 5.7, true);
    finger([-12, -8], deg(-50), [14, 10], deg(10), 5.8, true);

    const palm = polyPath([
      rot([-11, -2]),
      rot([-14, -11]),
      rot([-12, -18]),
      rot([-3.5, -21]),
      rot([5.5, -20]),
      rot([13, -15]),
      rot([11, -5]),
      rot([8, 0]),
      rot([-8, 0]),
    ]);
    const palmGrooves =
      linePath([rot([-6.5, -17]), rot([-5.5, -4])]) +
      linePath([rot([0, -18]), rot([0, -4])]) +
      linePath([rot([6.5, -16]), rot([5.5, -4])]);

    const handMarkup = () => {
      if (p.tiny) {
        const tinyBones = bones.filter((b) => b.keepTiny);
        const strokes = tinyBones
          .map((b) => {
            const d = `M${f1(b.a[0])} ${f1(b.a[1])}L${f1(b.b[0])} ${f1(b.b[1])}`;
            return (
              p.line(d, { color: HALO, weight: f1(b.w + 3.8) }) +
              p.line(d, { color: BONE_MID, weight: f1(b.w * 0.96) })
            );
          })
          .join("");
        return (
          p.dark(palm, HALO) +
          p.line(palm, { color: HALO, weight: 3.4 }) +
          strokes +
          p.pencil(palm, { color: BONE_MID, pressure: 0.92 })
        );
      }
      const bonePaths = bones
        .map((b) => {
          const d = boneShape(b.a, b.b, b.w * 0.62);
          const ang = (Math.atan2(b.b[1] - b.a[1], b.b[0] - b.a[0]) * 180) / Math.PI;
          return (
            p.dark(d, HALO) +
            p.line(d, { color: HALO, weight: 2.3, pressed: false }) +
            p.pencil(d, { color: BONE, pressure: 0.84, angle: ang }) +
            p.line(d, { color: BONE, weight: "f", opacity: 0.88 }) +
            p.line(boneShadeStroke(b.a, b.b, b.w), {
              color: BONE_SHADE,
              weight: 1.25,
              opacity: 0.8,
            })
          );
        })
        .join("");
      return (
        p.dark(palm, HALO) +
        p.line(palm, { color: HALO, weight: 2.5, pressed: false }) +
        p.pencil(palm, { color: BONE_MID, pressure: 0.78, angle: -62 }) +
        p.line(palmGrooves, { color: BONE_SHADE, weight: 1.2, opacity: 0.8 }) +
        bonePaths
      );
    };

    // --- Ground: calm band of ash with a few subtle horizontal reflected light strokes (never a blob or zigzag).
    const ashHorizon = `M-12 147Q26 146 54 141Q82 146 115 146Q172 146 228 144`;
    const ashBot = p.tiny ? 260 : 184;
    const ashFill = `${ashHorizon}L228 ${ashBot}L-12 ${ashBot}Z`;
    const ashLitRim = `M${tx - 38} 145.4Q${tx - 12} 146 ${tx} 146Q${tx + 18} 146 ${tx + 38} 145.6`;
    const ashReflStrokes =
      `M${tx - 32} 149.2Q${tx} 149.6 ${tx + 34} 149.1` +
      `M${tx - 22} 152.8Q${tx + 2} 153.2 ${tx + 24} 152.7` +
      `M${tx - 12} 156.4H${tx + 14}`;

    return (
      p.stars(
        starField([
          [12, 16, 1.3],
          [52, 13, 1.1],
          [84, 17, 1.4],
          [150, 15, 1.3],
          [202, 16, 1.5],
          [15, 86, 1.1],
          [204, 72, 1.2],
          [198, 126, 1.1],
          [16, 126, 1.2],
        ]),
      ) +
      // Subtle warm scorch hugging the rift silhouette.
      p.scumble(tx, ty, 24, 44, { color: p.accent, pressure: 0.24, angle: -52 }) +
      pullStreaks +
      p.line(cracks, { color: p.accent, weight: "f", opacity: 0.82, taper: "end" }) +
      // Tight, cleanly registered hot burnished gold edge around bare pitch-black paper (zero doubled offset!).
      `<path d="${tear}" fill="none" stroke="${EMBER}" stroke-width="${p.tiny ? 8.2 : 5.2}" stroke-linejoin="miter" opacity="0.46"/>` +
      p.dark(tear, VOID) +
      // Swallowed card shards lightly pencilled inside the pure bare black void (zero interior hatching!).
      p.pencil(swallowedShard, {
        color: BONE,
        pressure: p.tiny ? 0.92 : 0.8,
        angle: -34,
        within: tear,
      }) +
      p.line(swallowedShard, { color: p.accent, weight: p.tiny ? 1.5 : 0.95 }) +
      (p.tiny
        ? ""
        : p.pencil(swallowedShardSmall, {
            color: BONE_MID,
            pressure: 0.76,
            angle: 28,
            within: tear,
          }) + p.pencil(voidStars, { color: p.light, pressure: 0.9, within: tear })) +
      // Single tight hot burnished gold edge with crisp white-gold core + light hand-drawn restatement.
      `<path d="${tear}" fill="none" stroke="${p.accent}" stroke-width="${p.tiny ? 5.6 : 3.1}" stroke-linejoin="miter"/>` +
      p.line(tear, { color: p.light, weight: p.tiny ? 2.2 : 1.35 }) +
      // Five lightly pencilled cards scaled by distance.
      cards.map(renderCard).join("") +
      // Crisp gold sparks at key tear vertices.
      riftSparks
        .map(([sx, sy, sr], i) =>
          p.tiny && i > 1
            ? ""
            : p.pencil(star4(sx, sy, p.tiny ? sr * 1.15 : sr, 0.24), {
                color: p.light,
                pressure: 1,
              }),
        )
        .join("") +
      // Lightly pencilled skeletal hand reaching toward the rift.
      handMarkup() +
      // Calm ash ground band: dark paper near horizon fading softly into quiet horizontal strokes.
      p.dark(ashFill, ASH_DARK) +
      p.pencil(ashFill, {
        color: ASH_MID,
        pressure: 0.32,
        angle: 2,
        fade: { from: [tx, 178], to: [tx, 145] },
      }) +
      p.line(ashHorizon, { color: ASH_RIM, weight: p.tiny ? 2.6 : 1.5, opacity: 0.82 }) +
      p.line(ashLitRim, {
        color: p.light,
        weight: p.tiny ? 2.4 : 1.5,
        opacity: 0.82,
        taper: "both",
      }) +
      (p.tiny
        ? ""
        : p.line(ashReflStrokes, {
            color: p.accent,
            weight: 1.15,
            opacity: 0.42,
            taper: "both",
          }))
    );
  },
  // Composed afresh for the standard 160×240 box: the painting does not use the wide `box` above.
  reference: (k) => {
    const [vx, vw] = [k.view.x, k.view.w];
    const dark = "#040107";
    const corner = k.mix(k.suit.deep, k.local.indigo, 0.2);
    // Everything the rift is unmaking is cold: violet-grey paper and ash, ivory bone. Only its edge is hot.
    const paper = k.mix(k.mix(k.local.slate, k.local.silver, 0.5), k.local.violet, 0.26);
    const cold = {
      glint: k.mix(k.local.silver, k.local.violet, 0.14),
      lit: paper,
      mid: k.mix(k.local.slate, k.local.violet, 0.4),
      shadow: k.mix(k.local.indigo, k.suit.deep, 0.5),
      deep: k.mix(k.local.indigo, k.suit.deep, 0.82),
    };
    const bone = {
      glint: k.mix(k.local.bone, "#FFFFFF", 0.5),
      lit: k.mix(k.local.bone, k.local.ice, 0.18),
      mid: k.mix(k.local.ash, k.local.violet, 0.36),
      shadow: k.mix(k.local.slate, k.suit.dark, 0.6),
    };

    // The rift: torn in from above the picture, widest at its middle, down to a point.
    const tearPts: Pt[] = [
      [112, -4],
      [105, 26],
      [111, 40],
      [89, 70],
      [100, 84],
      [81, 112],
      [95, 124],
      [91, 146],
      [101, 174],
      [109, 148],
      [122, 136],
      [116, 116],
      [135, 92],
      [123, 78],
      [139, 50],
      [128, 36],
      [135, -4],
    ];
    const tear = polyPath(tearPts);
    // Its burning edge is ragged: every stretch of it a different width, so no band of it is even.
    // Each point of the tear is pushed outward (left side left, right side right, the tip down).
    const fringe = tearPts.flatMap((a, i) => {
      const b = tearPts[(i + 1) % tearPts.length]!;
      const side = i < 8 ? -1 : 1;
      return [0, 0.36, 0.7].map((t, j) => {
        const tip = i === 8 && j === 0;
        // Here and there the fire thins to a hair.
        const width = tip
          ? 1.5
          : j === 0
            ? 0.5 + k.rnd() * 0.5
            : k.rnd() < 0.34
              ? 0.1
              : 0.35 + k.rnd() * 0.95;
        const jag = j === 0 ? 0 : (k.rnd() - 0.5) * 2.6;
        return {
          x: a[0] + (b[0] - a[0]) * t + jag,
          y: a[1] + (b[1] - a[1]) * t,
          push: tip ? ([0, 1] as const) : ([side, 0.12] as const),
          width,
          // The left bank is the shearing edge: only there does the lip burn white.
          white: side < 0 || tip ? 1 : 0.2,
        };
      });
    });
    const band = (reach: number, part: "all" | "lip" | "right" = "all") =>
      polyPath(
        fringe.map((f): Pt => {
          const r =
            reach *
            f.width *
            (part === "lip" ? f.white : part === "right" && f.white === 1 ? 0 : 1);
          return [f.x + f.push[0] * r, f.y + f.push[1] * r];
        }),
      );
    // Side cracks, each tapering from the rift to a point.
    const crack = (a: Pt, b: Pt, c: Pt, w: number) =>
      polyPath([
        [a[0], a[1] - w],
        [b[0], b[1] - w * 0.5],
        c,
        [b[0], b[1] + w * 0.5],
        [a[0], a[1] + w],
      ]);
    const crackLines: ReadonlyArray<readonly [Pt, Pt, Pt]> = [
      [
        [90, 70],
        [79, 65],
        [70, 68.5],
      ],
      [
        [138, 50],
        [149, 45],
        [157, 48.5],
      ],
      [
        [134, 92],
        [141, 96],
        [147, 99.5],
      ],
    ];
    const cracks = (w: number) => crackLines.map(([a, b, c]) => crack(a, b, c, w)).join("");
    const swallowed =
      polyPath([
        [108, 86],
        [118, 82],
        [116, 96],
        [107, 97],
      ]) +
      polyPath([
        [102, 118],
        [108, 114],
        [107, 123],
      ]) +
      polyPath([
        [119, 54],
        [125, 57],
        [121, 63],
      ]);

    // A skeletal hand reaching out of the ash toward the rift.
    // Each finger bends at its own joint, and the thumb turns in, so the hand reaches for the rift.
    const fingers: ReadonlyArray<ReadonlyArray<Pt>> = [
      [
        [34, 199],
        [24, 187],
        [21, 174],
        [27, 165],
      ],
      [
        [37, 196],
        [38, 175],
        [42, 160],
        [50, 150],
        [58, 145],
      ],
      [
        [41, 195],
        [47, 173],
        [56, 157],
        [65, 145],
        [72, 136],
      ],
      [
        [45, 196],
        [55, 177],
        [66, 164],
        [76, 157],
        [85, 156],
      ],
      [
        [48, 199],
        [61, 185],
        [72, 177],
        [80, 174],
        [86, 177],
      ],
    ];
    const segments = [
      ...fingers.flatMap((f) =>
        f.slice(0, -1).map((a, i) => [a, f[i + 1]!, 5.6 - i * 0.6] as const),
      ),
      [[20, 244], [33, 208], 6.8] as const,
      [[30, 246], [41, 210], 6.4] as const,
    ];
    const bones = segments.map(([a, b, w]) => boneShape(a, b, w)).join("");
    // The lit plane of each bone: narrower, and set toward the rift.
    // Ivory only on the planes that face the rift: the thumb and the wrist stay in violet shade.
    const boneLight = segments
      .slice(3, -2)
      .map(([a, b, w]) =>
        boneShape([a[0] + w * 0.2, a[1] - w * 0.1], [b[0] + w * 0.2, b[1] - w * 0.1], w * 0.6),
      )
      .join("");
    const knuckles = fingers.flatMap((f) =>
      f.slice(1, -1).map((pt, i) => [pt[0], pt[1], 3.1 - i * 0.3] as const),
    );
    const carpals: ReadonlyArray<readonly [number, number, number]> = [
      [33, 204, 3.8],
      [39.5, 201, 4],
      [46, 203, 3.8],
      [36, 209.5, 3.6],
      [43, 209.5, 3.8],
    ];
    const shaded = [...knuckles.slice(0, 2), ...carpals];
    const joints = knuckles.slice(2);
    const jointDots = [...shaded, ...joints].map(([x, y, r]) => circle(x, y, r)).join("");

    // Cards drifting in: whole and large at the edges of the picture, smaller and coming apart
    // as they near the rift.
    const cards = [
      { x: 13, y: 60, w: 32, h: 45, rot: -24, side: 1, torn: false },
      { x: 166, y: 78, w: 29, h: 41, rot: 27, side: -1, torn: false },
      { x: 52, y: 108, w: 22, h: 31, rot: 16, side: 1, torn: true },
      { x: 154, y: 136, w: 21, h: 30, rot: -22, side: -1, torn: true },
      { x: 134, y: 184, w: 15, h: 21, rot: -48, side: -1, torn: true },
    ] as const;
    const cardParts = cards.map((c) => {
      const [hw, hh, s] = [c.w / 2, c.h / 2, c.side];
      const tornPts: Pt[] = [
        [s * hw * 0.12, -hh],
        [s * hw * 0.34, -hh * 0.42],
        [s * hw * 0.02, -hh * 0.04],
        [s * hw * 0.66, hh * 0.24],
        [s * hw * 0.46, hh],
      ];
      const body = c.torn
        ? polyPath([[-s * hw, -hh], ...tornPts, [-s * hw, hh]])
        : `M${f1(-hw + 2.4)} ${f1(-hh)}H${f1(hw - 2.4)}Q${f1(hw)} ${f1(-hh)} ${f1(hw)} ${f1(-hh + 2.4)}V${f1(hh - 2.4)}Q${f1(hw)} ${f1(hh)} ${f1(hw - 2.4)} ${f1(hh)}H${f1(-hw + 2.4)}Q${f1(-hw)} ${f1(hh)} ${f1(-hw)} ${f1(hh - 2.4)}V${f1(-hh + 2.4)}Q${f1(-hw)} ${f1(-hh)} ${f1(-hw + 2.4)} ${f1(-hh)}Z`;
      const chunks = c.torn
        ? polyPath([
            [s * hw * 0.62, -hh * 0.94],
            [s * hw * 1.3, -hh * 0.74],
            [s * hw * 1.04, -hh * 0.22],
            [s * hw * 0.52, -hh * 0.4],
          ]) +
          polyPath([
            [s * hw * 0.96, hh * 0.04],
            [s * hw * 1.56, -hh * 0.1],
            [s * hw * 1.4, hh * 0.42],
            [s * hw * 0.88, hh * 0.34],
          ])
        : "";
      const [iw, ih] = [hw - 3.6, hh - 3.8];
      const border = c.torn
        ? `M${f1(-s * iw * 0.1)} ${f1(-ih)}H${f1(-s * iw)}V${f1(ih)}H${f1(s * iw * 0.2)}`
        : `M${f1(-iw)} ${f1(-ih)}H${f1(iw)}V${f1(ih)}H${f1(-iw)}Z`;
      const px = c.torn ? -s * hw * 0.42 : 0;
      const pip = `M${f1(px)} ${f1(-hh * 0.3)}L${f1(px + hw * 0.3)} 0L${f1(px)} ${f1(hh * 0.3)}L${f1(px - hw * 0.3)} 0Z`;
      const place = (svg: string) =>
        `<g transform="translate(${c.x} ${c.y}) rotate(${c.rot})">${svg}</g>`;
      return { ...c, body, chunks, border, pip, tornEdge: c.torn ? linePath(tornPts) : "", place };
    });
    const placed = (pick: (c: (typeof cardParts)[number]) => string) =>
      cardParts.map((c) => c.place(`<path d="${pick(c)}"/>`)).join("");
    const whiten = (svg: string, v: number) => `<g fill="#fff" opacity="${v}">${svg}</g>`;

    // Scraps trail from the torn cards into the dark, smaller and dimmer as they go, and one
    // card has turned edge-on to the viewer as it falls in.
    const trail = (from: Pt, to: Pt, n: number) =>
      Array.from({ length: n }, (_, i) => {
        const t = (i + 0.6) / n;
        const [x, y] = [
          from[0] + (to[0] - from[0]) * t + (k.rnd() - 0.5) * 5,
          from[1] + (to[1] - from[1]) * t + (k.rnd() - 0.5) * 7,
        ];
        const r = 3.6 - t * 2.2;
        const a = k.rnd() * Math.PI;
        const [c, sn] = [Math.cos(a) * r, Math.sin(a) * r];
        return {
          t,
          d: polyPath([
            [x - c, y - sn],
            [x + sn * 0.7, y - c * 0.7],
            [x + c, y + sn],
            [x - sn * 0.5, y + c * 0.5],
          ]),
        };
      });
    const scraps = [
      ...trail([64, 104], [104, 110], 6),
      ...trail([142, 132], [110, 126], 5),
      ...trail([128, 178], [106, 160], 3),
    ];
    const edgeOn = polyPath([
      [146, 100],
      [149.4, 99],
      [158, 124],
      [154.8, 125.4],
    ]);

    const ash = `M${vx} 208C-8 199 26 202 62 208C96 214 128 206 160 201C176 199 190 201 ${vx + vw} 205V240H${vx}Z`;
    const dune = `M${vx} 224C-4 216 40 218 84 224C128 230 168 222 ${vx + vw} 220V240H${vx}Z`;
    const ashDark = k.mix(k.suit.dark, cold.shadow, 0.4);
    const flecks: ReadonlyArray<readonly [number, number, number]> = [
      [62, 52, 1.6],
      [74, 92, 1.4],
      [64, 136, 1.5],
      [148, 104, 1.6],
      [144, 66, 1.3],
      [130, 160, 1.5],
      [36, 128, 1.3],
      [170, 168, 1.4],
      [-6, 110, 1.4],
      [118, 196, 1.3],
      [28, 30, 1.4],
      [160, 28, 1.4],
    ];
    const sparks: ReadonlyArray<readonly [number, number, number]> = [
      [84, 58, 1.4],
      [144, 76, 1.3],
      [76, 100, 1.5],
      [128, 122, 1.3],
      [86, 152, 1.3],
      [110, 182, 1.5],
      [96, 192, 1.2],
    ];

    const picture =
      k.sky({
        horizon: 112,
        lift: 0.14,
        glow: { at: [110, 96], r: 92, color: k.suit.bright, strength: 0.4 },
      }) +
      // Cold wine air, falling to violet-black in the corners, so the rift's edge is the only heat.
      `<rect x="${vx}" y="0" width="${vw}" height="240" fill="${k.local.wine}" opacity="0.3"/>` +
      `<rect x="${vx}" y="0" width="${vw}" height="240" fill="${k.rad([104, 104], 172, [
        [0.42, corner, 0],
        [1, corner, 0.9],
      ])}"/>` +
      // The ash below: dark wine ground, its crests catching a little cold light.
      k.fill(
        ash,
        k.lin(
          [0, 200],
          [0, 240],
          [
            [0, k.mix(k.suit.mid, cold.mid, 0.35)],
            [0.4, ashDark],
            [1, k.suit.deep],
          ],
        ),
      ) +
      k.clip(
        ash,
        k.soft(
          k.line(
            `M-30 204C10 199 40 203 62 207C96 213 128 206 160 201`,
            k.mix(cold.lit, k.suit.mid, 0.3),
            2.6,
            0.75,
          ),
          1.4,
        ) + k.glow(101, 205, 26, k.local.flame, 0.3),
      ) +
      // The rift: a haze of heat, an orange fringe, gold, a white-hot lip, and then nothing.
      k.soft(k.fill(band(8.5), k.local.flameEdge, 0.36), 3) +
      k.fill(band(5.4), k.mix(k.local.flameEdge, k.local.ember, 0.35)) +
      k.fill(band(3.6), k.mix(k.local.flame, k.local.flameEdge, 0.45)) +
      k.fill(cracks(1.7), k.mix(k.local.flameEdge, k.local.ember, 0.35)) +
      k.fill(cracks(0.8), k.local.flame) +
      k.fill(band(2.3), k.local.flame) +
      // The right bank has cooled to a broad dull copper; the left still shears white-hot.
      k.fill(band(4.6, "right"), k.mix(k.local.copper, k.local.ember, 0.4)) +
      k.fill(band(1.3, "lip"), k.local.flameCore) +
      // Nothing, but with depth: black at its heart, the faintest cold violet toward its walls.
      k.fill(
        tear,
        k.rad([110, 92], 88, [
          [0, dark],
          [0.5, dark],
          [1, k.mix(dark, k.local.indigo, 0.34)],
        ]),
      ) +
      k.fill(swallowed, cold.shadow, 0.85) +
      // The cards: a dark behind each, cold paper lit on the side that faces the rift.
      cardParts
        .map((c) =>
          c.place(
            k.soft(k.fill(c.body, dark, 0.55), 2.2) +
              k.fill(
                c.body,
                k.lin(
                  [-c.side * c.w * 0.5, -c.h * 0.3],
                  [c.side * c.w * 0.5, c.h * 0.3],
                  [
                    [0, cold.mid],
                    [0.6, cold.lit],
                    [1, cold.glint],
                  ],
                ),
              ) +
              k.soft(
                k.line(c.border, cold.shadow, 1.3, 0.7) + k.fill(c.pip, cold.shadow, 0.9),
                0.45,
              ) +
              (c.torn
                ? k.fill(c.chunks, cold.lit) + k.line(c.tornEdge, k.mix(cold.deep, dark, 0.4), 1.9)
                : ""),
          ),
        )
        .join("") +
      scraps.map((sc) => k.fill(sc.d, k.mix(cold.lit, cold.shadow, sc.t * 0.75))).join("") +
      k.soft(k.fill(edgeOn, dark, 0.5), 1.6) +
      k.fill(edgeOn, cold.glint) +
      k.line("M149.4 99L158 124", cold.mid, 1.1) +
      // The hand: ivory, lit from the rift, each bone with its shadow side, and its shadow on the ash.
      k.soft(`<ellipse cx="34" cy="213" rx="19" ry="3.6" fill="${dark}" opacity="0.7"/>`, 1.8) +
      k.soft(k.fill(bones + jointDots, dark, 0.6), 2.4) +
      k.fill(bones, bone.mid) +
      k.clip(bones, k.fill(boneLight, bone.lit)) +
      shaded
        .map(
          ([x, y, r]) =>
            k.fill(circle(x, y, r), bone.shadow) +
            k.fill(circle(x + r * 0.2, y - r * 0.2, r * 0.72), bone.mid),
        )
        .join("") +
      joints
        .map(
          ([x, y, r]) =>
            k.fill(circle(x, y, r), bone.mid) +
            k.fill(circle(x + r * 0.22, y - r * 0.2, r * 0.74), bone.lit) +
            k.fill(circle(x + r * 0.38, y - r * 0.36, r * 0.3), bone.glint),
        )
        .join("") +
      k.fill(dune, k.mix(ashDark, k.suit.deep, 0.6));

    return {
      picture,
      focus: [16, 216],
      salience:
        k.focus(110, 96, 40, 94) +
        k.mark(bones + jointDots, 0.9, 2.5) +
        whiten(
          placed((c) => c.body + c.chunks),
          0.62,
        ) +
        k.mark(cracks(1.7), 0.8, 1.6) +
        k.mark(scraps.map((sc) => sc.d).join("") + edgeOn, 0.7, 1.2),
      direction:
        k.dir(tear, 80) +
        k.dir(ash, 3) +
        segments.map(([a, b, w]) => k.flow([a, b], w * 2)).join(""),
      crisp: k.mark(tear) + k.mark(bones),
      specks: k.fill(starField(flecks), cold.lit) + k.fill(starField(sparks), k.local.flame),
    };
  },
};
