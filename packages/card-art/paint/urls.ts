/**
 * Where the painted images are, for anything that is not the web app: the contact sheet,
 * `tools/play` screenshots, scripts. (The web app gets fingerprinted URLs from `CardFace.svelte`.)
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { PaintedResolver } from "../src/render.ts";

const DIR = join(import.meta.dirname, "..", "painted");
const fileOf = (name: string, variant: "sm" | "lg") =>
  join(DIR, `${name}${variant === "sm" ? ".sm" : ""}.webp`);

/**
 * Painted images inlined as data URIs: the card SVG stays self-contained, so it works in a page
 * set with `setContent`, in a file on disk, anywhere. Each image is read once.
 */
export const paintedDataUris = (): PaintedResolver => {
  const cache = new Map<string, string | undefined>();
  return (name, variant) => {
    const file = fileOf(name, variant);
    if (!cache.has(file))
      cache.set(
        file,
        existsSync(file)
          ? `data:image/webp;base64,${readFileSync(file).toString("base64")}`
          : undefined,
      );
    return cache.get(file);
  };
};

/** Painted images as `file://` URLs: smaller SVG, for pages that are themselves loaded from disk. */
export const paintedFileUrls = (): PaintedResolver => (name, variant) => {
  const file = fileOf(name, variant);
  return existsSync(file) ? pathToFileURL(file).href : undefined;
};
