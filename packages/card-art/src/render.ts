import type { CardDef, EffectKind, Port } from "@asterism/game";
import type { ArtPiece } from "./art/types.ts";
import { renderBack } from "./back.ts";
import {
  ASPECT_HEIGHT,
  CARD_WIDTHS,
  type CardSize,
  DEFAULT_LOOK,
  type LookConfig,
} from "./look.ts";
import { PAINTED, type Painted } from "./painted.ts";
import { GREAT_WORK_SCHEME, MAJOR_SCHEME, PALETTE, SUIT_SCHEMES, type Scheme } from "./palette.ts";
import {
  type Tones,
  drawnLine,
  goldTones,
  inkDef,
  hatched,
  layDef,
  rrect,
  TOOTH,
  rrectHole,
  tintTones,
  toothDef,
} from "./paper.ts";
import { ornament } from "./ornament.ts";
import { patternDef } from "./patterns.ts";
import { ART_H, ART_W, circle, makePen, star4 } from "./pen.ts";
import { type Rng, flatten, hashStr, makeRng, mix, topEdge, wobble } from "./pencil.ts";
import { type SymbolName, badge, drawnGlyph, glyph } from "./symbols.ts";
import {
  FACES,
  FONT,
  type Line,
  boldRuns,
  esc,
  lineWidth,
  measure,
  r,
  textLine,
  wrap,
} from "./text.ts";

/** Board state a face can show. A game `Slot` fits as is. Every field is optional. */
export type CardState = {
  readonly face?: "up" | "down";
  readonly reversed?: boolean;
  /**
   * `table`: rotated 180° like on the mat. `readable`: upright, with active ports and reversed
   * text emphasised. `effect`: the effect-only reversal rule: not turned, printed ports, reversed
   * text emphasised. Every view tints the name and shows the gilt reversal mark.
   */
  readonly reversedView?: "table" | "readable" | "effect";
  readonly spent?: boolean;
  readonly ward?: boolean;
  readonly sigils?: number;
  readonly highlight?: "none" | "selectable" | "selected" | "dim";
  /** The focus token sits on this card. */
  readonly focus?: boolean;
};

export type RenderOptions = {
  readonly size?: CardSize;
  readonly look?: Partial<LookConfig>;
  readonly state?: CardState;
  /** Prefix for ids inside the SVG. Pass a unique one per mounted card when inlining. */
  readonly uid?: string;
  /**
   * Override the pixel width; height follows the aspect. A medium card under `COMPACT_BELOW`
   * drops its tags and gives the room to the effect text.
   */
  readonly width?: number;
  /**
   * Where the painted art lives. Given this, a card whose art has a painting shows it in the art
   * window; without it (or for a piece not painted yet) the card shows its drawn art from `art`.
   */
  readonly painted?: PaintedResolver;
  /**
   * The drawn pieces by `artId`, for a card shown without a painting: pass `ART`. Every card has a
   * painting, so the app leaves this out and never loads the 600 KB of drawings.
   */
  readonly art?: Readonly<Record<string, ArtPiece>>;
};

/**
 * The URL of a painted image: `name` is `<artId>.<scheme pattern>` ("wick.veil",
 * "mirror-saint.major"), `variant` the small image (tiny and medium cards) or the large one.
 * Return `undefined` to fall back to the drawn art.
 */
export type PaintedResolver = (name: string, variant: "sm" | "lg") => string | undefined;

const W = 200;
const HALO = PALETTE.bg;

const hash = (s: string) => hashStr(s).toString(36);

const OPPOSITE: Record<Port, Port> = { N: "S", E: "W", S: "N", W: "E" };

/** The name of a card's painting (see `PaintedResolver`), when it has one. */
export const paintedName = (def: CardDef) => {
  const name = `${def.artId}.${schemeOf(def).pattern}`;
  return PAINTED[name] ? name : null;
};

export const schemeOf = (def: CardDef): Scheme =>
  def.type === "lesser" && def.suit
    ? SUIT_SCHEMES[def.suit]
    : def.type === "greatWork"
      ? GREAT_WORK_SCHEME
      : MAJOR_SCHEME;

const kindsOf = (def: CardDef) => {
  const all = [...def.effects, ...(def.reveal ?? []), ...(def.reversed ?? [])];
  const seen = new Set<EffectKind>();
  for (const e of all) seen.add(e.kind);
  // Harm last, so on a card with two or three kinds it always takes the right-hand slot.
  return (["gain", "shape", "guard", "mark", "harm"] as const).filter((k) => seen.has(k));
};

/** Light text with a dark halo, so it stays legible over patterned grounds. */
const haloText = (
  x: number,
  y: number,
  size: number,
  fill: string,
  /** Ready-made markup: escape plain text first. */
  inner: string,
  halo = 3,
) =>
  `<text x="${r(x)}" y="${r(y)}" font-family="${FACES.name.family}" font-weight="${FACES.name.weight}" font-size="${r(size)}" fill="${fill}" text-anchor="middle" stroke="${HALO}" stroke-width="${halo}" stroke-linejoin="round" paint-order="stroke">${inner}</text>`;

// ---------------------------------------------------------------------------
// Defs, frame and windows
// ---------------------------------------------------------------------------

/**
 * What the card's marks are painted with. At tiny: the plain colours. Above it: pencilled paints
 * of the same colours (`inkDef`), so symbols, pips, badges, ports and the selection ring keep
 * their shape and contrast but are laid in pencil like everything round them.
 */
type Paints = { readonly ink: string; readonly mark: string; readonly sel: string };
const paintsOf = (uid: string, size: CardSize, markColor: string): Paints =>
  size === "tiny"
    ? { ink: PALETTE.ink, mark: markColor, sel: PALETTE.accent }
    : { ink: `url(#${uid}-ink)`, mark: `url(#${uid}-mk)`, sel: `url(#${uid}-sel)` };
/** A glyph in a plain colour or, given a pencilled paint, drawn. */
const symbol = (name: SymbolName, x: number, y: number, rad: number, paint: string) =>
  paint.startsWith("url(") ? drawnGlyph(name, x, y, rad, paint) : glyph(name, x, y, rad, paint);
/** A badge whose ring is drawn by hand when the paint is pencilled. */
const drawnBadge = (
  name: SymbolName,
  x: number,
  y: number,
  rad: number,
  color: string,
  paint: string,
) =>
  paint.startsWith("url(")
    ? badge(name, x, y, rad, color, color, {
        paint,
        ringD: wobble(circle(x, y, rad), 0.4, makeRng(hashStr(name))),
      })
    : badge(name, x, y, rad, color);
const markColorOf = (def: CardDef, s: Scheme) =>
  def.type === "lesser" ? s.light : PALETTE.goldLight;

/** Dash lengths that never line up twice: where a line was pressed and where the pencil eased off. */
const pressure = (rnd: Rng) =>
  [13, 5, 24, 9, 7, 4, 31, 11].map((v) => r(v * (0.6 + rnd() * 0.8))).join(" ");

/** The three pencils a scheme's frame lines are drawn with. */
const tonesOf = (s: Scheme): Tones =>
  s.rim === PALETTE.gold
    ? goldTones(PALETTE.gold, PALETTE.goldDeep, PALETTE.goldLight)
    : tintTones(s.rim, s.body, s.light);

/** Flat stand-ins at tiny size, where no stroke would survive. */
const flatGround = (s: Scheme) => mix(s.ground[0], s.ground[1], 0.5);
const flatSky = (s: Scheme) => mix(s.sky[0], s.sky[1], 0.5);

/**
 * Shared paints: the paper tooth, the even lay of ground pencil, the rim's stroke lay and the
 * suit motif. All are patterns, so they cost one small tile each. `art` is the art body: tiny
 * glows (and one unconverted piece) ask for the soft `-glow` bloom by id.
 */
const defs = (uid: string, s: Scheme, size: CardSize, art = "", markColor = s.light) => {
  const tones = tonesOf(s);
  return (
    `<defs>` +
    (art.includes(`${uid}-glow`)
      ? `<radialGradient id="${uid}-glow"><stop offset="0" stop-color="${s.accent}" stop-opacity="0.95"/><stop offset="0.45" stop-color="${s.accent}" stop-opacity="0.3"/><stop offset="1" stop-color="${s.accent}" stop-opacity="0"/></radialGradient>`
      : "") +
    (size === "tiny"
      ? // The cheap version: one coarse lay of the ground pencil, wide enough to survive at 72px.
        layDef(`${uid}-lay`, {
          color: mix(s.ground[0], s.accent, 0.1),
          angle: -58,
          gap: 7,
          cover: 0.62,
          opacity: 0.55,
          tile: [61, 49],
        })
      : toothDef(`${uid}-tooth`, size === "large") +
        inkDef(`${uid}-ink`, PALETTE.ink) +
        inkDef(`${uid}-mk`, markColor, 4) +
        layDef(`${uid}-lay`, {
          color: s.ground[0],
          angle: -58,
          gap: size === "large" ? 2.6 : 3.4,
          cover: 0.84,
          opacity: 0.72,
        }) +
        layDef(`${uid}-rim`, {
          color: tones.mid,
          angle: -58,
          gap: size === "large" ? 1.7 : 2.2,
          cover: 0.8,
          tile: [43, 37],
          len: size === "large" ? [5, 12] : [7, 15],
          seed: 5,
        })) +
    patternDef(uid, s, size) +
    `</defs>`
  );
};

type Rect = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

