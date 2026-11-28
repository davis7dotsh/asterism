/**
 * Screenshot the states that are hard to reach by chance: reversed cards on the mat, a
 * reversed placement in hand, a big hand, and the large card for a long-text major.
 *   bun scripts/states.ts <base-url> [--sizes=1440x900,1280x720] [--hand=9] [--fake-hand=15] [--tag=states]
 */
import { launch } from "./browser.ts";

const base = process.argv[2] ?? "http://localhost:5281";
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const out = process.env.SHOTS_DIR ?? "/tmp/shots";
const tag = arg("tag") ?? "states";
const sizes = (arg("sizes") ?? "1440x900,1280x720").split(",");

const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.error("pageerror", e.message));
await page.goto(`${base}/practice?deck=orrery&vs=choir`);
await page.waitForFunction(() => !!Reflect.get(window, "__asterism"));

// Play two cards reversed, then only end turns so the hand grows.
const hand = await page.evaluate(
  async (want) => {
    type Act = { type: string; placement?: string; cell?: { x: number; y: number } };
    type Hook = {
      table: {
        shown: { winner: unknown; active: number; prompt: unknown; hand: unknown[] } | null;
        legal: Act[];
        act: (a: unknown) => void;
        skipAnimation: () => void;
      };
      hint: () => unknown;
    };
    const a = Reflect.get(window, "__asterism") as Hook;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    let reversed = 0;
    for (let i = 0; i < 600; i++) {
      const t = a.table;
      t.skipAnimation();
      const v = t.shown;
      if (!v || v.winner !== null) break;
      if (v.active === 0 && !v.prompt && v.hand.length >= want && reversed >= 2) break;
      if (!t.legal.length) {
        await wait(100);
        continue;
      }
      const rev = t.legal.find(
        (x) => x.type === "play" && x.placement === "reversed" && x.cell?.x === reversed,
      );
      const end = t.legal.find((x) => x.type === "endTurn");
      if (v.prompt) t.act(a.hint());
      else if (rev && reversed < 2) {
        t.act(rev);
        reversed++;
      } else if (end) t.act(end);
      else t.act(a.hint());
      await wait(60);
    }
    return a.table.shown?.hand.length ?? 0;
  },
  Number(arg("hand") ?? 9),
);
console.log("hand", hand);
await page.waitForTimeout(500);

for (const size of sizes) {
  const [w, h] = size.split("x").map(Number) as [number, number];
  const p = await ctx.newPage();
  await p.setViewportSize({ width: w, height: h });
  p.on("pageerror", (e) => console.error("pageerror", e.message));
  await p.goto(`${base}/practice`);
  await p.waitForTimeout(1200);
  const shot = (name: string) => p.screenshot({ path: `${out}/${tag}-${size}-${name}.png` });
  // A hand too big to reach by playing: pad the shown hand with copies (layout only).
  const fake = Number(arg("fake-hand") ?? 0);
  if (fake) {
    await p.evaluate((n) => {
      const t = Reflect.get(Reflect.get(window, "__asterism"), "table") as {
        shown: { hand: { id: string; def: string }[] };
      };
      const h = t.shown.hand;
      const more = Array.from({ length: Math.max(0, n - h.length) }, (_, i) => ({
        ...h[i % h.length]!,
        id: `fake${i}`,
      }));
      t.shown = { ...t.shown, hand: [...h, ...more] };
    }, fake);
    await p.waitForTimeout(600);
    await shot(`hand-${fake}`);
    await p.close();
    continue;
  }
  await shot("table");
  const major = p.locator('[data-hand][aria-label^="The "]').first();
  const card = (await major.count()) ? major : p.locator("[data-hand]").first();
  await card.hover({ force: true, position: { x: 14, y: 40 } });
  await p.waitForTimeout(700);
  await shot("hover-major");
  await p.mouse.move(2, 2);
  await p.locator("[data-card]").first().hover({ force: true });
  await p.waitForTimeout(700);
  await shot("hover-reversed-mat");
  await p.mouse.move(2, 2);
  await p
    .locator("[data-hand]")
    .nth(2)
    .click({ force: true, position: { x: 8, y: 20 } });
  await p.keyboard.press("r");
  await p.locator('.cell[data-spot="0,2,1"]').hover({ force: true });
  await p.waitForTimeout(500);
  await shot("reversed-placement");
  await p.close();
}
await browser.close();
