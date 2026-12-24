import {
  type BotLevel,
  type PlayerView,
  botFor,
  legalActions,
  stateFromView,
} from "@asterism/game";

/** What the bot is asked: its own view, so it can see no more here than it could anywhere. */
export type Ask = {
  readonly id: number;
  readonly view: PlayerView;
  readonly level: BotLevel;
  readonly seed: number;
};

self.addEventListener("message", ({ data }: MessageEvent<Ask>) => {
  const legal = legalActions(stateFromView(data.view), data.view.seat);
  const action = legal.length ? botFor(data.level)(data.view, legal, data.seed) : null;
  self.postMessage({ id: data.id, action });
});
