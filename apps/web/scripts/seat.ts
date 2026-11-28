/**
 * One browser seat in a room someone else created (e.g. with the play CLI): join by code
 * through the lobby, ready up, then play every move with real clicks (moves picked by the
 * heuristic bot through the test hook) until the game ends.
 *   bun scripts/seat.ts <base-url> <CODE> [--name=Basil] [--deck=choir] [--size=1440x900] [--tag=seat]
 */
import { launch } from "./browser.ts";

const [base = "http://localhost:5281", code = ""] = process.argv
  .slice(2)
  .filter((a) => !a.startsWith("--"));
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const [w, h] = (arg("size") ?? "1440x900").split("x").map(Number) as [number, number];
const out = process.env.SHOTS_DIR ?? "/tmp/shots";
const tag = arg("tag") ?? "seat";
let n = 0;

const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: w, height: h } });
await ctx.addInitScript(
  (srv) => {
    localStorage.setItem("asterism:hook", "1");
    if (srv) localStorage.setItem("asterism:server", srv);
  },
  arg("server") ?? "",
);
const page = await ctx.newPage();
page.on("pageerror", (e) => console.error("pageerror", e.message));
const shot = (name: string) =>
  page.screenshot({ path: `${out}/${tag}-${String(++n).padStart(2, "0")}-${name}.png` });

await page.goto(base);
await page.getByLabel("Your name").fill(arg("name") ?? "Basil");
const deckName = arg("deck");
if (deckName) await page.locator("button.deck").filter({ hasText: deckName }).click();
await page.getByLabel("Room code").fill(code);
await page.getByRole("button", { name: "Join" }).click();
await page.waitForURL(/\/room\//);
await page.getByRole("button", { name: "I'm ready" }).click();
await page.waitForSelector(".table", { timeout: 600_000 });
await shot("start");

type Act = {
  type: string;
  card?: string;
  cell?: { x: number; y: number };
  placement?: string;
  mat?: number;
  reversed?: boolean;
  path?: string[];
};
for (let i = 0; i < 20000; i++) {
  const s = await page.evaluate(() => {
    const a = Reflect.get(window, "__asterism") as
      | {
          table: {
            shown: {
              winner: unknown;
              turn: number;
              prompt: { type: string; mat?: number } | null;
            } | null;
            animating: boolean;
            seat: number | null;
            legal: unknown[];
          };
          hint: () => unknown;
        }
      | undefined;
    const t = a?.table;
    return {
      winner: t?.shown?.winner ?? null,
      turn: t?.shown?.turn ?? 0,
      prompt: t?.shown?.prompt ?? null,
      seat: t?.seat ?? -1,
      animating: t?.animating ?? true,
      hint: t && t.legal.length && !t.animating ? (a!.hint() as Act) : null,
    };
  });
  if (s.winner !== null) break;
  if (i % 80 === 0)
    console.log(
      "probe",
      JSON.stringify({
        turn: s.turn,
        seat: s.seat,
        animating: s.animating,
        prompt: s.prompt?.type ?? null,
        hint: s.hint,
      }),
    );
  if (!s.hint) {
    await page.waitForTimeout(250);
    continue;
  }
  const a = s.hint;
  const card = (id: string) => page.locator(`[data-card="${id}"]`);
  const spot = (mat: number, x: number, y: number) =>
    page.locator(`.cell[data-spot="${mat},${x},${y}"]`);
  try {
    if (a.type === "play") {
      await page
        .locator(`[data-hand="${a.card}"]`)
        .click({ force: true, position: { x: 10, y: 20 } });
      if (a.placement === "reversed") await page.keyboard.press("r");
      if (a.placement === "down") await page.keyboard.press("f");
      await spot(a.mat ?? s.seat, a.cell!.x, a.cell!.y).click({ force: true });
    } else if (a.type === "flip") {
      await card(a.card!).click({ force: true });
      if (a.reversed) await page.keyboard.press("r");
      await page.keyboard.press("Enter");
    } else if (a.type === "invoke") {
      for (const id of a.path!) await card(id).click({ force: true });
      await page.keyboard.press("Enter");
    } else if (a.type === "pickCard") {
      if (s.prompt?.type === "chooseDeckCard") await page.locator(".choice-card").first().click();
      else await card(a.card!).click({ force: true });
    } else if (a.type === "pickCell") {
      await spot(s.prompt?.mat ?? s.seat, a.cell!.x, a.cell!.y).click({ force: true });
    } else if (a.type === "skip") {
      await page.getByRole("button", { name: "Skip" }).first().click();
    } else if (a.type === "endTurn") {
      await page.keyboard.press("e");
      if (s.turn % 6 === 0) await shot(`turn${s.turn}`);
    }
  } catch (e) {
    console.error("act failed", JSON.stringify(a), String(e).split("\n")[0]);
  }
  await page.waitForTimeout(120);
}
await page.waitForTimeout(2000);
await shot("end");
console.log("browser seat done");
await browser.close();
