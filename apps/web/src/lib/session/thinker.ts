import {
  type Action,
  type BotLevel,
  type PlayerView,
  botFor,
  legalActions,
  stateFromView,
} from "@asterism/game";
import type { Ask } from "./bot.worker.ts";

/**
 * The bot, thinking in a worker: a hard position takes it longer than a frame. Where a worker
 * cannot run it thinks in the page instead.
 */
export const createThinker = () => {
  const here = (view: PlayerView, level: BotLevel, seed: number) => {
    const legal = legalActions(stateFromView(view), view.seat);
    return legal.length ? botFor(level)(view, legal, seed) : null;
  };
  let worker: Worker | null =
    typeof Worker === "undefined"
      ? null
      : new Worker(new URL("./bot.worker.ts", import.meta.url), { type: "module" });
  let ids = 0;
  const open = new Map<number, { readonly ask: Ask; readonly done: (a: Action | null) => void }>();
  worker?.addEventListener("message", (e: MessageEvent<{ id: number; action: Action | null }>) => {
    open.get(e.data.id)?.done(e.data.action);
    open.delete(e.data.id);
  });
  worker?.addEventListener("error", () => {
    worker = null;
    for (const { ask, done } of open.values()) done(here(ask.view, ask.level, ask.seed));
    open.clear();
  });
  return {
    think: (view: PlayerView, level: BotLevel, seed: number) =>
      new Promise<Action | null>((done) => {
        if (!worker) return done(here(view, level, seed));
        const ask: Ask = { id: ++ids, view, level, seed };
        open.set(ask.id, { ask, done });
        worker.postMessage(ask);
      }),
    stop: () => {
      worker?.terminate();
      open.clear();
    },
  };
};
