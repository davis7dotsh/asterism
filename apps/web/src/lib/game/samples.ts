/**
 * The sounds of the table before anyone plays them: each worked out once, as plain numbers, from
 * how the thing it imitates behaves. A string is a real string model, a bell is its own partials,
 * paper is noise in a hand's rhythm. No audio API here, so a worker can do it (`samples.worker.ts`).
 */
import { type Rand, rng } from "#lib/theme/pencil.ts";

const TAU = Math.PI * 2;
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const blank = (rate: number, secs: number) => new Float32Array(Math.ceil(rate * secs));

/** Loudest point at 1, so only the score decides how loud anything is, and both ends at silence. */
const finish = (x: Float32Array, rate: number, tail = 0.03) => {
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  const fade = Math.min(x.length, Math.ceil(rate * tail));
  const lead = Math.min(x.length, Math.ceil(rate * 0.0008));
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = x[i]! / (peak || 1);
  for (let i = 0; i < lead; i++) out[i]! *= i / lead;
  for (let i = 0; i < fade; i++) {
    const t = i / fade;
    out[x.length - 1 - i]! *= t * t * (3 - 2 * t);
  }
  return out;
};

type Layer = {
  readonly x: Float32Array;
  readonly gain: number;
  /** Seconds in. */
  readonly at?: number;
};
const layered = (rate: number, secs: number, layers: ReadonlyArray<Layer>) => {
  const out = blank(rate, secs);
  for (const { x, gain, at = 0 } of layers) {
    const from = Math.round(at * rate);
    for (let i = 0; i < x.length && from + i < out.length; i++) out[from + i]! += x[i]! * gain;
  }
  return finish(out, rate);
};

/**
 * A plucked string (Karplus-Strong): a burst of noise run round a loop one period long, losing
 * its top a little each time round. `bright` is how hard the finger is, `ring` how long the
 * string takes to die, `body` how much of the wooden box answers.
 */
const pluck = (
  rate: number,
  freq: number,
  { secs = 1.7, ring = 1.6, bright = 0.45, body = 0.35, seed = 1 } = {},
) => {
  const r = rng(seed * 977 + Math.round(freq));
  const period = rate / freq - 0.5;
  // The loop is whole samples plus a part of one, by all-pass, so high notes stay in tune.
  const N = Math.floor(period - 0.1);
  const frac = period - N;
  const c = (1 - frac) / (1 + frac);
  const loss = 10 ** (-3 / (freq * ring));
  const line = new Float32Array(N);
  let soft = 0;
  for (let i = 0; i < N; i++) {
    soft += (r() * 2 - 1 - soft) * bright;
    line[i] = soft;
  }
  // Plucked a fifth of the way along: that harmonic and its multiples are missing.
  const pick = Math.max(1, Math.floor(N * 0.19));
  const burst = line.map((v, i) => v - 0.9 * line[(i - pick + N) % N]!);
  const mean = burst.reduce((a, b) => a + b, 0) / N;
  for (let i = 0; i < N; i++) line[i] = burst[i]! - mean;

  const out = blank(rate, secs);
  let [last, apIn, apOut] = [0, 0, 0];
  for (let i = 0, k = 0; i < out.length; i++) {
    const v = line[k]!;
    out[i] = v;
    const low = (v + last) * 0.5 * loss;
    last = v;
    apOut = c * low + apIn - c * apOut;
    apIn = low;
    line[k] = apOut;
    k = (k + 1) % N;
  }
  // Gut, not wire: the finger's own noise is rounded off, twice over.
  const dull = 1 - Math.exp((-TAU * (1500 + 5200 * bright)) / rate);
  let [s1, s2] = [0, 0];
  for (let i = 0; i < out.length; i++) {
    s1 += (out[i]! - s1) * dull;
    s2 += (s1 - s2) * dull;
    out[i] = s2;
  }
  // The box: three soft resonances of a small lyre.
  return even(
    layered(rate, secs, [
      { x: finish(out, rate, 0.25), gain: 1 },
      ...[196, 392, 587].map((f) => ({
        x: finish(band(rate, out, f, f, 2.2), rate, 0.25),
        gain: body * 0.5,
      })),
    ]),
    rate,
  );
};

