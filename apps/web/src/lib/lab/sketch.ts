/**
 * Pencil drawings that belong to one page: the Library, the deck builder and the Design Lab.
 * Everything general (outlines, discs, rings, glows, shadows, meters, drawn lines) is in the
 * kit, `lib/theme/pencil.ts`; this file only calls it.
 *
 *   stage(colour, ratio)     the ground behind one large card: shaded tone, cast shadow, halo
 *   PORT_CARD, MARKS         path data for the ports diagram and for round buttons' marks
 *   sketch(...sets)          puts sets of `--sk-*` images on :root the first time they are asked
 *                            for (the kit's `onDemand`). Each component asks for what it shows;
 *                            `sketch.within(selector, ...sets)` for one wanted after the page is up.
 */
import { SUIT_COLORS } from "@asterism/card-art";
import {
  PENCIL as P,
  box,
  circle,
  coarse,
  contour,
  disc,
  edge,
  fringe,
  meter,
  mix,
  numbered,
  onDemand,
  outline,
  ring,
  rng,
  rounded,
  ruleEdge,
  shading,
  shadowBand,
  stroke,
  svgUrl,
  tooth,
} from "#lib/theme/pencil.ts";

/** Width of the card in a stage drawing; its margin is given in the same units. */
export const STAGE_W = 300;

/**
 * The ground behind one large card of the given height / width: the colour laid in lightly
 * round it, a hatched cast shadow, and a close glow built by following its edge. Goes on an element `m / STAGE_W` of the card's width bigger on
 * every side, at `100% 100%`. `right` is how far the pencil may go on the right before it
 * must have given out (text starts there).
 */
