/**
 * What the table sounds like: a quiet reading room at night. Plucked gut strings, paper, chalk,
 * a low bell, glass. No files are loaded; three layers, each only knowing the one before it:
 *
 *   samples   short sounds worked out once as plain numbers (`samples.ts`), so playing one costs
 *             a single buffer source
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
import { SAMPLES, type SampleName, TAKES, TUNED } from "./samples.ts";
import type { Drawn, Wanted } from "./samples.worker.ts";
import type { Rand } from "#lib/theme/pencil.ts";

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
      return [{ sample: "tick", gain: 0.16, wet: 0.05 }];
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
        ? [{ sample: "damped", midi: degree(cue.n - 1), gain: 0.1, pan: across(cue.n - 1) }]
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
      return [{ sample: "damped", midi: 50, gain: 0.16 }];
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

/**
 * Mixing desk on any audio context, live or offline (the offline one is how the sounds are
 * checked). A sample it has not been given with `store` is worked out the moment it is wanted.
 */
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
  const room = ctx.createConvolver();
  room.normalize = false;
  // The compressor makes up the level it takes away; this puts quiet sounds back where they were.
  dry.gain.value = 0.72;
  wet.gain.value = 0.72;
  dry.connect(squeeze);
  wet.connect(room).connect(squeeze);
  squeeze.connect(limit.into);
  limit.out.connect(master).connect(ctx.destination);

  const drawn = new Map<string, AudioBuffer>();
  const store = (name: SampleName, pick: number, x: Float32Array) => {
    const buffer = ctx.createBuffer(1, x.length, rate);
    buffer.getChannelData(0).set(x);
    drawn.set(`${name}:${pick}`, buffer);
    return buffer;
  };
  const drawnOr = (name: SampleName, pick: number) =>
    drawn.get(`${name}:${pick}`) ?? store(name, pick, SAMPLES[name](rate, pick));
  /** The room and its air are heard with both ears: takes 0 and 1. */
  const both = (name: "room" | "air") => {
    const [l, r] = [drawnOr(name, 0), drawnOr(name, 1)];
    const buffer = ctx.createBuffer(2, l.length, rate);
    buffer.getChannelData(0).set(l.getChannelData(0));
    buffer.getChannelData(1).set(r.getChannelData(0));
    return buffer;
  };

  type Voice = {
    readonly src: AudioBufferSourceNode;
    readonly amp: GainNode;
    readonly end: number;
  };
  let voices: Voice[] = [];

  const sound = (n: Note, when: number) => {
    const pick = TUNED.has(n.sample) ? (n.midi ?? 62) : Math.floor(rand() * TAKES);
    const buffer = drawnOr(n.sample, pick);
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
    /** A sample worked out elsewhere, ahead of the first time it is wanted. */
    store,
    /** Until this is called the sounds are dry. */
    openRoom: () => {
      room.buffer = both("room");
    },
    /** The room tone. Returns the way to set how present it is: more on your turn. */
    air: () => {
      const src = ctx.createBufferSource();
      src.buffer = both("air");
      src.loop = true;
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
    readonly artist: Worker;
    presence?: (present: number) => void;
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
    // Nobody who plays muted pays for the sounds.
    if (!live && volume > 0) {
      const ctx = new AudioContext({ latencyHint: "interactive" });
      const table = desk(ctx);
      table.master.gain.value = loudness(volume);
      const artist = drawAhead(table, ctx.sampleRate, () => {
        if (!live || !air) return;
        live.presence = table.air();
        live.presence(turn);
      });
      live = { ctx, table, artist };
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

  document.addEventListener("visibilitychange", settle);

  const unvolume = toStore(() => settings.gain).subscribe((gain) => {
    volume = gain;
    if (!live) {
      // Unmuted, or come from another page of the site: the gesture has already been made.
      if (gain > 0 && navigator.userActivation?.hasBeenActive) start();
      return;
    }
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
    live?.artist.terminate();
    void live?.ctx.close();
    live = null;
  };
};

/**
 * Every sound of a game, worked out beside the page so that none costs a frame: the room first,
 * then a first turn, then the rest. The air comes last; `aired` is called when it is there.
 */
const drawAhead = (table: ReturnType<typeof desk>, rate: number, aired: () => void) => {
  const artist = new Worker(new URL("./samples.worker.ts", import.meta.url), { type: "module" });
  const ask = (name: SampleName, ...picks: ReadonlyArray<number>) => {
    for (const pick of picks) artist.postMessage({ name, pick, rate } satisfies Wanted);
  };
  const steps = Array.from({ length: 12 }, (_, k) => degree(k));
  const takes = Array.from({ length: TAKES }, (_, i) => i);
  ask("room", 0, 1);
  for (const name of ["tick", "lift", "tap", "snap", "drop", "riffle"] as const)
    ask(name, ...takes);
  ask("bell", 50, 57, 45, 74);
  ask("glass", 81, 86, 74, 79);
  ask("string", ...steps.slice(0, 8), 57);
  ask("firm", ...steps.slice(0, 8), 57, 60);
  for (const name of [
    "swell",
    "strike",
    "tear",
    "chalk",
    "slide",
    "fly",
    "breath",
    "knock",
    "shatter",
  ] as const)
    ask(name, ...takes);
  ask("firm", ...steps.slice(8), 50, 66, 78);
  ask("string", ...steps.slice(8), 50);
  ask("damped", 50, ...steps);
  ask("bell", 51, 38);
  ask("glass", 90, 82, 84, 89, 91);
  ask("air", 0, 1);
  artist.addEventListener("message", ({ data }: MessageEvent<Drawn>) => {
    table.store(data.name, data.pick, data.x);
    if (data.name === "room" && data.pick === 1) table.openRoom();
    if (data.name === "air" && data.pick === 1) aired();
  });
  return artist;
};
