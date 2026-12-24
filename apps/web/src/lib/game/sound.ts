/**
 * What the table sounds like: a quiet reading room at night. Plucked gut strings, paper, chalk,
 * a low bell, glass. No files are loaded; three layers, each only knowing the one before it:
 *
 *   samples   short sounds worked out once as plain numbers (a string is a real string model, a
 *             bell is its own partials), so playing one costs a single buffer source
 *   score     a cue in, notes out: which samples, when, how loud. No audio in it
 *   desk      WebAudio: voices, room, compressor, volume
 *
 * Everything is tuned to D. A traced path climbs the minor pentatonic, the invoke plays the same
 * notes back card by card, and resonance answers with the whole path as a rolled chord.
 */
import { toStore } from "svelte/store";
import type { EffectKind } from "@asterism/game";
import type { Cue, CueBus } from "./cues.ts";
import { settings } from "./settings.svelte.ts";
import { type Rand, rng } from "#lib/theme/pencil.ts";

// ---------------------------------------------------------------------------
// Samples
// ---------------------------------------------------------------------------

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
  if (!body) return finish(out, rate, 0.25);
  // The box: three soft resonances of a small lyre.
  return layered(rate, secs, [
    { x: finish(out, rate, 0.25), gain: 1 },
    ...[196, 392, 587].map((f) => ({
      x: finish(band(rate, out, f, f, 2.2), rate, 0.25),
      gain: body * 0.5,
    })),
  ]);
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

/** Every sound there is, by name. Names with a number are tuned to that MIDI note. */
const SAMPLES = {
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
};
type SampleName = keyof typeof SAMPLES;
const TUNED: ReadonlySet<SampleName> = new Set(["string", "firm", "damped", "bell", "glass"]);
/** Untuned sounds are drawn a few times over, so two in a row are never the same. */
const TAKES = 3;

// ---------------------------------------------------------------------------
// Score
// ---------------------------------------------------------------------------

export type Note = {
  readonly sample: SampleName;
  /** MIDI note, for the tuned samples. */
  readonly midi?: number;
  readonly gain: number;
  /** Seconds from the cue. */
  readonly at?: number;
  /** Playback speed, and what it slides to: a string bent, a thud made heavier. */
  readonly rate?: number;
  readonly bend?: number;
  /** -1 left to 1 right. */
  readonly pan?: number;
  /** How much of it the room gives back. */
  readonly wet?: number;
};

/** D minor pentatonic from D4. */
const PENTATONIC = [0, 3, 5, 7, 10];
/** The `k`th step of a path. A path past two octaves and a bit walks its top five notes again. */
export const degree = (k: number) => {
  const i = k <= 11 ? Math.max(0, k) : 7 + ((k - 7) % 5);
  return 62 + 12 * Math.floor(i / 5) + PENTATONIC[i % 5]!;
};
/** A path wanders a little from left to right as it climbs. */
const across = (k: number) => Math.sin(k * 1.1) * 0.3;

/** What the ear has to remember from one cue to the next. */
export type Memory = {
  /** The seat that is the player's, once a turn has told us. */
  readonly me: number | null;
  /** The last step played, 0-based. */
  readonly step: number;
  /** Cards on the path being invoked. */
  readonly path: number;
};
export const SILENCE: Memory = { me: null, step: 0, path: 0 };

export const remember = (m: Memory, cue: Cue): Memory => {
  switch (cue.t) {
    case "turn":
      return { ...m, me: cue.mine ? cue.seat : 1 - cue.seat, path: 0, step: 0 };
    case "charge":
      return { ...m, path: cue.path.length, step: 0 };
    case "step":
      return { ...m, step: cue.index, path: cue.of };
    default:
      return m;
  }
};