/**
 * Strings are levelled by how loudly they ring, not by the snap of the finger, which differs from
 * note to note: a scale played on them stays even. The snap is bent over where it would stand out.
 */
const even = (x: Float32Array, rate: number) => {
  const [from, to] = [Math.round(rate * 0.015), Math.min(x.length, Math.round(rate * 0.18))];
  let sum = 0;
  for (let i = from; i < to; i++) sum += x[i]! * x[i]!;
  const k = 0.24 / (Math.sqrt(sum / (to - from)) || 1);
  return x.map((v) => Math.tanh(v * k));
};

/** Two-pole band-pass over `x`, its centre sliding from `f0` to `f1`. */
const band = (rate: number, x: Float32Array, f0: number, f1: number, q: number) => {
  const k = 1 / q;
  const step = 32;
  const slide = (f1 / f0) ** (step / x.length);
  const out = new Float32Array(x.length);
  let [f, a, b] = [f0, 0, 0];
  for (let from = 0; from < x.length; from += step, f *= slide) {
    const g = Math.tan((Math.PI * Math.min(f, rate * 0.45)) / rate);
    const h = 1 / (1 + g * (g + k));
    const to = Math.min(x.length, from + step);
    for (let i = from; i < to; i++) {
      const v1 = h * (a + g * (x[i]! - b));
      const v2 = b + g * v1;
      a = 2 * v1 - a;
      b = 2 * v2 - b;
      out[i] = v1 * k;
    }
  }
  return out;
};

const hiss = (rate: number, secs: number, r: Rand) => blank(rate, secs).map(() => r() * 2 - 1);

/** Something rigid struck once: each partial is [ratio, level, seconds to fade by 60 dB]. */
const struck = (
  rate: number,
  base: number,
  partials: ReadonlyArray<readonly [number, number, number]>,
  secs: number,
  soft = 0.001,
) => {
  const out = blank(rate, secs);
  for (const [ratio, level, t60] of partials) {
    const w = (TAU * base * ratio) / rate;
    if (w > Math.PI * 0.9) continue;
    // A decaying sine as a two-term recurrence: no trigonometry per sample.
    const d = 10 ** (-3 / (t60 * rate));
    const [k1, k2] = [2 * d * Math.cos(w), -d * d];
    let y1 = level * d * Math.sin(w);
    let y2 = 0;
    for (let i = 0; i < out.length; i++) {
      out[i]! += y1;
      const y = k1 * y1 + k2 * y2;
      y2 = y1;
      y1 = y;
    }
  }
  const lead = soft * rate;
  return finish(
    out.map((v, i) => v * Math.min(1, i / lead)),
    rate,
    0.2,
  );
};

/** Paper or cloth moving: noise in a band that slides, swelling and dying as the hand does. */
const brush = (
  rate: number,
  secs: number,
  f0: number,
  f1: number,
  { q = 0.9, peak = 0.35, seed = 1, rough = 0.35 } = {},
) => {
  const r = rng(seed * 7919);
  const x = band(rate, hiss(rate, secs, r), f0, f1, q);
  // The nap of the paper catches unevenly: a slow random wobble in how loud it is.
  let [grip, to] = [1, 1];
  return finish(
    x.map((v, i) => {
      const t = i / x.length;
      if (i % Math.round(rate * 0.004) === 0) to = 1 - rough * 2 * r();
      grip += (to - grip) * 0.02;
      const env =
        t < peak ? Math.sin((t / peak) * (Math.PI / 2)) ** 2 : ((1 - t) / (1 - peak)) ** 2;
      return v * env * grip;
    }),
    rate,
    0.01,
  );
};

