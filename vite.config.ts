import { defineConfig } from "vite-plus";

export default defineConfig({
  fmt: {
    ignorePatterns: ["**/.svelte-kit/**", "**/.vercel/**", "docs/**"],
  },
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    ignorePatterns: ["**/.svelte-kit/**", "**/.vercel/**"],
    options: { typeAware: true, typeCheck: true },
  },
  run: {
    // Scripts like `sim` and `dev` must always actually run.
    cache: { scripts: false, tasks: true },
  },
});
