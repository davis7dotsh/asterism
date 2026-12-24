import type {
  CardId,
  Cell,
  EffectKind,
  EffectOp,
  Placement,
  Seat,
  SkipReason,
} from "@asterism/game";

/** Somewhere a card can fly from or to. `data-zone="<zone>:<seat>"` marks each zone's element. */
export type Anchor =
  | { readonly at: "cell"; readonly mat: Seat; readonly cell: Cell }
  | { readonly at: "hand" | "deck" | "void"; readonly seat: Seat }
  /** Window pixels, for a card let go under the pointer. */
  | { readonly at: "point"; readonly x: number; readonly y: number };

export type FlightReason =
  | "play"
  | "draw"
  | "search"
  | "return"
  | "discard"
  | "destroy"
  | "recover"
  | "offer";

/**
 * A moment on the table. The table emits cues as it plays events back; sound, flights, particles
 * and the mat each react to the ones they care about. `ms` is how long the table waits on the
 * moment, already scaled by the speed setting, so everything that answers a cue fits in it.
 *
 * A cue is emitted just before the board changes, in the same tick: a listener can still measure
 * the card where it was, and the page shows it where it is now after `await tick()`. So `flip`,
 * `rotate`, `move`, `destroy` and every flight into a hand start with the new board already there
 * (hide `[data-hand="<card>"]` until the flight lands). One exception: a `flight` with reason
 * `play` takes the card out of the hand at once and puts it on the mat only when `ms` is over,
 * together with its `land`.
 *
 * At the Instant speed, and when the player skips to the end, only `turn`, `land`, `progress` and
 * `victory` are emitted, with `ms: 0`: no animation, though a sound may still answer.
 */
export type Cue =
  // Playing back what happened
  | { readonly t: "turn"; readonly seat: Seat; readonly mine: boolean; readonly ms: number }
  | {
      readonly t: "flight";
      readonly reason: FlightReason;
      readonly card: CardId;
      /** Null while its identity is hidden: it flies back up. */
      readonly def: string | null;
      readonly from: Anchor;
      readonly to: Anchor;
      /** How it lies when it lands on a mat. */
      readonly placement?: Placement;
      /**
       * Place in a run (a draw of three). The table already spaces the cues of a draw in time: they
       * need no wait of their own. Only the cards of an `offer` are cued together: each leaves
       * `nth * ms / 4` after the first.
       */
      readonly nth: number;
      readonly ms: number;
    }
  | { readonly t: "land"; readonly card: CardId; readonly mat: Seat; readonly links: number }
  | { readonly t: "flip"; readonly card: CardId; readonly to: "up" | "down"; readonly ms: number }
  | { readonly t: "rotate"; readonly card: CardId; readonly ms: number }
  | {
      readonly t: "move";
      readonly cards: ReadonlyArray<CardId>;
      readonly swap: boolean;
      readonly ms: number;
    }
  /** An invoke begins: the path lights up before its first card fires. */
  | {
      readonly t: "charge";
      readonly path: ReadonlyArray<CardId>;
      readonly mat: Seat;
      readonly ms: number;
    }
  /** The focus arrives on card `index` of a path of `of`. */
  | {
      readonly t: "step";
      readonly card: CardId;
      readonly index: number;
      readonly of: number;
      readonly ms: number;
    }
  /** One effect lands. `n` is what it really did (cards drawn, sigils placed). */
  | {
      readonly t: "impact";
      readonly source: CardId;
      readonly targets: ReadonlyArray<CardId>;
      readonly op: EffectOp;
      readonly kind: EffectKind;
      readonly n: number;
      readonly label: string;
      /** More to say than fits over a card: the dock has room for it. */
      readonly note?: string;
      /** Place on the path, 0-based, for escalation. -1 outside an invoke. */
      readonly index: number;
      readonly ms: number;
    }
  /** An effect did nothing. */
  | {
      readonly t: "fizzle";
      readonly source: CardId;
      readonly kind: EffectKind;
      readonly reason: SkipReason;
      /** A word on why, when there is more to say than "nothing". */
      readonly label?: string;
      readonly ms: number;
    }
  | {
      readonly t: "ward";
      readonly card: CardId;
      readonly broke: boolean;
      /** The card whose effect gave the ward or was stopped by it. */
      readonly source?: CardId;
      readonly ms: number;
    }
  | { readonly t: "sigils"; readonly card: CardId; readonly n: number; readonly total: number }
  /** The last card of a long path resolves again. */
  | {
      readonly t: "resonance";
      readonly card: CardId;
      readonly path: ReadonlyArray<CardId>;
      readonly ms: number;
    }
  | { readonly t: "echo"; readonly card: CardId; readonly of: CardId; readonly ms: number }
  | {
      readonly t: "destroy";
      readonly card: CardId;
      readonly mat: Seat;
      readonly cell: Cell;
      readonly def: string;
      readonly ms: number;
    }
  /** A player's Great Work moved. `left` is how far they still have to go. */
  | {
      readonly t: "progress";
      readonly seat: Seat;
      readonly from: number;
      readonly to: number;
      readonly left: number;
    }
  /** The board shows the winning cards, one by one, before the finale. */
  | {
      readonly t: "victory";
      readonly seat: Seat | null;
      readonly mine: boolean;
      readonly cards: ReadonlyArray<CardId>;
      readonly ms: number;
    }
  // What the player is doing. The table emits these from its own methods (`peek`, `selectHand`,
  // `setPlacement`, clicks and `cancel`): components that call them need not.
  | { readonly t: "hover" }
  | { readonly t: "pick" }
  | { readonly t: "turnCard" }
  /** The path being traced is now `n` cards long. */
  | { readonly t: "trace"; readonly n: number; readonly shorter: boolean }
  | { readonly t: "cancel" }
  | { readonly t: "refuse"; readonly card?: CardId; readonly why: string };

/** A synchronous bus: whoever listens hears every cue in the order it was emitted. */
export const cueBus = () => {
  const ears = new Set<(cue: Cue) => void>();
  return {
    emit: (cue: Cue) => {
      for (const hear of ears) hear(cue);
    },
    /** Returns the way to stop listening. */
    on: (hear: (cue: Cue) => void) => {
      ears.add(hear);
      return () => {
        ears.delete(hear);
      };
    },
  };
};
export type CueBus = ReturnType<typeof cueBus>;
