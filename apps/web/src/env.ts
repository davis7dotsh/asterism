import { defineEnvVars } from "@sveltejs/kit/env";

export const variables = defineEnvVars({
  PUBLIC_ASTERISM_SERVER_URL: {
    public: true,
    static: true,
    description:
      "Full ws:// or wss:// URL of the realtime server, path included. Empty: same host as the page, port PUBLIC_ASTERISM_SERVER_PORT, path /rpc.",
    schema: (v) => v ?? "",
  },
  PUBLIC_ASTERISM_SERVER_PORT: {
    public: true,
    static: true,
    description: "Server port used when PUBLIC_ASTERISM_SERVER_URL is empty.",
    schema: (v) => v || "4510",
  },
});
