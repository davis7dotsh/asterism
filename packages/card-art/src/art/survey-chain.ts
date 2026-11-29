import { circle, star4, starField, type Pt } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const NIGHT = "#0A0912";
const f1 = (v: number) => Math.round(v * 10) / 10;

// Horizon line and distant moor contour covering full bleed (-44..204).
const ridgePts: ReadonlyArray<Pt> = [
  [-44, 100],
  [-10, 96],
  [26, 101],
  [64, 97],
  [104, 95],
  [132, 99],
  [168, 94],
  [204, 98],
];
const ridgeLine = (pts: ReadonlyArray<Pt>) =>
  "M" + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L");
const groundFull = `${ridgeLine(ridgePts)}L204 244L-44 244Z`;
const groundDraw = "M-12 96L26 101L64 97L104 95L132 99L172 94L172 244L-12 244Z";

// Distant low hill band behind the marker pole for atmospheric depth.
const farHills = "M-44 96Q12 83 64 91Q116 79 158 88Q184 84 204 92V106H-44Z";

// Far marker pole planted firmly on the rise at (121, 102), rising cleanly inside the arch.
const poleX = 121;
const poleBaseY = 102;
const poleTopY = 39;
const poleBody = `M${poleX - 1.9} ${poleTopY}H${poleX + 1.9}L${poleX + 2.6} ${poleBaseY}H${poleX - 2.6}Z`;
const poleFinial = circle(poleX, poleTopY - 2.2, 3.2);
const poleCollar = `M${poleX - 3.8} ${poleBaseY - 6.8}H${poleX + 3.8}V${poleBaseY - 2.6}H${poleX - 3.8}Z`;

// Small surveyor's swallowtail pennant fluttering left into the open sky.
const pennant = `M${poleX - 1.4} 43.5C111 42.2 101 46.8 89 47.6L96.8 52.5L90.5 57.4C101 56.2 111 53.2 ${poleX - 1.4} 54.8Z`;
const pennantLit = `M${poleX - 1.4} 43.5C111 42.2 101 46.8 89 47.6L96.2 50.2C104.5 48.8 112 47.6 ${poleX - 1.4} 48.4Z`;

// Near-foreground turned brass plumb weight resting at the near corner end of the taut chain.
// Its pointed tip terminates cleanly on the dark earth (no tail extending from the point!).
const plumbX = 29;
const plumbY = 179.5;
const chainStart: Pt = [41, 169];
const chainEnd: Pt = [poleX - 1.5, poleBaseY - 4.5];
const chainDx = chainEnd[0] - chainStart[0];
const chainDy = chainEnd[1] - chainStart[1];
const chainAngle = (Math.atan2(chainDy, chainDx) * 180) / Math.PI;
const plumbDeg = chainAngle + 4;

type LinkSpec = {
  readonly cx: number;
  readonly cy: number;
  readonly len: number;
  readonly hw: number;
  readonly ringX: number;
  readonly ringY: number;
  readonly ringR: number;
  readonly t: number;
};

/** Perspective-foreshortened Gunter's chain: long brass wire links joined by small brass rings. */
const buildChainLinks = (): ReadonlyArray<LinkSpec> => {
  const count = 7;
  const out: LinkSpec[] = [];
  for (let i = 0; i < count; i++) {
    const u0 = (i / count) ** 1.2;
    const u1 = ((i + 1) / count) ** 1.2;
    const um = (u0 + u1) / 2;
    const x0 = chainStart[0] + chainDx * u0;
    const y0 = chainStart[1] + chainDy * u0;
    const x1 = chainStart[0] + chainDx * u1;
    const y1 = chainStart[1] + chainDy * u1;
    const segLen = Math.hypot(x1 - x0, y1 - y0);
    const scale = 1 - um * 0.56;
    out.push({
      cx: f1((x0 + x1) / 2),
      cy: f1((y0 + y1) / 2),
      len: f1(segLen * 0.78),
      hw: f1(3.3 * scale),
      ringX: f1(x1),
      ringY: f1(y1),
      ringR: f1(2.7 * scale),
      t: um,
    });
  }
  return out;
};

const chainLinks = buildChainLinks();

/** Elongated brass chain link centered at (0,0) along local X. */
const linkOuterD = (len: number, hw: number) => {
  const half = len / 2;
  const r = hw;
  const s = Math.max(0.5, half - r);
  return (
    `M${f1(-s)} ${f1(-r)}H${f1(s)}A${f1(r)} ${f1(r)} 0 0 1 ${f1(s)} ${f1(r)}` +
    `H${f1(-s)}A${f1(r)} ${f1(r)} 0 0 1 ${f1(-s)} ${f1(-r)}Z`
  );
};

