/**
 * Contact sheet: renders cards at every size, state and look variant to PNGs in `out/`.
 * Usage: bun scripts/sheet.ts [filter ...]   (filters match card id or artId substrings)
 */
import { mkdir, readdir, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { CARD_LIST, type CardDef } from "@asterism/game";
import { chromium } from "playwright";
import {
  ART_IDS,
  type CardState,
  DEFAULT_LOOK,
  cardDimensions,
  LOOK_OPTIONS,
  type LookConfig,
  PAINTED,
  PALETTE,
  SUIT_COLORS,
  SYMBOL_NAMES,
  type RenderOptions,
  renderArt,
  renderCard as render,
  renderSymbol,
  schemeOf,
} from "../src/index.ts";
import { paintedDataUris } from "../paint/urls.ts";
import { MAJOR_SCHEME, SUIT_SCHEMES, type Scheme } from "../src/palette.ts";
import { TOOTH, toothDef } from "../src/paper.ts";
import { type Pen, circle, makePen } from "../src/pen.ts";

const OUT = process.env.SHEET_OUT ?? join(import.meta.dirname, "..", "out");
/** Cards are drawn with their painted art, inlined; `--drawn` shows the drawn fallback instead. */
const painted = process.argv.includes("--drawn") ? undefined : paintedDataUris();
const renderCard = (def: CardDef | null, o: RenderOptions = {}) =>
  render(def, painted ? { painted, ...o } : o);
const args = process.argv.slice(2);
/** `--play`: only the play-size sheets (fast, for iterating on the frame and its type). `--pencil`: only the primitives swatch. */
const playOnly = args.includes("--play");
const filters = args.filter((a) => !a.startsWith("--"));
const match = (c: CardDef) =>
  filters.length === 0 || filters.some((f) => c.id.includes(f) || c.artId.includes(f));
const cards = CARD_LIST.filter(match);

const page = (body: string, width = 1600) =>
  `<!doctype html><html><head><meta charset="utf-8"><style>
  body{margin:0;background:#050506;color:#bbb;font:12px/1.3 system-ui,sans-serif;width:${width}px}
  .wrap{padding:20px;display:flex;flex-wrap:wrap;gap:18px;align-items:flex-start}
  figure{margin:0;display:flex;flex-direction:column;gap:6px;align-items:center}
  figure svg{vertical-align:top}
  figcaption{color:#888;font-size:11px;max-width:340px;text-align:center}
  h2{margin:0;padding:16px 20px 0;font-size:15px;color:#ddd;font-weight:500}
  .mat{display:grid;grid-template-columns:repeat(5,72px);gap:6px;padding:10px;border:1px solid #333;border-radius:8px}
  .cell{width:72px;height:${cardDimensions("tiny").height}px;border:1px dashed #222;border-radius:8px}
  </style></head><body>${body}</body></html>`;

const fig = (svg: string, caption: string) =>
  `<figure>${svg}<figcaption>${caption}</figcaption></figure>`;

const STATES: ReadonlyArray<readonly [string, CardState]> = [
  ["reversed (table)", { reversed: true }],
  ["reversed (readable)", { reversed: true, reversedView: "readable" }],
  ["spent", { spent: true }],
  ["ward + 2 sigils", { ward: true, sigils: 2 }],
  ["selectable", { highlight: "selectable" }],
  ["selected", { highlight: "selected" }],
  ["dim", { highlight: "dim" }],
  ["focus", { focus: true }],
  ["face down", { face: "down" }],
  ["ward + selectable", { ward: true, highlight: "selectable" }],
  ["spent + dim", { spent: true, highlight: "dim" }],
  ["ward + spent", { ward: true, spent: true }],
  ["face down + ward", { face: "down", ward: true }],
];

const cardSheet = (c: CardDef) => {
  let body = `<h2>${c.name}${c.suit ? ` · ${c.suit}` : ""} · ports ${c.ports.join("") || "none"} · power ${c.power}</h2><div class="wrap">`;
  body += fig(renderCard(c, { size: "large" }), "large");
  body += fig(renderCard(c, { size: "medium" }), "medium");
  body += fig(renderCard(c, { size: "tiny" }), "tiny");
  if (c.type !== "greatWork")
    body += fig(
      renderCard(c, { size: "medium", state: { reversed: true, reversedView: "readable" } }),
      "medium, reversed readable",
    );
  body += `</div><h2>States, tiny and medium</h2><div class="wrap">`;
  for (const [label, s] of STATES) {
    if (c.type === "greatWork" && (s.reversed || s.face === "down")) continue;
    body += fig(renderCard(c, { size: "tiny", state: s }), label);
  }
  for (const [label, s] of STATES.slice(2, 8))
    body += fig(renderCard(c, { size: "medium", state: s }), label);
  body += `</div>`;
  return page(body, 1500);
};

const looksSheet = (c: CardDef) => {
  let body = `<h2>${c.name}: look variants (medium)</h2><div class="wrap">`;
  for (const aspect of LOOK_OPTIONS.aspect)
    for (const namePlacement of LOOK_OPTIONS.namePlacement)
      for (const suitStyle of LOOK_OPTIONS.suitStyle) {
        const look: Partial<LookConfig> = { aspect, namePlacement, suitStyle };
        body += fig(
          renderCard(c, { size: "medium", look }),
          `${aspect} / name ${namePlacement} / suit ${suitStyle}`,
        );
      }
  body += `</div><h2>Ports and pips</h2><div class="wrap">`;
  for (const portStyle of LOOK_OPTIONS.portStyle)
    for (const pipStyle of LOOK_OPTIONS.pipStyle)
      for (const size of ["medium", "tiny"] as const)
        body += fig(
          renderCard(c, { size, look: { portStyle, pipStyle } }),
          `${portStyle} / ${pipStyle} / ${size}`,
        );
  for (const aspect of LOOK_OPTIONS.aspect)
    body += fig(renderCard(c, { size: "tiny", look: { aspect } }), `${aspect} tiny`);
  body += `</div><h2>Poker states (medium)</h2><div class="wrap">`;
  const pokerStates: ReadonlyArray<readonly [string, CardState]> = [
    ["ward + 2 sigils", { ward: true, sigils: 2 }],
    ["spent + reversed (readable)", { spent: true, reversed: true, reversedView: "readable" }],
    ["reversed (table) + ward + sigils", { reversed: true, ward: true, sigils: 1 }],
    ["focus", { focus: true }],
  ];
  for (const [label, state] of pokerStates)
    body += fig(renderCard(c, { size: "medium", look: { aspect: "poker" }, state }), label);
  body += `</div>`;
  return page(body, 1500);
};

/** Two 5×3 mats as they would sit on one desktop screen: a fixed mix of suits, majors and states. */
const matSheet = () => {
  type Cell = readonly [string, CardState] | null;
  const left: ReadonlyArray<Cell> = [
    ["wick.ember", {}],
    ["dowsing-rod.tide", { highlight: "selectable" }],
    null,
    ["threshold.root", { face: "down" }],
    ["astrolabe", {}],
    ["hedge-charm.root", { focus: true }],
    null,
    ["shroud.veil", { reversed: true, ward: true, sigils: 2 }],
    ["tidecall.tide", {}],
    ["chalk-sigil.ember", { spent: true }],
    null,
    ["undertow.tide", { ward: true, sigils: 1 }],
    ["mirrorglass.veil", {}],
    ["lodestone.root", {}],
    null,
  ];
  const right: ReadonlyArray<Cell> = [
    ["dawnbell.veil", {}],
    ["ashfall.ember", { highlight: "dim" }],
    ["weathervane.tide", {}],
    null,
    ["nettle.root", { highlight: "selected" }],
    ["thousand-eyes", { spent: true, focus: true }],
    ["wick.veil", { reversed: true }],
    null,
    ["hollow-crown", {}],
    ["salt-saint", { face: "down" }],
    null,
    ["mirror-saint", { reversed: true, sigils: 3 }],
    ["pale-lantern", {}],
    ["tidemother", {}],
    ["comet-unbound", { ward: true }],
  ];
  const mat = (cells: ReadonlyArray<Cell>, cloth: string) => {
    const html = cells
      .map((cell) => {
        const def = cell ? CARD_LIST.find((c) => c.id === cell[0]) : undefined;
        return cell && def
          ? renderCard(def, { size: "tiny", state: cell[1] })
          : `<div class="cell"></div>`;
      })
      .join("");
    // Mats sit on jewel-toned cloths like the game table.
    return `<div class="mat" style="background:${cloth}">${html}</div>`;
  };
  const gw = (id: string) => {
    const def = CARD_LIST.find((c) => c.id === id);
    return def ? renderCard(def, { size: "tiny" }) : "";
  };
  return page(
    `<h2>Mats at tiny size</h2><div class="wrap">${gw("grand-orrery")}${mat(left, "#22205a")}${mat(right, "#4a1427")}${gw("moonwell")}</div>`,
    1500,
  );
};

const fullSheet = (list: ReadonlyArray<CardDef>, size: "medium" | "tiny") =>
  page(
    `<div class="wrap">${list.map((c) => fig(renderCard(c, { size }), c.id)).join("")}</div>`,
    1900,
  );

/** Widths the game really draws: medium on the mat and in hand, large on hover, tiny when zoomed out. */
const PLAY_WIDTHS = { tiny: [72, 90, 108], medium: [120, 150, 190], large: [420] } as const;

/** Short, typical and longest texts of each class, plus every kind of reversed effect. */
const PLAY_IDS = [
  "hedge-charm.root",
  "tidecall.tide",
  "wick.ember",
  "nettle.ember",
  "threshold.veil",
  "mirrorglass.veil",
  "shroud.veil",
  "tidecall.veil",
  "astrolabe",
  "mirror-saint",
  "sleeper-beneath",
  "comet-unbound",
  "grand-orrery",
  "moonwell",
];

const pad = (text: string, n: number) => {
  const filler = " Then draw a card and put a sigil on one of your cards, twice over.";
  let out = text;
  while (out.length < n) out += filler;
  return out.slice(0, n - 1).trimEnd() + ".";
};

/** Stand-ins at the text limits (60 + 60 lesser, 140 major, 120 Great Work), to prove the worst case fits. */
const limitCards = () => {
  const by = (id: string) => CARD_LIST.find((c) => c.id === id);
  const lesser = by("shroud.veil");
  const major = by("hollow-crown");
  const gw = by("moonwell");
  return [
    lesser && {
      ...lesser,
      text: pad("2nd+ on the path: flip an enemy card face down, then ward it.", 60),
      reversedText: pad("Flip one of your lesser cards face up, then draw two cards.", 60),
    },
    major && { ...major, text: pad(major.text, 140) },
    gw && { ...gw, text: pad(gw.text, 120) },
  ].filter((c) => c !== undefined);
};

const playSheets = (list: ReadonlyArray<CardDef>) => {
  const out: Array<readonly [string, string]> = [];
  const add = (file: string, title: string, cells: ReadonlyArray<string>) =>
    out.push([file, page(`<h2>${title}</h2><div class="wrap">${cells.join("")}</div>`, 1440)]);
  const faces = list.filter((c) => c.type !== "greatWork");
  for (const width of PLAY_WIDTHS.medium)
    add(
      `medium-${width}`,
      `medium at ${width}px`,
      list.map((c) => fig(renderCard(c, { size: "medium", width }), c.id)),
    );
  add(
    "medium-150-reversed",
    "medium at 150px, reversed: readable, then effect-only",
    list
      .filter((c) => c.reversedText !== undefined)
      .flatMap((c) =>
        (["readable", "effect"] as const).map((reversedView) =>
          fig(
            renderCard(c, { size: "medium", width: 150, state: { reversed: true, reversedView } }),
            `${c.id} (${reversedView})`,
          ),
        ),
      ),
  );
  for (const aspect of LOOK_OPTIONS.aspect)
    for (const namePlacement of LOOK_OPTIONS.namePlacement)
      for (const suitStyle of LOOK_OPTIONS.suitStyle) {
        if (
          aspect === DEFAULT_LOOK.aspect &&
          namePlacement === DEFAULT_LOOK.namePlacement &&
          suitStyle === DEFAULT_LOOK.suitStyle
        )
          continue;
        const look = { aspect, namePlacement, suitStyle };
        add(
          `look-${aspect}-${namePlacement}-${suitStyle}`,
          `medium at 150px: ${aspect} / name ${namePlacement} / suit ${suitStyle}`,
          faces.map((c) => fig(renderCard(c, { size: "medium", width: 150, look }), c.id)),
        );
      }
  add(
    "tiny",
    `tiny at ${PLAY_WIDTHS.tiny.join(", ")}px, then medium at 120px`,
    list.map((c) =>
      fig(
        PLAY_WIDTHS.tiny.map((width) => renderCard(c, { size: "tiny", width })).join(" ") +
          " " +
          renderCard(c, { size: "medium", width: 120 }),
        c.id,
      ),
    ),
  );
  for (const width of PLAY_WIDTHS.large)
    add(
      `large-${width}`,
      `large at ${width}px`,
      list.map((c) =>
        fig(
          renderCard(c, {
            size: "large",
            width,
            ...(c.reversedText !== undefined && c.id.endsWith("veil")
              ? { state: { reversed: true, reversedView: "readable" as const } }
              : {}),
          }),
          c.id,
        ),
      ),
    );
  return out;
};

/** The sizes a painting is really seen at: on the mat (107, 140), in hand (250), on hover (420), zoomed out (72). */
const PAINTED_WIDTHS = [107, 140, 250] as const;
const paintedSheet = (c: CardDef) =>
  page(
    `<h2>${c.id}: tiny at 72px, medium at ${PAINTED_WIDTHS.join(", ")}px, large at 420px</h2><div class="wrap" style="align-items:flex-end;flex-wrap:nowrap">${[
      renderCard(c, { size: "tiny", width: 72 }),
      ...PAINTED_WIDTHS.map((width) => renderCard(c, { size: "medium", width })),
      renderCard(c, { size: "large", width: 420 }),
    ].join("")}</div>`,
    1100,
  );
/** Every painted card side by side at one mat width. */
const paintedRow = (list: ReadonlyArray<CardDef>, width: number) =>
  page(
    `<h2>Painted cards at ${width}px</h2><div class="wrap">${list.map((c) => renderCard(c, { size: "medium", width })).join("")}</div>`,
    Math.min(1400, 40 + 9 * (width + 18)),
  );

/**
 * Painted art is an image inside the SVG, decoded off the main thread: wait until every one is
 * ready, or a screenshot catches empty windows. Runs in the page.
 */
const IMAGES_READY = `Promise.all([...document.querySelectorAll("image")].map((el) => {
  const im = new Image();
  im.src = el.getAttribute("href");
  return im.decode().catch(() => undefined);
})).then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))`;

const symbolSheet = () => {
  let body = `<h2>Symbols</h2><div class="wrap">`;
  for (const n of SYMBOL_NAMES)
    body += fig(renderSymbol(n, { size: 48 }) + renderSymbol(n, { size: 16 }), n);
  for (const [s, col] of Object.entries(SUIT_COLORS))
    body += fig(renderSymbol(s as "ember", { size: 48, color: col }), s);
  body += fig(renderSymbol("major", { size: 48, color: PALETTE.gold }), "major");
  body += fig(
    renderCard(null, { size: "large" }) +
      renderCard(null, { size: "medium" }) +
      renderCard(null, { size: "tiny" }),
    "card back",
  );
  body += `</div>`;
  return page(body, 1500);
};

const artSheet = (ids: ReadonlyArray<string>) =>
  page(
    `<div class="wrap">${ids
      .map((id) => {
        const c = CARD_LIST.find((x) => x.artId === id);
        const scheme = c ? schemeOf(c) : undefined;
        const o = scheme ? { scheme } : {};
        return fig(
          renderArt(id, { ...o, size: "large", width: 240 }) +
            renderArt(id, { ...o, size: "tiny", width: 60 }),
          id,
        );
      })
      .join("")}</div>`,
    1900,
  );

/** One labelled swatch per pencil primitive, at large and at play size: the guide's picture. */
const pencilSheet = () => {
  const blob = "M8 40C8 16 30 6 52 10C74 14 88 30 84 50C80 70 58 78 36 74C18 71 8 60 8 40Z";
  const wave = "M4 44C16 30 28 30 40 42C52 54 64 52 88 34V78H4Z";
  const swatches: ReadonlyArray<readonly [string, (p: Pen) => string]> = [
    ["pencil pressure 0.25", (p) => p.pencil(blob, { pressure: 0.25 })],
    ["pressure 0.6", (p) => p.pencil(blob, { pressure: 0.6 })],
    ["pressure 1 (burnished)", (p) => p.pencil(blob, { pressure: 1 })],
    ["angle 5", (p) => p.pencil(blob, { angle: 5 })],
    ["over: light", (p) => p.pencil(blob, { pressure: 0.8, over: p.light })],
    [
      "over: dark, own angle",
      (p) => p.pencil(blob, { over: { color: "#0B0910", pressure: 0.5, angle: 20 } }),
    ],
    [
      "fade from/to",
      (p) =>
        p.dark(blob) + p.pencil(blob, { pressure: 0.9, fade: { from: [10, 40], to: [80, 40] } }),
    ],
    [
      "fade at/r",
      (p) => p.dark(blob) + p.pencil(blob, { pressure: 0.9, fade: { at: [34, 30], r: 46 } }),
    ],
    ["fade top", (p) => p.dark(wave) + p.pencil(wave, { angle: 3, fade: { top: 26 } })],
    [
      "fade rim",
      (p) =>
        p.pencil(blob, { color: p.light, pressure: 1 }) +
        p.pencil(blob, { pressure: 0.8, fade: { rim: 14 } }),
    ],
    ["within", (p) => p.dark(blob) + p.pencil("M40 0H92V84H40Z", { within: blob }) + p.k(blob)],
    ["scumble", (p) => p.scumble(46, 42, 40, 30, { pressure: 0.5 })],
    ["glow", (p) => p.glow(46, 42, 38, 0.6) + p.lfill(circle(46, 42, 7))],
    [
      "shade",
      (p) =>
        p.afill(blob, 0.6) +
        p.shade(blob, undefined, { angle: 35, fade: { from: [84, 70], to: [30, 20] } }),
    ],
    [
      "k m f",
      (p) =>
        p.k("M8 18C30 6 60 30 86 14") +
        p.m("M8 42C30 30 60 54 86 38") +
        p.f("M8 66C30 54 60 78 86 62"),
    ],
    [
      "line: restate, taper, dash",
      (p) =>
        p.line("M8 18C30 6 60 30 86 14", { color: p.accent, restate: true }) +
        p.line("M8 42C30 30 60 54 86 38", { color: p.light, weight: 3, taper: "end" }) +
        p.line("M8 66C30 54 60 78 86 62", { dash: "2 3" }),
    ],
    [
      "ablend + dark",
      (p) =>
        p.dark(blob) + p.ablend("M8 40C8 16 30 6 52 10L36 74C18 71 8 60 8 40Z", 0.45) + p.k(blob),
    ],
  ];
  const swatch = (draw: (p: Pen) => string, s: Scheme, size: "large" | "medium", i: number) => {
    const uid = `sw${size}${i}${s.pattern}`;
    const pen = makePen(size, s, uid, "swatch");
    const body = draw(pen);
    const px = size === "large" ? 196 : 92;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 92 84" width="${px}" height="${Math.round((px * 84) / 92)}"><defs>${toothDef(`${uid}-tooth`, size === "large")}${pen.defs()}</defs><rect width="92" height="84" fill="${s.sky[1]}"/><g fill="none">${body}</g><rect width="92" height="84" fill="url(#${uid}-tooth)" ${TOOTH}/></svg>`;
  };
  const row = (s: Scheme) =>
    swatches
      .map(([label, draw], i) =>
        fig(swatch(draw, s, "large", i) + swatch(draw, s, "medium", i), label),
      )
      .join("");
  return page(
    `<h2>Pencil primitives, at large and at play size</h2><div class="wrap">${row(SUIT_SCHEMES.ember)}</div><div class="wrap">${row(SUIT_SCHEMES.tide)}</div><div class="wrap">${row(MAJOR_SCHEME)}</div>`,
    1900,
  );
};

/** Prefer Playwright's own browser; fall back to any cached Chromium build. */
const launch = async () => {
  try {
    return await chromium.launch();
  } catch {
    const base = join(homedir(), ".cache", "ms-playwright");
    const dirs = (await readdir(base))
      .filter((d) => /^chromium-\d+$/.test(d))
      .sort()
      .reverse();
    for (const d of dirs) {
      try {
        return await chromium.launch({ executablePath: join(base, d, "chrome-linux64", "chrome") });
      } catch {
        // try the next one
      }
    }
    throw new Error("No Chromium found. Run: bunx playwright install chromium");
  }
};

const main = async () => {
  if (args.includes("--pencil")) {
    // Only the primitives swatch: quick, for work on the pen itself.
    await mkdir(OUT, { recursive: true });
    const browser = await launch();
    const tab = await browser.newPage();
    await tab.setContent(pencilSheet());
    await tab.screenshot({ path: join(OUT, "pencil.png"), fullPage: true });
    await browser.close();
    console.log(`wrote pencil.png to ${OUT}`);
    return;
  }
  if (args.includes("--painted")) {
    // Only the painted cards at their real sizes: quick, for work on references and the painter.
    await mkdir(join(OUT, "painted"), { recursive: true });
    const browser = await launch();
    const list = cards.filter((c) => PAINTED[`${c.artId}.${schemeOf(c).pattern}`]);
    for (const scale of [1, 2]) {
      const ctx = await browser.newContext({ deviceScaleFactor: scale });
      const tab = await ctx.newPage();
      const at = scale === 1 ? "" : "@2x";
      const shot = async (html: string, file: string) => {
        await tab.setContent(html);
        await tab.evaluate(IMAGES_READY);
        await tab.screenshot({ path: join(OUT, "painted", file), fullPage: true });
      };
      for (const c of list) await shot(paintedSheet(c), `${c.id}${at}.png`);
      for (const width of [107, 140]) await shot(paintedRow(list, width), `all-${width}${at}.png`);
      await ctx.close();
    }
    await browser.close();
    console.log(`wrote painted/ (${list.length} cards) to ${OUT}`);
    return;
  }
  if (filters.length === 0 && !playOnly) await rm(OUT, { recursive: true, force: true });
  await mkdir(join(OUT, "cards"), { recursive: true });
  await mkdir(join(OUT, "looks"), { recursive: true });
  await mkdir(join(OUT, "play"), { recursive: true });
  const browser = await launch();
  const ctx = await browser.newContext({ deviceScaleFactor: 1 });
  const tab = await ctx.newPage();
  const shot = async (html: string, file: string) => {
    // Inlined images are base64, which spells "NaN" by chance: look outside them.
    if (html.replace(/data:image\/[^"]+/g, "").includes("NaN"))
      console.warn(`NaN in SVG for ${file}`);
    await tab.setContent(html);
    // Overflow check: every text box must sit inside its card.
    // Runs in the page; a string keeps DOM types out of this Node script.
    const bad: unknown = await tab.evaluate(`(() => {
      const out = [];
      for (const svg of document.querySelectorAll("svg")) {
        const vb = svg.viewBox.baseVal;
        if (!vb || vb.width === 0) continue;
        for (const t of svg.querySelectorAll("text")) {
          const b = t.getBBox();
          if (b.x < 2 || b.y < 2 || b.x + b.width > vb.width - 2 || b.y + b.height > vb.height - 2) out.push(t.textContent);
        }
      }
      return out;
    })()`);
    if (Array.isArray(bad) && bad.length > 0)
      console.warn(`overflow in ${file}: ${bad.slice(0, 4).join(" | ")}`);
    await tab.evaluate(IMAGES_READY);
    await tab.screenshot({ path: join(OUT, file), fullPage: true });
  };
  // Play sizes, at device pixel ratio 1 and 2: what is actually on screen in a game.
  const picked =
    filters.length === 0 ? PLAY_IDS.flatMap((id) => cards.filter((c) => c.id === id)) : cards;
  const retina = await browser.newContext({ deviceScaleFactor: 2 });
  const tab2 = await retina.newPage();
  for (const [name, html] of playSheets([...picked, ...limitCards()])) {
    await shot(html, `play/${name}.png`);
    await tab2.setContent(html);
    await tab2.evaluate(IMAGES_READY);
    await tab2.screenshot({ path: join(OUT, `play/${name}@2x.png`), fullPage: true });
  }
  await retina.close();
  if (playOnly) {
    await browser.close();
    console.log(`wrote play sheets to ${OUT}`);
    return;
  }
  for (const c of cards) {
    await shot(cardSheet(c), `cards/${c.id}.png`);
    await shot(looksSheet(c), `looks/${c.id}.png`);
  }
  await shot(matSheet(), "mats.png");
  await shot(symbolSheet(), "symbols.png");
  await shot(pencilSheet(), "pencil.png");
  // Quick strip: each matched card at large and tiny, one variant per art piece.
  const seen = new Set<string>();
  const strip = cards.filter((c) => !seen.has(c.artId) && seen.add(c.artId));
  await shot(
    page(
      `<div class="wrap">${strip.map((c) => fig(renderCard(c, { size: "large", width: 240 }) + renderCard(c, { size: "tiny" }) + renderCard(c, { size: "medium", look: { aspect: "poker" }, width: 140 }), c.id)).join("")}</div>`,
      1900,
    ),
    "strip.png",
  );
  await shot(artSheet(ART_IDS.filter((id) => cards.some((c) => c.artId === id))), "art.png");
  if (filters.length === 0) {
    await shot(fullSheet(CARD_LIST, "medium"), "all-medium.png");
    await shot(fullSheet(CARD_LIST, "tiny"), "all-tiny.png");
  }
  await browser.close();
  console.log(`wrote ${cards.length} card sheets to ${OUT}`);
  // SVG size per matched card: the budget is about 2.5 times the pre-pencil size at medium.
  if (filters.length > 0)
    for (const c of cards)
      console.log(
        `${c.id}: ` +
          (["tiny", "medium", "large"] as const)
            .map((size) => `${size} ${(renderCard(c, { size }).length / 1024).toFixed(1)} KB`)
            .join(", "),
      );
};

await main();
