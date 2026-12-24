import {
  type CardId,
  type EffectKind,
  type EffectOp,
  type GameEvent,
  type PlayerView,
} from "@asterism/game";
import type { Cue } from "./cues.ts";
import { land, lift, stage } from "./stage.ts";

type Of<T extends GameEvent["type"]> = Extract<GameEvent, { type: T }>;

/** An effect on a card, as the mat marks it. */
export type Mark = {
  readonly card: CardId;
  readonly kind: EffectKind | "plain";
  /** Source of an effect (bigger burst) or something it touched. */
  readonly source: boolean;
  readonly faint: boolean;
  /** What the effect did, floated up from its source. */
  readonly label?: string;
};

/** Something happening `at` ms into a beat: the cues go out, then the events reach the board. */
export type Moment = {
  readonly at: number;
  readonly cues?: ReadonlyArray<Cue>;
  readonly events?: ReadonlyArray<GameEvent>;
  /** A card taken out of a hand while it flies. */
  readonly lift?: Of<"played">;
  readonly marks?: ReadonlyArray<Mark>;
};

/** The board after a moment. A lifted card comes back down with its `played`. */
export const showMoment = (view: PlayerView, m: Moment): PlayerView => {
  const start = m.lift ? lift(view, m.lift) : view;
  return (m.events ?? []).reduce((v, e) => (e.type === "played" ? land(v, e) : stage(v, e)), start);
};

/** One thing to watch. The events it tells are logged as it begins. */
export type Beat = {
  readonly ms: number;
  readonly moments: ReadonlyArray<Moment>;
  readonly events: ReadonlyArray<GameEvent>;
  /** The card the focus rests on, and the path it walks. Left out: they stay as they are. */
  readonly focus?: CardId;
  readonly path?: ReadonlyArray<CardId>;
  /** Never shortened: how a batch opens and closes. */
  readonly whole?: boolean;
  /** The game is over: the table takes it from here. `played`: a Great Work ended it. */
  readonly over?: { readonly played: boolean };
};

/** Lengths in ms at the normal speed. */
const MS = {
  charge: 260,
  /** The focus travels onto the next card before that card does anything. */
  arrive: 130,
  /** The focus walks over a card of the path that has nothing to do. */
  pass: 120,
  play: 260,
  /** Let go under the pointer: the card is nearly there. */
  drop: 110,
  /** Their card, which you have not seen yet, comes slower. */
  theirs: 420,
  land: 140,
  flight: 360,
  /** Between two cards of one draw. */
  stagger: 90,
  discard: 420,
  flip: 380,
  rotate: 320,
  ward: 520,
  nothing: 140,
  resonance: 420,
  echo: 260,
  turn: 700,
  turnTheirs: 620,
} as const;

const KIND_MS: Record<EffectKind, number> = {
  gain: 420,
  shape: 460,
  guard: 440,
  mark: 380,
  harm: 620,
};

/** A whole batch takes at most this long at the normal speed, however long the path. */
export const MAX_BATCH_MS = 7000;

/** Short verb for an effect, floated from its card while it fires. */
const labelOf = (op: string, n: number) => {
  switch (op as EffectOp) {
    case "draw":
      return `Draw ${n}`;
    case "search":
      return "Search";
    case "extraPlay":
      return `+${n} play`;
    case "hexPlay":
      return `+${n} on their mat`;
    case "extendPath":
      return `+${n} path`;
    case "move":
      return "Move";
    case "swap":
      return "Swap";
    case "rotate":
      return "Turn";
    case "flip":
      return "Flip";
    case "destroy":
      return "Destroy";
    case "bounce":
      return "Return";
    case "ward":
      return "Ward";
    case "mark":
      return `+${n} sigil${n === 1 ? "" : "s"}`;
    case "discard":
      return `Discard ${n}`;
    case "recover":
      return "Take back";
    case "echo":
      return "Echo";
  }
  return op;
};

/** An event and the details that belong to it: what an effect did follows its headline. */
export type Group = {
  readonly head: GameEvent;
  readonly details: ReadonlyArray<GameEvent>;
};

/** What only ever happens because of the event before it. */
const DETAIL = new Set<GameEvent["type"]>([
  "drew",
  "searched",
  "recovered",
  "moved",
  "swapped",
  "rotated",
  "destroyed",
  "returned",
  "discarded",
  "warded",
  "wardBroken",
  "marked",
  "extraPlay",
  "pathExtended",
]);
const HEADS_FLIPS = (head: GameEvent) => head.type === "effect" && head.op === "flip";

