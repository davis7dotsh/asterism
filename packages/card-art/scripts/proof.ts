/**
 * Proof of every card in every state at the sizes the game draws: 72, 105, 140, 250 and 420px.
 * Fails if any text leaves its box, reaches a port, or moves between states. Writes one PNG per
 * width and state.
 * Usage: bun scripts/proof.ts [--check] [--width=105,140] [--state=spent] [filter ...]
 * `--check` skips the pictures. The widths are independent: run them side by side.
 */
import { mkdir } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CARD_LIST, type CardDef } from "@asterism/game";
import { paintedFileUrls } from "../paint/urls.ts";
import { type CardSize, type CardState, type PaintedResolver, renderCard } from "../src/index.ts";
import { launch } from "./browser.ts";
import { FONTS_READY, FONT_FACES } from "./fonts.ts";

const OUT = process.env.SHEET_OUT ?? join(import.meta.dirname, "..", "out");
const args = process.argv.slice(2);
const filters = args.filter((a) => !a.startsWith("--"));
const cards = CARD_LIST.filter(
  (c) => filters.length === 0 || filters.some((f) => c.id.includes(f) || c.type === f),
);

const only = (flag: string) =>
  args
    .find((a) => a.startsWith(`--${flag}=`))
    ?.split("=")[1]
    ?.split(",");
const [widths, states] = [only("width"), only("state")];

const VIEWS: ReadonlyArray<readonly [number, CardSize]> = [
  [72, "tiny"],
  [105, "medium"],
  [140, "medium"],
  [250, "large"],
  [420, "large"],
];
const STATES: Readonly<Record<string, CardState>> = {
  plain: {},
  spent: { spent: true },
  warded: { ward: true, sigils: 2 },
  reversed: { reversed: true },
  readable: { reversed: true, reversedView: "readable" },
  all: { reversed: true, reversedView: "readable", spent: true, ward: true, sigils: 12 },
  dim: { highlight: "dim" },
  down: { face: "down", ward: true },
};

// Served by the test page itself: inlined, a hundred paintings make a page of tens of megabytes.
const HOST = "http://painted.test/";
const files = paintedFileUrls();
const DIR = join(import.meta.dirname, "..", "painted");
const painted: PaintedResolver = (name, variant) => {
  const url = files(name, variant);
  return url && HOST + basename(fileURLToPath(url));
};
/** Paintings decode in step with the paint here, or a screenshot catches empty windows. */
const html = (list: ReadonlyArray<CardDef>, width: number, size: CardSize, state: CardState) =>
  `<style>${FONT_FACES}body{margin:0;background:#1c1f4c;width:${Math.min(1800, 24 + 12 * (width + 12))}px}main{padding:12px;display:flex;flex-wrap:wrap;gap:12px}</style><main>${list.map((c, i) => `<div data-id="${c.id}">${renderCard(c, { size, width, state, painted, uid: `p${i}` }).replaceAll('decoding="async"', 'decoding="sync"')}</div>`).join("")}</main>`;

/**
 * Runs in the page: each card's texts as drawn (measured with the real fonts), in card units.
 * Text inside a turned group is measured where the turn puts it.
 */
const MEASURE = `[...document.querySelectorAll("[data-id]")].map((el) => {
  const svg = el.querySelector("svg");
  const at = svg.getBoundingClientRect();
  const k = svg.viewBox.baseVal.width / at.width;
  return {
    id: el.dataset.id,
    size: [at.width, at.height],
    texts: [...svg.querySelectorAll("text")].map((t) => {
      const b = t.getBoundingClientRect();
      const px = parseFloat(t.getAttribute("font-size")) / k;
      return { t: t.textContent, x: (b.x - at.x) * k, w: b.width * k, y: (b.y - at.y) * k, h: b.height * k, base: Number(t.getAttribute("y")), px, name: t.hasAttribute("paint-order") };
    }),
  };
})`;
type Measured = ReadonlyArray<{
  readonly id: string;
  readonly size: readonly [number, number];
  readonly texts: ReadonlyArray<{
    readonly t: string;
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
    readonly base: number;
    readonly px: number;
    readonly name: boolean;
  }>;
}>;

