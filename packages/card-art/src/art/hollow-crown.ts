import { circle, rays, star4, starField } from "../pen.ts";
import { makeRng } from "../pencil.ts";
import type { ArtPiece } from "./types.ts";

const VOID = "#04030A";
const OBSIDIAN = "#0A0818";
const STONE_DARK = "#161234";
const STONE_MID = "#231E4F";
const STONE_LIT = "#342E6D";
const NICHE_PLUM = "#3C2D68";
const GOLD_SHADE = "#523710";
const GOLD_DEEP = "#845C1A";
const GOLD_MID = "#C49438";
const VELVET_DARK = "#2B0A18";
const VELVET = "#69193B";
const VELVET_LIT = "#A8315F";
const VELVET_BRIGHT = "#CC4B78";
const RUBY = "#C82848";
const RUBY_DARK = "#6B1024";
const HOT = "#FFF8DE";

/** Upright stone strokes run down the piers and throne back; dais treads run flat along the steps. */
const UPRIGHT = 88;
const FLAT = 2;

const f1 = (v: number) => Math.round(v * 10) / 10;

/**
 * Path data for short, dense red pencil strokes following the plush roll of the velvet cushion:
 * clustered tightly across the domed front and thinning gently into the dark back hollow.
 * Routed through `p.line` so every stroke gets pencil hand-wobble and proper formatting.
 */
const velvetPilePath = (
  cx: number,
  o: {
    readonly rows: number;
    readonly cols: number;
    readonly seed: number;
    readonly yMin: number;
    readonly yMax: number;
    readonly len: number;
    readonly biasY: number;
  },
) => {
  const rnd = makeRng(o.seed);
  let d = "";
  for (let r = 0; r < o.rows; r++) {
    const ty = (r + 0.5) / o.rows;
    const y = o.yMin + ty * (o.yMax - o.yMin);
    // Dome width narrows smoothly toward the cushion crest (y = 132).
    const hNorm = Math.max(0, Math.min(1, (y - 132) / 16));
    const halfW = 42.5 * Math.sqrt(Math.max(0.08, 1 - (1 - hNorm) ** 2 * 0.62));
    const rowKeep = Math.max(0.25, 1 - Math.abs(y - o.biasY) / 11);
    for (let c = 0; c < o.cols; c++) {
      const tx = (c + 0.5) / o.cols;
      const x = cx - halfW + tx * halfW * 2 + (rnd() - 0.5) * 2.2;
      const edgeFade = 1 - Math.abs(x - cx) / (halfW + 4);
      if (rnd() > rowKeep * (0.45 + 0.7 * edgeFade)) continue;
      // Short plush strokes lean slightly along the dome's curve.
      const tilt = ((x - cx) / 44) * 0.28 + (rnd() - 0.5) * 0.22;
      const l = o.len * (0.65 + rnd() * 0.7);
      const dx = f1(Math.cos(tilt) * l);
      const dy = f1(Math.sin(tilt) * l);
      const yj = y + (rnd() - 0.5) * 1.1;
      d += `M${f1(x - dx * 0.5)} ${f1(yj - dy * 0.5)}l${dx} ${dy}`;
    }
  }
  return d;
};

/**
 * The Hollow Crown: a monumental obsidian throne with bone-white contours and gold edging,
 * anchored on a tapered two-step dais. A rich gold crown hovers where a head would be over the
 * vacant crimson seat, with the faint shadow of an absent sovereign silhouetted against the
 * glowing niche behind it.
 */
