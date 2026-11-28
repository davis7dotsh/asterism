import { circle, sample, star4, starField, type Pt } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const DARK = "#060409";
const WARM_GOLD = "#FFE9A8";
const WARM_BURNISH = "#FFF8E4";
const f1 = (v: number) => Math.round(v * 10) / 10;

type LeafOpts = {
  readonly len: number;
  readonly w: number;
  readonly wBot?: number;
  readonly bend?: number;
  readonly teeth?: number;
  readonly hairs?: boolean;
};

/**
 * Broad cordate (heart-based) stinging nettle leaf along +x, tapering to a pointed tip with
 * regular sawteeth. Returns `topHalf` and `botHalf` so each side strokes outward from the midrib.
 */
const makeLeaf = ({ len, w, wBot = w, bend = 4.5, teeth = 8, hairs = false }: LeafOpts) => {
  const cy = (t: number) => bend * t * t;
  const prof = (t: number, width: number) => {
    if (t <= 0 || t >= 1) return 0;
    return Math.sin(Math.pow(t, 0.48) * Math.PI) * Math.pow(1 - t * 0.26, 0.72) * width;
  };

  const shX = len * 0.07;
  const shTop = w * 0.56;
  const shBot = wBot * 0.56;
  const topSegs: string[] = [
    `C${f1(-len * 0.05)} ${f1(-shTop * 0.65)} ${f1(-len * 0.01)} ${f1(-shTop * 1.05)} ${f1(shX)} ${f1(cy(0.07) - shTop)}`,
  ];
  const botSegs: string[] = [];
  const hairPaths: string[] = [];

  const startT = 0.09;
  for (let i = 1; i <= teeth; i++) {
    const t0 = startT + ((1 - startT) * (i - 1)) / teeth;
    const t1 = startT + ((1 - startT) * i) / teeth;
    const tn = t0 + (t1 - t0) * 0.2;
    const xn = tn * len;
    const xt = t1 * len;
    const isTip = i === teeth;

    const yn = cy(tn);
    const yt = cy(t1);
    const hnTop = prof(tn, w) * 0.91;
    const htTop = isTip ? 0 : prof(t1, w) * 1.02 + 0.45;
    const hnBot = prof(tn, wBot) * 0.91;
    const htBot = isTip ? 0 : prof(t1, wBot) * 1.02 + 0.45;

    const ctrlX = xt - len * 0.025;
    topSegs.push(
      `L${f1(xn)} ${f1(yn - hnTop)}Q${f1(ctrlX)} ${f1(yt - htTop - 0.2)} ${f1(xt)} ${f1(yt - htTop)}`,
    );
    botSegs.unshift(`Q${f1(ctrlX)} ${f1(yt + htBot + 0.2)} ${f1(xn)} ${f1(yn + hnBot)}`);
    botSegs.unshift(`L${f1(xt)} ${f1(yt + htBot)}`);

    if (hairs && !isTip && i >= 1 && i <= teeth - 1 && i % 2 === 1) {
      hairPaths.push(`M${f1(xt)} ${f1(yt - htTop)}l2.2 -3M${f1(xt)} ${f1(yt + htBot)}l2.1 2.8`);
    }
  }

  const spineCtrlX = f1(len * 0.5);
  const spineCtrlY = f1(bend * 0.25);
  const tipX = f1(len);
  const tipY = f1(cy(1));

  const botClose = `C${f1(-len * 0.01)} ${f1(shBot * 1.05)} ${f1(-len * 0.05)} ${f1(shBot * 0.65)} 0 0`;
  const outline = `M0 0${topSegs.join("")}${botSegs.join("")}L${f1(shX)} ${f1(cy(0.07) + shBot)}${botClose}Z`;
  const topHalf = `M0 0${topSegs.join("")}Q${spineCtrlX} ${spineCtrlY} 0 0Z`;
  const botHalf = `M0 0Q${spineCtrlX} ${spineCtrlY} ${tipX} ${tipY}${botSegs.join("")}L${f1(shX)} ${f1(cy(0.07) + shBot)}${botClose}Z`;
  const midrib = `M0 0Q${spineCtrlX} ${spineCtrlY} ${f1(len * 0.92)} ${f1(cy(0.92))}`;

  const veinTs = teeth >= 7 ? [0.22, 0.46, 0.68] : [0.28, 0.58];
  const veins = veinTs
    .map((t) => {
      const x0 = len * t;
      const y0 = cy(t);
      const tEnd = Math.min(0.92, t + 0.14);
      const x1 = len * tEnd;
      const y1 = cy(tEnd);
      const hTop = prof(tEnd, w) * 0.74;
      const hBot = prof(tEnd, wBot) * 0.74;
      const cx = x0 + (x1 - x0) * 0.45;
      return (
        `M${f1(x0)} ${f1(y0)}Q${f1(cx)} ${f1(y0 - hTop * 0.55)} ${f1(x1)} ${f1(y1 - hTop)}` +
        `M${f1(x0)} ${f1(y0)}Q${f1(cx)} ${f1(y0 + hBot * 0.55)} ${f1(x1)} ${f1(y1 + hBot)}`
      );
    })
    .join("");

  return { outline, topHalf, botHalf, midrib, veins, hairs: hairPaths.join("") };
};

