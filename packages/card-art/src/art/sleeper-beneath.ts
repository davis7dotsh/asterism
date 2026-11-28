import { circle, crescent, type Pt, rays, sample, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

// Ochre-gold serpent tones + burnt-umber underside + quiet midnight earth + moonlit dream-violet.
const GOLD_BACK = "#C08E32";
const GOLD_FRONT = "#DBA947";
const GOLD_MID = "#8E611B";
const GOLD_DEEP = "#4A2F0F";
const UMBER_DARK = "#2B1807";
const EARTH_MID = "#231E50";
const EARTH_DEEP = "#0D0B22";
const EARTH_SHEEN = "#2F2868";
const VILLAGE_INK = "#9B93AA";
const DREAM_GLOW = "#B486F2";
const DREAM_MID = "#D8BEFF";
const DREAM_CORE = "#F7EEFF";

const FLAT = 2;
const f1 = (v: number) => Math.round(v * 10) / 10;

// The painted reference's serpent: the drawn head, jaw, brow and shut eye, in the head's own
// frame (snout along +x, crown toward -y).
const HEAD =
  "M-8 -7.7L-2 -7.9C4.5 -8.4 11 -12.8 20.5 -11.5C27.5 -10.5 34.5 -6.5 39.5 -1.2C40.8 0.2 40.2 2.4 38 3.4C30.5 6.6 19 8.2 9 8.5C4 8.6 1 8.2 -2 7.9C-5 7.9 -7 7.8 -8 7.7C-5 2.5 -5 -2.5 -8 -7.7Z";
const JAW =
  "M-2 7.9C1 8.2 4 8.6 9 8.5C19 8.2 30.5 6.6 38 3.4C39 3 39.6 2.2 39.8 1.4C30 2.8 16 3.4 4 3.2C1 4.6 -1 6.2 -2 7.9Z";
const LID = "M16.4 -4.9Q21 -2.9 25.6 -4.7";
const BROW = "M12.6 -6.9C17.4 -8.4 23.6 -7.7 28.2 -4.4";

/**
 * The Sleeper Beneath: a vast golden horned serpent sleeps coiled inside a dark earthen cavern
 * beneath scumbled midnight ground and a tiny quiet moonlit village; one serene S-curve of dream
 * rises from its slow breath straight into the central house's glowing window.
 */
export const sleeperBeneath: ArtPiece = {
  focus: [38, 202],
  draw: (p) => {
    const body = p.body;
    const abyss = "#060512";
    const tiny = p.tiny;
    const large = p.size === "large";

    // Rolling hillside horizon (covers poker/tarot wide crops cleanly without bloated off-canvas hatching).
    const horizonY = 82;
    const hill =
      "M-46 85H-10C16 85 34 82 56 79.5C74 77.5 92 78.2 112 81.8C130 84.8 148 85 170 85H206";
    const hillNear =
      "M-20 85H-10C16 85 34 82 56 79.5C74 77.5 92 78.2 112 81.8C130 84.8 148 85 170 85H180";

    const hillAt = (x: number) => {
      const segs: ReadonlyArray<
        readonly [number, number, number, number, number, number, number, number]
      > = [
        [-10, 85, 16, 85, 34, 82, 56, 79.5],
        [56, 79.5, 74, 77.5, 92, 78.2, 112, 81.8],
        [112, 81.8, 130, 84.8, 148, 85, 170, 85],
      ];
      for (const [x0, y0, x1, y1, x2, y2, x3, y3] of segs) {
        if (x < x0 || x > x3) continue;
        let best = y0;
        let d = Infinity;
        for (let t = 0; t <= 1; t += 0.02) {
          const u = 1 - t;
          const bx = u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3;
          const by = u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
          if (Math.abs(bx - x) < d) [d, best] = [Math.abs(bx - x), by];
        }
        return best;
      }
      return horizonY;
    };

    // --- Ground as horizontal scumble + subtle stepped strata seams ---
    const strataSeams: ReadonlyArray<{
      readonly curve: string;
      readonly opacity: number;
      readonly tinyOpacity?: number;
    }> = [
      {
        curve: "M-46 97H-10L16 96L42 100L76 98L112 101L140 97L172 99H206",
        opacity: 0.44,
        tinyOpacity: 0.34,
      },
      {
        curve: "M-46 116H-10L20 118L50 114L84 117L120 115L148 119L174 117H206",
        opacity: 0.38,
        tinyOpacity: 0.28,
      },
      {
        curve: "M-46 202H-10L22 200L56 205L92 203L126 206L154 201L176 203H206",
        opacity: 0.42,
        tinyOpacity: 0.3,
      },
    ];

    const groundBody = `${hill}V252H-46Z`;
    const upperSoil = `${hillNear}V124H-20Z`;

    const earthLayers =
      p.dark(groundBody, EARTH_DEEP) +
      // Horizontal scumbled earth layers across the hillside and bedrock.
      p.pencil(upperSoil, {
        color: EARTH_MID,
        pressure: 0.44,
        angle: FLAT,
        fade: { top: 38 },
      }) +
      p.scumble(80, 104, 54, 9, { color: EARTH_SHEEN, pressure: 0.34, angle: FLAT }) +
      p.scumble(80, 212, 54, 9, { color: EARTH_MID, pressure: 0.36, angle: FLAT }) +
      strataSeams
        .map(({ curve, opacity, tinyOpacity }) =>
          tiny
            ? tinyOpacity
              ? p.line(curve, { color: p.accent, weight: 1.4, opacity: tinyOpacity })
              : ""
            : p.line(curve, {
                color: p.accent,
                weight: p.weight("f") * 0.95,
                opacity,
                pressed: false,
              }),
        )
        .join("");

    // Dark subterranean cavern hollow cradling the serpent inside the earth.
    const cavernPath =
      "M10 172C10 142 36 121 80 121C124 121 150 142 150 171C150 194 122 205 80 205C36 205 10 196 10 172Z";
    const cavernHollow =
      p.dark(cavernPath, "#060514") +
      (tiny
        ? ""
        : p.line(cavernPath, {
            color: p.accent,
            weight: p.weight("f") * 0.72,
            opacity: 0.22,
            pressed: false,
          }));

    const earthDetail = tiny
      ? ""
      : (() => {
          const root = (x: number, len: number, dir: number) => {
            const y0 = f1(hillAt(x) + 1);
            return (
              `M${f1(x)} ${y0}Q${f1(x + dir * 2.5)} ${f1(y0 + len * 0.55)} ${f1(x + dir * 5)} ${f1(y0 + len)}` +
              `M${f1(x + dir * 1.2)} ${f1(y0 + len * 0.45)}Q${f1(x - dir * 1.5)} ${f1(y0 + len * 0.72)} ${f1(x - dir * 3)} ${f1(y0 + len * 0.92)}`
            );
          };
          const roots =
            root(14, 9.5, 1) +
            root(36, 8.5, -1) +
            root(98, 9, 1) +
            root(127, 9.5, -1) +
            `M44 ${f1(hillAt(44) + 1.5)}v4M55 ${f1(hillAt(55) + 1.5)}v3.8M61 ${f1(hillAt(61) + 1.5)}v4.6M73 ${f1(hillAt(73) + 1.5)}v4.6M81 ${f1(hillAt(81) + 1.5)}v3.8M91 ${f1(hillAt(91) + 1.5)}v3.6`;
          const fissures =
            "M18 106L26 104L32 107M118 107L128 104L136 106M16 126L25 124M132 126L143 124M24 211L36 209L42 211M112 212L124 209L134 211";
          return (
            p.line(fissures, {
              color: p.accent,
              weight: p.weight("f") * 0.8,
              opacity: 0.34,
              pressed: false,
            }) +
            p.line(roots, {
              weight: p.weight("f") * 0.78,
              opacity: 0.36,
              pressed: false,
            })
          );
        })();

    // -----------------------------------------------------------------------
    // Vast coiled gold serpent: sampled cleanly (per = 4 keeps SVG compact),
    // shaded around its rounded body in ochre with darker bronze underneath.
    // -----------------------------------------------------------------------
    const spine = sample(
      [
        [12, 185],
        [24, 198],
        [49, 192],
        [84, 180],
        [120, 181],
        [136, 171],
        [135, 154],
        [115, 144],
        [80, 142],
        [45, 147],
        [25, 160],
        [32, 175],
        [66, 184],
        [102, 180],
        [120, 165],
        [117, 148],
        [100, 135],
        [86, 133],
      ],
      3,
    );

    const last = spine.length - 1;
    const side = spine.map(([x, y], i) => {
      const a = spine[Math.max(0, i - 1)]!;
      const b = spine[Math.min(last, i + 1)]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [tx, ty] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const t = i / last;
      const bodyGrow = Math.sin(Math.min(1, t * 1.15) * (Math.PI / 2)) ** 0.84;
      const neckEase = t > 0.84 ? 1 - ((t - 0.84) / 0.16) * 0.24 : 1;
      const w = Math.max(0.25, 10.6 * bodyGrow * neckEase);
      return {
        x,
        y,
        tx,
        ty,
        w,
        l: `${f1(x - ty * w)} ${f1(y + tx * w)}`,
        r: `${f1(x + ty * w)} ${f1(y - tx * w)}`,
      };
    });

    const buildRun = (from: number, to: number) => {
      const seg = side.slice(from, to + 1);
      // True cylindrical shadow & sunlit crest bands + curved cross-contour wrap strokes.
      const deepOuter: string[] = [];
      const deepInner: string[] = [];
      const topOuter: string[] = [];
      const topInner: string[] = [];
      let wrapDeep = "";
      let wrapMid = "";
      let topSheen = "";
      let bellyLine = "";
      let scutes = "";

      const stepWrap = large ? 2 : 3;
      let openBelly = false;
      let prevS = 0;
      let openTop = false;

      for (let k = 0; k < seg.length; k++) {
        const { x, y, tx, ty, w } = seg[k]!;
        const idx = from + k;
        // Normal pointing continuously toward the outer-lower underside (no sign flip on flanks).
        const sDown = -ty * (x - 80) + tx * 120 >= 0 ? 1 : -1;
        const [dnx, dny] = [-ty * sDown, tx * sDown];

        deepOuter.push(`${f1(x + dnx * w)} ${f1(y + dny * w)}`);
        deepInner.push(`${f1(x + dnx * w * 0.28)} ${f1(y + dny * w * 0.28)}`);
        topOuter.push(`${f1(x - dnx * w)} ${f1(y - dny * w)}`);
        topInner.push(`${f1(x - dnx * w * 0.36)} ${f1(y - dny * w * 0.36)}`);

        if (!tiny) {
          // Upper sunlit dorsal highlight ridge.
          if (w > 2.4 && Math.abs(tx) > 0.22) {
            const ux = f1(x - dnx * w * 0.66);
            const uy = f1(y - dny * w * 0.66);
            topSheen += !openTop ? `M${ux} ${uy}` : `L${ux} ${uy}`;
            openTop = true;
          } else {
            openTop = false;
          }

          // Cross-contour pencil strokes curving around the round serpent body (heavier underneath).
          if (k % stepWrap === 0 && w > 2.2 && idx < last - 1) {
            const x0 = x + dnx * w * 0.96;
            const y0 = y + dny * w * 0.96;
            const xm = x + dnx * w * 0.56 + tx * 2.4;
            const ym = y + dny * w * 0.56 + ty * 2.4;
            const x1 = x + dnx * w * 0.14 + tx * 0.9;
            const y1 = y + dny * w * 0.14 + ty * 0.9;
            wrapDeep += `M${f1(x0)} ${f1(y0)}Q${f1(xm)} ${f1(ym)} ${f1(x1)} ${f1(y1)}`;

            if ((k / stepWrap) % 2 === 0 || large) {
              const mx0 = x + dnx * w * 0.52 - tx * 0.5;
              const my0 = y + dny * w * 0.52 - ty * 0.5;
              const mxm = x + dnx * w * 0.08 + tx * 2.5;
              const mym = y + dny * w * 0.08 + ty * 2.5;
              const mx1 = x - dnx * w * 0.42 + tx * 0.9;
              const my1 = y - dny * w * 0.42 + ty * 0.9;
              wrapMid += `M${f1(mx0)} ${f1(my0)}Q${f1(mxm)} ${f1(mym)} ${f1(mx1)} ${f1(my1)}`;
            }
          }

          // Restrained ventral belly seam + scutes on horizontal runs.
          if (Math.abs(tx) < 0.38 || w < 3.6) {
            openBelly = false;
          } else {
            const s = tx >= 0 ? -1 : 1;
            const bx = f1(x - ty * w * 0.44 * s);
            const by = f1(y + tx * w * 0.44 * s);
            bellyLine += !openBelly || s !== prevS ? `M${bx} ${by}` : `L${bx} ${by}`;
            openBelly = true;
            prevS = s;
            if (idx % 2 === 1 && Math.abs(tx) >= 0.42 && w > 4.2 && idx < last - 2) {
              const sx0 = x - ty * w * 0.45 * s;
              const sy0 = y + tx * w * 0.45 * s;
              const sxm = x - ty * w * 0.72 * s + tx * 1.4;
              const sym = y + tx * w * 0.72 * s + ty * 1.4;
              const sx1 = x - ty * w * 0.96 * s;
              const sy1 = y + tx * w * 0.96 * s;
              scutes += `M${f1(sx0)} ${f1(sy0)}Q${f1(sxm)} ${f1(sym)} ${f1(sx1)} ${f1(sy1)}`;
            }
          }
        }
      }

      const rails =
        from === 0
          ? `M${[...seg]
              .reverse()
              .map((q) => q.l)
              .join("L")}L${seg.map((q) => q.r).join("L")}`
          : `M${seg.map((q) => q.l).join("L")}M${seg.map((q) => q.r).join("L")}`;

      const band = (a: string[], b: string[]) => `M${a.join("L")}L${[...b].reverse().join("L")}Z`;

      return {
        outline: `M${seg.map((q) => q.l).join("L")}L${[...seg]
          .reverse()
          .map((q) => q.r)
          .join("L")}Z`,
        deepBelly: band(deepOuter, deepInner),
        topCrest: band(topOuter, topInner),
        wrapDeep,
        wrapMid,
        topSheen,
        bellyLine,
        scutes,
        rails,
      };
    };

    const split1 = 25;
    const r1 = buildRun(0, split1 + 1);
    const r2 = buildRun(split1 - 1, last);

    const drawCoil = (
      run: ReturnType<typeof buildRun>,
      opts: {
        readonly baseColor: string;
        readonly topHighlight: number;
        readonly castShadow?: boolean;
        readonly tail?: boolean;
      },
    ) => {
      const kW = tiny ? 3.2 : p.weight("k") * 0.88;
      const coilInk = p.mix(p.ink, p.light, 0.35);

      const railShadow = opts.castShadow
        ? p.line(run.rails, {
            color: abyss,
            weight: kW * 2.5,
            opacity: 0.92,
            pressed: false,
          })
        : "";
      const tailUnder = opts.tail
        ? p.dark(run.outline, coilInk) +
          p.line(run.outline, { color: coilInk, weight: kW * 1.5, pressed: false })
        : "";

      const shadedBody = tiny
        ? p.pencil(run.outline, { color: opts.baseColor, pressure: 0.92 }) +
          p.pencil(run.deepBelly, { color: GOLD_DEEP, pressure: 0.82 })
        : // Cylindrical ochre shading: deep umber ground, ochre midtone, burnt-umber underside,
          // sunlit pale-gold top crest, and curved cross-contour strokes wrapping around the body.
          p.dark(run.outline, UMBER_DARK) +
          p.pencil(run.outline, { color: opts.baseColor, pressure: 0.68, angle: 16 }) +
          p.pencil(run.deepBelly, {
            color: UMBER_DARK,
            pressure: 0.86,
            angle: -32,
          }) +
          p.pencil(run.topCrest, {
            color: p.light,
            pressure: opts.topHighlight + 0.28,
            angle: 10,
          }) +
          // Curved cross-contour pencil strokes routed through `p.line` turning the rounded flank.
          p.line(run.wrapMid, {
            color: GOLD_MID,
            weight: large ? 1.55 : 2.0,
            opacity: 0.78,
            pressed: false,
          }) +
          p.line(run.wrapDeep, {
            color: UMBER_DARK,
            weight: large ? 1.8 : 2.25,
            opacity: 0.88,
            pressed: false,
          }) +
          (large && run.topSheen
            ? p.line(run.topSheen, {
                color: p.light,
                weight: 2.2,
                opacity: opts.topHighlight + 0.16,
                pressed: false,
              })
            : "") +
          (large && run.bellyLine
            ? p.line(run.bellyLine, {
                color: GOLD_DEEP,
                weight: p.weight("f") * 0.9,
                opacity: 0.56,
                pressed: false,
              })
            : "") +
          (run.scutes
            ? p.line(run.scutes, {
                color: UMBER_DARK,
                weight: p.weight("f") * 0.82,
                opacity: 0.62,
                pressed: false,
              })
            : "");

      return (
        railShadow +
        tailUnder +
        shadedBody +
        (opts.tail ? "" : p.line(run.rails, { color: coilInk, weight: kW }))
      );
    };

    // --- Monumental sleeping serpent head + single swept horn ---
    const [hx, hy] = spine[last]!;
    const [hpx, hpy] = spine[last - 1]!;
    const headDeg = f1((Math.atan2(hy - hpy, hx - hpx) * 180) / Math.PI);
    const headRad = (headDeg * Math.PI) / 180;
    const flip = Math.abs(headDeg) > 90 ? -1 : 1;
    const headXf = `<g transform="translate(${f1(hx)} ${f1(hy)}) rotate(${headDeg}) scale(1 ${flip})">`;
    const headToCard = (lx: number, ly: number) =>
      [
        f1(hx + Math.cos(headRad) * lx - Math.sin(headRad) * ly * flip),
        f1(hy + Math.sin(headRad) * lx + Math.cos(headRad) * ly * flip),
      ] as const;

    const headOpen =
      "M-2 -7.9C4.5 -8.4 11 -12.8 20.5 -11.5C27.5 -10.5 34.5 -6.5 39.5 -1.2C40.8 0.2 40.2 2.4 38 3.4C30.5 6.6 19 8.2 9 8.5C4 8.6 1 8.2 -2 7.9";
    const headFill = `M-8 -7.7L${headOpen.slice(1)}C-5 7.9 -7 7.8 -8 7.7C-5 2.5 -5 -2.5 -8 -7.7Z`;
    const crownHighlight =
      "M-1 -7.4C5.5 -8.5 12 -11.9 20.5 -10.8C27 -10 33.5 -6.4 38.2 -1.6C31.5 -4.4 22.5 -5.8 12 -6C6 -6.1 2 -6.6 -1 -7.4Z";

    const hornMain = "M6 -9.4C-2 -18.5 -12.5 -24 -25.5 -21.8C-15 -19.2 -7 -14.2 -1.2 -6.8Z";
    const hornRidges = "M-2.5 -14.2L0 -11.4M-8.5 -17.8L-6 -15M-14.8 -20.2L-12.5 -17.6";

    const jawLine = "M6 2.6C16 3 27 2.3 36.8 1.2";
    const eyeSocket = "M12.2 -7.2C17 -8.8 24 -8.2 27.8 -4.4C23.4 -1.6 16.2 -1.8 12.2 -7.2Z";
    const closedLid = "M13.2 -5.4Q20.4 0.2 27.4 -4.5";
    const lidHighlight = "M14.4 -6.9Q20.4 -2.8 25.8 -6";
    const browRidge = "M11.4 -8.8C17.2 -10.5 24 -9.6 28.6 -6";
    const nostril = "M33.4 -1.5Q35.4 -2.3 36.5 -0.6";

    const headK = tiny ? 3.2 : p.weight("k");
    const headM = tiny ? 2.2 : p.weight("m");
    const lidW = tiny ? 2.8 : p.size === "medium" ? 2.75 : 2.3;

    const hornSvg =
      `${headXf}` +
      p.dark(hornMain, abyss) +
      p.line(hornMain, { color: abyss, weight: headK * 1.5, opacity: 0.88, pressed: false }) +
      p.pencil(hornMain, {
        color: p.accent,
        pressure: 0.85,
        angle: 28,
        over: { color: p.light, pressure: 0.42, angle: 16 },
      }) +
      (tiny
        ? ""
        : p.line(hornRidges, {
            color: GOLD_DEEP,
            weight: p.weight("f") * 0.95,
            opacity: 0.72,
            pressed: false,
          })) +
      p.line(hornMain, { weight: headM }) +
      `</g>`;

    const headSvg =
      `${headXf}` +
      p.line(headOpen, { color: abyss, weight: headK * 2.3, opacity: 0.88, pressed: false }) +
      p.dark(headFill, GOLD_DEEP) +
      p.pencil(headFill, { color: p.accent, pressure: 0.84, angle: -8 }) +
      p.pencil(headFill, {
        color: GOLD_MID,
        pressure: 0.72,
        angle: 14,
        fade: { from: [18, 9], to: [18, -3] },
      }) +
      p.pencil(headFill, {
        color: GOLD_DEEP,
        pressure: 0.82,
        angle: 18,
        fade: { from: [18, 10], to: [18, 2] },
      }) +
      p.pencil(crownHighlight, {
        color: p.light,
        pressure: tiny ? 0.56 : 0.88,
        angle: -10,
        within: headFill,
      }) +
      (tiny
        ? ""
        : p.pencil(eyeSocket, { color: GOLD_MID, pressure: 0.52, angle: -18 }) +
          p.line(jawLine, {
            color: GOLD_DEEP,
            weight: p.weight("f") * 1.05,
            opacity: 0.82,
            pressed: false,
          }) +
          p.line(browRidge, {
            color: GOLD_DEEP,
            weight: p.weight("f") * 1.25,
            opacity: 0.9,
            pressed: false,
          }) +
          p.line(lidHighlight, {
            color: p.light,
            weight: p.weight("f") * 1.0,
            opacity: 0.85,
            taper: "both",
          }) +
          p.line(nostril, {
            color: abyss,
            weight: p.weight("f") * 1.35,
            pressed: false,
          })) +
      p.line(closedLid, { color: abyss, weight: lidW }) +
      p.line(headOpen, { weight: headK, restate: true }) +
      `</g>`;

    const [nx, ny] = headToCard(36.5, -1.5);

    // --- Tiny quiet hillside village on the horizon (muted moonlit ink so the serpent leads) ---
    const cypress = (x: number, h: number, w: number) => {
      const y = f1(hillAt(x) + 1.2);
      const d = `M${f1(x)} ${f1(y - h)}C${f1(x + w)} ${f1(y - h * 0.55)} ${f1(x + w * 0.9)} ${f1(y - h * 0.12)} ${f1(x + w * 0.35)} ${y}H${f1(x - w * 0.35)}C${f1(x - w * 0.9)} ${f1(y - h * 0.12)} ${f1(x - w)} ${f1(y - h * 0.55)} ${f1(x)} ${f1(y - h)}Z`;
      return (
        p.dark(d) +
        p.line(d, {
          color: VILLAGE_INK,
          weight: tiny ? 1.6 : p.weight("f") * 0.95,
          opacity: 0.68,
          pressed: false,
        })
      );
    };

    const house = (opts: {
      readonly x: number;
      readonly w: number;
      readonly h: number;
      readonly roofH: number;
      readonly lit?: boolean;
      readonly dreamTouched?: boolean;
      readonly chimneySide?: -1 | 0 | 1;
      readonly spire?: boolean;
    }) => {
      const {
        x,
        w,
        h,
        roofH,
        lit = false,
        dreamTouched = false,
        chimneySide = 0,
        spire = false,
      } = opts;
      const base = f1(Math.max(hillAt(x), hillAt(x + w)) + 1.2);
      const top = f1(base - h);
      const apex = f1(top - roofH);
      const mid = f1(x + w / 2);
      const ov = tiny ? 1.2 : 1.3;
      const bodyPath = `M${f1(x)} ${base}V${top}H${f1(x + w)}V${base}Z`;
      const roofPath = `M${f1(x - ov)} ${f1(top + 0.3)}L${mid} ${apex}L${f1(x + w + ov)} ${f1(top + 0.3)}Z`;
      const silhouette = `M${f1(x)} ${base}V${top}L${f1(x - ov)} ${f1(top + 0.3)}L${mid} ${apex}L${f1(x + w + ov)} ${f1(top + 0.3)}L${f1(x + w)} ${top}V${base}Z`;
      const chimX = chimneySide === -1 ? x + w * 0.24 : x + w * 0.76;
      const chimTopY = f1(apex - 1.5);

      const winW = Math.max(2.4, w * 0.26);
      const winH = Math.max(2.8, h * 0.38);
      const wx = f1(x + w * 0.27);
      const wy = f1(base - h * 0.68);
      const winCenter: readonly [number, number] = [f1(wx + winW / 2), f1(wy + winH / 2)];

      if (tiny) {
        const dot = lit
          ? p.pencil(circle(mid, f1(base - h * 0.5), 1.5), { color: p.light, pressure: 1 })
          : dreamTouched
            ? p.pencil(circle(winCenter[0], winCenter[1], 2.3), {
                color: DREAM_CORE,
                pressure: 1,
              })
            : "";
        return {
          winCenter,
          svg:
            p.dark(silhouette) +
            p.pencil(roofPath, { color: VILLAGE_INK, pressure: 0.35 }) +
            p.line(silhouette, { color: VILLAGE_INK, weight: 2.1 }) +
            dot,
        };
      }

      const chimPath = `M${f1(chimX - 1.1)} ${f1(top - roofH * 0.4)}V${chimTopY}H${f1(chimX + 1.1)}V${f1(top - roofH * 0.4)}Z`;
      const chim =
        chimneySide === 0
          ? ""
          : p.dark(chimPath, body) +
            p.line(chimPath, {
              color: VILLAGE_INK,
              weight: p.weight("f") * 0.9,
              opacity: 0.64,
              pressed: false,
            });

      const finial = spire
        ? p.line(`M${mid} ${apex}V${f1(apex - 3.0)}`, {
            color: VILLAGE_INK,
            weight: p.weight("f") * 0.95,
            opacity: 0.68,
            pressed: false,
          })
        : "";

      const win = `M${wx} ${wy}h${f1(winW)}v${f1(winH)}h${f1(-winW)}Z`;
      const win2 =
        w >= 10.5
          ? `M${f1(x + w * 0.59)} ${wy}h${f1(winW * 0.82)}v${f1(winH)}h${f1(-winW * 0.82)}Z`
          : "";

      const windowFill = lit
        ? p.scumble(winCenter[0], winCenter[1], 5.5, 5.5, {
            color: p.light,
            pressure: 0.38,
            angle: 12,
          }) + p.pencil(win, { color: p.light, pressure: 1 })
        : dreamTouched
          ? p.scumble(winCenter[0], winCenter[1], 7.5, 7.5, {
              color: DREAM_GLOW,
              pressure: 0.38,
              angle: -34,
            }) +
            p.pencil(win, { color: DREAM_CORE, pressure: 1 }) +
            p.dark(win2, abyss)
          : p.dark(win + win2, abyss);

      const houseStroke = p.weight("f") * 1.1;

      return {
        winCenter,
        svg:
          chim +
          p.dark(bodyPath, body) +
          p.line(bodyPath, {
            color: VILLAGE_INK,
            weight: houseStroke,
            opacity: 0.68,
            pressed: false,
          }) +
          p.dark(roofPath, body) +
          p.pencil(roofPath, { color: VILLAGE_INK, pressure: 0.24, angle: -24 }) +
          p.line(roofPath, {
            color: VILLAGE_INK,
            weight: houseStroke,
            opacity: 0.72,
            pressed: false,
          }) +
          finial +
          windowFill +
          p.line(win + win2, {
            color: VILLAGE_INK,
            weight: p.weight("f") * 0.75,
            opacity: 0.65,
            pressed: false,
          }),
      };
    };

    const h1 = house({ x: 22, w: 8.8, h: 6.0, roofH: 5.0, chimneySide: -1 });
    const h2 = house({ x: 41, w: 11.4, h: 8.4, roofH: 7.4, chimneySide: 1 });
    const h3 = house({
      x: 60,
      w: 11.5,
      h: 9.8,
      roofH: 9.5,
      chimneySide: 1,
      spire: true,
      dreamTouched: true,
    });
    const h4 = house({ x: 80, w: 10.2, h: 7.2, roofH: 6.2, chimneySide: -1 });
    const h5 = house({ x: 105, w: 9.2, h: 6.4, roofH: 5.4, lit: true, chimneySide: 1 });

    const village =
      cypress(16, 8.2, 2.0) +
      cypress(36, 7.0, 1.7) +
      cypress(97, 7.8, 1.9) +
      cypress(125, 8.5, 2.0) +
      cypress(131, 6.2, 1.5) +
      h1.svg +
      h2.svg +
      h3.svg +
      h4.svg +
      h5.svg;

    // --- Single serene S-curve dream thread linking the serpent's breath into the dream window ---
    const [wx, wy] = h3.winCenter;
    const dreamPath =
      `M${f1(nx - 1)} ${f1(ny + 0.5)}` +
      `C${f1(nx - 16)} ${f1(ny - 12)} ${f1(wx + 24)} ${f1(wy + 28)} ${wx} ${wy}`;

    const breathW1 = p.size === "medium" ? 1.8 : 1.35;
    const breathW2 = p.size === "medium" ? 1.3 : 1.0;
    const breathArcs = tiny
      ? ""
      : p.line(
          `M${f1(nx - 4)} ${f1(ny + 1.5)}C${f1(nx - 12)} ${f1(ny + 3.8)} ${f1(nx - 17.5)} ${f1(ny - 2.5)} ${f1(nx - 13.5)} ${f1(ny - 9.5)}`,
          { color: DREAM_MID, weight: breathW1, opacity: 0.84, taper: "end" },
        ) +
        p.line(
          `M${f1(nx - 8)} ${f1(ny + 5)}C${f1(nx - 16.5)} ${f1(ny + 6.5)} ${f1(nx - 22.5)} ${f1(ny - 1)} ${f1(nx - 19)} ${f1(ny - 8)}`,
          { color: DREAM_GLOW, weight: breathW2, opacity: 0.62, taper: "end" },
        );

    const dreamSvg = tiny
      ? p.line(dreamPath, { color: DREAM_GLOW, weight: 7.0, opacity: 0.38 }) +
        p.line(dreamPath, { color: DREAM_MID, weight: 3.0 }) +
        p.line(dreamPath, { color: DREAM_CORE, weight: 1.4, opacity: 0.95 })
      : p.scumble(f1((nx + wx) * 0.5 + 3), f1((ny + wy) * 0.5 + 2), 14, 18, {
          color: DREAM_GLOW,
          pressure: 0.24,
          angle: -52,
        }) +
        p.line(dreamPath, {
          color: DREAM_GLOW,
          weight: 4.2,
          opacity: 0.34,
          taper: "both",
        }) +
        breathArcs +
        p.line(dreamPath, {
          color: DREAM_MID,
          weight: large ? 1.9 : 2.1,
          opacity: 0.9,
          taper: "end",
          restate: true,
        }) +
        p.line(dreamPath, {
          color: DREAM_CORE,
          weight: 0.9,
          opacity: 0.95,
          taper: "end",
        }) +
        p.pencil(star4(wx, wy, 2.3, 0.28) + star4(f1(nx - 5), f1(ny - 10), 1.6, 0.25), {
          color: DREAM_CORE,
          pressure: 1,
        });

    const horizonStroke = p.line(hill, {
      color: VILLAGE_INK,
      weight: tiny ? 2.6 : p.weight("m") * 1.05,
      opacity: 0.78,
    });

    const skyStars = p.stars(
      starField([
        [26, 36, 1.2],
        [52, 26, 1.1],
        [92, 26, 1.3],
        [38, 48, 2.1],
        [138, 38, 1.1],
        [104, 62, 1.0],
      ]),
    );
    // Clean pale moonlit halo centered on the crescent (no brown cross-hatched scribble).
    const moon =
      (tiny
        ? p.glow(118, 48, 20, 0.5, p.light)
        : p.scumble(117, 48, 13, 13, { color: p.light, pressure: 0.22, angle: -38 }) +
          p.line(rays(117, 48, 8, 9.5, 16.5, 18), {
            color: p.light,
            weight: 0.65,
            opacity: 0.44,
            taper: "end",
          })) +
      p.pencil(crescent(120, 48, 8.0, 1.48), { color: p.light, pressure: 1, angle: -42 }) +
      (tiny ? "" : p.pencil(circle(131, 41, 0.9), { color: p.light, pressure: 0.9 }));

    const innerHoleShadow = p.dark("M44 160a34 12 0 1 0 68 0a34 12 0 1 0 -68 0Z", "#060514");

    return (
      skyStars +
      moon +
      earthLayers +
      cavernHollow +
      earthDetail +
      p.glow(84, 134, 28, 0.48) +
      innerHoleShadow +
      drawCoil(r1, {
        baseColor: GOLD_BACK,
        topHighlight: tiny ? 0.16 : 0.26,
        tail: true,
      }) +
      hornSvg +
      drawCoil(r2, {
        baseColor: GOLD_FRONT,
        topHighlight: tiny ? 0.34 : 0.48,
        castShadow: true,
      }) +
      headSvg +
      horizonStroke +
      village +
      dreamSvg
    );
  },
  // The same cutaway, the serpent grown to fill the window: night sky and village above, brown
  // earth under the turf, and the blue dark of the hollow it sleeps in.
  reference: (k) => {
    const [vx, vw] = [k.view.x, k.view.w];
    const ochre = k.tone(k.mix(k.local.saffron, k.local.dryLeaf, 0.45));
    const olive = k.tone(k.mix(k.local.moss, k.local.dryLeaf, 0.45));
    const under = k.tone(k.mix(k.mix(k.local.water, k.local.sage, 0.45), k.local.slate, 0.3));
    const earth = k.tone(k.local.earth);
    const moss = k.tone(k.local.moss);
    // Brown earth that keeps its warmth as it darkens.
    const loam = k.mix(k.mix(k.local.earth, k.local.rust, 0.35), k.suit.deep, 0.36);
    const roofTile = k.tone(k.local.rust);

    // --- The serpent: a wide lower loop, a smaller one stacked on it, the head laid across the
    // top. The spine winds from the tail (behind, on the left) twice round to the neck.
    const ease = (v: number) => {
      const c = Math.max(0, Math.min(1, v));
      return c * c * (3 - 2 * c);
    };
    const spine: Pt[] = [];
    for (let deg = 250; deg >= -420; deg -= 5) {
      const up = ease((-150 - deg) / 80);
      const out = deg > 180 ? 1 + (0.16 * (deg - 180)) / 70 : 1;
      const a = (deg * Math.PI) / 180;
      spine.push([
        80 + 4 * up + (64 - 16 * up) * out * Math.cos(a),
        165 - 18 * up + (21 - 5 * up) * out * Math.sin(a),
      ]);
    }
    // The neck comes off the back of the upper loop; the head lies level, its snout out past
    // the loop's left bend with the dark of the burrow under it.
    spine.push([98, 133], [84, 132.5]);
    const last = spine.length - 1;
    const nodes = spine.map(([x, y], i) => {
      const a = spine[Math.max(0, i - 1)]!;
      const b = spine[Math.min(last, i + 1)]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [tx, ty] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const t = i / last;
      const grow = Math.min(1, t / 0.12) ** 0.75;
      const neck = t > 0.93 ? 1 - ((t - 0.93) / 0.07) * 0.3 : 1;
      // Thicker where a loop comes toward us, thinner round the back.
      const near = 1 + 0.13 * Math.max(-1, Math.min(1, (y - 150) / 40));
      // `down` is the side of the body that faces the ground; `flat` how far it lies level.
      return {
        x,
        y,
        nx: -ty,
        ny: tx,
        w: Math.max(0.3, 10.5 * grow * neck * near),
        down: tx >= 0 ? 1 : -1,
        flat: Math.abs(tx) ** 0.8,
      };
    });
    type Node = (typeof nodes)[number];
    const rail = (seg: ReadonlyArray<Node>, off: (q: Node) => number) =>
      seg.map((q) => `${f1(q.x + q.nx * off(q) * q.w)} ${f1(q.y + q.ny * off(q) * q.w)}`);
    const band = (seg: ReadonlyArray<Node>, a: (q: Node) => number, b: (q: Node) => number) =>
      `M${rail(seg, a).join("L")}L${rail(seg, b).reverse().join("L")}Z`;
    const run = (seg: ReadonlyArray<Node>) => {
      // Blotches gather where the body turns.
      const big = seg.filter(
        (q, i) => i % 3 === 1 && q.w > 6 && k.rnd() < 0.34 + 0.6 * (1 - q.flat),
      );
      return {
        outline: band(
          seg,
          () => 1,
          () => -1,
        ),
        belly: band(
          seg,
          (q) => q.down,
          (q) => q.down * (1 - 0.48 * q.flat),
        ),
        crest: band(
          seg,
          (q) => -q.down,
          (q) => -q.down * (1 - 0.6 * q.flat),
        ),
        sheen: `M${rail(
          seg.filter((q) => q.flat > 0.55 && q.w > 5),
          (q) => -q.down * 0.66,
        ).join("L")}`,
        // Blotches down the back, as on an adder.
        saddles: big
          .map((q) =>
            circle(
              q.x - q.nx * q.down * q.w * 0.42,
              q.y - q.ny * q.down * q.w * 0.42,
              q.w * (0.27 + 0.16 * k.rnd()),
            ),
          )
          .join(""),
      };
    };
    // Back to front: the tail, the far side of each loop, then the near side of each.
    const tail = run(nodes.slice(0, 16));
    const front1 = run(nodes.slice(14, 52));
    const back1 = run(nodes.slice(50, 88));
    const front2 = run(nodes.slice(86, 124));
    const back2 = run(nodes.slice(122));
    const body = [tail, back1, back2, front1, front2].map((c) => c.outline).join("");

    const [hx, hy] = spine[last]!;
    const [px, py] = spine[last - 1]!;
    const headRad = Math.atan2(hy - py, hx - px);
    const headDeg = (headRad * 180) / Math.PI;
    const flip = Math.abs(headDeg) > 90 ? -1 : 1;
    const S = 1.6;
    const DEEP = 1.12;
    const onHead = (svg: string, dx = 0, dy = 0) =>
      `<g transform="translate(${f1(hx + dx)} ${f1(hy + dy)}) rotate(${f1(headDeg)}) scale(${S} ${f1(S * DEEP * flip * 100) / 100})">${svg}</g>`;
    const headPt = (lx: number, ly: number) =>
      [
        f1(hx + (Math.cos(headRad) * lx - Math.sin(headRad) * ly * DEEP * flip) * S),
        f1(hy + (Math.sin(headRad) * lx + Math.cos(headRad) * ly * DEEP * flip) * S),
      ] as const;
    const [nx, ny] = headPt(36.5, -1.5);

    // --- The hill, and the village asleep on it.
    const hillY = (x: number) => 80 - 21 * Math.exp(-(((x - 78) / 64) ** 2));
    const hillPts = Array.from({ length: 31 }, (_, i) => [vx + i * 8, hillY(vx + i * 8)] as const);
    const hill = `M${hillPts.map(([x, y]) => `${x} ${f1(y)}`).join("L")}`;
    const underground = `${hill}V240H${vx}Z`;
    const cavern =
      "M-16 156C-16 118 30 98 80 98C130 98 174 118 174 156C174 192 136 208 80 208C24 208 -16 192 -16 156Z";
    const houses = [
      { x: 33, w: 11, h: 9, roof: 7, lit: false },
      { x: 51, w: 13, h: 12, roof: 9, lit: true },
      { x: 71, w: 12, h: 15, roof: 12, lit: true },
      { x: 91, w: 13, h: 10, roof: 8, lit: true },
      { x: 111, w: 10, h: 8, roof: 6, lit: false },
    ].map((o) => {
      const base = f1(hillY(o.x + o.w / 2) + 1.6);
      return {
        ...o,
        base,
        top: f1(base - o.h),
        win: [f1(o.x + o.w * 0.4), f1(base - o.h * 0.5)] as const,
      };
    });
    const wall = k.mix(k.suit.dark, k.local.slate, 0.4);
    const wallLit = k.mix(k.suit.haze, k.local.chalk, 0.35);
    const village = houses
      .map(
        (o) =>
          k.fill(`M${o.x} ${o.base}V${o.top}H${o.x + o.w}V${o.base}Z`, wall) +
          k.fill(`M${f1(o.x + o.w * 0.58)} ${o.base}V${o.top}H${o.x + o.w}V${o.base}Z`, wallLit) +
          k.fill(
            `M${o.x - 1.6} ${f1(o.top + 0.4)}L${f1(o.x + o.w / 2)} ${f1(o.top - o.roof)}L${o.x + o.w + 1.6} ${f1(o.top + 0.4)}Z`,
            roofTile.mid,
          ) +
          k.fill(
            `M${f1(o.x + o.w / 2)} ${f1(o.top - o.roof)}L${o.x + o.w + 1.6} ${f1(o.top + 0.4)}H${f1(o.x + o.w * 0.62)}Z`,
            roofTile.lit,
          ),
      )
      .join("");
    const trees = [
      [25, 8, 2.8],
      [46.5, 7, 2.4],
      [86.5, 8.5, 2.6],
      [106.5, 7, 2.4],
      [126, 9, 3],
      [134, 6.5, 2.4],
    ]
      .map(
        ([x, h, w]) =>
          `<ellipse cx="${x}" cy="${f1(hillY(x!) + 1.5 - h! * 0.55)}" rx="${w}" ry="${f1(h! * 0.6)}" fill="${moss.shadow}"/>`,
      )
      .join("");
    const lit = houses.filter((o) => o.lit);
    const dreamTo = lit[1]!.win;
    const dream = `M${nx} ${ny}C${f1(nx - 14)} ${f1(ny - 20)} ${f1(dreamTo[0] + 20)} ${f1(dreamTo[1] + 34)} ${dreamTo[0]} ${f1(dreamTo[1] + 3)}`;
    const dreamPale = k.mix(k.local.violet, "#FFFFFF", 0.62);
    // It starts as nothing a little above the snout, so the eye stays on the head.
    const dreamFade = (c: string, o: number) =>
      k.lin(
        [nx, ny],
        [dreamTo[0], dreamTo[1]],
        [
          [0.1, c, 0],
          [0.34, c, o],
          [1, c, o],
        ],
      );

    const moonAt = [126, 37] as const;
    const stars = starField([
      [-18, 26, 1.5],
      [8, 40, 1.3],
      [30, 22, 1.5],
      [58, 30, 1.3],
      [88, 20, 1.5],
      [158, 26, 1.4],
      [176, 50, 1.4],
      [150, 54, 1.2],
      [-6, 58, 1.2],
      [104, 44, 2.2],
    ]);
    const strata = `M${vx} 98C0 91 40 100 ${vx + 70} 95M124 96C150 91 176 100 ${vx + vw} 96`;
    const roots = [18, 44, 66, 100, 122, 150]
      .map(
        (x, i) =>
          `M${x} ${f1(hillY(x) + 3)}q${i % 2 ? 3 : -3} ${6 + (i % 3) * 2} ${i % 2 ? 1 : -1} ${12 + (i % 3) * 3}`,
      )
      .join("");

    // The cool underside comes and goes: reflected light on the level runs, lost at the turns.
    const turned = k.mix(olive.shadow, k.suit.mid, 0.4);
    const bellyPaint = k.lin(
      [14, 0],
      [150, 0],
      [
        [0, turned],
        [0.2, under.mid],
        [0.42, k.mix(under.mid, turned, 0.65)],
        [0.62, under.mid],
        [0.82, k.mix(under.mid, turned, 0.4)],
        [1, turned],
      ],
    );
    const coil = (c: ReturnType<typeof run>, back: boolean) =>
      k.fill(
        c.outline,
        back ? k.mix(ochre.mid, olive.mid, 0.6) : k.mix(ochre.mid, olive.lit, 0.45),
      ) +
      k.clip(
        c.outline,
        k.soft(k.fill(c.belly, back ? k.mix(under.shadow, under.mid, 0.4) : bellyPaint), 0.9) +
          k.soft(
            k.fill(
              c.crest,
              back ? k.mix(ochre.mid, ochre.lit, 0.45) : k.mix(ochre.lit, ochre.glint, 0.3),
            ),
            0.9,
          ) +
          k.fill(c.saddles, back ? olive.shadow : k.mix(olive.mid, olive.shadow, 0.5), 0.8),
      ) +
      (back
        ? ""
        : `<path d="${c.sheen}" fill="none" stroke="${ochre.glint}" stroke-width="2" stroke-linecap="round" stroke-dasharray="9 5 14 7 6 6" opacity="0.9"/>`);

    const picture =
      k.sky({
        horizon: 64,
        lift: 0.5,
        glow: { at: [moonAt[0], moonAt[1]], r: 84, color: k.suit.bright, strength: 0.55 },
      }) +
      // The moon, high on the right.
      k.glow(moonAt[0], moonAt[1], 20, k.local.moon, 0.45) +
      k.fill(crescent(moonAt[0] + 2, moonAt[1], 9.5, 1.42), k.local.moon) +
      // Under the turf: brown earth, darkening as it goes down into the suit's night.
      k.fill(
        underground,
        k.lin(
          [0, 58],
          [0, 220],
          [
            [0, k.mix(earth.lit, loam, 0.45)],
            [0.1, k.mix(loam, earth.shadow, 0.5)],
            [0.24, earth.shadow],
            [0.5, k.mix(earth.shadow, earth.deep, 0.6)],
            [1, earth.deep],
          ],
        ),
      ) +
      k.soft(k.line(strata, k.mix(loam, k.local.rust, 0.3), 6, 0.4), 1.4) +
      k.line(roots, k.tone(k.local.bark).mid, 1.5, 0.9) +
      // The hollow: the deep blue the serpent lies in.
      k.soft(
        k.fill(
          cavern,
          k.rad([80, 150], 100, [
            [0, k.mix(earth.shadow, k.suit.dark, 0.55)],
            [0.6, k.mix(earth.deep, k.suit.deep, 0.5)],
            [1, k.suit.deep],
          ]),
        ),
        2.6,
      ) +
      // An earthen burrow, not a pool: its roof catches the serpent's gold, and it has a floor.
      k.soft(
        k.line(
          "M-8 138C-2 113 36 100.5 80 100.5C124 100.5 162 113 168 138",
          k.mix(earth.lit, k.local.saffron, 0.35),
          4.6,
          0.9,
        ),
        1.1,
      ) +
      k.clip(
        cavern,
        `<ellipse cx="80" cy="186" rx="92" ry="22" fill="${k.rad([80, 182], 92, [
          [0, k.mix(loam, earth.lit, 0.55), 0.95],
          [0.6, loam, 0.75],
          [1, loam, 0],
        ])}"/>`,
      ) +
      // Turf along the hill, lit on the moon's side; the village on its crown.
      k.line(hill, k.mix(moss.mid, moss.shadow, 0.55), 6.5) +
      `<g transform="translate(0 -2)">${k.line(
        `M${hillPts
          .filter(([x]) => x >= 76)
          .map(([x, y]) => `${x} ${f1(y)}`)
          .join("L")}`,
        k.mix(moss.lit, olive.mid, 0.5),
        2.4,
        0.9,
      )}</g>` +
      trees +
      village +
      lit.map((o) => k.glow(o.win[0], o.win[1], 7, k.local.flame, 0.5)).join("") +
      // The dream it breathes, rising to a window.
      k.soft(k.line(dream, dreamFade(k.local.violet, 0.45), 5), 1.8) +
      k.line(dream, dreamFade(dreamPale, 0.9), 1.5) +
      // The tail and the far sides a tone down, then the near sides, each throwing its shadow.
      coil(tail, true) +
      coil(back1, true) +
      k.soft(`<g transform="translate(1.5 4)">${k.fill(back2.outline, k.suit.deep, 0.6)}</g>`, 2) +
      coil(back2, false) +
      coil(front1, false) +
      k.soft(
        `<g transform="translate(1.5 5.5)">${k.fill(front2.outline, k.suit.deep, 0.9)}</g>`,
        2,
      ) +
      coil(front2, false) +
      // The head: lit along the brow, cool under the jaw, the eye shut.
      k.soft(onHead(k.fill(HEAD, k.suit.deep, 0.9), 1.5, 5.5), 2) +
      onHead(
        k.fill(
          HEAD,
          k.lin(
            [15, -11.5],
            [15, 8.5],
            [
              [0, ochre.glint],
              [0.28, ochre.lit],
              [0.62, k.mix(ochre.mid, olive.lit, 0.45)],
              [1, olive.shadow],
            ],
          ),
        ) +
          k.fill(JAW, under.mid) +
          // A brow ridge, its shadow, and the shut eye under it.
          k.soft(k.line(BROW, olive.shadow, 2.2, 0.85), 0.5) +
          k.line(LID, k.mix(k.local.ink, olive.deep, 0.5), 1.15) +
          k.line("M39 1.5C30 2.9 17 3.4 7 3.2", olive.deep, 0.9, 0.8) +
          k.line("M11.4 -8.8C17.2 -10.5 24 -9.6 28.6 -6", ochre.glint, 1.1, 0.9),
      );

    return {
      picture,
      focus: [30, 204],
      salience:
        k.focus(hx - 30, hy + 6, 46, 26) +
        k.mark(body, 0.55, 2) +
        k.mark(
          houses
            .map((o) => `M${o.x - 2} ${o.base}V${f1(o.top - o.roof)}H${o.x + o.w + 2}V${o.base}Z`)
            .join(""),
          0.7,
          1,
        ) +
        k.mark(circle(moonAt[0], moonAt[1], 10), 0.7, 1) +
        k.line(dream, "#fff", 5, 0.6),
      direction:
        k.dir(underground, 3) +
        k.flow(
          spine.filter((_, i) => i % 3 === 0),
          22,
        ),
      crisp: onHead(k.mark(HEAD)) + k.mark(crescent(moonAt[0] + 2, moonAt[1], 9.5, 1.42)),
      specks:
        k.fill(stars, k.light) +
        k.fill(lit.map((o) => circle(o.win[0], o.win[1], 1.7)).join(""), k.local.flame) +
        k.fill(circle(dreamTo[0], f1(dreamTo[1] + 3), 1.3), dreamPale),
    };
  },
};
