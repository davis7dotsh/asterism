/**
 * Screenshot a page at several sizes. Dev aid for checking layout by eye.
 *   bun scripts/shot.ts <url> <name> [--sizes 1440x900,1280x720,390x844]
 */
import { launch } from "./browser.ts";

const [url, name = "shot"] = process.argv.slice(2);
const sizesArg =
  process.argv.find((a) => a.startsWith("--sizes="))?.slice(8) ?? "1440x900,1280x720,390x844";
const out = process.env.SHOTS_DIR ?? "/tmp/shots";
const browser = await launch();
for (const size of sizesArg.split(",")) {
  const [w, h] = size.split("x").map(Number) as [number, number];
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.error("pageerror", e.message));
  page.on("console", (m) => m.type() === "error" && console.error("console", m.text()));
  await page.goto(url!);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/${name}-${size}.png` });
  await page.close();
}
await browser.close();
