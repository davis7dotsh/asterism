/**
 * The table's palette and tiling patterns, as CSS `url()` values, drawn with the pencil kit
 * (see `pencil.ts`). Pure strings, so any component can layer them as backgrounds without
 * extra DOM.
 */
import { PENCIL, hatch, rng, shading, starPath, stroke, svgUrl, tones, tooth } from "./pencil.ts";

export const PAL = {
  bone: "#efe6d2",
  boneDim: "#b9ad94",
  mute: "#9a8f78",
  faint: "#6c6250",
  gold: "#d8b66a",
  goldDeep: "#9c7c3c",
  goldDim: "#6e5a30",
  indigo: "#1d2156",
  indigoDeep: "#0d0f2c",
  oxblood: "#5a1726",
  oxbloodDeep: "#250810",
  teal: "#0f4a4a",
  tealDeep: "#06201f",
  aubergine: "#3a1a45",
  aubergineDeep: "#160a1c",
  night: "#07060d",
  accent: "#4dabf7",
} as const;

/** Path data written with `toFixed`, without its spare zeros and spaces. */
const squeeze = (d: string) =>
  d
    .replace(/\.0(?!\d)/g, "")
    .replace(/-0(?![.\d])/g, "0")
    .replace(/ -/g, "-")
    .replace(/(^|[^\d.])0\./g, "$1.");

/**
 * A pencilled star chart: constellations joined by ruled lines that stop short of each star
 * (some gone over twice), stars of several kinds (four, six and eight strokes, the brightest in
 * a small burst of light, one in each figure circled), a scatter of faint ones and broken arcs.
 */
export const starChart = (ink: string, size = 520, seed = 7) => {
  const r = rng(seed);
  const t = tones(ink);
  let arcs = "";
  for (let i = 0; i < 3; i++) {
    const y = size * (0.18 + i * 0.3);
    arcs += stroke(r, 0, y, size, y, size * 0.05, size / 3, true);
  }
  let lines = "";
  let again = "";
  let bright = "";
  let light = "";
  let rings = "";
  const mark = (x: number, y: number, lead: boolean) => {
    const big = lead || r() < 0.3;
    const arm = big ? 4.6 + r() * 2.4 : 2.8 + r() * 2;
    bright += starPath(r, x, y, arm, big ? (r() < 0.5 ? 8 : 6) : 4);
    if (big)
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * 6.283 + r() * 0.5;
        const from = arm * 0.7 + r() * 2;
        const to = from + 2 + r() ** 2 * 7;
        light += stroke(
          r,
          x + Math.cos(a) * from,
          y + Math.sin(a) * from,
          x + Math.cos(a) * to,
          y + Math.sin(a) * to,
          0.2,
          99,
        );
      }
    if (lead) {
      const rad = arm + 3.5;
      rings += `M${(x - rad).toFixed(1)} ${y.toFixed(1)}a${rad.toFixed(1)} ${(rad * (0.9 + r() * 0.2)).toFixed(1)} 0 1 1 ${(rad * 0.4).toFixed(1)} ${(rad * 0.85).toFixed(1)}`;
    }
  };
  // One figure to about every 400px square, each its own size and shape: some long and thin, some a tight knot.
  for (let c = Math.max(4, Math.round((size * size) / 160000)); c > 0; c--) {
    const cx = r() * size;
    const cy = r() * size;
    const [wide, tall] = [90 + r() * 170, 90 + r() * 170];
    const at = () =>
      [
        Math.max(14, Math.min(size - 14, cx + (r() - 0.5) * wide)),
        Math.max(14, Math.min(size - 14, cy + (r() - 0.5) * tall)),
      ] as const;
    let from = at();
    mark(from[0], from[1], true);
    for (let k = 2 + Math.floor(r() * 5); k > 0; k--) {
      const to = at();
      const len = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
      const ux = (to[0] - from[0]) / len;
      const uy = (to[1] - from[1]) / len;
      // The ruled line stops a little short of both stars.
      if (len > 22) {
        lines += stroke(
          r,
          from[0] + ux * 10,
          from[1] + uy * 10,
          to[0] - ux * 10,
          to[1] - uy * 10,
          0.6,
          50,
        );
        if (r() < 0.5)
          again += stroke(
            r,
            from[0] + ux * 13,
            from[1] + uy * 13 + 1,
            to[0] - ux * 17,
            to[1] - uy * 17 + 1,
            0.6,
            50,
          );
      }
      mark(to[0], to[1], false);
      from = to;
    }
  }
  let small = "";
  let dots = "";
  for (let i = Math.round((size * size) / 5800); i > 0; i--) {
    const x = r() * size;
    const y = r() * size;
    if (r() > 0.84) small += starPath(r, x, y, 1.6 + r() * 1.8);
    else
      dots += `M${x.toFixed(1)} ${y.toFixed(1)}l${(r() - 0.5).toFixed(1)} ${(r() - 0.5).toFixed(1)}`;
  }
  return svgUrl(
    size,
    size,
    // The lines and the stars are each drawn twice, a deeper pencil under the ink: one path, used twice.
    `<defs>${tooth(r, "t", size, size, 0.6, 96)}<path id='l' d='${lines}'/><path id='b' d='${bright}'/></defs><g mask='url(#t)' fill='none' stroke='${ink}' stroke-linecap='round'>` +
      `<path d='${arcs}' stroke-width='.9' stroke-dasharray='5 9 2 12' opacity='.2'/>` +
      `<use href='#l' stroke='${t.deep}' stroke-width='2.2' opacity='.3'/><use href='#l' stroke-width='1' opacity='.5'/><path d='${again}' stroke-width='.8' opacity='.3'/>` +
      `<path d='${light}' stroke-width='.9' opacity='.4'/><path d='${squeeze(rings)}' stroke-width='.9' opacity='.5'/>` +
      `<use href='#b' stroke='${t.deep}' stroke-width='2.6' opacity='.4'/><use href='#b' stroke-width='1.3' opacity='.95'/>` +
      `<path d='${small}' stroke-width='1' opacity='.7'/><path d='${squeeze(dots)}' stroke-width='1.5' opacity='.6'/></g>`,
  );
};

