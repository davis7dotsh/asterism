/**
 * Pixels in and out. SVG is rasterised by Playwright's headless Chromium (the one the contact
 * sheet uses); images are encoded by Bun itself, so the painter adds no dependency.
 */
import { readdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

/** Without a session bus Chromium stays in the systemd scope, and under the CPU limit, of its parent. */
const env = { ...process.env, DBUS_SESSION_BUS_ADDRESS: "disabled:" };

/** Prefer Playwright's own browser; fall back to any cached Chromium build. */
const launch = async () => {
  // TEMP-LOAD-LIMIT
  if (!process.env.FORGE_OUTPUT)
    await (await import("/home/davis/.cache/asterism-pass/bin/slot.ts" as string)).slot();
  try {
    return await chromium.launch({ env });
  } catch {
    const base = join(homedir(), ".cache", "ms-playwright");
    const dirs = (await readdir(base))
      .filter((d) => /^chromium-\d+$/.test(d))
      .sort()
      .reverse();
    for (const d of dirs) {
      try {
        return await chromium.launch({
          env,
          executablePath: join(base, d, "chrome-linux64", "chrome"),
        });
      } catch {
        // try the next one
      }
    }
    throw new Error("No Chromium found. Run: bunx playwright install chromium");
  }
};

// Runs in the page; a string keeps DOM types out of this script.
const RASTER = `async ({ svg, w, h }) => {
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  await img.decode();
  const canvas = new OffscreenCanvas(w, h);
  const g = canvas.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  let s = "";
  for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000));
  return btoa(s);
}`;

/** One browser tab that turns SVG documents into RGBA pixels. Close it when done. */
export const openRaster = async () => {
  const browser = await launch();
  const tab = await browser.newPage();
  return {
    /** `svg` must be a whole `<svg>` document; it is drawn to fill w×h. */
    rasterise: async (svg: string, w: number, h: number) => {
      const b64: unknown = await tab.evaluate(`(${RASTER})(${JSON.stringify({ svg, w, h })})`);
      return new Uint8Array(Buffer.from(typeof b64 === "string" ? b64 : "", "base64"));
    },
    close: () => browser.close(),
  };
};

/** RGBA to a 24-bit BMP, the one uncompressed format Bun's image codec reads. */
const bmp = (rgba: Uint8Array, w: number, h: number) => {
  const row = (w * 3 + 3) & ~3;
  const out = new Uint8Array(54 + row * h);
  const dv = new DataView(out.buffer);
  out[0] = 0x42;
  out[1] = 0x4d;
  dv.setUint32(2, out.length, true);
  dv.setUint32(10, 54, true);
  dv.setUint32(14, 40, true);
  dv.setInt32(18, w, true);
  dv.setInt32(22, -h, true);
  dv.setUint16(26, 1, true);
  dv.setUint16(28, 24, true);
  dv.setUint32(34, row * h, true);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const o = 54 + y * row + x * 3;
      out[o] = rgba[i + 2]!;
      out[o + 1] = rgba[i + 1]!;
      out[o + 2] = rgba[i]!;
    }
  return out;
};

type Encoded = { bytes: () => Promise<Uint8Array> };
type BunImage = {
  webp: (o: { quality: number }) => Encoded;
  png: () => Encoded;
};
// `Bun.Image` is newer than the Bun types this repo pins, so it is described here.
const ImageCtor = (globalThis as unknown as { Bun: { Image: new (data: Uint8Array) => BunImage } })
  .Bun.Image;

export const encodeWebp = (rgba: Uint8Array, w: number, h: number, quality: number) =>
  new ImageCtor(bmp(rgba, w, h)).webp({ quality }).bytes();

export const encodePng = (rgba: Uint8Array, w: number, h: number) =>
  new ImageCtor(bmp(rgba, w, h)).png().bytes();
