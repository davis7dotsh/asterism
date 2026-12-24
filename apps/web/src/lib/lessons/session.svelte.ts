import { goto } from "$app/navigation";
import { Result } from "effect";
import { type Action, type PlayerView, applyAction, eventsFor, viewFor } from "@asterism/game";
import type { Batch, GameSession } from "#lib/session/types.ts";
import { settings } from "#lib/game/settings.svelte.ts";
import { lessonsDone } from "./done.svelte.ts";
import { LESSONS, type Play, type Verdict, boardOf, nextMove, verdictOf } from "./lessons.ts";

/** The real game after the last lesson: two easy decks, against the bot that goes gently. */
export const PRACTICE = "/practice?deck=orrery&vs=choir&bot=gentle";

/** A breath between the last thing the table shows and what the lesson says of it. */
const BREATH_MS = 200;

const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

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
  #listeners = new Set<(b: Batch) => Promise<void> | void>();
  /** Where the board already stands, ahead of what the table has shown. */
  #due: Verdict = "playing";
  /** Changes with every fresh board: a verdict still on its way to the last one is dropped. */
  #round = 0;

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
    // There is no next turn here. Ending this one without the goal is a miss; once the lesson
    // has said how it went, it means what the lesson's own button does.
    if (action.type === "endTurn") {
      if (this.verdict !== "playing") this.press();
      else if (this.#due === "playing") this.#rule("missed");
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
    const shown = Promise.all(
      [...this.#listeners].map(async (fn) => fn({ view: this.view, events, resync: false })),
    );
    // Finished is finished: moves made after it are for fun.
    if (this.#due !== "done") void this.#ruleOnce(shown, verdictOf(this.lesson, this.#play));
    return Promise.resolve();
  }

  async #ruleOnce(shown: Promise<unknown>, verdict: Verdict) {
    const round = this.#round;
    this.#due = verdict;
    await shown;
    await pause(BREATH_MS * settings.pace);
    if (round === this.#round && verdict === this.#due) this.#rule(verdict);
  }

  #rule(verdict: Verdict) {
    this.#due = verdict;
    this.verdict = verdict;
    if (verdict === "missed") this.helped = true;
    if (verdict === "done") lessonsDone.mark(this.lesson.id);
  }

  #deal() {
    this.#round++;
    this.#due = "playing";
    this.#play = { state: boardOf(this.lesson), events: [] };
    this.verdict = "playing";
    this.deals++;
    this.error = null;
    for (const fn of this.#listeners)
      void fn({ view: this.view, events: [], resync: true, history: [] });
  }

  /** The one way on from here: again after a miss, else the next lesson, and after the last a real game. */
  press() {
    if (this.verdict === "missed") return this.#deal();
    if (this.last) return void goto(PRACTICE);
    this.at++;
    this.helped = false;
    this.#deal();
  }

  /** The next move of the lesson, for the table's own Hint. */
  hint() {
    return Promise.resolve(nextMove(this.lesson, this.#play));
  }

  /** The table's own Rematch, once the last lesson is won: now for a real one. */
  readonly rematchLabel = "Practice";
  rematch() {
    void goto(PRACTICE);
  }

  subscribe(fn: (b: Batch) => Promise<void> | void) {
    this.#listeners.add(fn);
    void fn({ view: this.view, events: [], resync: true, history: [] });
    return () => {
      this.#listeners.delete(fn);
    };
  }

  dispose() {
    this.#round++;
    this.#listeners.clear();
  }
}
