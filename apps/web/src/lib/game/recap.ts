import { type CardId, type GameEvent, type Seat, getCard, other } from "@asterism/game";
import { groupsOf } from "./beats.ts";

/** One line of what the opponent did on their turn. */
export type RecapLine = {
  readonly text: string;
  /** The cards on the mats it names, to light while it is pointed at. */
  readonly cards: ReadonlyArray<CardId>;
  /** `mine`: it touched your cards. `score`: where it left their Great Work. `more`: the rest is in the log. */
  readonly t: "move" | "mine" | "score" | "more";
};

export type RecapScene = {
  readonly me: Seat;
  /** What to call them: a name, or "Bot". */
  readonly who: string;
  readonly nameOf: (card: CardId) => string;
  /** Their Great Work before and after the turn. Null when nobody counted (a game picked up later). */
  readonly score: { readonly from: number; readonly to: number; readonly target: number } | null;
};

/** Most lines worth reading before you play. The rest is in the log. */
const MOST = 4;

const list = (names: ReadonlyArray<string>) =>
  names.length < 2
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/**
 * The opponent's turn in a few lines, in the order it happened. Every line starts with its cause:
 * the card whose effect it was, not whoever pressed the button. What came to nothing is left out.
 */
export const recapOf = (
  events: ReadonlyArray<GameEvent>,
  { me, who, nameOf, score }: RecapScene,
): ReadonlyArray<RecapLine> => {
  const them = other(me);
  const lines: { text: string; cards: CardId[]; t: "move" | "mine"; weight: number }[] = [];
  const bare = (name: string) => name.replace(/^The /, "");
  const titled = (card: CardId, def?: string | null) => (def ? getCard(def).name : nameOf(card));
  /** "your Wick", "its Shroud" after the card that did it: whose it is matters more than its article. */
  const owned = (card: CardId, mat: Seat, def?: string | null, theirs = "its") => {
    const name = titled(card, def);
    if (name === "a hidden card") return mat === me ? "your face-down card" : "a face-down card";
    return `${mat === me ? "your" : theirs} ${bare(name)}`;
  };
  /** Said once for them all: "your Cairn and Nettle". */
  const together = (names: ReadonlyArray<string>, whose: string) =>
    list(
      names.map((n, i) =>
        i > 0 && names[i - 1]!.startsWith(whose) && n.startsWith(whose) ? n.slice(whose.length) : n,
      ),
    );
  const say = (text: string, cards: CardId[], mine: boolean, weight: number) => {
    const last = lines.at(-1);
    // A card that resolves twice says so once.
    if (last?.text === text) {
      last.text = `${text}, twice`;
      return;
    }
    lines.push({ text, cards, t: mine ? "mine" : "move", weight: mine ? 3 : weight });
  };

  /** Several cards hit alike share a line. */
  const hits = <E extends GameEvent>(
    list_: ReadonlyArray<E>,
    text: (names: string) => string,
    source: CardId,
    of: (e: E) => { card: CardId; mat: Seat; def?: string | null },
  ) => {
    for (const mat of [me, them]) {
      const on = list_.map(of).filter((x) => x.mat === mat);
      if (on.length === 0) continue;
      const names =
        on.length > 2
          ? `${on.length} of ${mat === me ? "your" : "its"} cards`
          : together(
              on.map((x) => (x.card === source ? "itself" : owned(x.card, mat, x.def))),
              mat === me ? "your " : "its ",
            );
      say(text(names), [source, ...on.map((x) => x.card)], mat === me, 1);
    }
  };

  for (const { head, details } of groupsOf(events)) {
    const pick = <T extends GameEvent["type"]>(type: T) =>
      details.filter((d): d is Extract<GameEvent, { type: T }> => d.type === type);
    switch (head.type) {
      case "played": {
        const down = head.placement === "down";
        const what = head.def && !down ? getCard(head.def).name : "a card face down";
        const over = details.find((d) => d.type === "destroyed");
        say(
          `${who} played ${what}${head.placement === "reversed" ? " reversed" : ""}${head.mat === me ? " on your mat" : ""}${over ? `, over ${owned(over.card, over.owner, over.def, "their own")}` : ""}`,
          [head.card],
          head.mat === me,
          2,
        );
        break;
      }
      case "flipped":
        say(`${who} turned ${titled(head.card, head.def)} face up`, [head.card], false, 2);
        break;
      case "invoked":
        // Its effects speak for it. A long path is news by itself.
        if (head.path.length >= 4)
          say(`${who} invoked a path of ${head.path.length}`, [...head.path], false, 1);
        break;
      case "offered":
        say(`${who} offered two cards for another play`, [], false, 1);
        break;
      case "mulliganed":
        say(`${who} redrew their hand`, [], false, 1);
        break;
      case "skipped":
      case "effect": {
        const source = titled(head.source, head.def);
        for (const w of pick("wardBroken")) {
          const mine = w.mat === me;
          say(
            `${mine ? "Your" : `${who}’s`} ward on ${bare(titled(w.card))} stopped ${source}`,
            [w.card, head.source],
            mine,
            1,
          );
        }
        if (head.type === "skipped") break;
        const n = head.n;
        switch (head.op) {
          case "draw":
            if (n > 0)
              say(
                `${source} drew ${head.seat === me ? "you" : who} ${plural(n, "a card", `${n} cards`)}`,
                [head.source],
                head.seat === me,
                1,
              );
            break;
          case "extraPlay":
            say(
              `${source} gave ${who} ${plural(n, "another play", `${n} more plays`)}`,
              [head.source],
              false,
              1,
            );
            break;
          case "hexPlay":
            say(`${source} let ${who} play onto your mat`, [head.source], false, 1);
            break;
          case "search":
            say(`${source} found ${who} a card`, [head.source], false, 1);
            break;
          case "recover":
            say(
              `${source} brought back ${list(pick("recovered").map((r) => getCard(r.def).name))}`,
              [head.source],
              false,
              1,
            );
            break;
          case "discard":
            for (const d of pick("discarded"))
              say(
                `${source} made ${d.seat === me ? "you" : who} discard ${getCard(d.def).name}`,
                [head.source],
                d.seat === me,
                1,
              );
            break;
          default:
            hits(
              pick("destroyed"),
              (x) => `${source} destroyed ${x}`,
              head.source,
              (e) => e,
            );
            hits(
              pick("returned"),
              (x) => `${source} returned ${x} to hand`,
              head.source,
              (e) => e,
            );
            for (const to of ["up", "down"] as const)
              hits(
                pick("flipped").filter((f) => f.to === to),
                (x) => `${source} flipped ${x} face ${to}`,
                head.source,
                (e) => e,
              );
            hits(
              pick("moved"),
              (x) => `${source} moved ${x}`,
              head.source,
              (e) => e,
            );
            hits(
              pick("swapped").flatMap((s) => [
                { card: s.a, mat: s.mat },
                { card: s.b, mat: s.mat },
              ]) as never[],
              (x) => `${source} swapped ${x}`,
              head.source,
              (e) => e,
            );
            hits(
              pick("rotated"),
              (x) => `${source} turned ${x} around`,
              head.source,
              (e) => e,
            );
            hits(
              pick("warded"),
              (x) => `${source} warded ${x}`,
              head.source,
              (e) => e,
            );
            hits(
              pick("marked").filter((m) => m.n > 0),
              (x) =>
                `${source} put ${plural(
                  pick("marked").reduce((k, m) => k + m.n, 0),
                  "a sigil",
                  "sigils",
                )} on ${x}`,
              head.source,
              (e) => e,
            );
        }
        break;
      }
      default:
        break;
    }
  }

  // Too much to read: what touched your cards and what they played, still in order.
  const room = lines.length > MOST ? MOST - 1 : MOST;
  const kept = new Set(
    lines
      .map((l, i) => ({ i, weight: l.weight }))
      .toSorted((a, b) => b.weight - a.weight || b.i - a.i)
      .slice(0, room)
      .map((x) => x.i),
  );
  const out: RecapLine[] = lines
    .filter((_, i) => kept.has(i))
    .map(({ text, cards, t }) => ({ text, cards, t }));
  const left = lines.length - out.length;
  if (left > 0) out.push({ text: `${left} more in the log`, cards: [], t: "more" });
  if (score && score.from !== score.to)
    out.push({
      text: `${who} ${score.from} → ${score.to} of ${score.target}`,
      cards: [],
      t: "score",
    });
  return out;
};
