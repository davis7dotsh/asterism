import type {
  Amount,
  Condition,
  CardEffect,
  EffectKind,
  Port,
  Side,
  Tag,
  Target,
  Zone,
} from "./schema.ts";

/** Effect constructors. They fill in `kind` so it can never disagree with the op. */

type Opts = { readonly when?: Condition };

const withWhen = <E extends CardEffect>(e: E, opts?: Opts): E =>
  opts?.when ? { ...e, when: opts.when } : e;

const sideOf = (target: Target) => (target.pick === "self" ? "own" : target.side);

/** Kind for effects that reshape a spread: harm against the enemy, shape otherwise. */
const shapeKind = (side: Side): EffectKind => (side === "enemy" ? "harm" : "shape");

export const self: Target = { pick: "self" };
export const one = (
  side: Side,
  filter: {
    face?: "up" | "down";
    tag?: Tag;
    excludeSelf?: boolean;
    lesser?: boolean;
    zone?: Zone;
    scope?: "row" | "column" | "cross";
  } = {},
): Target => ({ pick: "one", side, ...filter });
export const all = (
  side: Side,
  scope: "constellation" | "mat" | "row" | "column" | "cross",
  filter: { face?: "up" | "down"; lesser?: boolean; zone?: Zone } = {},
): Target => ({ pick: "all", side, scope, ...filter });

export const before = { per: "before" } as const;
export const tagCount = (tag: Tag) => ({ per: "tagInConstellation", tag }) as const;
export const perColumn = { per: "columnsSpanned" } as const;
export const perRow = { per: "rowsSpanned" } as const;
export const pathPosition = (n: number): Condition => ({ if: "pathPosition", n });
export const endsPath = (n: number): Condition => ({ if: "endsPath", n });
export const leap = (n: number): Condition => ({ if: "leap", n });

/** Only while the opponent has more face-up cards than you. */
export const behind: Condition = { if: "behind" };

export const fx = {
  draw: (n: Amount, o?: Opts) => withWhen({ op: "draw", n, kind: "gain" }, o),
  search: (tag: Tag | null, o?: Opts & { readonly orDraw?: boolean }) =>
    withWhen({ op: "search", tag, ...(o?.orDraw ? { orDraw: true } : {}), kind: "gain" }, o),
  extraPlay: (n: number, o?: Opts) => withWhen({ op: "extraPlay", n, kind: "gain" }, o),
  hexPlay: (n: number, o?: Opts) => withWhen({ op: "hexPlay", n, kind: "gain" }, o),
  extendPath: (n: number, o?: Opts) => withWhen({ op: "extendPath", n, kind: "gain" }, o),
  /** `slide`: only to the far end of its row or column. */
  move: (target: Target, o?: Opts & { readonly slide?: boolean }) =>
    withWhen(
      {
        op: "move",
        target,
        ...(o?.slide ? { slide: true } : {}),
        kind: shapeKind(sideOf(target)),
      },
      o,
    ),
  swap: (side: Side, o?: Opts) => withWhen({ op: "swap", side, kind: shapeKind(side) }, o),
  rotate: (target: Target, o?: Opts) =>
    withWhen({ op: "rotate", target, kind: shapeKind(sideOf(target)) }, o),
  flip: (to: "up" | "down", target: Target, o?: Opts) =>
    withWhen({ op: "flip", to, target, kind: shapeKind(sideOf(target)) }, o),
  destroy: (target: Target, o?: Opts) => withWhen({ op: "destroy", target, kind: "harm" }, o),
  bounce: (target: Target, o?: Opts) =>
    withWhen({ op: "bounce", target, kind: shapeKind(sideOf(target)) }, o),
  ward: (target: Target, o?: Opts) => withWhen({ op: "ward", target, kind: "guard" }, o),
  mark: (target: Target, n: Amount, o?: Opts) =>
    withWhen({ op: "mark", target, n, kind: "mark" }, o),
  recover: (o?: Opts) => withWhen({ op: "recover", kind: "gain" }, o),
  /** Never the first card of a path: there is nothing before it to copy. */
  echo: () => withWhen({ op: "echo", kind: "shape" }, { when: pathPosition(2) }),
  discard: (n: number, o?: Opts) => withWhen({ op: "discard", n, kind: "harm" }, o),
} satisfies Record<CardEffect["op"], (...args: never[]) => CardEffect>;

/** `"NES"` → `["N", "E", "S"]`. */
export const ports = (s: string) =>
  (["N", "E", "S", "W"] as const).filter((p): p is Port => s.includes(p));
