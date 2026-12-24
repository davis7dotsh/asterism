// Every lesson can be solved with the real rules, and the first thing a newcomer would try
// wrong is caught. Card changes break lessons silently: this is where it shows.
import { Result } from "effect";
import { applyAction } from "@asterism/game";
import { expect, test } from "vite-plus/test";
import {
  LESSONS,
  type Lesson,
  type Move,
  type Play,
  boardOf,
  nextMove,
  offer,
  pickTheirs,
  play,
  trace,
  verdictOf,
} from "./lessons.ts";

/** The first thing a newcomer would try that does not do it. */
const WRONG: Record<string, ReadonlyArray<Move>> = {
  link: [play("saltline.root", 2, 2)],
  invoke: [trace("wick.ember", "saltline.root", "dawnbell.root")],
  turn: [play("threshold.root", 3, 2)],
  resonate: [trace("wick.ember", "saltline.root", "survey-chain.veil", "cinder-vow.ember")],
  break: [trace("saltline.root", "shroud.veil"), pickTheirs("wick.ember")],
  offer: [offer("saltline.root", "cairn.root")],
  win: [trace("dawnbell.root", "cinder-vow.ember", "survey-chain.root")],
};

/** The verdict after each step. */
const verdicts = (lesson: Lesson, steps: ReadonlyArray<Move>) => {
  let now: Play = { state: boardOf(lesson), events: [] };
  return steps.map((step) => {
    const action = step(now);
    if (!action) return "no such move";
    const r = applyAction(now.state, 0, action);
    if (Result.isFailure(r)) return r.failure.message;
    now = { state: r.success.state, events: [...now.events, ...r.success.events] };
    return verdictOf(lesson, now);
  });
};

test.each(LESSONS)("$id", (lesson) => {
  const start: Play = { state: boardOf(lesson), events: [] };
  expect(verdictOf(lesson, start)).toBe("playing");
  const all = [...lesson.way.slice(1).map(() => "playing"), "done"];
  expect(verdicts(lesson, lesson.way)).toEqual(all);
  // Following Hint from the start is the same way.
  const hinted = lesson.way.map((): Move => (p) => nextMove(lesson, p));
  expect(verdicts(lesson, hinted)).toEqual(all);
  expect(verdicts(lesson, WRONG[lesson.id]!).at(-1)).toBe("missed");
});
