/**
 * Vercel Function entry (Bun runtime). Vercel does not bundle workspace packages for Bun
 * functions, so the build command bundles the whole app into `dist/app.js` first
 * (see `vercel.json`). `start()` calls `Bun.serve()` synchronously at module startup.
 */
// @ts-ignore built by `bun run build:vercel`
import { start } from "../dist/app.js";

start();
