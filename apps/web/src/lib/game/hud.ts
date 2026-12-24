/**
 * What the score bars, the shelf and the finale share: short words for a goal, and the pencil
 * marks only they use (built once when this module loads; Game.svelte puts `HUD_VARS` in the head).
 */
import { type Goal, type PlayerView, type RulesConfig, type Seat, goalOf } from "@asterism/game";
import { PENCIL, edge, hatch, rng, ruleEdge, shading, stroke, svgUrl } from "#lib/theme/pencil.ts";
import { ringPath, sketch } from "./marks.ts";
import { dangerOf } from "./reading.ts";
import { terms } from "#lib/terms.svelte.ts";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A goal in a few words, where the whole sentence does not fit (phones, the finale). */
export const goalPhrase = (goal: Goal, config: RulesConfig) => {
  switch (goal.type) {
    case "constellationSize":
      return `${goal.n} cards linked together`;
    case "constellationCount":
      return `${goal.n} ${terms.constellation}s of ${goal.size}+`;
    case "constellationTag":
      return `${goal.n} ${cap(goal.tag)} cards linked`;
    case "opponentVoid":
      return `${goal.n} cards in their void`;
    case "pathLength":
      return `Invoke a path of ${goal.n}`;
    case "sigils":
      return `${goal.n} sigils`;
    case "constellationColumns":
      return `${goal.size}+ linked across ${Math.min(goal.n, config.cols)} columns`;
    case "corners":
      return `${goal.n} corners, ${goal.size}+ linked`;
  }
};

/** What won the game, for the result: "11 cards linked". */
export const wonWith = (goal: Goal, score: number, config: RulesConfig) => {
  switch (goal.type) {
    case "constellationSize":
      return `${score} cards linked`;
    case "constellationCount":
      return `${score} cards in ${goal.n} ${terms.constellation}s`;
    case "constellationTag":
      return `${score} ${cap(goal.tag)} cards linked`;
    case "opponentVoid":
      return `${score} cards in the void`;
    case "pathLength":
      return `${score} cards on one path`;
    case "sigils":
      return `${score} sigils`;
    // These two count cards as well, so the bare score would name nothing on the table.
    case "constellationColumns":
      return `All ${Math.min(goal.n, config.cols)} columns linked`;
    case "corners":
      return `All ${goal.n} corners linked`;
  }
};

/** How a player stands: steps to go, and whether that is close enough to worry about. */
export const raceOf = (view: PlayerView, seat: Seat) => {
  const race = dangerOf(view, seat);
  return { ...race, close: race.close && view.winner === null };
};

export const goalFor = (view: PlayerView, seat: Seat) => goalOf(view.players[seat].greatWork);

/**
 * The race as a chain of stars, one for each step of the goal, `w` wide: where each star sits,
 * its outline cut by hand, and the lines between them.
 */
export const pipChain = (n: number, w: number, h: number, seed = 1) => {
  const r = rng(seed * 149 + n);
  const size = Math.min(h / 2 - 1, ((w / n) * 0.8) / 2, 8);
  const step = n > 1 ? (w - size * 2 - 2) / (n - 1) : 0;
  const cy = h / 2;
  const xs = Array.from({ length: n }, (_, i) => size + 1 + i * step);
  const star = (x: number) => {
    const j = () => (r() - 0.5) * size * 0.14;
    return (
      Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
        const rad = i % 2 ? size * 0.52 : size;
        return `${i ? "L" : "M"}${(x + Math.cos(a) * rad + j()).toFixed(1)} ${(cy + Math.sin(a) * rad + j()).toFixed(1)}`;
      }).join("") + "Z"
    );
  };
  return {
    size,
    pips: xs.map((x) => ({ x, d: star(x) })),
    links: xs
      .slice(1)
      .map((x, i) => stroke(r, xs[i]! + size * 0.86, cy, x - size * 0.86, cy, 0.5, 9999)),
  };
};

/** The arched frame round a Great Work's painting, in a 38x54 box. */
export const ARCH = (() => {
  const r = rng(77);
  const arch = (o: number) => {
    const [x0, x1, y0, y1] = [2.2 + o, 35.8 - o, 19 + o * 0.4, 52 - o];
    const rad = (x1 - x0) / 2;
    const j = () => ((r() - 0.5) * 0.7).toFixed(1);
    return `M${x0} ${y1}L${x0} ${y0}a${rad} ${rad} 0 0 1 ${x1 - x0} 0l${j()} ${(y1 - y0).toFixed(1)}Z`;
  };
  return { line: arch(0), inner: arch(2.6) };
})();