/** A scatter of tiny dry ticks: riffled edges, chalk on slate, embers. `density(t)` is ticks a second. */
const grains = (
  rate: number,
  secs: number,
  density: (t: number) => number,
  { freq = 3000, spread = 0.5, q = 2, tick = 0.004, seed = 1 } = {},
) => {
  const r = rng(seed * 104729);
  const out = blank(rate, secs);
  for (let t = 0; t < secs - tick * 3;) {
    const f = freq * (1 + spread * (r() * 2 - 1));
    const x = band(rate, hiss(rate, tick * 3, r), f, f, q);
    const level = 0.3 + 0.7 * r() ** 2;
    const from = Math.round(t * rate);
    for (let i = 0; i < x.length && from + i < out.length; i++)
      out[from + i]! += x[i]! * level * Math.exp(-i / (tick * rate));
    t += (0.4 + 1.2 * r()) / Math.max(1, density(t / secs));
  }
  return finish(out, rate, 0.01);
};

/** A soft low thud: a skin whose pitch drops as it settles. */
const thud = (rate: number, from: number, to: number, secs: number) => {
  let phase = 0;
  return finish(
    blank(rate, secs).map((_, i) => {
      const t = i / rate;
      phase += (TAU * (to + (from - to) * Math.exp(-t * 38))) / rate;
      return Math.sin(phase) * Math.exp((-6.9 * t) / secs) * Math.min(1, t / 0.003);
    }),
    rate,
  );
};

/** A bow drawn across two low strings: grows out of nothing and is let go. */
const swell = (rate: number, secs: number) => {
  const r = rng(31);
  const phases = Array.from({ length: 16 }, () => r() * TAU);
  return layered(rate, secs, [
    {
      gain: 1,
      x: blank(rate, secs).map((_, i) => {
        const t = i / rate;
        const u = t / secs;
        const env = u < 0.62 ? (u / 0.62) ** 2 : ((1 - u) / 0.38) ** 1.6;
        let v = 0;
        for (let h = 1; h <= 8; h++) {
          // The bow opens the tone as it presses.
          const lit = Math.exp(-h * (1.1 - 0.75 * env));
          v += Math.sin(TAU * 73.42 * h * t + phases[h - 1]!) * lit;
          v += Math.sin(TAU * 110.2 * h * t + phases[h + 7]!) * lit * 0.6;
        }
        return v * env;
      }),
    },
    { gain: 0.14, x: brush(rate, secs, 500, 2600, { peak: 0.62, q: 0.7, seed: 5 }) },
  ]);
};

// A church bell's partials, with the minor third that makes it a bell; and thin glass.
const BELL = [
  [0.5, 0.5, 2.6],
  [1, 0.9, 2.2],
  [1.003, 0.35, 2.1],
  [1.19, 0.42, 1.5],
  [1.5, 0.3, 1.1],
  [2, 0.55, 1],
  [2.67, 0.16, 0.6],
  [3.01, 0.12, 0.45],
  [4.1, 0.06, 0.3],
] as const;
const GLASS = [
  [1, 1, 1.1],
  [1.002, 0.4, 1],
  [2.76, 0.32, 0.55],
  [5.4, 0.12, 0.28],
  [8.93, 0.04, 0.12],
] as const;
const WOOD = [
  [1, 1, 0.09],
  [1.62, 0.6, 0.06],
  [2.41, 0.35, 0.04],
  [4.2, 0.15, 0.02],
] as const;

/**
 * How the room answers, one ear at a time (`ear` 0 or 1): a small one, wooden, its top end soaked
 * up by the books.
 */