/** Tapered ribbed stalk along `pts`, with subtle node swellings at `nodeYs` and a flared root collar. */
const buildStem = (pts: ReadonlyArray<Pt>, nodeYs: ReadonlyArray<number>) => {
  const left: string[] = [];
  const right: string[] = [];
  const center: string[] = [];
  const ridge: string[] = [];
  const last = pts.length - 1;
  for (let i = 0; i <= last; i++) {
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(last, i + 1)]!;
    const [x, y] = pts[i]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const tx = (b[0] - a[0]) / len;
    const ty = (b[1] - a[1]) / len;
    const t = i / last;
    const rootFlare = t < 0.08 ? Math.pow(1 - t / 0.08, 2) * 1.9 : 0;
    let w = 3.2 * (1 - t * 0.68) + rootFlare;
    for (const ny of nodeYs) {
      const d = Math.abs(y - ny);
      if (d < 6) w += 0.6 * Math.cos((d / 6) * (Math.PI / 2));
    }
    left.push(`${f1(x - ty * w)} ${f1(y + tx * w)}`);
    right.push(`${f1(x + ty * w)} ${f1(y - tx * w)}`);
    center.push(`${f1(x)} ${f1(y)}`);
    if (i > 0 && i < last) ridge.push(`${f1(x - ty * w * 0.16)} ${f1(y + tx * w * 0.16)}`);
  }
  return {
    outline: `M${left.join("L")}L${[...right].reverse().join("L")}Z`,
    center: `M${center.join("L")}`,
    ridge: `M${ridge.join("L")}`,
  };
};

