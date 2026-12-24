import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

/** Playwright's Chromium, falling back to any older cached build when the pinned one is missing. */
export const launch = async () => {
  try {
    return await chromium.launch();
  } catch {
    const base = join(homedir(), ".cache", "ms-playwright");
    const dirs = existsSync(base)
      ? readdirSync(base)
          .filter((d) => d.startsWith("chromium-"))
          .sort()
          .reverse()
      : [];
    for (const d of dirs) {
      const exe = join(base, d, "chrome-linux64", "chrome");
      if (existsSync(exe)) return await chromium.launch({ executablePath: exe });
    }
    throw new Error("No Chromium found. Run `vpx playwright install chromium`.");
  }
};