const IMPACT: Record<EffectKind, (lift: number, n: number) => ReadonlyArray<Note>> = {
  // Two glass notes a fourth apart, going up.
  gain: (lift) => [
    { sample: "glass", midi: 81, gain: 0.13 * lift, wet: 0.4 },
    { sample: "glass", midi: 86, gain: 0.15 * lift, at: 0.085, wet: 0.45 },
  ],
  // A string bent up a tone and let go into place.
  shape: (lift) => [
    { sample: "firm", midi: 67, gain: 0.24 * lift, rate: 0.89, bend: 1, wet: 0.24 },
    { sample: "slide", gain: 0.07 * lift, rate: 1.3 },
  ],
  harm: (lift) => [{ sample: "strike", gain: 0.5 * lift, wet: 0.2 }],
  guard: (lift) => [
    { sample: "bell", midi: 74, gain: 0.16 * lift, wet: 0.4 },
    { sample: "glass", midi: 81, gain: 0.05 * lift, at: 0.06, wet: 0.5 },
  ],
  mark: (lift, n) =>
    Array.from({ length: Math.min(3, Math.max(1, n)) }, (_, i) => ({
      sample: "chalk" as const,
      gain: 0.17 * lift,
      at: i * 0.1,
      rate: 1 + i * 0.05,
    })),
};

