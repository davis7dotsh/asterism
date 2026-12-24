/**
 * Text layout with the real advance widths of the bundled fonts (`metrics.ts`), so a card wraps
 * the same on the server, in a script and in the browser, whether or not the fonts have arrived.
 */
import { ADVANCE } from "./metrics.ts";

const TEXT_FAMILY = "'Faustina Variable', 'Source Serif 4', Georgia, 'Times New Roman', serif";
const NAME_FAMILY =
  "'Cormorant Garamond Variable', 'Cormorant Garamond', 'Times New Roman', Times, serif";

/**
 * The faces a card is set in. `text` is a sturdy, narrow serif with a tall x-height: at 10px it
 * is as large to the eye as a wider face at 11, and gets more words on a line. `bold` is its
 * condition keywords. `name` sets names and tags.
 */
export const FACES = {
  text: { family: TEXT_FAMILY, weight: 520 },
  bold: { family: TEXT_FAMILY, weight: 750 },
  name: { family: NAME_FAMILY, weight: 700 },
} as const;
export type Face = keyof typeof FACES;

/** The SVG's own font: everything that does not say otherwise. */
export const FONT = FACES.text.family;

/** Width of a run of text at `size`. */
export const measure = (s: string, size: number, face: Face = "text") => {
  const widths: Readonly<Record<string, number>> = ADVANCE[face];
  let t = 0;
  for (const ch of s) t += widths[ch] ?? 560;
  return (t / 1000) * size;
};

export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * A word with style. Bold words are the condition keywords ("Reveal:", "2nd+ on the path:").
 * `brk` starts a new line; `loss` marks a trigger that fires when the card is lost.
 */
type Word = {
  readonly t: string;
  readonly bold: boolean;
  readonly brk?: boolean;
  readonly loss?: boolean;
};
export type Line = ReadonlyArray<Word>;

/**
 * Split effect text into words. A condition ("2nd+ on the path:", "If this ends a path of 3+,")
 * is one unbreakable bold unit. "Reveal:", "When destroyed:" and "While ..." clauses start a new
 * line, so a separate trigger never reads as part of the invoke effect. A Great Work's "Win" is
 * bold too: it is what the sentence is about.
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
        // "When destroyed:" is a trigger of its own, like "Reveal:", not part of the invoke.
        const loss = w === "When";
        out.push({
          t: raw.slice(i, end + 1).join(" "),
          bold: true,
          ...(loss ? { loss, brk: out.length > 0 } : {}),
        });
        i = end;
        continue;
      }
    }
    if (w === "Win" && out.length === 0) {
      out.push({ t: w, bold: true });
      continue;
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
    (acc, w, i) => acc + measure((i > 0 ? " " : "") + w.t, size, w.bold ? "bold" : "text"),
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

/** Bold runs of a line as x offsets from the line's left end, for marking under them. */
export const boldRuns = (line: Line, size: number) => {
  const out: Array<{ readonly from: number; readonly to: number }> = [];
  let x = 0;
  for (const [i, w] of line.entries()) {
    const face = w.bold ? "bold" : "text";
    const from = x + (i > 0 ? measure(" ", size, face) : 0);
    x = from + measure(w.t, size, face);
    if (w.bold) out.push({ from, to: x });
  }
  return out;
};

/** One centred `<text>` line with its bold runs as tspans, squeezed only if it would overflow. */
export const textLine = (
  line: Line,
  o: {
    readonly x: number;
    readonly y: number;
    readonly size: number;
    readonly fill: string;
    readonly maxWidth: number;
    /** Ink of the bold runs, and of the ones that fire when the card is lost. */
    readonly key: string;
    readonly loss: string;
  },
) => {
  const squeeze =
    lineWidth(line, o.size) > o.maxWidth
      ? ` textLength="${r(o.maxWidth)}" lengthAdjust="spacingAndGlyphs"`
      : "";
  const parts = line
    .map((w, i) => {
      const t = esc((i > 0 ? " " : "") + w.t);
      return w.bold
        ? `<tspan font-weight="${FACES.bold.weight}" fill="${w.loss ? o.loss : o.key}">${t}</tspan>`
        : t;
    })
    .join("");
  return `<text x="${r(o.x)}" y="${r(o.y)}" font-size="${r(o.size)}" font-weight="${FACES.text.weight}" fill="${o.fill}" text-anchor="middle"${squeeze}>${parts}</text>`;
};

/** Round to 2 decimals for compact output. */
export const r = (n: number) => Math.round(n * 100) / 100;
