import { type Action, OFFERING_GAP, OFFERING_HAND } from "@asterism/game";
import type { Cue } from "./cues.ts";
import { settings } from "./settings.svelte.ts";
import type { Table } from "./table.svelte.ts";

/** Something you can press: the main button, or the small one that goes with it. */
export type Deed = {
  /** Which deed this is: a press meant for one never lands on the next. */
  readonly id: string;
  readonly label: string;
  readonly key?: string;
  /** A second, smaller line. */
  readonly note?: string;
  /** `go`: this is the move to make. `quiet`: you may. `them`: not yours to press. `warn`: press again to mean it. */
  readonly tone: "go" | "quiet" | "them" | "warn";
  readonly disabled?: boolean;
  /** Not now, but a press says why. */
  readonly dim?: boolean;
  readonly title?: string;
  readonly run: () => void;
};

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** How long a hint, a refusal or "press again" stays up. */
const SAY_MS = 2400;
const ARM_MS = 2200;
/** The second click of a double click is not a second thought. */
const SURE_MS = 400;
/** The wait before a turn with nothing left in it ends itself. */
export const AUTO_END_MS = 1400;

/**
 * What the player is doing with the table, beyond the table's own state: the one main button and
 * what it means now, asking twice before a turn is thrown away, hints, and short answers.
 */
export class Helm {
  readonly table: Table;
  /** "End turn" was pressed with moves left: the next press means it. */
  armed = $state(false);
  /** The turn is about to end itself. */
  ending = $state(false);
  /** A short answer in the dock: why a click did nothing, what the hint suggests. */
  said = $state.raw<{ readonly text: string; readonly tone: "refuse" | "hint" } | null>(null);
  /** Where the invoke being played out has got to. */
  step = $state.raw<{ readonly index: number; readonly of: number; readonly card: string } | null>(
    null,
  );
  /** What the card on the focus just did ("Draw 1"). */
  did = $state("");
  /** The opening hand was looked at and kept. */
  kept = $state(false);

  #sayTimer: ReturnType<typeof setTimeout> | null = null;
  #armTimer: ReturnType<typeof setTimeout> | null = null;
  #armedAt = 0;
  #unsub: () => void;

  constructor(table: Table) {
    this.table = table;
    this.#unsub = table.cues.on((cue) => this.#hear(cue));
  }

