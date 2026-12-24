/**
 * Two browsers, one room, through the real UI: create → join by code → ready → play (each
 * side's moves picked by the heuristic bot, performed with clicks and keys) → a mid-game
 * refresh → win → rematch. Needs the server running.
 *   bun scripts/duel.ts <base-url> [--size=1440x900] [--rules=cols=6&rows=4]
 *     [--speed=normal|fast|instant]   how fast the table plays
 *     [--server=ws://host:4510/rpc]    the server, when it is not on the page's own host and port
 *     [--server2=ws://host:4511/rpc]   point Basil's browser at a second server instance
 *     [--restart="docker compose -p asterism-x restart server"]   run mid-game (turn 12)
 * Works against production builds too: the test hook is switched on through localStorage.
 */
import type { Browser, Page } from "playwright";
import { execSync } from "node:child_process";
import { launch } from "./browser.ts";
import { perform, playFriend, probe } from "./hands.ts";

const base = process.argv[2] ?? "http://localhost:5281";
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const [w, h] = (arg("size") ?? "1440x900").split("x").map(Number) as [number, number];
const out = process.env.SHOTS_DIR ?? "/tmp/shots";
const tag = arg("tag") ?? "duel";
let n = 0;
const shot = (p: Page, name: string) =>
  p.screenshot({ path: `${out}/${tag}-${String(++n).padStart(2, "0")}-${name}.png` });

const open = async (browser: Browser, name: string, server?: string) => {
  // --insecure: accept a self-signed wss:// certificate (local TLS proxy tests).
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    ignoreHTTPSErrors: process.argv.includes("--insecure"),
  });
  await ctx.addInitScript(
    ([srv, speed]) => {
      localStorage.setItem("asterism:hook", "1");
      localStorage.setItem("asterism:play", JSON.stringify({ speed, autoEnd: false }));
      if (srv) localStorage.setItem("asterism:server", srv);
    },
    [server ?? "", arg("speed") ?? "normal"] as const,
  );
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error(name, "pageerror", e.message));
  await page.goto(base);
  return page;
};

let wrong = 0;
/** At rest the board is what the server says, or what was predicted from it, and nothing else. */
const compare = async (page: Page, who: number) => {
  const diff = await page.evaluate(() => {
    const t = Reflect.get(Reflect.get(window, "__asterism") ?? {}, "table");
    if (!t?.shown || t.animating) return null;
    const [a, b] = [JSON.stringify(t.shown), JSON.stringify(t.session.view)];
    if (a === b) return null;
    let at = 0;
    while (a[at] === b[at]) at++;
    return `${a.slice(at - 60, at + 60)} | ${b.slice(at - 60, at + 60)}`;
  });
  if (!diff) return;
  wrong++;
  console.error("board is not the view, page", who, diff);
};

/** Alternate between both pages, acting whenever one has a move, until someone wins. */
const playOut = async (
  pages: Page[],
  opts: { refreshAtTurn?: number; shots?: boolean; restartAtTurn?: number } = {},
) => {
  let refreshed = false;
  let restarted = false;
  let idle = 0;
  let lastTurn = -1;
  let sameTurn = 0;
  let midShot = false;
  for (let i = 0; i < 2500; i++) {
    let acted = false;
    for (const [k, page] of pages.entries()) {
      const s = await probe(page);
      if (!s.ready) continue;
      await compare(page, k);
      if (s.winner !== null) return s;
      if (opts.refreshAtTurn && !refreshed && s.turn >= opts.refreshAtTurn && k === 0) {
        refreshed = true;
        await shot(page, "before-refresh");
        await page.reload();
        await page.waitForFunction(
          () =>
            !!(Reflect.get(window, "__asterism") as { table?: { shown?: unknown } })?.table?.shown,
        );
        await page.waitForTimeout(400);
        await shot(page, "after-refresh");
        acted = true;
        break;
      }
      if (opts.restartAtTurn && !restarted && s.turn >= opts.restartAtTurn && arg("restart")) {
        restarted = true;
        console.log("restarting:", arg("restart"));
        execSync(arg("restart")!, { stdio: "inherit" });
        await page.waitForTimeout(1500);
        await shot(pages[0]!, "after-restart-a");
        await shot(pages[1]!, "after-restart-b");
      }
      if (opts.shots && !midShot && s.turn >= 9) {
        midShot = true;
        await shot(pages[0]!, "mid-a");
        await shot(pages[1]!, "mid-b");
        // Drop B's network for a few seconds while A keeps playing, then let it resync.
        await pages[1]!.context().setOffline(true);
        await pages[1]!.waitForTimeout(2500);
        await shot(pages[1]!, "offline-b");
        await pages[1]!.context().setOffline(false);
      }
      if (!s.hint || s.animating) continue;
      await perform(page, s).catch((e: Error) =>
        console.error("act failed", s.hint, e.message.split("\n")[0]),
      );
      acted = true;
      // Wait for this action's own update before probing again: never act on a stale view.
      await page
        .waitForFunction(
          (v) => {
            const t = Reflect.get(Reflect.get(window, "__asterism") ?? {}, "table");
            const st = t ? Reflect.get(Reflect.get(t, "session") ?? {}, "state") : null;
            return !!st && Number(Reflect.get(st, "version")) !== v;
          },
          s.version,
          { timeout: 5000 },
        )
        .catch(async () => {
          // Was the click missed (mode idle), or the card picked but the cell refused (mode play)?
          const mode = await page.evaluate(() =>
            JSON.stringify(
              Reflect.get(
                Reflect.get(Reflect.get(window, "__asterism") ?? {}, "table") ?? {},
                "mode",
              ),
            ),
          );
          console.error("no update after", JSON.stringify(s.hint), "mode", mode, "page", k);
        });
      await page.waitForTimeout(60);
    }
    const turnNow = (await probe(pages[0]!)).turn;
    if (turnNow !== lastTurn) {
      lastTurn = turnNow;
      sameTurn = 0;
    } else if (++sameTurn === 150) idle = 99;
    if (!acted || sameTurn === 150) {
      idle++;
      if (idle === 100)
        for (const page of pages)
          console.log(
            "stuck?",
            JSON.stringify(
              await page.evaluate(() => {
                const t = (
                  Reflect.get(window, "__asterism") as {
                    table: {
                      animating: boolean;
                      legal: unknown[];
                      trace: string[];
                      shown: { turn: number; active: number; waitingOn: unknown } | null;
                    };
                  }
                ).table;
                const x = t as unknown as { session: { error: string | null }; mode: unknown };
                const hook = Reflect.get(window, "__asterism") as { hint: () => unknown };
                return {
                  error: x.session.error,
                  mode: x.mode,
                  hint: t.legal.length ? hook.hint() : null,
                  animating: t.animating,
                  legal: t.legal.length,
                  turn: t.shown?.turn,
                  active: t.shown?.active,
                  waiting: t.shown?.waitingOn,
                  trace: t.trace.slice(-3),
                };
              }),
            ),
          );
      await pages[0]!.waitForTimeout(100);
    } else idle = 0;
  }
  return null;
};

