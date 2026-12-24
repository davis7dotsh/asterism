/**
 * Play practice games through the real UI and check the table while doing it: a good bot picks
 * each move, the script makes it with clicks, drags or keys. Reports page errors, moves that did
 * something other than was meant, and any moment the board at rest is not the engine's view.
 *   bun scripts/play.ts <base-url> [--size=1440x900] [--rules=cols=6&rows=4] [--max=400]
 *     [--deck=orrery] [--vs=choir] [--games=1] [--speed=slow|normal|fast|instant] [--motion=reduced]
 *     [--how=mixed|click|drag|keys] [--rush] presses during animations, as someone in a hurry does
 *     [--shots] screenshots along the way, to SHOTS_DIR  [--slow] prints the longest frames
 */
import type { Page } from "playwright";
import { launch } from "./browser.ts";
import { type How, perform, probe } from "./hands.ts";

const base = process.argv[2] ?? "http://localhost:5281";
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const flag = (k: string) => process.argv.includes(`--${k}`);
const [w, h] = (arg("size") ?? "1440x900").split("x").map(Number) as [number, number];
const out = process.env.SHOTS_DIR ?? "/tmp/shots";
const tag = arg("tag") ?? "play";
const max = Number(arg("max") ?? 600);

const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: w, height: h } });
await ctx.addInitScript(
  ([speed, motion]) => {
    localStorage.setItem("asterism:hook", "1");
    // The script decides when a turn ends.
    localStorage.setItem("asterism:play", JSON.stringify({ speed, motion, autoEnd: false }));
  },
  [arg("speed") ?? "normal", arg("motion") ?? "full"] as const,
);

const RELOADED = "loaded again";
const atTable = (page: Page) =>
  page.waitForFunction(
    () => !!Reflect.get(Reflect.get(window, "__asterism") ?? {}, "table")?.shown,
  );

/** Watch the table from inside the page: what was sent, which cues went by, and what looks wrong. */
const watch = (page: Page) =>
  page.evaluate(() => {
    const table = Reflect.get(Reflect.get(window, "__asterism"), "table") as {
      session: { act: (a: unknown) => Promise<void>; view: unknown };
      cues: { on: (fn: (cue: { t: string; why?: string }) => void) => void };
      shown: unknown;
      animating: boolean;
      press: () => boolean;
    };
    const w = {
      sent: [] as unknown[],
      cues: {} as Record<string, number>,
      wrong: 0,
      /** The last reason the table gave for ignoring a press. */
      refused: "",
      rests: 0,
      longest: 0,
      batches: [] as number[],
    };
    Reflect.set(window, "__watch", w);
    Reflect.set(window, "__watched", table);
    const act = table.session.act.bind(table.session);
    table.session.act = (a) => (w.sent.push(a), act(a));
    table.cues.on((cue) => {
      w.cues[cue.t] = (w.cues[cue.t] ?? 0) + 1;
      if (cue.why) w.refused = cue.why;
    });
    let was = false;
    let began = 0;
    let shown: unknown = null;
    let last = performance.now();
    const look = () => {
      const now = performance.now();
      w.longest = Math.max(w.longest, now - last);
      last = now;
      if (table.animating && !was) began = now;
      if (!table.animating && was) w.batches.push(Math.round(now - began));
      // At the Instant speed nothing is ever seen moving: a new board counts as coming to rest too.
      if (!table.animating && table.shown !== shown) {
        shown = table.shown;
        w.rests++;
        // At rest the board is the engine's view and nothing else.
        const [a, b] = [JSON.stringify(table.shown), JSON.stringify(table.session.view)];
        if (a !== b) {
          let at = 0;
          while (a[at] === b[at]) at++;
          w.wrong++;
          console.error(
            `board is not the view: ${a.slice(at - 60, at + 60)} | ${b.slice(at - 60, at + 60)}`,
          );
        }
      }
      was = table.animating;
      requestAnimationFrame(look);
    };
    look();
  });
type Watch = {
  sent: unknown[];
  cues: Record<string, number>;
  wrong: number;
  refused: string;
  rests: number;
  longest: number;
  batches: number[];
};
const watched = (page: Page) =>
  page.evaluate(() => {
    const w: unknown = Reflect.get(window, "__watch");
    // Loaded again, or only the table was: either way it is a new one that nobody watches yet.
    const now = Reflect.get(Reflect.get(window, "__asterism") ?? {}, "table");
    if (!w || Reflect.get(window, "__watched") !== now) throw new Error(RELOADED);
    return structuredClone(w);
  }) as Promise<Watch>;