export const stage = (color: string, ratio: number, m = 130, right = m, seed = 1) => {
  const w = STAGE_W;
  const h = Math.round(w * ratio);
  const W = w + m * 2;
  const H = h + m * 2;
  const r = rng(seed * 89 + 5);
  const deep = mix(color, "#120a24", 0.55);
  const shape = rounded(m, m, w, h, 15);

  // Tone: strokes that follow the card round, leaning as they go, crowded close to it and
  // giving out to bare paper; the colour itself is kept to a band by the edge, with a cooler
  // pencil crossed over part of it.
  const tone = ["", "", ""];
  let warm = "";
  let cool = "";
  for (let i = Math.round((W * H) / 62); i > 0; i--) {
    const x = r() * W;
    const y = r() * H;
    const qx = Math.max(m + 15, Math.min(m + w - 15, x));
    const qy = Math.max(m + 15, Math.min(m + h - 15, y));
    const d = Math.hypot(x - qx, y - qy) - 15;
    // To the right the pencil gives out sooner, short of the text beside the card.
    const far = Math.max(d / (m - 8), (x - m - w) / right);
    if (d < -6 || far > 1 || r() > (1 - far) ** 2) continue;
    const round = Math.atan2(y - qy, x - qx) + Math.PI / 2;
    const hatch = (a: number, l: number) =>
      stroke(
        r,
        x - Math.cos(a) * l,
        y - Math.sin(a) * l,
        x + Math.cos(a) * l,
        y + Math.sin(a) * l,
        1.4,
        9999,
      );
    // Close in, short strokes follow the frame round; further out they lean away and lengthen.
    const near = far < 0.22;
    const a = round + (near ? 0.12 : 0.6) + (r() - 0.5) * (near ? 0.3 : 0.45);
    tone[near ? 0 : far < 0.55 ? 1 : 2] += hatch(
      a,
      near ? 4 + r() * 6 : (8 + r() * 13) * (1 - far * 0.5),
    );
    if (far < 0.16 && r() < 0.6) warm += hatch(round + (r() - 0.5) * 0.3, 3.5 + r() * 5);
    if (far < 0.45 && r() < 0.24) cool += hatch(round - 0.6 + (r() - 0.5) * 0.3, 7 + r() * 9);
  }

  // Glow: the frame followed round in three layers, bright and warm against the card and
  // muted ochre further out, each thinner where the shadow falls; then short strokes leaning one
  // way across them, in swells, strongest up and to the left where the light is.
  const reach = Math.min(right, 26);
  const layers = [0.2, 0.5, 0.85].map((at, i) =>
    contour(
      r,
      m,
      m,
      w,
      h,
      15,
      reach * at,
      reach * 0.2,
      i === 2 ? [30, 90] : [50, 190],
      [1.7, 1.15, 0.6][i] ?? 1,
    ),
  );
  let band = "";
  const phase = r() * 6.283;
  for (let t = r() * 3; t < shape.total; t += 2 + r() * 2.6) {
    const p = shape.at(t);
    const lit = 0.3 + 0.7 * (0.5 - 0.5 * (p.nx * 0.5 + p.ny * 0.87));
    const swell = (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 0.021 + phase))) * lit;
    if (r() > swell * 1.2) continue;
    const lean = 0.75 + (r() - 0.5) * 0.45;
    const dx = p.nx * Math.cos(lean) - p.ny * Math.sin(lean);
    const dy = p.ny * Math.cos(lean) + p.nx * Math.sin(lean);
    const d0 = reach * (0.1 + r() * 0.35);
    const l = reach * (0.25 + r() * 0.45);
    band += stroke(
      r,
      p.x + p.nx * d0,
      p.y + p.ny * d0,
      p.x + p.nx * d0 + dx * l,
      p.y + p.ny * d0 + dy * l,
      0.5,
      9999,
    );
  }

  return svgUrl(
    W,
    H,
    `<defs>${tooth(r, "t", W, H, 0.7)}</defs><g mask='url(#t)' fill='none' stroke-linecap='round'>` +
      // Away from the card the tone is a haze of long strokes: whole numbers place those finely enough. The short ones that follow the frame keep their exact lean.
      `<g stroke='${deep}'>${tone.map((d, i) => `<path d='${i ? coarse(d) : d}' stroke-width='${[2.4, 1.6, 1.4][i]}' opacity='${[".5", ".4", ".22"][i]}'/>`).join("")}</g>` +
      `<path d='${warm}' stroke='${mix(color, "#7a4a1c", 0.35)}' stroke-width='1.3' opacity='.4'/>` +
      `<path d='${coarse(cool)}' stroke='#4a4fc0' stroke-width='2.4' opacity='.2'/>` +
      shadowBand(r, rounded(m + 6, m + 15, w, h, 15), 2.6) +
      `<g stroke='${color}'><path d='${layers[0]}' stroke-width='2' opacity='.6'/><path d='${layers[1]}' stroke-width='1.5' opacity='.36'/>` +
      `<path d='${band}' stroke-width='1.4' opacity='.42'/></g>` +
      `<path d='${layers[2]}' stroke='${mix(color, "#6b4a1e", 0.45)}' stroke-width='1.2' opacity='.3'/></g>`,
    true,
  );
};

/** A stout rule standing up, drawn twice, that repeats down an element's edge: `background: <quoteRule> 0 0 / 8px auto repeat-y`. */
const quoteRule = (color: string, seed = 1, span = 150) => {
  const r = rng(seed * 103 + 5);
  return svgUrl(
    8,
    span,
    `<g fill='none' stroke='${color}' stroke-linecap='round'><path d='${stroke(r, 3.2, 0, 3.2, span, 2.1, 24, true)}' stroke-width='1.8' opacity='.8'/>` +
      `<path d='${stroke(r, 5.2, span * 0.06, 2.4, span * (0.6 + r() * 0.3), 1.2, 22)}' stroke-width='1.1' opacity='.6'/></g>`,
  );
};

