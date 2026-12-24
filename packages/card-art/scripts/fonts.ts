/** The bundled fonts as inlined `@font-face` rules, for pages set with `setContent`. */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const { resolve } = createRequire(import.meta.url);

const face = (slug: string, family: string, weight: string) => {
  const dir = dirname(resolve(`@fontsource-variable/${slug}/package.json`));
  const file = readFileSync(join(dir, "files", `${slug}-latin-wght-normal.woff2`));
  return `@font-face{font-family:"${family}";font-weight:${weight};src:url(data:font/woff2;base64,${file.toString("base64")}) format("woff2")}`;
};

export const FONT_FACES =
  face("cormorant-garamond", "Cormorant Garamond Variable", "300 700") +
  face("faustina", "Faustina Variable", "300 800");

/** Resolves once both faces are ready. Runs in the page. */
export const FONTS_READY = `Promise.all([
  document.fonts.load('700 20px "Cormorant Garamond Variable"'),
  document.fonts.load('520 20px "Faustina Variable"'),
])`;