/**
 * The night behind the figures: small stars only, no two joined. A mat wears this one, because
 * there a line between two stars means a link between two cards.
 */
export const starField = (ink: string, size = 460, seed = 7) => {
  const r = rng(seed);
  let stars = "";
  let dots = "";
  for (let i = Math.round((size * size) / 4600); i > 0; i--) {
    const x = r() * size;
    const y = r() * size;
    if (r() > 0.78) stars += starPath(r, x, y, 1.7 + r() * 2);
    else
      dots += `M${x.toFixed(1)} ${y.toFixed(1)}l${(r() - 0.5).toFixed(1)} ${(r() - 0.5).toFixed(1)}`;
  }
  return svgUrl(
    size,
    size,
    `<g fill='none' stroke='${ink}' stroke-linecap='round'><path d='${stars}' stroke-width='1' opacity='.42'/>` +
      `<path d='${squeeze(dots)}' stroke-width='1.4' opacity='.34'/></g>`,
  );
};

/** The threads of the cloth itself: a fine twill, a light thread and its shadow, too small to count. */
const twill = (light: string) =>
  svgUrl(
    6,
    6,
    `<g fill='none' stroke-width='1'><path d='M-1 4L4 -1M2 7L7 2' stroke='${light}' opacity='.13'/>` +
      `<path d='M-1 7L7 -1M-1 1L1 -1M5 7L7 5' stroke='#000' opacity='.2'/></g>`,
  );

/** Moon phases in a row, for dividers and seams. */
export const moonPhases = (ink: string, step = 34, r = 5) => {
  const phases = [0, 0.25, 0.5, 0.75, 1, 0.75, 0.5, 0.25];
  const w = step * phases.length;
  const h = r * 2 + 4;
  const cy = h / 2;
  const body = phases
    .map((p, i) => {
      const cx = step * i + step / 2;
      const lit =
        p === 0
          ? ""
          : p === 1
            ? `<circle cx='${cx}' cy='${cy}' r='${r}' fill='${ink}' opacity='0.8'/>`
            : `<path d='M${cx} ${cy - r} A${r} ${r} 0 0 1 ${cx} ${cy + r} A${r * Math.abs(1 - 2 * p)} ${r} 0 0 ${p < 0.5 ? 0 : 1} ${cx} ${cy - r}' fill='${ink}' opacity='0.8'/>`;
      return `<circle cx='${cx}' cy='${cy}' r='${r}' fill='none' stroke='${ink}' stroke-width='0.7' opacity='0.6'/>${lit}`;
    })
    .join("");
  return svgUrl(w, h, body);
};

/**
 * Cloth for each seat's mat, as background layers (`pattern`, then `weave`, then `ground`):
 * the ground is the cloth's colour laid in with three pencils, the weave its threads, and the
 * pattern is worked in the cloth's own colours, never in gold: gold and bone on a mat are the
 * cards' and the links'.
 */
export const CLOTHS = [
  {
    name: "Indigo planisphere",
    ground: `${shading(
      [
        { color: "#262c80", pressure: 0.42, angle: -32, length: 80, firm: 0.1 },
        { color: "#4a52c4", pressure: 0.06, angle: -20, length: 70, firm: 0.15 },
        { color: PENCIL.night, pressure: 0.14, angle: -50, length: 70, firm: 0.15 },
      ],
      { size: 200, seed: 21, tooth: 0.3 },
    )}, #191d55`,
    pattern: starField("#aab0ff", 460, 11),
    weave: `${twill("#a4aaff")}, ${hatch("#8e95ff", { pressure: 0.03, angle: 52, seed: 22, size: 120, firm: 0.2 })}`,
    edge: PAL.gold,
  },
  {
    name: "Oxblood rose",
    ground: `${shading(
      [
        { color: "#6d1b2e", pressure: 0.42, angle: -32, length: 80, firm: 0.1 },
        { color: "#a83a4e", pressure: 0.05, angle: -20, length: 70, firm: 0.15 },
        { color: PENCIL.night, pressure: 0.14, angle: -50, length: 70, firm: 0.15 },
      ],
      { size: 200, seed: 23, tooth: 0.3 },
    )}, #410f1d`,
    pattern: starField("#ffa9a0", 460, 29),
    weave: `${twill("#ffb0a4")}, ${hatch("#ff9f8a", { pressure: 0.03, angle: 52, seed: 24, size: 120, firm: 0.2 })}`,
    edge: PAL.gold,
  },
] as const;
