// Svelte files outside an app (packages/card-art) are compiled by the app that imports them.
// svelte-check still looks for a config next to them; this empty one stops it from falling
// back to the root vite.config.ts, which has no Svelte plugin.
export default {};
