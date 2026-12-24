import { circle } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const NIGHT = "#08070B";

const FLOOR = 168;
// --- The chair: high-backed, turned out from the table, its seat toward the candle.
const back = "M33 60C38 44 55 38 66 48L69 140L37 151Z";
const pad = "M39.6 66C43 55 54 51 61 57L63.4 131L43 138.4Z";
const seat = "M36 149L69 137L98 146L66 160Z";
const seatEdge = "M36 149L66 160L98 146V153L66 168L36 156.4Z";
const legs = "M38.6 154L37 204M67 164V215M95.6 150L96.6 199";
const leftPost = "M33.6 60L37.6 152";
const rightPost = "M66 48L69 140";
const crest = "M33 61C38 44.6 55 38.6 66 49";
const FINIALS = [
  [33, 54, 4.6],
  [67, 42, 4.6],
] as const;
/** A carved star set in the crest. */
const boss = circle(49.4, 46, 4.6);

// --- The table: a white cloth, one place laid, one candle.
const top = (x1: number) => `M103 149L118 137H${x1}V149Z`;
const fall = (x1: number) =>
  `M103 149H${x1}V201C186 197 178 203 168 200C160 197 154 204 145 201C136 198 129 205 120 202C113 200 108 203 103 201Z`;
const folds =
  "M113 151C114 168 111 184 113 201M131 151C130 170 133 184 131 200M152 151C154 168 151 184 153 200M172 151C171 168 174 184 172 200";
const plate = "M108 143.4C108 139.6 130 139.6 130 143.4C130 147.4 108 147.4 108 143.4Z";
const well = "M112.4 143C112.4 141 125.6 141 125.6 143C125.6 145 112.4 145 112.4 143Z";
const goblet =
  "M152 112C151 122 153 127 157.4 128.4V138C154 138.6 152 139.6 152 141H166C166 139.6 164 138.6 160.6 138V128.4C165 127 167 122 166 112Z";
const CX = 139;
const candle = `M${CX - 4} 98C${CX - 1.4} 96 ${CX + 1.4} 96 ${CX + 4} 98V130H${CX - 4}Z`;
const stick = `M${CX - 8} 129H${CX + 8}L${CX + 3} 133.6V139C${CX + 8} 140 ${CX + 11} 141.4 ${CX + 11} 143.6H${CX - 11}C${CX - 11} 141.4 ${CX - 8} 140 ${CX - 3} 139V133.6Z`;
const flame = `M${CX} 70C${CX + 5} 79 ${CX + 7} 84 ${CX + 5.4} 90C${CX + 4} 96 ${CX - 4} 96 ${CX - 5.4} 90C${CX - 7} 84 ${CX - 3} 79 ${CX} 70Z`;
const flameIn = `M${CX} 79C${CX + 3} 85 ${CX + 3.6} 88 ${CX + 2.6} 91C${CX + 1.6} 94 ${CX - 1.6} 94 ${CX - 2.6} 91C${CX - 3.6} 88 ${CX - 2} 85 ${CX} 79Z`;

/** What the candle throws on the wall: the chair, and somebody sitting in it. */
const shadowChair = `M-17 ${FLOOR}L-20 40C-20 32 -12 32 -11 40L-7 ${FLOOR}Z`;
const sitter = `M-9 ${FLOOR}V122C-10 108 -4 101 4 98C7 96.6 8 94 7 90C0 86 -4 78 -3 69C-1 57 9 51 18 53C25 55 28 60 28 66L32.4 75L29 77.4L29 82C28.6 87 24 88 19 87.4C18.4 92 19 96 23 98C33 103 38 112 41 128L56 ${FLOOR}Z`;

