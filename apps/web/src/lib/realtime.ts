import { PUBLIC_ASTERISM_SERVER_PORT, PUBLIC_ASTERISM_SERVER_URL } from "$app/env/public";
import { type Client, makeClient } from "@asterism/protocol";

/**
 * The realtime server's WebSocket URL: a per-browser override (`localStorage["asterism:server"]`,
 * for pointing one browser at another instance), the configured URL, or the page's host on the
 * server port. Never assumes the server shares the page's origin.
 */
export const serverUrl = () =>
  localStorage.getItem("asterism:server") ||
  PUBLIC_ASTERISM_SERVER_URL ||
  `${location.protocol === "https:" ? "wss" : "ws"}://${location.hostname}:${PUBLIC_ASTERISM_SERVER_PORT}/rpc`;

let client: Client | null = null;

/** One shared connection per tab. */
export const getClient = () => (client ??= makeClient(serverUrl()));

/** A short line for any protocol error value. */
export const errorText = (e: { readonly message: string }) => e.message;
