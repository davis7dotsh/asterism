/**
 * What the browser scripts share: reading a table through its test hook, and making a move with
 * the mouse or the keyboard the way a person would.
 */
import type { Page } from "playwright";

export type Act =
  | { type: "play"; card: string; cell: { x: number; y: number }; placement: string; mat?: 0 | 1 }
  | { type: "flip"; card: string; reversed: boolean }
  | { type: "invoke"; path: string[] }
  | { type: "offer"; cards: [string, string] }
  | { type: "pickCard"; card: string }
  | { type: "pickCell"; cell: { x: number; y: number } }
  | { type: "mulligan" }
  | { type: "skip" }
  | { type: "skipRest" }
  | { type: "endTurn" };

export type Probe = {
  ready: boolean;
  /** Room version, so each action can wait for its own answer. -1 in practice. */
  version: number;
  winner: unknown;
  seat: number;
  turn: number;
  active: number;
  animating: boolean;
  prompt: { type: string; mat?: number; options?: ReadonlyArray<{ id: string } | string> } | null;
  /** What a good player would do now. Null while something plays or nobody waits for this seat. */
  hint: Act | null;
};

export const probe = (page: Page) =>
  page.evaluate(async (): Promise<Probe> => {
    const a = Reflect.get(window, "__asterism") as
      | {
          table: {
            shown: (Pick<Probe, "winner" | "seat" | "turn" | "active" | "prompt"> & object) | null;
            animating: boolean;
            seat: number | null;
            legal: unknown[];
          };
          hint: () => Promise<Act | null> | Act | null;
        }
      | undefined;
    const t = a?.table;
    const room = t ? Reflect.get(Reflect.get(t, "session") ?? {}, "state") : null;
    const version = typeof room === "object" && room ? Number(Reflect.get(room, "version")) : -1;
    const v = t?.shown;
    return {
      ready: !!v,
      version,
      winner: v?.winner ?? null,
      seat: t?.seat ?? -1,
      turn: v?.turn ?? 0,
      active: v?.active ?? -1,
      animating: t?.animating ?? false,
      prompt: v?.prompt ?? null,
      hint: v && !t.animating && t.legal.length ? await a!.hint() : null,
    };
  });

/** A point of a fanned hand card that no other card covers. Its foot hangs below the window. */
export const handAim = (page: Page, id: string) =>
  page.evaluate((id) => {
    const r = document.querySelector<HTMLElement>(`[data-hand="${id}"]`)?.getBoundingClientRect();
    if (!r) return null;
    const y = Math.min(r.top + r.height * 0.4, (r.top + innerHeight) / 2);
    const hits = Array.from({ length: 24 }, (_, i) => r.left + ((i + 0.5) / 24) * r.width).filter(
      (x) =>
        document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-hand]")?.dataset.hand === id,
    );
    // The middle of what is seen of it.
    const x = hits[hits.length >> 1];
    return x === undefined ? null : { x, y };
  }, id);

export const cardSel = (id: string) => `[data-card="${id}"]`;
export const spotSel = (mat: number, x: number, y: number) => `.cell[data-spot="${mat},${x},${y}"]`;

/** A choice, or a turn that begins, may first turn the view: act on a mat once it has come to rest. */
const clickStill = async (page: Page, sel: string) => {
  await atRest(page, sel);
  await page.locator(sel).first().click({ force: true });
};
const atRest = async (page: Page, sel: string) => {
  await page.waitForFunction((sel) => {
    const r = document.querySelector(sel)?.getBoundingClientRect();
    return !!r && r.left >= 0 && r.right <= innerWidth;
  }, sel);
  await (await page.$(sel))?.waitForElementState("stable");
};

export type How = "click" | "drag" | "keys";

const placementKey = async (page: Page, placement: string) => {
  if (placement === "reversed") await page.keyboard.press("r");
  if (placement === "down") await page.keyboard.press("f");
};

/** Walk the table's keyboard cursor to a cell with the arrow keys. False when it cannot be moved. */
const walkTo = async (page: Page, mat: number, x: number, y: number) => {
  const at = () =>
    page.evaluate(() => {
      const t = Reflect.get(Reflect.get(window, "__asterism"), "table") as {
        cursor: { mat: number; cell: { x: number; y: number } } | null;
        seat: number;
      };
      return { c: t.cursor, seat: t.seat };
    });
  for (let i = 0; i < 40; i++) {
    const { c, seat } = await at();
    if (c && c.mat === mat && c.cell.x === x && c.cell.y === y) return true;
    if (!c) await page.keyboard.press("ArrowUp");
    else if (c.mat !== mat) await page.keyboard.press(c.mat === seat ? "ArrowUp" : "ArrowDown");
    else if (c.cell.x !== x) await page.keyboard.press(c.cell.x < x ? "ArrowRight" : "ArrowLeft");
    else await page.keyboard.press(c.cell.y < y ? "ArrowDown" : "ArrowUp");
    if (!c && !(await at()).c) return false;
  }
  return false;
};

