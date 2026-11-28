import { circle, starField } from "../pen.ts";
import { hashStr, makeRng } from "../pencil.ts";
import type { ArtPiece } from "./types.ts";

const MOON = "#EEF5FF";
const MOON_CORE = "#FFFFFF";
const MOON_GLOW = "#9FD6FF";
const WATER_MID = "#2B74AC";
const WATER_DEEP = "#0C243D";
const WATER_ABYSS = "#061526";
const MOON_DARK = "#120716";
const STONE_LIT = "#9486AE";
const STONE_MID = "#5D4970";
const STONE_SHADE = "#3A2547";
const STONE_DEEP = "#21102D";
const MORTAR = "#16081E";
const SHADOW = "#070209";

const f1 = (v: number) => Math.round(v * 10) / 10;

/** Lit phase path (no transform needed so strokes keep consistent direction). */
const phasePathD = (x: number, y: number, r: number, f: number, waning: boolean) => {
  if (f >= 0.99) return circle(x, y, r);
  const outerSweep = waning ? 0 : 1;
  if (Math.abs(f - 0.5) < 0.01) {
    return `M${x} ${f1(y - r)}A${r} ${r} 0 0 ${outerSweep} ${x} ${f1(y + r)}Z`;
  }
  const rx = f1(r * Math.abs(1 - 2 * f));
  const innerSweep = waning ? (f < 0.5 ? 1 : 0) : f < 0.5 ? 0 : 1;
  return `M${x} ${f1(y - r)}A${r} ${r} 0 0 ${outerSweep} ${x} ${f1(y + r)}A${rx} ${r} 0 0 ${innerSweep} ${x} ${f1(y - r)}Z`;
};

/** Terminator curve along a moon phase for subtle curved pencil shading at the shadow edge. */
const terminatorD = (x: number, y: number, r: number, f: number, waning: boolean) => {
  if (f >= 0.99) return "";
  if (Math.abs(f - 0.5) < 0.01) return `M${x} ${f1(y - r * 0.85)}V${f1(y + r * 0.85)}`;
  const rx = f1(r * Math.abs(1 - 2 * f));
  const sweep = waning ? (f < 0.5 ? 1 : 0) : f < 0.5 ? 0 : 1;
  return `M${x} ${f1(y - r * 0.88)}A${rx} ${f1(r * 0.88)} 0 0 ${sweep} ${x} ${f1(y + r * 0.88)}`;
};

/** Elliptical arc on (cx, cy) with radii (rx, ry) between angles a0 and a1 in degrees. */
const eArc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number) => {
  const rad0 = (a0 * Math.PI) / 180;
  const rad1 = (a1 * Math.PI) / 180;
  const x0 = f1(cx + rx * Math.cos(rad0));
  const y0 = f1(cy + ry * Math.sin(rad0));
  const x1 = f1(cx + rx * Math.cos(rad1));
  const y1 = f1(cy + ry * Math.sin(rad1));
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  return `M${x0} ${y0}A${f1(rx)} ${f1(ry)} 0 ${large} 1 ${x1} ${y1}`;
};

/**
 * The Moonwell: a roofed stone well under an arc of seven pale-burnished moon phases,
 * moonlight pouring into concentric rippling water. Seven Moon cards in one constellation.
 */