// Sculpted turned brass plumb bob: broad collar shoulder tapering smoothly to a crisp point at -X.
const plumbBody =
  "M10.5 -3.6C8.8 -8.2 3.4 -11.4 -3 -10.6C-9 -9.8 -16 -6.2 -24.8 -1.5L-29 0L-24.8 1.5C-16 6.2 -9 9.8 -3 10.6C3.4 11.4 8.8 8.2 10.5 3.6Z";
const plumbCap = "M7.8 -5.8H12C13.8 -5.8 14.4 -3.2 14.4 0C14.4 3.2 13.8 5.8 12 5.8H7.8Z";
const plumbRing = circle(16.4, 0, 3.8);
const plumbRingHole = circle(16.4, 0, 1.9);
const plumbLitStrip =
  "M8 -4.5C3.2 -8.4 -3.2 -8.8 -10.8 -6C-16 -4 -21 -1.9 -26 -0.3C-18.5 -1.3 -10.8 -2.8 -3.2 -3C2.6 -3.2 5.8 -2.4 8 -1.8Z";
const plumbShadowStrip =
  "M9 2.6C4.8 7.4 -2.2 8.8 -10.2 6.6C-16 4.9 -21 2.5 -26 0.4C-17.2 3 -8.6 4.8 -1.2 4.5C3.6 4.3 6.8 3.5 9 2.6Z";
const plumbCollarGroove = "M4.6 -9.4V9.4M7.9 -6.6V6.6";

// Small brass surveyor's tally tag hanging from the third link ring.
const tallyLink = chainLinks[2]!;
const tallyD = `M${tallyLink.ringX} ${f1(tallyLink.ringY + 2)}L${f1(tallyLink.ringX + 3.4)} ${f1(tallyLink.ringY + 8.8)}L${tallyLink.ringX} ${f1(tallyLink.ringY + 12.6)}L${f1(tallyLink.ringX - 3.4)} ${f1(tallyLink.ringY + 8.8)}Z`;

/**
 * Survey Chain: a surveyor's brass chain of long links stretched taut across dark ground from a
 * near brass plumb weight to a far marker pole with a pennant.
 */