/** The little card of a ports diagram, 28×40: its outline, a lighter pass, shading, and a scribbled dot for each side. */
export const PORT_CARD = (() => {
  const r = rng(211);
  const shape = rounded(4, 4, 20, 32, 3);
  let shade = "";
  for (let i = 0; i < 7; i++) {
    const y = 8.5 + i * 4.2 + r();
    shade += stroke(r, 7 + r(), y + 2.6, 21 - r(), y - 2.6 + r(), 0.3, 9999);
  }
  const port = (x: number, y: number) => `${circle(r, x, y, 3.7, 0.3)}Z`;
  return {
    edge: outline(r, shape, 0.35, 6, 3, shape.total + 2.5),
    again: outline(r, shape, 0.25, 6, shape.total * 0.45, shape.total * 0.3),
    shade,
    port: { N: port(14, 3.6), E: port(24.4, 20), S: port(14, 36.4), W: port(3.6, 20) },
  };
})();

/** Drawn marks for round buttons, in a 24px box: each a main pass and a lighter one. */
const pair = (seed: number, lines: ReadonlyArray<readonly [number, number, number, number]>) => {
  const r = rng(seed * 101 + 9);
  const j = (v: number) => v + (r() - 0.5) * 1.1;
  return {
    main: lines
      .map(([x1, y1, x2, y2]) => stroke(r, j(x1), j(y1), j(x2), j(y2), 0.7, 9999))
      .join(""),
    again: lines
      .map(([x1, y1, x2, y2]) =>
        stroke(
          r,
          x1 + (x2 - x1) * 0.2 + 1.1,
          y1 + (y2 - y1) * 0.2 + 0.3,
          j(x2) + 0.8,
          j(y2) + 0.5,
          0.5,
          9999,
        ),
      )
      .join(""),
  };
};
export const MARKS = {
  prev: pair(1, [
    [15.2, 4.2, 7.2, 12.2],
    [15.4, 19.8, 7.4, 11.6],
  ]),
  next: pair(2, [
    [8.8, 4.2, 16.8, 12.2],
    [8.6, 19.8, 16.6, 11.6],
  ]),
  close: pair(3, [
    [5.4, 5.2, 18.8, 18.6],
    [18.6, 5.4, 5.2, 18.9],
  ]),
} as const;

const svgMark = (m: { main: string; again: string }, color: string) =>
  svgUrl(
    24,
    24,
    `<g fill='none' stroke='${color}' stroke-linecap='round'><path d='${m.main}' stroke-width='2'/><path d='${m.again}' stroke-width='1.1' opacity='.5'/></g>`,
  );

const three = <T>(f: (seed: number) => T) => [f(1), f(2), f(3)] as const;

const GOLD_METER = [
  ["#a9792e", 2.6, 0.9, 2.5],
  [P.gold, 1.7, 0.95, 2.3],
  [P.cream, 1, 0.6, 7],
] as const;
const GOOD_METER = [
  ["#2c7a52", 2.6, 0.9, 2.5],
  ["#6fcf93", 1.7, 0.95, 2.3],
  ["#d8ffe4", 1, 0.55, 7],
] as const;

/** A dark wash worked over a mat's cloth, mostly covering it, so the diagram drawn on top leads. */
const matShade = (color: string, seed: number) =>
  shading(
    [
      { color, pressure: 0.7, angle: -32, length: 70, broad: 1.7, firm: 0 },
      { color, pressure: 0.35, angle: 40, length: 50, broad: 1.5, firm: 0 },
    ],
    { size: 170, seed, tooth: 0.2, ground: `${color}a6` },
  );

