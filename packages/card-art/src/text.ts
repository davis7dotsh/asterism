/**
 * Text layout with Times-metric widths. Every line is emitted with `textLength`, so the
 * layout is identical whichever Times-compatible (or other serif) font the viewer has.
 */

export const FONT = "'Times New Roman', Times, 'Liberation Serif', 'Nimbus Roman', serif";

// Advance widths per 1000 em, Times Roman.
const W: Record<string, number> = {
  " ": 250,
  "!": 333,
  "'": 180,
  "’": 333,
  "(": 333,
  ")": 333,
  "+": 564,
  ",": 250,
  "-": 333,
  ".": 250,
  "/": 278,
  ":": 278,
  ";": 278,
  "?": 444,
  "×": 564,
  "·": 250,
  "—": 1000,
  A: 722,
  B: 667,
  C: 667,
  D: 722,
  E: 611,
  F: 556,
  G: 722,
  H: 722,
  I: 333,
  J: 389,
  K: 722,
  L: 611,
  M: 889,
  N: 722,
  O: 722,
  P: 556,
  Q: 722,
  R: 667,
  S: 556,
  T: 611,
  U: 722,
  V: 722,
  W: 944,
  X: 722,
  Y: 722,
  Z: 611,
  a: 444,
  b: 500,
  c: 444,
  d: 500,
  e: 444,
  f: 333,
  g: 500,
  h: 500,
  i: 278,
  j: 278,
  k: 500,
  l: 278,
  m: 778,
  n: 500,
  o: 500,
  p: 500,
  q: 500,
  r: 333,
  s: 389,
  t: 278,
  u: 500,
  v: 500,
  w: 722,
  x: 500,
  y: 500,
  z: 444,
};

/** Bold runs are about 6% wider in Times. */
export const measure = (s: string, size: number, bold = false) => {
  let t = 0;
  for (const ch of s) t += W[ch] ?? (ch >= "0" && ch <= "9" ? 500 : 520);
  return (t / 1000) * size * (bold ? 1.06 : 1);
};

export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A word with style. Bold words are the condition keywords ("Reveal:", "2nd+ on the path:"). */
type Word = { readonly t: string; readonly bold: boolean; readonly brk?: boolean };
export type Line = ReadonlyArray<Word>;

/**
 * Split effect text into words. A condition ("2nd+ on the path:", "If this ends a path of 3+,")
 * is one unbreakable bold unit. "Reveal:" and "While ..." clauses start a new line, so a separate
 * trigger never reads as part of the invoke effect.
 */
const words = (text: string) => {
  const raw = text.split(/\s+/).filter(Boolean);
  const out: Word[] = [];
  for (let i = 0; i < raw.length; i++) {
    const w = raw[i]!;
    if (/^\d(st|nd|rd|th)\+$/.test(w) && raw[i + 3] === "path:") {
      out.push({ t: raw.slice(i, i + 4).join(" "), bold: true });
      i += 3;
      continue;
    }
    if (w === "If") {
      const end = raw.findIndex((x, k) => k > i && k < i + 8 && x.endsWith(","));
      if (end > 0 && /\d\+,$/.test(raw[end]!)) {
        out.push({ t: raw.slice(i, end + 1).join(" "), bold: true });
        i = end;
        continue;
      }
    }
    // Any other short clause that opens a sentence and ends in a colon ("Ends a path of 3+:")
    // is a condition too.
    const opens = out.length === 0 || /[.:;]$/.test(out[out.length - 1]!.t);
    if (opens && w !== "Reveal:" && /^[A-Z0-9]/.test(w)) {
      const end = raw.findIndex((x, k) => k >= i && k < i + 6 && x.endsWith(":"));
      if (end >= 0 && raw.slice(i, end).every((x) => !/[.,]$/.test(x))) {
        out.push({ t: raw.slice(i, end + 1).join(" "), bold: true });
        i = end;
        continue;
      }
    }
    if (w === "Reveal:") {
      out.push({ t: w, bold: true, brk: out.length > 0 });
      continue;
    }
    if (w === "While") {
      // "While face up," is a condition like the others: bold and unbreakable.
      const end = raw.findIndex((x, k) => k > i && k < i + 5 && x.endsWith(","));
      if (end > 0) {
        out.push({ t: raw.slice(i, end + 1).join(" "), bold: true, brk: out.length > 0 });
        i = end;
      } else out.push({ t: w, bold: false, brk: out.length > 0 });
      continue;
    }
    out.push({ t: w, bold: false });
  }
  return out;
};

export const lineWidth = (line: Line, size: number) =>
  line.reduce(
    (acc, w, i) => acc + measure(w.t, size, w.bold) + (i > 0 ? measure(" ", size) : 0),
    0,
  );

const greedy = (ws: ReadonlyArray<Word>, size: number, width: number, firstIndent: number) => {
  const lines: Word[][] = [];
  let cur: Word[] = [];
  for (const w of ws) {
    const avail = width - (lines.length === 0 ? firstIndent : 0);
    if (cur.length > 0 && lineWidth([...cur, w], size) > avail) {
      lines.push(cur);
      cur = [];
    }
    cur.push(w);
  }
  if (cur.length > 0) lines.push(cur);
  return lines;
};

/**
 * Wrap with forced breaks, then balance each paragraph: the narrowest width that keeps the
 * same line count, so no orphan word sits alone on the last line.
 */
export const wrap = (text: string, size: number, width: number, firstIndent = 0) => {
  const paras: Word[][] = [[]];
  for (const w of words(text)) {
    if (w.brk) paras.push([]);
    paras[paras.length - 1]!.push(w);
  }
  const out: Word[][] = [];
  for (const [pi, para] of paras.entries()) {
    const indent = pi === 0 ? firstIndent : 0;
    const base = greedy(para, size, width, indent);
    let lo = width * 0.5;
    let hi = width;
    let best = base;
    for (let k = 0; k < 12 && base.length > 1; k++) {
      const mid = (lo + hi) / 2;
      const tryLines = greedy(para, size, mid, indent);
      if (tryLines.length === base.length) {
        best = tryLines;
        hi = mid;
      } else lo = mid;
    }
    out.push(...best);
  }
  return out;
};

/** One `<text>` line with bold runs as tspans and a pinned `textLength`. */
export const textLine = (
  line: Line,
  o: {
    readonly x: number;
    readonly y: number;
    readonly size: number;
    readonly fill: string;
    readonly anchor?: "start" | "middle" | "end";
    readonly maxWidth?: number;
    readonly italic?: boolean;
    readonly extra?: string;
  },
) => {
  const natural = lineWidth(line, o.size);
  // Only squeeze when the line would overflow; otherwise the font sets its own width.
  const squeeze =
    o.maxWidth !== undefined && natural > o.maxWidth
      ? ` textLength="${r(o.maxWidth)}" lengthAdjust="spacingAndGlyphs"`
      : "";
  const parts = line
    .map((w, i) => {
      const t = esc((i > 0 ? " " : "") + w.t);
      return w.bold ? `<tspan font-weight="700">${t}</tspan>` : t;
    })
    .join("");
  return `<text x="${r(o.x)}" y="${r(o.y)}" font-size="${o.size}" fill="${o.fill}" text-anchor="${o.anchor ?? "middle"}"${o.italic ? ' font-style="italic"' : ""}${squeeze}${o.extra ?? ""}>${parts}</text>`;
};

/** Round to 2 decimals for compact output. */
export const r = (n: number) => Math.round(n * 100) / 100;
