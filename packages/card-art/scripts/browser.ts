import { readdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

/** Prefer Playwright's own browser; fall back to any cached Chromium build. */
export const launch = async () => {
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