/** Each page's own images, by set. Nothing is drawn until a component asks for its set. */
export const sketch = onDemand({
  // Library grid: the glow under the pointer, in the card's own pencil.
  glows: () => ({
    "--sk-glow": fringe(P.goldHi, { seed: 1, reach: 6.5 }),
    "--sk-glow-ember": fringe(SUIT_COLORS.ember, { seed: 5, reach: 6.5 }),
    "--sk-glow-tide": fringe(SUIT_COLORS.tide, { seed: 6, reach: 6.5 }),
    "--sk-glow-root": fringe(SUIT_COLORS.root, { seed: 7, reach: 6.5 }),
    "--sk-glow-veil": fringe(SUIT_COLORS.veil, { seed: 8, reach: 6.5 }),
  }),
  // The dark ground the focus view is laid on: aubergine worked broadly over near-black, crossed lightly with indigo.
  veil: () => ({
    "--sk-veil": shading(
      [
        { color: "#2a1840", pressure: 0.2, angle: -34, length: 90, broad: 1.5, firm: 0.12 },
        { color: "#1a1d52", pressure: 0.07, angle: 24, length: 70, broad: 1.4, firm: 0.12 },
      ],
      { size: 220, seed: 31, tooth: 0.45 },
    ),
  }),
  // Step numbers on a traced path: burnished pale cyan on a dark backing, so the numeral reads over a blue line.
  steps: () =>
    numbered(
      "--sk-step",
      three((s) =>
        disc("#9ad4ff", { seed: 3 + s, lit: "#e8f6ff", ring: "#2f7fd0", back: "#070a20" }),
      ),
    ),
  // A small mat diagram: a dark pencil over each cloth, along its weave, empty cells, a card on the traced path, power badges.
  mat: () => ({
    "--sk-mat-shade": matShade("#0b0d2b", 35),
    "--sk-mat-shade-2": matShade("#1d070d", 36),
    ...numbered(
      "--sk-cell",
      three((s) => box("#8f9bd0", { w: 56, h: 108, seed: s, pressure: 0.22, dash: true })),
    ),
    "--sk-glow-path": fringe("#58b4ff", {
      seed: 4,
      reach: 3.6,
      m: 10,
      w: 60,
      h: 120,
      rad: 5,
      line: 0.5,
      pale: "#a9d8ff",
    }),
    ...numbered(
      "--sk-badge",
      [1, 2].map((s) => disc("#17102a", { seed: 6 + s, ring: "#d6b56a", lit: "#5d4c8c" })),
    ),
  }),
  // Deck builder before a deck exists: a column of tiles, each outlined afresh and lifted at its own corner, and the empty one.
  starts: () => ({
    ...numbered(
      "--sk-tile",
      [0, 1, 2, 3, 4, 5].map((i) =>
        edge("#c9a85c", {
          pressure: 0.3,
          seed: 40 + i * 3,
          span: 130 + i * 23,
          lift: (i * 3 + 1) % 4,
        }),
      ),
    ),
    "--sk-box-dash": box("#c9b88c", { w: 360, h: 44, seed: 5, pressure: 0.4, dash: true }),
  }),
  // Deck builder with a deck: the rule under its name, the remove mark, the count's track, the glow round a card that is in.
  deck: () => ({
    "--sk-rule-b-firm": ruleEdge(P.goldHi, "bottom", { pressure: 0.8, seed: 34 }),
    "--sk-cross": svgMark(MARKS.close, P.bone),
    "--sk-cross-hi": svgMark(MARKS.close, P.goldHi),
    "--sk-meter-track": meter([[P.gold, 1.1, 0.26, 4.6]], 3),
    "--sk-glow-on": fringe(P.goldHi, { seed: 2, reach: 4.5, line: 1 }),
    "--sk-glow-on-2": fringe(P.goldHi, { seed: 3, reach: 4.5, line: 1 }),
  }),
  // The count filling up, and full.
  filling: () => ({ "--sk-meter": meter(GOLD_METER, 1) }),
  full: () => ({ "--sk-meter-good": meter(GOOD_METER, 2) }),
  // Design Lab: the mark beside a question, a quoted remark's rule, the place of a thing not built yet.
  lab: () => ({
    ...numbered(
      "--sk-ring-sm",
      three((s) => ring("#cfc6ad", { size: 13, seed: 3 + s, pressure: 0.6, wobble: 0.95 })),
    ),
    "--sk-quote": quoteRule("#bfa162", 1),
    "--sk-quote-2": quoteRule("#bfa162", 2, 126),
    "--sk-box-unbuilt": box("#b9ad94", { w: 290, h: 200, seed: 6, pressure: 0.32, dash: true }),
  }),
});
