import { chromium } from "playwright";

/** Playwright's own Chromium. If it is missing: bunx playwright install chromium */
export const launch = async () => {
  // TEMP-LOAD-LIMIT
  if (!process.env.FORGE_OUTPUT) await (await import("/home/davis/.cache/asterism-pass/bin/slot.ts" as string)).slot();
  return chromium.launch({ env: { ...process.env, DBUS_SESSION_BUS_ADDRESS: "disabled:" } });
};