let failed = false;
for (let game = 0; game < Number(arg("games") ?? 1); game++) {
  const page = await ctx.newPage();
  let errors = 0;
  const fail = (from: string, text: string) => {
    errors++;
    console.error(from, text.slice(0, 400));
  };
  page.on("pageerror", (e) => fail("pageerror", e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().startsWith("Failed to load resource"))
      fail("console", m.text());
  });
  const rules = arg("rules") ? `&${arg("rules")}` : "";
  await page.goto(
    `${base}/practice?deck=${arg("deck") ?? "orrery"}&vs=${arg("vs") ?? "choir"}${rules}`,
  );
  await atTable(page);
  await watch(page);

  const seen = new Set<string>();
  const shot = async (name: string) => {
    if (!flag("shots") || seen.has(name)) return;
    seen.add(name);
    const n = String(seen.size).padStart(2, "0");
    await page.screenshot({ path: `${out}/${tag}-${n}-${name}.png` });
  };
  const ways: How[] = ["click", "drag", "keys"];
  const done: Record<string, number> = {};
  let missed = 0;
  let turns = 0;
  let steps = 0;
  let rushed = 0;
  let idle = 0;
  let loads = 0;
  /** One look at the table, and a move if it waits for one. False once there is nothing more to do. */
  const step = async () => {
    const s = await probe(page);
    if (s.winner !== null && !s.animating) return false;
    if (!s.hint) {
      idle++;
      if (flag("rush") && s.animating && idle % 5 === 0) {
        await page.mouse.click(w - 4, h / 2);
        rushed = Date.now();
      }
      await page.waitForTimeout(60);
      return true;
    }
    // A press that hurried the table keeps the board from hearing the next one for a moment.
    if (Date.now() - rushed < 400) {
      await page.waitForTimeout(100);
      return true;
    }
    idle = 0;
    steps++;
    const picked = arg("how") ?? "mixed";
    const how = picked === "mixed" ? ways[steps % 3]! : (picked as How);
    const a = s.hint;
    if (s.prompt) await shot(s.prompt.type);
    const before = (await watched(page)).sent.length;
    await perform(page, s, how).catch((e: Error) => console.error("could not", a.type, e.message));
    const landed = await page
      .waitForFunction((n) => Reflect.get(window, "__watch").sent.length > n, before, {
        timeout: 1500,
        polling: 30,
      })
      .then(() => true)
      .catch(() => false);
    const { sent, refused } = await watched(page);
    done[a.type] = (done[a.type] ?? 0) + 1;
    if (!landed || JSON.stringify(sent[before]) !== JSON.stringify(a)) {
      missed++;
      const at = await page.evaluate(() => {
        const t = Reflect.get(Reflect.get(window, "__asterism"), "table");
        const { mode, prompt, cursor, hover, animating, trace } = t;
        return { mode, prompt, cursor, hover, animating, trace: trace.slice(-3) };
      });
      console.error(`meant (${how})`, JSON.stringify(a), "sent", JSON.stringify(sent[before]));
      console.error("  table", JSON.stringify({ ...at, refused }));
      await shot(`missed-${missed}`);
      if (missed > 12) return false;
      // Do it anyway, so one miss does not end the game.
      if (!landed)
        await page.evaluate((a) => {
          const t = Reflect.get(Reflect.get(window, "__asterism"), "table");
          t.cancel();
          t.act(a);
        }, a);
    }
    if (a.type === "invoke" && a.path.length > 2) {
      await page.waitForTimeout(500);
      await shot("invoke");
    }
    if (a.type === "endTurn") await shot(`turn${++turns * 2}`);
    return true;
  };
  /** A dev server that saw a file change loads the page again; the game goes on where it was. */
  const resume = async (e: Error) => {
    await atTable(page);
    if (await watched(page).catch(() => null)) throw e;
    loads++;
    await watch(page);
    return true;
  };
  while (steps < max && idle < 400 && (await step().catch(resume)));
  await page.waitForTimeout(900);
  await shot("victory");
  await page.waitForTimeout(3000);
  await shot("end");
  const s = await probe(page);
  if (!(await watched(page).catch(() => null))) await watch(page);
  const seenAll = await watched(page);
  if (s.winner === null) console.error("the game did not end");
  failed ||= errors + missed + seenAll.wrong > 0 || s.winner === null;
  console.log(
    JSON.stringify({
      winner: s.winner,
      turn: s.turn,
      steps,
      done,
      errors,
      missed,
      wrong: seenAll.wrong,
      ...(loads ? { loads } : {}),
      rests: seenAll.rests,
      ...(flag("slow") ? { longestFrame: Math.round(seenAll.longest) } : {}),
      longestBatch: Math.max(0, ...seenAll.batches),
      cues: seenAll.cues,
    }),
  );
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
