import { starField, type Pt } from "../pen.ts";
import type { ArtPiece } from "./types.ts";

const NIGHT = "#07060C";
const f1 = (v: number) => Math.round(v * 10) / 10;

// Perspective wooden floor from threshold y=86 down to bottom bleed y=244.
const floorY = 86;
const floorFull = `M-44 ${floorY}H204V244H-44Z`;
const floorDraw = `M-12 ${floorY}H172V244H-12Z`;

// Perspective floorboards fanning cleanly from high vanishing point (80, 18) across full bleed.
const vpX = 80;
const vpY = 18;
const plankEdgesX = [-120, -76, -34, 6, 44, 80, 116, 154, 194, 238, 282];
const projectX = (bx: number, y: number) => f1(vpX + ((bx - vpX) * (y - vpY)) / (244 - vpY));
const plankQuad = (bx0: number, bx1: number, y0 = floorY, y1 = 244) =>
  `M${projectX(bx0, y0)} ${y0}L${projectX(bx1, y0)} ${y0}L${projectX(bx1, y1)} ${y1}L${projectX(bx0, y1)} ${y1}Z`;
const plankCenter = (bx0: number, bx1: number): readonly [Pt, Pt] => {
  const m = (bx0 + bx1) / 2;
  return [
    [projectX(m, floorY), floorY],
    [projectX(m, 244), 244],
  ];
};
const plankSeamsFull = plankEdgesX
  .map((bx) => `M${projectX(bx, floorY)} ${floorY}L${projectX(bx, 244)} 244`)
  .join("");
const plankSeamsDraw = [-34, 6, 44, 80, 116, 154, 194]
  .map((bx) => `M${projectX(bx, floorY)} ${floorY}L${projectX(bx, 244)} 244`)
  .join("");

// Organic hand-poured line of white salt crossing the floorboards: undulating mounded thickness,
// pinched & heaped stretches, never a straight ruled bar!
const saltOuter =
  "M-46 144C-24 142 -4 143 16 140C38 136.8 54 139.2 76 136C96 133.2 114 135 136 131.6" +
  "C160 128 182 129.5 206 126.5V140.5" +
  "C182 142.8 162 141.4 138 145C116 148.2 98 147 78 149.8" +
  "C54 153 34 150.8 14 154C-8 157.2 -26 155.8 -46 158Z";
const saltCrest =
  "M-46 148.5C-22 146.5 0 147.2 22 144.2C44 141.4 58 143.4 80 140.4" +
  "C100 137.8 118 139.2 140 136C164 132.8 184 133.8 206 131V135.4" +
  "C182 138.2 162 137.4 140 140.6C118 143.8 100 142.6 80 145.4" +
  "C58 148.4 42 146.4 20 149.4C-2 152.2 -24 151.4 -46 153.4Z";
const saltRidgeLine =
  "M-46 151C-20 148.8 2 149.6 24 146.6C46 143.8 60 145.6 80 142.8C102 140 120 141.4 142 138.2C164 135 184 136 206 133.2";

// Something shadowy stopped abruptly on the far side of the salt line:
// a tall, lean, hooded & draped dark apparition looming forward from the dim doorway,
// with two gaunt shadowy arms/hands pressed flat against the invisible barrier right behind the salt!
const entityCloak =
  "M78 39C85 39 90 44.5 91 53.5C98 57.5 103 65 104 77C105 91 101 108 98 122" +
  "C94 127 88 129.5 79 130.5C70 131.5 63 129.5 59 124" +
  "C56 110 53 92 54 78C55 66 60 58 67 54C68 45 72 39 78 39Z";
const entityArmL =
  "M59 79C50 92 43 106 39 119C37 125 35 129.5 31 132.5C35.5 134 42.5 133.8 46.5 131" +
  "C49.5 128.5 51 124.5 54 117C57 109 60 99 63 90Z";
