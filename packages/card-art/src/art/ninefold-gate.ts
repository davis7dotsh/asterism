import { circle, rays, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const ROSE = "#B85D54";
const GOLD_DEEP = "#8F601C";
const GOLD_WARM = "#C87D2E";
const SANCTUARY_DARK = "#170F24";
const KEY_LINE = "#241309";
const FLOOR_DARK = "#0A081A";
const HOT = "#FFFDF2";

const r = (v: number) => Math.round(v * 10) / 10;

/** The Ninefold Gate: nine lancet arches nested into one corridor of warm light, a key of light at its end. Play two more cards. */
export const ninefoldGate: ArtPiece = {
  focus: [26, 198],
  draw: (p) => {
    const cx = 80;
    const vy = 112;
    const floorY = 212;
    const w0 = 60;
    const springH = 34;
    const apexH = 90;
    const tiny = p.tiny;
    const large = p.size === "large";

    // True 1-point perspective: equally spaced arches along depth z_k = 1 + k * step.
    const step = 0.21;
    const depth = (k: number) => 1 / (1 + k * step);
    const t8 = depth(8);
    const floorAt = (t: number) => vy + (floorY - vy) * t;

    const archMetrics = (t: number, pad = 0) => {
      const w = w0 * t + pad;
      const bottom = floorAt(t);
      const spring = vy - springH * t;
      const apex = vy - apexH * t - pad * 1.15;
      return { w, bottom, spring, apex };
    };

    const archCurve = (t: number, pad = 0) => {
      const { w, spring, apex } = archMetrics(t, pad);
      const c1y = spring - 30 * t - pad * 0.35;
      const c2y = apex + 20 * t;
      return (
        `M${r(cx - w)} ${r(spring)}` +
        `C${r(cx - w)} ${r(c1y)} ${r(cx - w * 0.5)} ${r(c2y)} ${r(cx)} ${r(apex)}` +
        `C${r(cx + w * 0.5)} ${r(c2y)} ${r(cx + w)} ${r(c1y)} ${r(cx + w)} ${r(spring)}`
      );
    };

    const archPath = (t: number, pad = 0) => {
      const { w, bottom, spring } = archMetrics(t, pad);
      return (
        `M${r(cx - w)} ${r(bottom)}V${r(spring)}` +
        archCurve(t, pad).replace(/^M[^C]+/, "") +
        `V${r(bottom)}`
      );
    };

    /** Disjoint lancet arch frame between outer `tOut` and inner `tIn` (no overlapped strokes). */
    const archBay = (tOut: number, tIn: number) => {
      const i = archMetrics(tIn);
      const c1i = i.spring - 30 * tIn;
      const c2i = i.apex + 20 * tIn;
      return (
        archPath(tOut) +
        `L${r(cx + i.w)} ${r(i.bottom)}V${r(i.spring)}` +
        `C${r(cx + i.w)} ${r(c1i)} ${r(cx + i.w * 0.5)} ${r(c2i)} ${r(cx)} ${r(i.apex)}` +
        `C${r(cx - i.w * 0.5)} ${r(c2i)} ${r(cx - i.w)} ${r(c1i)} ${r(cx - i.w)} ${r(i.spring)}` +
        `V${r(i.bottom)}Z`
      );
    };

    // Exactly nine arches (0..8) in medium/large; five well-separated arches at tiny.
    const allKs = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    const archSpecs = tiny
      ? [
          { t: 1.0, u: 0.0 },
          { t: 0.78, u: 0.25 },
          { t: 0.61, u: 0.5 },
          { t: 0.48, u: 0.75 },
          { t: t8, u: 1.0 },
        ]
      : allKs.map((k) => ({ t: depth(k), u: k / 8 }));

    // --- Receding arch bays: discrete pressure & colour steps (darker outer -> warm amber centre) ---
    const bayPalette = (u: number) => {
      if (u < 0.34) return p.mix("#26205E", "#523770", u / 0.34);
      if (u < 0.68) return p.mix("#523770", ROSE, (u - 0.34) / 0.34);
      return p.mix(ROSE, GOLD_WARM, (u - 0.68) / 0.32);
    };

    let baysSvg = "";
    for (let idx = 0; idx < archSpecs.length - 1; idx++) {
      const a = archSpecs[idx]!;
      const b = archSpecs[idx + 1]!;
      const uMid = (a.u + b.u) * 0.5;
      const bay = archBay(a.t, b.t);
      const col = bayPalette(uMid);
      // Discrete pressure steps from a light veil on the outer bay to warm ochre near the centre.
      const press = tiny ? 0.16 + uMid * 0.44 : 0.24 + uMid * 0.46;
      const ang = idx % 2 === 0 ? 85 : -84;
      baysSvg += p.pencil(bay, { color: col, pressure: press, angle: ang });
    }

    // Innermost sanctuary back bay: warm amber-ochre around the arch & threshold, thinning into a
    // darker shadow pocket directly behind the key so the burnished gold key glows bright against it.
    const yBack = floorAt(t8);
    const bowY = 102;
    const innerArch = archPath(t8) + "Z";
    const keyPocket = (x: number, y: number) => {
      const d = Math.hypot((x - cx) * 1.15, (y - (bowY + 11)) * 0.72);
      return Math.min(1, Math.max(0.08, (d - 9) / 14));
    };
    const sanctuaryBay =
      p.dark(innerArch, SANCTUARY_DARK) +
      p.pencil(innerArch, {
        color: GOLD_WARM,
        pressure: tiny ? 0.5 : 0.56,
        angle: 88,
        ...(tiny ? {} : { fade: keyPocket }),
      }) +
      p.pencil(innerArch, {
        color: p.accent,
        pressure: tiny ? 0.42 : 0.48,
        angle: -86,
        fade: tiny
          ? { at: [cx, bowY + 8], r: 38, hold: 0.2 }
          : (x, y) => {
              const ringLift = Math.max(0, 1 - Math.hypot(x - cx, y - (bowY + 12)) / 42);
              return ringLift * keyPocket(x, y);
            },
      });

    // --- Corridor floor: dark stone + spilled sanctuary light + drawn perspective strokes ---
    const floorTrap = `M${cx - w0} ${floorY}L${r(cx - w0 * t8)} ${r(yBack)}H${r(cx + w0 * t8)}L${cx + w0} ${floorY}Z`;
    const aisleTrap = `M${cx - 13} ${floorY}L${r(cx - 13 * t8)} ${r(yBack)}H${r(cx + 13 * t8)}L${cx + 13} ${floorY}Z`;

    const floorWash =
      p.dark(floorTrap, FLOOR_DARK) +
      p.pencil(floorTrap, {
        color: ROSE,
        pressure: 0.36,
        angle: 2,
        fade: { from: [cx, yBack], to: [cx, floorY] },
      }) +
      p.pencil(floorTrap, {
        color: p.accent,
        pressure: 0.56,
        angle: 2,
        fade: { from: [cx, yBack], to: [cx, floorY - 14] },
      }) +
      (tiny
        ? ""
        : p.pencil(aisleTrap, {
            color: p.light,
            pressure: 0.44,
            angle: 1,
            fade: { from: [cx, yBack], to: [cx, floorY - 22] },
          }));

    let floorGrid = "";
    if (!tiny) {
      // Drawn perspective orthogonals: hand-wobbled lines with organic pressure variation (not ruled).
      const orthLines = [-60, -36, -12, 12, 36, 60]
        .map((x) => `M${cx + x} ${floorY}L${r(cx + x * t8)} ${r(yBack)}`)
        .join("");
      floorGrid += p.line(orthLines, {
        weight: p.weight("f") * 1.15,
        opacity: 0.82,
        pressed: false,
      });
      // Drawn horizontal floor pavers stepping lighter and warmer toward the sanctuary.
      floorGrid += [0, 1, 2, 3, 4, 5, 6]
        .map((k) => {
          const t = depth(k);
          const u = k / 8;
          const y = floorAt(t);
          const w = w0 * t;
          const sw = r(p.weight("f") * (1.1 - 0.48 * u));
          const op = r((0.86 - 0.56 * u) * 100) / 100;
          const col = p.mix(p.ink, p.accent, u * 0.82);
          return p.line(`M${r(cx - w)} ${r(y)}H${r(cx + w)}`, {
            color: col,
            weight: sw,
            opacity: op,
            pressed: false,
          });
        })
        .join("");
    }

    // --- Nine receding lancet arch ribs (hand-drawn lines stepping warmer/brighter toward the light) ---
    const archColor = (u: number) =>
      u <= 0.45 ? p.mix(p.ink, p.accent, u / 0.45) : p.mix(p.accent, p.light, (u - 0.45) / 0.55);

    const wk = tiny ? 4.4 : p.weight("k");
    const wf = tiny ? 2.0 : p.weight("f") * 1.05;
    const archesSvg = archSpecs
      .slice()
      .reverse()
      .map(({ t, u }, revIdx) => {
        const idx = archSpecs.length - 1 - revIdx;
        const d = archPath(t);
        const sw = r(wk * (wf / wk) ** u);
        const col = tiny && u > 0.5 ? p.accent : archColor(u);
        const op = r((0.96 - (tiny ? 0.14 : 0.22) * u) * 100) / 100;
        return p.line(d, {
          color: col,
          weight: sw,
          opacity: op,
          restate: idx === 0,
          pressed: idx <= 2,
        });
      })
      .join("");

    // --- Nearest arch (k=0) ornament: hood-mould, carved capital blocks, keystone finial ---
    const a0 = archMetrics(1, 0);
    const hoodPad = 4.8;
    const hood = archMetrics(1, hoodPad);
    let ornament = "";
    if (!tiny) {
      ornament += p.line(archCurve(1, hoodPad), {
        color: p.accent,
        weight: p.weight("f") * 1.2,
        opacity: 0.9,
        pressed: false,
      });
      const capY = a0.spring;
      const capBlock = (sign: -1 | 1) => {
        const inner = cx + sign * (w0 - 2.2);
        const outerTop = cx + sign * (w0 + hoodPad + 1.4);
        const outerBot = cx + sign * (w0 + 2.4);
        return `M${r(inner)} ${r(capY - 1.2)}H${r(outerTop)}V${r(capY + 1.6)}L${r(outerBot)} ${r(capY + 5.2)}H${r(inner)}Z`;
      };
      const caps = capBlock(-1) + capBlock(1);
      ornament +=
        p.dark(caps) +
        p.pencil(caps, { color: "#2D2762", pressure: 0.6, angle: 3 }) +
        p.line(caps, { weight: p.weight("f") * 1.1, pressed: false }) +
        p.line(
          `M${r(cx - w0 - hoodPad - 1.4)} ${r(capY - 1.2)}H${r(cx - w0 + 2.2)}M${r(cx + w0 - 2.2)} ${r(capY - 1.2)}H${r(cx + w0 + hoodPad + 1.4)}`,
          { color: p.accent, weight: p.weight("f") * 1.15, pressed: false },
        );
    }
    const finialY = tiny ? a0.apex - 1 : (a0.apex + hood.apex) / 2;
    const keyStone = `M${cx} ${r(finialY - 6.2)}L${cx + 4.4} ${r(finialY)}L${cx} ${r(finialY + 6.2)}L${cx - 4.4} ${r(finialY)}Z`;
    ornament += tiny
      ? p.dark(circle(cx, finialY, 4.4)) + p.pencil(star4(cx, finialY, 5.6, 0.24), { pressure: 1 })
      : p.dark(keyStone) +
        p.line(keyStone, { color: p.accent, weight: p.weight("f") * 1.25, pressed: false }) +
        p.pencil(star4(cx, finialY, 3.6, 0.28), { color: p.light, pressure: 1 });

    // --- Focal point: crisp pale-gold halo rays + bright burnished gold key over recessed sanctuary ---
    const bowR = tiny ? 8.3 : 8.0;
    const keyBloom = tiny
      ? p.glow(cx, bowY + 4, 34, 0.82)
      : p.line(rays(cx, bowY, 4, 13, 23, 0), {
          color: p.light,
          weight: p.weight("f") * 1.35,
          opacity: 0.78,
          taper: "end",
        }) +
        p.line(rays(cx, bowY, 4, 13, 18.5, 45), {
          color: p.light,
          weight: p.weight("f") * 1.05,
          opacity: 0.62,
          taper: "end",
        });

    const shoulderX = 5.5;
    const shoulderY = bowY - Math.sqrt(bowR * bowR - shoulderX * shoulderX);
    const crownBow =
      `M${cx} ${r(bowY - 15.5)}` +
      `L${cx - 2.4} ${r(bowY - 9.6)}` +
      `L${cx - 6.8} ${r(bowY - 12.6)}` +
      `L${r(cx - shoulderX)} ${r(shoulderY)}` +
      `A${bowR} ${bowR} 0 1 0 ${r(cx + shoulderX)} ${r(shoulderY)}` +
      `L${cx + 6.8} ${r(bowY - 12.6)}` +
      `L${cx + 2.4} ${r(bowY - 9.6)}Z`;
    const keyHole = `M${cx} ${r(bowY - 3.6)}L${cx + 3.1} ${bowY}L${cx} ${r(bowY + 3.6)}L${cx - 3.1} ${bowY}Z`;
    const collar = tiny
      ? ""
      : `M${cx - 4.8} ${r(bowY + 8.6)}H${cx + 4.8}L${cx + 3.6} ${r(bowY + 11.6)}H${cx - 3.6}Z`;
    const sw2 = tiny ? 2.5 : 2.3;
    const shaft =
      `M${r(cx - sw2)} ${r(bowY + 6.2)}H${r(cx + sw2)}` +
      `V${r(bowY + 18)}H${cx + 10.4}V${r(bowY + 22.6)}H${r(cx + sw2)}` +
      `V${r(bowY + 25.6)}H${cx + 8.2}V${r(bowY + 29.8)}H${r(cx + sw2)}` +
      `V${r(bowY + 31.4)}L${cx} ${r(bowY + 34.8)}L${r(cx - sw2)} ${r(bowY + 31.4)}Z`;
    const keyShape = crownBow + collar + shaft;

    const keyHighlight = tiny
      ? p.pencil(circle(cx, bowY - 13.5, 1.3), { color: HOT, pressure: 1 })
      : p.line(`M${cx - 0.7} ${r(bowY + 12.4)}V${r(bowY + 31.4)}`, {
          color: HOT,
          weight: large ? 0.9 : 1.05,
          opacity: 0.9,
          taper: "both",
        }) +
        p.line(`M${cx - 4.8} ${r(bowY - 3.4)}A5.8 5.8 0 0 0 ${cx - 4.8} ${r(bowY + 3.4)}`, {
          color: HOT,
          weight: large ? 0.85 : 0.95,
          opacity: 0.85,
          taper: "both",
        }) +
        p.pencil(
          circle(cx, bowY - 15.5, 1.15) +
            circle(cx - 6.8, bowY - 12.6, 0.95) +
            circle(cx + 6.8, bowY - 12.6, 0.95),
          { color: HOT, pressure: 1 },
        );

    const keySvg =
      // Burnished bright pale-gold & cream key popping cleanly against the darker recessed sanctuary.
      p.pencil(keyShape, { color: p.light, pressure: 1, angle: 86 }) +
      (tiny
        ? p.line(keyShape, { color: KEY_LINE, weight: 2.2, pressed: false })
        : p.pencil(keyShape, {
            color: HOT,
            pressure: 0.92,
            angle: 82,
            fade: { from: [cx - 4, bowY - 14], to: [cx + 4, bowY + 26] },
          }) +
          p.pencil(keyShape, {
            color: p.accent,
            pressure: 0.72,
            angle: 88,
            fade: { from: [cx + 8, bowY + 18], to: [cx - 2, bowY + 18] },
          }) +
          p.pencil(keyShape, {
            color: GOLD_DEEP,
            pressure: 0.42,
            angle: 88,
            fade: { from: [cx + 10, bowY + 24], to: [cx + 2, bowY + 24] },
          }) +
          p.line(keyShape, { color: KEY_LINE, weight: 1.35, opacity: 0.92, pressed: false })) +
      p.dark(keyHole, FLOOR_DARK) +
      keyHighlight;

    return (
      p.stars(
        starField([
          [14, 22, 1.2],
          [146, 20, 1.35],
          [9, 122, 1],
          [151, 118, 1.1],
        ]),
      ) +
      baysSvg +
      sanctuaryBay +
      floorWash +
      floorGrid +
      archesSvg +
      ornament +
      keyBloom +
      keySvg
    );
  },
  // Nine arches, each a step warmer and lighter than the one before, from the indigo wall we
  // stand in to the amber frame of a doorway full of light, the key standing dark against it.
  reference: (k) => {
    const cx = 80;
    const vy = 118;
    const floorY = 205;
    const W = 92;
    const [vx, vw] = [k.view.x, k.view.w];
    const tAt = (i: number) => 0.25 ** (i / 8);
    const floorAt = (t: number) => vy + (floorY - vy) * t;
    const archOpen = (t: number) => {
      const [w, spring, apex] = [W * t, vy - 40 * t, vy - 120 * t];
      return (
        `M${r(cx - w)} ${r(floorAt(t))}V${r(spring)}` +
        `C${r(cx - w)} ${r(spring - 34 * t)} ${r(cx - w * 0.5)} ${r(apex + 22 * t)} ${cx} ${r(apex)}` +
        `C${r(cx + w * 0.5)} ${r(apex + 22 * t)} ${r(cx + w)} ${r(spring - 34 * t)} ${r(cx + w)} ${r(spring)}V${r(floorAt(t))}`
      );
    };

    // Indigo, violet, rose, amber.
    const violet = k.mix(k.local.violet, k.suit.mid, 0.35);
    const rose = k.mix(k.local.rose, k.local.violet, 0.28);
    const peach = k.mix(k.local.rose, k.local.flame, 0.55);
    const amber = k.mix(k.local.saffron, k.local.flame, 0.45);
    const stops: ReadonlyArray<readonly [number, string]> = [
      [0, k.mix(k.suit.deep, k.suit.dark, 0.7)],
      [0.3, k.suit.mid],
      [0.48, k.mix(k.suit.mid, k.local.azure, 0.3)],
      [0.64, violet],
      [0.78, rose],
      [0.9, peach],
      [1, amber],
    ];
    const ramp = (u: number) => {
      const i = Math.max(
        1,
        stops.findIndex(([o]) => o >= u),
      );
      const [a, b] = [stops[i - 1]!, stops[i]!];
      return k.mix(a[1], b[1], (u - a[0]) / (b[0] - a[0]));
    };

    // Each arch is a rib with depth. Its reveal, the inner face turned to the door, is the broad
    // lit band; the front of the next rib, turned to us and away from the light, the narrow dark one.
    const REVEAL = 0.9;
    const tDoor = tAt(8) * REVEAL;
    let arches = "";
    let rims = "";
    for (let i = 0; i < 9; i++) {
      const t = tAt(i);
      const u = i / 8;
      const lit = k.mix(ramp(Math.min(1, (i + 1) / 8)), k.local.flameCore, 0.1 + 0.3 * u);
      const [top, bottom] = [vy - 120 * t, floorAt(t)];
      // Lighter low on the left, lost toward the upper right, so no rib is an even stripe.
      arches += k.fill(
        `${archOpen(t)}Z`,
        k.lin(
          [cx - W * t, bottom],
          [cx + W * t * 0.7, top],
          [
            [0, k.mix(lit, k.local.flameCore, 0.16)],
            [0.45, lit],
            [1, k.mix(lit, k.suit.deep, 0.42 - 0.2 * u)],
          ],
        ),
      );
      rims += archOpen(t);
      if (i === 8) break;
      const face = k.mix(ramp((i + 1) / 8), k.suit.deep, 0.34);
      arches += k.fill(
        `${archOpen(t * REVEAL)}Z`,
        k.lin(
          [0, top],
          [0, bottom],
          [
            [0, k.mix(face, k.suit.deep, 0.3)],
            [1, face],
          ],
        ),
      );
    }

    // The floor: tiles running back to the door, warmer and lighter as they go.
    const rows = [1.56, 1.25, ...Array.from({ length: 9 }, (_, i) => tAt(i)), tDoor];
    const slate = k.tone(k.local.slate);
    let tiles = "";
    for (let row = 0; row < rows.length - 1; row++) {
      const [ta, tb] = [rows[row]!, rows[row + 1]!];
      const u = Math.min(1, Math.max(0, (row - 1) / 8));
      const base = k.mix(
        k.mix(slate.shadow, k.suit.mid, 0.4),
        k.mix(amber, k.local.flameCore, 0.25),
        u ** 0.9,
      );
      for (let col = -4; col < 4; col++) {
        const side = Math.abs(col + 0.5) / 4;
        const lightTile = (row + col) % 2 === 0;
        const c = k.mix(
          // The checker is strong down the middle and fades out toward the walls.
          lightTile
            ? k.mix(base, k.local.flameCore, 0.22 * (1 - side * 0.7))
            : k.mix(base, k.suit.deep, 0.3 * (1 - side * 0.7)),
          k.suit.deep,
          side * 0.5 * (1 - u * 0.6),
        );
        tiles += k.fill(
          `M${r(cx + col * 23 * ta)} ${r(floorAt(ta))}H${r(cx + (col + 1) * 23 * ta)}L${r(cx + (col + 1) * 23 * tb)} ${r(floorAt(tb))}H${r(cx + col * 23 * tb)}Z`,
          c,
        );
      }
    }
    // The joints between the tiles, running to the vanishing point.
    const joints = [-3, -2, -1, 0, 1, 2, 3]
      .map(
        (col) =>
          `M${r(cx + col * 23 * 1.56)} ${r(floorAt(1.56))}L${r(cx + col * 23 * tDoor)} ${r(floorAt(tDoor))}`,
      )
      .join("");
    const t8 = tDoor;
    const floor = `M${vx} 240V${floorY}H${cx - W}L${r(cx - W * t8)} ${r(floorAt(t8))}H${r(cx + W * t8)}L${cx + W} ${floorY}H${vx + vw}V240Z`;
    const door = `${archOpen(t8)}Z`;
    // The door's light lying on the floor: broken touches, shorter and fainter toward us.
    const shine = (
      [
        [146, 15, 3.4, 0.7],
        [156, 11.5, 3.4, 0.55],
        [168.5, 9, 3.2, 0.42],
        [183, 6.5, 3, 0.3],
      ] as const
    )
      .map(
        ([y, rx, ry, o], i) =>
          `<ellipse cx="${cx + (i % 2 ? 1.5 : -1)}" cy="${y}" rx="${rx}" ry="${ry}" style="mix-blend-mode:screen" fill="${k.local.flameCore}" opacity="${o}"/>`,
      )
      .join("");
    // Parts of the nearest ribs are lost in the dark.
    const lost =
      `<ellipse cx="184" cy="150" rx="34" ry="84" fill="${k.suit.deep}" opacity="0.62"/>` +
      `<ellipse cx="-14" cy="34" rx="46" ry="40" fill="${k.suit.deep}" opacity="0.55"/>`;

    // The key: old brass, dark against the light.
    const brass = k.tone(k.local.brass);
    const by = 103;
    const bow = `M${cx - 7.6} ${by}a7.6 7.6 0 1 0 15.2 0a7.6 7.6 0 1 0 -15.2 0ZM${cx - 3.2} ${by}a3.2 3.2 0 1 1 6.4 0a3.2 3.2 0 1 1 -6.4 0Z`;
    const shaft = `M${cx - 2} ${by + 6.6}H${cx + 2}V${by + 21.5}H${cx + 8.6}V${by + 25.4}H${cx + 2}V${by + 27.8}H${cx + 6.6}V${by + 31.4}H${cx + 2}V${by + 33.4}H${cx - 2}Z`;
    const key = bow + shaft;

    const picture =
      `<rect x="${vx}" y="0" width="${vw}" height="240" fill="${k.lin(
        [0, 0],
        [0, 240],
        [
          [0, k.suit.deep],
          [0.6, ramp(0)],
          [1, k.suit.dark],
        ],
      )}"/>` +
      arches +
      k.soft(lost, 9) +
      // One rib to follow back into the dark: warm stone down its left reveal, its right one lost.
      k.soft(
        k.line(
          `M${r(cx - W * tAt(3) * 0.95)} ${r(floorAt(tAt(3) * 0.95))}V${r(vy - 46 * tAt(3))}`,
          k.mix(peach, k.local.flameCore, 0.4),
          5,
          0.85,
        ),
        0.8,
      ) +
      k.soft(
        k.line(
          `M${r(cx + W * tAt(3) * 0.95)} ${r(floorAt(tAt(3) * 0.95))}V${r(vy - 60 * tAt(3))}`,
          k.suit.deep,
          6,
          0.7,
        ),
        1.2,
      ) +
      tiles +
      k.line(joints, k.mix(k.suit.deep, slate.shadow, 0.3), 1.2, 0.6) +
      // Courses of stone across the reveals of the two nearest ribs.
      k.line(
        [0, 1]
          .flatMap((i) =>
            [0.86, 0.56, 0.24, -0.1].flatMap((f, j) => {
              const t = tAt(i);
              const y = r(vy + (floorY - vy) * t * f + (j % 2) * 3 * t);
              return [-1, 1].map(
                (sx) => `M${r(cx + sx * W * t)} ${y}H${r(cx + sx * W * t * REVEAL)}`,
              );
            }),
          )
          .join(""),
        k.mix(k.suit.deep, k.suit.dark, 0.4),
        1.6,
        0.8,
      ) +
      shine +
      // Light spilling out of the door: down the middle of the floor and over the nearest arches.
      k.glow(cx, 150, 38, k.local.flame, 0.34) +
      k.glow(cx, 112, 62, k.local.flame, 0.36) +
      k.fill(
        door,
        k.rad([cx, 112], 34, [
          [0, "#FFFEF2"],
          [0.55, k.local.flameCore],
          [1, k.local.flame],
        ]),
      ) +
      k.fill(
        key,
        k.lin(
          [cx - 8, by - 8],
          [cx + 9, by + 34],
          [
            [0, k.mix(brass.mid, brass.lit, 0.3)],
            [0.45, k.mix(brass.mid, brass.shadow, 0.6)],
            [1, brass.shadow],
          ],
        ),
      ) +
      // Gold thrown back up from the floor: the underside of the bow, one tooth.
      k.line(`M${cx - 5.2} ${by + 4.6}A7 7 0 0 0 ${cx + 5} ${by + 4.8}`, brass.lit, 1.3, 0.9) +
      k.line(`M${cx + 3} ${by + 24.8}H${cx + 7.8}`, brass.lit, 1.2, 0.85) +
      // The bow is round metal: a cool bevel on its upper left, the far inner edge sunk deeper.
      k.line(
        `M${cx - 7} ${by - 2}A7 7 0 0 1 ${cx - 3} ${by - 6.2}`,
        k.mix(k.suit.haze, brass.lit, 0.3),
        1.2,
        0.85,
      ) +
      k.line(`M${cx + 3.6} ${by - 1.2}A3.8 3.8 0 0 1 ${cx + 1} ${by + 3.6}`, brass.deep, 1.1, 0.9) +
      k.line(`M${cx - 1.5} ${by + 8}V${by + 31.5}`, brass.lit, 1.1, 0.75) +
      // The shadow it throws toward us along the floor.
      k.soft(
        `<ellipse cx="${cx}" cy="${r(floorAt(tDoor) + 4.5)}" rx="3.4" ry="5.5" fill="${k.mix(brass.deep, k.suit.deep, 0.5)}" opacity="0.6"/>`,
        1,
      );

    return {
      picture,
      salience: k.focus(cx, 114, 32, 40) + k.line(rims, "#fff", 4, 0.4) + k.mark(floor, 0.45),
      direction:
        k.around(cx, vy, 170, 170, 0.85) +
        k.dir(`M${vx} 68L${r(cx - W * t8)} 106H${r(cx + W * t8)}L${vx + vw} 68V240H${vx}Z`, 90) +
        k.clip(floor, k.rays(cx, vy, 260, 260, 0.75)),
      crisp: k.mark(key) + k.mark(door),
      specks: k.fill(
        circle(58, 96, 1.3) + circle(104, 124, 1.2) + circle(70, 132, 1.2) + circle(94, 84, 1.2),
        k.local.flameCore,
      ),
    };
  },
};
