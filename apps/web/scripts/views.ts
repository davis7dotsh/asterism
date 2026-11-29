/**
 * Play a practice game for a while with the test hook, then screenshot the three table views
 * (theirs, both, yours), a hover in the overview and a frame from the middle of a view change.
 *   bun scripts/views.ts <base-url> [--size=1440x900] [--turns=8]
 */
import { launch } from "./browser.ts";

const base = process.argv[2] ?? "http://localhost:5281";
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const [w, h] = (arg("size") ?? "1440x900").split("x").map(Number) as [number, number];
const turns = Number(arg("turns") ?? 8);
const out = process.env.SHOTS_DIR ?? "/tmp/shots";

const browser = await launch();
const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.error("pageerror", e.message));
page.on("console", (m) => m.type() === "error" && console.error("console", m.text()));
await page.addInitScript(() => localStorage.setItem("asterism:hook", "1"));
await page.goto(`${base}/practice?deck=${arg("deck") ?? "orrery"}`);
await page.waitForFunction(() => Reflect.has(window, "__asterism"));

// Let the hint bot play both the moves and the prompts until enough turns have passed.
await page.evaluate(async (turns) => {
  type Hook = {
    table: {
      shown: { turn: number; winner: unknown } | null;
      animating: boolean;
      legal: unknown[];
      act: (a: unknown) => void;
    };
    hint: () => unknown;
  };
  const hook = Reflect.get(window, "__asterism") as Hook;
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 600; i++) {
    const v = hook.table.shown;
    if (!v || v.winner !== null || v.turn > turns) break;
    const a = hook.table.animating ? null : hook.hint();
    if (a && (a as { type: string }).type !== "endTurn") hook.table.act(a);
    else if (a && v.turn < turns) hook.table.act(a);
    else if (a) break;
    await wait(120);
  }
}, turns);
await page.waitForTimeout(1500);

const shot = (name: string) => page.screenshot({ path: `${out}/${name}-${w}x${h}.png` });
await page.keyboard.press("3");
await page.waitForTimeout(600);
await shot("yours");
await page.keyboard.press("1");
await page.waitForTimeout(600);
await shot("theirs");
await page.keyboard.press("2");
await page.waitForTimeout(600);
await shot("both");
const card = page.locator(".mat .card").first();
if (await card.count()) {
  await card.hover();
  await page.waitForTimeout(700);
  await shot("both-hover");
  await page.mouse.move(w / 2, 4);
  await page.waitForTimeout(300);
}
await page.keyboard.press("3");
await page.waitForTimeout(110);
await shot("moving");
await page.waitForTimeout(600);
const mine = page.locator(".pan:not([inert]) .mat .card").first();
if (await mine.count()) {
  await mine.hover();
  await page.waitForTimeout(700);
  await shot("yours-hover");
}
await page.mouse.move(w / 2, 4);
await page.waitForTimeout(300);
const ready = page.locator(".pan:not([inert]) .mat .card.ready").first();
if (await ready.count()) {
  await ready.click();
  await page.waitForTimeout(500);
  await shot("trace");
  await page.keyboard.press("Escape");
}
await browser.close();
