import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

/**
 * Chromium asks the session bus for a systemd scope of its own, which takes it out of any CPU limit
 * set on whoever started it. Without a bus it stays put.
 */
const env = { ...process.env, DBUS_SESSION_BUS_ADDRESS: "disabled:" };

/** Playwright's Chromium, falling back to any older cached build when the pinned one is missing. */
export const launch = async () => {
  // TEMP-LOAD-LIMIT
  if (!process.env.FORGE_OUTPUT)
    await (await import("/home/davis/.cache/asterism-pass/bin/slot.ts" as string)).slot();
  try {
    return await chromium.launch({ env });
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
      if (existsSync(exe)) return await chromium.launch({ env, executablePath: exe });
    }
    throw new Error("No Chromium found. Run `vpx playwright install chromium`.");
  }
};
