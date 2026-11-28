/**
 * Two browsers, one room, through the real UI: create → join by code → ready → play (each
 * side's moves picked by the heuristic bot, performed with clicks and keys) → a mid-game
 * refresh → win → rematch. Needs the server running.
 *   bun scripts/duel.ts <base-url> [--size=1440x900] [--rules=cols=6&rows=4]
 *     [--server2=ws://host:4511/rpc]   point Basil's browser at a second server instance
 *     [--restart="docker compose -p asterism-x restart server"]   run mid-game (turn 12)
 * Works against production builds too: the test hook is switched on through localStorage.
 */
import type { Browser, Page } from "playwright";
import { execSync } from "node:child_process";
import { launch } from "./browser.ts";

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
  await ctx.addInitScript((srv) => {
    localStorage.setItem("asterism:hook", "1");
    if (srv) localStorage.setItem("asterism:server", srv);
  }, server ?? "");
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error(name, "pageerror", e.message));
  await page.goto(base);
  await page.getByLabel("Your name").fill(name);
  return page;
};

type Act =
  | { type: "play"; card: string; cell: { x: number; y: number }; placement: string; mat?: 0 | 1 }
  | { type: "flip"; card: string; reversed: boolean }
  | { type: "invoke"; path: string[] }
  | { type: "pickCard"; card: string }
  | { type: "pickCell"; cell: { x: number; y: number } }
  | { type: "skip" }
  | { type: "endTurn" };

type Probe = {
  ready: boolean;
  /** Room version, so each action waits for its own answer before the next probe. */
  version: number;
  winner: unknown;
  seat: number;
  animating: boolean;
  prompt: { type: string; mat?: number } | null;
  hint: Act | null;
  turn: number;
};

const probe = (page: Page) =>
  page.evaluate((): Probe => {
    const a = Reflect.get(window, "__asterism") as
      | {
          table: {
            shown: {
              winner: unknown;
              seat: number;
              turn: number;
              prompt: Probe["prompt"];
              hand: { id: string }[];
            } | null;
            animating: boolean;
            seat: number | null;
            legal: unknown[];
          };
          hint: () => unknown;
        }
      | undefined;
    const t = a?.table;
    const room = t ? Reflect.get(Reflect.get(t, "session") ?? {}, "state") : null;
    const version = typeof room === "object" && room ? Number(Reflect.get(room, "version")) : -1;
    if (!t?.shown)
      return {
        ready: false,
        version,
        winner: null,
        seat: -1,
        animating: false,
        prompt: null,
        hint: null,
        turn: 0,
      };
    return {
      ready: true,
      version,
      winner: t.shown.winner,
      seat: t.seat ?? -1,
      animating: t.animating,
      prompt: t.shown.prompt,
      hint: t.legal.length ? (a!.hint() as Act) : null,
      turn: t.shown.turn,
    };
  });

const perform = async (page: Page, s: Probe) => {
  const a = s.hint!;
  const card = (id: string) => page.locator(`[data-card="${id}"]`);
  const spot = (mat: number, x: number, y: number) =>
    page.locator(`.cell[data-spot="${mat},${x},${y}"]`);
  switch (a.type) {
    case "play": {
      // Click the part of the card the fan leaves visible: from its left edge to where the
      // next card starts. Fanned cards are rotated and overlap.
      const at = await page.evaluate((id) => {
        const els = [...document.querySelectorAll<HTMLElement>("[data-hand]")];
        const i = els.findIndex((e) => e.dataset.hand === id);
        const r = els[i]!.getBoundingClientRect();
        const next = els[i + 1]?.getBoundingClientRect();
        const right = next ? Math.min(r.right, next.left) : r.right;
        // Hand cards hang below the window: aim at the part that is on screen.
        // The last card has no neighbour: aim near its centre line, where a tilted card always is.
        const x = next ? (r.left + right) / 2 : (r.left + r.right) / 2;
        const y = Math.min(r.top + r.height * (next ? 0.5 : 0.3), (r.top + innerHeight) / 2);
        const hit = document.elementFromPoint(x, y);
        const on =
          hit?.closest<HTMLElement>("[data-hand]")?.dataset.hand ?? hit?.className ?? "nothing";
        return { x, y, on: String(on), n: els.length, i };
      }, a.card);
      if (at.on !== a.card) console.log("aim", a.card, "hits", at.on, "card", at.i, "of", at.n);
      await page.mouse.click(at.x, at.y);
      if (a.placement === "reversed") await page.keyboard.press("r");
      if (a.placement === "down") await page.keyboard.press("f");
      const t = spot(a.mat ?? s.seat, a.cell.x, a.cell.y);
      await t.hover({ force: true });
      const over = await t.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        const mode = (window as unknown as { __asterism?: { table: { mode: { t: string } } } })
          .__asterism?.table.mode.t;
        return {
          same: hit === el || el.contains(hit),
          hit: hit ? `${hit.tagName}.${String(hit.className).slice(0, 60)}` : "nothing",
          mode,
        };
      });
      if (!over.same || over.mode !== "play")
        console.log("cell", JSON.stringify(a.cell), "covered by", over.hit, "mode", over.mode);
      await t.click({ force: true });
      return;
    }
    case "flip":
      await card(a.card).click({ force: true });
      if (a.reversed) await page.keyboard.press("r");
      return page.keyboard.press("Enter");
    case "invoke":
      for (const id of a.path) await card(id).click({ force: true });
      return page.keyboard.press("Enter");
    case "pickCard":
      if (s.prompt?.type === "chooseDeckCard") return page.locator(".choice-card").first().click();
      return card(a.card).click({ force: true });
    case "pickCell":
      return spot(s.prompt?.mat ?? s.seat, a.cell.x, a.cell.y).click({ force: true });
    case "skip":
      return page.getByRole("button", { name: "Skip" }).first().click();
    case "endTurn":
      return page.keyboard.press("e");
  }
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
const a = await open(browser, "Ada");
const b = await open(browser, "Basil", arg("server2"));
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
await shot(a, "lobby");
await a.getByRole("button", { name: "Create a room" }).click();
await a.waitForURL(/\/room\//);
const code = a.url().split("/room/")[1]!.slice(0, 5);
await a.waitForSelector(".code");
await shot(a, "pregame-host");

await b.getByLabel("Room code").fill(code.toLowerCase());
await b.locator("button.deck").filter({ hasText: "Ash and Salt" }).click();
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
console.log("game 1:", JSON.stringify({ winner: end?.winner, turn: end?.turn }));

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
await ctx.addInitScript(() => localStorage.setItem("asterism:hook", "1"));
const spec = await ctx.newPage();
await spec.goto(`${base}/room/${code}`);
await spec.waitForSelector(".table");
await spec.waitForTimeout(600);
await shot(spec, "spectator");
await spec.getByRole("button", { name: /^Watch from/ }).click();
await spec.waitForTimeout(500);
await shot(spec, "spectator-switched");
console.log("room", code);
await browser.close();
