/**
 * How a seat token reaches the web client, shared by the web app and `tools/play`.
 *
 * - The client stores each seat token in `localStorage[tokenKey(code)]`.
 * - A URL fragment `#token=<token>` on `/room/<CODE>` hands a token over (used by the CLI
 *   `screenshot` command and for "open on another device" links). The client stores it under
 *   `tokenKey(code)`, then removes the fragment with `history.replaceState`.
 * - No token: the visitor spectates.
 */
export const TOKEN_FRAGMENT_PARAM = "token";

export const normalizeCode = (code: string) => code.trim().toUpperCase();

export const tokenKey = (code: string) => `asterism:token:${normalizeCode(code)}`;

/** Read `#token=...` from a URL hash (with or without the leading `#`). */
export const tokenFromHash = (hash: string) =>
  new URLSearchParams(hash.replace(/^#/, "")).get(TOKEN_FRAGMENT_PARAM);

/** `/room/<CODE>#token=<token>` on a web origin. */
export const roomUrl = (webOrigin: string, code: string, token?: string) =>
  `${webOrigin.replace(/\/$/, "")}/room/${normalizeCode(code)}${token ? `#${TOKEN_FRAGMENT_PARAM}=${encodeURIComponent(token)}` : ""}`;
