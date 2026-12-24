import { Result } from "effect";
import {
  type Action,
  type GameEvent,
  type PlayerView,
  applyAction,
  eventsFor,
  viewFor,
} from "@asterism/game";
import type { Batch, GameSession } from "#lib/session/types.ts";
import { settings } from "#lib/game/settings.svelte.ts";
import { lessonsDone } from "./done.svelte.ts";
import { LESSONS, type Play, type Verdict, boardOf, verdictOf } from "./lessons.ts";

/** How long the table takes to show these events, at most: what it plays for each, and a breath. */
const timeToShow = (events: ReadonlyArray<GameEvent>) => {
  const beats = events.reduce(
    (ms, e) => ms + (e.type === "invoked" ? 420 : e.type === "effect" ? 560 : e.type === "skipped" ? 260 : 0),
    0,
  );
  return Math.min(beats, 4200) * settings.pace + 250;
};

/**
 * The lessons, played on the real table with the real rules and nobody across it. Moving to
 * another lesson, or starting one again, is a fresh board for the same table.
 */
export class LessonSession implements GameSession {
  readonly connection = "local" as const;
  readonly rematchPending = false;
  readonly seat = 0 as const;
  /** The turn never ends by itself: a finished lesson stays on the table until Next. */
  readonly autoEnd = false;
  readonly seats;
  error = $state<string | null>(null);
  at = $state(0);
  /** How the lesson stands as the table shows it: it changes once the last move has played out. */
  verdict = $state<Verdict>("playing");
  /** Missed since the lesson began: its hint stays up on the next try. */
  helped = $state(false);
  /** Counts fresh boards, so the page can bring each one into view. */
  deals = $state(0);
  #play = $state.raw<Play>({ state: boardOf(LESSONS[0]!), events: [] });
  #listeners = new Set<(b: Batch) => void>();
  #timer: ReturnType<typeof setTimeout> | null = null;

  constructor(name: string, at: number) {
    this.seats = [
      { name, present: true, bot: false },
      { name: "Bot", present: true, bot: true },
    ] as const;
    this.at = at;
    this.#play = { state: boardOf(this.lesson), events: [] };
  }

  get lesson() {
    return LESSONS[this.at]!;
  }

  get last() {
    return this.at === LESSONS.length - 1;
  }

  get view(): PlayerView {
    return viewFor(this.#play.state, this.seat);
  }

  act(action: Action) {
    // There is no next turn here. Ending this one without the goal is a miss; after it, nothing.
    if (action.type === "endTurn") {
      if (this.verdict === "playing") this.#rule("missed");
      return Promise.resolve();
    }
    const before = this.#play;
    const r = applyAction(before.state, this.seat, action);
    if (Result.isFailure(r)) {
      this.error = r.failure.message;
      return Promise.resolve();
    }
    this.error = null;
    const events = eventsFor(r.success.events, this.seat);
    this.#play = { state: r.success.state, events: [...before.events, ...events] };
    for (const fn of this.#listeners) fn({ view: this.view, events, resync: false });
    // Finished is finished: moves made after it are for fun.
    const verdict = this.verdict === "done" ? "done" : verdictOf(this.lesson, this.#play);
    if (verdict !== this.verdict) this.#ruleIn(verdict, timeToShow(events));
    return Promise.resolve();
  }

  #ruleIn(verdict: Verdict, ms: number) {
    this.#stop();
    this.#timer = setTimeout(() => this.#rule(verdict), ms);
  }

  #rule(verdict: Verdict) {
    this.#stop();
    this.verdict = verdict;
    if (verdict === "missed") this.helped = true;
    if (verdict === "done") lessonsDone.mark(this.lesson.id);
  }

  #stop() {
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
  }

  #deal() {
    this.#stop();
    this.#play = { state: boardOf(this.lesson), events: [] };
    this.verdict = "playing";
    this.deals++;
    this.error = null;
    for (const fn of this.#listeners)
      fn({ view: this.view, events: [], resync: true, history: [] });
  }

  retry() {
    this.#deal();
  }

  go(at: number) {
    this.at = at;
    this.helped = false;
    this.#deal();
  }

  /** The table's own Rematch, after the lesson that wins the game. */
  rematch() {
    this.#deal();
  }

  subscribe(fn: (b: Batch) => void) {
    this.#listeners.add(fn);
    fn({ view: this.view, events: [], resync: true, history: [] });
    return () => {
      this.#listeners.delete(fn);
    };
  }

  dispose() {
    this.#stop();
    this.#listeners.clear();
  }
}