export const groupsOf = (events: ReadonlyArray<GameEvent>): ReadonlyArray<Group> => {
  const out: { head: GameEvent; details: GameEvent[] }[] = [];
  /** Details told before their headline: a card played over, a ward that stops an effect. */
  let early: GameEvent[] = [];
  for (const e of events) {
    const last = out.at(-1);
    const detail = DETAIL.has(e.type) || (e.type === "flipped" && last && HEADS_FLIPS(last.head));
    const leads =
      (e.type === "destroyed" && e.reason === "replaced") ||
      (e.type === "wardBroken" && last?.head.type !== "effect");
    if (leads || (detail && !last)) early.push(e);
    else if (detail) last!.details.push(e);
    else if (
      e.type === "skipped" &&
      e.reason === "warded" &&
      last?.details.at(-1)?.type === "wardBroken"
    )
      // The effect before this one ended; the broken ward belongs to the effect it stopped.
      out.push({ head: e, details: last.details.splice(-1) });
    else {
      out.push({ head: e, details: early });
      early = [];
    }
  }
  if (early.length) out.push({ head: early[0]!, details: early.slice(1) });
  return out;
};

const is =
  <T extends GameEvent["type"]>(type: T) =>
  (e: GameEvent): e is Of<T> =>
    e.type === type;

/** Later steps of a path come a little quicker, so a long one gathers pace. The last takes its time. */
const quicken = (index: number, of: number) =>
  index <= 0 || index >= of - 1 ? 1 : Math.max(0.62, 1 - 0.07 * index);

/** What the pieces of a batch need to know about the table they play on. */
export type Scene = {
  /** The view before the batch, and the one it ends on. */
  readonly before: PlayerView;
  readonly after: PlayerView;
  /** The path being walked and the card reached, when an invoke goes on after a choice. */
  readonly path: ReadonlyArray<CardId> | null;
  readonly focus: CardId | null;
  /** Where the player let the card go, in window pixels. */
  readonly drop: { readonly card: CardId; readonly x: number; readonly y: number } | null;
};

/** Cards drawn together leave the deck one behind the other. */
const draws = (cards: ReadonlyArray<Of<"drew">>, at: number): ReadonlyArray<Moment> =>
  cards.map((e, nth) => ({
    at: at + nth * MS.stagger,
    events: [e],
    cues: [
      {
        t: "flight",
        reason: "draw",
        card: e.card,
        def: e.def,
        from: { at: "deck", seat: e.seat },
        to: { at: "hand", seat: e.seat },
        nth,
        ms: MS.flight,
      },
    ],
  }));
const drawMs = (n: number) => (n ? MS.flight + (n - 1) * MS.stagger : 0);

