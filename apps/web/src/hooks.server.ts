import type { Handle } from "@sveltejs/kit/hooks";

/**
 * Fetch the text faces with the page instead of when the first text asks for them, so nothing is set
 * in a stand-in first and then moved. Latin only: the other alphabets load if a name needs them.
 */
export const handle: Handle = ({ event, resolve }) =>
  resolve(event, {
    preload: ({ type, path }) =>
      type === "font"
        ? /(inter|cormorant|faustina)[\w-]*-latin-wght-normal/.test(path)
        : type !== "asset",
  });
