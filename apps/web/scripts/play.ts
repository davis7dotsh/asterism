/**
 * Play a practice game through the real UI: the heuristic bot picks each move, the script
 * performs it with clicks, drags and keys like a person would. Screenshots along the way.
 *   bun scripts/play.ts <base-url> [--size=1440x900] [--rules=cols=6&rows=4] [--max=400]
 */
import type { Page } from "playwright";
import { launch } from "./browser.ts";

const base = process.argv[2] ?? "http://localhost:5281";
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const [w, h] = (arg("size") ?? "1440x900").split("x").map(Number) as [number, number];
const out = process.env.SHOTS_DIR ?? "/tmp/shots";
const tag = arg("tag") ?? "play";
const max = Number(arg("max") ?? 600);

type Act =
  | { type: "play"; card: string; cell: { x: number; y: number }; placement: string; mat?: 0 | 1 }
  | { type: "flip"; card: string; reversed: boolean }
  | { type: "invoke"; path: string[] }
  | { type: "pickCard"; card: string }
  | { type: "pickCell"; cell: { x: number; y: number } }
  | { type: "skip" }
  | { type: "endTurn" };

const state = (page: Page) =>
  page.evaluate(() => {
    const a = Reflect.get(window, "__asterism") as {
      table: {
        shown: {
          winner: unknown;
          seat: number;
          prompt: { type: string; mat?: number } | null;
        } | null;
        animating: boolean;
        legal: unknown[];
      };
      hint: () => unknown;
    };
    const t = a.table;
    return {
      winner: t.shown?.winner ?? null,
      seat: t.shown?.seat ?? 0,
      animating: t.animating,
      prompt: t.shown?.prompt ?? null,
      legal: t.legal.length,
      hint: t.legal.length ? (a.hint() as Act) : null,
    };
  });

const browser = await launch();
const page = await browser.newPage({ viewport: { width: w, height: h } });
page.on("pageerror", (e) => console.error("pageerror", e.message));
page.on("crash", () => console.error("page crashed"));
browser.on("disconnected", () => console.error("browser disconnected"));
const rules = arg("rules") ? `&${arg("rules")}` : "";
await page.goto(
  `${base}/practice?deck=${arg("deck") ?? "orrery"}&vs=${arg("vs") ?? "choir"}${rules}`,
);
await page.waitForFunction(() => !!Reflect.get(window, "__asterism"));

let shots = 0;
const shot = async (name: string) => {
  await page.screenshot({ path: `${out}/${tag}-${String(++shots).padStart(2, "0")}-${name}.png` });
};

const card = (id: string) => page.locator(`[data-card="${id}"]`);
const spot = (mat: number, x: number, y: number) =>
  page.locator(`.cell[data-spot="${mat},${x},${y}"]`);

let steps = 0;
let turns = 0;
let shotInvoke = false;
let shotPlay = false;
let shotAnim = false;
let shotPrompt = false;
while (steps++ < max) {
  const s = await state(page);
  if (s.winner !== null) break;
  if (!s.hint || s.animating) {
    await page.waitForTimeout(120);
    continue;
  }
  const a = s.hint;
  const me = s.seat;
  switch (a.type) {
    case "play": {
      const btn = page.locator(`[data-hand="${a.card}"]`);
      const target = spot(a.mat ?? me, a.cell.x, a.cell.y);
      if (turns % 2 === 0) {
        // drag and drop
        await btn.hover({ force: true, position: { x: 10, y: 20 } });
        const b = (await btn.boundingBox())!;
        await page.mouse.move(b.x + 10, b.y + 20);
        await page.mouse.down();
        await page.mouse.move(b.x + 10, b.y - 60, { steps: 4 });
        if (a.placement === "reversed") await page.keyboard.press("r");
        if (a.placement === "down") await page.keyboard.press("f");
        const t = (await target.boundingBox())!;
        await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2, { steps: 6 });
        if (!shotPlay) {
          await shot("drag-ghost");
          shotPlay = true;
        }
        await page.mouse.up();
      } else {
        await btn.click({ force: true, position: { x: 10, y: 20 } });
        if (a.placement === "reversed") await page.keyboard.press("r");
        if (a.placement === "down") await page.keyboard.press("f");
        await target.hover({ force: true });
        await target.click({ force: true });
      }
      break;
    }
    case "flip":
      await card(a.card).click();
      if (a.reversed) await page.keyboard.press("r");
      await page.keyboard.press("Enter");
      break;
    case "invoke": {
      for (const id of a.path) await card(id).click();
      if (!shotInvoke && a.path.length > 1) {
        await shot("invoke-preview");
        shotInvoke = true;
      }
      await page.keyboard.press("Enter");
      if (shotInvoke && !shotAnim && a.path.length > 1) {
        await page.waitForTimeout(450);
        await shot("invoke-anim");
        shotAnim = true;
      }
      break;
    }
    case "pickCard":
      if (!shotPrompt && s.prompt?.type === "chooseCard") {
        await shot("prompt");
        shotPrompt = true;
      }
      if (s.prompt?.type === "chooseDeckCard") {
        await shot("search");
        await page.locator(".choice-card").first().click();
      } else await card(a.card).click();
      break;
    case "pickCell":
      await spot(s.prompt?.mat ?? me, a.cell.x, a.cell.y).click({ force: true });
      break;
    case "skip":
      await page.getByRole("button", { name: "Skip" }).first().click();
      break;
    case "endTurn":
      turns++;
      if (turns === 4 || turns === 10) await shot(`turn${turns}`);
      await page.keyboard.press("e");
      break;
  }
  await page.waitForTimeout(80);
}
await page.waitForTimeout(1500);
await shot("end");
const s = await state(page);
console.log(JSON.stringify({ winner: s.winner, seat: s.seat, steps, turns }));
await browser.close();