const entityArmR =
  "M99 77C107 89 113 103 117 115C119 121 121 125.5 126 127.8C121.5 129.8 114.5 130 110.5 127.5" +
  "C107.5 125.5 105.5 121 102.5 114C99.5 106 96.5 96 94.5 87Z";
const entityTrain =
  "M55 112C49 119 45 126 42 132.8C54 133 68 132.4 81 131.2C94 130 105 129.2 115 128.2C111 122 106 116 101 110Z";
const barrierShimmer = "M28 135.5C54 132.8 82 131.4 128 128.2";

// Small hand-thrown terracotta clay salt bowl on the near-right boards, heaped with white salt.
const bx = 115;
const by = 179;
const bowlBody =
  `M${bx - 19} ${by - 3}C${bx - 18.5} ${by + 11.2} ${bx - 10} ${by + 17.6} ${bx} ${by + 17.6}` +
  `C${bx + 10} ${by + 17.6} ${bx + 18.5} ${by + 11.2} ${bx + 19} ${by - 3}Z`;
const bowlRim = `M${bx - 19} ${by - 3}A19 6.6 0 1 0 ${bx + 19} ${by - 3}A19 6.6 0 1 0 ${bx - 19} ${by - 3}Z`;
const bowlInner = `M${bx - 15.6} ${by - 3}A15.6 5.0 0 1 0 ${bx + 15.6} ${by - 3}A15.6 5.0 0 1 0 ${bx - 15.6} ${by - 3}Z`;
const bowlSaltHeap =
  `M${bx - 14.8} ${by - 2.4}Q${bx - 7} ${by - 10.6} ${bx - 0.4} ${by - 11.6}Q${bx + 7} ${by - 10.4} ${bx + 14.8} ${by - 2.4}` +
  `A15.2 4.8 0 0 1 ${bx - 14.8} ${by - 2.4}Z`;
// Highlight strictly on the FRONT lip of the clay rim (below the white salt heap!).
const bowlFrontLipGlint = `M${bx - 17.2} ${by - 1.2}A18 6.0 0 0 0 ${bx + 6} ${by + 3.2}`;

// Curved woody briar thorn sprig resting organically on the near-left floorboards.
const thornStem = "M16 184C28 190 44 184 57 175C65 170 72 167 79 166";
const thornFork = "M43 183C51 186 58 191 68 193";
const thornSpikes =
  "M28 187Q25 180 21 176Q27 179 33 186Z" +
  "M46 181Q45 173 41 168Q48 172 51 178Z" +
  "M62 172Q63 165 61 160Q66 164 67 169Z" +
  "M37 186Q39 192 43 195Q41 189 42 184Z" +
  "M55 188Q58 194 62 197Q60 191 60 189Z";
const thornLeaves =
  "M21 185C16 179 10 179 6 183C11 188 17 189 21 185Z" +
  "M55 176C53 169 47 166 42 168C46 174 51 177 55 176Z" +
  "M75 167C78 161 84 160 88 163C84 168 79 169 75 167Z" +
  "M65 192C70 189 76 191 79 196C73 198 68 196 65 192Z";

/**
 * Saltline: a thick faintly glowing line of white salt poured across dark floorboards, with a clay
 * salt bowl and a sprig of thorn on the safe side, halting a shadowy presence on the far side.
 */
