/**
 * Run this checkout's docker compose stack on free ports and print reachable URLs.
 *
 *   vp run stack                 # up (build if needed), wait for health, print URLs
 *   vp run stack -- --multi      # also a second server instance on the same database
 *   vp run stack -- down         # stop (keeps the database volume)
 *   vp run stack -- ps | logs    # passthrough to docker compose
 *
 * The project name is derived from the checkout directory, so worktrees never clash. Ports
 * are remembered in `.asterism/stack.json` and reused while still free.
 */
import { createServer } from "node:net";
import { hostname } from "node:os";
import { basename, dirname, join } from "node:path";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const root = join(dirname(new URL(import.meta.url).pathname), "..", "..", "..");
const args = process.argv.slice(2);
const multi = args.includes("--multi");
const command = args.find((a) => !a.startsWith("--")) ?? "up";
const project =
  process.env.COMPOSE_PROJECT_NAME ??
  `asterism-${basename(root)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")}`.slice(0, 50);
const stateFile = join(root, ".asterism", "stack.json");

type Ports = { server: number; server2: number; web: number; pg: number };
const DEFAULTS: Ports = { server: 4510, server2: 4511, web: 4520, pg: 54329 };

const isFree = (port: number) =>
  new Promise<boolean>((resolve) => {
    const s = createServer();
    s.once("error", () => resolve(false));
    s.listen(port, "0.0.0.0", () => s.close(() => resolve(true)));
  });

const pick = async (preferred: number, taken: Set<number>) => {
  for (let p = preferred; p < preferred + 200; p++)
    if (!taken.has(p) && (await isFree(p))) {
      taken.add(p);
      return p;
    }
  throw new Error(`No free port near ${preferred}`);
};

const compose = (cmd: string[], env: Record<string, string> = {}) =>
  Bun.spawnSync(["docker", "compose", "-p", project, ...cmd], {
    cwd: root,
    env: { ...process.env, ...env },
    stdout: "inherit",
    stderr: "inherit",
  }).exitCode;

const running = () =>
  Bun.spawnSync(["docker", "compose", "-p", project, "ps", "-q"], { cwd: root })
    .stdout.toString()
    .trim().length > 0;

const tailnetHost = () => {
  const r = Bun.spawnSync(["tailscale", "status", "--json"]);
  if (r.exitCode === 0) {
    const dns: unknown = JSON.parse(r.stdout.toString())?.Self?.DNSName;
    if (typeof dns === "string" && dns.length > 0) return dns.replace(/\.$/, "");
  }
  return hostname();
};

const loadPorts = (): Partial<Ports> => {
  try {
    return JSON.parse(readFileSync(stateFile, "utf8"));
  } catch {
    return {};
  }
};

if (command !== "up") {
  const passthrough = command === "down" ? ["--profile", "multi", "down"] : args;
  process.exit(compose(passthrough, portEnv({ ...DEFAULTS, ...loadPorts() })));
}

function portEnv(p: Ports, host = tailnetHost()) {
  return {
    ASTERISM_SERVER_PORT: String(p.server),
    ASTERISM_SERVER2_PORT: String(p.server2),
    ASTERISM_WEB_PORT: String(p.web),
    ASTERISM_PG_PORT: String(p.pg),
    PUBLIC_ASTERISM_SERVER_URL:
      process.env.PUBLIC_ASTERISM_SERVER_URL ?? `ws://${host}:${p.server}/rpc`,
  };
}

const saved = loadPorts();
let ports: Ports;
if (running() && saved.server) {
  // Already up: keep its ports.
  ports = { ...DEFAULTS, ...saved };
} else {
  const taken = new Set<number>();
  ports = {
    server: await pick(saved.server ?? DEFAULTS.server, taken),
    server2: await pick(saved.server2 ?? DEFAULTS.server2, taken),
    web: await pick(saved.web ?? DEFAULTS.web, taken),
    pg: await pick(saved.pg ?? DEFAULTS.pg, taken),
  };
}
mkdirSync(dirname(stateFile), { recursive: true });
writeFileSync(stateFile, JSON.stringify(ports, null, 2));

const host = tailnetHost();
// Database and server first, so a broken web build never blocks the backend.
const profile = multi ? ["--profile", "multi"] : [];
const backend = ["postgres", "server", ...(multi ? ["server2"] : [])];
const code = compose(
  [...profile, "up", "-d", "--build", "--wait", ...backend],
  portEnv(ports, host),
);
if (code !== 0) process.exit(code);
const webOk =
  compose([...profile, "up", "-d", "--build", "--wait", "web"], portEnv(ports, host)) === 0;
if (!webOk)
  console.error("\nweb failed to build or start; the backend is up. See the output above.");

console.log(`
asterism stack "${project}" is up
  web       http://${host}:${ports.web}/${webOk ? "" : "   (NOT RUNNING: build failed)"}
  server    ws://${host}:${ports.server}/rpc   (health http://${host}:${ports.server}/health)${
    multi ? `\n  server2   ws://${host}:${ports.server2}/rpc` : ""
  }
  postgres  postgres://asterism:asterism@127.0.0.1:${ports.pg}/asterism
  play CLI  vp run play -- --server ws://${host}:${ports.server}/rpc ...
`);