/** The notes a cue is worth. An empty list is a decision: that moment is quiet. */
export const score = (cue: Cue, was: Memory): ReadonlyArray<Note> => {
  switch (cue.t) {
    case "hover":
      return [{ sample: "tick", gain: 0.1, wet: 0.05 }];
    case "pick":
      return [{ sample: "lift", gain: 0.13, wet: 0.08 }];
    case "turnCard":
      return [
        { sample: "snap", gain: 0.16 },
        { sample: "snap", gain: 0.12, at: 0.06, rate: 0.88 },
      ];
    case "cancel":
      return [{ sample: "drop", gain: 0.14, wet: 0.08 }];
    case "refuse":
      return [{ sample: "knock", gain: 0.34, wet: 0.1 }];
    case "trace":
      return cue.shorter
        ? [{ sample: "damped", midi: degree(cue.n - 1), gain: 0.14, pan: across(cue.n - 1) }]
        : [
            {
              sample: "string",
              midi: degree(cue.n - 1),
              gain: 0.17,
              pan: across(cue.n - 1),
              wet: 0.2,
            },
          ];
    case "charge":
      return [{ sample: "swell", gain: 0.2 + 0.02 * Math.min(6, cue.path.length), wet: 0.25 }];
    case "step": {
      const k = cue.index;
      const lift = 1 + Math.min(k, 7) * 0.06;
      const pan = across(k);
      return [
        { sample: "firm", midi: degree(k), gain: 0.44 * lift, pan, wet: 0.28 },
        // From the fourth card a second string joins an octave under, then glass over the top.
        ...(k >= 3
          ? [
              {
                sample: "firm" as const,
                midi: degree(k) - 12,
                gain: 0.15 * lift,
                at: 0.012,
                pan: -pan,
              },
            ]
          : []),
        ...(k >= 5
          ? [
              {
                sample: "glass" as const,
                midi: degree(k) + 12,
                gain: 0.05,
                at: 0.02,
                pan,
                wet: 0.5,
              },
            ]
          : []),
      ];
    }
    case "impact":
      return IMPACT[cue.kind](1 + Math.max(0, Math.min(cue.index, 6)) * 0.05, cue.n).map((n) => ({
        ...n,
        // The step's own note speaks first.
        at: (n.at ?? 0) + (cue.index >= 0 ? 0.03 : 0),
      }));
    case "fizzle":
      return [{ sample: "damped", midi: 50, gain: 0.24 }];
    case "echo":
      return [0, 1, 2].map((i) => ({
        sample: "string" as const,
        midi: degree(Math.max(0, was.step - 1)),
        gain: 0.16 * 0.55 ** i,
        at: 0.04 + i * 0.13,
        pan: i % 2 ? 0.5 : -0.5,
        wet: 0.6,
      }));
    case "resonance": {
      const n = Math.min(8, Math.max(4, cue.path.length));
      const from = Math.max(0, cue.path.length - n);
      return [
        { sample: "bell", midi: 50, gain: 0.3, wet: 0.4 },
        ...Array.from({ length: n }, (_, i) => ({
          sample: "firm" as const,
          midi: degree(from + i),
          gain: 0.2 + 0.012 * i,
          at: 0.04 + i * 0.042,
          pan: across(i) * 1.6,
          wet: 0.45,
        })),
        { sample: "glass", midi: 86, gain: 0.08, at: 0.05 + n * 0.042, wet: 0.6 },
      ];
    }
    case "flight": {
      // The table spaces out the cards of a draw itself; an offering leaves its hand all at once.
      const at = cue.reason === "offer" ? (cue.nth * cue.ms) / 4000 : 0;
      switch (cue.reason) {
        case "draw":
          return [{ sample: "riffle", gain: 0.13, at, rate: 1 + cue.nth * 0.05 }];
        case "search":
          return [
            { sample: "riffle", gain: 0.14, at, rate: 0.8 },
            { sample: "riffle", gain: 0.11, at: at + 0.11 },
            { sample: "glass", midi: 79, gain: 0.05, at: at + 0.2, wet: 0.5 },
          ];
        case "play":
          return [{ sample: "lift", gain: 0.12, rate: 0.85 }];
        case "return":
          return [{ sample: "fly", gain: 0.2, at, rate: 0.9, bend: 1.35, wet: 0.2 }];
        case "discard":
          return [
            { sample: "drop", gain: 0.16, at, wet: 0.2 },
            { sample: "breath", gain: 0.06, at: at + 0.08, bend: 0.6, wet: 0.35 },
          ];
        case "destroy":
          return [];
        case "recover":
          return [
            { sample: "breath", gain: 0.14, at, bend: 1.5, wet: 0.4 },
            { sample: "glass", midi: 74, gain: 0.07, at: at + 0.24, wet: 0.6 },
          ];
        case "offer":
          return [
            { sample: "fly", gain: 0.14, at, bend: 0.75, wet: 0.2 },
            { sample: "string", midi: 50 + cue.nth * 7, gain: 0.17, at: at + 0.1, wet: 0.35 },
          ];
      }
      return [];
    }
    case "land":
      return [
        { sample: "tap", gain: 0.42, wet: 0.1 },
        // Each new line answers with a string: one is a fifth, four are the open chord.
        ...[57, 62, 65, 69].slice(0, cue.links).map((midi, i) => ({
          sample: "string" as const,
          midi,
          gain: 0.17,
          at: 0.05 + i * 0.045,
          pan: across(i),
          wet: 0.3,
        })),
      ];
    case "flip":
      return [
        { sample: "snap", gain: 0.15, rate: cue.to === "up" ? 0.9 : 1.05 },
        { sample: "lift", gain: 0.08, at: 0.02 },
        {
          sample: "tap",
          gain: 0.2,
          at: Math.min(0.3, Math.max(0.09, cue.ms / 1250)),
          rate: cue.to === "up" ? 1.25 : 0.95,
        },
      ];
    case "rotate":
      return [
        { sample: "slide", gain: 0.13, rate: 1.3 },
        { sample: "snap", gain: 0.09, at: 0.26 },
      ];
    case "move": {
      const lands = Math.max(0.12, Math.min(0.42, cue.ms / 1300));
      return [
        { sample: "slide", gain: 0.2, rate: 0.42 / Math.max(0.2, lands), pan: -0.2 },
        ...(cue.swap
          ? [
              {
                sample: "slide" as const,
                gain: 0.14,
                at: 0.03,
                rate: 0.36 / Math.max(0.2, lands),
                pan: 0.3,
              },
            ]
          : []),
        { sample: "tap", gain: 0.26, at: lands },
        ...(cue.swap ? [{ sample: "tap" as const, gain: 0.2, at: lands + 0.045, rate: 1.12 }] : []),
      ];
    }
    case "ward":
      return cue.broke
        ? [{ sample: "shatter", gain: 0.3, wet: 0.35 }]
        : [{ sample: "glass", midi: 81, gain: 0.06, at: 0.12, wet: 0.5 }];
    case "sigils":
      return cue.n > 0
        ? Array.from({ length: Math.min(5, cue.n) }, (_, i) => ({
            sample: "glass" as const,
            midi: degree(5 + Math.min(4, Math.max(0, cue.total - cue.n) + i)),
            gain: 0.08,
            at: 0.05 + i * 0.08,
            wet: 0.4,
          }))
        : [{ sample: "chalk", gain: 0.1, rate: 0.8 }];
    case "destroy":
      return [{ sample: "tear", gain: 0.5, wet: 0.22 }];
    case "progress": {
      if (cue.to <= cue.from) return [];
      const mine = was.me === null || was.me === cue.seat;
      const near = cue.left > 0 && cue.left <= 2;
      if (mine)
        return [
          { sample: "glass", midi: 74, gain: 0.05, wet: 0.5 },
          ...(near
            ? [
                { sample: "glass" as const, midi: 81, gain: 0.07, at: 0.1, wet: 0.6 },
                { sample: "glass" as const, midi: 86, gain: 0.06, at: 0.2, wet: 0.6 },
              ]
            : []),
        ];
      // They are nearly there: the low bell a half step out of key, twice, under everything else.
      return near
        ? [
            { sample: "bell", midi: 51, gain: 0.26, wet: 0.45 },
            { sample: "bell", midi: 50, gain: 0.2, at: 0.42, wet: 0.45 },
            { sample: "breath", gain: 0.08, bend: 0.7, wet: 0.5 },
          ]
        : [];
    }
    case "turn":
      return cue.mine
        ? [
            { sample: "bell", midi: 50, gain: 0.24, wet: 0.35 },
            { sample: "bell", midi: 57, gain: 0.15, at: 0.13, wet: 0.4 },
            { sample: "string", midi: 74, gain: 0.05, at: 0.2, wet: 0.6 },
          ]
        : [{ sample: "bell", midi: 45, gain: 0.12, rate: 0.98, wet: 0.35 }];
    case "victory": {
      // Drawn: an open fifth, nobody's.
      if (cue.seat === null)
        return [50, 57, 62].map((midi, i) => ({
          sample: "bell",
          midi,
          gain: 0.18,
          at: i * 0.3,
          wet: 0.45,
        }));
      if (!cue.mine)
        return [
          { sample: "bell", midi: 50, gain: 0.26, wet: 0.45 },
          ...[74, 69, 65, 62, 57].map((midi, i) => ({
            sample: "firm" as const,
            midi,
            gain: 0.2 - i * 0.012,
            at: 0.1 + i * 0.22,
            pan: across(i),
            wet: 0.45,
          })),
          { sample: "bell", midi: 45, gain: 0.26, at: 1.25, wet: 0.5 },
        ];
      // A card lights every 70 ms on the board: the path's notes climb with them, then the
      // chord turns major, the one F sharp in the whole game.
      const n = Math.min(12, Math.max(5, cue.cards.length));
      const top = Math.min(1.1, (cue.ms / 1000) * 0.65);
      return [
        ...Array.from({ length: n }, (_, i) => ({
          sample: "firm" as const,
          midi: degree(i),
          gain: 0.18 + i * 0.006,
          at: (i * top) / n,
          pan: across(i),
          wet: 0.4,
        })),
        { sample: "bell", midi: 38, gain: 0.28, at: top, wet: 0.4 },
        { sample: "bell", midi: 50, gain: 0.26, at: top, wet: 0.45 },
        ...[50, 57, 62, 66, 69, 74, 78].map((midi, i) => ({
          sample: "firm" as const,
          midi,
          gain: 0.2,
          at: top + i * 0.038,
          pan: across(i) * 1.5,
          wet: 0.45,
        })),
        { sample: "glass", midi: 86, gain: 0.08, at: top + 0.34, wet: 0.7 },
        { sample: "glass", midi: 90, gain: 0.06, at: top + 0.46, wet: 0.7 },
      ];
    }
  }
};