export const surveyChain: ArtPiece = {
  focus: [24, 206],
  draw: (p) => {
    const earthDeep = p.mix(p.body, NIGHT, 0.48);
    const poleDark = p.mix(p.body, NIGHT, 0.36);

    const stars = starField([
      [18, 34, 1.2],
      [48, 28, 2.0],
      [76, 44, 1.1],
      [142, 32, 1.3],
      [26, 66, 1.0],
      [146, 68, 1.1],
    ]);

    const horizonHaze = p.scumble(86, 94, 68, 18, {
      color: p.accent,
      pressure: 0.22,
      angle: 2,
    });

    const groundLayer =
      p.dark(groundDraw, earthDeep) +
      p.pencil(groundDraw, {
        color: p.body,
        pressure: 0.65,
        angle: 3,
        fade: { top: 44 },
      }) +
      p.pencil(groundDraw, {
        color: p.accent,
        pressure: 0.24,
        angle: 2,
        fade: { top: 20 },
      }) +
      p.line("M-12 96L26 101L64 97L104 95L132 99L172 94", {
        color: p.light,
        weight: p.tiny ? 1.8 : 1.1,
        opacity: 0.55,
      });

    const chainShadow = p.line(
      `M${chainStart[0] + 1} ${chainStart[1] + 4.5}L${chainEnd[0] + 1} ${chainEnd[1] + 3}`,
      { color: NIGHT, weight: p.tiny ? 8 : 6.5, opacity: 0.85, pressed: false },
    );

    const poleLayer =
      p.glow(poleX, 66, 26, 0.34) +
      p.dark(poleBody, poleDark) +
      p.pencil(poleBody, { color: p.accent, pressure: 0.48, angle: 88 }) +
      p.k(poleBody) +
      p.dark(poleCollar, poleDark) +
      p.pencil(poleCollar, { color: p.light, pressure: 0.85, angle: 4 }) +
      p.m(poleCollar) +
      p.dark(poleFinial, poleDark) +
      p.pencil(poleFinial, { color: p.light, pressure: 0.95 }) +
      p.m(poleFinial) +
      p.dark(pennant, poleDark) +
      p.pencil(pennant, {
        color: p.accent,
        pressure: 0.88,
        angle: -8,
        over: { color: p.light, pressure: 0.45, angle: -4, fade: { top: 5 } },
      }) +
      p.k(pennant);

    const linksSvg = chainLinks
      .map((lk) => {
        const outer = linkOuterD(lk.len, p.tiny ? Math.max(lk.hw, 2.6) : lk.hw);
        const hole =
          lk.hw > 1.7 && !p.tiny ? linkOuterD(Math.max(2, lk.len - 3.6), lk.hw * 0.44) : "";
        const ringD = circle(lk.ringX, lk.ringY, Math.max(1.5, lk.ringR));
        return (
          `<g transform="translate(${lk.cx} ${lk.cy}) rotate(${f1(chainAngle)})">` +
          p.line(outer, { color: NIGHT, weight: p.tiny ? 4.2 : 2.8, pressed: false }) +
          p.pencil(outer, { color: p.light, pressure: 0.96, angle: 0 }) +
          (hole ? p.dark(hole, earthDeep) : "") +
          p.line(outer, { color: p.ink, weight: p.tiny ? 1.8 : 1.25 }) +
          `</g>` +
          p.pencil(ringD, { color: p.ink, pressure: 1 }) +
          (p.tiny ? "" : p.m(ringD))
        );
      })
      .join("");

    const tallyLayer = p.tiny
      ? ""
      : p.dark(tallyD, NIGHT) +
        p.pencil(tallyD, { color: p.light, pressure: 0.86, angle: 86 }) +
        p.f(tallyD);

    const plumbLayer =
      p.glow(plumbX + 2, plumbY - 2, p.tiny ? 26 : 20, 0.55, p.light) +
      `<g transform="translate(${plumbX} ${plumbY}) rotate(${f1(plumbDeg)})">` +
      p.line(plumbBody, { color: NIGHT, weight: p.tiny ? 6 : 4.2, pressed: false }) +
      p.dark(plumbBody, earthDeep) +
      p.pencil(plumbBody, {
        color: p.accent,
        pressure: 0.92,
        angle: 0,
        over: { color: p.light, pressure: 0.72, angle: -4, fade: { top: 9 } },
      }) +
      p.pencil(plumbLitStrip, { color: "#FFFFFF", pressure: 0.96, angle: 0, within: plumbBody }) +
      p.pencil(plumbShadowStrip, { color: NIGHT, pressure: 0.55, angle: 4, within: plumbBody }) +
      p.pencil(plumbCap, { color: p.light, pressure: 0.9, angle: 88 }) +
      p.pencil(plumbRing, { color: p.light, pressure: 0.95 }) +
      p.dark(plumbRingHole, earthDeep) +
      (p.tiny ? "" : p.f(plumbCollarGroove)) +
      p.k(plumbBody) +
      p.m(plumbCap + plumbRing) +
      `</g>` +
      (p.tiny
        ? ""
        : p.pencil(star4(plumbX - 4, plumbY - 4, 4.4, 0.24), { color: "#FFFFFF", pressure: 1 }));

    return (
      p.stars(stars) +
      horizonHaze +
      groundLayer +
      poleLayer +
      chainShadow +
      tallyLayer +
      linksSvg +
      plumbLayer
    );
  },
  reference: (k) => {
    const earth = k.tone(k.local.earth);
    const moss = k.tone(k.local.moss);
    const wood = k.tone(k.local.darkWood);
    const brass = k.tone(k.local.brass);
    const gold = k.tone(k.local.gold);
    const flag = k.tone(k.local.crimson);
    const stone = k.tone(k.local.slate);

    // Rich dark moor ground firmly in the suit's shadow family so the bright brass chain pops on Tide, Root and Veil.
    const moorTop = k.mix(earth.shadow, k.suit.dark, 0.56);
    const moorMid = k.mix(earth.deep, k.suit.deep, 0.5);
    const moorDeep = k.mix(k.suit.deep, "#07080D", 0.36);

    const plumbAt = (content: string | (() => string)) =>
      k.at(plumbX, plumbY, plumbDeg, 1, content);

    // Subtle organic moor tufts and dark stones on the ground margins for natural scale.
    const tufts: ReadonlyArray<readonly [number, number, number]> = [
      [-12, 134, 1.1],
      [14, 128, 0.95],
      [52, 118, 0.8],
      [146, 124, 0.95],
      [164, 158, 1.15],
      [130, 178, 1.1],
      [86, 198, 1.2],
      [166, 202, 1.1],
    ];
    const groundTufts = tufts
      .map(([x, y, s]) =>
        k.taper(
          `M${x} ${y}Q${f1(x - 4 * s)} ${f1(y - 6 * s)} ${f1(x - 7 * s)} ${f1(y - 9 * s)}` +
            `M${f1(x + 2)} ${y}Q${f1(x + 4 * s)} ${f1(y - 6 * s)} ${f1(x + 6 * s)} ${f1(y - 10 * s)}`,
          [2.0 * s, 1.4 * s, 0.4],
          k.mix(moss.shadow, k.suit.deep, 0.45),
          0.78,
        ),
      )
      .join("");

    // Perspective brass chain links, dark recessed interiors, glowing brass highlights & joints.
    let chainPic = "";
    let chainSal = "";
    let chainCrisp = "";
    for (const lk of chainLinks) {
      const scale = 1 - lk.t * 0.56;
      const outer = linkOuterD(lk.len, Math.max(2.0, lk.hw));
      const inner = linkOuterD(Math.max(2.4, lk.len - 4.0 * scale), Math.max(0.85, lk.hw * 0.44));
      const topRail = `M${f1(-lk.len * 0.42)} ${f1(-lk.hw * 0.62)}H${f1(lk.len * 0.42)}`;
      const botRail = `M${f1(-lk.len * 0.38)} ${f1(lk.hw * 0.62)}H${f1(lk.len * 0.38)}`;
      const linkAt = (svg: string) => k.at(lk.cx, lk.cy, chainAngle, 1, svg);
      chainPic +=
        linkAt(
          k.fill(
            outer,
            k.lin(
              [0, -lk.hw],
              [0, lk.hw],
              [
                [0, "#FFF4C2"],
                [0.32, gold.lit],
                [0.72, brass.mid],
                [1, brass.deep],
              ],
            ),
          ) +
            k.fill(inner, moorDeep, 0.92) +
            k.line(topRail, "#FFF9D8", Math.max(1.2, 1.75 * scale), 0.96) +
            k.line(botRail, brass.lit, Math.max(0.9, 1.15 * scale), 0.8),
        ) +
        k.fill(
          circle(lk.ringX, lk.ringY, Math.max(1.75, lk.ringR)),
          k.ball(gold, [lk.ringX, lk.ringY], Math.max(1.95, lk.ringR)),
        );
      chainSal +=
        linkAt(k.mark(outer, 0.96, 2.2)) +
        k.mark(circle(lk.ringX, lk.ringY, Math.max(2.0, lk.ringR)), 0.96, 1.8);
      if (lk.t < 0.78) chainCrisp += linkAt(k.mark(outer, 0.9));
    }

    const stars = starField([
      [16, 32, 1.4],
      [48, 28, 2.0],
      [76, 44, 1.3],
      [146, 30, 1.5],
      [-18, 48, 1.4],
      [174, 52, 1.4],
    ]);
    const glints =
      star4(plumbX - 4, plumbY - 4, 3.6, 0.25) +
      circle(chainLinks[0]!.ringX, chainLinks[0]!.ringY - 1, 1.4) +
      circle(chainLinks[2]!.ringX, chainLinks[2]!.ringY - 0.8, 1.3);

    const skyBand = `M${k.view.x} 0H${k.view.x + k.view.w}V102H${k.view.x}Z`;

    const picture =
      // 1. Calm atmospheric suit night sky with smooth horizon mist behind the far marker pole.
      k.sky({
        horizon: 96,
        lift: 0.46,
        patches: 11,
        glow: { at: [108, 84], r: 88, color: k.suit.bright, strength: 0.56 },
      }) +
      k.soft(
        `<ellipse cx="116" cy="84" rx="68" ry="26" fill="${k.suit.haze}" opacity="0.34"/>`,
        8,
      ) +
      // 2. Soft distant hills in deeper suit silhouette.
      k.soft(k.fill(farHills, k.mix(k.suit.dark, k.suit.deep, 0.48), 0.92), 1.8) +
      // 3. Dark receding moor ground across full bleed, with rich mottled terrain depth.
      k.fill(
        groundFull,
        k.lin(
          [0, 94],
          [0, 240],
          [
            [0, moorTop],
            [0.36, moorMid],
            [1, moorDeep],
          ],
        ),
      ) +
      k.clip(
        groundFull,
        k.soft(k.line(ridgeLine(ridgePts), k.suit.haze, 5, 0.36), 3.4) +
          k.soft(
            `<ellipse cx="22" cy="138" rx="58" ry="18" fill="${k.suit.mid}" opacity="0.24"/>` +
              `<ellipse cx="144" cy="162" rx="60" ry="20" fill="${stone.deep}" opacity="0.48"/>` +
              `<ellipse cx="118" cy="198" rx="64" ry="18" fill="${k.suit.dark}" opacity="0.28"/>` +
              `<ellipse cx="70" cy="204" rx="72" ry="22" fill="${k.suit.deep}" opacity="0.62"/>`,
            7,
          ) +
          groundTufts,
      ) +
      // 4. Far marker pole with brass collar, finial, cast shadow and bright crimson pennant.
      k.soft(
        `<path d="M${poleX} ${poleBaseY}L${poleX + 26} ${poleBaseY + 9}L${poleX + 22} ${poleBaseY + 12}L${poleX - 2} ${poleBaseY + 2}Z" fill="${moorDeep}" opacity="0.82"/>`,
        1.6,
      ) +
      k.fill(poleBody, k.shaded(wood, [poleX - 2.5, 70], [poleX + 3, 70])) +
      k.line(`M${poleX - 1.2} ${poleTopY + 1}V${poleBaseY - 1}`, wood.lit, 1.0, 0.75) +
      k.fill(
        poleCollar,
        k.shaded(brass, [poleX - 3.6, poleBaseY - 5], [poleX + 3.6, poleBaseY - 4]),
      ) +
      k.fill(poleFinial, k.ball(gold, [poleX, poleTopY - 2.2], 3.4)) +
      k.fill(
        pennant,
        k.lin(
          [104, 43],
          [104, 58],
          [
            [0, "#E4625A"],
            [0.42, flag.lit],
            [1, flag.shadow],
          ],
        ),
      ) +
      k.fill(pennantLit, "#F5A092", 0.58) +
      // 5. Cast shadow ribbon + soft warm brass gleam on the dark earth beneath the chain.
      k.soft(
        k.line(
          `M${chainStart[0] + 2} ${chainStart[1] + 5.5}L${chainEnd[0] + 1.5} ${chainEnd[1] + 3.2}`,
          "#05050A",
          11,
          0.9,
        ),
        2.6,
      ) +
      k.glow(76, 136, 48, k.local.gold, 0.22) +
      // 6. Brass tally tag and taut perspective surveyor's chain (focal line!).
      k.fill(
        tallyD,
        k.shaded(
          brass,
          [tallyLink.ringX - 2, tallyLink.ringY + 3],
          [tallyLink.ringX + 3, tallyLink.ringY + 11],
        ),
      ) +
      chainPic +
      // 7. Heavy turned brass plumb weight terminating cleanly at the near corner, catching bright light!
      k.glow(plumbX - 2, plumbY - 2, 28, k.local.flame, 0.35) +
      plumbAt(
        k.soft(`<ellipse cx="-5" cy="9" rx="23" ry="7.2" fill="#040409" opacity="0.94"/>`, 2.6) +
          k.fill(
            plumbBody,
            k.lin(
              [-4, -10.5],
              [-2, 10.5],
              [
                [0, "#FFF8D4"],
                [0.24, gold.lit],
                [0.54, brass.mid],
                [0.82, brass.shadow],
                [1, brass.deep],
              ],
            ),
          ) +
          k.clip(
            plumbBody,
            k.fill(plumbLitStrip, "#FFFCE6", 0.92) +
              k.fill(plumbShadowStrip, brass.deep, 0.68) +
              k.line(plumbCollarGroove, brass.deep, 1.4, 0.72),
          ) +
          k.fill(plumbCap, k.shaded(brass, [9, -5.5], [9, 5.5])) +
          k.fill(plumbRing, k.ball(gold, [16.4, 0], 3.9)) +
          k.fill(plumbRingHole, moorDeep),
      );

    return {
      picture,
      salience:
        k.focus(plumbX, plumbY, 32, 26, 1) +
        k.focus(76, 138, 46, 38, 0.9) +
        k.focus(poleX - 6, 60, 28, 32, 0.9) +
        chainSal +
        k.mark(poleBody + pennant + poleFinial + tallyD, 0.88, 2.2) +
        plumbAt(k.mark(plumbBody + plumbCap + plumbRing, 1, 2.4)),
      direction:
        k.dir(skyBand, -6, 0.45) +
        k.dir(groundFull, 2, 0.88) +
        k.flow([chainStart, chainEnd], 16) +
        k.dir(poleBody, 90) +
        k.dir(pennant, -10) +
        plumbAt(() => k.dir(plumbBody, 0) + k.dir(plumbCap, 90)),
      crisp:
        plumbAt(k.mark(plumbBody, 0.95) + k.mark(plumbRing, 0.9)) +
        chainCrisp +
        k.mark(poleBody, 0.9) +
        k.mark(pennant, 0.92),
      specks: k.fill(stars, k.light) + k.fill(glints, "#FFFCE8"),
    };
  },
};
