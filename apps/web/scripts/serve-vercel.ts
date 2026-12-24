/**
 * Serve the adapter-vercel build (`.vercel/output`) the way Vercel does: static files first,
 * then the SvelteKit function for every other route. For checking a production build locally.
 *   vp run build && WEB_PORT=4530 bun scripts/serve-vercel.ts
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", ".vercel", "output");
const port = Number(process.env.WEB_PORT ?? process.env.PORT ?? 4530);
const fn = join(
  root,
  "functions",
  "index.func",
  "apps",
  "web",
  ".svelte-kit",
  "vercel-tmp",
  "index.js",
);
if (!existsSync(fn)) {
  console.error("No .vercel/output. Run `vp run build` in apps/web first.");
  process.exit(1);
}
const mod: { default: { fetch: (r: Request) => Promise<Response> } } = await import(fn);
const TYPES: Record<string, string> = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
  ".json": "application/json",
  ".wav": "audio/wav",
  ".webp": "image/webp",
};

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  const path = decodeURIComponent(url.pathname);
  const file = join(root, "static", path);
  if (file.startsWith(join(root, "static")) && existsSync(file) && statSync(file).isFile()) {
    res.setHeader("content-type", TYPES[extname(file)] ?? "application/octet-stream");
    if (path.startsWith("/_app/immutable/"))
      res.setHeader("cache-control", "public, immutable, max-age=31536000");
    res.end(readFileSync(file));
    return;
  }
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
  const r = await mod.default.fetch(new Request(url, { method: req.method ?? "GET", headers }));
  res.statusCode = r.status;
  r.headers.forEach((v, k) => res.setHeader(k, v));
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(port, "0.0.0.0", () => console.log(`vercel output on http://0.0.0.0:${port}/`));