// ---------------------------------------------------------------------------
// Desk
// ---------------------------------------------------------------------------

/** Sounds at once. One more and the oldest is let go. */
const VOICES = 32;
/** Seconds before the same cue is worth hearing again. */
const THROTTLE: Partial<Record<Cue["t"], number>> = {
  hover: 0.06,
  trace: 0.03,
  refuse: 0.16,
  cancel: 0.12,
  turnCard: 0.05,
  progress: 0.5,
  land: 0.03,
};
/** Steps of a path never fall closer than this, so an instant invoke is still a rolled chord. */
const STEP_GAP = 0.045;

/** The room: a small one, wooden, its top end soaked up by the books. */
const roomOf = (ctx: BaseAudioContext) => {
  const secs = 1.6;
  const buffer = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * secs), ctx.sampleRate);
  for (const ch of [0, 1]) {
    const r = rng(700 + ch);
    const x = buffer.getChannelData(ch);
    let low = 0;
    let sum = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / ctx.sampleRate;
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
      x[Math.round(((ms + ch * 2.3) / 1000) * ctx.sampleRate)]! += g * 0.5;
    for (const v of x) sum += v * v;
    const k = 1 / Math.sqrt(sum || 1);
    for (let i = 0; i < x.length; i++) x[i]! *= k;
  }
  const node = ctx.createConvolver();
  node.normalize = false;
  node.buffer = buffer;
  return node;
};