const spotOf = (page: Page, card: string) =>
  page.evaluate((card) => {
    const v = Reflect.get(Reflect.get(window, "__asterism"), "table").shown as {
      config: { cols: number };
      mats: ({ id: string } | null)[][];
    };
    for (const [mat, cells] of v.mats.entries()) {
      const i = cells.findIndex((s) => s?.id === card);
      if (i >= 0) return { mat, x: i % v.config.cols, y: Math.floor(i / v.config.cols) };
    }
    return null;
  }, card);

const viaKeys = async (page: Page, card: string) => {
  const s = await spotOf(page, card);
  if (s && (await walkTo(page, s.mat, s.x, s.y))) await page.keyboard.press("Enter");
};

/** In the lobby: choose a deck by its name, then open the friend dialog and say who you are. */
export const playFriend = async (page: Page, name: string, deck?: string) => {
  if (deck) await page.locator("button.deck").filter({ hasText: deck }).click();
  await page.getByRole("button", { name: "Play a friend" }).click();
  await page.getByLabel("Your name").fill(name);
};

/** Make one move through the page. */
export const perform = async (page: Page, s: Probe, how: How = "click") => {
  const a = s.hint!;
  // The opening hand lies over the table until it is kept.
  const opening = page.locator(".opening");
  if (a.type !== "mulligan" && (await opening.count())) {
    await page.keyboard.press("Enter");
    await opening.waitFor({ state: "detached" });
  }
  // A choice that has just opened takes no answer for a moment: that press was meant for the board.
  if (s.prompt) await page.waitForTimeout(150);
  const card = (id: string) => (how === "keys" ? viaKeys(page, id) : clickStill(page, cardSel(id)));
  const reach = async (id: string) => {
    const at = await handAim(page, id);
    if (!at) return null;
    // The card under the pointer grows and its neighbours stand aside: aim again once they have.
    await page.mouse.move(at.x, at.y);
    await page.waitForTimeout(220);
    const now = (await handAim(page, id)) ?? at;
    await page.mouse.move(now.x, now.y);
    return now;
  };
  const hand = async (id: string) => {
    const at = await reach(id);
    if (at) await page.mouse.click(at.x, at.y);
  };
  switch (a.type) {
    case "play": {
      const mat = a.mat ?? s.seat;
      const cell = page.locator(spotSel(mat, a.cell.x, a.cell.y));
      if (how === "keys") {
        const held = () =>
          page.evaluate(() => {
            const m = Reflect.get(Reflect.get(window, "__asterism"), "table").mode;
            return m.t === "play" ? (m.card as string) : null;
          });
        for (let i = 0; i < 40 && (await held()) !== a.card; i++) await page.keyboard.press("d");
        await placementKey(page, a.placement);
        if (await walkTo(page, mat, a.cell.x, a.cell.y)) await page.keyboard.press("Enter");
        return;
      }
      if (how === "drag") {
        const at = await reach(a.card);
        if (!at) return;
        await page.mouse.down();
        await page.mouse.move(at.x, at.y - 70, { steps: 4 });
        await placementKey(page, a.placement);
        // Picking a card up may turn the view to its mat: aim once the cell has come to rest.
        await page.waitForTimeout(380);
        await atRest(page, spotSel(mat, a.cell.x, a.cell.y));
        const t = (await cell.boundingBox())!;
        await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2, { steps: 6 });
        return page.mouse.up();
      }
      await hand(a.card);
      await placementKey(page, a.placement);
      return clickStill(page, spotSel(mat, a.cell.x, a.cell.y));
    }
    case "flip":
      await card(a.card);
      if (a.reversed) await page.keyboard.press("r");
      return page.keyboard.press("f");
    case "invoke":
      for (const id of a.path) await card(id);
      return page.keyboard.press("r");
    case "offer":
      await page.keyboard.press("o");
      for (const id of a.cards) await hand(id);
      return page.keyboard.press("r");
    case "mulligan":
      return page.keyboard.press("r");
    case "pickCard":
      if (s.prompt?.type === "chooseDeckCard") {
        const i = (s.prompt.options ?? []).findIndex(
          (o) => typeof o === "object" && o.id === a.card,
        );
        return page.locator(".choice-card").nth(Math.max(0, i)).click();
      }
      return s.prompt?.type === "chooseHandCard" ? hand(a.card) : card(a.card);
    case "pickCell": {
      const mat = s.prompt?.mat ?? s.seat;
      if (how === "keys") {
        if (await walkTo(page, mat, a.cell.x, a.cell.y)) await page.keyboard.press("Enter");
        return;
      }
      return clickStill(page, spotSel(mat, a.cell.x, a.cell.y));
    }
    case "skip":
      return page.keyboard.press("s");
    case "skipRest":
      return page.keyboard.press("Shift+S");
    case "endTurn":
      // The page ignores E in the first moments of a turn, in case it was meant for the last one.
      await page.waitForTimeout(700);
      await page.keyboard.press("e");
      // With something left to do the table asks twice.
      return page
        .evaluate(() => {
          const t = Reflect.get(Reflect.get(window, "__asterism"), "table");
          return t.myTurn && !t.animating;
        })
        .then((still) => (still ? page.keyboard.press("e") : undefined));
  }
};
