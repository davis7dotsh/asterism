// The Design Lab quotes the designer back to themselves: every quote must sit at its stamp,
// from the named speaker, word for word. "…" marks a cut; a quote that stops mid-sentence
// must end with one. A wrong stamp or a quiet edit is otherwise invisible.
import { describe, expect, test } from "vite-plus/test";
// The transcript is kept out of the repository: without it these checks are skipped.
const transcript = Object.values(
  import.meta.glob<string>("../../../../../docs/transcript.md", {
    eager: true,
    query: "?raw",
    import: "default",
  }),
)[0];
import { QUESTIONS } from "./questions.ts";

const lines = (transcript ?? "").split("\n").flatMap((l) => {
  const m = /^\[(\d\d:\d\d)\] Speaker (\d): (.*)$/.exec(l);
  return m ? [{ at: m[1]!, who: m[2] === "2" ? "Jamie" : "Ben", text: m[3]! }] : [];
});

const flat = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ");

/** The speaker's words from line `i` on, across the other speaker's interjections. */
const run = (i: number) =>
  flat(
    lines
      .slice(i, i + 8)
      .filter((l) => l.who === lines[i]!.who)
      .map((l) => l.text)
      .join(" "),
  );

/** Each "…"-separated piece in order from line `i` (the first on that line), no unmarked cut at the end. */
const verbatim = (quote: string, i: number) => {
  const text = run(i);
  const head = flat(lines[i]!.text).length;
  const pieces = quote
    .split("…")
    .map((p) => flat(p).replace(/^[\s,.;:!?—-]+|[\s,.;:!?—-]+$/g, ""))
    .filter(Boolean);
  let from = 0;
  for (const [n, p] of pieces.entries()) {
    const at = text.indexOf(p, from);
    if (at < 0) return "not word for word";
    if (n === 0 && at >= head) return "starts on a later line";
    from = at + p.length;
  }
  const next = text.slice(from).trimStart();
  const continues = /^[a-z0-9']/.test(next) || (next.startsWith(",") && !quote.endsWith(","));
  return continues && !quote.trimEnd().endsWith("…") ? "cut mid-sentence without …" : null;
};

const QUOTES = QUESTIONS.flatMap((q) =>
  q.said.filter((s) => s.who !== "Brief").map((s) => ({ q: q.id, ...s })),
);

describe.skipIf(transcript === undefined)("Design Lab quotes", () => {
  test.each(QUOTES)("$q $at $who", (s) => {
    const at = lines.flatMap((l, i) => (l.at === s.at && l.who === s.who ? [i] : []));
    const problems = at.map((i) => verbatim(s.text, i));
    expect(at.length, `no ${s.who} line at ${s.at}`).toBeGreaterThan(0);
    expect(
      problems.some((p) => p === null),
      `${s.text}: ${problems.join(", ")}`,
    ).toBe(true);
  });
});