/** Air in the room and a very low open fifth, in a loop with no seam: every wave in it fits it whole. */
const airOf = (ctx: BaseAudioContext) => {
  const secs = 12;
  const n = ctx.sampleRate * secs;
  const buffer = ctx.createBuffer(2, n, ctx.sampleRate);
  const lap = Math.floor(ctx.sampleRate * 1.5);
  for (const ch of [0, 1]) {
    const r = rng(800 + ch);
    let [a, b] = [0, 0];
    const raw = blank(1, n + lap).map(() => {
      a += (r() * 2 - 1 - a) * 0.03;
      b += (a - b) * 0.2;
      return b * 3.2;
    });
    const x = buffer.getChannelData(ch);
    for (let i = 0; i < n; i++) {
      const t = i / ctx.sampleRate;
      const w = Math.min(1, i / lap);
      const air = i < lap ? raw[i]! * Math.sqrt(w) + raw[n + i]! * Math.sqrt(1 - w) : raw[i]!;
      const hum = [73.5, 110, 147, 220].reduce(
        (v, f, k) =>
          v +
          Math.sin(TAU * f * t + ch * k) *
            (0.1 / (k + 1)) *
            (1 + 0.6 * Math.sin((TAU * (k + 1 + ch) * t) / secs)),
        0,
      );
      x[i] = air + hum;
    }
  }
  const node = ctx.createBufferSource();
  node.buffer = buffer;
  node.loop = true;
  return node;
};

/** Straight up to 0.7, then bent over: nothing leaves above 0.97 however many cues pile up. */
const limiter = (ctx: BaseAudioContext) => {
  const node = ctx.createWaveShaper();
  const reach = 4;
  node.curve = Float32Array.from({ length: 8193 }, (_, i) => {
    const x = ((i / 4096 - 1) * reach) as number;
    const a = Math.abs(x);
    return Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27));
  });
  const into = ctx.createGain();
  into.gain.value = 1 / reach;
  into.connect(node);
  return { into, out: node };
};