export const saltline: ArtPiece = {
  focus: [24, 206],
  draw: (p) => {
    const woodDeep = p.mix(p.body, NIGHT, 0.52);
    const bowlDark = p.mix(p.body, NIGHT, 0.35);

    const floorLayer =
      p.dark(floorDraw, woodDeep) +
      p.pencil(floorDraw, {
        color: p.body,
        pressure: 0.56,
        angle: 88,
        fade: { from: [80, 142], to: [80, 232] },
      }) +
      p.line(plankSeamsDraw, {
        color: NIGHT,
        weight: p.tiny ? 2.0 : 1.4,
        opacity: 0.78,
        pressed: false,
      });

    const mistLayer =
      p.scumble(80, 78, 52, 42, { color: p.accent, pressure: 0.48, angle: -18 }) +
      p.glow(80, 80, p.tiny ? 50 : 44, 0.62, p.light);

    const entityAll = entityCloak + entityArmL + entityArmR + entityTrain;
    const shadowLayer =
      p.dark(entityAll, NIGHT) +
      p.pencil(entityAll, {
        color: p.mix(p.body, NIGHT, 0.74),
        pressure: 0.85,
        angle: 88,
      }) +
      (p.tiny
        ? ""
        : p.line(entityCloak + entityArmL + entityArmR, {
            color: p.light,
            weight: 1.0,
            opacity: 0.42,
          }));

    const saltLayer =
      p.glow(80, 142, 46, 0.52, p.light) +
      p.dark(saltOuter, NIGHT) +
      p.pencil(saltOuter, {
        color: "#F8F6EE",
        pressure: 0.96,
        angle: -6,
        over: { color: p.light, pressure: 0.46, angle: 4 },
      }) +
      p.line(saltRidgeLine, {
        color: "#FFFFFF",
        weight: p.tiny ? 4.4 : 3.2,
        opacity: 0.96,
      }) +
      p.line(barrierShimmer, {
        color: p.light,
        weight: p.tiny ? 1.8 : 1.2,
        opacity: 0.72,
        taper: "both",
      });

    const thornLayer =
      p.line(thornStem + thornFork, { color: NIGHT, weight: p.tiny ? 4.2 : 3.2, pressed: false }) +
      p.line(thornStem + thornFork, { color: p.ink, weight: p.tiny ? 2.2 : 1.6 }) +
      p.pencil(thornSpikes, { color: p.ink, pressure: 0.92 }) +
      p.dark(thornLeaves, woodDeep) +
      p.pencil(thornLeaves, { color: p.accent, pressure: 0.82, angle: -18 }) +
      (p.tiny ? "" : p.f(thornLeaves));

    const bowlLayer =
      p.line(bowlBody, { color: NIGHT, weight: p.tiny ? 5.2 : 3.6, pressed: false }) +
      p.dark(bowlBody, bowlDark) +
      p.pencil(bowlBody, {
        color: p.accent,
        pressure: 0.76,
        angle: 4,
        fade: { from: [bx - 16, by], to: [bx + 18, by + 10] },
      }) +
      p.dark(bowlRim, bowlDark) +
      p.pencil(bowlRim, { color: p.light, pressure: 0.62, angle: 2 }) +
      p.pencil(bowlSaltHeap, { color: "#FFFFFF", pressure: 0.98, angle: -12 }) +
      p.k(bowlBody) +
      p.m(bowlRim);

    return mistLayer + floorLayer + shadowLayer + saltLayer + thornLayer + bowlLayer;
  },
  reference: (k) => {
    const wood = k.tone(k.local.darkWood);
    const warmWood = k.tone(k.local.wood);
    const salt = k.pale(k.local.salt);
    const clay = k.tone(k.local.copper);
    const clayDeep = k.tone(k.local.rust);
    const bark = k.tone(k.local.bark);
    const leaf = k.tone(k.local.sage);
    const saltGlow = k.mix("#FFFDF6", k.light, 0.34);

    // Individual floorboards with alternating warm/dark timber values so planks read unmistakably!
    const plankPalette = [
      [k.mix(wood.deep, k.suit.deep, 0.56), k.mix(wood.shadow, k.suit.dark, 0.3)],
      [k.mix(warmWood.shadow, k.suit.deep, 0.44), k.mix(wood.mid, k.suit.dark, 0.2)],
      [k.mix(wood.deep, k.suit.deep, 0.48), k.mix(wood.shadow, k.suit.dark, 0.24)],
      [k.mix(warmWood.shadow, k.suit.deep, 0.38), k.mix(warmWood.mid, k.suit.dark, 0.26)],
    ] as const;

    let planksPic = "";
    let planksDir = "";
    for (let i = 0; i < plankEdgesX.length - 1; i++) {
      const bx0 = plankEdgesX[i]!;
      const bx1 = plankEdgesX[i + 1]!;
      const q = plankQuad(bx0, bx1);
      const [farTone, nearTone] = plankPalette[i % plankPalette.length]!;
      planksPic += k.fill(
        q,
        k.lin(
          [0, floorY],
          [0, 240],
          [
            [0, farTone],
            [0.45, nearTone],
            [1, k.mix(farTone, "#06060A", 0.38)],
          ],
        ),
      );
      const [p0, p1] = plankCenter(bx0, bx1);
      planksDir += k.flow([p0, p1], 24, 0.8);
    }

    // Shadow apparition colours: smoky near-black steeped in the suit's deepest hue.
    const shadeCore = k.mix("#05050A", k.suit.deep, 0.36);
    const shadeEdge = k.mix("#0B0C15", k.suit.dark, 0.42);

    // Sparse, natural stray salt crystals near the bowl and poured ridge (NOT a uniform polka-dot row!).
    const saltGrains = starField([
      [26, 156, 1.0],
      [62, 152, 1.1],
      [94, 152, 1.0],
      [97, 174, 1.1],
      [101, 184, 1.0],
      [136, 166, 1.0],
      [148, 146, 1.1],
    ]);

    const picture =
      // 1. Dark timber doorway framing luminous eerie suit-coloured mist behind the halted shadow!
      k.sky({
        horizon: 96,
        lift: 0.42,
        patches: 9,
        glow: { at: [79, 80], r: 78, color: k.suit.bright, strength: 0.78 },
      }) +
      k.glow(79, 78, 56, k.suit.haze, 0.68) +
      // Dark interior walls flanking the dim glowing doorway threshold.
      k.soft(
        k.fill("M-44 0H24V90H-44ZM134 0H204V90H134Z", k.mix(k.suit.deep, "#07070B", 0.45), 0.9),
        5.5,
      ) +
      k.line("M24 0V88M134 0V88", wood.shadow, 3.2, 0.65) +
      // 2. Individual perspective wooden floorboards with dark seams and subtle edge bevels.
      planksPic +
      k.clip(
        floorFull,
        k.soft(
          `<ellipse cx="79" cy="108" rx="64" ry="24" fill="${k.suit.bright}" opacity="0.38"/>`,
          7,
        ) +
          // Warm-pale glow cast by the salt line onto the wooden planks beside it.
          k.soft(k.line(saltRidgeLine, k.mix(warmWood.lit, saltGlow, 0.44), 34, 0.56), 7.5) +
          k.line(plankSeamsFull, "#050508", 2.8, 0.9) +
          k.line(
            plankEdgesX
              .map(
                (bx) => `M${projectX(bx + 2.4, floorY)} ${floorY}L${projectX(bx + 2.4, 244)} 244`,
              )
              .join(""),
            warmWood.lit,
            1.1,
            0.3,
          ),
      ) +
      // 3. Tall, lean, cloaked shadowy presence stopped abruptly at the salt line!
      k.soft(k.fill(entityCloak + entityArmL + entityArmR + entityTrain, shadeEdge, 0.8), 3.4) +
      k.fill(
        entityCloak,
        k.rad(
          [78, 78],
          46,
          [
            [0, shadeCore],
            [0.74, shadeCore],
            [1, shadeEdge],
          ],
          [76, 66],
        ),
      ) +
      k.fill(entityArmL + entityArmR + entityTrain, shadeCore, 0.96) +
      // Faint upward curl of ghostly pale salt light striking the entity's halted hands & lower hem.
      k.clip(
        entityCloak + entityArmL + entityArmR + entityTrain,
        k.soft(k.line(barrierShimmer, saltGlow, 8, 0.56), 2.8),
      ) +
      k.soft(k.line(barrierShimmer, saltGlow, 4.5, 0.46), 2.4) +
      // 4. Organic hand-poured line of white salt glowing faintly across the dark floorboards!
      k.soft(k.line("M-46 155Q80 147 206 138", "#050509", 9, 0.72), 2.6) +
      k.glow(80, 142, 64, saltGlow, 0.34) +
      // Soft powdery salt dust scattered organically just outside the mounded ridge.
      k.soft(k.fill(saltOuter, salt.lit, 0.65), 2.2) +
      k.fill(
        saltOuter,
        k.lin(
          [76, 134],
          [82, 151],
          [
            [0, salt.lit],
            [0.34, "#FFFFFF"],
            [0.68, salt.lit],
            [1, salt.shadow],
          ],
        ),
      ) +
      k.fill(saltCrest, "#FFFFFF", 0.95) +
      // 5. Curved briar sprig of dark woody thorn on the near-left boards.
      k.soft(
        k.line("M18 187C30 193 46 187 59 178C67 173 74 170 81 169", "#050508", 5.5, 0.82),
        1.8,
      ) +
      k.fill(thornLeaves, k.shaded(leaf, [44, 162], [44, 196])) +
      k.taper(thornStem, [3.1, 2.5, 1.5], bark.mid) +
      k.taper(thornFork, [2.2, 1.7, 1.0], bark.shadow) +
      k.taper(thornStem, [1.2, 1.0, 0.6], bark.glint, 0.76) +
      k.fill(thornSpikes, bark.lit) +
      // 6. Small warm terracotta clay salt bowl heaped with white salt on the near-right boards.
      k.soft(
        `<ellipse cx="${bx + 4}" cy="${by + 16.5}" rx="23" ry="6.5" fill="#050509" opacity="0.9"/>`,
        2.6,
      ) +
      k.fill(
        bowlBody,
        k.lin(
          [bx - 19, by + 2],
          [bx + 19, by + 12],
          [
            [0, clay.lit],
            [0.34, clay.mid],
            [0.72, clayDeep.shadow],
            [1, clayDeep.deep],
          ],
        ),
      ) +
      k.clip(
        bowlBody,
        k.soft(
          `<ellipse cx="${bx - 8}" cy="${by + 2}" rx="12" ry="7" fill="${clay.glint}" opacity="0.46"/>`,
          2,
        ),
      ) +
      k.fill(bowlRim, k.shaded(clay, [bx - 16, by - 5], [bx + 16, by + 2])) +
      k.fill(bowlInner, clayDeep.deep) +
      k.fill(
        bowlSaltHeap,
        k.lin(
          [bx - 12, by - 11],
          [bx + 14, by + 2],
          [
            [0, "#FFFFFF"],
            [0.52, salt.glint],
            [1, salt.mid],
          ],
        ),
      ) +
      // Clean warm rim highlight strictly along the front terracotta lip.
      k.line(bowlFrontLipGlint, clay.glint, 1.4, 0.85);

    return {
      picture,
      salience:
        k.focus(80, 142, 72, 18, 0.92) +
        k.focus(bx, by + 2, 28, 22, 1) +
        k.focus(48, 180, 34, 20, 0.9) +
        k.focus(78, 86, 42, 46, 0.88) +
        k.mark(plankSeamsFull, 0.56, 1.4) +
        k.mark(bowlBody + bowlRim + bowlSaltHeap, 0.96, 2) +
        k.mark(thornSpikes + thornLeaves, 0.88, 2),
      direction:
        planksDir +
        k.flow(
          [
            [-44, 151],
            [80, 142],
            [204, 133],
          ],
          16,
        ) +
        k.dir(entityCloak, 88, 0.82) +
        k.flow(
          [
            [16, 184],
            [44, 183],
            [79, 166],
          ],
          10,
        ) +
        k.dir(bowlBody, 3) +
        k.dir(bowlSaltHeap, -12),
      // Keep crisp ONLY on hard objects (clay bowl & sharp thorns); let poured salt & shadow stay painterly!
      crisp:
        k.mark(bowlBody + bowlRim, 0.96) + k.mark(bowlSaltHeap, 0.86) + k.mark(thornSpikes, 0.88),
      specks: k.fill(saltGrains, "#FFFDF6"),
    };
  },
};
