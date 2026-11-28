/**
 * Film a real two-browser room game for a demo video: the host's browser is captured frame by
 * frame (CDP screencast at 1920×1080) while it plays at a human pace with a visible
 * cursor; the guest plays off camera. Writes JPEG frames, their timestamps and an event log.
 *   FILM_OUT=<dir> bun scripts/film.ts <base-url> [game|library] [--deck=...] [--vs=...]
 * Moves are picked by the heuristic bot through the test hook, like duel.ts.
 */
import { appendFileSync, mkdirSync, writeFile, writeFileSync } from "node:fs";
import type { BrowserContext, Page } from "playwright";
import { launch } from "./browser.ts";

const [base = "http://localhost:5281", mode = "game"] = process.argv
  .slice(2)
  .filter((a) => !a.startsWith("--"));
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const out = process.env.FILM_OUT ?? "film";
const [W, H] = [1920, 1080];
mkdirSync(`${out}/frames`, { recursive: true });
writeFileSync(`${out}/frames.jsonl`, "");
writeFileSync(`${out}/events.jsonl`, "");

const note = (kind: string, detail: unknown = null) =>
  appendFileSync(
    `${out}/events.jsonl`,
    `${JSON.stringify({ t: Date.now() / 1000, kind, detail })}\n`,
  );
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Capture every painted frame of a page with its wall-clock time. */
const capture = async (ctx: BrowserContext, page: Page) => {
  const cdp = await ctx.newCDPSession(page);
  let n = 0;
  cdp.on("Page.screencastFrame", (f) => {
    const i = n++;
    writeFile(
      `${out}/frames/${String(i).padStart(6, "0")}.jpg`,
      Buffer.from(f.data, "base64"),
      () => {},
    );
    appendFileSync(`${out}/frames.jsonl`, `${JSON.stringify({ i, t: f.metadata.timestamp })}\n`);
    void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", {
    format: "jpeg",
    quality: 90,
    maxWidth: W,
    maxHeight: H,
    everyNthFrame: 1,
  });
  return async () => {
    await cdp.send("Page.stopScreencast").catch(() => {});
    await sleep(500);
    return n;
  };
};