/** Small drawn signs for the shelf. All in a 22 box unless noted. */
export const SIGNS = {
  /** The offering: two cards going down, and what comes up for them. */
  offer: sketch(61, [
    [
      [3, 4],
      [9, 4],
      [9, 12],
      [3, 12],
      [3, 4],
    ],
    [
      [13, 4],
      [19, 4],
      [19, 12],
      [13, 12],
      [13, 4],
    ],
    [
      [3, 18],
      [19, 18],
    ],
    [
      [6, 15],
      [11, 18],
      [16, 15],
    ],
  ]),
  hint: sketch(62, [
    [
      [11, 2.5],
      [12.8, 8.9],
      [19.5, 11],
      [12.8, 13.1],
      [11, 19.5],
      [9.2, 13.1],
      [2.5, 11],
      [9.2, 8.9],
      [11, 2.5],
    ],
  ]),
  sound: sketch(63, [
    [
      [3, 8.5],
      [7, 8.5],
      [11.5, 4.5],
      [11.5, 17.5],
      [7, 13.5],
      [3, 13.5],
      [3, 8.5],
    ],
    [
      [14.5, 8],
      [15.6, 11],
      [14.5, 14],
    ],
    [
      [17.4, 5.8],
      [19.4, 11],
      [17.4, 16.2],
    ],
  ]),
  mute: sketch(64, [
    [
      [3, 8.5],
      [7, 8.5],
      [11.5, 4.5],
      [11.5, 17.5],
      [7, 13.5],
      [3, 13.5],
      [3, 8.5],
    ],
    [
      [14.5, 8.5],
      [19.5, 13.5],
    ],
    [
      [19.5, 8.5],
      [14.5, 13.5],
    ],
  ]),
  /** Resonance: a ring round a ring. */
  again: (() => {
    const r = rng(65);
    return {
      d: ringPath(r, 11, 11, 7.5, 1.05, 0.05) + ringPath(r, 11, 11, 3.2, 1.05, 0.08),
      again: ringPath(r, 11, 11, 10, 0.5, 0.04),
    };
  })(),
} as const;

/** A bar of light a whole button wide, to sweep across it. */
const sheen = (() => {
  const r = rng(91);
  let d = "";
  for (let i = 0; i < 46; i++) {
    const t = (r() + r()) / 2;
    const x = 6 + t * 78;
    d += stroke(r, x, 62 + r() * 8, x + 26, -6 - r() * 8, 0.7, 9999);
  }
  return svgUrl(
    116,
    60,
    `<path d='${d}' fill='none' stroke='#fffbe8' stroke-width='2' opacity='.42' stroke-linecap='round'/>`,
  );
})();

const KIT = {
  // The shelf: a dark aubergine board, its grain running along it.
  "--hx-shelf": shading(
    [
      { color: "#2b1640", pressure: 0.16, angle: -4, length: 70, broad: 1, firm: 0.05 },
      { color: "#0b0616", pressure: 0.2, angle: 3, length: 60, broad: 1.1, firm: 0 },
      { color: "#a868c8", pressure: 0.01, angle: -2, length: 50, firm: 0.2 },
    ],
    { size: 230, seed: 71, tooth: 0.5 },
  ),
  "--hx-rule": ruleEdge(PENCIL.gold, "top", { pressure: 0.85, seed: 5, span: 640 }),
  "--hx-edge-quiet": edge(PENCIL.gold, { pressure: 0.5, seed: 72, span: 220 }),
  "--hx-edge-oxblood": edge("#a34a58", { pressure: 0.55, seed: 73, span: 220 }),
  "--hx-edge-amber": edge("#ffb04a", { pressure: 1, weight: 1.5, seed: 74, span: 220 }),
  "--hx-edge-harm": edge("#e5675f", { pressure: 0.9, seed: 75, span: 220 }),
  "--hx-hatch-oxblood": hatch("#7d2a3c", {
    pressure: 0.3,
    seed: 76,
    angle: -30,
    cross: 60,
    length: 24,
    size: 180,
  }),
  "--hx-hatch-amber": hatch("#e58f2a", {
    pressure: 0.34,
    seed: 77,
    angle: -36,
    length: 22,
    size: 180,
  }),
  "--hx-sheen": sheen,
};

export const HUD_VARS = `:root{${Object.entries(KIT)
  .map(([k, v]) => `${k}:${v}`)
  .join(";")}}`;
