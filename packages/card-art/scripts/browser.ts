import { chromium } from "playwright";

/** Playwright's own Chromium. If it is missing: bunx playwright install chromium */
export const launch = () => chromium.launch();
