// Every lesson can be solved with the real rules, and the first thing a newcomer would try
// wrong is caught. Card changes break lessons silently: this is where it shows.
import { Result } from "effect";
import { type Action, type Placement, applyAction, legalActions } from "@asterism/game";
import { expect, test } from "vite-plus/test";
import { LESSONS, type Play, boardOf, verdictOf } from "./lessons.ts";

type Step = (play: Play) => Action;

const held = ({ state }: Play, def: string) =>
  state.players[0].hand.find((id) => state.cards[id]!.def === def)!;
const laid = ({ state }: Play, def: string, seat: 0 | 1 = 0) =>
  state.mats[seat].find((s) => s?.def === def)!.id;

const play =
  (def: string, x: number, y: number, placement: Placement = "upright"): Step =>
  (p) => ({ type: "play", card: held(p, def), cell: { x, y }, placement });
const trace =
  (...defs: string[]): Step =>
  (p) => ({ type: "invoke", path: defs.map((d) => laid(p, d)) });
const flipTheirs =
  (def: string): Step =>
  (p) => ({ type: "pickCard", card: laid(p, def, 1) });
const offer =
  (a: string, b: string): Step =>
  (p) => ({ type: "offer", cards: [held(p, a), held(p, b)] });

const LINES: Record<string, { right: Step[]; wrong: Step[] }> = {
  link: { right: [play("saltline.root", 5, 1)], wrong: [play("saltline.root", 2, 2)] },
  invoke: {
    right: [trace("dawnbell.root", "saltline.root", "wick.ember")],
    wrong: [trace("wick.ember", "saltline.root", "dawnbell.root")],
  },
  turn: {
    right: [play("threshold.root", 3, 2, "reversed")],
    wrong: [play("threshold.root", 3, 2)],
  },
  resonate: {
    right: [trace("cinder-vow.ember", "survey-chain.veil", "saltline.root", "wick.ember")],
    wrong: [trace("wick.ember", "saltline.root", "survey-chain.veil", "cinder-vow.ember")],
  },
  break: {
    right: [trace("saltline.root", "shroud.veil"), flipTheirs("hedge-charm.tide")],
    wrong: [trace("saltline.root", "shroud.veil"), flipTheirs("wick.ember")],
  },
  offer: {
    right: [
      offer("undertow.tide", "cairn.root"),
      play("saltline.root", 2, 1),
      play("shroud.root", 7, 1),
    ],
    wrong: [offer("saltline.root", "cairn.root")],
  },
  win: {
    right: [
      trace("cinder-vow.ember", "dawnbell.root", "saltline.root", "threshold.veil"),
      play("shroud.root", 1, 1),
      play("far-lantern.veil", 3, 1),
      play("chalk-sigil.ember", 5, 1),
    ],
    wrong: [trace("dawnbell.root", "saltline.root", "threshold.veil")],
  },
};

/** The verdict after each step. */
const verdicts = (lesson: (typeof LESSONS)[number], steps: Step[]) => {
  let now: Play = { state: boardOf(lesson), events: [] };
  return steps.map((step) => {
    const r = applyAction(now.state, 0, step(now));
    if (Result.isFailure(r)) return r.failure.message;
    now = { state: r.success.state, events: [...now.events, ...r.success.events] };
    return verdictOf(lesson, now);
  });
};

test.each(LESSONS)("$id", (lesson) => {
  const { right, wrong } = LINES[lesson.id]!;
  const start = boardOf(lesson);
  expect(verdictOf(lesson, { state: start, events: [] })).toBe("playing");
  expect(legalActions(start, 0).length).toBeGreaterThan(1);
  const ok = verdicts(lesson, right);
  expect(ok).toEqual([...right.slice(1).map(() => "playing"), "done"]);
  expect(verdicts(lesson, wrong).at(-1)).toBe("missed");
});
