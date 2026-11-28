import type { CardSize } from "./look.ts";
import { PALETTE } from "./palette.ts";
import { hatched, layDef, rrect, rrectHole, toothDef } from "./paper.ts";
import { star4 } from "./pen.ts";
import { hashStr, makeRng, mix, wobble } from "./pencil.ts";

/** Back pencils: the only pale card on the table, so face down never reads as a face. No gold. */
const BONE = ["#EADDBB", "#CBB78C"] as const;
const INK = "#1D1838";
/** The indigo pencil the harlequin is hatched in: bluer and lighter than the rim, so it never greys the bone. */
const INDIGO = "#4B3F98";

/**
 * Card back: a bone ground laid heavily over the dark paper, with an indigo harlequin, a thick
 * indigo rim and a dark lozenge holding the seven-star asterism. Point-symmetric (reads the same
 * reversed), no art window, no ports.
 */
export const renderBack = (W: number, H: number, size: CardSize, uid: string) => {
  const tiny = size === "tiny";
  const large = size === "large";
  const cx = W / 2;
  const cy = H / 2;
  const sw = (k: number, t: number) => (tiny ? t : k);
  const id = `${uid}-bk`;
  const rnd = makeRng(hashStr(`back|${size}|${H}`));
  const hand = (d: string, amp = 0.4) => (tiny ? d : wobble(d, amp, rnd));
  const card = rrect(0, 0, W, H, 12);
  // Harlequin tile: one indigo lozenge per tile, so the tile corners form the bone lozenges. At
  // medium and large the tile holds three, each hatched by hand a little differently.
  const tw = 25;
  const th = 34;
  const lozenge = (x: number) =>
    `M${x + tw / 2} 0L${x + tw} ${th / 2}L${x + tw / 2} ${th}L${x} ${th / 2}Z`;
  const cell = (x: number) =>
    tiny
      ? `<path d="${lozenge(x)}" fill="${INDIGO}" fill-opacity="0.22" stroke="${INK}" stroke-width="1.4" stroke-opacity="0.45"/>`
      : // The dark lozenges carry the hatching; the bone ones between them stay clean.
        `<path d="${lozenge(x)}" fill="${INDIGO}" fill-opacity="0.08"/>` +
        // The three lozenges in the tile differ in angle, pitch and pressure, as shapes hatched
        // one after the other do.
        hatched(lozenge(x), INDIGO, rnd, {
          angle: [-58, -47, -66][x / tw]!,
          gap: (large ? 1.9 : 2.6) * [1, 1.14, 0.92][x / tw]!,
          cover: 0.6,
          opacity: [0.36, 0.28, 0.32][x / tw]!,
          maxLen: 14,
        }) +
        `<path d="${hand(lozenge(x), 0.55)}" fill="none" stroke="${INK}" stroke-width="0.6" stroke-opacity="0.5"/>` +
        // A dot on each of the lozenge's four tile corners, so none is cut at the tile's seam.
        [x, x + tw]
          .flatMap((dx) =>
            [0, th].map(
              (dy) => `<circle cx="${dx}" cy="${dy}" r="1.3" fill="${INK}" fill-opacity="0.3"/>`,
            ),
          )
          .join("");
  let out =
    `<defs>` +
    (tiny
      ? ""
      : toothDef(`${id}t`, large) +
        layDef(`${id}l`, {
          color: BONE[0],
          angle: -58,
          gap: large ? 2.4 : 3.2,
          cover: 0.84,
          opacity: 0.94,
        }) +
        layDef(`${id}r`, {
          color: mix(INK, "#5A4FB0", 0.45),
          angle: -58,
          gap: large ? 1.7 : 2.2,
          cover: 0.7,
          opacity: 0.55,
          tile: [43, 37],
          len: [5, 12],
          seed: 5,
        })) +
    `<pattern id="${id}p" width="${tiny ? tw : tw * 3}" height="${th}" patternUnits="userSpaceOnUse" x="${cx - tw / 2}" y="${cy - th / 2}">${cell(0)}${tiny ? "" : cell(tw) + cell(tw * 2)}</pattern>` +
    `</defs>`;
  // Ground: the shade bone as a solid lay, the pale bone stroked over it, then the harlequin.
  out += `<path d="${card}" fill="${mix(BONE[0], BONE[1], tiny ? 0.4 : 0.6)}"/>`;
  if (!tiny) out += `<path d="${card}" fill="url(#${id}l)"/>`;
  out += `<path d="${card}" fill="url(#${id}p)"/>`;
  const rw = sw(6, 9);
  const band = card + hand(rrectHole(rw, rw, W - rw * 2, H - rw * 2, 12 - rw), 0.5);
  out += `<path d="${band}" fill="${INK}"/>`;
  if (!tiny) out += `<path d="${band}" fill="url(#${id}r)"/>`;
  out += `<path d="${hand(rrect(rw + 4, rw + 4, W - (rw + 4) * 2, H - (rw + 4) * 2, 6), 0.8)}" fill="none" stroke="${INK}" stroke-width="${sw(1.2, 3)}" stroke-linecap="round"/>`;

  // The lozenge: indigo, bone-edged, with the asterism inside.
  const hw = tiny ? 66 : 58;
  const hh = Math.min(tiny ? 104 : 92, (H - 2 * (rw + 30)) / 2);
  const loz = (a: number, b: number) =>
    `M${cx} ${cy - b}L${cx + a} ${cy}L${cx} ${cy + b}L${cx - a} ${cy}Z`;
  out += tiny
    ? `<path d="${loz(hw + 7, hh + 11)}" fill="${INK}" fill-opacity="0.18"/>`
    : // A soft shadow round the lozenge: fine, close strokes that thin away from it.
      hatched(loz(hw + 8, hh + 12), INK, rnd, {
        angle: -58,
        gap: 1.7,
        cover: 0.5,
        opacity: 0.2,
        edge: 0,
        piece: 5,
        density: (x, y) => 3 - 2.8 * (Math.abs(x - cx) / (hw + 8) + Math.abs(y - cy) / (hh + 12)),
      });
  out += `<path d="${hand(loz(hw, hh), 0.5)}" fill="${INK}"/>`;
  // A lighter indigo worked into the lozenge's heart, so the dark is drawn, not flat.
  if (!tiny)
    out += hatched(loz(hw - 3, hh - 5), "#3B3180", rnd, {
      angle: -58,
      gap: large ? 2 : 2.8,
      cover: 0.55,
      opacity: 0.4,
      density: (x, y) => 1 - (Math.abs(x - cx) / hw + Math.abs(y - cy) / hh) * 0.5,
      piece: 11,
    });
  out += `<path d="${hand(loz(hw - (tiny ? 9 : 6), hh - (tiny ? 13 : 9)))}" fill="none" stroke="${PALETTE.ink}" stroke-width="${sw(1, 3)}"/>`;
  if (!tiny)
    out += `<path d="${hand(loz(hw - 10, hh - 15))}" fill="none" stroke="${PALETTE.ink}" stroke-width="0.5" stroke-opacity="0.6"/>`;
  // Seven bone stars joined by lines, point-symmetric, scaled to the lozenge.
  const k = Math.min(hw / 58, hh / 92) * (tiny ? 0.92 : 1);
  const pts = [
    [0, 0],
    [14, -24],
    [-14, 24],
    [27, -3],
    [-27, 3],
    [8, 40],
    [-8, -40],
  ] as const;
  const P = (i: number) => `${cx + pts[i]![0] * k} ${cy + pts[i]![1] * k}`;
  out += `<path d="${hand(`M${P(6)}L${P(1)}L${P(3)}M${P(1)}L${P(0)}L${P(2)}L${P(4)}M${P(2)}L${P(5)}`, 0.45)}" fill="none" stroke="${PALETTE.ink}" stroke-width="${sw(1.1, 3.2)}" stroke-opacity="0.8"/>`;
  out += `<path d="${pts.map(([x, y], i) => star4(cx + x * k, cy + y * k, i === 0 ? sw(9, 15) : sw(5, 9), 0.22)).join("")}" fill="${PALETTE.ink}"/>`;
  // Indigo crescents beyond the lozenge tips, mirrored through the centre.
  const crescent = (y: number) =>
    `M${cx + 3} ${y - 9}A9 9 0 1 0 ${cx + 3} ${y + 9}A11.5 11.5 0 0 1 ${cx + 3} ${y - 9}Z`;
  const off = hh + (tiny ? 26 : 22);
  if (cy - off - 9 > rw + 6) {
    out += `<path d="${hand(crescent(cy - off), 0.35)}" fill="${INK}"/>`;
    out += `<g transform="rotate(180 ${cx} ${cy})"><path d="${hand(crescent(cy - off), 0.35)}" fill="${INK}"/></g>`;
  }
  // Corner stars, indigo.
  const c = rw + (tiny ? 16 : 14);
  const cs = sw(5.5, 9);
  out += `<path d="${hand(star4(c, c, cs, 0.25) + star4(W - c, c, cs, 0.25) + star4(c, H - c, cs, 0.25) + star4(W - c, H - c, cs, 0.25), 0.3)}" fill="${INK}"/>`;
  // Paper tooth over all of it. Plain grain, not soft light: on this heavy pale lay the dark
  // paper shows through as it is.
  return tiny ? out : out + `<path d="${card}" fill="url(#${id}t)" opacity="0.24"/>`;
};