const room = (rate: number, ear: number) => {
  const secs = 1.6;
  const r = rng(700 + ear);
  const x = blank(rate, secs);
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

/** Air in the room and a very low open fifth, in a loop with no seam: every wave in it fits it whole. */
const air = (rate: number, ear: number) => {
  const secs = 12;
  const n = Math.round(rate * secs);
  const lap = Math.floor(rate * 1.5);
  const r = rng(800 + ear);
  let [a, b] = [0, 0];
  const raw = new Float32Array(n + lap).map(() => {
    a += (r() * 2 - 1 - a) * 0.03;
    b += (a - b) * 0.2;
    return b * 3.2;
  });
  return new Float32Array(n).map((_, i) => {
    const t = i / rate;
    const w = Math.min(1, i / lap);
    const breath = i < lap ? raw[i]! * Math.sqrt(w) + raw[n + i]! * Math.sqrt(1 - w) : raw[i]!;
    const hum = [73.5, 110, 147, 220].reduce(
      (v, f, k) =>
        v +
        Math.sin(TAU * f * t + ear * k) *
          (0.1 / (k + 1)) *
          (1 + 0.6 * Math.sin((TAU * (k + 1 + ear) * t) / secs)),
      0,
    );
    return breath + hum;
  });
};

/** Every sound there is, by name. The number is a MIDI note for the `TUNED` ones, else which take. */
export const SAMPLES = {
  string: (rate: number, midi: number) => pluck(rate, hz(midi)),
  /** The same string under a harder finger, for when the path is played for real. */
  firm: (rate: number, midi: number) =>
    pluck(rate, hz(midi), { secs: 2.2, ring: 2.3, bright: 0.72, body: 0.5, seed: 2 }),
  /** Stopped by the palm. */
  damped: (rate: number, midi: number) =>
    pluck(rate, hz(midi), { secs: 0.3, ring: 0.22, bright: 0.25, body: 0.6, seed: 3 }),
  bell: (rate: number, midi: number) =>
    layered(rate, 2.8, [
      { x: struck(rate, hz(midi), BELL, 2.8, 0.004), gain: 1 },
      { x: brush(rate, 0.03, 900, 500, { peak: 0.1 }), gain: 0.07 },
    ]),
  glass: (rate: number, midi: number) => struck(rate, hz(midi), GLASS, 1.2, 0.0025),
  tick: (rate: number, take: number) =>
    brush(rate, 0.016, 2300, 1700, { peak: 0.2, seed: 40 + take }),
  lift: (rate: number, take: number) =>
    brush(rate, 0.13, 480, 1700, { peak: 0.55, seed: 50 + take }),
  drop: (rate: number, take: number) =>
    brush(rate, 0.16, 1500, 380, { peak: 0.25, seed: 60 + take }),
  fly: (rate: number, take: number) =>
    brush(rate, 0.3, 420, 1100, { peak: 0.55, q: 0.7, seed: 70 + take }),
  slide: (rate: number, take: number) =>
    brush(rate, 0.42, 320, 560, { peak: 0.6, q: 0.8, rough: 0.55, seed: 80 + take }),
  /** A stiff card set down flat: its edge, then the table under it. */
  tap: (rate: number, take: number) =>
    layered(rate, 0.16, [
      { x: thud(rate, 170, 92, 0.13), gain: 1 },
      { x: brush(rate, 0.035, 2600, 900, { peak: 0.08, seed: 90 + take }), gain: 0.42 },
      { x: struck(rate, 310, WOOD, 0.1), gain: 0.18 },
    ]),
  snap: (rate: number, take: number) =>
    layered(rate, 0.05, [
      { x: brush(rate, 0.02, 3400, 1500, { peak: 0.06, seed: 100 + take }), gain: 1 },
      { x: struck(rate, 700, WOOD, 0.05), gain: 0.25 },
    ]),
  /** A thumb run down the edge of a pack. */
  riffle: (rate: number, take: number) =>
    layered(rate, 0.15, [
      {
        x: grains(rate, 0.12, (t) => 90 + 110 * t, {
          freq: 2300,
          q: 1.2,
          tick: 0.0035,
          seed: 110 + take,
        }),
        gain: 1,
      },
      { x: brush(rate, 0.15, 900, 1500, { peak: 0.7, seed: 111 + take }), gain: 0.4 },
    ]),
  chalk: (rate: number, take: number) =>
    layered(rate, 0.2, [
      { x: struck(rate, 420, WOOD, 0.05), gain: 0.3 },
      {
        x: grains(rate, 0.17, (t) => 420 - 330 * t, {
          freq: 3000,
          spread: 0.3,
          q: 1.6,
          tick: 0.0025,
          seed: 120 + take,
        }),
        gain: 1,
      },
      { x: brush(rate, 0.16, 2600, 3300, { peak: 0.3, q: 1.6, seed: 121 + take }), gain: 0.5 },
    ]),
  knock: (rate: number) =>
    layered(rate, 0.2, [
      { x: struck(rate, 138, WOOD, 0.12), gain: 1 },
      { x: struck(rate, 131, WOOD, 0.12), gain: 0.7, at: 0.075 },
    ]),
  /** Harm: a slack low string struck hard, and paper torn over it. */
  strike: (rate: number, take: number) =>
    layered(rate, 0.8, [
      {
        x: pluck(rate, 73.4, { secs: 0.75, ring: 0.7, bright: 0.85, body: 0.4, seed: 7 }).map((v) =>
          Math.tanh(v * 2.6),
        ),
        gain: 0.62,
      },
      { x: thud(rate, 210, 55, 0.4), gain: 0.95 },
      {
        x: brush(rate, 0.24, 2600, 420, { peak: 0.06, q: 0.6, rough: 0.9, seed: 130 + take }),
        gain: 0.5,
      },
    ]),
  /** Something torn across, then its embers. */
  tear: (rate: number, take: number) =>
    layered(rate, 1.1, [
      { x: thud(rate, 150, 46, 0.5), gain: 0.9 },
      {
        x: grains(rate, 0.3, (t) => 520 - 380 * t, {
          freq: 1900,
          spread: 0.7,
          q: 0.9,
          tick: 0.004,
          seed: 140 + take,
        }),
        gain: 0.8,
      },
      {
        x: brush(rate, 0.32, 900, 2900, { peak: 0.2, q: 0.7, rough: 0.9, seed: 141 + take }),
        gain: 0.42,
      },
      {
        x: grains(rate, 0.8, (t) => 46 * (1 - t) ** 2 + 3, {
          freq: 2600,
          spread: 0.6,
          q: 3,
          tick: 0.003,
          seed: 142 + take,
        }),
        gain: 0.2,
        at: 0.25,
      },
    ]),
  /** A ward giving way: thin glass, out of tune with itself, in pieces. */
  shatter: (rate: number, take: number) => {
    const r = rng(150 + take);
    return layered(rate, 1.2, [
      { x: struck(rate, 554, GLASS, 0.9), gain: 0.75 },
      { x: struck(rate, 587, GLASS, 0.9), gain: 0.6 },
      ...Array.from({ length: 9 }, (_, i) => ({
        x: struck(rate, 1300 + 2600 * r(), GLASS, 0.35).map((v) => v * v * v),
        gain: 0.4 * (1 - i / 11),
        at: 0.03 + 0.4 * r() ** 1.5,
      })),
    ]);
  },
  swell: (rate: number) => swell(rate, 0.5),
  /** Air through a door left open. */
  breath: (rate: number, take: number) =>
    brush(rate, 0.6, 300, 900, { peak: 0.7, q: 0.6, seed: 160 + take }),
  room,
  air,
};
export type SampleName = keyof typeof SAMPLES;
export const TUNED: ReadonlySet<SampleName> = new Set([
  "string",
  "firm",
  "damped",
  "bell",
  "glass",
]);
/** Untuned sounds are drawn a few times over, so two in a row are never the same. */
export const TAKES = 3;