/** A drawn pointer, since headless capture has no cursor. */
const cursor = () => {
  const add = () => {
    const el = document.createElement("div");
    el.id = "film-cursor";
    el.innerHTML = `<svg width="38" height="38" viewBox="0 0 26 26"><path d="M4 2 L4 21 L9.5 16 L13 24 L16.5 22.5 L13 15 L20.5 15 Z" fill="#fff8e6" stroke="#1a1030" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
    el.style.cssText =
      "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;will-change:transform;transform:translate(-100px,-100px);filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))";
    document.documentElement.append(el);
    addEventListener(
      "mousemove",
      (e) => (el.style.transform = `translate(${e.clientX - 4}px,${e.clientY - 2}px)`),
      true,
    );
  };
  if (document.body) add();
  else addEventListener("DOMContentLoaded", add);
};

const pos = { x: W * 0.6, y: H * 0.5 };
/** Move the pointer like a hand would: eased, about 60 moves a second. */
const glide = async (page: Page, x: number, y: number, ms = 480) => {
  const from = { ...pos };
  const steps = Math.max(2, Math.round(ms / 16));
  const start = Date.now();
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
    await page.mouse.move(from.x + (x - from.x) * e, from.y + (y - from.y) * e);
    const due = start + (ms * i) / steps;
    if (due > Date.now()) await sleep(due - Date.now());
  }
  pos.x = x;
  pos.y = y;
};
const centre = async (page: Page, sel: string) => {
  const b = await page.locator(sel).first().boundingBox();
  return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null;
};
const point = async (page: Page, sel: string, ms?: number) => {
  const c = await centre(page, sel);
  if (c) await glide(page, c.x, c.y, ms);
  return !!c;
};
const press = async (page: Page, sel: string, hold = 180) => {
  if (!(await point(page, sel))) return;
  await sleep(hold);
  await page.mouse.down();
  await sleep(70);
  await page.mouse.up();
};

type Act =
  | { type: "play"; card: string; cell: { x: number; y: number }; placement: string; mat?: 0 | 1 }
  | { type: "flip"; card: string; reversed: boolean }
  | { type: "invoke"; path: string[] }
  | { type: "pickCard"; card: string }
  | { type: "pickCell"; cell: { x: number; y: number } }
  | { type: "skip" }
  | { type: "endTurn" };
type Probe = {
  ready: boolean;
  version: number;
  winner: unknown;
  seat: number;
  active: number;
  animating: boolean;
  prompt: { type: string; mat?: number } | null;
  hint: Act | null;
  turn: number;
};

const probe = (page: Page) =>
  page.evaluate((): Probe => {
    const a = Reflect.get(window, "__asterism") as
      | {
          table: {
            shown: {
              winner: unknown;
              turn: number;
              active: number;
              prompt: Probe["prompt"];
            } | null;
            animating: boolean;
            seat: number | null;
            legal: unknown[];
          };
          hint: () => unknown;
        }
      | undefined;
    const t = a?.table;
    const room = t ? Reflect.get(Reflect.get(t, "session") ?? {}, "state") : null;
    const version = typeof room === "object" && room ? Number(Reflect.get(room, "version")) : -1;
    return {
      ready: !!t?.shown,
      version,
      winner: t?.shown?.winner ?? null,
      seat: t?.seat ?? -1,
      active: t?.shown?.active ?? -1,
      animating: t?.animating ?? false,
      prompt: t?.shown?.prompt ?? null,
      hint: t?.shown && t.legal.length ? (a!.hint() as Act) : null,
      turn: t?.shown?.turn ?? 0,
    };
  });

const settled = async (page: Page, version: number) => {
  const ok = await page
    .waitForFunction(
      (v) => {
        const t = Reflect.get(Reflect.get(window, "__asterism") ?? {}, "table");
        const st = t ? Reflect.get(Reflect.get(t, "session") ?? {}, "state") : null;
        return !!st && Number(Reflect.get(st, "version")) !== v;
      },
      version,
      { timeout: 5000 },
    )
    .then(() => true)
    .catch(() => false);
  return ok;
};
const calm = (page: Page) =>
  page
    .waitForFunction(
      () =>
        !(Reflect.get(window, "__asterism") as { table?: { animating: boolean } })?.table
          ?.animating,
      null,
      { timeout: 15000 },
    )
    .catch(() => {});

/** The visible part of a fanned hand card. */
const handAim = (page: Page, id: string) =>
  page.evaluate((id) => {
    const els = [...document.querySelectorAll<HTMLElement>("[data-hand]")];
    const i = els.findIndex((e) => e.dataset.hand === id);
    if (i < 0) return null;
    const r = els[i]!.getBoundingClientRect();
    const next = els[i + 1]?.getBoundingClientRect();
    const right = next ? Math.min(r.right, next.left) : r.right;
    const x = next ? (r.left + right) / 2 : (r.left + r.right) / 2;
    const y = Math.min(r.top + r.height * (next ? 0.5 : 0.3), (r.top + innerHeight) / 2);
    return { x, y };
  }, id);

const cardSel = (id: string) => `[data-card="${id}"]`;
const spotSel = (mat: number, x: number, y: number) => `.cell[data-spot="${mat},${x},${y}"]`;

/** The hero's move, performed slowly enough to follow. */
const act = async (page: Page, s: Probe, drag: boolean) => {
  const a = s.hint!;
  switch (a.type) {
    case "play": {
      const at = await handAim(page, a.card);
      if (!at) return;
      await glide(page, at.x, at.y, 520);
      await sleep(900);
      const cell = await centre(page, spotSel(a.mat ?? s.seat, a.cell.x, a.cell.y));
      if (!cell) return;
      if (drag) {
        await page.mouse.down();
        await glide(page, at.x, at.y - 70, 160);
        if (a.placement === "reversed") await page.keyboard.press("r");
        if (a.placement === "down") await page.keyboard.press("f");
        await glide(page, cell.x, cell.y, 620);
        await sleep(260);
        await page.mouse.up();
      } else {
        await page.mouse.click(at.x, at.y);
        if (a.placement === "reversed") await page.keyboard.press("r");
        if (a.placement === "down") await page.keyboard.press("f");
        await glide(page, cell.x, cell.y, 620);
        await sleep(260);
        await page.mouse.click(cell.x, cell.y);
      }
      return;
    }
    case "flip":
      await press(page, cardSel(a.card));
      await sleep(350);
      if (a.reversed) await page.keyboard.press("r");
      await sleep(250);
      return page.keyboard.press("Enter");
    case "invoke":
      for (const id of a.path) {
        await press(page, cardSel(id), 120);
        await sleep(260);
      }
      await sleep(700);
      return page.keyboard.press("Enter");
    case "pickCard":
      if (s.prompt?.type === "chooseDeckCard") {
        await sleep(900);
        return press(page, ".choice-card", 500);
      }
      return press(page, cardSel(a.card), 300);
    case "pickCell":
      return press(page, spotSel(s.prompt?.mat ?? s.seat, a.cell.x, a.cell.y), 300);
    case "skip":
      return page.getByRole("button", { name: "Skip" }).first().click();
    case "endTurn":
      await sleep(500);
      return page.keyboard.press("e");
  }
};

/** The guest's move, quick and off camera. */
const reply = async (page: Page, s: Probe) => {
  const a = s.hint!;
  const card = (id: string) => page.locator(cardSel(id));
  const spot = (mat: number, x: number, y: number) => page.locator(spotSel(mat, x, y));
  switch (a.type) {
    case "play": {
      const at = await handAim(page, a.card);
      if (!at) return;
      await page.mouse.click(at.x, at.y);
      if (a.placement === "reversed") await page.keyboard.press("r");
      if (a.placement === "down") await page.keyboard.press("f");
      const t = spot(a.mat ?? s.seat, a.cell.x, a.cell.y);
      await t.hover({ force: true });
      return t.click({ force: true });
    }
    case "flip":
      await card(a.card).click({ force: true });
      if (a.reversed) await page.keyboard.press("r");
      return page.keyboard.press("Enter");
    case "invoke":
      for (const id of a.path) await card(id).click({ force: true });
      return page.keyboard.press("Enter");
    case "pickCard":
      if (s.prompt?.type === "chooseDeckCard") return page.locator(".choice-card").first().click();
      return card(a.card).click({ force: true });
    case "pickCell":
      return spot(s.prompt?.mat ?? s.seat, a.cell.x, a.cell.y).click({ force: true });
    case "skip":
      return page.getByRole("button", { name: "Skip" }).first().click();
    case "endTurn":
      return page.keyboard.press("e");
  }
};

const browser = await launch();
const open = async (film: boolean) => {
  const ctx = await browser.newContext({
    viewport: { width: W, height: H },
  });
  await ctx.addInitScript(() => localStorage.setItem("asterism:hook", "1"));
  if (film) await ctx.addInitScript(cursor);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error("pageerror", e.message));
  return { ctx, page };
};

if (mode === "library") {
  const { ctx, page } = await open(true);
  await page.goto(`${base}/cards`);
  await page.waitForTimeout(1500);
  const stop = await capture(ctx, page);
  note("library");
  await glide(page, W * 0.5, H * 0.55, 600);
  await sleep(900);
  for (let i = 0; i < 260; i++) {
    await page.mouse.wheel(0, 7);
    await sleep(16);
  }
  note("scrolled");
  const boxes = await page.locator(".grid button.card").evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }),
  );
  const seen = boxes.filter((b) => b.y > 200 && b.y < H - 160);
  console.log("library cards", boxes.length, "in view", seen.length);
  for (const k of [2, 7, 4, 11].filter((k) => k < seen.length)) {
    await glide(page, seen[k]!.x, seen[k]!.y, 650);
    note("hover", k);
    await sleep(1300);
  }
  await page.mouse.down();
  await page.mouse.up();
  note("open");
  await sleep(3000);
  console.log("frames", await stop());
  await browser.close();
  process.exit(0);
}

const a = await open(true);
const b = await open(false);
await a.page.goto(base);
await b.page.goto(base);
await a.page.waitForTimeout(1200);
const stop = await capture(a.ctx, a.page);
note("lobby");
await glide(a.page, W * 0.5, H * 0.5, 500);
const name = a.page.getByLabel("Your name");
await name.fill("");
await press(a.page, 'input[aria-label="Your name"], label:has-text("Your name") input', 150);
await name.pressSequentially(arg("name") ?? "Ada", { delay: 110 });
await sleep(400);
const deck = arg("deck");
if (deck) {
  const btn = a.page.locator("button.deck").filter({ hasText: deck });
  const bb = await btn.boundingBox();
  if (bb) {
    await glide(a.page, bb.x + bb.width / 2, bb.y + bb.height / 2);
    await sleep(250);
    await btn.click();
    await sleep(500);
  }
}
const create = a.page.getByRole("button", { name: "Create a room" });
const cb = (await create.boundingBox())!;
await glide(a.page, cb.x + cb.width / 2, cb.y + cb.height / 2);
await sleep(300);
await create.click();
await a.page.waitForURL(/\/room\//);
await a.page.waitForSelector(".code");
note("room");
const code = a.page.url().split("/room/")[1]!.slice(0, 5);
await sleep(1200);

await b.page.getByLabel("Your name").fill(arg("foe") ?? "Basil");
await b.page.getByLabel("Room code").fill(code.toLowerCase());
await b.page
  .locator("button.deck")
  .filter({ hasText: arg("vs") ?? "Ash and Salt" })
  .click();
await b.page.getByRole("button", { name: "Join" }).click();
await b.page.waitForURL(/\/room\//);
await b.page.waitForSelector(".code");
note("joined");
await sleep(1400);
await b.page.getByRole("button", { name: "I'm ready" }).click();
await sleep(700);
const ready = a.page.getByRole("button", { name: "I'm ready" });
const rb = (await ready.boundingBox())!;
await glide(a.page, rb.x + rb.width / 2, rb.y + rb.height / 2, 600);
await sleep(350);
await ready.click();
await a.page.waitForSelector(".table");
await b.page.waitForSelector(".table");
note("table");
await sleep(2200);

let drag = true;
let last = { turn: -1, active: -1 };
let result: Probe | null = null;
for (let i = 0; i < 4000 && !result; i++) {
  let acted = false;
  for (const [k, page] of [a.page, b.page].entries()) {
    const s = await probe(page);
    if (!s.ready) continue;
    if (s.winner !== null) {
      result = s;
      break;
    }
    if (k === 0 && (s.turn !== last.turn || s.active !== last.active)) {
      last = { turn: s.turn, active: s.active };
      note("turn", { turn: s.turn, mine: s.active === s.seat });
    }
    if (!s.hint || s.animating) continue;
    note(k === 0 ? "hero" : "foe", { turn: s.turn, ...s.hint });
    if (k === 0) await act(page, s, drag);
    else await reply(page, s).catch((e: Error) => console.error("foe", e.message.split("\n")[0]));
    acted = true;
    const ok = await settled(page, s.version);
    if (!ok) {
      console.error("no update after", JSON.stringify(s.hint), "page", k);
      if (k === 0) drag = !drag;
      await page.keyboard.press("Escape");
    } else if (k === 0) drag = true;
    note(k === 0 ? "hero-done" : "foe-done", { ok });
    // Let the camera's browser finish showing the move before anyone moves again.
    await sleep(k === 0 ? 350 : 500);
    await calm(a.page);
    await sleep(k === 0 ? 250 : 450);
  }
  if (!acted) await sleep(100);
}
note("end", { winner: result?.winner, seat: result?.seat, turn: result?.turn });
await sleep(6500);
note("stop");
console.log(
  "frames",
  await stop(),
  "result",
  JSON.stringify({ winner: result?.winner, seat: result?.seat, turn: result?.turn }),
  "room",
  code,
);
await browser.close();