/** Mixing desk on any audio context, live or offline (the offline one is how the sounds are checked). */
export const desk = (ctx: BaseAudioContext, { rand = Math.random }: { rand?: Rand } = {}) => {
  const rate = ctx.sampleRate;
  const master = ctx.createGain();
  const squeeze = ctx.createDynamicsCompressor();
  squeeze.threshold.value = -15;
  squeeze.knee.value = 12;
  squeeze.ratio.value = 3.5;
  squeeze.attack.value = 0.004;
  squeeze.release.value = 0.2;
  const limit = limiter(ctx);
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  const room = roomOf(ctx);
  // The compressor makes up the level it takes away; this puts quiet sounds back where they were.
  dry.gain.value = 0.72;
  wet.gain.value = 0.72;
  dry.connect(squeeze);
  wet.connect(room).connect(squeeze);
  squeeze.connect(limit.into);
  limit.out.connect(master).connect(ctx.destination);

  const drawn = new Map<string, AudioBuffer>();
  const bufferOf = (name: SampleName, midi: number | undefined) => {
    const pick = TUNED.has(name) ? (midi ?? 62) : Math.floor(rand() * TAKES);
    const key = `${name}:${pick}`;
    const had = drawn.get(key);
    if (had) return had;
    const x = SAMPLES[name](rate, pick);
    const buffer = ctx.createBuffer(1, x.length, rate);
    buffer.getChannelData(0).set(x);
    drawn.set(key, buffer);
    return buffer;
  };

  type Voice = {
    readonly src: AudioBufferSourceNode;
    readonly amp: GainNode;
    readonly end: number;
  };
  let voices: Voice[] = [];

  const sound = (n: Note, when: number) => {
    const buffer = bufferOf(n.sample, n.midi);
    // Nobody plucks the same way twice. Tuned notes only waver by a few cents.
    const loose = TUNED.has(n.sample) ? 0.0025 : 0.05;
    const speed = (n.rate ?? 1) * (1 + (rand() * 2 - 1) * loose);
    const secs = buffer.duration / Math.min(speed, n.bend ?? speed);

    const now = ctx.currentTime;
    voices = voices.filter((v) => v.end > now);
    if (voices.length >= VOICES) {
      const [oldest, ...rest] = voices;
      oldest?.amp.gain.setTargetAtTime(0, now, 0.012);
      oldest?.src.stop(now + 0.08);
      voices = rest;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.setValueAtTime(speed, when);
    if (n.bend !== undefined)
      src.playbackRate.exponentialRampToValueAtTime(
        n.bend,
        when + Math.min(0.16, buffer.duration * 0.7),
      );
    const amp = ctx.createGain();
    amp.gain.value = n.gain * (1 + (rand() * 2 - 1) * 0.08);
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-1, Math.min(1, n.pan ?? (rand() * 2 - 1) * 0.08));
    const send = ctx.createGain();
    send.gain.value = n.wet ?? 0.15;
    src.connect(amp).connect(pan);
    pan.connect(dry);
    pan.connect(send).connect(wet);
    src.onended = () => {
      pan.disconnect();
      send.disconnect();
    };
    src.start(when);
    voices.push({ src, amp, end: when + secs });
  };

  let memory = SILENCE;
  let nextStep = 0;
  const heard = new Map<string, number>();

  /** Play a cue at `at` seconds (now, when left out). */
  const hear = (cue: Cue, at = ctx.currentTime) => {
    const was = memory;
    memory = remember(memory, cue);
    const wait = THROTTLE[cue.t] ?? 0;
    if (at - (heard.get(cue.t) ?? -1) < wait) return;
    heard.set(cue.t, at);
    let when = at;
    if (cue.t === "step") {
      when = Math.max(at, nextStep);
      nextStep = when + STEP_GAP;
    }
    for (const n of score(cue, was)) sound(n, when + (n.at ?? 0));
  };

  return {
    hear,
    master,
    /** Draw these samples ahead of the first time they are wanted. */
    warm: (name: SampleName, midi?: number) => void bufferOf(name, midi),
    /** The room tone. Returns the way to set how present it is: more on your turn. */
    air: () => {
      const src = airOf(ctx);
      const dull = ctx.createBiquadFilter();
      dull.type = "lowpass";
      dull.frequency.value = 300;
      const level = ctx.createGain();
      level.gain.value = 0;
      src.connect(dull).connect(level).connect(limit.into);
      src.start();
      return (present: number) => {
        const now = ctx.currentTime;
        level.gain.setTargetAtTime(0.012 + 0.012 * present, now, 1.4);
        dull.frequency.setTargetAtTime(240 + 520 * present, now, 1.1);
        if (present < 0) level.gain.setTargetAtTime(0, now, 1);
      };
    },
  };
};