export const moonwell: ArtPiece = {
  box: { w: 216, h: 172 },
  draw: (p) => {
    const cx = 108;

    // --- Arc of seven moon phases, burnished cleanly with curved limb & terminator strokes.
    const arcCy = 152.5;
    const arcR = 124;
    const stepDeg = 14.5;
    const phases = p.tiny
      ? [0.42, 0.52, 0.76, 1, 0.76, 0.52, 0.42]
      : [0.34, 0.5, 0.76, 1, 0.76, 0.5, 0.34];
    const moonPos = phases.map((_, i) => {
      const a = ((i - 3) * stepDeg * Math.PI) / 180;
      return [f1(cx + arcR * Math.sin(a)), f1(arcCy - arcR * Math.cos(a))] as const;
    });

    const filigreeArc = `M${moonPos[0]![0]} ${moonPos[0]![1]}A${arcR} ${arcR} 0 0 1 ${moonPos[6]![0]} ${moonPos[6]![1]}`;

    const moons = phases
      .map((f, i) => {
        const [x, y] = moonPos[i]!;
        const isFull = i === 3;
        const r = isFull ? (p.tiny ? 11.2 : 9.8) : p.tiny ? 9.3 : 8.4;
        const disc = circle(x, y, r);
        const litD = phasePathD(x, y, r, f, i > 3);
        const termD = terminatorD(x, y, r, f, i > 3);
        // Calm, airy full-moon halo of a few curved pale arcs (no spiky burr).
        const halo =
          isFull && !p.tiny
            ? p.line(
                eArc(x, y, r + 3.2, r + 3.2, -160, 15) +
                  eArc(x, y, r + 3.6, r + 3.6, 35, 185) +
                  eArc(x, y, r + 6.4, r + 6.4, -120, 40) +
                  eArc(x, y, r + 6.8, r + 6.8, 70, 220),
                { color: MOON_GLOW, weight: 1.0, opacity: 0.46, taper: "both" },
              )
            : "";
        const maria =
          isFull && !p.tiny
            ? p.pencil(
                circle(x - 2.8, y - 1.9, 2.1) +
                  circle(x + 2.5, y + 1.7, 2.5) +
                  circle(x - 0.9, y + 3.8, 1.3),
                { color: MOON_GLOW, pressure: 0.36, angle: 26 },
              )
            : "";
        // Curved limb catch inside each lit phase so burnished faces read silky and clean at medium.
        const limbCatch =
          !p.tiny && !isFull
            ? p.line(eArc(x, y, r - 1.4, r - 1.4, i < 3 ? -65 : 115, i < 3 ? 65 : 245), {
                color: MOON_CORE,
                weight: 1.2,
                opacity: 0.85,
                taper: "both",
              })
            : "";
        return (
          halo +
          p.dark(disc, MOON_DARK) +
          // Solid pale burnish for clean readability at medium & large, subtle blue-grey pencil only at terminator.
          `<path d="${litD}" fill="${isFull ? MOON_CORE : MOON}" opacity="${isFull ? 0.96 : 0.92}"/>` +
          (termD && !p.tiny
            ? p.line(termD, { color: MOON_GLOW, weight: 1.4, opacity: 0.48, taper: "both" })
            : "") +
          limbCatch +
          maria +
          p.line(disc, {
            color: MOON,
            weight: p.tiny ? 1.4 : "f",
            opacity: isFull ? 0.92 : 0.62,
          })
        );
      })
      .join("");

    // --- Roof & timber structure.
    const ridgeY = 48.5;
    const eaveY = 69.5;
    const roofL = `M${cx} ${ridgeY}Q78 61 47 ${eaveY}H${cx}Z`;
    const roofR = `M${cx} ${ridgeY}Q138 61 169 ${eaveY}H${cx}Z`;
    const roofFull = `M${cx} ${ridgeY}Q78 61 47 ${eaveY}H169Q138 61 ${cx} ${ridgeY}Z`;
    const finial = `M${cx} ${ridgeY - 4}L${cx + 2.2} ${ridgeY}L${cx} ${ridgeY + 1.8}L${cx - 2.2} ${ridgeY}Z`;
    const fascia = `M49 ${eaveY}H167V73.5H49Z`;
    const fasciaShade = `M${cx} ${eaveY}H167V73.5H${cx}Z`;
    const postL = `M58.5 105.5V73.5H64V105.5Z`;
    const postR = `M152 105.5V73.5H157.5V105.5Z`;
    const postFoot = `M57 103.3H65.5V106H57ZM150.5 103.3H159V106H150.5Z`;
    const braceL = `M64 73.5H73.5L64 83Z`;
    const braceR = `M152 73.5H142.5L152 83Z`;

    const roofHalfAt = (y: number) => {
      const t = (y - ridgeY) / (eaveY - ridgeY);
      return 61 * t * (0.86 + 0.14 * t);
    };
    const shingleRows = [54, 59.2, 64.5];
    const shinglesL = shingleRows
      .map((y) => {
        const half = roofHalfAt(y) - 3.5;
        const n = Math.max(1, Math.floor(half / 6.6));
        let d = "";
        for (let i = 0; i < n; i++) d += `M${f1(cx - (i + 1) * 6.6)} ${y}a3.3 2.4 0 0 0 6.6 0`;
        return d;
      })
      .join("");
    const shinglesR = shingleRows
      .map((y) => {
        const half = roofHalfAt(y) - 3.5;
        const n = Math.max(1, Math.floor(half / 6.6));
        let d = "";
        for (let i = 0; i < n; i++) d += `M${f1(cx + i * 6.6)} ${y}a3.3 2.4 0 0 0 6.6 0`;
        return d;
      })
      .join("");

    // Windlass, short rope, and compact raised bucket.
    const roller = `M64 76H152V78.8H64Z`;
    const rope = `M${cx} 78.8V81.5`;
    const bail = `M${cx - 3.8} 82.5C${cx - 3.8} 79.4 ${cx + 3.8} 79.4 ${cx + 3.8} 82.5`;
    const bucket = `M${cx - 4} 82.5H${cx + 4}L${cx + 2.9} 87.2H${cx - 2.9}Z`;

    // --- Well geometry.
    const rimCy = 105.5;
    const rimRx = 53.5;
    const rimRy = 13.5;
    const rimLip = 4.5;
    const inRx = 42;
    const inRy = 10.2;

    const drumRx = 50;
    const drumRy = 12.5;
    const drumTop = 108.5;
    const drumBot = 137.5;

    const plinthRx = 53.5;
    const plinthRy = 13;
    const plinthTop = 137.5;
    const plinthBot = 141.5;

    const ellY = (y0: number, rx: number, ry: number, x: number) =>
      f1(y0 + ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2)));

    const plinth = `M${cx - plinthRx} ${plinthTop}V${plinthBot}A${plinthRx} ${plinthRy} 0 0 0 ${cx + plinthRx} ${plinthBot}V${plinthTop}A${plinthRx} ${plinthRy} 0 0 1 ${cx - plinthRx} ${plinthTop}Z`;
    const plinthOutline = `M${cx - drumRx} ${plinthTop}H${cx - plinthRx}V${plinthBot}A${plinthRx} ${plinthRy} 0 0 0 ${cx + plinthRx} ${plinthBot}V${plinthTop}H${cx + drumRx}`;
    const drumFill = `M${cx - drumRx} ${drumTop}V${drumBot}A${drumRx} ${drumRy} 0 0 0 ${cx + drumRx} ${drumBot}V${drumTop}Z`;
    const drumOutline = `M${cx - drumRx} ${drumTop}V${drumBot}A${drumRx} ${drumRy} 0 0 0 ${cx + drumRx} ${drumBot}V${drumTop}`;
    const underRimShadow = `M${cx - drumRx} ${drumTop}A${drumRx} ${drumRy} 0 0 0 ${cx + drumRx} ${drumTop}V${drumTop + 5.5}A${drumRx} ${drumRy} 0 0 1 ${cx - drumRx} ${drumTop + 5.5}Z`;

    const stoneBlock = (y0: number, y1: number, a0Deg: number, a1Deg: number) => {
      const x0 = f1(cx + drumRx * Math.sin((a0Deg * Math.PI) / 180));
      const x1 = f1(cx + drumRx * Math.sin((a1Deg * Math.PI) / 180));
      const y0a = ellY(y0, drumRx, drumRy, x0);
      const y0b = ellY(y0, drumRx, drumRy, x1);
      const y1a = ellY(y1, drumRx, drumRy, x0);
      const y1b = ellY(y1, drumRx, drumRy, x1);
      return `M${x0} ${y0a}A${drumRx} ${drumRy} 0 0 0 ${x1} ${y0b}V${y1b}A${drumRx} ${drumRy} 0 0 1 ${x0} ${y1a}Z`;
    };

    // Individual stone blocks shaded with strokes changing direction per block.
    const courseYs = [120, 129];
    const jointSets: ReadonlyArray<readonly [number, number, ReadonlyArray<number>]> = [
      [110.5, 120, [-62, -28, 6, 38, 68]],
      [120, 129, [-74, -44, -8, 24, 58]],
      [129, 137.5, [-60, -22, 14, 48]],
    ];
    const blockAngles = [-26, 8, 32, -14, 52, -38, 18, -8, 42, -28, 14, 62, -18, 28, -44, 6, 36];

    const shadedBlocks = p.tiny
      ? p.pencil(drumFill, {
          color: STONE_LIT,
          pressure: 0.78,
          fade: { from: [cx - drumRx, 124], to: [cx + drumRx * 0.75, 124] },
        })
      : (() => {
          let out = "";
          let idx = 0;
          for (const [y0, y1, degs] of jointSets) {
            const edges = [-86, ...degs, 86];
            for (let j = 0; j < edges.length - 1; j++) {
              const a0 = edges[j]!;
              const a1 = edges[j + 1]!;
              const aMid = (a0 + a1) / 2;
              const d = stoneBlock(y0, y1, a0, a1);
              const ang = blockAngles[idx % blockAngles.length]!;
              idx++;
              if (aMid < -16) {
                const press = aMid < -42 ? 0.74 : 0.66;
                out += p.pencil(d, {
                  color: STONE_LIT,
                  pressure: press,
                  angle: ang,
                  within: drumFill,
                  ...(aMid < -30 ? { over: { color: MOON, pressure: 0.24, angle: ang + 18 } } : {}),
                });
              } else if (aMid < 22) {
                out += p.pencil(d, {
                  color: STONE_MID,
                  pressure: 0.62,
                  angle: ang,
                  within: drumFill,
                });
              } else {
                out += p.pencil(d, {
                  color: STONE_SHADE,
                  pressure: aMid > 48 ? 0.42 : 0.52,
                  angle: ang,
                  within: drumFill,
                });
              }
            }
          }
          return out;
        })();

    const darkMortar =
      courseYs
        .map((y) => `M${cx - drumRx} ${y}A${drumRx} ${drumRy} 0 0 0 ${cx + drumRx} ${y}`)
        .join("") +
      jointSets
        .flatMap(([y0, y1, degs]) =>
          degs.map((deg) => {
            const x = f1(cx + drumRx * Math.sin((deg * Math.PI) / 180));
            return `M${x} ${ellY(y0, drumRx, drumRy, x)}V${ellY(y1, drumRx, drumRy, x)}`;
          }),
        )
        .join("");

    const litBevelsLeft =
      courseYs
        .map((y) => {
          const xEnd = f1(cx + 10);
          return `M${cx - drumRx + 1.5} ${f1(y + 1.1)}A${drumRx} ${drumRy} 0 0 0 ${xEnd} ${f1(ellY(y, drumRx, drumRy, xEnd) + 1.1)}`;
        })
        .join("") +
      jointSets
        .flatMap(([y0, y1, degs]) =>
          degs
            .filter((deg) => deg <= 10)
            .map((deg) => {
              const x = f1(cx + drumRx * Math.sin((deg * Math.PI) / 180) + 1.1);
              return `M${x} ${f1(ellY(y0, drumRx, drumRy, x) + 1)}V${f1(ellY(y1, drumRx, drumRy, x) - 1)}`;
            }),
        )
        .join("");

    const shadowCoursesRight =
      courseYs
        .map((y) => {
          const xStart = f1(cx + 10);
          return `M${xStart} ${f1(ellY(y, drumRx, drumRy, xStart) + 1.1)}A${drumRx} ${drumRy} 0 0 0 ${cx + drumRx - 1.5} ${f1(y + 1.1)}`;
        })
        .join("") +
      jointSets
        .flatMap(([y0, y1, degs]) =>
          degs
            .filter((deg) => deg > 10)
            .map((deg) => {
              const x = f1(cx + drumRx * Math.sin((deg * Math.PI) / 180) + 0.9);
              return `M${x} ${f1(ellY(y0, drumRx, drumRy, x) + 1)}V${f1(ellY(y1, drumRx, drumRy, x) - 1)}`;
            }),
        )
        .join("");

    // Coping rim.
    const rimFrontLip = `M${cx - rimRx} ${rimCy}V${rimCy + rimLip}A${rimRx} ${rimRy} 0 0 0 ${cx + rimRx} ${rimCy + rimLip}V${rimCy}A${rimRx} ${rimRy} 0 0 1 ${cx - rimRx} ${rimCy}Z`;
    const rimOuter = `M${cx - rimRx} ${rimCy}A${rimRx} ${rimRy} 0 1 0 ${cx + rimRx} ${rimCy}A${rimRx} ${rimRy} 0 1 0 ${cx - rimRx} ${rimCy}Z`;
    const rimInner = `M${cx - inRx} ${rimCy}A${inRx} ${inRy} 0 1 0 ${cx + inRx} ${rimCy}A${inRx} ${inRy} 0 1 0 ${cx - inRx} ${rimCy}Z`;
    const rimJoints = [-140, -52, 0, 52, 140]
      .map((deg) => {
        const a = (deg * Math.PI) / 180;
        const x0 = f1(cx + inRx * Math.sin(a));
        const y0 = f1(rimCy + inRy * Math.cos(a));
        const x1 = f1(cx + rimRx * Math.sin(a));
        const y1 = f1(rimCy + rimRy * Math.cos(a));
        return `M${x0} ${y0}L${x1} ${y1}`;
      })
      .join("");

    // Water surface & concentric ripple light strokes (undisputed focus!).
    const waterCy = rimCy + 1.6;
    const innerBackJoints = [-28, 0, 28]
      .map((deg) => {
        const x = f1(cx + inRx * Math.sin((deg * Math.PI) / 180));
        const yTop = f1(rimCy - inRy * Math.cos((deg * Math.PI) / 180));
        return `M${x} ${yTop}V${f1(yTop + 2.8)}`;
      })
      .join("");

    const reflCy = rimCy + 1.1;
    const reflRx = p.tiny ? 16.5 : 14.5;
    const reflRy = p.tiny ? 5.8 : 5.1;
    const reflDisc = `M${cx - reflRx} ${reflCy}A${reflRx} ${reflRy} 0 1 0 ${cx + reflRx} ${reflCy}A${reflRx} ${reflRy} 0 1 0 ${cx - reflRx} ${reflCy}Z`;
    const reflCuts = p.tiny
      ? `M${cx - 12} ${f1(reflCy + 2.9)}Q${cx - 2} ${f1(reflCy + 3.4)} ${cx + 9} ${f1(reflCy + 2.7)}`
      : `M${cx - 15} ${f1(reflCy + 2.4)}Q${cx - 4} ${f1(reflCy + 2.9)} ${cx + 6} ${f1(reflCy + 2.3)}` +
        `M${cx - 3} ${f1(reflCy + 4.1)}Q${cx + 6} ${f1(reflCy + 4.5)} ${cx + 14} ${f1(reflCy + 3.9)}`;
    const reflSliver = `M${cx - 6.5} ${f1(reflCy + 5.7)}Q${cx} ${f1(reflCy + 6.1)} ${cx + 5.5} ${f1(reflCy + 5.6)}`;

    const buildWaterRipples = () => {
      if (p.tiny) {
        const outerRipple =
          `M${cx - 27} ${f1(reflCy + 1.2)}A29 7.2 0 0 0 ${cx - 17} ${f1(reflCy + 4.4)}` +
          `M${cx + 17} ${f1(reflCy + 4.4)}A29 7.2 0 0 0 ${cx + 27} ${f1(reflCy + 1.2)}`;
        return (
          p.pencil(rimInner, {
            color: WATER_MID,
            pressure: 0.9,
            fade: { at: [cx, waterCy], r: inRx },
          }) +
          p.pencil(rimInner, {
            color: MOON_GLOW,
            pressure: 0.75,
            fade: { at: [cx, reflCy], r: inRx * 0.65 },
          }) +
          p.pencil(reflDisc, { color: MOON_CORE, pressure: 0.95 }) +
          p.line(reflCuts, { color: WATER_MID, weight: 1.8, opacity: 0.88 }) +
          p.line(outerRipple, { color: MOON_GLOW, weight: 1.3, opacity: 0.45 })
        );
      }

      const rnd = makeRng(hashStr("moonwell-ripples"));
      const rings = [
        { k: 0.44, segs: 4, color: "core" },
        { k: 0.54, segs: 5, color: "moon" },
        { k: 0.64, segs: 5, color: "moon" },
        { k: 0.74, segs: 6, color: "glow" },
        { k: 0.84, segs: 5, color: "mid" },
        { k: 0.92, segs: 4, color: "mid" },
      ] as const;

      let coreArcs = "";
      let moonArcs = "";
      let glowArcs = "";
      let midArcs = "";
      for (const ring of rings) {
        const rx = inRx * ring.k;
        const ry = inRy * ring.k;
        const step = 360 / ring.segs;
        const startOff = rnd() * 60;
        for (let s = 0; s < ring.segs; s++) {
          const a0 = startOff + s * step + rnd() * 14;
          const span = step * (0.52 + rnd() * 0.34);
          const arcD = eArc(cx, reflCy, rx, ry, a0, a0 + span);
          if (ring.color === "core") coreArcs += arcD;
          else if (ring.color === "moon") moonArcs += arcD;
          else if (ring.color === "glow") glowArcs += arcD;
          else midArcs += arcD;
        }
      }

      const waterGlints = `M${cx - 30} ${f1(reflCy - 0.3)}H${cx - 24}M${cx + 24} ${f1(reflCy - 0.3)}H${cx + 30}`;

      return (
        p.pencil(rimInner, {
          color: WATER_DEEP,
          pressure: 0.85,
          angle: 2,
          fade: { at: [cx, waterCy], r: inRx * 1.05, hold: 0.25 },
        }) +
        p.pencil(rimInner, {
          color: WATER_MID,
          pressure: 0.88,
          angle: -3,
          fade: { at: [cx, reflCy], r: inRx * 0.88, hold: 0.2 },
        }) +
        p.line(midArcs, { color: WATER_MID, weight: 1.5, opacity: 0.72, taper: "both" }) +
        p.line(glowArcs, { color: MOON_GLOW, weight: 1.35, opacity: 0.74, taper: "both" }) +
        p.line(moonArcs, { color: MOON, weight: 1.3, opacity: 0.86, taper: "both" }) +
        p.line(coreArcs, { color: MOON_CORE, weight: 1.55, opacity: 0.94, taper: "both" }) +
        `<path d="${reflDisc}" fill="${MOON_CORE}" opacity="0.96"/>` +
        p.line(reflCuts, { color: WATER_MID, weight: 1.25, opacity: 0.9 }) +
        p.line(reflSliver, { color: MOON_CORE, weight: 1.25, opacity: 0.88, taper: "both" }) +
        p.line(waterGlints, { color: MOON_CORE, weight: "f", opacity: 0.74, taper: "both" })
      );
    };

    // Just two quiet moonlight threads descending through the open bay so the water remains brightest.
    const lightRays = [-16, 16]
      .map((dx) => `M${f1(cx + dx * 0.72)} 75L${f1(cx + dx * 1.35)} ${rimCy - 2}`)
      .join("");

    const groundShadow = `M${cx - 52} 152.5A58 7.2 0 1 0 ${cx + 64} 152.5A58 7.2 0 1 0 ${cx - 52} 152.5Z`;

    return (
      p.stars(
        starField([
          [16, 22, 1.3],
          [200, 22, 1.4],
          [14, 106, 1.1],
          [202, 104, 1.2],
          [32, 92, 2.0],
          [184, 90, 2.1],
          [36, 120, 1],
          [180, 120, 1],
        ]),
      ) +
      p.scumble(cx, 152, 70, 12, { color: "#1B0921", pressure: 0.24, angle: 2 }) +
      p.line(filigreeArc, {
        color: p.accent,
        weight: p.tiny ? 1.6 : "f",
        opacity: p.tiny ? 0.5 : 0.68,
      }) +
      moons +
      p.pencil(groundShadow, {
        color: SHADOW,
        pressure: 0.68,
        angle: 2,
        fade: { at: [cx + 6, 152.5], r: 58, hold: 0.4 },
      }) +
      // Quiet moonlight threads in the open bay (cleared of busy upright marks behind the bucket).
      (p.tiny
        ? ""
        : p.line(lightRays, { color: MOON_GLOW, weight: "f", opacity: 0.34, taper: "both" })) +
      (p.tiny
        ? ""
        : p.dark(plinth, STONE_DEEP) +
          p.pencil(plinth, {
            color: STONE_MID,
            pressure: 0.65,
            angle: 3,
            fade: { from: [cx - plinthRx, 140], to: [cx + plinthRx * 0.7, 140] },
          }) +
          p.m(plinthOutline)) +
      p.dark(drumFill, STONE_DEEP) +
      shadedBlocks +
      p.pencil(underRimShadow, { color: SHADOW, pressure: 0.72, angle: 2, within: drumFill }) +
      (p.tiny
        ? ""
        : p.line(darkMortar, { color: MORTAR, weight: "m", opacity: 0.78 }) +
          p.line(litBevelsLeft, { color: p.ink, weight: "f", opacity: 0.48 }) +
          p.line(shadowCoursesRight, { color: "#B6A6CC", weight: "f", opacity: 0.24 })) +
      p.line(`M${cx - drumRx + 1.8} ${drumTop + 5}V${drumBot - 1}`, {
        color: MOON,
        weight: p.tiny ? 2.6 : 1.5,
        opacity: 0.58,
      }) +
      p.k(drumOutline) +
      p.dark(rimFrontLip, STONE_DEEP) +
      p.pencil(rimFrontLip, {
        color: STONE_LIT,
        pressure: 0.74,
        angle: 3,
        fade: { from: [cx - rimRx, rimCy + 2], to: [cx + rimRx * 0.75, rimCy + 2] },
      }) +
      p.dark(rimOuter, STONE_DEEP) +
      p.pencil(rimOuter, {
        color: STONE_LIT,
        pressure: 0.82,
        angle: 2,
        fade: { from: [cx - rimRx, rimCy], to: [cx + rimRx * 0.72, rimCy] },
      }) +
      (p.tiny ? "" : p.line(rimJoints, { color: MORTAR, weight: "f", opacity: 0.65 })) +
      // Glowing lunar well water inside the mouth.
      p.dark(rimInner, WATER_ABYSS) +
      (p.tiny ? "" : p.line(innerBackJoints, { color: p.ink, weight: "f", opacity: 0.26 })) +
      buildWaterRipples() +
      p.k(
        `M${cx - rimRx} ${rimCy}V${rimCy + rimLip}A${rimRx} ${rimRy} 0 0 0 ${cx + rimRx} ${rimCy + rimLip}V${rimCy}`,
      ) +
      p.m(rimOuter) +
      // Blue lunar glow catching the inner well rim lip.
      p.line(rimInner, {
        color: MOON_GLOW,
        weight: p.tiny ? 1.6 : 1.45,
        opacity: p.tiny ? 0.65 : 0.86,
      }) +
      // Timber posts & knee braces catching upward blue light from the pool.
      p.dark(postL + postR + braceL + braceR + postFoot) +
      p.pencil(postL + braceL, { color: p.accent, pressure: 0.56, angle: 88 }) +
      p.pencil(postR + braceR, { color: p.accent, pressure: 0.24, angle: 88 }) +
      p.pencil(postFoot, { color: p.accent, pressure: 0.4, angle: 3 }) +
      (p.tiny
        ? ""
        : p.line("M63.5 74V102.5M152.5 74V102.5", {
            color: MOON_GLOW,
            weight: 0.95,
            opacity: 0.72,
          })) +
      p.m(postL + postR) +
      (p.tiny ? "" : p.m(braceL + braceR + postFoot)) +
      // Windlass, rope & bucket with blue moonlight catching the underside of beam and bucket.
      p.dark(roller) +
      p.pencil(roller, { color: p.accent, pressure: 0.48, angle: 2 }) +
      p.m(roller) +
      (p.tiny
        ? ""
        : p.line("M74 78.9H142", { color: MOON_GLOW, weight: 0.9, opacity: 0.68, taper: "both" })) +
      p.m(rope + bail) +
      p.dark(bucket) +
      p.pencil(bucket, { color: p.accent, pressure: 0.42, angle: 84 }) +
      p.m(bucket) +
      p.line(`M${cx - 3.0} 87.0H${cx + 3.0}`, {
        color: MOON_GLOW,
        weight: p.tiny ? 2 : 1.45,
        opacity: 0.94,
      }) +
      // Roof: angled ochre/gold strokes down each slope + lunar catch on lit left slope.
      p.dark(roofFull) +
      p.pencil(roofL, {
        color: p.accent,
        pressure: 0.68,
        angle: -34,
        over: {
          color: MOON,
          pressure: 0.24,
          angle: -20,
          fade: { from: [47, eaveY], to: [cx, ridgeY + 6] },
        },
      }) +
      p.pencil(roofR, { color: p.accent, pressure: 0.3, angle: 34 }) +
      p.h(shinglesL) +
      p.line(shinglesR, { color: p.ink, weight: "f", opacity: 0.4 }) +
      p.line(`M${cx} ${ridgeY}Q78 61 47 ${eaveY}`, {
        color: MOON,
        weight: p.tiny ? 2.4 : 1.5,
        opacity: 0.7,
      }) +
      (p.tiny
        ? ""
        : p.line(`M${cx} ${ridgeY}V${eaveY}`, { color: p.ink, weight: "f", opacity: 0.55 })) +
      p.k(roofFull) +
      p.dark(finial) +
      p.pencil(finial, { color: p.accent, pressure: 0.88 }) +
      (p.tiny ? "" : p.m(finial)) +
      p.dark(fascia) +
      p.pencil(fascia, { color: p.accent, pressure: 0.64, angle: 2 }) +
      p.pencil(fasciaShade, { color: SHADOW, pressure: 0.5, angle: 4, within: fascia }) +
      p.m(fascia) +
      (p.tiny
        ? ""
        : p.line("M64 73.6H152", {
            color: MOON_GLOW,
            weight: 0.95,
            opacity: 0.58,
            taper: "both",
          })) +
      p.scumble(cx, 154, 58, 5.5, { color: MOON_GLOW, pressure: 0.15, angle: 2 })
    );
  },
  // Composed afresh for the standard 160×240 box: the painting does not use the wide `box` above.
  reference: (k) => {
    const cx = 80;
    const stone = k.tone(k.local.stone);
    const wood = k.tone(k.local.darkWood);
    const tile = k.tone(k.local.rust);
    const moon = k.tone(k.local.moon);
    const earth = k.tone(k.local.earth);
    const moss = k.tone(k.local.moss);
    const moonlight = k.mix(k.local.moon, k.light, 0.3);
    const [vx, vw] = [k.view.x, k.view.w];
    const ellipse = (x: number, y: number, rx: number, ry: number) =>
      `M${f1(x - rx)} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;

    // Seven phases on an arc over the well, the full moon at its crown.
    const phases = [0.3, 0.5, 0.76, 1, 0.76, 0.5, 0.3];
    const radii = [5.6, 6.6, 7.6, 9.4, 7.6, 6.6, 5.6];
    const at = phases.map((_, i) => {
      const a = ((i - 3) * 13 * Math.PI) / 180;
      return [f1(cx + 112 * Math.sin(a)), f1(150 - 112 * Math.cos(a))] as const;
    });
    const discs = at.map(([x, y], i) => circle(x, y, radii[i]!)).join("");
    // The outer phases are dimmer, so the full moon and the water below it hold the eye.
    const lit = at
      .map(([x, y], i) =>
        k.fill(
          phasePathD(x, y, radii[i]!, phases[i]!, i > 3),
          k.mix(i === 3 ? "#FFFDF4" : moon.lit, moon.mid, Math.abs(i - 3) * 0.13),
        ),
      )
      .join("");
    const lip = "M40 150A40 11 0 0 0 120 150V155A40 11 0 0 1 40 155Z";
    const underLip = "M40 155A40 11 0 0 0 120 155V158.4A40 11 0 0 1 40 158.4Z";

    const ground = `M${vx} 187H${vx + vw}V240H${vx}Z`;
    const roofL = "M32 111L80 79V111Z";
    const roofR = "M80 79L128 111H80Z";
    const roof = "M32 111L80 79L128 111Z";
    const posts = "M43 110H49.5V153H43ZM110.5 110H117V153H110.5Z";
    const wall = `M40 150A40 11 0 0 0 120 150V189A40 11 0 0 1 40 189Z`;
    const rim = ellipse(cx, 150, 40, 11);
    const water = ellipse(cx, 151, 32.5, 8.2);
    // Courses of stone: every block a little lighter or darker than its neighbours.
    let blocks = "";
    for (let row = 0; row < 4; row++) {
      let x = 36 + k.rnd() * 6;
      while (x < 122) {
        const w = 9 + k.rnd() * 8;
        const y = 158.6 + row * 9.4 + Math.sin(((x - 80) / 40) * 1.4) ** 2 * -2.6;
        const tone = k.rnd() < 0.55 ? stone.glint : stone.deep;
        blocks += `<rect x="${f1(x + 0.9)}" y="${f1(y + 0.9)}" width="${f1(w - 1.6)}" height="7.6" rx="2.2" fill="${tone}" opacity="${f1(0.16 + k.rnd() * 0.34)}"/>`;
        x += w;
      }
    }
    const tufts = [
      [30, 196, -4],
      [36, 198, 3],
      [124, 197, 4],
      [131, 195, -3],
      [18, 204, 2],
      [144, 205, -2],
      [58, 204, -2],
      [104, 205, 3],
    ]
      .map(
        ([x, y, lean]) =>
          `M${x} ${y}q${lean! * 0.4} -5 ${lean} -9M${x! + 2} ${y}q1 -4 ${lean! + 3} -6.5M${x! - 2} ${y}q-1 -3 ${lean! - 3} -6`,
      )
      .join("");
    const stars = starField([
      [14, 96, 1.6],
      [150, 92, 1.6],
      [-22, 40, 1.7],
      [182, 34, 1.7],
      [22, 18, 1.5],
      [136, 16, 1.5],
      [-8, 132, 1.5],
      [170, 128, 1.6],
    ]);

    const picture =
      k.sky({
        horizon: 176,
        lift: 0.5,
        glow: { at: [cx, 44], r: 90, color: moonlight, strength: 0.42 },
      }) +
      // The moons: dark discs first, then the lit part of each phase.
      k.glow(cx, 38, 30, moonlight, 0.55) +
      k.fill(discs, k.mix(k.suit.dark, moon.shadow, 0.5)) +
      lit +
      // Moonlight falling to the water.
      k.soft(k.fill(`M${cx - 7} 46L${cx + 7} 46L${cx + 30} 150H${cx - 30}Z`, moonlight, 0.2), 4) +
      // Ground: dark earth, the light pooling round the well.
      k.fill(
        ground,
        k.lin(
          [0, 187],
          [0, 240],
          [
            [0, earth.mid],
            [1, earth.deep],
          ],
        ),
      ) +
      `<ellipse cx="${cx}" cy="198" rx="84" ry="13" fill="${k.rad([cx, 198], 84, [
        [0, earth.lit, 0.8],
        [1, earth.lit, 0],
      ])}"/>` +
      k.soft(
        `<ellipse cx="${cx}" cy="198" rx="50" ry="6" fill="${earth.deep}" opacity="0.9"/>`,
        2.5,
      ) +
      // The dark under the roof, so the posts and the windlass stand out against it.
      k.soft(k.fill("M41 108H119V152H41Z", k.suit.deep, 0.6), 3) +
      // The well: a drum of grey stone, turning from the light.
      k.fill(
        wall,
        k.lin(
          [40, 0],
          [120, 0],
          [
            [0, stone.shadow],
            [0.3, stone.lit],
            [0.64, stone.mid],
            [1, stone.deep],
          ],
        ),
      ) +
      k.clip(
        wall,
        blocks +
          k.soft(`<ellipse cx="${cx}" cy="153" rx="42" ry="9" fill="#8FD4FF" opacity="0.28"/>`, 3),
      ) +
      k.fill(
        rim,
        k.lin(
          [40, 0],
          [120, 0],
          [
            [0, stone.mid],
            [0.35, stone.glint],
            [1, stone.shadow],
          ],
        ),
      ) +
      // The coping: a pale lip of stone round the front, and the dark it throws on the wall under it.
      k.fill(
        lip,
        k.lin(
          [40, 0],
          [120, 0],
          [
            [0, stone.lit],
            [0.3, stone.glint],
            [0.7, stone.lit],
            [1, stone.mid],
          ],
        ),
      ) +
      k.soft(k.fill(underLip, stone.deep, 0.85), 0.5) +
      // The water: lit from within, the one cool blue in the picture.
      // Near-white is kept for the moon's own reflection; the pool deepens to blue-grey at the stone.
      k.fill(
        water,
        k.rad([cx, 151], 33, [
          [0, "#9FD8F8"],
          [0.18, "#4F9FDD"],
          [0.45, k.mix(k.local.azure, k.local.deepWater, 0.55)],
          [1, k.mix(k.local.deepWater, k.local.ink, 0.45)],
        ]),
      ) +
      k.soft(`<ellipse cx="${cx}" cy="151" rx="6.5" ry="2.2" fill="#FFFFFF"/>`, 0.5) +
      // Ripples: broken touches of light, not ruled rings.
      `<path d="${ellipse(cx, 151.4, 22, 5.2)}" fill="none" stroke="#E8F8FF" stroke-width="1.7" stroke-linecap="round" stroke-dasharray="10 6 5 8 14 7" opacity="0.5"/>` +
      `<path d="${ellipse(cx, 151.2, 12, 2.9)}" fill="none" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="7 6 4 5" opacity="0.5"/>` +
      // Posts, windlass and rope.
      k.fill(
        posts,
        k.lin(
          [43, 0],
          [117, 0],
          [
            [0, wood.glint],
            [0.09, wood.lit],
            [0.1, wood.mid],
            [0.9, wood.lit],
            [1, wood.mid],
          ],
        ),
      ) +
      k.line("M45 121H115", wood.lit, 3.4) +
      k.line("M45 119.8H115", wood.glint, 1, 0.9) +
      k.line(`M${cx} 121V135`, k.tone(k.local.rope).lit, 1.9) +
      k.fill("M75 134.5H85L83.6 143.5H76.4Z", wood.shadow) +
      k.line("M75 134.5H85", wood.glint, 1.1) +
      // The roof: warm tiles, lit from the crown of the arc.
      k.fill(roofL, k.shaded(tile, [70, 82], [40, 111])) +
      k.fill(roofR, k.shaded(tile, [84, 84], [124, 114])) +
      k.fill(roofR, tile.deep, 0.2) +
      // Gilt on the eaves and a finial: the Great Work's gold.
      k.line("M33 111.4H127", k.tone(k.local.brass).lit, 1.8) +
      k.fill(circle(cx, 76.6, 2.7), k.tone(k.local.gold).glint) +
      k.line("M80 79L128 111", tile.glint, 1.2, 0.8) +
      k.line("M80 79L32 111", k.tone(k.local.brass).lit, 2) +
      k.soft(k.fill("M38 111H122L116 116H44Z", "#8FD4FF", 0.25), 1.6) +
      k.glow(cx, 148, 40, "#8FD4FF", 0.18) +
      k.line(tufts, k.mix(moss.shadow, earth.mid, 0.4), 2.6) +
      k.line(tufts, k.mix(moss.lit, earth.lit, 0.55), 1.3);

    return {
      picture,
      focus: [22, 212],
      salience:
        k.focus(cx, 150, 46, 22) +
        k.focus(cx, 132, 58, 62, 0.7) +
        k.mark(discs, 0.85, 3) +
        k.mark(wall, 0.75, 2) +
        k.mark(tufts, 0.5, 2),
      direction:
        k.around(cx, 150, 190, 190, 0.5) +
        k.dir(ground, 2) +
        k.dir(wall, 3) +
        k.dir(roofL, -34) +
        k.dir(roofR, 34) +
        k.dir(posts, 90) +
        k.around(cx, 151, 33, 9),
      crisp: k.mark(discs) + k.mark(roof) + k.mark(posts),
      specks: k.fill(stars, k.light),
    };
  },
};
