/**
 * One browser seat in a room someone else created (e.g. with the play CLI): join by code
 * through the lobby, ready up, then play every move with real clicks (moves picked by the
 * heuristic bot through the test hook) until the game ends.
 *   bun scripts/seat.ts <base-url> <CODE> [--name=Basil] [--deck=choir] [--size=1440x900] [--tag=seat]
 */
import { launch } from "./browser.ts";
import { perform, playFriend, probe } from "./hands.ts";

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
await playFriend(page, arg("name") ?? "Basil", arg("deck"));
await page.getByLabel("Room code").fill(code);
await page.getByRole("button", { name: "Join" }).click();
await page.waitForURL(/\/room\//);
await page.getByRole("button", { name: "I'm ready" }).click();
await page.waitForSelector(".table", { timeout: 600_000 });
await shot("start");

for (let i = 0; i < 20000; i++) {
  const s = await probe(page);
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
  await perform(page, s).catch((e: Error) =>
    console.error("act failed", JSON.stringify(s.hint), e.message.split("\n")[0]),
  );
  if (s.hint.type === "endTurn" && s.turn % 6 === 0) await shot(`turn${s.turn}`);
  await page.waitForTimeout(120);
}
await page.waitForTimeout(2000);
await shot("end");
console.log("browser seat done");
await browser.close();