/** Art window outline: round arch for lesser, pointed arch for majors and Great Works. */
const windowPath = (b: Rect, type: CardDef["type"]) => {
  const { x, y, w, h } = b;
  const x1 = x + w;
  const yb = y + h;
  if (type !== "lesser") {
    const pr = Math.min(w / 2, h * 0.27);
    const ps = y + pr;
    return `M${r(x)} ${r(yb)}V${r(ps)}C${r(x)} ${r(ps - pr * 0.55)} ${r(x + w * 0.3)} ${r(y + pr * 0.1)} ${r(x + w / 2)} ${r(y)}C${r(x + w * 0.7)} ${r(y + pr * 0.1)} ${r(x1)} ${r(ps - pr * 0.55)} ${r(x1)} ${r(ps)}V${r(yb)}Z`;
  }
  const rise = Math.min(w / 2, h * 0.22);
  return `M${r(x)} ${r(yb)}V${r(y + rise)}A${r(w / 2)} ${r(rise)} 0 0 1 ${r(x1)} ${r(y + rise)}V${r(yb)}Z`;
};

/** The window's outline on a card turned 180°, for what is drawn over the turned face upright. */
const turnedWindow = (b: Rect, type: CardDef["type"], H: number) =>
  flatten(windowPath(b, type))
    .map((poly) => `M${poly.map(([x, y]) => `${r(W - x)} ${r(H - y)}`).join("L")}Z`)
    .join("");

/**
 * One piece's drawing, with the definitions its pencil work needs. Drawing is the slow part of a
 * render (a few milliseconds of stroke geometry), and a card is re-rendered whenever its state
 * changes, so each piece is drawn once per size and scheme and then only re-labelled with `uid`.
 */
const drawn = new Map<string, string>();
const UID = "\u0001";
const drawArt = (
  piece: ArtPiece | undefined,
  artId: string,
  size: CardSize,
  s: Scheme,
  uid: string,
) => {
  if (!piece) return "";
  const key = `${artId}|${size}|${s.pattern}|${s.accent}`;
  let body = drawn.get(key);
  if (body === undefined) {
    const pen = makePen(size, s, UID, artId);
    const marks = piece.draw(pen);
    body = pen.defs() + marks;
    if (drawn.size >= 240) drawn.clear();
    drawn.set(key, body);
  }
  return body.replaceAll(UID, uid);
};

/** Art fitted so its safe zone (140×200 of the 160×240 box) fills the window; overflow is clipped. */
const artWindow = (
  piece: ArtPiece | undefined,
  b: Rect,
  uid: string,
  body: string,
  type: CardDef["type"],
  s: Scheme,
  size: CardSize,
  rnd: Rng,
  /** Window height hidden at the bottom (the poker tag ribbon straddles the lower rim). */
  foot = 0,
) => {
  const tiny = size === "tiny";
  const large = size === "large";
  const aw = piece?.box?.w ?? ART_W;
  const ah = piece?.box?.h ?? ART_H;
  const safeW = piece?.box ? aw : 140;
  const safeH = piece?.box ? ah : 200;
  // Wide windows (poker, tarot) crop to the piece's focus band instead of shrinking the whole
  // portrait into the middle of the slot. Without a focus band the full safe zone is kept.
  const [f0, f1] = piece?.focus ?? [(ah - safeH) / 2, (ah + safeH) / 2];
  // The arch narrows to its apex, so the focus band starts a little below the window top.
  const head = piece?.focus ? Math.min(b.w / 2, b.h * (type !== "lesser" ? 0.27 : 0.22)) * 0.35 : 0;
  const fh = b.h - head - foot;
  // Never past "the art box fills the window's width" (safe zone plus 5 units each side). A piece
  // drawn in its own wide box (the Great Works) covers the window's height instead, losing at most
  // 8 units of empty margin on each side and shrinking where its width would be cut further.
  const k = piece?.box
    ? Math.min(fh / ah, b.w / (aw - 16))
    : Math.max(Math.min(b.w / safeW, b.h / safeH), Math.min(b.w / (safeW + 10), fh / (f1 - f0)));
  const tx = b.x + (b.w - aw * k) / 2;
  const ty = b.y + head + fh / 2 - ((f0 + f1) / 2) * k;
  const d = windowPath(b, type);
  const art = `<g clip-path="url(#${uid}-win)"><g fill="none" transform="translate(${r(tx)} ${r(ty)}) scale(${r(k * 1000) / 1000})">${body}</g></g>`;
  if (tiny)
    return (
      `<clipPath id="${uid}-win"><path d="${d}"/></clipPath>` +
      `<path d="${d}" fill="${flatSky(s)}"/>` +
      art +
      `<path d="${d}" fill="none" stroke="${HALO}" stroke-width="6"/>` +
      `<path d="${d}" fill="none" stroke="${s.rim}" stroke-width="3"/>`
    );
  // The sky: bare dark paper round the subject, with the lighter sky pencil worked in from the
  // window's edge in short strokes and fading out before it reaches the middle. The subject and
  // its glow sit on calm dark paper.
  // Distance in from the window's walls, foot and arch (the arch read off the outline itself).
  const arch = topEdge(flatten(d));
  const inset = (x: number, y: number) =>
    Math.min(x - b.x, b.x + b.w - x, b.y + b.h - y, y - arch(x));
  const skyPencil = mix(s.sky[0], s.accent, 0.12);
  const gap = large ? 2.5 : 3.6;
  const digits = large ? 1 : 0;
  const reach = Math.min(b.w, b.h) * 0.26;
  const edge = (x: number, y: number) => Math.max(0, 1 - inset(x, y) / reach);
  return (
    `<clipPath id="${uid}-win"><path d="${d}"/></clipPath>` +
    `<path d="${d}" fill="${s.sky[1]}"/>` +
    hatched(d, skyPencil, rnd, {
      angle: -58,
      gap,
      cover: 0.6,
      opacity: large ? 0.42 : 0.5,
      density: (x, y) => edge(x, y) ** 1.5 * 1.1,
      edge: 0,
      piece: large ? 12 : 15,
      digits,
    }) +
    (large
      ? hatched(d, skyPencil, rnd, {
          angle: -41,
          gap,
          cover: 0.6,
          opacity: 0.36,
          density: (x, y) => edge(x, y) ** 2.4,
          edge: 0,
          piece: 12,
          digits,
        })
      : "") +
    art +
    windowFrame(d, b, type, s, uid, rnd)
  );
};

/**
 * The window's frame, set into the card: a shadow falling into the picture from the arch, a dark
 * joint, and the drawn frame line. Majors and Great Works get a second, finer line outside it.
 */
const windowFrame = (
  d: string,
  b: Rect,
  type: CardDef["type"],
  s: Scheme,
  uid: string,
  rnd: Rng,
) => {
  const e = 3.1;
  return (
    `<g clip-path="url(#${uid}-win)" fill="none" stroke="${HALO}"><path d="${d}" transform="translate(0 2.6)" stroke-width="9" opacity="0.3"/><path d="${d}" transform="translate(0 1.2)" stroke-width="5" opacity="0.45"/></g>` +
    `<path d="${d}" fill="none" stroke="${HALO}" stroke-width="4"/>` +
    drawnLine(d, tonesOf(s), 2.3, rnd, { amp: 0.5 }) +
    (type === "lesser"
      ? ""
      : `<path d="${wobble(windowPath({ x: b.x - e, y: b.y - e, w: b.w + e * 2, h: b.h + e }, type).replace(/Z$/, ""), 0.4, rnd)}" fill="none" stroke="${PALETTE.gold}" stroke-width="0.8" opacity="0.85"/>`)
  );
};

/** The painted picture covers the art box plus this much to the left and right (see paint/kit.ts). */
const PAINT_BLEED = 40;

/**
 * The outline a painting is cut to: the window's own shape a little inside the rim, its edge
 * wandering as a brushed edge does, so the paint stops just short of the drawn frame and the toned
 * ground shows in the gap.
 */
const paintedEdge = (b: Rect, type: CardDef["type"], rnd: Rng) => {
  const i = 1.9;
  const poly = flatten(
    windowPath({ x: b.x + i, y: b.y + i, w: b.w - i * 2, h: b.h - i * 2 }, type),
  )[0];
  if (!poly) return "";
  // Walk the outline at an even pace, nudging each point.
  const pts: Array<readonly [number, number]> = [];
  const pace = 5.5;
  const nudge = () => (rnd() * 2 - 1) * 1.25;
  let next = 0;
  for (let k = 0; k < poly.length; k++) {
    const [ax, ay] = poly[k]!;
    const [bx, by] = poly[(k + 1) % poly.length]!;
    const len = Math.hypot(bx - ax, by - ay);
    let t = next;
    for (; t < len; t += pace)
      pts.push([ax + ((bx - ax) * t) / len + nudge(), ay + ((by - ay) * t) / len + nudge()]);
    next = t - len;
  }
  if (pts.length < 3) return "";
  const mid = (a: readonly [number, number], c: readonly [number, number]) =>
    `${r((a[0] + c[0]) / 2)} ${r((a[1] + c[1]) / 2)}`;
  let d = `M${mid(pts[pts.length - 1]!, pts[0]!)}`;
  for (let k = 0; k < pts.length; k++) {
    const p = pts[k]!;
    d += `Q${r(p[0])} ${r(p[1])} ${mid(p, pts[(k + 1) % pts.length]!)}`;
  }
  return d + "Z";
};

/**
 * The art window holding a painted image. The picture is placed by the same rule as drawn art
 * (the safe zone fills the window; wide windows crop to the focus band), then scaled up if it
 * would otherwise not cover the window. The toned ground is drawn first: it is what shows until
 * the image arrives, and in the gap between the paint and the rim.
 */