/** How the details of one effect reach the board, from `at` ms into its beat, and for how long. */
const detailMoments = (
  details: ReadonlyArray<GameEvent>,
  at: number,
  source: CardId,
): { readonly moments: ReadonlyArray<Moment>; readonly ms: number } => {
  const moments: Moment[] = [...draws(details.filter(is("drew")), at)];
  let ms = drawMs(details.filter(is("drew")).length);
  const add = (m: Moment, length: number) => {
    moments.push(m);
    ms = Math.max(ms, m.at - at + length);
  };
  let nth = 0;
  for (const e of details) {
    const later = at + nth * 70;
    switch (e.type) {
      case "searched":
      case "recovered":
        add(
          {
            at,
            events: [e],
            cues: [
              {
                t: "flight",
                reason: e.type === "searched" ? "search" : "recover",
                card: e.card,
                def: e.def,
                from: { at: e.type === "searched" ? "deck" : "void", seat: e.seat },
                to: { at: "hand", seat: e.seat },
                nth: 0,
                ms: MS.flight,
              },
            ],
          },
          MS.flight,
        );
        break;
      case "returned":
        add(
          {
            at: later,
            events: [e],
            cues: [
              {
                t: "flight",
                reason: "return",
                card: e.card,
                def: e.def,
                from: { at: "cell", mat: e.mat, cell: e.cell },
                to: { at: "hand", seat: e.owner },
                nth: 0,
                ms: MS.flight,
              },
            ],
          },
          MS.flight,
        );
        break;
      case "discarded":
        add(
          {
            at: later,
            events: [e],
            cues: [
              {
                t: "flight",
                reason: "discard",
                card: e.card,
                def: e.def,
                from: { at: "hand", seat: e.seat },
                to: { at: "void", seat: e.seat },
                nth: 0,
                ms: MS.discard,
              },
            ],
          },
          MS.discard,
        );
        break;
      case "destroyed": {
        const hit = later + (e.reason === "effect" ? 120 : 0);
        add(
          {
            at: hit,
            events: [e],
            cues: [
              {
                t: "destroy",
                card: e.card,
                mat: e.mat,
                cell: e.cell,
                def: e.def,
                ms: 500,
              },
            ],
          },
          500,
        );
        add(
          {
            at: hit + 230,
            cues: [
              {
                t: "flight",
                reason: "destroy",
                card: e.card,
                def: e.def,
                from: { at: "cell", mat: e.mat, cell: e.cell },
                to: { at: "void", seat: e.owner },
                nth: 0,
                ms: 270,
              },
            ],
          },
          270,
        );
        break;
      }
      case "moved":
      case "swapped":
        add(
          {
            at,
            events: [e],
            cues: [
              {
                t: "move",
                cards: e.type === "moved" ? [e.card] : [e.a, e.b],
                swap: e.type === "swapped",
                ms: KIND_MS.shape,
              },
            ],
          },
          KIND_MS.shape,
        );
        break;
      case "rotated":
        add({ at, events: [e], cues: [{ t: "rotate", card: e.card, ms: MS.rotate }] }, MS.rotate);
        break;
      case "flipped":
        add(
          {
            at: at + nth++ * 70,
            events: [e],
            cues: [{ t: "flip", card: e.card, to: e.to, ms: MS.flip }],
          },
          MS.flip,
        );
        break;
      case "warded":
        add(
          {
            at: at + nth++ * 60,
            events: [e],
            cues: [{ t: "ward", card: e.card, broke: false, source, ms: 360 }],
          },
          360,
        );
        break;
      case "wardBroken":
        add(
          {
            at: later,
            events: [e],
            cues: [{ t: "ward", card: e.card, broke: true, source, ms: MS.ward }],
            marks: [
              { card: e.card, kind: "guard", source: false, faint: false },
              { card: e.card, kind: "guard", source: true, faint: true, label: "Ward broke" },
            ],
          },
          MS.ward,
        );
        nth++;
        break;
      case "marked":
        add(
          {
            at: at + nth * 60,
            events: [e],
            cues: e.n > 0 ? [{ t: "sigils", card: e.card, n: e.n, total: e.total }] : [],
          },
          e.n > 0 ? 200 + 80 * e.n : 0,
        );
        if (e.n > 0) nth++;
        break;
      case "extraPlay":
      case "pathExtended":
        add({ at, events: [e] }, 0);
        break;
      default:
        break;
    }
  }
  return { moments, ms };
};

/** What an effect really did: "+1 sigil" is only said when a sigil was placed. */
const amountOf = (e: Of<"effect">, details: ReadonlyArray<GameEvent>) =>
  e.op === "mark" ? details.filter(is("marked")).reduce((n, m) => n + m.n, 0) : e.n;

/** Said when an effect that counts something came to none. */
const EMPTY: Readonly<Record<string, string>> = {
  mark: "No sigils",
  draw: "No cards left",
  discard: "Empty hand",
};

/** A step of `quick` time: everything in a beat but its first and last moments of a batch shrinks alike. */
const faster = (b: Beat, k: number): Beat =>
  k === 1
    ? b
    : {
        ...b,
        ms: b.ms * k,
        moments: b.moments.map((m) => ({
          ...m,
          at: m.at * k,
          ...(m.cues ? { cues: m.cues.map((c) => scaleCue(c, k)) } : {}),
        })),
      };

export const scaleCue = (cue: Cue, k: number): Cue =>
  "ms" in cue && k !== 1 ? { ...cue, ms: cue.ms * k } : cue;