  destroy() {
    this.#unsub();
    if (this.#sayTimer) clearTimeout(this.#sayTimer);
    if (this.#armTimer) clearTimeout(this.#armTimer);
  }

  #hear(cue: Cue) {
    switch (cue.t) {
      case "charge":
        this.step = { index: -1, of: cue.path.length, card: cue.path[0] ?? "" };
        this.did = "";
        return;
      case "step":
        this.step = { index: cue.index, of: cue.of, card: cue.card };
        this.did = "";
        return;
      case "impact":
        this.did = cue.note ? `${cue.label}, ${cue.note}` : cue.label;
        return;
      case "fizzle":
        if (cue.label) this.did = cue.label;
        return;
      case "resonance":
        this.did = "Resonates";
        return;
      case "refuse":
        return this.say(cue.why, "refuse");
      case "turn":
        this.step = null;
        this.disarm();
        this.said = null;
        return;
    }
  }

  say(text: string, tone: "refuse" | "hint") {
    if (!text) return;
    this.said = { text, tone };
    if (this.#sayTimer) clearTimeout(this.#sayTimer);
    this.#sayTimer = setTimeout(() => (this.said = null), SAY_MS);
  }

  disarm() {
    this.armed = false;
    if (this.#armTimer) clearTimeout(this.#armTimer);
  }

  /** What you would leave undone by ending the turn now: "1 play, 2 ready". */
  left = $derived.by(() => {
    const t = this.table;
    const seat = t.seat;
    const v = t.shown;
    if (seat === null || !v || !t.canEndTurn) return "";
    const plays = t.playable.size > 0 ? v.players[seat].plays : 0;
    return [plays ? count(plays, "play") : "", t.tally.ready ? `${t.tally.ready} ready` : ""]
      .filter(Boolean)
      .join(", ");
  });

  /** The first card alone is the only path there is; from two cards up invoking is the thing to do. */
  invoke = $derived.by(() => {
    const t = this.table;
    if (t.mode.t !== "invoke") return null;
    const path = t.mode.path;
    const g = t.invokeGroup;
    const most = g ? Math.min(g.reach, g.cards.length) : path.length;
    const legal = t.invokePaths.some(
      (p) => p.length === path.length && p.every((id, i) => path[i] === id),
    );
    return { n: path.length, most, legal, idle: !t.does(path) };
  });

  endTurn() {
    const t = this.table;
    if (!t.canEndTurn || t.animating || t.prompt) return;
    if (settings.now.confirmEnd && this.left && !this.armed) {
      this.armed = true;
      this.#armedAt = performance.now();
      this.#armTimer = setTimeout(() => (this.armed = false), ARM_MS);
      return;
    }
    if (this.armed && performance.now() - this.#armedAt < SURE_MS) return;
    this.disarm();
    t.endTurn();
  }

  /** The main button. Always in the same place, always the next thing to do. */
  main = $derived.by((): Deed => {
    const t = this.table;
    const v = t.shown;
    const m = t.mode;
    const idle: Deed = {
      id: "end",
      label: "End turn",
      key: "E",
      tone: "quiet",
      disabled: true,
      run: () => this.endTurn(),
    };
    if (!v) return idle;
    if (v.winner !== null) {
      const s = t.session;
      if (t.seat === null)
        return { ...idle, id: "over", label: "Game over", key: undefined!, tone: "them" };
      return {
        id: "rematch",
        label: s.rematchPending ? "Waiting…" : (s.rematchLabel ?? "Rematch"),
        tone: "go",
        disabled: s.rematchPending,
        run: () => s.rematch(),
      };
    }
    const p = t.prompt;
    if (p)
      return p.type === "chooseHandCard"
        ? {
            id: "chance",
            label: "At random",
            key: "S",
            tone: "quiet",
            title: "Let chance pick the card you lose",
            run: () => t.act({ type: "skip" }),
          }
        : {
            id: "skip",
            label: "Skip",
            key: "S",
            tone: "quiet",
            run: () => t.act({ type: "skip" }),
          };
    if (t.seat === null || !t.myTurn)
      return {
        id: "them",
        label: `${t.seatName(v.waitingOn ?? v.active)}’s turn`,
        tone: "them",
        disabled: true,
        run: () => {},
      };
    if (m.t === "invoke" && this.invoke) {
      const { n, most, legal, idle: nothing } = this.invoke;
      return {
        id: "invoke",
        label: n < most ? `Invoke ${n} of ${most}` : `Invoke ${n === 1 ? "it" : `all ${n}`}`,
        key: "R",
        // Every effect on it is struck out: you may, but it is not the move.
        tone: !nothing && (n > 1 || most === 1) ? "go" : "quiet",
        disabled: !legal,
        run: () => t.confirm(),
      };
    }
    if (m.t === "flip")
      return { id: "flip", label: "Flip", key: "F", tone: "go", run: () => t.confirm() };
    if (m.t === "offer")
      return {
        id: "offer",
        label: m.cards.length === 2 ? "Offer" : `Choose ${2 - m.cards.length}`,
        key: "R",
        tone: m.cards.length === 2 ? "go" : "quiet",
        disabled: m.cards.length !== 2,
        run: () => t.confirm(),
      };
    if (this.armed)
      return {
        ...idle,
        id: "end-sure",
        label: "End anyway?",
        note: this.left,
        tone: "warn",
        disabled: false,
      };
    return {
      ...idle,
      tone: !this.left && t.canEndTurn && !t.animating ? "go" : "quiet",
      disabled: !t.canEndTurn,
    };
  });

  /** The small button that goes with it: the way out of what you began, or an offering. */
  side = $derived.by((): Deed | null => {
    const t = this.table;
    const v = t.shown;
    if (!v) return null;
    if (v.winner !== null)
      return t.session.changeSetup
        ? { id: "setup", label: "Change deck", tone: "quiet", run: () => t.session.changeSetup?.() }
        : null;
    if (t.seat === null)
      return { id: "watch", label: "Other side", tone: "quiet", run: () => t.switchSide() };
    if (t.prompt)
      return t.canSkipRest
        ? { id: "rest", label: "Skip the rest", key: "⇧S", tone: "quiet", run: () => t.skipRest() }
        : null;
    if (!t.myTurn) return null;
    if (t.mode.t !== "idle")
      return { id: "cancel", label: "Cancel", key: "Q", tone: "quiet", run: () => t.cancel() };
    if (!v.config.offering) return null;
    return {
      id: "offering",
      label: "Offering",
      key: "O",
      tone: t.canOffer ? "go" : "quiet",
      dim: !t.canOffer,
      title: this.#noOffer || "Put two hand cards under your deck to play one more card",
      run: () => this.offer(),
    };
  });

  /** Why there is no offering to make now. Empty when there is. */
  #noOffer = $derived.by(() => {
    const t = this.table;
    const v = t.shown;
    if (!v || t.seat === null || t.canOffer) return "";
    const me = v.players[t.seat];
    if (!t.myTurn) return "Wait for your turn";
    if (me.offered) return "One offering a turn, and you made it";
    if (v.hand.length < OFFERING_HAND) return `An offering takes ${OFFERING_HAND} cards in hand`;
    return `Only while they have ${OFFERING_GAP}+ more cards face up`;
  });

  offer() {
    const t = this.table;
    if (t.animating || t.prompt || !t.shown?.config.offering) return;
    if (this.#noOffer) this.say(this.#noOffer, "refuse");
    else t.toggleOffer();
  }

  /** A game in this page has a bot to ask, unless it is set to its sharpest. */
  get hints() {
    const s = this.table.session;
    return !!s.hint && !("level" in s && s.level === "sharp");
  }

  get canHint() {
    const t = this.table;
    return this.hints && t.myTurn && !t.animating && !t.hinting && t.legal.length > 0;
  }

  /** Set up the move a good player would make, and stop there: it is yours to make. */
  async hint() {
    const t = this.table;
    if (!this.canHint) return;
    const a = await t.hint();
    if (a) this.say(this.#suggest(a), "hint");
  }

  #suggest(a: Action) {
    const t = this.table;
    switch (a.type) {
      case "play": {
        const how =
          a.placement === "down" ? " face down" : a.placement === "reversed" ? " reversed" : "";
        return `Play ${t.nameOf(a.card)}${how} here`;
      }
      case "invoke":
        return a.path.length === 1
          ? `Invoke ${t.nameOf(a.path[0]!)}`
          : `Invoke these ${a.path.length}`;
      case "flip":
        return `Flip ${t.nameOf(a.card)} face up`;
      case "offer":
        return "Offer these two for one more play";
      case "pickCard":
        return `Choose ${t.nameOf(a.card)}`;
      case "pickCell":
        return "Choose this cell";
      case "skip":
      case "skipRest":
        return "Better to skip this one";
      case "mulligan":
        return "Redraw this hand";
      default:
        return "Nothing better to do: end your turn";
    }
  }

  /** The lone-card invoke of this turn is used: said while you trace, before the button refuses. */
  soloUsed = $derived.by(() => {
    const t = this.table;
    const v = t.shown;
    if (!v || t.seat === null || !this.invoke || this.invoke.legal) return "";
    return this.invoke.n === 1 && v.config.soloInvokes > 0
      ? `Only ${v.config.soloInvokes === 1 ? "one lone card" : `${v.config.soloInvokes} lone cards`} a turn: add another`
      : "";
  });
}