const paintedWindow = (
  paint: Painted,
  /** The picture to show, and the one to show under it until it has arrived. */
  hrefs: ReadonlyArray<string>,
  b: Rect,
  uid: string,
  type: CardDef["type"],
  s: Scheme,
  size: CardSize,
  rnd: Rng,
  foot = 0,
) => {
  const tiny = size === "tiny";
  const [f0, f1] = paint.focus;
  const [cw, ch] = [ART_W + PAINT_BLEED * 2, ART_H];
  const head = Math.min(b.w / 2, b.h * (type !== "lesser" ? 0.27 : 0.22)) * 0.35;
  const fh = b.h - head - foot;
  const k = Math.max(
    Math.min(b.w / 140, b.h / 200),
    Math.min(b.w / 150, fh / (f1 - f0)),
    b.w / cw,
    b.h / ch,
  );
  const tx = b.x + (b.w - ART_W * k) / 2;
  // Keep the focus band centred, but never show past the picture's top or bottom.
  const ty = Math.min(b.y, Math.max(b.y + b.h - ch * k, b.y + head + fh / 2 - ((f0 + f1) / 2) * k));
  const d = windowPath(b, type);
  const edge = tiny ? "" : paintedEdge(b, type, rnd);
  const image = hrefs
    .map(
      (href) =>
        `<image href="${href.replaceAll("&", "&amp;")}" x="${-PAINT_BLEED}" y="0" width="${cw}" height="${ch}" preserveAspectRatio="none" decoding="async" transform="translate(${r(tx)} ${r(ty)}) scale(${r(k * 1000) / 1000})"/>`,
    )
    .join("");
  return (
    `<clipPath id="${uid}-win"><path d="${d}"/></clipPath>` +
    (edge ? `<clipPath id="${uid}-pw"><path d="${edge}"/></clipPath>` : "") +
    `<path d="${d}" fill="${paint.ground}"/>` +
    `<g clip-path="url(#${uid}-${edge ? "pw" : "win"})">${image}</g>` +
    (tiny
      ? `<path d="${d}" fill="none" stroke="${HALO}" stroke-width="6"/>` +
        `<path d="${d}" fill="none" stroke="${s.rim}" stroke-width="3"/>`
      : windowFrame(d, b, type, s, uid, rnd))
  );
};

const RIM = { tiny: 7, medium: 4, large: 4 } as const;

const frame = (
  H: number,
  width: number,
  s: Scheme,
  type: CardDef["type"],
  size: CardSize,
  uid: string,
  rnd: Rng,
) => {
  const rw = RIM[size];
  const lavish = type !== "lesser";
  const card = rrect(0, 0, width, H, 12);
  if (size === "tiny")
    return (
      `<path d="${card}" fill="${flatGround(s)}"/>` +
      `<path d="${card}" fill="url(#${uid}-lay)"/>` +
      `<path d="${card}" fill="url(#${uid}-pat)" opacity="0.2"/>` +
      `<rect x="${rw / 2}" y="${rw / 2}" width="${width - rw}" height="${H - rw}" rx="${12 - rw / 2}" fill="none" stroke="${s.rim}" stroke-width="${rw}"/>`
    );
  const large = size === "large";
  const tones = tonesOf(s);
  // Ground: dark paper, an even lay of the ground pencil, then a richer pencil pressed hardest
  // at the top and lifting off down the card (the old top-to-bottom gradient, as stroke density).
  let out =
    `<path d="${card}" fill="${s.ground[1]}"/>` +
    `<path d="${card}" fill="url(#${uid}-lay)"/>` +
    hatched(card, mix(s.ground[0], s.accent, 0.14), rnd, {
      angle: -44,
      gap: large ? 3 : 5.2,
      cover: 0.7,
      opacity: 0.48,
      edge: 0,
      maxLen: 60,
      piece: 34,
      digits: large ? 1 : 0,
      density: (_, y) => 1.08 - y / (H * 0.8),
    }) +
    `<path d="${card}" fill="url(#${uid}-pat)" opacity="${lavish ? 0.36 : 0.3}"/>`;
  // Light falls from the window: a loose lay of the suit's own colour round it.
  if (!lavish)
    out += hatched(card, s.rim, rnd, {
      angle: -52,
      gap: large ? 3.4 : 5.6,
      cover: 0.62,
      opacity: 0.2,
      edge: 0,
      maxLen: 40,
      piece: 20,
      digits: large ? 1 : 0,
      density: (x, y) =>
        1.3 - Math.hypot((x - width / 2) / (width * 0.62), (y - H * 0.36) / (H * 0.44)),
    });
  // Great Works stand in a sunburst instead: gilt rays from behind the window.
  if (type === "greatWork") {
    const [cx, cy] = [width / 2, H * 0.36];
    const burst = Array.from({ length: 48 }, (_, i) => {
      const a = ((i + 0.5) / 48) * Math.PI * 2;
      const [c, n] = [Math.cos(a), Math.sin(a)];
      const far = Math.min(
        (width / 2 - 8) / Math.abs(c),
        (n < 0 ? cy - 8 : H - 8 - cy) / Math.abs(n),
      );
      return `M${r(cx + c * 70)} ${r(cy + n * 70)}L${r(cx + c * far)} ${r(cy + n * far)}`;
    }).join("");
    out += `<path d="${burst}" fill="none" stroke="${PALETTE.gold}" stroke-width="1.1" opacity="0.34"/>`;
  }
  // Rim: a band laid in the colour itself, stroked over, bevelled by a pale line where the light
  // catches the outside and a dark one where it drops to the ground. The card's own edge stays true.
  const w = rw + (lavish ? 2 : 1);
  const band = card + wobble(rrectHole(w, w, width - w * 2, H - w * 2, 12 - w), 0.5, rnd);
  const dash = [26, 7, 11, 5, 40, 9, 17, 6].map((v) => r(v * (0.7 + rnd() * 0.6))).join(" ");
  const ring = (i: number) => rrect(i, i, width - i * 2, H - i * 2, 12 - i);
  out +=
    `<path d="${ring(w + 1.2)}" fill="none" stroke="${HALO}" stroke-width="4.4" opacity="0.5"/>` +
    `<path d="${band}" fill="${mix(tones.deep, tones.mid, large ? 0.2 : 0.45)}"/>` +
    `<path d="${band}" fill="url(#${uid}-rim)"/>` +
    `<path d="${ring(w - 0.4)}" fill="none" stroke="${mix(tones.deep, HALO, 0.6)}" stroke-width="1.1"/>` +
    `<path d="${wobble(ring(1.3), 0.25, rnd)}" fill="none" stroke="${tones.pale}" stroke-width="1.1" stroke-linecap="round" stroke-dasharray="${dash}" opacity="0.85"/>`;
  // Gold rims carry a row of beads in a dark channel; round caps on zero-length dashes draw them.
  if (lavish)
    out +=
      `<path d="${ring(w * 0.56)}" fill="none" stroke="${mix(PALETTE.goldDeep, HALO, 0.55)}" stroke-width="2.7"/>` +
      `<path d="${ring(w * 0.56)}" fill="none" stroke="${type === "greatWork" ? PALETTE.goldLight : PALETTE.gold}" stroke-width="2.1" stroke-linecap="round" stroke-dasharray="0 ${type === "greatWork" ? 4.1 : 5.4}"/>`;
  // A hairline is never one even weight: at large a second pass, broken where the pencil
  // lifted, thickens it in places (at play size that is under half a pixel, so it is left out).
  const fine = (d: string, color: string, sw: number, o: number) => {
    const line = wobble(d, 0.75, rnd);
    return large
      ? `<path d="${line}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" opacity="${r(o * 0.8)}"/>` +
          `<path d="${line}" fill="none" stroke="${color}" stroke-width="${r(sw * 1.5)}" stroke-linecap="round" stroke-dasharray="${pressure(rnd)}" opacity="${r(o * 0.7)}"/>`
      : `<path d="${line}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" opacity="${o}"/>`;
  };
  const i1 = rw + 4;
  if (lavish) {
    // A star in each bottom corner, in the quarter the plaque's notch leaves free. At medium the
    // plaque reaches into the corner itself.
    const i2 = i1 + 1.4;
    if (large) {
      const corner = (x: number, sx: number) =>
        fine(`M${x} ${H - i2 - 17}V${H - i2}H${x + sx * 46}`, PALETTE.gold, 0.8, 0.9) +
        `<path d="${star4(x + sx * 4.6, H - i2 - 4.6, 5, 0.26)}" fill="${PALETTE.goldLight}"/>`;
      out += corner(i2, 1) + corner(width - i2, -1);
    }
  } else if (large) {
    out += fine(rrect(i1, i1, width - i1 * 2, H - i1 * 2, 7), s.light, 0.75, 0.6);
    const dot = (x: number, y: number) => star4(x, y, 3, 0.3);
    out += `<path d="${dot(i1 + 4, H - i1 - 4)}${dot(width - i1 - 4, H - i1 - 4)}" fill="${s.light}" opacity="0.85"/>`;
  }
  return out;
};

/**
 * Paper tooth over the frame and the art together: the one blended element on a card. Names,
 * text, marks and ports are drawn after it and stay clean.
 */
/** The paper tooth over the whole face. `hole` (a painted window) is left out: paint has its own surface. */
const tooth = (H: number, width: number, uid: string, size: CardSize, hole = "") =>
  size === "tiny"
    ? ""
    : `<path d="${rrect(0, 0, width, H, 12)}${hole}" fill-rule="evenodd" fill="url(#${uid}-tooth)" ${TOOTH}/>`;

// ---------------------------------------------------------------------------
// Ports, pips, medallion
// ---------------------------------------------------------------------------

const SOCKET_R = { tiny: 22, medium: 14, large: 14 } as const;
const BEAM = { tiny: { L: 54, T: 22 }, medium: { L: 56, T: 10 }, large: { L: 56, T: 10 } } as const;

/** Half-width of the port marker along its edge, including its dark halo. */
const portHalf = (style: LookConfig["portStyle"], size: CardSize) =>
  style === "socket" ? SOCKET_R[size] + 5 : BEAM[size].L / 2 + 3;