const browser = await launch();
const a = await open(browser, "Ada", arg("server"));
const b = await open(browser, "Basil", arg("server2") ?? arg("server"));
if (arg("rules")) {
  // Set the mat via the lobby rules picker.
  const [cols, rows] = [
    arg("rules")!.match(/cols=(\d)/)?.[1],
    arg("rules")!.match(/rows=(\d)/)?.[1],
  ];
  if (cols && rows) {
    await a.getByRole("button", { name: "Change rules" }).click();
    await a.getByRole("radio", { name: `${cols} × ${rows}` }).click();
    await a.getByRole("button", { name: "Done" }).click();
  }
}
await playFriend(a, "Ada");
await shot(a, "lobby");
await a.getByRole("button", { name: "Create a room" }).click();
await a.waitForURL(/\/room\//);
const code = a.url().split("/room/")[1]!.slice(0, 5);
await a.waitForSelector(".code");
await shot(a, "pregame-host");

await playFriend(b, "Basil", "Ash and Salt");
await b.getByLabel("Room code").fill(code.toLowerCase());
await b.getByRole("button", { name: "Join" }).click();
await b.waitForURL(/\/room\//);
await b.waitForSelector(".code");
await a.waitForTimeout(400);
await shot(a, "pregame-both");

await a.getByRole("button", { name: "I'm ready" }).click();
await b.getByRole("button", { name: "I'm ready" }).click();
await a.waitForSelector(".table");
await b.waitForSelector(".table");
await a.waitForTimeout(600);
await shot(a, "start-a");
await shot(b, "start-b");

const end = await playOut([a, b], {
  refreshAtTurn: 7,
  shots: true,
  restartAtTurn: Number(arg("restart-at") ?? 12),
});
await a.waitForTimeout(700);
await shot(a, "finale-a");
await a.waitForTimeout(1500);
await shot(a, "end-a");
await shot(b, "end-b");
console.log("game 1:", JSON.stringify({ winner: end?.winner, turn: end?.turn, wrong }));

// Rematch (the finale clears itself; Escape skips it)
await a.keyboard.press("Escape");
await b.keyboard.press("Escape");
await a.getByRole("button", { name: "Rematch" }).click();
await a.waitForTimeout(300);
await shot(a, "rematch-waiting");
await b.getByRole("button", { name: "Rematch" }).click();
await a.waitForFunction(() => {
  const t = (
    Reflect.get(window, "__asterism") as { table?: { shown?: { winner: unknown; turn: number } } }
  )?.table;
  return t?.shown?.winner === null && t.shown.turn <= 2;
});
await a.waitForTimeout(600);
await shot(a, "rematch-start");

// A spectator joins mid-game.
const ctx = await browser.newContext({
  viewport: { width: w, height: h },
  ignoreHTTPSErrors: process.argv.includes("--insecure"),
});
await ctx.addInitScript(
  (srv) => {
    localStorage.setItem("asterism:hook", "1");
    if (srv) localStorage.setItem("asterism:server", srv);
  },
  arg("server") ?? "",
);
const spec = await ctx.newPage();
await spec.goto(`${base}/room/${code}`);
await spec.waitForSelector(".table");
await spec.waitForTimeout(600);
await shot(spec, "spectator");
await spec.getByRole("button", { name: "Other side" }).click();
await spec.waitForTimeout(500);
await shot(spec, "spectator-switched");
console.log("room", code);
await browser.close();
