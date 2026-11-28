/** Seeded PRNG (mulberry32). State is a single uint32 so it lives in plain JSON state. */
export const nextRandom = (state: number) => {
  const s = (state + 0x6d2b79f5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, s] as const;
};

/** Turns any string or number into a uint32 seed. */
export const seedFrom = (seed: string | number) => {
  const str = String(seed);
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** Integer in [0, n). */
export const randomInt = (state: number, n: number) => {
  const [v, next] = nextRandom(state);
  return [Math.floor(v * n), next] as const;
};

/** Fisher–Yates shuffle returning a new array and the next rng state. */
export const shuffle = <A>(items: ReadonlyArray<A>, state: number) => {
  const out = [...items];
  let s = state;
  for (let i = out.length - 1; i > 0; i--) {
    const [j, next] = randomInt(s, i + 1);
    s = next;
    const tmp = out[i]!;
    out[i] = out[j]!;
    out[j] = tmp;
  }
  return [out, s] as const;
};