/** Empty Chair: a high-backed chair drawn out from a table laid for one; its shadow is not empty. */
export const emptyChair: ArtPiece = {
  focus: [24, 214],
  draw: (p) => {
    const floor = `M-14 ${FLOOR}H200V246H-14Z`;
    const cloth = top(200) + fall(200);
    // The drawn art shows only the 160 units of its box: the scene moves over so the candle is in it.
    return `<g transform="translate(-3 0)">${
      p.glow(CX - 10, 92, 84, 0.5) +
      p.glow(22, 88, 74, 0.6) +
      p.dark(shadowChair + sitter, NIGHT) +
      p.dark(floor, p.mix(p.body, NIGHT, 0.35)) +
      p.pencil(floor, { color: p.accent, pressure: 0.34, angle: 2, fade: { top: 46 } }) +
      p.line(legs, { color: p.accent, weight: p.tiny ? 6 : 5 }) +
      p.dark(back + seat + seatEdge) +
      p.pencil(back, { color: p.accent, pressure: 0.5, angle: 86 }) +
      p.pencil(pad, {
        color: p.light,
        pressure: 0.62,
        angle: 84,
        fade: { from: [64, 90], to: [36, 110] },
      }) +
      p.pencil(seat, { color: p.light, pressure: 0.85, angle: 14 }) +
      p.pencil(seatEdge, { color: p.accent, pressure: 0.5, angle: 0 }) +
      p.k(back) +
      p.m(pad) +
      p.m(seat + seatEdge) +
      p.pencil(FINIALS.map(([x, y, r]) => circle(x, y, r)).join("") + boss, {
        color: p.light,
        pressure: 1,
      }) +
      p.dark(cloth) +
      p.pencil(fall(200), { color: p.ink, pressure: 0.6, angle: 88 }) +
      p.pencil(top(200), { color: p.ink, pressure: 1, angle: 0 }) +
      p.f(folds) +
      p.k(cloth) +
      p.pencil(plate, { color: p.light, pressure: 1, angle: 0 }) +
      p.m(plate) +
      p.dark(stick + goblet) +
      p.pencil(stick + goblet, { color: p.accent, pressure: 0.9, angle: 88 }) +
      p.m(stick) +
      p.dark(candle) +
      p.pencil(candle, { color: p.ink, pressure: 0.95, angle: 88 }) +
      p.m(candle) +
      p.pencil(flame, { color: p.accent, pressure: 1, angle: -84 }) +
      p.pencil(flameIn, { color: p.light, pressure: 1, angle: -86 }) +
      p.m(flame)
    }</g>`;
  },
  reference: (k) => {
    const [x0, x1] = [k.view.x - 2, k.view.x + k.view.w + 2];
    const wood = k.tone(k.local.wood);
    const plush = k.tone(k.mix(k.local.crimson, k.local.berry, 0.4));
    const gold = k.tone(k.local.gold);
    const linen = k.pale(k.local.salt, 0.8);
    const wax = k.pale(k.local.wax, 0.7);
    const boards = k.tone(k.local.darkWood);
    const floor = `M${x0} ${FLOOR}H${x1}V244H${x0}Z`;
    const cloth = top(x1) + fall(x1);
    const post = (d: string, w: number) =>
      k.line(d, wood.shadow, w) + k.at(0.9, 0, 0, 1, k.line(d, wood.lit, w * 0.5));

    const picture =
      k.sky({
        horizon: 110,
        lift: 0.5,
        patches: 9,
        glow: { at: [CX - 40, 92], r: 126, color: k.suit.bright, strength: 0.8 },
      }) +
      // The wall is lit from the candle and warm only close to it.
      k.glow(14, 76, 62, k.suit.haze, 0.6) +
      k.glow(CX, 88, 62, k.local.flameEdge, 0.4) +
      k.glow(CX, 86, 44, k.local.flame, 0.7) +
      k.soft(k.fill(shadowChair + sitter, k.mix(k.suit.deep, k.suit.dark, 0.35), 0.93), 0.9) +
      k.fill(
        floor,
        k.lin(
          [120, FLOOR],
          [60, 240],
          [
            [0, k.mix(boards.lit, k.suit.mid, 0.45)],
            [0.4, boards.shadow],
            [1, k.suit.deep],
          ],
        ),
      ) +
      k.clip(
        floor,
        k.taper(
          "M60 168L20 244M92 168L74 244M118 168L122 244M20 168L-40 236",
          [0.8, 2.2, 3.4],
          k.suit.deep,
          0.7,
        ),
      ) +
      k.taper(`M${x0} ${FLOOR}H${x1}`, [3, 2.4, 3], k.suit.deep, 0.8) +
      // The chair's shadow on the boards, thrown away from the light.
      k.soft(k.fill("M68 216L38 206L-38 218V236L22 232L96 201Z", k.suit.deep, 0.75), 2.4) +
      // Chair: far leg, back, seat, near legs.
      post(legs, 6) +
      k.fill(
        back,
        k.lin(
          [70, 80],
          [34, 100],
          [
            [0, wood.lit],
            [0.35, wood.mid],
            [1, wood.shadow],
          ],
        ),
      ) +
      k.fill(
        pad,
        k.lin(
          [65, 70],
          [39, 120],
          [
            [0, plush.glint],
            [0.3, plush.lit],
            [0.7, plush.mid],
            [1, plush.shadow],
          ],
        ),
      ) +
      k.clip(pad, k.soft(k.taper("M42 60L44 138", [7, 6, 9], plush.deep, 0.8), 1.4)) +
      k.taper(leftPost, [5, 5, 6], wood.shadow) +
      k.taper(rightPost, [5, 5, 6], wood.lit) +
      k.taper(rightPost, [1.6, 2, 1.6], gold.glint, 0.9) +
      k.taper(crest, [5, 7.4, 6], k.mix(gold.lit, wood.lit, 0.25)) +
      k.fill(boss, k.ball(gold, [49.4, 46], 5, [52, 44])) +
      FINIALS.map(([x, y, r]) =>
        k.fill(circle(x, y, r), k.ball(gold, [x, y], r * 1.1, [x + 1.6, y - 1])),
      ).join("") +
      k.fill(
        seatEdge,
        k.lin(
          [98, 150],
          [36, 156],
          [
            [0, wood.glint],
            [0.4, wood.lit],
            [0.5, wood.mid],
            [1, wood.shadow],
          ],
        ),
      ) +
      k.fill(
        seat,
        k.lin(
          [96, 146],
          [40, 150],
          [
            [0, plush.glint],
            [0.45, plush.lit],
            [1, plush.shadow],
          ],
        ),
      ) +
      // The table, all in white.
      k.soft(k.fill(`M97 203H${x1}V212H105Z`, k.suit.deep, 0.8), 1.8) +
      k.fill(
        fall(x1),
        k.lin(
          [0, 149],
          [0, 204],
          [
            [0, linen.lit],
            [0.35, linen.mid],
            [1, linen.shadow],
          ],
        ),
      ) +
      k.clip(cloth, k.taper(folds, [1.4, 4, 6.5], linen.deep, 0.7)) +
      k.fill(
        top(x1),
        k.lin(
          [CX, 0],
          [97, 0],
          [
            [0, "#FFFDF2"],
            [1, linen.lit],
          ],
        ),
      ) +
      k.taper(`M103 149H${x1}`, [1.4, 1.8, 1.4], linen.glint) +
      // One place laid.
      k.fill("M104 146.4C109 149 127 149 132 146C129 143 108 142 104 146.4Z", linen.shadow, 0.9) +
      k.fill(plate, gold.mid) +
      k.fill(well, linen.glint) +
      k.fill(
        goblet,
        k.lin(
          [151, 0],
          [167, 0],
          [
            [0, gold.glint],
            [0.35, gold.lit],
            [0.6, gold.mid],
            [1, gold.shadow],
          ],
        ),
      ) +
      // The candle.
      k.fill(
        stick,
        k.lin(
          [CX - 11, 0],
          [CX + 11, 0],
          [
            [0, gold.shadow],
            [0.35, gold.lit],
            [0.6, gold.mid],
            [1, gold.shadow],
          ],
        ),
      ) +
      k.fill(
        candle,
        k.lin(
          [0, 96],
          [0, 131],
          [
            [0, k.local.flameCore],
            [0.4, wax.lit],
            [1, wax.mid],
          ],
        ),
      ) +
      k.soft(k.fill(flame, k.local.flameEdge, 0.8), 2.4) +
      k.fill(
        flame,
        k.lin(
          [0, 70],
          [0, 96],
          [
            [0, k.local.flameEdge],
            [0.5, k.local.flame],
            [1, k.local.flame],
          ],
        ),
      ) +
      k.fill(flameIn, k.local.flameCore);

    return {
      picture,
      salience:
        k.focus(CX, 92, 24, 34) +
        k.mark(back + seat + seatEdge, 0.75, 2) +
        k.mark(k.taperPath(legs, 7), 0.7, 1) +
        k.mark(FINIALS.map(([x, y, r]) => circle(x, y, r)).join("") + boss, 0.95, 2) +
        k.mark(plate + goblet + stick, 1, 2) +
        k.mark(cloth, 0.45, 1) +
        k.mark(sitter + shadowChair, 0.6, 3),
      direction:
        k.dir(floor, 2) +
        k.dir(back, 87) +
        k.dir(seat, 14) +
        k.dir(fall(x1), 88) +
        k.dir(top(x1), 0) +
        k.dir(shadowChair + sitter, 82) +
        k.dir(candle + stick, 90) +
        k.dir(flame, 90),
      crisp:
        k.mark(back + seat + seatEdge) +
        k.mark(cloth) +
        k.mark(plate + goblet + candle + stick) +
        k.mark(flameIn) +
        k.mark(sitter + shadowChair),
    };
  },
};