/** Port marker drawn at the top-centre in local space, pointing into the card (+y), then placed on its side. */
const portMarker = (
  side: Port,
  H: number,
  width: number,
  style: LookConfig["portStyle"],
  size: CardSize,
  /** A dim card's ports step back to four fifths, keeping their dark halo opaque. */
  muted = false,
  /** The pencilled bone paint (medium and large). */
  paint: string = PALETTE.ink,
  /** The collar round a socket: the frame's own colour, so a port reads as set into the card. */
  collar: string = PALETTE.ink,
) => {
  const t: Record<Port, string> = {
    N: `translate(${width / 2} 0)`,
    E: `translate(${width} ${H / 2}) rotate(90)`,
    S: `translate(${width / 2} ${H}) rotate(180)`,
    W: `translate(0 ${H / 2}) rotate(270)`,
  };
  const ink = muted ? "#C6BCA6" : paint;
  // The bone's shape stays exact (ports on neighbouring cards meet). It is laid in the card's
  // pencilled bone paint; a muted port, which has no such paint, gets a few strokes of its own.
  const worked = (bone: string) =>
    size === "tiny" || !muted
      ? ""
      : hatched(bone, mix(ink, "#8A6F45", 0.3), makeRng(11), {
          angle: -58,
          gap: 2.3,
          cover: 0.5,
          opacity: 0.55,
          edge: 0.9,
          density: (x) => 0.55 + x / 40,
          piece: 7,
        });
  let body: string;
  if (style === "socket") {
    const R = SOCKET_R[size];
    const hole = R * 0.38;
    const bone = `M${-R} 0A${R} ${R} 0 0 0 ${R} 0Z`;
    body =
      `<path d="M${-R - 3} 0A${R + 3} ${R + 3} 0 0 0 ${R + 3} 0Z" fill="${HALO}"${size === "tiny" ? "" : ` stroke="${collar}" stroke-width="1.5"`}/>` +
      `<path d="${bone}" fill="${ink}"/>` +
      worked(bone) +
      // A bright lip along the socket's outer curve, so it stays the crispest edge on the card.
      (size === "tiny" || muted
        ? ""
        : `<path d="M${-R + 1.4} 0.8A${r(R - 1.4)} ${r(R - 1.4)} 0 0 0 ${r(R - 1.4)} 0.8" fill="none" stroke="#FFFAEC" stroke-width="1.6"/>`) +
      `<path d="M${r(-hole)} 0A${r(hole)} ${r(hole)} 0 0 0 ${r(hole)} 0Z" fill="${HALO}"/>`;
  } else {
    const { L, T } = BEAM[size];
    const c = T * 0.55;
    const bar = `M${-L / 2} 0V${T / 2}A${T / 2} ${T / 2} 0 0 0 ${-L / 2 + T / 2} ${T}H${L / 2 - T / 2}A${T / 2} ${T / 2} 0 0 0 ${L / 2} ${T / 2}V0Z`;
    body =
      // The halo wraps the bar on its three inner sides; the outer edge is the card edge itself.
      `<path d="M${-L / 2 - 3} 0V${T / 2}A${T / 2 + 3} ${T / 2 + 3} 0 0 0 ${-L / 2 + T / 2} ${T + 3}H${L / 2 - T / 2}A${T / 2 + 3} ${T / 2 + 3} 0 0 0 ${L / 2 + 3} ${T / 2}V0Z" fill="${HALO}"/>` +
      `<path d="${bar}" fill="${ink}"/>` +
      worked(bar) +
      `<path d="M${-c * 1.7} ${T - 2}L0 ${T - 2 - c * 1.3}L${c * 1.7} ${T - 2}" fill="none" stroke="${HALO}" stroke-width="${size === "tiny" ? 4.5 : 2}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  return `<g transform="${t[side]}">${body}</g>`;
};

/** Power pips at the top right, shrunk if needed so they never reach the N port. */
const pips = (
  n: number,
  look: LookConfig,
  size: CardSize,
  y: number,
  baseR: number,
  ink: string,
) => {
  if (n <= 0) return "";
  const right = W - (size === "tiny" ? 15 : 13);
  const left = W / 2 + portHalf(look.portStyle, size) + 3;
  const rad = Math.min(baseR, (right - left) / (2.15 * n));
  const gap = rad * 2.15;
  const name: SymbolName = look.pipStyle === "star" ? "pipStar" : "pipOrb";
  let out = "";
  for (let i = 0; i < n; i++) {
    const x = right - rad - i * gap;
    out +=
      `<path d="${circle(x, y, rad * 1.02)}" fill="${HALO}" opacity="0.85"/>` +
      symbol(name, x, y, rad * 0.92, ink);
  }
  return out;
};

/** Suit (or major / Great Work) mark in a medallion. */
const medallion = (
  def: CardDef,
  s: Scheme,
  x: number,
  y: number,
  rad: number,
  rnd: Rng,
  tiny: boolean,
  paint: string,
) => {
  const suit: SymbolName =
    def.type === "lesser" && def.suit ? def.suit : def.type === "major" ? "major" : "greatWork";
  return (
    `<path d="${circle(x, y, rad)}" fill="${s.body}" stroke="${HALO}" stroke-width="${tiny ? 4 : 2.4}"/>` +
    drawnLine(circle(x, y, rad), tonesOf(s), tiny ? 3 : 1.7, rnd, { plain: tiny, amp: 0.3 }) +
    symbol(suit, x, y, rad * 0.66, paint)
  );
};

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

type Layout = {
  readonly H: number;
  readonly art: Rect;
  readonly nameY: number | null;
  readonly nameMax: number;
  /** Baseline of the tag ribbon. Null where tags are not drawn. */
  readonly tagsY: number | null;
  readonly box: (Rect & { readonly text: Fitted }) | null;
  /** Height at the window's foot covered by the ribbon or the effect box. */
  readonly foot: number;
  readonly topY: number;
  readonly medR: number;
  readonly pipR: number;
};

/** Effect text wrapped at its final size. */
type Fitted = {
  readonly size: number;
  readonly upright: ReadonlyArray<Line>;
  readonly reversed: ReadonlyArray<Line>;
  readonly lead: number;
  /** Room for the rule between the two effects. */
  readonly split: number;
  readonly height: number;
};

/** Room at the start of the reversed effect for its glyph, in ems. */
const REVERSED_INDENT = 1.05;

const setText = (def: CardDef, size: number, width: number, leading: number): Fitted => {
  const upright = wrap(def.text, size, width);
  const reversed = def.reversedText
    ? wrap(def.reversedText, size, width, size * REVERSED_INDENT)
    : [];
  const lead = size * leading;
  const split = reversed.length > 0 ? size * 0.42 : 0;
  return {
    size,
    upright,
    reversed,
    lead,
    split,
    height: (upright.length + reversed.length) * lead + split,
  };
};

/** The largest size from `max` down whose text is at most `room` high, or `floor` if none is. */
const fitText = (
  def: CardDef,
  o: {
    readonly max: number;
    readonly floor: number;
    readonly width: number;
    readonly room: number;
  },
  leading: number,
) => {
  let size = o.max;
  let f = setText(def, size, o.width, leading);
  while (f.height > o.room && size > o.floor) {
    size = Math.max(o.floor, size - 0.4);
    f = setText(def, size, o.width, leading);
  }
  return f;
};

/** A medium card narrower than this is set for the mat: no tags, larger type, a deeper effect box. */
export const COMPACT_BELOW = 130;

/**
 * Effect type, in units of a 200-unit card. `floor` is what matters: it comes out at
 * 10px on the narrowest card a play-size face is for (105px on the mat, 130px for reading) and at
 * 14px on a 250px hover card, and
 * the effect box grows to hold the text at that size rather than the text shrinking to the box.
 * Up to `room` high, short effects are set larger instead.
 */
const TYPE = {
  compact: { max: 21.5, floor: 19.2, room: 70, least: 58 },
  reading: { max: 18.4, floor: 15.5, room: 58, least: 58 },
  large: { max: 13, floor: 11.2, room: 46 },
  largeMajor: { max: 12.4, floor: 11.2, room: 56 },
} as const;
const LEADING = { medium: 1.09, large: 1.16 } as const;

/**
 * Short faces. `poker` is short and small: tighter bands. `classic` (2:3, the default) is
 * balanced for the art: its header is one band, the name under the N port, with the suit
 * medallion and the power pips on the arch's shoulders.
 */
type Short = "poker" | "classic" | null;
const shortOf = (look: LookConfig): Short =>
  look.aspect === "poker" || look.aspect === "classic" ? look.aspect : null;

/** How far below the arch's apex the shoulder medallion and pips are centred. */
const SHOULDER = 12;
/** The effect box overlaps the window's foot by this much, so the picture runs in behind it. */
const TUCK = 4;

/**
 * Medium: the play-size face. The effect box is as deep as its text needs, and the window takes
 * the rest. The tag ribbon hangs on the seam between them.
 */
const mediumLayout = (def: CardDef, look: LookConfig, compact: boolean): Layout => {
  const H = ASPECT_HEIGHT[look.aspect];
  const short = shortOf(look);
  const type = compact ? TYPE.compact : TYPE.reading;
  const ribbon = !compact && def.tags.length > 0;
  // The name on the seam's side leaves the ribbon inside the window's foot instead.
  const seam = ribbon && look.namePlacement === "top" ? 3.5 : 0;
  const x = 9.5;
  const w = W - x * 2;
  const padX = 5;
  const padY = 5;
  const bottom = H - 11;
  const text = fitText(def, { ...type, width: w - padX * 2 }, LEADING.medium);
  const h = Math.max(type.least, text.height + padY * 2) + seam;
  const box = { x, y: bottom - h, w, h, text };
  const inline = look.suitStyle === "name";
  // Classic, name on top: the medallion and pips sit on the arch's shoulders, not in a row above.
  const shoulders = short === "classic" && look.namePlacement === "top" && !inline;
  let nameY: number;
  let artTop: number;
  let artBottom: number;
  let tagsY: number;
  if (look.namePlacement === "top") {
    // An inline name sits low enough in the top band to clear the N port's halo.
    nameY = inline ? 47 : shoulders ? 40 : short ? 54 : 58;
    artTop = nameY + (short ? 9 : 10);
    artBottom = box.y + TUCK;
    tagsY = box.y + 0.5;
  } else {
    artTop = inline ? 30 : short ? 40 : 43;
    nameY = box.y - 9.5;
    artBottom = nameY - (ribbon ? 27 : 20);
    tagsY = artBottom + 4.5;
  }
  return {
    H,
    art: { x: 21, y: artTop, w: W - 42, h: artBottom - artTop },
    nameY,
    nameMax: short === "poker" ? 23 : compact ? 27 : 25,
    tagsY: ribbon ? tagsY : null,
    box,
    foot: ribbon ? 16 : look.namePlacement === "top" ? TUCK : 0,
    topY: shoulders ? artTop + SHOULDER : short ? 22 : 24,
    medR: 13,
    pipR: 9.5,
  };
};

/** Where the side ornament runs: below the suit mark, down to the parchment, clear of the name. */
const sideStrip = (l: Layout, look: LookConfig): readonly [number, number] => {
  const top = l.topY + l.medR + 7;
  const foot = (l.box?.y ?? l.H - 60) - 5;
  const name = l.nameY ?? 0;
  return look.namePlacement === "top"
    ? [Math.max(top, name + 8), foot]
    : [top, Math.min(foot, name - l.nameMax)];
};

const layoutFor = (def: CardDef, look: LookConfig, size: CardSize, compact: boolean): Layout => {
  const H = ASPECT_HEIGHT[look.aspect];
  if (size === "tiny")
    return {
      H,
      art: { x: 32, y: 66, w: W - 64, h: H - 66 - 58 },
      nameY: null,
      tagsY: null,
      box: null,
      foot: 0,
      nameMax: 0,
      topY: 37,
      medR: 21,
      pipR: 16,
    };
  if (size === "medium") return mediumLayout(def, look, compact);
  const major = def.type !== "lesser";
  const short = shortOf(look);
  const small = short === "poker";
  const bx = 14;
  const bw = W - bx * 2;
  const text = fitText(
    def,
    { ...(major ? TYPE.largeMajor : TYPE.large), width: bw - 14 },
    LEADING.large,
  );
  const boxH = Math.max(major ? 60 : 52, text.height + 10);
  const box = { x: bx, w: bw, y: H - (short ? 19 : 20) - boxH, h: boxH, text };
  const top = look.namePlacement === "top";
  // With the suit folded into the name, the name (and pips) take the header band.
  const inline = look.suitStyle === "name";
  const shoulders = short === "classic" && top && !inline;
  let nameY: number;
  let tagsY: number;
  let artTop: number;
  let artBottom: number;
  // Short faces: with the name on top, the tag ribbon straddles the art window's lower rim
  // instead of taking a row.
  if (top) {
    // An inline name sits low enough in the top band to clear the N port's halo.
    nameY = inline ? (short ? 45 : 44.5) : small ? 50 : shoulders ? 37 : 55;
    artTop = inline ? (short ? 56 : 55.5) : small ? 61 : shoulders ? 46 : 66;
    artBottom = short ? box.y - 12 : box.y - 22;
    tagsY = short ? artBottom + 3 : box.y - 9;
  } else if (short) {
    // Name, then tags, between the window and the effect box, as in the taller aspects.
    artTop = inline ? 30 : 41;
    tagsY = box.y - 7;
    nameY = tagsY - (small ? 15 : 17);
    artBottom = nameY - (small ? 16 : 18);
  } else {
    artTop = inline ? 30 : 44;
    tagsY = box.y - 9;
    nameY = tagsY - 19;
    artBottom = nameY - 19;
  }
  return {
    H,
    art: { x: 21, y: artTop, w: W - 42, h: artBottom - artTop },
    nameY,
    tagsY,
    box,
    nameMax: small ? 18.5 : 22,
    foot: short && top && def.tags.length > 0 ? 14 : 0,
    topY: shoulders ? artTop + SHOULDER : short ? 22 : 24,
    medR: 13,
    pipR: 9.5,
  };
};

// ---------------------------------------------------------------------------
// Text blocks
// ---------------------------------------------------------------------------

/** Size of a leading "The" against the rest of the name. */
const ARTICLE = 0.68;
/** The name of a card in its reversed position. */
const REVERSED_NAME = "#FFC23D";

/** Name line, shrunk to fit. With `suitStyle: "name"` the suit (or major) mark leads the line. */
const nameLine = (
  def: CardDef,
  s: Scheme,
  y: number,
  look: LookConfig,
  max: number,
  ink: string,
  reversed: boolean,
) => {
  const lavish = def.type !== "lesser";
  const inline = look.suitStyle === "name";
  const lead = inline ? 24 : 0;
  // Inline power pips trail the name in this style.
  const trail = inline ? def.power * 18 : 0;
  const maxW = W - 24 - lead - trail;
  // A leading "The" is set small, so the word that tells the cards apart can be large.
  const [, article, rest] = /^(The) (.+)$/.exec(def.name) ?? [undefined, "", def.name];
  const wide = (z: number) =>
    article
      ? measure(article, z * ARTICLE, "name") + measure(` ${rest}`, z, "name")
      : measure(def.name, z, "name");
  let size = max;
  while (size > 11 && wide(size) > maxW) size -= 0.5;
  const tw = Math.min(wide(size), maxW);
  const color = reversed
    ? REVERSED_NAME
    : lavish
      ? PALETTE.goldLight
      : inline
        ? s.light
        : PALETTE.ink;
  const x = W / 2 + (lead - trail) / 2;
  const markName: SymbolName = def.suit ?? (def.type === "major" ? "major" : "greatWork");
  const mark =
    lead > 0
      ? `<path d="${circle(r(x - tw / 2 - 15), r(y - size * 0.33), 9.5)}" fill="${HALO}" opacity="0.7"/>` +
        glyph(
          markName,
          r(x - tw / 2 - 15),
          r(y - size * 0.33),
          7.5,
          lavish ? PALETTE.gold : s.accent,
        )
      : "";
  let trailing = "";
  for (let i = 0; i < (inline ? def.power : 0); i++) {
    const px = r(x + tw / 2 + 14 + i * 16);
    const py = r(y - size * 0.33);
    trailing +=
      `<path d="${circle(px, py, 8)}" fill="${HALO}" opacity="0.85"/>` +
      symbol(look.pipStyle === "star" ? "pipStar" : "pipOrb", px, py, 7, ink);
  }
  return (
    mark +
    trailing +
    haloText(
      x,
      y,
      size,
      color,
      article
        ? `<tspan font-size="${r(size * ARTICLE)}">${article}</tspan> ${esc(rest)}`
        : esc(rest),
      3.6,
    )
  );
};

/** The card's tags on an opaque ribbon, tied in the frame's colour. */
const tagLine = (def: CardDef, s: Scheme, y: number, cx: number, rnd: Rng, reading: boolean) => {
  const txt = def.tags.map((t) => t[0]!.toUpperCase() + t.slice(1)).join(" · ");
  const z = reading ? 15 : 12;
  const h = reading ? 17 : 14;
  const top = y - (reading ? 12.7 : 10.4);
  const w = measure(txt, z, "name") + (reading ? 20 : 18);
  const [x0, x1, t] = [cx - w / 2, cx + w / 2, h / 2];
  // Pointed ends, like a folded paper band.
  const d = `M${r(x0)} ${r(top)}H${r(x1)}L${r(x1 + t * 0.7)} ${r(top + t)}L${r(x1)} ${r(top + h)}H${r(x0)}L${r(x0 - t * 0.7)} ${r(top + t)}Z`;
  return (
    `<path d="${d}" fill="${s.ground[1]}" stroke="${HALO}" stroke-width="2.6" stroke-linejoin="round"/>` +
    drawnLine(d, tonesOf(s), reading ? 1.2 : 0.9, rnd, { amp: 0.2 }) +
    `<text x="${r(cx)}" y="${r(y)}" font-family="${FACES.name.family}" font-weight="${FACES.name.weight}" font-size="${z}" fill="${s.light}" text-anchor="middle">${esc(txt)}</text>`
  );
};

/** Ink of a trigger that fires when the card is lost: dried blood, whatever the suit. */
const LOSS_INK = "#9A2320";

/** The parchment, drawn once per card: a shadow, the sheet, its shaded edges and its border. */
const parchment = (
  def: CardDef,
  s: Scheme,
  box: Rect,
  uid: string,
  rnd: Rng,
  reading: boolean,
  drop: number,
) => {
  const { x, y, w, h } = box;
  // Majors and Great Works have their corners notched, like a plaque.
  const n = def.type === "lesser" ? 0 : 5;
  const panel = n
    ? `M${x + n} ${r(y)}H${x + w - n}A${n} ${n} 0 0 0 ${x + w} ${r(y + n)}V${r(y + h - n)}A${n} ${n} 0 0 0 ${x + w - n} ${r(y + h)}H${x + n}A${n} ${n} 0 0 0 ${x} ${r(y + h - n)}V${r(y + n)}A${n} ${n} 0 0 0 ${x + n} ${r(y)}Z`
    : rrect(x, y, w, h, 5);
  const inset = (px: number, py: number) => Math.min(px - x, x + w - px, py - y, y + h - py);
  // At play size the sheet is a tone darker, so ten of them do not outshine the paintings.
  const paper = reading ? PALETTE.paperPlay : PALETTE.paper;
  return (
    `<path d="${panel}" transform="translate(0 ${drop})" fill="${HALO}" stroke="${HALO}" stroke-width="3" opacity="0.5"/>` +
    `<path d="${panel}" fill="${paper}" stroke="${HALO}" stroke-width="3"/>` +
    hatched(panel, mix(paper, "#A98544", 0.42), rnd, {
      angle: -58,
      gap: reading ? 3.6 : 2.8,
      cover: 0.78,
      opacity: reading ? 0.5 : 0.34,
      edge: 0.4,
      digits: reading ? 0 : 1,
      piece: 12,
      density: (px, py) => Math.max(0, 1 - inset(px, py) / (reading ? 8 : 9)) ** 1.6,
    }) +
    // Plain grain here, and little of it: behind text the paper only needs to not be flat.
    `<path d="${panel}" fill="url(#${uid}-tooth)" opacity="${reading ? 0.05 : 0.08}"/>` +
    drawnLine(panel, tonesOf(s), reading ? 1.9 : 1.6, rnd, { amp: 0.4 }) +
    (reading
      ? ""
      : `<path d="${wobble(rrect(x + 3.4, y + 3.4, w - 6.8, h - 6.8, 3), 0.3, rnd)}" fill="none" stroke="${s.deep}" stroke-width="0.5" opacity="0.6"/>`)
  );
};

/**
 * The effect text on its parchment: the upright effect, then the reversed one after a rule and a
 * reversal glyph. The effect not in force is set back in a paler ink. Condition keywords are bold
 * in the suit's deep tint on a stroke of the suit's colour, as if marked with a wax pencil.
 */
const effectText = (
  s: Scheme,
  box: Rect,
  f: Fitted,
  active: "upright" | "reversed",
  /** Room at the top taken by the tag ribbon. */
  seam: number,
) => {
  const { size, lead } = f;
  const cx = box.x + box.w / 2;
  const maxW = box.w - 10;
  const dimInk = PALETTE.paperFaint;
  // Each line is centred on its own band, between cap height and x-height.
  let y = box.y + seam + (box.h - seam - f.height) / 2 + lead / 2 + size * 0.3;
  let out = "";
  const line = (l: Line, x: number, dim: boolean, max: number) => {
    const left = x - Math.min(lineWidth(l, size), max) / 2;
    const marks = dim
      ? ""
      : boldRuns(l, size)
          .map(
            (b) =>
              `M${r(left + b.from - 1)} ${r(y - size * 0.18)}L${r(left + b.to + 1)} ${r(y - size * 0.26)}`,
          )
          .join("");
    return (
      (marks
        ? `<path d="${marks}" stroke="${s.accent}" stroke-width="${r(size * 0.86)}" opacity="0.26"/>`
        : "") +
      textLine(l, {
        x,
        y,
        size,
        fill: dim ? dimInk : PALETTE.paperInk,
        key: dim ? dimInk : s.deep,
        loss: dim ? dimInk : LOSS_INK,
        maxWidth: max,
      })
    );
  };
  const dimA = f.reversed.length > 0 && active === "reversed";
  for (const l of f.upright) {
    out += line(l, cx, dimA, maxW);
    y += lead;
  }
  if (f.reversed.length > 0) {
    const ry = r(y - lead / 2 - size * 0.3 + f.split / 2);
    out += `<path d="M${r(box.x + 10)} ${ry}H${r(box.x + box.w - 10)}" stroke="${s.deep}" stroke-width="1" stroke-dasharray="1 3" stroke-linecap="round" opacity="0.75"/>`;
    y += f.split;
  }
  const dimB = active === "upright";
  const indent = size * REVERSED_INDENT;
  for (const [i, l] of f.reversed.entries()) {
    if (i === 0) {
      const lw = Math.min(lineWidth(l, size), maxW - indent);
      const gx = cx - (lw + indent) / 2 + size * 0.4;
      out += glyph("reversed", r(gx), r(y - size * 0.32), size * 0.44, dimB ? dimInk : s.deep);
      out += line(l, cx + indent / 2, dimB, maxW - indent);
    } else out += line(l, cx, dimB, maxW);
    y += lead;
  }
  return out;
};

// ---------------------------------------------------------------------------
// States
// ---------------------------------------------------------------------------

const overlays = (
  st: CardState,
  art: Rect,
  H: number,
  width: number,
  tiny: boolean,
  P: Paints,
  reversed = false,
  turned = false,
  /** Height at the window's foot that the tag ribbon or the effect box covers. */
  edge = 0,
) => {
  let under = "";
  let over = "";
  let ring = "";
  // Dim is an even, opaque-card veil in the table's night blue: set back, never see-through.
  if (st.highlight === "dim")
    under += `<rect x="0" y="0" width="${width}" height="${H}" rx="12" fill="#0A0A24" opacity="0.52"/>`;
  // The selection blue as a pencilled paint, defined only on a card that shows it.
  const sel =
    tiny || !(st.highlight === "selectable" || st.highlight === "selected" || st.focus)
      ? ""
      : inkDef(P.sel.slice(5, -1), PALETTE.accent, 6);
  // Selectable is a dashed ring on a dark halo, so it never reads as a suit rim (Tide's teal in
  // particular); selected is solid and tinted.
  if (st.highlight === "selectable") {
    // Inset so the halo stays inside the box. Every corner gets the same solid bracket and each
    // side the same evenly spaced dashes, so the ring is symmetric on any aspect.
    const [i, w] = [tiny ? 6 : 3.5, tiny ? 7 : 3.5];
    const rr = 11;
    const arm = tiny ? 12 : 8;
    const [x0, y0, x1, y1] = [i, i, width - i, H - i];
    const corners =
      `M${x0} ${y0 + rr + arm}V${y0 + rr}A${rr} ${rr} 0 0 1 ${x0 + rr} ${y0}H${x0 + rr + arm}` +
      `M${x1 - rr - arm} ${y0}H${x1 - rr}A${rr} ${rr} 0 0 1 ${x1} ${y0 + rr}V${y0 + rr + arm}` +
      `M${x1} ${y1 - rr - arm}V${y1 - rr}A${rr} ${rr} 0 0 1 ${x1 - rr} ${y1}H${x1 - rr - arm}` +
      `M${x0 + rr + arm} ${y1}H${x0 + rr}A${rr} ${rr} 0 0 1 ${x0} ${y1 - rr}V${y1 - rr - arm}`;
    const period = tiny ? 26 : 14;
    const side = (a: number, b: number, at: (t: number) => string) => {
      const [s0, s1] = [a + rr + arm, b - rr - arm];
      const n = Math.max(1, Math.round((s1 - s0) / period));
      const step = (s1 - s0) / n;
      const dash = step * 0.55;
      return Array.from({ length: n }, (_, k) => {
        const c = s0 + step * (k + 0.5);
        return `M${at(c - dash / 2)}L${at(c + dash / 2)}`;
      }).join("");
    };
    const dashes =
      side(x0, x1, (t) => `${r(t)} ${y0}`) +
      side(x0, x1, (t) => `${r(t)} ${y1}`) +
      side(y0, y1, (t) => `${x0} ${r(t)}`) +
      side(y0, y1, (t) => `${x1} ${r(t)}`);
    ring = `${sel}<rect x="${i}" y="${i}" width="${width - i * 2}" height="${H - i * 2}" rx="${rr}" fill="none" stroke="${HALO}" stroke-width="${w + (tiny ? 5 : 3)}"/><path d="${corners + dashes}" fill="none" stroke="${PALETTE.accent}" stroke-width="${w}"/>`;
  }
  if (st.highlight === "selected")
    ring =
      `${sel}<rect x="0" y="0" width="${width}" height="${H}" rx="12" fill="${PALETTE.accent}" opacity="0.14"/><rect x="${tiny ? 5 : 2.5}" y="${tiny ? 5 : 2.5}" width="${width - (tiny ? 10 : 5)}" height="${H - (tiny ? 10 : 5)}" rx="10" fill="none" stroke="${PALETTE.accent}" stroke-width="${tiny ? 10 : 5}"/>` +
      // The ring stays one solid, saturated blue. Its inner shoulder alone is gone over: a
      // narrow line of the pencilled blue, and a paler pass where the pencil pressed.
      (tiny
        ? ""
        : `<rect x="4.4" y="4.4" width="${width - 8.8}" height="${H - 8.8}" rx="8" fill="none" stroke="${P.sel}" stroke-width="1.4"/>` +
          `<rect x="1.6" y="1.6" width="${width - 3.2}" height="${H - 3.2}" rx="10.6" fill="none" stroke="#CFE8FF" stroke-width="0.8" stroke-linecap="round" stroke-dasharray="19 6 31 9 12 5 44 8" opacity="0.6"/>`);
  const br = tiny ? 19 : 11;
  // Horizontal inset hugs the window wall; the vertical one also clears the poker tag ribbon.
  const xPad = tiny ? 4 : 5;
  const pad = xPad + edge;
  // Ward and sigils stack up from the lower-left corner of the art window. On a card turned on
  // the table the arch is at the bottom, so they stack down from the flat top corner instead.
  const step = (br * 2 + (tiny ? 6 : 4)) * (turned ? -1 : 1);
  // A small card wears its name on a plate over the foot of the art (see MatCard): the marks stand on it.
  const foot = art.y + art.h - br - pad - (tiny ? H * 0.2 : 0);
  let by = turned ? art.y + br + pad : foot;
  const bx = art.x + br + xPad;
  if (st.sigils && st.sigils > 0) {
    const label = String(st.sigils);
    const fs = tiny ? 26 : 14;
    const pillW = br * 2 + measure(label, fs, "bold") + (tiny ? 6 : 4);
    const pill = rrect(bx - br, by - br, pillW, br * 2, br);
    over += `<path d="${tiny ? pill : wobble(pill, 0.35, makeRng(13))}" fill="${HALO}" stroke="${P.ink}" stroke-width="${tiny ? 2.5 : 1.2}"/>`;
    over += symbol("sigil", bx, by, br * 0.62, P.ink);
    over += `<text x="${r(bx + br * 0.85)}" y="${r(by + fs * 0.35)}" font-size="${fs}" font-weight="700" fill="${PALETTE.ink}">${label}</text>`;
    by -= step;
  }
  if (st.ward) over += drawnBadge("ward", bx, by, br, PALETTE.ink, P.ink);
  const cx = art.x + art.w / 2;
  const cy = art.y + art.h / 2;
  if (st.focus) {
    // A see-through ring with a small eye at its top, so the art still shows inside it.
    const fr = tiny ? 36 : 24;
    const sw = tiny ? 7 : 4;
    // Same colour and weight at every size; above tiny the ring is drawn by hand.
    const ringD = tiny ? circle(cx, cy, fr) : wobble(circle(cx, cy, fr), 0.7, makeRng(7));
    over +=
      `<path d="${ringD}" fill="${HALO}" fill-opacity="0.22" stroke="${HALO}" stroke-width="${sw + (tiny ? 6 : 3)}"/>` +
      `<path d="${ringD}" fill="none" stroke="${PALETTE.accent}" stroke-width="${sw}"/>` +
      drawnBadge("focus", cx, cy - fr, tiny ? 15 : 9, PALETTE.accent, P.sel);
    // The ring is drawn after the overlays that define its paint only when it stands alone.
    if (ring === "") over = sel + over;
  }
  // The right-hand corner: the gilt reversal mark, then the hourglass beyond it.
  let ry = turned ? art.y + br + pad : foot;
  const rx = art.x + art.w - br - xPad;
  if (reversed) {
    over += giltMark(rx, ry, br, tiny);
    ry -= step;
  }
  if (st.spent)
    over += drawnBadge("spent", rx, ry, br, EMBER_LIGHT, tiny ? EMBER_LIGHT : EMBER_LIGHT);
  return { under, over, ring };
};

/** The one mark of a reversed card: a small gilt coin with the two arrows cut into it. */
const giltMark = (x: number, y: number, rad: number, tiny: boolean) => {
  const coin = tiny ? circle(x, y, rad) : wobble(circle(x, y, rad), 0.3, makeRng(17));
  return (
    `<path d="${coin}" fill="${PALETTE.gold}" stroke="${HALO}" stroke-width="${tiny ? 4 : 2.6}"/>` +
    (tiny
      ? ""
      : `<path d="${circle(x, y, rad - 1.5)}" fill="none" stroke="${PALETTE.goldLight}" stroke-width="1"/>`) +
    glyph("reversed", x, y, rad * 0.68, "#1A0F08")
  );
};

const EMBER = "#E8863A";
const EMBER_LIGHT = "#FFD3A0";

/**
 * A spent card has burned down: the picture keeps its colours, banked a little, and the rim is
 * charred, with a live ember line where the char meets the card. Drawn over the face and under
 * the corner marks and ports, which stay at full strength.
 */
const burnt = (
  st: CardState,
  H: number,
  width: number,
  size: CardSize,
  uid: string,
  window: string,
) => {
  if (!st.spent) return "";
  const tiny = size === "tiny";
  const rnd = makeRng(29);
  const card = rrect(0, 0, width, H, 12);
  const i = tiny ? 9 : 6.6;
  const hole = rrectHole(i, i, width - i * 2, H - i * 2, 12 - i * 0.6);
  const edge = tiny ? hole : wobble(hole, 1.5, rnd);
  const dash = [22, 6, 9, 5, 34, 8, 14, 7].map((v) => r(v * (0.7 + rnd() * 0.6))).join(" ");
  const line = (color: string, w: number, o: number, rest = "") =>
    `<path d="${edge}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" opacity="${o}"${rest}/>`;
  return (
    `<path d="${card}" fill="#160A12" opacity="0.1"/>` +
    `<path d="${window}" fill="url(#${uid}-bank)"/>` +
    `<path d="${card}${edge}" fill="#130A0B" opacity="0.8"/>` +
    line("#B4481A", tiny ? 7 : 5.5, 0.42) +
    line(EMBER, tiny ? 3 : 1.6, 0.9) +
    (tiny ? "" : line(EMBER_LIGHT, 1, 0.9, ` stroke-dasharray="${dash}"`))
  );
};
/** The banked light over a spent card's picture: deepest at the foot, clear at the top. */
const bankDef = (uid: string) =>
  `<linearGradient id="${uid}-bank" x1="0" y1="0" x2="0" y2="1"><stop offset="0.1" stop-color="#2A0D0A" stop-opacity="0"/><stop offset="1" stop-color="#1C0A0C" stop-opacity="0.36"/></linearGradient>`;

/**
 * The ward's dotted line: bone on a dark under-stroke, with the same colours and dash rhythm at
 * every size. Above tiny it is drawn by hand (the same wavering path for both strokes).
 */
const wardLine = (d: string, tiny: boolean, dashes: string, offset: number) => {
  const line = tiny ? d : wobble(d, 0.6, makeRng(hashStr(d)));
  return (
    `<path d="${line}" fill="none" stroke="${HALO}" stroke-width="${tiny ? 4.6 : 3}" opacity="0.7"/>` +
    `<path d="${line}" fill="none" stroke="${PALETTE.ink}" stroke-width="${tiny ? 2.6 : 1.5}" pathLength="100" stroke-dasharray="${dashes}" stroke-dashoffset="${offset}"/>`
  );
};

// ---------------------------------------------------------------------------
// Face
// ---------------------------------------------------------------------------

/**
 * A card comes in two layers. The `ground` is its frame, picture and parchment: the same in every
 * state, only turned round on a card reversed on the table. The `marks` over it are everything a
 * state can change, with the text, name and ports. A mounted card keeps its ground (and the
 * decoded picture in it) and swaps the few kilobytes of marks.
 *
 * Drawing is slow (stroke geometry, a few milliseconds a card), so both are drawn once, with a
 * placeholder for the ids, and reused.
 */
type Layers = { readonly ground: string; readonly marks: string; readonly turned: boolean };
const memo = <T>(limit: number) => {
  const kept = new Map<string, T>();
  return (key: string, draw: () => T) => {
    const hit = kept.get(key);
    if (hit !== undefined) {
      // Back of the queue: what is on the table outlives what was scrolled past.
      kept.delete(key);
      kept.set(key, hit);
      return hit;
    }
    const made = draw();
    if (kept.size >= limit) {
      const oldest = kept.keys().next();
      if (!oldest.done) kept.delete(oldest.value);
    }
    kept.set(key, made);
    return made;
  };
};
const layouts = memo<Layout>(400);
const grounds = memo<string>(400);
const marked = memo<string>(600);

const renderFace = (
  def: CardDef,
  size: CardSize,
  look: LookConfig,
  st: CardState,
  compact: boolean,
  paintHrefs: ReadonlyArray<string>,
  piece: ArtPiece | undefined,
  /** Identifies everything above except the state. */
  base: string,
  key: string,
): Layers => {
  const uid = UID;
  const tiny = size === "tiny";
  const reading = size === "medium";
  const s = schemeOf(def);
  const L = layouts(base, () => layoutFor(def, look, size, compact));
  const P = paintsOf(uid, size, markColorOf(def, s));
  const { H } = L;
  const reversed = st.reversed === true;
  const readable = reversed && st.reversedView === "readable";
  const effectOnly = reversed && st.reversedView === "effect";
  const paint = PAINTED[`${def.artId}.${s.pattern}`];

  // Seeded from the card, not its state: selecting or spending a card never moves its strokes.
  const seeded = (part: string) => makeRng(hashStr(`${def.id}|${size}|${look.aspect}|${part}`));
  const ground = grounds(base, () => {
    const rnd = seeded("frame");
    const artBody = paintHrefs.length > 0 ? "" : drawArt(piece, def.artId, size, s, uid);
    let out =
      defs(uid, s, size, artBody, markColorOf(def, s)) + frame(H, W, s, def.type, size, uid, rnd);
    if (!tiny)
      out += ornament(
        uid,
        s,
        {
          W,
          H,
          top: size === "large" ? 9.5 : 8.5,
          side: sideStrip(L, look),
        },
        seeded("ornament"),
      );
    out +=
      paint && paintHrefs.length > 0
        ? paintedWindow(paint, paintHrefs, L.art, uid, def.type, s, size, rnd, L.foot) +
          // The tooth stops a little inside the rim, so the rim line keeps its grain.
          tooth(
            H,
            W,
            uid,
            size,
            windowPath(
              { x: L.art.x + 2.5, y: L.art.y + 2.5, w: L.art.w - 5, h: L.art.h - 5 },
              def.type,
            ),
          )
        : artWindow(piece, L.art, uid, artBody, def.type, s, size, rnd, L.foot) +
          tooth(H, W, uid, size);
    if (L.box)
      out += parchment(
        def,
        s,
        L.box,
        uid,
        seeded("parchment"),
        reading,
        size === "large" ? 1.6 : 1.4,
      );
    if (L.tagsY !== null && def.tags.length > 0)
      out += tagLine(def, s, L.tagsY, W / 2, seeded("tags"), reading);
    return out;
  });
  const rotate = reversed && !readable && !effectOnly;
  const marks = marked(key, () => {
    // Ward: a dotted line just outside the art window's own outline, clear of every corner mark.
    // Open along the bottom: sides and top only, so it never meets the tag line or the discs. A
    // dark under-stroke keeps it clear on bright grounds; dashes are spaced by path length and
    // start and end mid-gap, so both sides of the arch match.
    const e = tiny ? 5 : 3.4;
    const wardD = windowPath(
      { x: L.art.x - e, y: L.art.y - e, w: L.art.w + e * 2, h: L.art.h + e - L.foot },
      def.type,
    ).replace(/Z$/, "");
    const [dash, gap] = tiny ? [3, 2] : [2, 4 / 3];
    const ward = st.ward ? wardLine(wardD, tiny, `${dash} ${r(gap)}`, r(dash + gap / 2)) : "";
    // Suit, power, name and effect kinds are game information: they sit above a spent card's char
    // and a dim card's veil, so the card stays identifiable.
    const corner =
      tiny || look.suitStyle === "symbol"
        ? medallion(def, s, tiny ? 39 : 27, L.topY, L.medR, seeded("medallion"), tiny, P.mark) +
          pips(def.power, look, size, L.topY, L.pipR, P.ink)
        : "";
    const name =
      L.nameY === null ? "" : nameLine(def, s, L.nameY, look, L.nameMax, P.ink, reversed);
    const text = L.box
      ? effectText(
          s,
          L.box,
          L.box.text,
          reversed ? "reversed" : "upright",
          reading && L.tagsY !== null && look.namePlacement === "top" ? 3.5 : 0,
        )
      : "";
    let kinds = "";
    if (tiny) {
      // Effect kinds sit in the bottom band below the art window, clear of the S port (either
      // style) and of the ward and selection rings. Three kinds pair the first two in one pill.
      const ks = kindsOf(def);
      const y = H - 34;
      const disc = (x0: number, x1: number, rad = 21) =>
        `<rect x="${x0 - rad}" y="${y - rad}" width="${x1 - x0 + rad * 2}" height="${rad * 2}" rx="${rad}" fill="${HALO}" stroke="${s.rim}" stroke-width="2.5"/>`;
      // Harm always takes the right-hand slot, even alone; otherwise the last of two or three kinds.
      const right = ks.length >= 2 || ks[0] === "harm" ? ks[ks.length - 1]! : undefined;
      const left = right ? ks.slice(0, -1) : ks;
      if (left.length === 1) kinds += disc(34, 34) + glyph(left[0]!, 34, y, 15.5, PALETTE.ink);
      if (left.length === 2)
        kinds +=
          disc(31, 51, 17.5) +
          glyph(left[0]!, 29.6, y, 9.8, PALETTE.ink) +
          glyph(left[1]!, 52.4, y, 9.8, PALETTE.ink);
      if (right) kinds += disc(166, 166) + glyph(right, 166, y, 15.5, PALETTE.ink);
    }

    // Ports: on a reversed card read upright, the table ports are the opposite sides.
    const sides = readable ? def.ports.map((p) => OPPOSITE[p]) : def.ports;
    const dim = st.highlight === "dim";
    const ports = sides
      .map((p) => portMarker(p, H, W, look.portStyle, size, dim, P.ink, mix(s.rim, s.light, 0.25)))
      .join("");

    // Overlays stay upright (readable digits) and follow the art window when the card is turned.
    const art = rotate
      ? { x: W - L.art.x - L.art.w, y: H - L.art.y - L.art.h, w: L.art.w, h: L.art.h }
      : L.art;
    const o = overlays(st, art, H, W, tiny, P, reversed, rotate, L.foot);
    const turn = (x: string) =>
      rotate ? `<g transform="rotate(180 ${W / 2} ${H / 2})">${x}</g>` : x;
    return (
      (st.spent ? bankDef(uid) : "") +
      turn(text) +
      burnt(
        st,
        H,
        W,
        size,
        uid,
        rotate ? turnedWindow(L.art, def.type, H) : windowPath(L.art, def.type),
      ) +
      o.under +
      `<g${dim ? ' opacity="0.8"' : ""}>${turn(ward + corner + name + kinds)}</g>` +
      o.ring +
      turn(ports) +
      o.over
    );
  });
  return { ground, marks, turned: rotate };
};

// ---------------------------------------------------------------------------
// Entry points
// ---------------------------------------------------------------------------

/** Cards are told apart by identity, so a test card that borrows a real id gets its own faces. */
const serials = new WeakMap<CardDef, number>();
let serial = 0;
const serialOf = (def: CardDef) => {
  const known = serials.get(def);
  if (known !== undefined) return known;
  serials.set(def, ++serial);
  return serial;
};

/** What a render really depends on: defaults filled in, and everything that cannot show dropped. */
const resolve = (def: CardDef | null, o: RenderOptions) => {
  const size = o.size ?? "medium";
  const look: LookConfig = { ...DEFAULT_LOOK, ...o.look };
  const given = o.state ?? {};
  const face = def === null || def.artId === "unknown" || given.face === "down" ? null : def;
  const highlight = given.highlight ?? "none";
  const width = o.width ?? CARD_WIDTHS[size];
  const compact = size === "medium" && width < COMPACT_BELOW;
  const st: CardState = face
    ? {
        highlight,
        ward: given.ward === true,
        spent: given.spent === true,
        sigils: given.sigils ?? 0,
        focus: given.focus === true,
        reversed: given.reversed === true,
        ...(given.reversed ? { reversedView: given.reversedView ?? "table" } : {}),
      }
    : { highlight, ward: given.ward === true };
  const paint = face && paintedName(face);
  // A large face opens on the small picture, which the table has usually loaded already.
  const variants = size === "large" ? (["sm", "lg"] as const) : (["sm"] as const);
  const hrefs = paint
    ? variants.map((v) => o.painted?.(paint, v)).filter((url) => url !== undefined)
    : [];
  const piece = face && hrefs.length === 0 ? o.art?.[face.artId] : undefined;
  const base = `${face ? serialOf(face) : 0}|${piece ? "drawn|" : ""}${size}${compact ? "c" : ""}|${look.aspect}|${look.namePlacement}|${look.suitStyle}|${look.portStyle}|${look.pipStyle}|${hrefs.join(" ")}`;
  const key = `${base}|${highlight}|${st.ward}|${st.spent ?? ""}|${st.sigils ?? ""}|${st.focus ?? ""}|${st.reversed ? st.reversedView : ""}`;
  return { size, look, face, st, width, compact, hrefs, piece, base, key };
};

/**
 * Everything the drawing depends on, as one string: two calls with the same key draw the same
 * card. Width is not in it, only the level of detail it picks: a resized card is not redrawn.
 */
export const cardKey = (def: CardDef | null, o: RenderOptions = {}) => resolve(def, o).key;

/** The card back, with a ward and a selection ring when it has them. */
const renderHidden = (size: CardSize, look: LookConfig, st: CardState): Layers => {
  const uid = UID;
  const H = ASPECT_HEIGHT[look.aspect];
  const tiny = size === "tiny";
  const ov = overlays(
    st,
    { x: 28, y: 66, w: W - 56, h: H - 124 },
    H,
    W,
    tiny,
    // The back defines no pencilled ink; only the selection blue, which the overlay brings.
    { ...paintsOf(uid, size, PALETTE.ink), ink: PALETTE.ink },
  );
  // Ward on a face-down card: a dark dotted line inside the back's frame, since a bone line
  // would vanish on the pale ground.
  const i = tiny ? 20 : 13;
  const wardBack = st.ward
    ? `<rect x="${i}" y="${i}" width="${W - i * 2}" height="${H - i * 2}" rx="6" fill="none" stroke="#1B1C4A" stroke-width="${tiny ? 3.4 : 1.8}" pathLength="100" stroke-dasharray="2 1.333" stroke-dashoffset="2.667"/>`
    : "";
  return {
    ground: grounds(`back|${size}|${look.aspect}`, () => renderBack(W, H, size, uid)),
    marks: wardBack + ov.under + ov.ring + ov.over,
    turned: false,
  };
};

/**
 * A card as the two layers a mounted face is made of, for `CardFace.svelte`. `turn` goes on a
 * group round `ground`. Everything else should use `renderCard`.
 */
export const cardLayers = (def: CardDef | null, o: RenderOptions = {}) => {
  const { size, look, face, st, width, compact, hrefs, piece, base, key } = resolve(def, o);
  const H = ASPECT_HEIGHT[look.aspect];
  const l = face
    ? renderFace(face, size, look, st, compact, hrefs, piece, base, key)
    : renderHidden(size, look, st);
  const uid = o.uid ?? "c" + hash(key);
  return {
    viewBox: `0 0 ${W} ${H}`,
    width,
    height: Math.round((width * H) / W),
    turn: l.turned ? `rotate(180 ${W / 2} ${H / 2})` : undefined,
    ground: l.ground.replaceAll(UID, uid),
    marks: l.marks.replaceAll(UID, uid),
  };
};

/**
 * Render a card as a standalone SVG string. `null`, the hidden placeholder, and `face: "down"`
 * render the card back. Output size is `cardDimensions(size, look)` unless `width` is given.
 * `geometricPrecision` keeps the browser from rounding advances at small sizes, so lines come out
 * as wide as they were measured.
 */
export const renderCard = (def: CardDef | null, o: RenderOptions = {}) => {
  const l = cardLayers(def, o);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${l.viewBox}" width="${l.width}" height="${l.height}" font-family="${FONT}" text-rendering="geometricPrecision"><g${l.turn ? ` transform="${l.turn}"` : ""}>${l.ground}</g>${l.marks}</svg>`;
};

/** Just the art for one `artId` on its scheme's sky. For galleries. Lesser art takes a suit scheme. */
export const renderArt = (
  artId: string,
  o: {
    readonly art: Readonly<Record<string, ArtPiece>>;
    readonly size?: CardSize;
    readonly scheme?: Scheme;
    readonly width?: number;
  },
) => {
  const piece = o.art[artId];
  const size = o.size ?? "large";
  const s = o.scheme ?? MAJOR_SCHEME;
  const uid = "a" + hash(artId + size + s.accent);
  const w = piece?.box?.w ?? ART_W;
  const h = piece?.box?.h ?? ART_H;
  const width = o.width ?? CARD_WIDTHS[size];
  const body = drawArt(piece, artId, size, s, uid);
  const sky =
    size === "tiny"
      ? `<rect width="${w}" height="${h}" fill="${flatSky(s)}"/>`
      : `<rect width="${w}" height="${h}" fill="${s.sky[1]}"/>` +
        hatched(`M0 0H${w}V${h}H0Z`, mix(s.sky[0], s.accent, 0.1), makeRng(hashStr(artId)), {
          angle: -58,
          gap: 3,
          opacity: 0.6,
          edge: 0,
          density: (x, y) =>
            1.5 - 1.5 * Math.hypot((x - w / 2) / (w * 0.62), (y - h * 0.45) / (h * 0.6)),
        });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${width}" height="${Math.round((width * h) / w)}">${defs(uid, s, size, body)}${sky}<g fill="none">${body}</g>${size === "tiny" ? "" : `<rect width="${w}" height="${h}" fill="url(#${uid}-tooth)" ${TOOTH}/>`}</svg>`;
};