/** The ear hears level roughly as a power of it: half way along the slider should sound like half. */
const loudness = (gain: number) => gain ** 1.6;

/**
 * Give the table its sound. The browser only lets audio start on a gesture, so the desk is set up
 * on the first one; until then, and while the page is hidden, cues pass in silence instead of
 * piling up to play later. Returns the way to stop.
 */
export const connectSound = (cues: CueBus, { air = true }: { air?: boolean } = {}) => {
  let live: {
    readonly ctx: AudioContext;
    readonly table: ReturnType<typeof desk>;
    readonly presence?: (present: number) => void;
  } | null = null;
  let turn = 0;
  let volume = 0;
  let closed = false;

  /** Runs only when there is someone to hear it. */
  const settle = () => {
    if (!live || closed) return;
    const on = volume > 0 && !document.hidden;
    if (on && live.ctx.state !== "running") void live.ctx.resume();
    if (!on && live.ctx.state === "running") void live.ctx.suspend();
  };

  const start = () => {
    if (!live) {
      const ctx = new AudioContext({ latencyHint: "interactive" });
      const table = desk(ctx);
      table.master.gain.value = loudness(volume);
      const presence = air ? table.air() : undefined;
      presence?.(turn);
      live = { ctx, table, ...(presence ? { presence } : {}) };
      warmUp(table);
    }
    settle();
  };
  // Touch only counts as a gesture when the finger lifts, so listen until it has really started.
  const GESTURES = ["pointerdown", "pointerup", "keydown"] as const;
  const gesture = () => {
    start();
    if (live?.ctx.state === "running") ungesture();
  };
  const ungesture = () => {
    for (const g of GESTURES) window.removeEventListener(g, gesture, true);
  };
  for (const g of GESTURES) window.addEventListener(g, gesture, true);
  // Coming from another page of the site, the click that opened the table was the gesture.
  if (navigator.userActivation?.hasBeenActive) start();

  document.addEventListener("visibilitychange", settle);

  const unvolume = toStore(() => settings.gain).subscribe((gain) => {
    volume = gain;
    if (!live) return;
    live.table.master.gain.setTargetAtTime(loudness(gain), live.ctx.currentTime, 0.02);
    // Let the fade finish before the context sleeps, so muting never clicks.
    if (gain > 0) settle();
    else setTimeout(settle, 150);
  });

  const uncue = cues.on((cue) => {
    if (cue.t === "turn") {
      turn = cue.mine ? 1 : 0;
      live?.presence?.(turn);
    }
    if (cue.t === "victory") live?.presence?.(-1);
    if (live && volume > 0 && live.ctx.state === "running") live.table.hear(cue);
  });

  return () => {
    closed = true;
    uncue();
    unvolume();
    ungesture();
    document.removeEventListener("visibilitychange", settle);
    void live?.ctx.close();
    live = null;
  };
};

/** The sounds of a first turn, drawn a couple at a time between frames, so none is late. */
const warmUp = (table: ReturnType<typeof desk>) => {
  const wanted: ReadonlyArray<readonly [SampleName, number?]> = [
    ["tick"],
    ["lift"],
    ["tap"],
    ["riffle"],
    ["swell"],
    ["strike"],
    ["tear"],
    ["chalk"],
    ["bell", 50],
    ["bell", 57],
    ["bell", 45],
    ["bell", 74],
    ["glass", 81],
    ["glass", 86],
    ...Array.from({ length: 8 }, (_, k) => ["string", degree(k)] as const),
    ...Array.from({ length: 8 }, (_, k) => ["firm", degree(k)] as const),
  ];
  const step = (i: number) => {
    const next = wanted[i];
    if (!next) return;
    table.warm(...next);
    setTimeout(() => step(i + 1), 30);
  };
  step(0);
};
