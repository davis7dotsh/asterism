/**
 * Proof of every card in every state at the sizes the game draws: 72, 105, 140, 250 and 420px.
 * Fails if any text leaves its box, reaches a port, or moves between states. Writes one PNG per
 * width and state.
 * Usage: bun scripts/proof.ts [--check] [filter ...]   (`--check` skips the pictures)
 */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { CARD_LIST, type CardDef } from "@asterism/game";
import { paintedDataUris } from "../paint/urls.ts";
import { type CardSize, type CardState, renderCard } from "../src/index.ts";
import { launch } from "./browser.ts";
import { FONTS_READY, FONT_FACES } from "./fonts.ts";

const OUT = process.env.SHEET_OUT ?? join(import.meta.dirname, "..", "out");
const args = process.argv.slice(2);
const filters = args.filter((a) => !a.startsWith("--"));
const cards = CARD_LIST.filter(
  (c) => filters.length === 0 || filters.some((f) => c.id.includes(f) || c.type === f),
);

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

const painted = paintedDataUris();
const html = (list: ReadonlyArray<CardDef>, width: number, size: CardSize, state: CardState) =>
  `<style>${FONT_FACES}body{margin:0;background:#1c1f4c;width:${Math.min(1800, 24 + 12 * (width + 12))}px}main{padding:12px;display:flex;flex-wrap:wrap;gap:12px}</style><main>${list.map((c, i) => `<div data-id="${c.id}">${renderCard(c, { size, width, state, painted, uid: `p${i}` })}</div>`).join("")}</main>`;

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
      return { t: t.textContent, x: (b.x - at.x) * k, w: b.width * k, y: (b.y - at.y) * k, h: b.height * k, px, name: t.hasAttribute("paint-order") };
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
    readonly px: number;
    readonly name: boolean;
  }>;
}>;

const problems: string[] = [];
const browser = await launch();
await mkdir(join(OUT, "proof"), { recursive: true });
for (const [width, size] of VIEWS) {
  const tab = await browser.newPage({ deviceScaleFactor: width < 200 ? 2 : 1 });
  let plain: Measured = [];
  let least = { px: Infinity, id: "" };
  for (const [name, state] of Object.entries(STATES)) {
    await tab.setContent(html(cards, width, size, state));
    await tab.evaluate(FONTS_READY);
    await tab.evaluate(
      `Promise.all([...document.querySelectorAll("image")].map((el) => { const im = new Image(); im.src = el.getAttribute("href"); return im.decode().catch(() => undefined); }))`,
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
