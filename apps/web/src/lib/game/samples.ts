import { rng } from "#lib/theme/pencil.ts";

// Only URLs enter the bundle, even for the smallest card flick.
const files = import.meta.glob<string>("./audio/*.wav", {
  eager: true,
  query: "?url&no-inline",
  import: "default",
});

const takes = (name: string) => [0, 1, 2].map((i) => name + i);
const harp = ["bass", "harp", "treble"];
const samples = {
  bell: ["bowl"],
  string: harp,
  firm: harp,
  damped: harp,
  riffle: takes("riffle"),
  lift: takes("lift"),
  tap: takes("tap"),
  snap: takes("snap"),
  glass: ["glass"],
  slide: takes("slide"),
  chalk: takes("chalk"),
  swell: ["swell"],
  tear: ["tear"],
  shatter: ["shatter"],
  breath: ["breath"],
};
export type SampleName = keyof typeof samples;

// The three harp strings, bowl and crystal were pitch corrected before export.
const roots: Partial<Record<string, number>> = {
  bass: 50,
  harp: 62,
  treble: 69,
  bowl: 50,
  glass: 81,
};
export const voice = (name: SampleName, midi: number, random: number) => {
  const choices = samples[name];
  const file =
    choices === harp
      ? harp[midi < 56 ? 0 : midi < 66 ? 1 : 2]!
      : choices[Math.floor(random * choices.length)]!;
  const root = roots[file];
  return { file, rate: root === undefined ? 0.95 + random * 0.1 : 2 ** ((midi - root) / 12) };
};

/** Turn and hand first, then effects. Aborted requests can resume on unmute. */
export const loadSamples = async (
  ctx: BaseAudioContext,
  buffers: Map<string, AudioBuffer>,
  signal: AbortSignal,
  air: boolean,
) => {
  const queue = [...new Set(Object.values(samples).flat())];
  if (air) queue.push("air");
  const load = async () => {
    while (!signal.aborted) {
      const file = queue.shift();
      if (!file) return;
      const url = files[`./audio/${file}.wav`];
      if (!url || buffers.has(file)) continue;
      try {
        const response = await fetch(url, { signal });
        if (!response.ok) continue;
        const data = await response.arrayBuffer();
        if (signal.aborted) return;
        const buffer = await ctx.decodeAudioData(data);
        if (!signal.aborted) buffers.set(file, buffer);
      } catch {
        // A missing or undecodable take stays silent. Never queue a cue behind it.
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, load));
};

/**
 * How the room answers, one ear at a time (`ear` 0 or 1): a small one, wooden, its top end soaked
 * up by the books.
 */
export const room = (rate: number, ear: number) => {
  const secs = 1.6;
  const r = rng(700 + ear);
  const x = new Float32Array(Math.ceil(rate * secs));
  let [low, sum] = [0, 0];
  for (let i = 0; i < x.length; i++) {
    const t = i / rate;
    // The echo darkens as it goes.
    low += (r() * 2 - 1 - low) * (0.08 + 0.5 * Math.exp(-t * 5));
    x[i] = low * Math.exp((-6.9 * t) / secs) * Math.min(1, t / 0.012);
  }
  for (const [ms, g] of [
    [11, 0.5],
    [19, -0.36],
    [31, 0.27],
    [47, -0.18],
  ] as const)
    x[Math.round(((ms + ear * 2.3) / 1000) * rate)]! += g * 0.5;
  for (const v of x) sum += v * v;
  const k = 1 / Math.sqrt(sum || 1);
  return x.map((v) => v * k);
};