/** Slender pointed floret bract/bud oriented at `deg` (0 = up). */
const floret = (x: number, y: number, r: number, deg: number) => {
  const rad = (deg * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  const px = -dy;
  const py = dx;
  const tipX = x + dx * r * 1.85;
  const tipY = y + dy * r * 1.85;
  const baseX = x - dx * r * 0.7;
  const baseY = y - dy * r * 0.7;
  const side = r * 0.75;
  return (
    `M${f1(baseX)} ${f1(baseY)}` +
    `Q${f1(x + px * side)} ${f1(y + py * side)} ${f1(tipX)} ${f1(tipY)}` +
    `Q${f1(x - px * side)} ${f1(y - py * side)} ${f1(baseX)} ${f1(baseY)}Z`
  );
};

/** Drooping nettle catkin tassel hanging from an upper axil. */
const buildCatkin = (x: number, y: number, side: -1 | 1, reach: number, drop: number) => {
  const x1 = x + side * reach * 0.62;
  const y1 = y - 1;
  const x2 = x + side * reach;
  const y2 = y + drop;
  const stem = `M${f1(x)} ${f1(y)}Q${f1(x1)} ${f1(y1)} ${f1(x2)} ${f1(y2)}`;
  const buds: string[] = [];
  const glints: string[] = [];
  for (let i = 1; i <= 3; i++) {
    const t = i / 3.1;
    const u = 1 - t;
    const px = u * u * x + 2 * u * t * x1 + t * t * x2;
    const py = u * u * y + 2 * u * t * y1 + t * t * y2;
    const r = 2.2 - t * 0.4;
    buds.push(floret(px, py + 1.4, r, side * 145));
    glints.push(circle(px, py + 0.9, r * 0.36));
  }
  return { stem, buds: buds.join(""), glints: glints.join("") };
};

/** Nettle: a sturdy flowering stinging nettle with bold opposite leaves; one glowing leaf has snapped off and drops away. Your opponent discards. */
export const nettle: ArtPiece = {
  focus: [32, 206],
  draw: (p) => {
    const leafDark = p.mix(p.body, DARK, 0.72);
    const stemBase = p.mix(p.body, p.accent, 0.46);
    const soilTone = p.mix(p.body, p.accent, 0.24);

    const nodeYs = [168, 128, 94, 68];
    const spine = sample(
      [
        [54, 203],
        [58.5, 168],
        [55.5, 128],
        [60.5, 94],
        [59.5, 68],
        [60.5, 48],
      ],
      6,
    );
    const stem = buildStem(spine, nodeYs);

    // Each leaf stroked from the midrib outward (-34 deg upper half, +34 deg lower half),
    // deep dark pencil anchored at the stem base easing toward airy tips so leaves separate cleanly.
    const drawAttachedLeaf = (
      x: number,
      y: number,
      side: -1 | 1,
      angle: number,
      opts: LeafOpts & { readonly tone?: "back" | "mid" | "front" },
    ) => {
      const l = makeLeaf(opts);
      const petiole = opts.len > 28 ? 5 : 3;
      const tone = opts.tone ?? "mid";
      const hiP = tone === "front" ? 0.66 : tone === "mid" ? 0.48 : 0.28;
      const loP = tone === "front" ? 0.34 : tone === "mid" ? 0.22 : 0.12;
      const petiolePath = `M0 0Q${f1(petiole * 0.5)} -0.8 ${petiole} 0`;
      const baseR = f1(opts.len * 0.56);
      const tipEnd: Pt = [f1(opts.len * 0.96), f1(opts.bend ?? 4)];
      return (
        `<g transform="translate(${f1(x)} ${f1(y)}) scale(${side} 1) rotate(${angle})">` +
        p.m(petiolePath) +
        `<g transform="translate(${petiole} 0)">` +
        p.dark(l.outline, p.mix(p.body, DARK, 0.36)) +
        // Top half: steeper strokes fanning outward from the midrib (-48 deg), easing toward the teeth.
        p.pencil(l.topHalf, {
          color: p.accent,
          pressure: hiP,
          angle: -48,
          ...(tone === "back" ? {} : { fade: { from: [f1(opts.len * 0.2), -2], to: tipEnd } }),
        }) +
        // Lower half: deeper value fanning downward from the midrib (+46 deg).
        p.pencil(l.botHalf, { color: p.accent, pressure: loP, angle: 46 }) +
        // Strong darker pencil anchored where each leaf meets the stem.
        p.pencil(l.outline, {
          color: leafDark,
          pressure: tone === "front" ? 0.88 : 0.82,
          angle: 12,
          fade: { at: [0, 0], r: baseR, hold: 0.24 },
        }) +
        p.line(l.outline, {
          weight: tone === "back" ? p.weight("m") * 0.82 : p.weight("m"),
          opacity: tone === "back" ? 0.82 : 0.92,
        }) +
        p.lf(l.midrib) +
        p.f(l.veins) +
        (opts.hairs ? p.f(l.hairs) : "") +
        `</g></g>`
      );
    };

    const catkins = [buildCatkin(57.5, 69, -1, 19, 10), buildCatkin(61.5, 69, 1, 21, 10)];
    const catkinStems = catkins.map((c) => c.stem).join("");
    const catkinBuds = catkins.map((c) => c.buds).join("");
    const catkinGlints = catkins.map((c) => c.glints).join("");

    const crownBuds =
      floret(60.5, 41.5, 2.9, 0) +
      floret(56.5, 45.5, 2.5, -34) +
      floret(64.5, 45.5, 2.5, 34) +
      floret(55, 51, 2.4, -52) +
      floret(66, 51, 2.4, 52) +
      floret(60.5, 48, 2.6, 0);
    const crownHeart =
      circle(60.5, 42, 1.3) + circle(57, 46, 1.0) + circle(64, 46, 1.0) + circle(60.5, 48.5, 1.1);

    const moundFill = `M-16 203Q55 201 176 203V244H-16Z`;
    const moundLine = `M-16 203Q55 201 176 203`;
    const soilLines = `M22 208Q54 206 86 208`;
    const blade = (x: number, y: number, h: number, lean: number) =>
      `M${f1(x - 1.3)} ${f1(y)}Q${f1(x + lean * 0.35)} ${f1(y - h * 0.6)} ${f1(x + lean)} ${f1(y - h)}Q${f1(x + lean * 0.25 + 1.2)} ${f1(y - h * 0.5)} ${f1(x + 1.3)} ${f1(y)}Z`;
    const tufts =
      blade(38, 202, 8.5, -4) +
      blade(43, 202, 6, 2) +
      blade(67, 202, 7.5, 3.5) +
      blade(72, 202, 5.5, -2);
    const pebble = circle(46, 206.5, 1.3);

    const backLeaves =
      drawAttachedLeaf(58, 68, -1, -24, { len: 24, w: 9.2, bend: 2.5, teeth: 5, tone: "back" }) +
      drawAttachedLeaf(61, 68, 1, -20, { len: 22, w: 8.6, bend: 2.5, teeth: 5, tone: "back" }) +
      drawAttachedLeaf(59, 94, -1, -18, { len: 39, w: 14.5, bend: 4.5, teeth: 6, tone: "mid" }) +
      drawAttachedLeaf(62, 94, 1, -14, { len: 35, w: 13.5, bend: 4, teeth: 6, tone: "mid" });

    const frontLeaves =
      drawAttachedLeaf(54, 128, -1, -8, {
        len: 37,
        w: 15.5,
        bend: 5.5,
        teeth: 7,
        hairs: true,
        tone: "front",
      }) +
      drawAttachedLeaf(56.5, 168, -1, 8, {
        len: 39,
        w: 16,
        bend: 5.5,
        teeth: 7,
        hairs: true,
        tone: "front",
      }) +
      drawAttachedLeaf(60, 168, 1, 16, {
        len: 29,
        w: 11.8,
        bend: 4,
        teeth: 5,
        tone: "front",
      });

    const stubOutline = `M57 127Q64.5 125 72.5 123L74 125.8L71 127Q64 129 57.5 130Z`;
    const stubFork = `M72.5 123L75.5 122M74 125.8L76 126.2`;
    const flutter = `M77 125C101 122 123 128 135 147`;
    const trailDots = [
      [84, 124.5, 1.3],
      [95.5, 124.8, 1.4],
      [107.5, 127.2, 1.4],
      [119.5, 132.5, 1.5],
      [129.5, 140.5, 1.6],
    ] as const;
    const trailBeads = trailDots.map(([x, y, r]) => circle(x, y, r)).join("");

    // Hero falling leaf: the single warm burnished accent, with clean crisp serrations (strokes kept inside).
    const falling = makeLeaf({
      len: 43,
      w: 17,
      wBot: 11,
      bend: -8,
      teeth: 7,
      hairs: false,
    });
    const fallingCore = `M8 -1Q20 -8 32 -4Q22 1.5 10 1.5Z`;
    const underCurl = `M11 8.5Q22 12.5 33 3.5Q26 5.2 19 4.0Q14 4.0 11 8.5Z`;
    const foldCrease = `M11 8.5Q21 4.8 33 3.5`;

    // Clean curved motion strokes trailing the tumbling leaf (replaces scratchy left-side smudge).
    const fallMotion =
      "M140 156C138 169 131 178 121 184" +
      "M100 150C96 159 95 167 98 175" +
      "M109 144C116 146 123 149 129 154";

    const fallingSvg =
      p.glow(120, 164, p.tiny ? 34 : 22, p.tiny ? 0.78 : 0.52, p.accent) +
      (p.tiny
        ? ""
        : p.line(fallMotion, {
            color: p.light,
            weight: p.size === "medium" ? 1.15 : 0.95,
            opacity: 0.68,
            taper: "both",
          })) +
      `<g transform="translate(133 151) scale(-1 1) rotate(48)">` +
      p.l("M0 0Q-4.2 -1.4 -8 -0.2L-9.8 1.2") +
      p.dark(falling.outline, DARK) +
      p.pencil(falling.topHalf, {
        color: p.accent,
        pressure: 0.98,
        angle: -44,
        within: falling.outline,
        over: {
          color: WARM_GOLD,
          pressure: p.tiny ? 0.72 : 0.78,
          angle: -34,
          fade: { from: [24, -5], to: [2, 2] },
        },
      }) +
      p.pencil(falling.botHalf, {
        color: p.accent,
        pressure: 0.9,
        angle: 42,
        within: falling.outline,
        over: { color: p.light, pressure: 0.34, angle: 32 },
      }) +
      p.pencil(fallingCore, {
        color: WARM_BURNISH,
        pressure: p.tiny ? 0.82 : 0.96,
        angle: -32,
        within: falling.outline,
      }) +
      // Crisp bright outline preserving every sawtooth cleanly.
      p.line(falling.outline, {
        color: p.light,
        weight: p.tiny ? p.weight("k") : p.size === "medium" ? 1.55 : 1.35,
      }) +
      p.l(falling.midrib) +
      p.lf(falling.veins) +
      (p.tiny
        ? ""
        : p.dark(underCurl, leafDark) +
          p.pencil(underCurl, {
            color: p.accent,
            pressure: 0.66,
            angle: 20,
            within: underCurl,
          }) +
          p.l(foldCrease) +
          p.xf(underCurl)) +
      `</g>`;

    const sparks =
      star4(79, 117, 3.0, 0.22) +
      star4(137, 134, 2.2, 0.22) +
      circle(103, 186, 1.2) +
      circle(132, 182, 1.1);

    return (
      // Soft uneven sky passages (omitted at tiny so no stray smudge appears).
      (p.tiny
        ? ""
        : p.scumble(118, 62, 34, 24, { color: p.accent, pressure: 0.14, angle: -24 }) +
          p.scumble(132, 92, 26, 22, { color: p.accent, pressure: 0.12, angle: -10 })) +
      p.stars(
        starField([
          [16, 26, 1.2],
          [32, 38, 0.9],
          [142, 26, 1.4],
          [124, 46, 2.4],
          [144, 72, 1.1],
          [116, 82, 1.0],
          [16, 66, 1.0],
        ]),
      ) +
      p.dark(moundFill, DARK) +
      p.pencil(moundFill, { color: soilTone, pressure: 0.34, angle: 3, fade: { top: 20 } }) +
      p.m(moundLine) +
      p.f(soilLines) +
      p.f(pebble) +
      backLeaves +
      // Firm S-curved tapered ribbed stem.
      p.dark(stem.outline, leafDark) +
      p.pencil(stem.outline, {
        color: stemBase,
        pressure: 0.82,
        angle: 88,
        over: {
          color: p.light,
          pressure: 0.36,
          angle: 86,
          fade: { from: [54, 128], to: [63, 128] },
        },
      }) +
      (p.tiny
        ? p.k(stem.center)
        : p.line(stem.outline, { weight: p.size === "medium" ? 1.85 : 1.55, restate: true })) +
      p.f(stem.ridge) +
      p.f(catkinStems) +
      p.dark(catkinBuds, leafDark) +
      p.pencil(catkinBuds, { color: p.accent, pressure: 0.64 }) +
      p.pencil(catkinGlints, { color: p.light, pressure: 0.56 }) +
      p.f(catkinBuds) +
      p.dark(crownBuds, leafDark) +
      p.pencil(crownBuds, { color: p.accent, pressure: 0.7 }) +
      p.pencil(crownHeart, { color: p.light, pressure: 0.58 }) +
      (p.tiny ? "" : p.f(crownBuds)) +
      frontLeaves +
      p.dark(tufts, leafDark) +
      p.pencil(tufts, { color: p.accent, pressure: 0.46, angle: 82 }) +
      p.m(tufts) +
      p.dark(stubOutline, leafDark) +
      p.pencil(stubOutline, { color: stemBase, pressure: 0.72, angle: -12 }) +
      p.m(stubOutline) +
      p.m(stubFork) +
      (p.tiny
        ? ""
        : p.line(flutter, {
            color: p.light,
            weight: f1(Math.max(1.2, p.weight("m") * 0.85)),
            dash: "1.8 3.6",
            opacity: 0.84,
          })) +
      p.pencil(trailBeads, { color: p.light, pressure: 0.9 }) +
      fallingSvg +
      p.pencil(sparks, { color: p.light, pressure: 0.9 })
    );
  },
  reference: (k) => {
    const vx0 = k.view.x;
    const vx1 = k.view.x + k.view.w;
    const isEmber = k.scheme.pattern === "ember";
    const isRoot = k.scheme.pattern === "root";

    // Rich botanical greens: cool deep emerald-forest shadows + fresh sunlit leaf tops + pale sage undersides + warm brown earth.
    const leafFresh = k.tone("#6EC04A");
    const leafDeep = k.tone("#1E5C2E");
    const leafUnderside = k.tone("#92B87A");
    const mossTone = k.tone(k.local.moss);
    const earth = k.tone(k.local.earth);
    const darkEarth = k.tone(k.local.darkWood);
    const hairGlint = "#F4FCE2";

    const nodeYs = [160, 124, 90, 64];
    const spine = sample(
      [
        [54, 194],
        [58.5, 160],
        [55.5, 124],
        [60.5, 90],
        [59.5, 64],
        [60.5, 44],
      ],
      6,
    );
    const stem = buildStem(spine, nodeYs);

    // Rich visible brown earth mound clearly grounded above the tag ribbon.
    const moundD = `M${vx0 - 4} 192Q55 182 ${vx1 + 4} 193V244H${vx0 - 4}Z`;
    const earthClods =
      "M22 194C32 188 46 189 49 197C44 203 28 202 22 194Z" +
      "M72 192C84 186 100 189 104 198C96 204 78 202 72 192Z" +
      "M116 196C128 190 144 192 146 200C138 206 120 204 116 196Z";
    const blade = (x: number, y: number, h: number, lean: number) =>
      `M${f1(x - 1.8)} ${f1(y)}Q${f1(x + lean * 0.35)} ${f1(y - h * 0.6)} ${f1(x + lean)} ${f1(y - h)}Q${f1(x + lean * 0.25 + 1.5)} ${f1(y - h * 0.5)} ${f1(x + 1.8)} ${y}Z`;
    const tufts =
      blade(32, 190, 12, -5) +
      blade(39, 189, 14, -3) +
      blade(46, 189, 10, 2.5) +
      blade(67, 190, 12, 4.5) +
      blade(74, 191, 9.5, -2) +
      blade(84, 192, 10, 3.5);

    // Painterly botanical leaves: NO pale outline halos! Value contrast defines serration; only a few short bright hairs on light-facing upper teeth!
    const paintLeaf = (
      x: number,
      y: number,
      side: -1 | 1,
      angle: number,
      opts: LeafOpts & { readonly tone?: "back" | "mid" | "front"; readonly turned?: boolean },
    ) => {
      const l = makeLeaf(opts);
      const petiole = opts.len > 28 ? 5 : 3;
      const tier = opts.tone ?? "mid";

      // One obliquely turned leaf exposes its paler underside to break repeated silhouettes.
      const bladePaint = opts.turned
        ? k.lin(
            [0, -opts.w],
            [opts.len, opts.w],
            [
              [0, leafUnderside.lit],
              [0.52, leafUnderside.mid],
              [1, leafDeep.mid],
            ],
          )
        : tier === "front"
          ? k.lin(
              [0, -opts.w * 0.9],
              [opts.len * 0.65, opts.w * 0.95],
              [
                [0, leafFresh.lit],
                [0.36, leafFresh.mid],
                [0.72, leafDeep.mid],
                [1, leafDeep.deep],
              ],
            )
          : tier === "mid"
            ? k.lin(
                [0, -opts.w * 0.85],
                [opts.len * 0.72, opts.w * 0.9],
                [
                  [0, leafFresh.lit],
                  [0.44, leafDeep.lit],
                  [0.82, leafDeep.shadow],
                  [1, leafDeep.deep],
                ],
              )
            : k.lin(
                [0, -opts.w],
                [opts.len, opts.w],
                [
                  [0, leafDeep.lit],
                  [1, leafDeep.deep],
                ],
              );

      // Fewer, organically varied backlit stinging hairs ONLY on light-facing upper teeth (never evenly spaced stitches).
      const topHairs = opts.hairs
        ? [
            [0.28, 1.5, -2.6],
            [0.58, 2.3, -2.1],
          ]
            .map(([t, dx, dy]) => {
              const hx = f1(opts.len * t!);
              const hy = f1(
                (opts.bend ?? 4.5) * t! * t! -
                  Math.sin(Math.pow(t!, 0.48) * Math.PI) * opts.w * 0.96,
              );
              return `M${hx} ${hy}l${dx} ${dy}`;
            })
            .join("")
        : "";

      return (
        `<g transform="translate(${f1(x)} ${f1(y)}) scale(${side} 1) rotate(${angle})">` +
        k.line(`M0 0Q${f1(petiole * 0.5)} -0.8 ${petiole} 0`, leafDeep.mid, 2.2) +
        `<g transform="translate(${petiole} 0)">` +
        k.fill(l.outline, bladePaint) +
        k.clip(
          l.outline,
          k.soft(k.fill(l.botHalf, leafDeep.deep, tier === "front" ? 0.36 : 0.44), 2.4) +
            k.soft(
              `<circle cx="0" cy="0" r="${f1(opts.len * 0.34)}" fill="${leafDeep.deep}" opacity="0.54"/>`,
              2.2,
            ) +
            // Muted pale-green veins (never stark white!).
            k.line(l.midrib, leafFresh.lit, 1.0, 0.56) +
            k.line(l.veins, leafFresh.mid, 0.7, 0.35),
        ) +
        (topHairs ? k.line(topHairs, hairGlint, 0.9, 0.78) : "") +
        `</g></g>`
      );
    };

    // Asymmetric botanical leaf arrangement breaking repeated triangular profiles (one oblique turned leaf exposes paler underside).
    const leafSpecs = [
      {
        x: 58,
        y: 64,
        side: -1 as const,
        angle: -30,
        len: 27,
        w: 10.2,
        bend: 4.5,
        teeth: 5,
        tone: "back" as const,
      },
      {
        x: 61,
        y: 64,
        side: 1 as const,
        angle: -14,
        len: 25,
        w: 9.2,
        bend: 3.5,
        teeth: 5,
        tone: "back" as const,
      },
      {
        x: 59,
        y: 90,
        side: -1 as const,
        angle: -14,
        len: 44,
        w: 16.5,
        bend: 9.0,
        teeth: 5,
        hairs: true,
        tone: "front" as const,
      },
      {
        x: 62,
        y: 90,
        side: 1 as const,
        angle: -22,
        len: 39,
        w: 13.0,
        wBot: 8.8,
        bend: 9.5,
        teeth: 5,
        hairs: true,
        turned: true,
        tone: "mid" as const,
      },
      {
        x: 54,
        y: 124,
        side: -1 as const,
        angle: 10,
        len: 44,
        w: 18.2,
        bend: 10.5,
        teeth: 5,
        hairs: true,
        tone: "front" as const,
      },
      {
        x: 56.5,
        y: 160,
        side: -1 as const,
        angle: 22,
        len: 44,
        w: 17.2,
        bend: 10.0,
        teeth: 7,
        hairs: true,
        tone: "front" as const,
      },
      {
        x: 60,
        y: 160,
        side: 1 as const,
        angle: 16,
        len: 34,
        w: 13.6,
        bend: 7.5,
        teeth: 5,
        hairs: true,
        tone: "front" as const,
      },
    ];

    const backLeavesSvg = leafSpecs
      .slice(0, 4)
      .map((s) => paintLeaf(s.x, s.y, s.side, s.angle, s))
      .join("");
    const frontLeavesSvg = leafSpecs
      .slice(4)
      .map((s) => paintLeaf(s.x, s.y, s.side, s.angle, s))
      .join("");

    // Just a few short sunlit stinging hairs catching light along the lit left side of the stem.
    const stemHairs = "M53.5 174l-2.6 -1.8M55 152l-2.8 -1.6M54.5 134l-2.8 -1.8M56.5 104l-2.6 -1.6";

    const catkins = [buildCatkin(57.5, 65, -1, 20, 11), buildCatkin(61.5, 65, 1, 22, 11)];
    const catkinStems = catkins.map((c) => c.stem).join("");
    const catkinBuds = catkins.map((c) => c.buds).join("");
    const crownBuds =
      floret(60.5, 37, 3.2, 0) +
      floret(56.2, 41.2, 2.8, -34) +
      floret(64.8, 41.2, 2.8, 34) +
      floret(54.8, 47, 2.6, -52) +
      floret(66.2, 47, 2.6, 52) +
      floret(60.5, 44, 2.8, 0);

    const stubOutline = "M57 123Q64.5 121 72.5 119L74.5 122L71 123.5Q64 125.5 57.5 126.5Z";
    const falling = makeLeaf({
      len: 50,
      w: 20,
      wBot: 13.4,
      bend: -9.5,
      teeth: 7,
      hairs: false,
    });
    const underCurl = "M11 9Q24 14 36 4Q27 5.6 20 4.2Q14 4.2 11 9Z";
    const fallingWrap = (svg: string) =>
      `<g transform="translate(138 145) scale(-1 1) rotate(46)">${svg}</g>`;

    const specks = k.fill(
      starField([
        [16, 28, 1.3],
        [142, 30, 1.4],
        [124, 52, 1.5],
        [-16, 60, 1.3],
        [174, 64, 1.3],
      ]),
      k.light,
    );

    const leafDirAndMark = (mode: "dir" | "mark") =>
      leafSpecs
        .map((s) => {
          const l = makeLeaf(s);
          const petiole = s.len > 28 ? 5 : 3;
          const worldDeg = s.side === 1 ? s.angle : 180 - s.angle;
          const inner =
            mode === "dir"
              ? k.dir(l.outline, worldDeg)
              : k.mark(l.outline, s.tone === "front" ? 0.85 : 0.72, 2);
          return `<g transform="translate(${f1(s.x)} ${f1(s.y)}) scale(${s.side} 1) rotate(${s.angle})"><g transform="translate(${petiole} 0)">${inner}</g></g>`;
        })
        .join("");

    const picture =
      // 1. Suit-dominant twilight sky.
      // On Root: place a quieter, deeper dark forest shadow behind the sunlit upper shoot and bright leaves, with misty pale yellow-green haze to the right so green-on-green separates effortlessly at 107px!
      k.sky({
        horizon: 162,
        lift: isEmber ? 0.36 : 0.56,
        glow: {
          at: isRoot ? [96, 126] : [74, 122],
          r: 98,
          color: isRoot ? k.suit.haze : k.suit.bright,
          strength: isEmber ? 0.44 : 0.56,
        },
      }) +
      (isRoot
        ? k.soft(
            `<ellipse cx="52" cy="84" rx="54" ry="56" fill="${k.suit.deep}" opacity="0.72"/>`,
            12,
          )
        : k.soft(
            `<ellipse cx="118" cy="156" rx="46" ry="40" fill="${k.suit.deep}" opacity="0.28"/>`,
            14,
          )) +
      // 2. Rich warm brown earth mound across full k.view width.
      k.fill(
        moundD,
        k.lin(
          [0, 182],
          [0, 244],
          [
            [0, earth.lit],
            [0.28, earth.mid],
            [0.62, darkEarth.shadow],
            [1, darkEarth.deep],
          ],
        ),
      ) +
      k.clip(
        moundD,
        k.soft(k.fill(earthClods, earth.lit, 0.62), 1.6) +
          k.soft(
            `<ellipse cx="56" cy="195" rx="44" ry="7" fill="${darkEarth.deep}" opacity="0.82"/>`,
            2.4,
          ),
      ) +
      // 3. Back leaves, shaded organic ribbed stem, subtle lit stinging hairs, catkins and crown buds.
      backLeavesSvg +
      k.fill(
        stem.outline,
        k.lin(
          [52, 120],
          [63, 120],
          [
            [0, leafFresh.lit],
            [0.32, leafFresh.mid],
            [0.68, leafDeep.shadow],
            [1, leafDeep.deep],
          ],
        ),
      ) +
      k.line(stemHairs, hairGlint, 0.9, 0.72) +
      k.line(catkinStems, leafDeep.mid, 1.4) +
      k.fill(catkinBuds, mossTone.lit) +
      k.fill(crownBuds, k.shaded(leafFresh, [56, 36], [66, 48])) +
      // 4. Front serrated leaves & earth tufts.
      frontLeavesSvg +
      k.fill(tufts, leafDeep.shadow) +
      k.fill(stubOutline, leafFresh.mid) +
      // 5. Hero accent: falling autumn orange-red leaf glowing warmly in mid-tumble (muted ochre vein, never harsh white).
      k.glow(118, 156, 28, k.local.flame, isEmber ? 0.56 : 0.44) +
      fallingWrap(
        k.line("M0 0Q-4.5 -1.4 -8.5 -0.2", "#9A2812", 2.0) +
          k.fill(
            falling.outline,
            k.lin(
              [2, 15],
              [46, -12],
              [
                [0, "#8E1A0E"],
                [0.36, "#D63614"],
                [0.72, "#F2741E"],
                [0.94, "#FFBC42"],
                [1, "#FFE68A"],
              ],
            ),
          ) +
          k.clip(
            falling.outline,
            k.soft(k.fill(falling.topHalf, "#FFB83E", 0.34), 2.0) +
              k.line(falling.midrib, "#FFD67A", 1.2, 0.72) +
              k.line(falling.veins, "#F5A848", 0.85, 0.52) +
              k.fill(underCurl, "#6E140A", 0.85),
          ),
      );

    return {
      picture,
      salience:
        k.focus(118, 156, 36, 36) +
        k.focus(58, 122, 46, 70, 0.86) +
        leafDirAndMark("mark") +
        k.mark(stem.outline, 0.82, 2) +
        k.mark(crownBuds + catkinBuds, 0.72, 2) +
        fallingWrap(k.mark(falling.outline, 1, 2.5)),
      direction:
        k.dir(moundD, 2) +
        k.dir(stem.outline, 88) +
        leafDirAndMark("dir") +
        fallingWrap(k.dir(falling.outline, -44)),
      // Keep leaf silhouettes painterly (only crisp on the falling hero leaf & stem).
      crisp: fallingWrap(k.mark(falling.outline, 0.85)) + k.mark(stem.outline, 0.8),
      specks,
    };
  },
};