/** Port centres on an upright 200 by 300 card, and the radius of a socket with its dark halo. */
const PORT = { N: [100, 0], E: [200, 150], S: [100, 300], W: [0, 150] } as const;
const PORT_R = 17;
/** How far a line's letters (baseline to x-height) reach into one of the card's ports. */
const intoPort = (t: Measured[number]["texts"][number], card: CardDef, width: number) => {
  const em = (t.px * 200) / width;
  return Math.max(
    0,
    ...card.ports.map((p) => {
      const [px, py] = PORT[p];
      const dx = Math.max(t.x - px, 0, px - t.x - t.w);
      const dy = Math.max(t.base - em * 0.5 - py, 0, py - t.base);
      return PORT_R - Math.hypot(dx, dy);
    }),
  );
};

const problems: string[] = [];
const browser = await launch();
await mkdir(join(OUT, "proof"), { recursive: true });
for (const [width, size] of VIEWS) {
  if (widths && !widths.includes(String(width))) continue;
  const tab = await browser.newPage({ deviceScaleFactor: width < 200 ? 2 : 1 });
  await tab.route(`${HOST}**`, (route) =>
    route.fulfill({
      path: join(DIR, basename(new URL(route.request().url()).pathname)),
      headers: { "cache-control": "max-age=600" },
    }),
  );
  let plain: Measured = [];
  let least = { px: Infinity, id: "" };
  for (const [name, state] of Object.entries(STATES)) {
    if (states && name !== "plain" && !states.includes(name)) continue;
    await tab.setContent(html(cards, width, size, state));
    await tab.evaluate(FONTS_READY);
    await tab.waitForLoadState("networkidle");
    await tab.evaluate(
      `new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))`,
    );
    const seen = (await tab.evaluate(MEASURE)) as Measured;
    if (name === "plain") plain = seen;
    for (const [i, card] of seen.entries()) {
      const where = `${card.id} at ${width} ${name}`;
      const first = plain[i]!;
      if (card.size.join() !== first.size.join()) problems.push(`${where}: size changed`);
      const texts = card.texts.filter((t) => !/^\d+$/.test(t.t));
      for (const [k, t] of texts.entries()) {
        const edge = t.name ? 7 : size === "large" ? 17 : 13;
        if (t.x < edge || t.x + t.w > 200 - edge)
          problems.push(`${where}: "${t.t}" spans ${t.x.toFixed(1)} to ${(t.x + t.w).toFixed(1)}`);
        const deep = name === "plain" ? intoPort(t, cards[i]!, width) : 0;
        if (deep > 0.5) problems.push(`${where}: "${t.t}" is ${deep.toFixed(1)} into a port`);
        const was = first.texts[k];
        // Turned cards are measured turned: only their size and count can be compared.
        const same =
          name === "reversed" ||
          (was && Math.abs(was.x - t.x) < 0.2 && Math.abs(was.y - t.y) < 0.2);
        if (!was || !same || Math.abs(was.w - t.w) > 0.2 || was.px !== t.px)
          problems.push(`${where}: "${t.t}" moved`);
        if (!t.name && name === "plain" && t.px < least.px) least = { px: t.px, id: card.id };
      }
    }
    if (!args.includes("--check"))
      await tab.screenshot({ path: join(OUT, "proof", `${width}-${name}.png`), fullPage: true });
  }
  await tab.close();
  if (size !== "tiny")
    console.log(`${width}px: smallest effect text ${least.px.toFixed(2)}px (${least.id})`);
}
await browser.close();
for (const p of problems.slice(0, 40)) console.log(p);
console.log(`${cards.length} cards, ${problems.length} problems`);
if (problems.length > 0) process.exitCode = 1;