/** The timeline of one batch, at the normal speed. */
export const beatsOf = (events: ReadonlyArray<GameEvent>, scene: Scene): ReadonlyArray<Beat> => {
  const beats: Beat[] = [];
  const me = scene.before.seat;
  let path = scene.path;
  let at = path && scene.focus ? path.indexOf(scene.focus) : -1;

  /** Walk the focus to card `to` of the path, over the cards between that have nothing to do. */
  const walk = (to: number) => {
    if (!path) return;
    for (let i = at + 1; i < to; i++) {
      const card = path[i]!;
      beats.push(
        faster(
          {
            ms: MS.pass,
            focus: card,
            events: [],
            moments: [
              { at: 0, cues: [{ t: "step", card, index: i, of: path.length, ms: MS.pass }] },
            ],
          },
          quicken(i, path.length),
        ),
      );
    }
    at = Math.max(at, to);
  };

  for (const { head, details } of groupsOf(events)) {
    const told =
      head.type === "skipped" || head.type === "played" ? [...details, head] : [head, ...details];
    switch (head.type) {
      case "turnEnded":
        beats.push({ ms: 0, events: told, moments: [{ at: 0, events: [head] }] });
        path = null;
        break;
      case "turnStarted": {
        const mine = head.seat === me;
        const drew = details.filter(is("drew"));
        const ms = mine ? MS.turn : MS.turnTheirs;
        beats.push({
          ms: Math.max(ms, 300 + drawMs(drew.length)),
          whole: true,
          events: told,
          moments: [
            { at: 0, events: [head], cues: [{ t: "turn", seat: head.seat, mine, ms }] },
            ...draws(drew, 300),
          ],
        });
        break;
      }
      case "played": {
        const dropped = scene.drop?.card === head.card ? scene.drop : null;
        const ms = dropped ? MS.drop : head.seat === me ? MS.play : MS.theirs;
        const over = detailMoments(details, ms, head.card);
        beats.push({
          ms: ms + Math.max(MS.land, over.ms),
          whole: true,
          events: told,
          moments: [
            {
              at: 0,
              lift: head,
              cues: [
                {
                  t: "flight",
                  reason: "play",
                  card: head.card,
                  def: head.def,
                  from: dropped
                    ? { at: "point", x: dropped.x, y: dropped.y }
                    : { at: "hand", seat: head.seat },
                  to: { at: "cell", mat: head.mat, cell: head.cell },
                  placement: head.placement,
                  nth: 0,
                  ms,
                },
              ],
            },
            ...over.moments,
            // The table counts the links once the card is down.
            {
              at: ms,
              events: [head],
              cues: [{ t: "land", card: head.card, mat: head.mat, links: 0 }],
            },
          ],
        });
        break;
      }
      case "flipped":
        beats.push({
          ms: MS.flip + 60,
          whole: true,
          events: told,
          focus: head.card,
          moments: [
            {
              at: 0,
              events: [head],
              cues: [{ t: "flip", card: head.card, to: head.to, ms: MS.flip }],
            },
          ],
        });
        break;
      case "invoked":
        path = head.path;
        at = -1;
        beats.push({
          ms: MS.charge,
          whole: true,
          path,
          focus: path[0]!,
          events: told,
          moments: [
            {
              at: 0,
              events: [head],
              cues: [{ t: "charge", path, mat: head.seat, ms: MS.charge }],
            },
          ],
        });
        break;
      case "offered": {
        const ms = MS.flight + MS.stagger;
        beats.push({
          ms,
          whole: true,
          events: told,
          moments: [
            {
              at: 0,
              events: [head],
              cues: head.cards.map((card, nth) => ({
                t: "flight",
                reason: "offer",
                card,
                def: scene.before.hand.find((h) => h.id === card)?.def ?? null,
                from: { at: "hand", seat: head.seat },
                to: { at: "deck", seat: head.seat },
                nth,
                ms: MS.flight,
              })),
            },
            { at: ms, events: details },
          ],
        });
        break;
      }
      case "mulliganed": {
        const drew = details.filter(is("drew"));
        const back = head.seat === me ? scene.before.hand : [];
        const start = back.length ? 420 : 0;
        beats.push({
          ms: start + drawMs(drew.length) + 60,
          whole: true,
          events: told,
          moments: [
            {
              at: 0,
              events: [head],
              cues: back.map((h, nth) => ({
                t: "flight",
                reason: "offer",
                card: h.id,
                def: h.def,
                from: { at: "hand", seat: head.seat },
                to: { at: "deck", seat: head.seat },
                nth,
                ms: 240,
              })),
            },
            ...draws(drew, start),
          ],
        });
        break;
      }
      case "resonated":
        walk((path?.length ?? 1) - 1);
        beats.push({
          ms: MS.resonance,
          whole: true,
          events: told,
          focus: head.card,
          moments: [
            {
              at: 0,
              cues: [
                { t: "resonance", card: head.card, path: path ?? [head.card], ms: MS.resonance },
              ],
              marks: [
                { card: head.card, kind: "plain", source: true, faint: false, label: "Again" },
              ],
            },
          ],
        });
        break;
      case "echoed": {
        const index = path ? path.indexOf(head.card) : -1;
        const steps = path !== null && index > at;
        if (steps) walk(index);
        const of = path?.length ?? 0;
        beats.push({
          ms: MS.echo,
          events: told,
          focus: head.card,
          moments: [
            {
              at: 0,
              cues: [
                ...(steps
                  ? [{ t: "step", card: head.card, index, of, ms: MS.arrive } as const]
                  : []),
                { t: "echo", card: head.card, of: head.of, ms: MS.echo },
              ],
            },
          ],
        });
        break;
      }
      case "effect":
      case "skipped": {
        const index = path ? path.indexOf(head.source) : -1;
        const of = path?.length ?? 0;
        const steps = path !== null && index > at;
        if (steps) walk(index);
        // The focus travels first; the first card of a path was reached by the charge.
        const lead = steps && index > 0 ? MS.arrive : 0;
        const arrives: Moment[] = steps
          ? [{ at: 0, cues: [{ t: "step", card: head.source, index, of, ms: lead || MS.arrive }] }]
          : [];
        const n = head.type === "effect" ? amountOf(head, details) : 0;
        // A bolt crosses to the card it hits before anything happens there. A destroy already waits.
        const far =
          head.type === "effect" &&
          head.op !== "destroy" &&
          head.targets.some((id) => id !== head.source);
        const inner = detailMoments(details, lead + (far ? 170 : n > 0 ? 60 : 0), head.source);
        // You turned the choice down: nothing to show for it.
        const declined = head.type === "skipped" && head.reason === "declined";
        // It resolved, but there was nothing to give: "Draw 0" is no news to float over a card.
        const empty =
          head.type === "skipped" && head.reason === "handFull"
            ? "Hand full"
            : head.type === "effect" && n === 0
              ? EMPTY[head.op]
              : undefined;
        const didNothing = head.type === "skipped" || empty !== undefined;
        const label = empty ?? null;
        const lit: Moment =
          head.type === "effect" && !didNothing
            ? {
                at: lead,
                cues: [
                  {
                    t: "impact",
                    source: head.source,
                    targets: head.targets,
                    op: head.op as EffectOp,
                    kind: head.kind,
                    n,
                    label: labelOf(head.op, n),
                    index,
                    ms: KIND_MS[head.kind],
                  },
                ],
                marks: [
                  {
                    card: head.source,
                    kind: head.kind,
                    source: true,
                    faint: false,
                    label: labelOf(head.op, n),
                  },
                  ...head.targets
                    .filter((t) => t !== head.source)
                    .map((card) => ({ card, kind: head.kind, source: false, faint: false })),
                ],
              }
            : {
                at: lead,
                cues:
                  declined || (head.type === "skipped" && head.reason === "warded")
                    ? []
                    : [
                        {
                          t: "fizzle",
                          source: head.source,
                          kind: head.kind,
                          reason: head.type === "skipped" ? head.reason : "noTarget",
                          ...(label ? { label } : {}),
                          ms: MS.nothing,
                        },
                      ],
                marks: declined
                  ? []
                  : [
                      {
                        card: head.source,
                        kind: head.kind,
                        source: true,
                        faint: true,
                        ...(label ? { label } : {}),
                      },
                    ],
              };
        const length = declined ? 40 : didNothing ? MS.nothing : KIND_MS[head.kind];
        beats.push(
          faster(
            {
              ms: lead + Math.max(length, inner.ms),
              focus: index >= 0 || !path ? head.source : path[Math.max(0, at)]!,
              events: told,
              moments: [...arrives, lit, ...inner.moments],
            },
            quicken(index, of),
          ),
        );
        break;
      }
      case "won":
      case "drawn":
        beats.push({
          ms: 0,
          whole: true,
          events: told,
          moments: [],
          over: { played: head.type === "won" && head.reason === "greatWork" },
        });
        break;
      default:
        // A detail that came without its headline: show the board change on its own.
        beats.push({ ms: 160, events: told, moments: [{ at: 0, events: told }] });
    }
  }
  if (path && scene.after.winner === null) {
    const current = scene.after.resolving?.current?.source;
    // On to the card that now asks for a choice, or out over whatever is left of the path.
    if (current !== undefined) walk(path.indexOf(current) + 1);
    else if (!scene.after.resolving) walk(path.length);
  }
  return squeeze(beats);
};

/** A batch that would run too long is shortened in its middle: how it opens and closes stays whole. */
const squeeze = (beats: ReadonlyArray<Beat>): ReadonlyArray<Beat> => {
  const total = beats.reduce((n, b) => n + b.ms, 0);
  if (total <= MAX_BATCH_MS) return beats;
  const fixed = (b: Beat, i: number) => b.whole || i === 0 || i === beats.length - 1;
  const held = beats.reduce((n, b, i) => n + (fixed(b, i) ? b.ms : 0), 0);
  const k = Math.max(0.35, (MAX_BATCH_MS - held) / (total - held));
  return beats.map((b, i) => (fixed(b, i) ? b : faster(b, k)));
};
