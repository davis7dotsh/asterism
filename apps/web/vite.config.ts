import tailwindcss from "@tailwindcss/vite";
import adapter from "@sveltejs/adapter-vercel";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig, lazyPlugins } from "vite-plus";

const port = Number(process.env.WEB_PORT ?? process.env.PORT ?? 5173);

export default defineConfig({
  // Reached over the tailnet (a `.ts.net` host), not just localhost.
  server: { host: "0.0.0.0", port, strictPort: true, allowedHosts: [".ts.net"] },
  preview: { host: "0.0.0.0", port, allowedHosts: [".ts.net"] },
  plugins: lazyPlugins(() => [
    tailwindcss(),
    sveltekit({
      compilerOptions: {
        // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes("node_modules") ? undefined : true,
      },
      // Vercel Functions run Node 22 or 24; pin it so a newer local Node does not leak into the build.
      adapter: adapter({ runtime: "nodejs24.x" }),
    }),
  ]),
});