export const hollowCrown: ArtPiece = {
  focus: [20, 202],
  draw: (p) => {
    const cx = 80;
    const tiny = p.tiny;
    const large = p.size === "large";
    const kWidth = tiny ? 2.8 : p.weight("k");
    const throneGold = tiny ? GOLD_MID : GOLD_MID;

    // --- Tapered 2-step stone dais ---
    const step1Tread = `M21 166H139L143 174H17Z`;
    const step1Riser = `M17 174H143V180H17Z`;
    const step2Tread = `M17 180H143L149 188H11Z`;
    const step2Riser = `M11 188H149V195H11Z`;
    const daisOutline = `M21 166L17 174V180L11 188V195H149V188L143 180V174L139 166Z`;

    const runnerTreads = `M65 166H95L96.5 174H63.5Z` + `M63.5 180H96.5L98.5 188H61.5Z`;
    const runnerRisers = `M63.5 174H96.5V180H63.5Z` + `M61.5 188H98.5V195H61.5Z`;
    const runnerEdges = `M65 166L63.5 174V180L61.5 188V195` + `M95 166L96.5 174V180L98.5 188V195`;

    const dais =
      p.scumble(cx, 197, 66, 4.5, { color: VOID, pressure: 0.72, angle: FLAT }) +
      p.dark(step1Tread + step2Tread, OBSIDIAN) +
      p.pencil(step1Tread + step2Tread, {
        color: STONE_MID,
        pressure: 0.58,
        angle: FLAT,
        over: { color: STONE_LIT, pressure: 0.3, angle: FLAT + 6 },
      }) +
      p.dark(step1Riser + step2Riser, VOID) +
      p.pencil(step1Riser + step2Riser, { color: STONE_DARK, pressure: 0.42, angle: UPRIGHT }) +
      p.dark(runnerTreads + runnerRisers, VELVET_DARK) +
      p.pencil(runnerTreads, {
        color: VELVET,
        pressure: 0.82,
        angle: FLAT + 4,
        over: { color: VELVET_LIT, pressure: 0.35, angle: -12 },
      }) +
      p.pencil(runnerRisers, { color: VELVET_DARK, pressure: 0.85, angle: UPRIGHT }) +
      (tiny
        ? ""
        : p.line(runnerEdges, {
            color: GOLD_MID,
            weight: 0.95,
            opacity: 0.82,
            pressed: false,
          })) +
      p.line("M17 174H143M11 188H149", {
        weight: tiny ? 1.1 : 0.9,
        opacity: tiny ? 0.48 : 0.62,
        pressed: false,
      }) +
      p.line(daisOutline, {
        color: GOLD_MID,
        weight: tiny ? 1.8 : 1.35,
        opacity: tiny ? 0.72 : 0.86,
      });

    // --- Tall dark obsidian throne back + flanking piers (deep pencil stroked down the uprights) ---
    const backOuter = `M38 150V68L44 62C46 48 61 38 ${cx} 30C99 38 114 48 116 62L122 68V150Z`;
    const backPanel = `M48 140V72C49 58 63 48 ${cx} 41C97 48 111 58 112 72V140Z`;
    const apexFinial = `M${cx} 23L${cx + 3.6} 29.5L${cx} 35L${cx - 3.6} 29.5Z`;
    const shoulderCrockets = `M45 53L39 47L49 47Z M115 53L121 47L111 47Z`;

    const leftPierBody = `M31 166V58L37 44L43 58V166Z`;
    const leftPierLit = `M37 44L43 58V166H37Z`;
    const rightPierBody = `M117 166V58L123 44L129 58V166Z`;
    const rightPierLit = `M117 58L123 44V166H117Z`;
    const pierCollars = `M30 58H44V62H30ZM116 58H130V62H116Z`;
    const pierTips = `M34 52L37 43L40 52ZM120 52L123 43L126 52Z`;
    const upperSilhouette = `M31 119V58L37 44L43 58V63L44 62C46 48 61 38 ${cx} 30C99 38 114 48 116 62L117 63V58L123 44L129 58V119`;

    const throneBack =
      p.line(backOuter + leftPierBody + rightPierBody, {
        color: VOID,
        weight: tiny ? 5.2 : 3.6,
        pressed: false,
      }) +
      // Deep obsidian back worked vertically in indigo-stone pencil with dark paper showing.
      p.dark(backOuter, OBSIDIAN) +
      p.pencil(backOuter, { color: STONE_MID, pressure: 0.46, angle: UPRIGHT }) +
      // Recessed back niche: calm dark void with a soft indigo atmospheric lift behind the upper arch (no drips).
      p.dark(backPanel, VOID) +
      p.scumble(cx, 88, 26, 28, { color: NICHE_PLUM, pressure: 0.28, angle: -54 }) +
      // Antique gold architectural edging (muted ochre-gold so the crown is the sole bright burnish).
      p.line(backOuter, { color: throneGold, weight: tiny ? 2 : 1.9 }) +
      (tiny
        ? ""
        : p.line(backPanel, { color: GOLD_DEEP, weight: 1.0, opacity: 0.85, pressed: false }) +
          p.pencil(shoulderCrockets, { color: GOLD_MID, pressure: 0.78 })) +
      // Heavy flanking piers: deep stone pencil stroked straight down the uprights.
      p.dark(leftPierBody + rightPierBody, OBSIDIAN) +
      p.pencil(leftPierBody + rightPierBody, {
        color: STONE_DARK,
        pressure: 0.62,
        angle: UPRIGHT,
      }) +
      p.pencil(leftPierLit + rightPierLit, {
        color: STONE_LIT,
        pressure: 0.48,
        angle: UPRIGHT - 3,
      }) +
      p.line(leftPierBody + rightPierBody, {
        color: throneGold,
        weight: tiny ? 1.5 : 1.25,
      }) +
      p.pencil(pierTips, { color: GOLD_MID, pressure: 0.78 }) +
      p.pencil(pierCollars, { color: GOLD_DEEP, pressure: 0.85, angle: FLAT }) +
      p.line(pierCollars, { color: throneGold, weight: 0.7, pressed: false }) +
      p.line(upperSilhouette, { weight: kWidth, restate: true }) +
      p.pencil(apexFinial, { color: GOLD_MID, pressure: 0.85 }) +
      p.line(apexFinial, { color: VOID, weight: tiny ? 1.3 : 0.8, pressed: false });

    // --- Absent sitter: dark upright pencil shadow fading toward the empty seat ---
    const sitterSilhouette =
      `M${cx} 86` +
      `C${cx + 8} 86 ${cx + 11.5} 92 ${cx + 10.5} 100` +
      `C${cx + 10} 105 ${cx + 6.5} 108 ${cx + 5.5} 111` +
      `C${cx + 12} 113 ${cx + 24} 116 ${cx + 30} 124` +
      `C${cx + 33} 129 ${cx + 33} 135 ${cx + 32} 141` +
      `H${cx - 32}` +
      `C${cx - 33} 135 ${cx - 33} 129 ${cx - 30} 124` +
      `C${cx - 24} 116 ${cx - 12} 113 ${cx - 5.5} 111` +
      `C${cx - 6.5} 108 ${cx - 10} 105 ${cx - 10.5} 100` +
      `C${cx - 11.5} 92 ${cx - 8} 86 ${cx} 86Z`;
    const sitterRim =
      `M${cx - 6} 111C${cx - 13} 113.5 ${cx - 24} 116.5 ${cx - 30} 124.5C${cx - 32} 127.5 ${cx - 32.5} 131 ${cx - 32} 135` +
      `M${cx + 6} 111C${cx + 13} 113.5 ${cx + 24} 116.5 ${cx + 30} 124.5C${cx + 32} 127.5 ${cx + 32.5} 131 ${cx + 32} 135`;

    const absentSitter =
      p.dark(sitterSilhouette, "#040308") +
      (tiny
        ? ""
        : p.line(sitterRim, {
            color: p.light,
            weight: 0.85,
            opacity: 0.42,
            taper: "end",
          }));

    // --- Seat front + crimson velvet cushion (short dense red strokes) ---
    const seatFront = `M32 148H128V166H32Z`;
    const seatRail = `M32 148H128V153H32Z`;
    const seatDeck = `M32 148L43 134H117L128 148Z`;
    const cushion = `M36 148C37 137 49 132 ${cx} 132C111 132 123 137 124 148Z`;
    const cushionRoll = `M42 147C52 141 66 139 ${cx} 139C94 139 108 141 118 147Z`;
    const cushionBackShade = `M46 138C56 134 68 133 ${cx} 133C92 133 104 134 114 138C104 141 92 142 ${cx} 142C68 142 56 141 46 138Z`;

    const velvetLayer = (
      color: string,
      o: {
        readonly rows: number;
        readonly cols: number;
        readonly weight: number;
        readonly opacity: number;
        readonly seed: number;
        readonly yMin: number;
        readonly yMax: number;
        readonly len: number;
        readonly biasY: number;
      },
    ) => {
      const d = velvetPilePath(cx, o);
      return d === ""
        ? ""
        : p.line(d, { color, weight: o.weight, opacity: o.opacity, pressed: false });
    };

    const cushionStrokes = tiny
      ? p.pencil(cushion, { color: VELVET, pressure: 0.92 }) +
        p.pencil(cushionRoll, { color: VELVET_LIT, pressure: 0.82 }) +
        p.pencil(cushionBackShade, { color: VELVET_DARK, pressure: 0.65 })
      : p.dark(cushion, VELVET_DARK) +
        // Base crimson pencil lay + dense short plush red strokes building the domed velvet pile.
        p.pencil(cushion, { color: VELVET, pressure: 0.6, angle: 6 }) +
        velvetLayer(VELVET, {
          rows: large ? 5 : 4,
          cols: large ? 10 : 9,
          weight: large ? 1.85 : 2.15,
          opacity: 0.92,
          seed: 311,
          yMin: 133,
          yMax: 147.2,
          len: large ? 5.0 : 5.6,
          biasY: 141,
        }) +
        velvetLayer(VELVET_LIT, {
          rows: large ? 4 : 4,
          cols: large ? 9 : 8,
          weight: large ? 1.6 : 1.9,
          opacity: 0.88,
          seed: 523,
          yMin: 138,
          yMax: 147,
          len: large ? 4.4 : 4.9,
          biasY: 144,
        }) +
        velvetLayer(VELVET_BRIGHT, {
          rows: 2,
          cols: large ? 7 : 6,
          weight: large ? 1.2 : 1.45,
          opacity: 0.72,
          seed: 739,
          yMin: 140.5,
          yMax: 146.5,
          len: large ? 3.6 : 4.2,
          biasY: 144.2,
        }) +
        // Deep oxblood hollow shadow at the back of the vacant cushion.
        p.pencil(cushionBackShade, {
          color: VELVET_DARK,
          pressure: 0.75,
          angle: -8,
          within: cushion,
        });

    const seatLayer =
      p.dark(seatFront, OBSIDIAN) +
      p.pencil(seatFront, {
        color: STONE_MID,
        pressure: 0.56,
        angle: UPRIGHT,
        fade: { from: [cx, 148], to: [cx, 166] },
      }) +
      p.pencil("M32 162H128V166H32Z", { color: STONE_LIT, pressure: 0.5, angle: FLAT }) +
      (tiny
        ? ""
        : p.line("M52 154V162M108 154V162", {
            color: GOLD_DEEP,
            weight: 1.0,
            opacity: 0.78,
            pressed: false,
          }) + p.pencil(star4(cx, 157.5, 3, 0.32), { color: GOLD_MID, pressure: 0.88 })) +
      p.pencil(seatRail, { color: GOLD_DEEP, pressure: 0.82, angle: FLAT }) +
      p.line("M32 148H128M32 153H128M32 166H128", {
        color: throneGold,
        weight: tiny ? 1.8 : 1.25,
      }) +
      p.dark(seatDeck, STONE_DARK) +
      cushionStrokes +
      p.line("M35 148H125", { color: GOLD_MID, weight: tiny ? 2 : 1.4 }) +
      (tiny
        ? ""
        : p.line(cushion, { color: GOLD_DEEP, weight: 0.9, opacity: 0.82, pressed: false }));

    // --- Massive solid throne arms (strokes running down the uprights, angled along the tops) ---
    const armLTop = `M31 119H43L34 131H15Z`;
    const armLFront = `M15 131H34V167H15Z`;
    const armLFrontLit = `M15 131H24V167H15Z`;
    const armLSide = `M34 131L43 119V158L34 167Z`;
    const armLCap = `M13 127H36V132H13Z`;
    const armLFoot = `M13 162H36V167H13Z`;

    const armRTop = `M129 119H117L126 131H145Z`;
    const armRFront = `M126 131H145V167H126Z`;
    const armRFrontLit = `M136 131H145V167H136Z`;
    const armRSide = `M126 131L117 119V158L126 167Z`;
    const armRCap = `M124 127H147V132H124Z`;
    const armRFoot = `M124 162H147V167H124Z`;

    const armsTopHighlight = `M31 119L15 131M129 119L145 131`;
    const armsSideContour = `M15 131V167H34M145 131V167H126`;

    const armsLayer =
      p.line(armLTop + armLFront + armRTop + armRFront, {
        color: VOID,
        weight: tiny ? 4.8 : 3.2,
        pressed: false,
      }) +
      p.dark(armLSide + armRSide, VOID) +
      p.pencil(armLSide + armRSide, { color: STONE_DARK, pressure: 0.35, angle: UPRIGHT }) +
      p.dark(armLFront + armRFront, OBSIDIAN) +
      p.pencil(armLFront + armRFront, {
        color: STONE_DARK,
        pressure: 0.65,
        angle: UPRIGHT,
      }) +
      p.pencil(armLFrontLit + armRFrontLit, {
        color: STONE_MID,
        pressure: 0.58,
        angle: UPRIGHT - 2,
      }) +
      p.dark(armLTop + armRTop, OBSIDIAN) +
      p.pencil(armLTop, { color: STONE_LIT, pressure: 0.62, angle: -34 }) +
      p.pencil(armRTop, { color: STONE_LIT, pressure: 0.62, angle: 34 }) +
      p.line(armLTop + armLFront + armRTop + armRFront, {
        color: throneGold,
        weight: tiny ? 1.8 : 1.35,
      }) +
      p.pencil(armLCap + armRCap, { color: GOLD_DEEP, pressure: 0.82, angle: FLAT }) +
      p.line(armLCap + armRCap, { color: throneGold, weight: 0.75, pressed: false }) +
      p.pencil(armLFoot + armRFoot, { color: STONE_MID, pressure: 0.7, angle: FLAT }) +
      p.line(armLFoot + armRFoot, { color: throneGold, weight: 0.85, pressed: false }) +
      p.line(armsSideContour, { color: GOLD_MID, weight: tiny ? 2.2 : 1.65 }) +
      p.line(armsTopHighlight, { weight: kWidth, restate: true });

    // --- The Hovering Hollow Crown — THE ONLY BRIGHT GOLD BURNISH + SMALL HALO ---
    const ky = 97;
    const R = 28.5;
    const RY = 9.8;
    const bandH = 11.5;
    const ringY = ky - bandH;

    const yFront = (dx: number) => ringY + Math.sqrt(Math.max(0, 1 - (dx / R) ** 2)) * RY;
    const yBack = (dx: number) => ringY - Math.sqrt(Math.max(0, 1 - (dx / R) ** 2)) * RY;

    const backSpires = [-14, 0, 14]
      .map((dx, i) => {
        const base = yBack(dx);
        const h = i === 1 ? 12.5 : 9.5;
        const w = i === 1 ? 4.6 : 4.1;
        return `M${f1(cx + dx - w)} ${f1(base + 2)}Q${f1(cx + dx - w * 0.35)} ${f1(base - h * 0.4)} ${f1(cx + dx)} ${f1(base - h)}Q${f1(cx + dx + w * 0.35)} ${f1(base - h * 0.4)} ${f1(cx + dx + w)} ${f1(base + 2)}Z`;
      })
      .join("");

    const innerBackWall =
      `M${cx - R + 1.6} ${ringY}` +
      `A${R - 1.6} ${RY - 0.6} 0 0 1 ${cx + R - 1.6} ${ringY}` +
      `V${f1(ringY + 5)}` +
      `A${R - 1.6} ${RY - 0.8} 0 0 0 ${cx - R + 1.6} ${f1(ringY + 5)}Z`;
    const hollowVoid =
      `M${cx - R + 2.4} ${f1(ringY + 2)}` +
      `A${R - 2.4} ${RY - 1.6} 0 0 1 ${cx + R - 2.4} ${f1(ringY + 2)}` +
      `A${R - 2.4} ${RY + 2} 0 0 1 ${cx - R + 2.4} ${f1(ringY + 2)}Z`;
    const backInnerRim = `M${cx - R + 1.5} ${ringY}A${R - 1.5} ${RY - 0.5} 0 0 1 ${cx + R - 1.5} ${ringY}`;

    const tipCenter: [number, number] = [cx, f1(yFront(0) - 24)];
    const tipMidL: [number, number] = [cx - 16, f1(yFront(-16) - 15.5)];
    const tipMidR: [number, number] = [cx + 16, f1(yFront(16) - 15.5)];
    const tipOutL: [number, number] = [cx - 27.5, f1(yFront(-27.5) - 9.5)];
    const tipOutR: [number, number] = [cx + 27.5, f1(yFront(27.5) - 9.5)];

    const valleyMidL: [number, number] = [cx - 22, f1(yFront(-22) - 0.4)];
    const valleyInL: [number, number] = [cx - 8.5, f1(yFront(-8.5) - 0.8)];
    const valleyInR: [number, number] = [cx + 8.5, f1(yFront(8.5) - 0.8)];
    const valleyMidR: [number, number] = [cx + 22, f1(yFront(22) - 0.4)];

    const crownBody =
      `M${cx - R} ${ky}` +
      `L${tipOutL[0]} ${tipOutL[1]}` +
      `Q${cx - 24} ${f1(valleyMidL[1] - 1.5)} ${valleyMidL[0]} ${valleyMidL[1]}` +
      `Q${cx - 18.5} ${f1(tipMidL[1] + 7)} ${tipMidL[0]} ${tipMidL[1]}` +
      `Q${cx - 12} ${f1(valleyInL[1] - 3)} ${valleyInL[0]} ${valleyInL[1]}` +
      `Q${cx - 4.2} ${f1(tipCenter[1] + 10)} ${tipCenter[0]} ${tipCenter[1]}` +
      `Q${cx + 4.2} ${f1(tipCenter[1] + 10)} ${valleyInR[0]} ${valleyInR[1]}` +
      `Q${cx + 12} ${f1(valleyInR[1] - 3)} ${tipMidR[0]} ${tipMidR[1]}` +
      `Q${cx + 18.5} ${f1(tipMidR[1] + 7)} ${valleyMidR[0]} ${valleyMidR[1]}` +
      `Q${cx + 24} ${f1(valleyMidR[1] - 1.5)} ${tipOutR[0]} ${tipOutR[1]}` +
      `L${cx + R} ${ky}` +
      `A${R} ${RY} 0 0 1 ${cx - R} ${ky}Z`;

    const spireRidges =
      `M${tipCenter[0]} ${tipCenter[1] + 2}V${f1(yFront(0) + 1)}` +
      `M${tipMidL[0]} ${tipMidL[1] + 2}L${cx - 15} ${f1(yFront(-16) + 1)}` +
      `M${tipMidR[0]} ${tipMidR[1] + 2}L${cx + 15} ${f1(yFront(16) + 1)}`;

    const bandTopMold = `M${cx - R + 1} ${f1(ringY + 2.2)}A${R - 1} ${RY} 0 0 0 ${cx + R - 1} ${f1(ringY + 2.2)}`;
    const bandMidMold = `M${cx - R + 1} ${f1(ky - 4.2)}A${R - 1} ${RY - 0.5} 0 0 0 ${cx + R - 1} ${f1(ky - 4.2)}`;
    const bandLowMold = `M${cx - R + 1} ${f1(ky - 1.3)}A${R - 1} ${RY - 0.5} 0 0 0 ${cx + R - 1} ${f1(ky - 1.3)}`;

    const gemCy = f1(ky + 3.2);
    const centerGem = `M${cx} ${f1(gemCy - 4.1)}L${cx + 3.3} ${gemCy}L${cx} ${f1(gemCy + 4.1)}L${cx - 3.3} ${gemCy}Z`;
    const sideGems = [-15.5, 15.5]
      .map((dx) => {
        const gy = f1(ky + 0.1 + Math.sqrt(1 - (dx / R) ** 2) * 3.2);
        return circle(cx + dx, gy, 2.5);
      })
      .join("");
    const gemGlints =
      circle(cx - 0.9, f1(gemCy - 1.1), 0.85) +
      circle(cx - 16.2, f1(ky + 2), 0.7) +
      circle(cx + 14.8, f1(ky + 2), 0.7);

    const crownFinials =
      star4(tipCenter[0], tipCenter[1] - 3.2, tiny ? 4.5 : 3.8, 0.28) +
      circle(tipMidL[0], tipMidL[1] - 2, tiny ? 2.2 : 1.8) +
      circle(tipMidR[0], tipMidR[1] - 2, tiny ? 2.2 : 1.8) +
      circle(tipOutL[0], tipOutL[1] - 1.6, tiny ? 1.8 : 1.4) +
      circle(tipOutR[0], tipOutR[1] - 1.6, tiny ? 1.8 : 1.4);

    const voidMotes =
      circle(cx - 10, ringY - 0.4, 0.75) +
      circle(cx + 9, ringY - 1.2, 0.65) +
      circle(cx + 1, ringY - 3, 0.6);

    const crownHaloRays = tiny ? "" : rays(cx, ky - 11, 14, 20, 32, 13);

    const crownLayer =
      // Small luminous halo of pale gold strokes around the hovering crown (no muddy olive scribble).
      (tiny
        ? p.glow(cx, ky - 11, 34, 0.88, p.light)
        : p.scumble(cx, ky - 11, 25, 16, { color: p.light, pressure: 0.3, angle: 6 }) +
          p.scumble(cx, ky - 11, 14, 9, { color: HOT, pressure: 0.28, angle: -10 }) +
          p.line(crownHaloRays, {
            color: p.light,
            weight: large ? 0.85 : 1.05,
            opacity: 0.56,
            taper: "end",
          })) +
      p.pencil(backSpires, { color: GOLD_SHADE, pressure: 0.86, angle: 86 }) +
      p.line(backSpires, { color: VOID, weight: tiny ? 2 : 0.95, pressed: false }) +
      p.pencil(innerBackWall, { color: GOLD_SHADE, pressure: 0.85, angle: FLAT }) +
      p.dark(hollowVoid, VOID) +
      (tiny ? "" : p.stars(voidMotes)) +
      p.line(backInnerRim, { color: GOLD_DEEP, weight: tiny ? 2.2 : 1.5 }) +
      p.line(crownBody, { color: VOID, weight: tiny ? 5 : 3.2, pressed: false }) +
      // Burnished gold crown: bright yellow gold base, deep ochre curved flanks, pale cream center burnish.
      p.pencil(crownBody, { color: p.accent, pressure: 1, angle: 86 }) +
      (tiny
        ? p.line(bandTopMold, { color: p.light, weight: 1.8, opacity: 0.9 })
        : p.pencil(crownBody, {
            color: GOLD_DEEP,
            pressure: 0.82,
            angle: 82,
            fade: (x) => Math.min(1, Math.max(0, (Math.abs(x - cx) - 10) / 18)),
          }) +
          p.pencil(crownBody, {
            color: p.light,
            pressure: 0.96,
            angle: 88,
            fade: (x) => Math.max(0, 1 - Math.abs(x - cx) / 15),
          }) +
          p.pencil(crownBody, {
            color: HOT,
            pressure: 0.8,
            angle: 88,
            fade: { at: [cx, ky - 14], r: 12, hold: 0.15 },
          }) +
          p.line(spireRidges, { color: HOT, weight: 0.85, opacity: 0.9, taper: "end" }) +
          p.line(bandTopMold, { color: p.light, weight: 0.95, opacity: 0.88, pressed: false }) +
          p.line(bandMidMold, { color: GOLD_DEEP, weight: 0.95, pressed: false }) +
          p.line(bandLowMold, { color: GOLD_DEEP, weight: 0.65, dash: "1.4 1.6" })) +
      p.pencil(centerGem + sideGems, { color: RUBY, pressure: 1 }) +
      p.line(centerGem + sideGems, {
        color: RUBY_DARK,
        weight: tiny ? 1.4 : 0.9,
        pressed: false,
      }) +
      (tiny ? "" : p.pencil(gemGlints, { color: "#FFFFFF", pressure: 1 })) +
      p.line(crownBody, { weight: tiny ? 2 : 1.2, restate: true }) +
      p.pencil(crownFinials, { color: p.light, pressure: 1 }) +
      p.line(crownFinials, { color: VOID, weight: tiny ? 1.2 : 0.65, pressed: false });

    return (
      // Soft atmospheric indigo scumble separating the dark throne monolith from the midnight sky.
      p.scumble(cx, 74, 34, 26, { color: "#362F74", pressure: 0.25, angle: -64 }) +
      p.stars(
        starField([
          [16, 40, 1.2],
          [144, 38, 1.3],
          [22, 82, 2.2],
          [138, 80, 2.1],
          [14, 118, 1.0],
          [146, 116, 1.1],
        ]),
      ) +
      dais +
      throneBack +
      absentSitter +
      seatLayer +
      armsLayer +
      crownLayer
    );
  },
  // The crown rests on the cushion here, in the hall's one shaft of light, so the gold and its
  // gems are the largest warm thing in the window.
  reference: (k) => {
    const cx = 80;
    const [vx, vw] = [k.view.x, k.view.w];
    const stone = k.tone(k.local.slate);
    const wood = k.tone(k.local.wood);
    const gold = k.tone(k.local.gold);
    const velvet = k.tone(k.local.crimson);
    const cold = k.mix(stone.lit, k.suit.haze, 0.4);
    const stoneFace = (from: readonly [number, number], to: readonly [number, number]) =>
      k.lin(from, to, [
        [0, cold],
        [0.38, k.mix(cold, stone.mid, 0.6)],
        [0.7, stone.mid],
        [1, stone.shadow],
      ]);

    const niche = "M8 178V72C8 30 46 8 80 2C114 8 152 30 152 72V178Z";
    const colL = `M${vx} 0H-13V186H${vx}Z`;
    const colR = `M173 0H${vx + vw}V186H173Z`;
    const floor = `M${vx} 182H${vx + vw}V240H${vx}Z`;
    const tread = "M2 168H158L168 180H-8Z";
    const riser = "M-8 180H168V188H-8Z";
    const runner = "M70 168H90L91.5 180H68.5Z";
    const runnerFall = "M68.5 180H91.5V188H68.5Z";
    const back = "M38 152V72C38 48 58 36 80 26C102 36 122 48 122 72V152Z";
    const panel = "M52 150V77C52 62 66 54 80 47C94 54 108 62 108 77V150Z";
    const pierL = "M24 170V62L31 44L38 62V170Z";
    const pierR = "M122 170V62L129 44L136 62V170Z";
    const collars = "M22.5 62H39.5V66.5H22.5ZM120.5 62H137.5V66.5H120.5Z";
    const seatDeck = "M36 154L44 141H116L124 154Z";
    const cushion =
      "M34 152C34 137 52 130.5 80 130.5C108 130.5 126 137 126 152C126 163 106 166.5 80 166.5C54 166.5 34 163 34 152Z";
    const seatFront = "M34 166H126V171.5H34Z";
    const rail = "M34 165.6H126V168.6H34Z";
    const armTopL = "M12 131H36L42 116H23Z";
    const armTopR = "M148 131H124L118 116H137Z";
    const armFrontL = "M12 131H36V171.5H12Z";
    const armFrontR = "M124 131H148V171.5H124Z";

    // The crown, standing on the cushion.
    const [ky, R, RY, bandH] = [144, 25, 7, 10];
    const ringY = ky - bandH;
    const yFront = (dx: number) => ringY + Math.sqrt(Math.max(0, 1 - (dx / R) ** 2)) * RY;
    const tip = (dx: number, h: number) => [f1(cx + dx), f1(yFront(dx) - h)] as const;
    const [tC, tML, tMR, tOL, tOR] = [
      tip(0, 22),
      tip(-14, 14),
      tip(14, 14),
      tip(-24, 8.6),
      tip(24, 8.6),
    ];
    const [vML, vIL, vIR, vMR] = [tip(-19.5, 0.4), tip(-7.5, 0.8), tip(7.5, 0.8), tip(19.5, 0.4)];
    const crown =
      `M${cx - R} ${ky}L${tOL[0]} ${tOL[1]}Q${cx - 21} ${f1(vML[1] - 1.5)} ${vML[0]} ${vML[1]}` +
      `Q${cx - 16.2} ${f1(tML[1] + 6)} ${tML[0]} ${tML[1]}Q${cx - 10.5} ${f1(vIL[1] - 3)} ${vIL[0]} ${vIL[1]}` +
      `Q${cx - 3.7} ${f1(tC[1] + 9)} ${tC[0]} ${tC[1]}Q${cx + 3.7} ${f1(tC[1] + 9)} ${vIR[0]} ${vIR[1]}` +
      `Q${cx + 10.5} ${f1(vIR[1] - 3)} ${tMR[0]} ${tMR[1]}Q${cx + 16.2} ${f1(tMR[1] + 6)} ${vMR[0]} ${vMR[1]}` +
      `Q${cx + 21} ${f1(vMR[1] - 1.5)} ${tOR[0]} ${tOR[1]}L${cx + R} ${ky}A${R} ${RY} 0 0 1 ${cx - R} ${ky}Z`;
    const backSpires = [-12.5, 0, 12.5]
      .map((dx, i) => {
        const base = ringY - Math.sqrt(1 - (dx / R) ** 2) * RY;
        const [h, w] = i === 1 ? [11.5, 4.4] : [8.5, 3.8];
        return `M${f1(cx + dx - w)} ${f1(base + 3)}Q${f1(cx + dx - w * 0.35)} ${f1(base - h * 0.4)} ${f1(cx + dx)} ${f1(base - h)}Q${f1(cx + dx + w * 0.35)} ${f1(base - h * 0.4)} ${f1(cx + dx + w)} ${f1(base + 3)}Z`;
      })
      .join("");
    const hollow = `M${cx - R + 1.5} ${ringY}a${R - 1.5} ${RY - 0.6} 0 1 0 ${2 * R - 3} 0a${R - 1.5} ${RY - 0.6} 0 1 0 ${3 - 2 * R} 0Z`;
    const bandMold = `M${cx - R + 0.8} ${ky - 3.4}A${R - 0.8} ${RY} 0 0 0 ${cx + R - 0.8} ${ky - 3.4}`;
    const bandTop = `M${cx - R + 2} ${f1(ringY + 1.6)}A${R - 2} ${RY} 0 0 0 ${cx - 2} ${f1(ringY + RY + 1.4)}`;
    const ruby = `M${cx} ${ky - 1.2}L${cx + 3.7} ${ky + 3.4}L${cx} ${ky + 8}L${cx - 3.7} ${ky + 3.4}Z`;
    const emerald = circle(cx - 14.5, ky + 1.7, 3);
    const sapphire = circle(cx + 14.5, ky + 1.7, 3);
    const gem = (d: string, at: readonly [number, number], core: string, edge: string) =>
      k.fill(
        d,
        k.rad(
          at,
          4.6,
          [
            [0, k.mix(core, "#FFFFFF", 0.45)],
            [0.45, core],
            [1, edge],
          ],
          [at[0] - 1.2, at[1] - 1.4],
        ),
      );

    const picture =
      k.sky({
        horizon: 150,
        lift: 0.36,
        glow: { at: [cx - 26, 40], r: 96, color: k.suit.bright, strength: 0.4 },
      }) +
      // The hall: a dark recess behind the throne, and a column at each side.
      k.soft(k.fill(niche, k.suit.deep, 0.5), 6) +
      k.fill(
        colL,
        k.lin(
          [vx, 0],
          [-13, 0],
          [
            [0, stone.deep],
            [0.7, stone.shadow],
            [1, stone.mid],
          ],
        ),
      ) +
      k.fill(
        colR,
        k.lin(
          [173, 0],
          [vx + vw, 0],
          [
            [0, k.mix(stone.mid, cold, 0.35)],
            [0.4, stone.shadow],
            [1, stone.deep],
          ],
        ),
      ) +
      // Courses of masonry up the columns.
      k.line(
        [22, 50, 76, 104, 130, 158]
          .map((y, i) => `M${vx} ${y + (i % 2) * 3}H-13M173 ${y + 9 - (i % 2) * 4}H${vx + vw}`)
          .join(""),
        stone.deep,
        1.8,
        0.85,
      ) +
      // Flagstones and one step of dais, a crimson runner down the middle.
      k.fill(
        floor,
        k.lin(
          [0, 182],
          [0, 240],
          [
            [0, stone.shadow],
            [1, stone.deep],
          ],
        ),
      ) +
      // Flagstone joints running to the throne, and the shaft's light pooled at its foot.
      k.line(
        [-150, -70, 10, 150, 230, 310]
          .map((x) => `M${x} 240L${f1(80 + (x - 80) * 0.36)} 188`)
          .join(""),
        stone.deep,
        1.6,
        0.8,
      ) +
      `<ellipse cx="${cx - 6}" cy="198" rx="78" ry="13" fill="${k.rad([cx - 6, 198], 78, [
        [0, cold, 0.55],
        [1, cold, 0],
      ])}"/>` +
      k.fill(
        tread,
        k.lin(
          [0, 0],
          [160, 0],
          [
            [0, cold],
            [0.5, k.mix(cold, stone.mid, 0.5)],
            [1, stone.mid],
          ],
        ),
      ) +
      k.fill(riser, stone.shadow) +
      k.fill(runner, velvet.mid) +
      k.fill(
        runnerFall,
        k.lin(
          [0, 180],
          [0, 230],
          [
            [0, velvet.shadow],
            [1, velvet.deep],
          ],
        ),
      ) +
      k.soft(
        `<ellipse cx="${cx + 4}" cy="172" rx="66" ry="4.5" fill="${stone.deep}" opacity="0.8"/>`,
        2,
      ) +
      // The throne: dark stone, a carved wooden panel set in its back.
      k.fill(back, stoneFace([40, 28], [124, 156])) +
      k.fill(
        panel,
        k.lin(
          [52, 47],
          [108, 150],
          [
            [0, wood.lit],
            [0.3, wood.mid],
            [1, wood.shadow],
          ],
        ),
      ) +
      // A bevel round the panel, lit on the left.
      k.line("M53.5 148V77C53.5 63 67 55.5 80 49", k.mix(wood.lit, wood.glint, 0.4), 1.8, 0.85) +
      k.line("M106.5 148V77C106.5 63 93 55.5 80 49", wood.deep, 1.8, 0.8) +
      k.clip(
        panel,
        k.soft(
          `<ellipse cx="${cx + 2}" cy="130" rx="34" ry="24" fill="${wood.deep}" opacity="0.9"/>`,
          4,
        ),
      ) +
      k.line("M39.8 150V72C39.8 50 58 38.4 80 28.4", k.mix(cold, "#FFFFFF", 0.45), 2.6) +
      k.fill(
        pierL,
        k.lin(
          [24, 0],
          [38, 0],
          [
            [0, k.mix(cold, "#FFFFFF", 0.25)],
            [0.3, cold],
            [1, stone.mid],
          ],
        ),
      ) +
      k.fill(
        pierR,
        k.lin(
          [122, 0],
          [136, 0],
          [
            [0, k.mix(cold, stone.mid, 0.5)],
            [0.35, stone.mid],
            [1, stone.shadow],
          ],
        ),
      ) +
      k.fill(
        collars,
        k.lin(
          [22, 0],
          [138, 0],
          [
            [0, gold.mid],
            [0.12, k.mix(gold.mid, gold.shadow, 0.6)],
            [1, gold.shadow],
          ],
        ),
      ) +
      // The one shaft of light, falling from the upper left onto the seat.
      `<path d="M-30 0H60L128 160H38Z" style="mix-blend-mode:screen" fill="${k.lin(
        [24, 84.8],
        [66, 65.2],
        [
          [0, k.light, 0],
          [0.3, k.light, 0.56],
          [0.7, k.light, 0.56],
          [1, k.light, 0],
        ],
      )}"/>` +
      // Seat, cushion and crown.
      k.fill(seatDeck, wood.shadow) +
      k.fill(
        cushion,
        k.rad(
          [cx, 150],
          50,
          [
            [0, velvet.glint],
            [0.3, velvet.lit],
            [0.75, velvet.mid],
            [1, velvet.shadow],
          ],
          [cx - 14, 139],
        ),
      ) +
      k.clip(
        cushion,
        k.soft(
          `<ellipse cx="${cx + 3}" cy="${ky + 6}" rx="29" ry="6.5" fill="${velvet.deep}" opacity="0.9"/>`,
          1.6,
        ) +
          // The cushion's underside turns from the light.
          k.soft(k.fill("M30 158C50 165 110 165 130 158V172H30Z", velvet.deep, 0.85), 1.4),
      ) +
      k.glow(cx, ky - 12, 34, k.local.flame, 0.46) +
      k.fill(backSpires, gold.shadow) +
      k.fill(
        hollow,
        k.lin(
          [cx - R, 0],
          [cx + R, 0],
          [
            [0, gold.deep],
            [0.6, gold.shadow],
            [1, gold.mid],
          ],
        ),
      ) +
      k.fill(
        crown,
        k.lin(
          [cx - R, 0],
          [cx + R, 0],
          [
            [0, gold.lit],
            [0.2, gold.glint],
            [0.5, gold.lit],
            [0.78, gold.mid],
            [1, gold.shadow],
          ],
        ),
      ) +
      k.line(bandMold, gold.shadow, 1.5, 0.85) +
      k.line(bandTop, "#FFF9DC", 1.3, 0.9) +
      gem(ruby, [cx, ky + 3.4], k.local.berry, k.local.wine) +
      gem(
        emerald,
        [cx - 14.5, ky + 1.7],
        k.mix(k.local.water, k.local.leaf, 0.5),
        k.mix(k.local.deepWater, k.local.leaf, 0.3),
      ) +
      gem(sapphire, [cx + 14.5, ky + 1.7], k.local.azure, k.local.indigo) +
      // Arms and seat front, nearest to us.
      k.fill(armTopL, k.mix(cold, "#FFFFFF", 0.3)) +
      k.fill(armTopR, k.mix(cold, stone.mid, 0.4)) +
      k.fill(
        armFrontL,
        k.lin(
          [12, 131],
          [36, 170],
          [
            [0, k.mix(cold, stone.mid, 0.6)],
            [1, stone.shadow],
          ],
        ),
      ) +
      k.line("M13 133V168", cold, 1.6, 0.8) +
      k.line("M125 133V168", k.mix(cold, stone.mid, 0.5), 1.4, 0.7) +
      k.fill(
        armFrontR,
        k.lin(
          [124, 131],
          [148, 170],
          [
            [0, stone.mid],
            [1, stone.shadow],
          ],
        ),
      ) +
      k.line("M12 131.6H36M124 131.6H148", gold.mid, 2) +
      k.fill(
        seatFront,
        k.lin(
          [34, 166],
          [126, 171.5],
          [
            [0, wood.mid],
            [1, wood.shadow],
          ],
        ),
      ) +
      k.fill(
        rail,
        k.lin(
          [34, 0],
          [126, 0],
          [
            [0, gold.mid],
            [0.25, gold.lit],
            [0.5, gold.mid],
            [1, gold.shadow],
          ],
        ),
      );

    return {
      picture,
      salience:
        k.focus(cx, 134, 36, 30) +
        k.mark(back + pierL + pierR, 0.45, 1) +
        k.mark(armTopL + armTopR + armFrontL + armFrontR + seatFront, 0.45, 1) +
        k.mark(cushion, 0.7, 1),
      direction:
        k.dir(colL + colR, 3) +
        k.clip(floor, k.rays(cx, 150, 240, 240, 0.8)) +
        k.dir(tread + riser, 2) +
        k.dir(back, 88) +
        k.dir(pierL + pierR, 90) +
        k.dir(armFrontL + armFrontR, 90) +
        k.dir(seatFront, 2) +
        k.dir(cushion, 4) +
        k.dir(crown, 86),
      crisp: k.mark(crown) + k.mark(ruby + emerald + sapphire) + k.mark(back) + k.mark(cushion),
      specks:
        k.fill(
          circle(tC[0], tC[1] - 1.2, 1.5) +
            circle(tML[0], tML[1] - 1, 1.2) +
            circle(tMR[0], tMR[1] - 1, 1.2),
          gold.glint,
        ) +
        // The sharpest glint in the picture: one facet of the ruby.
        k.fill(circle(cx - 1.1, ky + 1.9, 1.2), "#FFF1F3") +
        k.fill(circle(31, 43.5, 2) + circle(129, 43.5, 1.8), gold.lit) +
        // Motes of dust in the shaft.
        k.fill(
          circle(34, 44, 1.2) + circle(52, 84, 1.3) + circle(22, 22, 1.2) + circle(66, 112, 1.2),
          k.mix(k.light, k.suit.haze, 0.35),
        ),
    };
  },
};
