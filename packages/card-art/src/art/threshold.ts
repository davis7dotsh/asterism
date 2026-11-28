import { circle, polar, star4, starField } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const NIGHT = "#0B0910";
const f1 = (v: number) => Math.round(v * 10) / 10;

/** Threshold: a door left ajar, a key still in its lock, light spilling through the gap across the steps. Play one more card. */
export const threshold: ArtPiece = {
  focus: [38, 212],
  draw: (p) => {
    const cx = 80;
    const sy = 96;
    const rOut = 53;
    const rIn = 39;
    const sillY = 191;

    const stoneDark = p.mix(p.body, NIGHT, 0.38);
    const doorMid = p.mix(p.body, p.accent, 0.56);
    const doorShade = p.mix(p.body, NIGHT, 0.36);

    // --- Outer masonry arch with integrated impost shoulders & plinth feet ---
    const outerContour =
      `M24.5 ${sillY}V185.5H27V97H24.5V92.5H27V${sy}A${rOut} ${rOut} 0 0 1 ${cx + rOut} ${sy}` +
      `V92.5H135.5V97H133V185.5H135.5V${sillY}`;
    const innerLine = `M${cx - rIn} ${sillY}V${sy}A${rIn} ${rIn} 0 0 1 ${cx + rIn} ${sy}V${sillY}`;
    const archMass = `${outerContour}H${cx + rIn}V${sy}A${rIn} ${rIn} 0 0 0 ${cx - rIn} ${sy}V${sillY}Z`;
    const opening = `${innerLine}Z`;

    // Shading zones: stone strokes run loosely down the piers and step around each voussoir sector.
    const leftPierZone = `M23 93H42V${sillY}H23Z`;
    const rightPierZone = `M118 93H137V${sillY}H118Z`;
    const leftLowerArch = `M25 66H56V97H25Z`;
    const leftUpperArch = `M42 40H80V74H42Z`;
    const rightUpperArch = `M80 40H118V74H80Z`;
    const rightLowerArch = `M104 66H135V97H104Z`;

    const voussoirs = [-54, -27, 27, 54]
      .map((a) => {
        const [x0, y0] = polar(cx, sy, rIn, a);
        const [x1, y1] = polar(cx, sy, rOut, a);
        return `M${x0} ${y0}L${x1} ${y1}`;
      })
      .join("");
    const stoneCourses =
      `M27 92.5H41M27 97H41M119 92.5H133M119 97H133` +
      `M27 185.5H41M119 185.5H133` +
      `M27 128H41M27 162H41` +
      `M119 136H133M119 164H133`;
    const stoneGlints = `M42 100V186M41 96A39 39 0 0 1 73 58`;

    // --- Sculpted carved keystone crowning the arch ---
    const keyStone = "M72.5 34.5H87.5L89.5 38.5L85.2 59.5H74.8L70.5 38.5Z";
    const keyStoneTop = "M72.5 34.5H87.5L89.5 38.5H70.5Z";
    const keyStoneSoffit = "M74.8 59.5H85.2L84.2 62.5H75.8Z";
    const keyStonePanel = "M74.8 40.8H85.2L82.8 56H77.2Z";
    const keyStoneMark = star4(80, 48.2, 3.6, 0.28);

    // --- Recessed stone reveal (left jamb wall & upper arch soffit ONLY; floor sill stays open) ---
    const revealWall =
      `M41 ${sillY}V${sy}A${rIn} ${rIn} 0 0 1 ${cx + rIn} ${sy}V96` +
      `L112 79C106 68.5 94 63.5 81 63.5C62 63.5 48 76 48 99V184Z`;
    const revealJoints = `M41 128L48 129.5M41 162L48 160M41 96L48 99`;
    const revealInnerRim = `M48 184V99C48 76 62 63.5 81 63.5`;
    const revealFloorEdge = `M41 ${sillY}L48 184`;

    // World beyond shape: extends down to sillY=191 so light flows unbroken onto the steps.
    const beyondClip = `M41 ${sillY}L48 184V99C48 76 62 63.5 81 63.5C94 63.5 106 68.5 112 79V${sillY}Z`;

    // --- Beyond the doorway ---
    const vpX = 66.5;
    const horizonY = 152;
    const starX = 66;
    const starY = 88;

    const beyondGround = `M44 ${horizonY}H96V${sillY + 2}H44Z`;
    const horizonLine = `M46 ${horizonY}H63.5M70 ${horizonY}H90`;

    const pathOutline = `M45.5 ${sillY}L63.5 ${horizonY}H70L93 ${sillY}Z`;
    const pathCurbs = `M45.5 ${sillY}L63.5 ${horizonY}M93 ${sillY}L70 ${horizonY}`;
    const stairTs = [0.22, 0.45, 0.67, 0.85];
    let stairRisers = "";
    let stairEdges = "";
    for (const t of stairTs) {
      const y = f1(sillY - (sillY - horizonY) * t);
      const xl = f1(45.5 + (63.5 - 45.5) * t);
      const xr = f1(93 + (70 - 93) * t);
      const rh = f1(2.2 * (1 - t * 0.55));
      stairRisers += `M${xl} ${y}H${xr}V${f1(y + rh)}H${xl}Z`;
      stairEdges += `M${xl} ${y}H${xr}`;
    }

    const starOuter = star4(starX, starY, 12, 0.2);
    const starCore = star4(starX, starY, 5.5, 0.3);
    const starRays =
      `M${starX - 11} ${starY - 11}L${starX - 5} ${starY - 5}` +
      `M${starX + 11} ${starY - 11}L${starX + 5} ${starY - 5}` +
      `M${starX - 11} ${starY + 11}L${starX - 5} ${starY + 5}` +
      `M${starX + 11} ${starY + 11}L${starX + 5} ${starY + 5}`;

    // --- Open door leaf (hinged on right jamb x=119, swung inward) ---
    const doorFace = `M119 ${sy}C119 76 109.5 66.5 99.5 68.5C94.8 69.5 92 74.5 91 81V180L119 ${sillY}Z`;
    const doorEdge = `M91 81L86 82.5V179L91 180Z`;
    const doorTopEdge =
      `M86 82.5C87 75.5 90.2 69.2 96 67C100.5 65.5 105.5 66.6 109 70.2` +
      `C105.2 68.4 102 68 99.5 68.5C94.8 69.5 92 74.5 91 81Z`;
    const doorPanel = `M114.5 99C114.5 84.5 107.5 76.5 100.5 78C97.5 78.8 96 82 95.5 86V173.5L114.5 181.5Z`;
    const doorPlanks = `M104 71V183M111.5 76V187`;

    const hingeKnuckles = `M117.2 103H120.8V113.5H117.2Z` + `M117.2 167.5H120.8V178H117.2Z`;
    const hingeStraps =
      `M118.2 105.5L103 103.8L100.5 106.6L103 109.6L118.2 111Z` +
      `M118.2 170L103 166L100.5 168.8L103 172L118.2 175.5Z`;
    const hingeRivets =
      circle(113, 108, 0.9) +
      circle(106.2, 107, 0.9) +
      circle(113, 172.2, 0.9) +
      circle(106.2, 170, 0.9);

    const lockPlate = `M93.5 123L101.2 124.5V140.5L93.5 138.5Z`;
    const keyhole = circle(97.2, 131.5, 1.5) + `M96.4 132.3L95.8 136.1H98.6L98 132.3Z`;

    // --- Key seated in the lock ---
    const keyShaft = `M97 131.7L82 132`;
    const keyCollars = `M86.2 129.3L86.1 134.7M83.8 129.3L83.7 134.7`;
    const keyStop = `M92.6 129.9L92.5 133.9`;
    const keyBowOuter =
      `M82.2 131C81.5 126.7 79.1 124.3 76.1 124.3C72.8 124.3 70.3 127.5 70.2 132.1` +
      `C70.1 136.7 72.7 139.9 76 139.9C79.1 139.9 81.5 137.5 82.2 133.2Z`;
    const keyHoleInner =
      `M79.4 132.1C79.1 129.5 77.8 127.8 76.1 127.8C74.2 127.8 72.8 129.6 72.8 132.1` +
      `C72.8 134.6 74.2 136.4 76.1 136.4C77.8 136.4 79.1 134.7 79.4 132.1Z`;
    const keyFinial = `M70.2 131.6L67.6 132.1L70.2 132.7`;
    const keyHighlight = `M80.4 128.7C79 126.3 76.8 125.7 74.5 126.5`;

    // --- Three clean foreground steps stepping toward the viewer ---
    const step1Tread = `M18 ${sillY}H142L146 198H14Z`;
    const step1Riser = "M14 198H146V201.5H14Z";
    const step2Tread = "M12 201.5H148L153 208.5H7Z";
    const step2Riser = "M7 208.5H153V212H7Z";
    const step3Tread = "M5 212H155L161 219H-1Z";
    const step3Riser = "M-1 219H161V225H-1Z";
    const allTreads = step1Tread + step2Tread + step3Tread;
    const stepTopEdge = `M18 ${sillY}H41M96.5 ${sillY}H142`;
    const stepMidEdge = "M12 201.5H148";
    const stepNearEdge = "M5 212H155";
    const sillLightEdge = `M41 ${sillY}H96.5`;

    // --- Light spilling out asymmetrically across the steps ---
    const spillTread1 = `M41 ${sillY}H96.5L99.5 198H33.5Z`;
    const spillTread2 = "M30.5 201.5H101.5L104.5 208.5H23.5Z";
    const spillTread3 = "M20.5 212H105L108 219H14Z";
    const spillTreads = spillTread1 + spillTread2 + spillTread3;
    // Pale strokes fanning outward from the open doorway across the floor, lifting off unevenly so dark step edges breathe through.
    const spillFanCore = `M52 ${sillY}L32 217M63 ${sillY}L53 218.5M74 ${sillY}L75 218`;
    const spillFanMid = `M44 ${sillY}L25 210.5M58 ${sillY}L46 212M69 ${sillY}L66 213.5M83 ${sillY}L91 211`;
    const spillFanShort = `M48 ${sillY}L37 203.5M61 ${sillY}L56 205.5M77 ${sillY}L81 205M89 ${sillY}L96 203`;

    // --- Cast shadow wedge anchored at the door's bottom corner ---
    const doorShadowSill = `M91 180L119 ${sillY}H96.5Z`;
    const doorShadowWedge =
      `M96.5 ${sillY}H119L132 208.5L104.5 208.5Z` + `M105 212H134L138 219H108Z`;

    return (
      // Quiet night sky with soft suit scumble and hand-placed stars flanking the arch.
      p.scumble(20, 44, 18, 22, { color: p.accent, pressure: 0.14, angle: -24 }) +
      p.scumble(140, 44, 18, 22, { color: p.accent, pressure: 0.14, angle: 24 }) +
      p.stars(
        starField([
          [16, 30, 1.3],
          [144, 28, 1.4],
          [12, 118, 1],
          [148, 108, 1.1],
          [20, 66, 2.2],
          [140, 64, 2],
          [14, 166, 1.1],
          [146, 162, 1.1],
        ]),
      ) +
      // Base dark paper inside the doorway opening: keeps depth behind the key and around the jambs.
      p.dark(opening, NIGHT) +
      // --- World beyond the doorway: light radiates from the star & low horizon, fading to bare paper ---
      p.pencil(beyondClip, {
        color: p.body,
        pressure: 0.36,
        angle: -28,
        fade: { at: [starX, 114], r: 72, hold: 0.2 },
      }) +
      // Warm horizon light rising gently from the threshold without tangling behind the key.
      p.pencil(beyondClip, {
        color: p.accent,
        pressure: 0.56,
        angle: 3,
        fade: { from: [66, horizonY + 12], to: [66, 106] },
      }) +
      p.scumble(vpX, horizonY - 8, 17, 13, { color: p.light, pressure: 0.34, angle: 2 }) +
      // Calm dark ground plane below the horizon.
      p.pencil(beyondGround, { color: p.body, pressure: 0.78, angle: 2, within: beyondClip }) +
      p.f(horizonLine) +
      // Receding stone stair lit toward the sill and deepening toward the horizon.
      p.pencil(pathOutline, { color: p.accent, pressure: 0.54, angle: 2, within: beyondClip }) +
      p.pencil(pathOutline, {
        color: p.light,
        pressure: 0.72,
        angle: -3,
        within: beyondClip,
        fade: { from: [68, sillY], to: [67, horizonY + 4] },
      }) +
      (p.tiny
        ? ""
        : p.pencil(stairRisers, { color: NIGHT, pressure: 0.52, angle: 1, within: beyondClip })) +
      p.f(stairEdges) +
      p.m(pathCurbs) +
      // Single guiding star — luminous halo radiating outward and fading to bare paper at the jambs.
      p.scumble(starX, starY, 22, 22, { color: p.accent, pressure: 0.38, angle: -34 }) +
      p.glow(starX, starY, p.tiny ? 26 : 21, p.tiny ? 0.76 : 0.64, p.light) +
      (p.tiny
        ? ""
        : p.line(starRays, { color: p.light, weight: "f", opacity: 0.88, taper: "start" })) +
      p.pencil(starOuter, { color: p.light, pressure: 1, angle: -42 }) +
      p.pencil(starCore, { color: p.ink, pressure: 1, angle: 44 }) +
      // Cast door shadow crossing the right side of the sill.
      p.pencil(doorShadowSill, { color: NIGHT, pressure: 0.86, angle: 10, within: beyondClip }) +
      // --- Recessed stone reveal ---
      p.dark(revealWall, NIGHT) +
      p.pencil(revealWall, { color: p.body, pressure: 0.34, angle: 87 }) +
      p.f(revealJoints) +
      p.lf(revealInnerRim) +
      p.f(revealFloorEdge) +
      // --- Open door leaf: strokes along the vertical planks, warm light catching the inner edge ---
      p.dark(doorFace, NIGHT) +
      p.pencil(doorFace, {
        color: doorMid,
        pressure: 0.58,
        angle: 88,
        over: {
          color: doorShade,
          pressure: 0.55,
          angle: 83,
          fade: { from: [119, 130], to: [94, 130] },
        },
      }) +
      p.pencil(doorFace, {
        color: p.accent,
        pressure: 0.56,
        angle: 88,
        fade: { from: [91, 130], to: [115, 130] },
      }) +
      (p.tiny ? "" : p.line(doorPlanks, { color: doorShade, weight: "f", opacity: 0.55 })) +
      p.pencil(doorPanel, { color: p.body, pressure: 0.58, angle: 88, within: doorFace }) +
      p.f(doorPanel) +
      p.pencil(doorEdge, { color: p.light, pressure: 0.94, angle: 89 }) +
      p.pencil(doorTopEdge, { color: p.light, pressure: 0.86, angle: -18 }) +
      p.m(doorFace) +
      p.m(doorEdge) +
      p.f(doorTopEdge) +
      // Wrought-iron strap hinges & lockplate.
      p.dark(hingeKnuckles + hingeStraps, NIGHT) +
      p.pencil(hingeStraps, { color: p.accent, pressure: 0.28, angle: 6 }) +
      p.m(hingeKnuckles + hingeStraps) +
      p.lfill(hingeRivets, 0.9) +
      p.dark(lockPlate, NIGHT) +
      p.pencil(lockPlate, { color: p.accent, pressure: 0.28, angle: 88 }) +
      p.m(lockPlate) +
      p.dark(keyhole, NIGHT) +
      p.f(keyhole) +
      // --- Foreground steps & fanning light spill (the focal light) ---
      p.dark("M-14 218H174V246H-14Z", NIGHT) +
      p.dark(allTreads, NIGHT) +
      p.pencil(allTreads, {
        color: p.accent,
        pressure: 0.22,
        angle: 2,
        over: { color: p.body, pressure: 0.34, angle: 7 },
      }) +
      p.dark(step1Riser + step2Riser + step3Riser, NIGHT) +
      // Soft suit warmth across the lit treads, fading toward the viewer.
      p.pencil(spillTreads, {
        color: p.accent,
        pressure: 0.62,
        angle: 2,
        fade: { from: [66, sillY], to: [66, 223] },
      }) +
      p.pencil(spillTreads, {
        color: p.light,
        pressure: 0.52,
        angle: -3,
        fade: { from: [66, sillY], to: [66, 214] },
      }) +
      // Pale strokes fanning outward from the doorway across the steps, brightest at the sill & lifting off unevenly.
      (p.tiny
        ? p.pencil(spillTread1, { color: p.light, pressure: 0.92 }) +
          p.pencil(spillTread2, { color: p.light, pressure: 0.62 })
        : p.line(spillFanCore, {
            color: p.light,
            weight: p.size === "medium" ? 2.8 : 2.3,
            opacity: 0.84,
            taper: "end",
          }) +
          p.line(spillFanMid, {
            color: p.light,
            weight: p.size === "medium" ? 2.0 : 1.6,
            opacity: 0.56,
            taper: "end",
          }) +
          p.line(spillFanShort, {
            color: p.ink,
            weight: p.size === "medium" ? 1.8 : 1.4,
            opacity: 0.52,
            taper: "end",
          })) +
      // Clean dark cast shadow wedge from the open door leaf.
      p.pencil(doorShadowWedge, { color: NIGHT, pressure: 0.86, angle: 60 }) +
      p.f(stepTopEdge + stepMidEdge) +
      p.lf(sillLightEdge) +
      p.m(stepNearEdge) +
      // --- Stone archway frame: looser jamb strokes & voussoirs shaded around the arch ---
      p.dark(archMass, NIGHT) +
      p.pencil(leftPierZone, {
        color: stoneDark,
        pressure: 0.52,
        angle: 86,
        within: archMass,
        over: {
          color: p.accent,
          pressure: 0.16,
          angle: 4,
          fade: { from: [41, 140], to: [27, 140] },
        },
      }) +
      p.pencil(rightPierZone, {
        color: stoneDark,
        pressure: 0.52,
        angle: 86,
        within: archMass,
        over: {
          color: p.accent,
          pressure: 0.16,
          angle: -4,
          fade: { from: [119, 140], to: [133, 140] },
        },
      }) +
      p.pencil(leftLowerArch, {
        color: stoneDark,
        pressure: 0.62,
        angle: -66,
        within: archMass,
        over: { color: p.accent, pressure: 0.2, angle: -56, fade: { at: [66, 88], r: 44 } },
      }) +
      p.pencil(leftUpperArch, {
        color: stoneDark,
        pressure: 0.62,
        angle: -22,
        within: archMass,
        over: { color: p.accent, pressure: 0.2, angle: -14, fade: { at: [66, 88], r: 46 } },
      }) +
      p.pencil(rightUpperArch, {
        color: stoneDark,
        pressure: 0.62,
        angle: 22,
        within: archMass,
        over: { color: p.accent, pressure: 0.18, angle: 14, fade: { at: [66, 88], r: 46 } },
      }) +
      p.pencil(rightLowerArch, {
        color: stoneDark,
        pressure: 0.62,
        angle: 66,
        within: archMass,
        over: { color: p.accent, pressure: 0.18, angle: 56, fade: { at: [66, 88], r: 44 } },
      }) +
      // Second darker shadow pencil tucked along the arch's inner rim.
      p.pencil(archMass, {
        color: NIGHT,
        pressure: 0.52,
        angle: -45,
        fade: { rim: 5 },
      }) +
      p.lf(stoneGlints) +
      p.f(voussoirs + stoneCourses) +
      p.k(outerContour) +
      p.m(innerLine) +
      // --- Sculpted carved keystone ---
      p.pencil(keyStoneSoffit, { color: NIGHT, pressure: 0.76, angle: 3 }) +
      p.dark(keyStone, NIGHT) +
      p.pencil(keyStone, {
        color: p.accent,
        pressure: 0.28,
        angle: 88,
        over: { color: p.body, pressure: 0.45, angle: 3 },
      }) +
      p.pencil(keyStoneTop, { color: p.light, pressure: 0.36, angle: 2 }) +
      p.f(keyStonePanel) +
      p.lfill(keyStoneMark, 0.94) +
      p.l("M74.8 59.5H85.2") +
      p.k(keyStone) +
      // --- Key in the lock ---
      p.line(keyShaft + keyBowOuter, {
        color: NIGHT,
        weight: p.tiny ? 4.8 : 3.4,
        pressed: false,
      }) +
      p.pencil(keyBowOuter, {
        color: p.accent,
        pressure: 0.92,
        angle: -40,
        over: { color: p.light, pressure: 0.48, angle: 18 },
      }) +
      p.dark(keyHoleInner, NIGHT) +
      p.line(keyShaft, { color: p.light, weight: p.tiny ? 3.2 : 2.1 }) +
      p.m(keyBowOuter) +
      p.f(keyHoleInner + keyCollars + keyStop + keyFinial) +
      p.lf(keyHighlight)
    );
  },
  reference: (k) => {
    const cx = 80;
    const sy = 96;
    const rOut = 53;
    const rIn = 39;
    const sillY = 191;
    const [vx, vw] = [k.view.x, k.view.w];
    const xEnd = vx + vw;

    const stone = k.tone(k.local.stone);
    const slate = k.tone(k.local.slate);
    const oak = k.tone(k.local.wood);
    const darkOak = k.tone(k.local.darkWood);
    const iron = k.tone(k.local.iron);
    const brass = k.tone(k.local.brass);
    const gold = k.tone(k.local.gold);
    const warmSpill = k.local.flame;
    const warmCore = k.local.flameCore;
    const warmEdge = k.local.flameEdge;

    // Archway masonry geometry matching draw().
    const outerContour =
      `M24.5 ${sillY}V185.5H27V97H24.5V92.5H27V${sy}A${rOut} ${rOut} 0 0 1 ${cx + rOut} ${sy}` +
      `V92.5H135.5V97H133V185.5H135.5V${sillY}`;
    const innerLine = `M${cx - rIn} ${sillY}V${sy}A${rIn} ${rIn} 0 0 1 ${cx + rIn} ${sy}V${sillY}`;
    const archMass = `${outerContour}H${cx + rIn}V${sy}A${rIn} ${rIn} 0 0 0 ${cx - rIn} ${sy}V${sillY}Z`;
    const opening = `${innerLine}Z`;

    const keyStone = "M72.5 34.5H87.5L89.5 38.5L85.2 59.5H74.8L70.5 38.5Z";
    const keyStoneTop = "M72.5 34.5H87.5L89.5 38.5H70.5Z";
    const keyStoneSoffit = "M74.8 59.5H85.2L84.2 62.5H75.8Z";

    const revealWall =
      `M41 ${sillY}V${sy}A${rIn} ${rIn} 0 0 1 ${cx + rIn} ${sy}V96` +
      `L112 79C106 68.5 94 63.5 81 63.5C62 63.5 48 76 48 99V184Z`;
    const beyondClip = `M41 ${sillY}L48 184V99C48 76 62 63.5 81 63.5C94 63.5 106 68.5 112 79V${sillY}Z`;

    // Door leaf swung inward on right jamb.
    const doorFace = `M119 ${sy}C119 76 109.5 66.5 99.5 68.5C94.8 69.5 92 74.5 91 81V180L119 ${sillY}Z`;
    const doorEdge = `M91 81L86 82.5V179L91 180Z`;
    const doorTopEdge =
      `M86 82.5C87 75.5 90.2 69.2 96 67C100.5 65.5 105.5 66.6 109 70.2` +
      `C105.2 68.4 102 68 99.5 68.5C94.8 69.5 92 74.5 91 81Z`;
    const doorPanel = `M114.5 99C114.5 84.5 107.5 76.5 100.5 78C97.5 78.8 96 82 95.5 86V173.5L114.5 181.5Z`;

    const hingeKnuckles = `M117.2 103H120.8V113.5H117.2Z` + `M117.2 167.5H120.8V178H117.2Z`;
    const hingeStraps =
      `M118.2 105.5L103 103.8L100.5 106.6L103 109.6L118.2 111Z` +
      `M118.2 170L103 166L100.5 168.8L103 172L118.2 175.5Z`;
    const lockPlate = `M93.5 123L101.2 124.5V140.5L93.5 138.5Z`;

    // Brass key seated in the lock: slightly bolder for crisp mat-size read against the glowing gap.
    const keyShaft = `M97.5 131.7L81.5 132`;
    const keyBowOuter =
      `M82.4 130.6C81.6 125.9 79 123.3 75.7 123.3C72.1 123.3 69.4 126.9 69.3 132.1` +
      `C69.2 137.3 72 140.9 75.6 140.9C79 140.9 81.6 138.3 82.4 133.6Z`;
    const keyHoleInner =
      `M79.1 132.1C78.8 129.6 77.5 128 75.8 128C74.1 128 72.8 129.7 72.8 132.1` +
      `C72.8 134.5 74.1 136.2 75.8 136.2C77.5 136.2 78.8 134.6 79.1 132.1Z`;
    const keyBowRing = `${keyBowOuter} ${keyHoleInner}`;

    // Full-bleed stone steps stepping forward toward the viewer.
    const step1Tread = `M${vx} ${sillY}H${xEnd}V198.5H${vx}Z`;
    const step1Riser = `M${vx} 198.5H${xEnd}V202.5H${vx}Z`;
    const step2Tread = `M${vx} 202.5H${xEnd}V210.5H${vx}Z`;
    const step2Riser = `M${vx} 210.5H${xEnd}V214.5H${vx}Z`;
    const step3Tread = `M${vx} 214.5H${xEnd}V224H${vx}Z`;
    const step3Riser = `M${vx} 224H${xEnd}V240H${vx}Z`;
    const stepsZone = `M${vx} ${sillY}H${xEnd}V240H${vx}Z`;

    // Light spill fanning asymmetrically out of the open gap across the steps.
    const spillTread1 = `M40 ${sillY}H96L101 198.5H28Z`;
    const spillTread2 = `M25 202.5H103L109 210.5H15Z`;
    const spillTread3 = `M12 214.5H111L117 224H4Z`;
    const doorShadowWedge =
      `M96 ${sillY}H132L144 202.5H102Z` +
      `M102 202.5H146L158 214.5H108Z` +
      `M108 214.5H160L174 240H114Z`;

    // Subtle stone course / voussoir variation patches inside the arch.
    const leftPier = `M24 93H42V${sillY}H24Z`;
    const rightPier = `M118 93H136V${sillY}H118Z`;
    const archCurveZone = `M24 34H136V96H24Z`;
    let stoneBlocks = "";
    const pierYs = [97, 114, 130, 148, 166, 182];
    for (let i = 0; i < pierYs.length - 1; i++) {
      const y0 = pierYs[i]!;
      const h = pierYs[i + 1]! - y0 - 1.5;
      const tL = i % 2 === 0 ? stone.lit : slate.shadow;
      const tR = i % 2 === 0 ? slate.shadow : stone.mid;
      stoneBlocks += `<rect x="27.5" y="${y0 + 0.8}" width="13" height="${h}" rx="1.2" fill="${tL}" opacity="0.28"/>`;
      stoneBlocks += `<rect x="119.5" y="${y0 + 0.8}" width="13" height="${h}" rx="1.2" fill="${tR}" opacity="0.28"/>`;
    }
    const voussoirDegs = [-82, -58, -34, -12, 12, 34, 58, 82];
    let voussoirSectors = "";
    for (let i = 0; i < voussoirDegs.length - 1; i++) {
      const a0 = voussoirDegs[i]!;
      const a1 = voussoirDegs[i + 1]!;
      const [ix0, iy0] = polar(cx, sy, rIn, a0);
      const [ox0, oy0] = polar(cx, sy, rOut, a0);
      const [ox1, oy1] = polar(cx, sy, rOut, a1);
      const [ix1, iy1] = polar(cx, sy, rIn, a1);
      const shade = i % 2 === 0 ? stone.lit : slate.deep;
      voussoirSectors += `<path d="M${ix0} ${iy0}L${ox0} ${oy0}L${ox1} ${oy1}L${ix1} ${iy1}Z" fill="${shade}" opacity="${i % 2 === 0 ? 0.2 : 0.28}"/>`;
    }

    const starDots = starField([
      [14, 34, 1.5],
      [146, 32, 1.6],
      [-14, 62, 1.5],
      [174, 58, 1.5],
      [16, 86, 1.8],
      [146, 82, 1.7],
      [-10, 128, 1.4],
      [172, 124, 1.4],
      [12, 162, 1.4],
      [150, 158, 1.4],
    ]);

    const picture =
      // 1. Suit night sky with subtle light halo around the stone archway.
      k.sky({
        horizon: 178,
        lift: 0.42,
        glow: { at: [72, 146], r: 108, color: k.suit.bright, strength: 0.46 },
      }) +
      // Soft atmospheric mist behind the arch so the grey-stone silhouette reads off the sky.
      k.soft(`<ellipse cx="80" cy="118" rx="76" ry="74" fill="${k.suit.mid}" opacity="0.34"/>`, 8) +
      // 2. Warm golden light pouring from beyond the ajar door.
      k.fill(opening, k.suit.deep) +
      k.clip(
        beyondClip,
        k.fill(
          beyondClip,
          k.rad(
            [68, 150],
            96,
            [
              [0, "#FFFDF2"],
              [0.24, warmCore],
              [0.54, warmSpill],
              [0.82, warmEdge],
              [1, k.mix(k.local.rust, k.suit.dark, 0.45)],
            ],
            [66, 158],
          ),
        ) +
          // Subtle receding lit stone steps inside the warm doorway.
          k.fill(
            `M44 ${sillY}L62 154H72L94 ${sillY}Z`,
            k.lin(
              [68, sillY],
              [68, 152],
              [
                [0, "#FFFDF5", 0.9],
                [0.55, warmCore, 0.55],
                [1, warmSpill, 0.15],
              ],
            ),
          ) +
          k.soft(k.fill(`M44 152H96V158H44Z`, warmEdge, 0.28), 2) +
          // Soft guiding light glint high in the golden doorway.
          k.glow(66, 94, 24, "#FFFDF4", 0.72) +
          k.fill(star4(66, 94, 7.5, 0.24), "#FFFFFF", 0.92),
      ) +
      // 3. Recessed stone jamb/soffit catching warm golden bounce light on its inner face.
      k.fill(
        revealWall,
        k.lin(
          [48, 140],
          [40, 140],
          [
            [0, k.mix(warmSpill, stone.lit, 0.48)],
            [0.55, stone.mid],
            [1, slate.deep],
          ],
        ),
      ) +
      k.clip(
        revealWall,
        k.soft(
          `<ellipse cx="52" cy="148" rx="14" ry="42" fill="${warmSpill}" opacity="0.52"/>`,
          3.5,
        ),
      ) +
      // 4. Heavy oak door swung inward: warm brown oak, dark shadow near hinges, golden light on inner edge.
      k.fill(
        doorFace,
        k.lin(
          [91, 130],
          [119, 130],
          [
            [0, oak.lit],
            [0.45, oak.mid],
            [1, darkOak.deep],
          ],
        ),
      ) +
      k.clip(
        doorFace,
        k.fill(
          doorPanel,
          k.lin(
            [95, 130],
            [115, 130],
            [
              [0, darkOak.mid],
              [1, darkOak.deep],
            ],
          ),
          0.62,
        ) +
          k.line("M103 71V184M111 76V188", darkOak.deep, 1.3, 0.55) +
          k.line("M96 84V174", oak.glint, 1.2, 0.45) +
          // Warm golden light grazing the door leaf next to the gap.
          k.fill(
            "M89 72H101V186H89Z",
            k.lin(
              [90, 130],
              [101, 130],
              [
                [0, warmSpill, 0.55],
                [1, warmSpill, 0],
              ],
            ),
          ),
      ) +
      // Door's thick inner edge catching direct blazing gold light.
      k.fill(
        doorEdge,
        k.lin(
          [86, 130],
          [91, 130],
          [
            [0, warmCore],
            [0.55, k.mix(warmSpill, oak.lit, 0.4)],
            [1, oak.mid],
          ],
        ),
      ) +
      k.fill(doorTopEdge, k.mix(warmCore, oak.lit, 0.45)) +
      // Wrought-iron hinges & lockplate.
      k.fill(hingeKnuckles + hingeStraps, iron.deep) +
      k.line("M118 106L102 105M118 170.5L102 167", iron.lit, 1.1, 0.65) +
      k.fill(lockPlate, iron.deep) +
      k.line("M94.2 124V138", brass.lit, 1.1, 0.6) +
      // 5. Foreground stone steps with dramatic fanning golden light spill and door shadow wedge.
      k.fill(
        step1Tread,
        k.lin(
          [0, sillY],
          [0, 198.5],
          [
            [0, stone.mid],
            [1, slate.shadow],
          ],
        ),
      ) +
      k.fill(step1Riser, slate.deep) +
      k.fill(
        step2Tread,
        k.lin(
          [0, 202.5],
          [0, 210.5],
          [
            [0, stone.mid],
            [1, slate.shadow],
          ],
        ),
      ) +
      k.fill(step2Riser, k.suit.deep) +
      k.fill(
        step3Tread,
        k.lin(
          [0, 214.5],
          [0, 224],
          [
            [0, slate.mid],
            [1, slate.deep],
          ],
        ),
      ) +
      k.fill(step3Riser, k.suit.deep) +
      // Fanning warm golden light across all three treads, brightest right at the sill.
      k.clip(
        step1Tread + step2Tread + step3Tread,
        k.fill(
          spillTread1,
          k.lin(
            [68, sillY],
            [68, 199],
            [
              [0, "#FFFDF0"],
              [0.5, warmCore],
              [1, warmSpill],
            ],
          ),
          0.95,
        ) +
          k.fill(
            spillTread2,
            k.lin(
              [64, 202.5],
              [64, 211],
              [
                [0, warmCore],
                [0.65, warmSpill],
                [1, warmEdge],
              ],
            ),
            0.84,
          ) +
          k.fill(
            spillTread3,
            k.lin(
              [60, 214.5],
              [60, 224],
              [
                [0, warmSpill],
                [1, warmEdge],
              ],
            ),
            0.62,
          ) +
          k.soft(
            `<ellipse cx="66" cy="${sillY + 4}" rx="42" ry="12" fill="${warmCore}" opacity="0.55"/>`,
            4,
          ),
      ) +
      // Dark cast shadow wedge from the open door across the right steps.
      k.soft(k.fill(doorShadowWedge, k.suit.deep, 0.85), 1.6) +
      // 6. Stone archway masonry: cool grey stone picking up the suit hue, warm inner bounce along the opening.
      k.fill(
        archMass,
        k.lin(
          [24, 60],
          [136, 180],
          [
            [0, stone.lit],
            [0.45, stone.mid],
            [1, slate.shadow],
          ],
        ),
      ) +
      k.clip(
        archMass,
        stoneBlocks +
          voussoirSectors +
          // Dark outer bevel and warm golden rim bounce along the inner arch opening.
          k.soft(k.line(outerContour, slate.deep, 5, 0.72), 1.6) +
          k.soft(k.line(innerLine, warmSpill, 7, 0.62), 2.2) +
          k.line(innerLine, warmCore, 1.5, 0.75) +
          // Impost shoulders & plinth moldings.
          k.line("M24 95H42M118 95H136M24 186H42M118 186H136", stone.glint, 1.6, 0.55) +
          k.line("M24 97.5H42M118 97.5H136", slate.deep, 1.5, 0.65),
      ) +
      // Sculpted keystone crowning the arch: harmonized with the grey stone masonry.
      k.fill(keyStoneSoffit, slate.shadow) +
      k.fill(
        keyStone,
        k.lin(
          [71, 35],
          [89, 60],
          [
            [0, stone.lit],
            [0.55, stone.mid],
            [1, slate.shadow],
          ],
        ),
      ) +
      k.fill(keyStoneTop, stone.glint, 0.55) +
      k.line("M74.5 59.5H85.5", warmSpill, 1.4, 0.78) +
      // Tight warm light glow spilling around the lower doorway & sill.
      k.glow(68, 178, 42, warmSpill, 0.36) +
      // 7. Brass key seated in the lock: dark bronze underside for contrast against the glowing doorway + gold glint.
      k.soft(k.line(keyShaft, darkOak.deep, 5.2, 0.65), 0.7) +
      `<path d="${keyBowRing}" fill="${darkOak.deep}" fill-rule="evenodd" stroke="${darkOak.deep}" stroke-width="2.2" opacity="0.72"/>` +
      k.line(keyShaft, brass.shadow, 3.2) +
      k.line("M97 131L82 131.2", gold.glint, 1.5) +
      `<path d="${keyBowRing}" fill="${k.shaded(brass, [72, 124], [79, 140])}" fill-rule="evenodd"/>` +
      k.line("M80.5 127.8C78.8 124.8 75.6 124 72.8 125.6", "#FFF8D8", 1.5, 0.95);

    return {
      picture,
      salience:
        k.focus(76, 134, 34, 48) +
        k.focus(68, 198, 42, 22, 0.85) +
        k.mark(archMass, 0.55, 2) +
        k.mark(keyStone, 0.72, 2) +
        k.mark(doorFace, 0.7, 2) +
        k.mark(keyBowOuter, 1, 3) +
        k.mark(keyShaft, 1, 2.5),
      direction:
        k.around(cx, sy, 60, 60) +
        // Override the doorway interior so the golden light rises softly instead of swirling in concentric rings.
        k.dir(opening, 88, 0.45) +
        k.dir(leftPier, 88) +
        k.dir(rightPier, 88) +
        k.dir(archCurveZone, 0, 0.1) +
        k.dir(doorFace, 88) +
        k.dir(doorEdge, 89) +
        k.dir(stepsZone, 2) +
        k.dir(keyStone, 88),
      crisp:
        k.mark(doorEdge) +
        k.mark(keyBowOuter, 1, 0.8) +
        k.mark(keyShaft, 1, 1.2) +
        k.mark(keyStone, 0.8) +
        k.mark(innerLine, 0.7, 0.8),
      specks: k.fill(starDots, k.light),
    };
  },
};
