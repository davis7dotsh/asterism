/**
 * Jump a practice game forward with bot moves, then screenshot the same position at several
 * sizes (practice resumes from localStorage, so every size sees the same board).
 *   bun scripts/look.ts <base-url> [--steps=40] [--sizes=1440x900,1280x720] [--rules=cols=6&rows=4]
 *     [--deck=orrery] [--vs=choir] [--tag=look] [--hover] [--mat] [--goal] [--menu] [--motion=reduce]
 */
import { launch } from "./browser.ts";

const base = process.argv[2] ?? "http://localhost:5281";
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const flag = (k: string) => process.argv.includes(`--${k}`);
const out = process.env.SHOTS_DIR ?? "/tmp/shots";
const tag = arg("tag") ?? "look";
const steps = Number(arg("steps") ?? 40);
const sizes = (arg("sizes") ?? "1440x900,1280x720,1920x1080,1024x768,390x844").split(",");
const reduced = arg("motion") === "reduce";

const browser = await launch();
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  ...(reduced ? { reducedMotion: "reduce" as const } : {}),
});
const page = await ctx.newPage();
page.on("pageerror", (e) => console.error("pageerror", e.message));
const rules = arg("rules") ? `&${arg("rules")}` : "";
await page.goto(
  `${base}/practice?deck=${arg("deck") ?? "orrery"}&vs=${arg("vs") ?? "choir"}${rules}`,
);
await page.waitForFunction(() => !!Reflect.get(window, "__asterism"));

// Bot moves through the dev hook; stop on our own turn with nothing pending.
await page.evaluate(async (n) => {
  type Hook = {
    table: {
      shown: { winner: unknown; active: number; prompt: unknown } | null;
      animating: boolean;
      legal: unknown[];
      act: (a: unknown) => void;
      skipAnimation: () => void;
    };
    hint: () => unknown;
  };
  const a = Reflect.get(window, "__asterism") as Hook;
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < n * 4 && n > 0; i++) {
    const t = a.table;
    t.skipAnimation();
    if (t.shown?.winner !== null) break;
    const h = t.legal.length ? a.hint() : null;
    if (h) {
      t.act(h);
      if (--n <= 0) break;
    }
    await wait(h ? 30 : 120);
  }
  // Settle on our turn with no open prompt.
  for (let i = 0; i < 200; i++) {
    const t = a.table;
    t.skipAnimation();
    if (t.shown?.winner !== null) break;
    if (t.shown.active === 0 && !t.shown.prompt && t.legal.length) break;
    if (t.shown.prompt && t.legal.length) t.act(a.hint());
    await wait(100);
  }
}, steps);
await page.waitForTimeout(600);

for (const size of sizes) {
  const [w, h] = size.split("x").map(Number) as [number, number];
  const p = await ctx.newPage();
  await p.setViewportSize({ width: w, height: h });
  p.on("pageerror", (e) => console.error("pageerror", e.message));
  await p.goto(`${base}/practice`);
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `${out}/${tag}-${size}.png` });
  if (flag("hover")) {
    const card = p.locator("[data-hand]").nth(1);
    if (await card.count()) {
      await card.hover({ force: true });
      await p.waitForTimeout(700);
      await p.screenshot({ path: `${out}/${tag}-${size}-hover.png` });
    }
  }
  // The large card for a mat card and for a Great Work, and the corner menu.
  for (const [name, sel] of [
    ["mat", "[data-card]"],
    ["goal", ".head .goal"],
  ] as const) {
    if (!flag(name)) continue;
    const el = p.locator(sel).first();
    if (!(await el.count())) continue;
    await el.hover({ force: true });
    await p.waitForTimeout(700);
    await p.screenshot({ path: `${out}/${tag}-${size}-${name}.png` });
    await p.mouse.move(2, h - 2);
  }
  if (flag("menu")) {
    await p.getByRole("button", { name: "Menu" }).click();
    await p.waitForTimeout(400);
    await p.screenshot({ path: `${out}/${tag}-${size}-menu.png` });
    await p.keyboard.press("Escape");
  }
  if (flag("invoke")) {
    const ok = await p.evaluate(() => {
      const a = Reflect.get(window, "__asterism") as {
        table: { legal: { type: string; path?: string[] }[]; act: (x: unknown) => void };
      };
      const inv = a.table.legal
        .filter((x) => x.type === "invoke")
        .sort((x, y) => (y.path?.length ?? 0) - (x.path?.length ?? 0))[0];
      if (!inv) return false;
      a.table.act(inv);
      return true;
    });
    if (ok)
      for (const ms of [350, 600, 600, 700]) {
        await p.waitForTimeout(ms);
        await p.screenshot({ path: `${out}/${tag}-${size}-invoke-${ms}-${Date.now() % 1000}.png` });
      }
  }
  await p.close();
}
await browser.close();
console.log("ok");
