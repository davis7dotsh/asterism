# @asterism/card-art

Card faces, card back, symbols and the art pieces, all as plain SVG strings, drawn to look like coloured pencil on dark paper. No DOM and no texture filters: the same card always renders the same string, in the browser and in the contact sheet.

## API

```ts
import {
  renderCard, // (def | null, { size, look, state, uid, width, painted }) => svg string
  cardLayers, // the same card as a fixed ground and the marks over it, for CardFace
  cardKey, // everything the drawing depends on, as one string: same key, same card
  cardDimensions, // (size, look, type) => { width, height } px; reserve it to avoid layout shift
  plaqueWidth, // deprecated: returns cardWidth unchanged (Great Works are ordinary cards now)
  DEFAULT_LOOK,
  LOOK_OPTIONS,
  type LookConfig,
  CARD_SIZES,
  CARD_WIDTHS,
  type CardSize,
  type CardState,
  renderSymbol,
  SYMBOL_NAMES, // reusable glyphs: suits, pips, sigil, ward, focus, spent, reversed, effect kinds
  renderArt,
  ART_IDS, // bare art on its sky, for galleries
  PALETTE,
  SUIT_COLORS,
  SUIT_SCHEMES,
  MAJOR_SCHEME,
  GREAT_WORK_SCHEME,
  schemeOf,
} from "@asterism/card-art";
import CardFace from "@asterism/card-art/CardFace.svelte";
```

```svelte
<CardFace card={getCard(slot.def)} size="tiny" state={slot} {look} />
<CardFace card={def} size="large" state={{ reversed: true, reversedView: "readable" }} />
```

- `card`: a `CardDef` from `@asterism/game`. `null`, `UNKNOWN_CARD` or `state.face === "down"` render the card back.
- `size`: `"tiny"` (no text; below about 100px wide), `"medium"` (the play-size face, 105 to 220px wide), `"large"` (inspect and hover, 250px and up). Size picks the level of detail, not just the scale; the defaults in `CARD_WIDTHS` are 72, 168 and 320. A medium card narrower than 130px (`COMPACT_BELOW`) is set for the mat: no tags, larger effect type, and the effect box takes the room.
- `state` (all optional; a game `Slot` fits as is): `face`, `reversed`, `reversedView` (`"table"` = rotated 180°, default; `"readable"` = upright with the table ports drawn on their reversed sides, reversed text active; every reversed card has a gold name and one small gilt coin in the art window), `spent`, `ward`, `sigils`, `highlight` (`"none" | "selectable" | "selected" | "dim"`), `focus`.
- `look`: partial `LookConfig`, merged over `DEFAULT_LOOK`:
  - `aspect`: `"classic"` (2:3, default; 200×300 layout units), `"tall"` (1:2), `"tarot"` (4:7), `"poker"` (~5:7; 200×275 layout units). Every height times every default width is a whole number of pixels, so ports on neighbouring cards line up exactly
  - `namePlacement`: `"top"` (default) or `"bottom"`
  - `suitStyle`: `"symbol"` (suit medallion top-left, pips top-right; default) or `"name"` (suit mark leads the name, pips trail it, art grows into the header)
  - `portStyle`: `"socket"` (bone half-disc on the edge, default) or `"beam"` (bone bar with a notch)
  - `pipStyle`: `"star"` (default) or `"orb"`
- `uid`: prefix for ids inside the SVG (patterns, clip paths). The Svelte wrapper passes `$props.id()`. Without it a deterministic id is derived from the inputs, which collides if the same card/state is inlined twice on one page. The pencil strokes are seeded from the card, never from `uid` or the state, so two copies of a card match and selecting a card does not move a single stroke.
- `painted`: a `PaintedResolver`, `(name, variant) => url | undefined`. With it, a card whose art has a painting (listed in `PAINTED`, `src/painted.ts`) shows the painted image in its art window; without it, or for a piece not painted yet, the card shows its drawn art, if `art: ART` is passed too (the app never does, so the drawings stay out of its bundle; `renderArt` needs it as well). `CardFace.svelte` passes one for Vite apps (`paintedUrl`, also exported from its module script); scripts use `paintedDataUris()` or `paintedFileUrls()` from `paint/urls.ts`. See "Painted art" below.

Every combination of look, size and state fits inside `cardDimensions`; nothing draws outside the box (highlights included), so toggling state never moves layout. Overlays (sigils, ward, focus, spent) stay upright on reversed cards and move to the flat corners of a table-reversed window. A spent card has burned down: the picture keeps its colour, banked a little, the rim is charred with a live ember line inside it, and an hourglass sits in the window. A dim card lies under an even, opaque night-blue veil. Suit, power, name and ports are drawn above both.

The default card is 2:3. At the default widths that is 72×108 (tiny), 168×252 (medium) and 320×480 (large), for every card type.

The effect box is as deep as its text needs, down to a least height per size, and the art window takes the rest. Type has a floor (`TYPE` in `src/render.ts`): effect text is never under 10px on a 105px card or 14px on a 250px one. Short effects are set larger. Conditions (`2nd+ on the path:`, `Ends a path of 3+:`, `Behind:`, `Leap 2+:`, `Reveal:`) are bold in the suit's deep tint on a stroke of its colour; `When destroyed:` is dried-blood red on every suit, because it fires when the card is lost.

## Type

Names and tags are Cormorant Garamond 700, effect text Faustina 520 with 750 for conditions, both bundled through `@fontsource-variable` (`src/fonts.css`, imported by `CardFace.svelte`). A page that inlines `renderCard` itself must load them too; scripts use `scripts/fonts.ts`. Lines are wrapped with the fonts' real advance widths (`src/metrics.ts`), so a card wraps the same whether or not the fonts have arrived. After changing a face or weight in `src/text.ts`, run `bun scripts/metrics.ts`.

## Cost

Drawing a card is a few milliseconds of stroke geometry, so it happens once. A card is two layers: the ground (frame, picture, parchment: about 24 KB at medium, the same in every state) and the marks (text, name, ports and everything a state changes: about 4 KB). Both are memoised by `cardKey`. `CardFace` compares keys first, so an update that changes nothing on a card costs about 0.01 ms and touches no DOM, and a state change swaps only the marks.

Each portrait piece declares a `focus` band (its essential vertical extent). Wide windows (tarot, poker) crop to that band and scale up towards filling the width instead of shrinking the whole portrait into the middle; the fit leaves headroom under the arch apex and, in poker, room for the tag ribbon that straddles the window's lower rim.

## Look

Everything is coloured pencil on dark toned paper: see "Coloured pencil" below. Each suit has its own palette and patterned ground (`SUIT_SCHEMES`): Ember oxide red with a spark lattice, Tide deep sea teal with scale arcs, Root moss with a leaf vine, Veil aubergine with crescents and stars. Majors are midnight with a gold star lattice and gold rims; Great Works are oxblood with gold rosettes. Gold is reserved for majors and Great Works, and is always three pencils (ochre, yellow, a pale burnish), never a metallic gradient. The card back is the only pale card: bone laid heavily over the paper, with an indigo harlequin, a thick indigo rim and a dark lozenge holding the seven-star asterism, so a face-down card never reads as a face on the mat. Effect text sits on parchment; condition keywords are bold in the suit's deep tint and never split across lines; `Reveal:` and `While face up` clauses start their own line. `#4DABF7` appears on cards only for selection and the focus token.

## Level of detail

- tiny: no text. Big suit medallion and pips, big ports, effect-kind icons on dark discs in the band below the art window (a third kind shares a pill with the first; the guard icon is the same shield as the ward badge), thick strokes; fine lines, hatching and background stars are dropped so the art reads as a silhouette. Pencil: the cheap version. Flat shapes, plain lines, one coarse lay of strokes on the ground, no paper tooth.
- medium: everything, laid out for reading small. Bold name, the largest effect text that fits, tags on a ribbon that straddles the art window's lower rim, no corner ornaments. The art window is half of a 2:3 card's height or a little more, and near square. Pencil: full stroke work at a coarser pitch, in whole units, with tone ramps in two passes and key lines drawn once. This is the size a game shows 30 to 45 of, at 100 to 190px wide.
- large: everything, finest linework, the art at its biggest. The frame has its inner line and corner stars. Pencil: the full treatment. Finer strokes, three-pass tone ramps, key lines restated, a second finer paper grain.

## Painted art

The picture in the art window is a gouache painting, pre-rendered by `paint/` from a full-colour `reference` each piece declares beside its `draw`, and stored as two WebP images per suit variant in `painted/` (`<artId>.<scheme>.webp` at 960px for large cards, `.sm.webp` at 480px for medium and tiny). The frame stays coloured pencil. [paint/README.md](paint/README.md) is the guide: how to write a reference, the colour rules, the hints, how to run the painter and what to look at.

```sh
vp run @asterism/card-art#paint            # paint every piece that has a reference, every suit
vp run @asterism/card-art#paint -- wick    # only matching pieces
vp run @asterism/card-art#sheet -- --painted   # the painted cards at 72, 107, 140, 250 and 420px
```

In the card the painting is placed by the same rule as the drawn art (safe zone fills the window, wide windows crop to the `focus` band), scaled up where it would not otherwise cover the window, and cut to a slightly wavering edge just inside the rim. The window is filled with the painting's toned ground first, so there is no flash and no layout shift while the image loads. The paper tooth is left out over the painting. A painted card's SVG is smaller than a drawn one (the art is one `<image>`), and is no longer self-contained unless the resolver returns data URIs.

## Contact sheet

```sh
vp run @asterism/card-art#sheet          # every card, every size, every state, look variants
vp run @asterism/card-art#sheet -- wick  # only cards whose id or artId contains "wick"
vp run @asterism/card-art#sheet -- --play  # only the play-size sheets (quick, for frame and type work)
vp run @asterism/card-art#sheet -- --pencil  # only pencil.png, the primitives swatch (quick, for work on the pen)
vp run @asterism/card-art#sheet -- --painted # only painted/: each painted card at its real sizes, and all of them at mat size
vp run @asterism/card-art#sheet -- --drawn   # any of the above with the drawn art instead of the paintings
bun scripts/proof.ts                         # every card in every state at 72, 105, 140, 250 and 420px; fails on overflow or movement
```

`SHEET_OUT=/some/dir` writes somewhere other than `out/`.

PNGs land in `packages/card-art/out/` (gitignored): `cards/<id>.png` (sizes and states), `looks/<id>.png` (LookConfig variants and a poker states row), `mats.png` (two 5×3 mats at real size on table cloths), `symbols.png`, `pencil.png` (one swatch per pencil primitive, at large and at play size), `art.png`, `strip.png` (each art piece at large, tiny and poker medium), `play/*.png` (the sizes really on screen: medium at 120, 150 and 190px, large at 420px, tiny at 72 to 108px and every look at 150px, each at device pixel ratio 1 and `@2x`, with stand-in cards at the text limits), and on a full run `all-medium.png` / `all-tiny.png`. Uses Playwright's Chromium (`bunx playwright install chromium` if missing). With a filter it also prints each matched card's SVG size per level of detail.

## Coloured pencil

One illustrator, one box of soft waxy pencils, dark toned paper. The look comes from five things, none of them a filter:

- **Strokes are geometry.** Fills, tone ramps, haloes and hatching are straight strokes generated in TypeScript (`src/pencil.ts`) from the path data and a seeded RNG, written out as a few stroked `<path>`s. The seed is the art id plus the path data, so the same shape always gets the same strokes on server and client.
- **Lines follow pressure.** Every pen line is the same path with its vertices nudged, short straight runs bowed a hair and long ones wavering off the rule and back. At large, lines of medium weight and up are ribbons whose width follows the pressure on the pencil: they swell and thin along their length, taper at open ends, skip here and there, and key outlines are restated beside themselves. At play size a key line is one stroke gone over with a broken, heavier pass.
- **Paper tooth is one small tile.** A 2-bit grain image (0.5 to 1.5 KB as a data URI, built once) in a `<pattern>`, laid by the renderer once over the frame and the art together, blended as soft light. That blend is what makes it behave like pressure: mid and dark tones (light pressure over dark paper) break up strongly, bright burnished colour only deepens a little and stays clean, and white and bare paper do not change. It is the one blended element on a card. Names, text, marks, ports and state overlays are drawn after it. Pieces never add grain of their own.
- **Large grounds are hatch tiles.** The card ground and the rims are `<pattern>`s of strokes (`layDef` in `src/paper.ts`), so a whole card of hatching costs one small tile.
- **Marks are laid in pencil too.** At medium and large, suit marks, pips, badges, effect icons, ports and the selection ring keep their exact shapes and colours but are filled with a pencilled paint of that colour (`inkDef`: the colour, solid, with short strokes of a slightly deeper tone), and badge rings are drawn by hand. Badge and port shapes stay exact, so ports on neighbouring cards meet.

There is no `feTurbulence`, no displacement and no blur anywhere, and no smooth gradient at medium or large (tiny cards, where no stroke survives, use a plain gradient for glows and tone ramps). Each card is a self-contained SVG string: nothing needs mounting on the page.

### The pen

A piece draws only through the `Pen` it is given (`src/pen.ts`), in a 160×240 box. Angles are degrees from horizontal with y down: `0` is `—`, `-58` is `/` (the default hand, `HAND_ANGLE`), `45` is `\`, `88` is nearly vertical. Pressure is 0 to 1: `0.25` a veil with paper between the strokes, `0.7` (the default) a firm lay with the strokes still showing, `1` burnished and opaque. With no `angle`, each shape is hatched at its own slight turn off the default hand, so neighbours separate; give an angle wherever the form has a direction.

| Call                                                                   | What it draws                                                                                                                                                                  | Use it for                                                                                             |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `p.pencil(d, { color, angle, pressure, fade, within, over })`          | A wash of colour with directional strokes over it; stroke ends stop short of the outline or overshoot it a hair                                                                | Every area of colour. Set `angle` to follow the form                                                   |
| `fade: { from, to }`                                                   | Tone ramp: full at `from`, nothing at `to`                                                                                                                                     | Any linear gradient: a lit flank, a floor receding                                                     |
| `fade: { at, r, hold }`                                                | Full within `hold` of `at`, nothing beyond `r`                                                                                                                                 | Any radial gradient: a lit patch, a pool of shadow                                                     |
| `fade: { top: n }`                                                     | Full along the shape's own upper edge, nothing `n` units below                                                                                                                 | Waves, hills, cloth hanging from a fold                                                                |
| `fade: { rim: n }`                                                     | Full at the outline, nothing `n` units inside                                                                                                                                  | Turning a flat shape round; shadow gathered at an edge                                                 |
| `fade: (x, y) => 0..1`                                                 | Any density                                                                                                                                                                    | Anything else                                                                                          |
| `within: d2`                                                           | Keeps the fill inside another shape                                                                                                                                            | Any clip path that held shading inside a body                                                          |
| `over: color` or `over: { color, angle, pressure, fade }`              | A second pencil cross-laid on the first                                                                                                                                        | Shadow (a darker or cooler pencil), light (a pale one), optical mixing                                 |
| `p.afill(d, o)`, `p.lfill(d, o)`, `p.fill(d, o)`                       | `pencil` in the accent, the pale tint, bone ink; `o` is the pressure. At 0.9 and up it is an opaque lay with its strokes showing, not a burnish                                | Quick fills in the scheme's colours                                                                    |
| `p.dark(d, color?)`                                                    | Dark shape that occludes; at large a big one gets a faint lay of a slightly lighter pencil                                                                                     | An occluder: paper that hides what is behind. Lay pencil over it                                       |
| `p.ablend(d, o)`                                                       | Accent over the body tint, opaque, strokes on a shared grid                                                                                                                    | Creatures built from overlapping parts that must join without seams                                    |
| `p.scumble(cx, cy, rx, ry, { color, angle, pressure })`                | A soft patch of short strokes with no edge                                                                                                                                     | Mist, sky tone, water sheen, haze                                                                      |
| `p.glow(cx, cy, r, o, color?)`                                         | Short light strokes radiating from the centre over a very soft scumble: densest and brightest next to it, thinning to nothing, no outer edge                                   | Light round a source. Draw it before the source, and keep `r` modest when fine linework sits inside it |
| `p.shade(d, undefined, { angle, gap, color, opacity, fade, within })`  | Hatching only, no wash                                                                                                                                                         | Shadow and form over colour that is already there                                                      |
| `p.k`, `p.m`, `p.f`, `p.h`                                             | Bone lines: key outline, medium, fine, hairline. At large `k` and `m` are ribbons that swell, thin, taper at open ends and skip; `k` is restated                               | Outlines and detail. `f` and `h` vanish at tiny                                                        |
| `p.xk`, `p.x`, `p.xf`, `p.l`, `p.lf`                                   | The same in the accent and the pale tint                                                                                                                                       | Coloured linework                                                                                      |
| `p.line(d, { color, weight, opacity, restate, taper, dash, pressed })` | A drawn line in any colour and width, with the same pressure character from `m` weight up; `taper` thins it to a point, `dash` dots it, `pressed: false` keeps one even weight | Rays, hair, fold lines, glints, flight paths, any raw `<path stroke>`                                  |
| `p.stars(d)`                                                           | Small pale dots                                                                                                                                                                | Background stars (dropped at tiny)                                                                     |
| `p.mix(a, b, t)`                                                       | A colour between two                                                                                                                                                           | Making the shadow or highlight pencil for a base colour                                                |

`pencil.png` on the contact sheet shows each of these.

### Converting a piece

A piece is converted when it contains no `<linearGradient>`, `<radialGradient>`, `<filter>` or flat raw `<path fill>`, and its clip paths are gone or justified. Work through it in this order:

1. **Each gradient becomes a `fade`.** A gradient with several stops becomes several pencils, each with its own fade: the base colour over all of it, the main colour fading one way, a pale one burnished at the lit end.
2. **Each `<g clip-path>` that held shading becomes `within`.**
3. **Each raw `<path fill="#hex">` becomes `p.pencil(d, { color, pressure })`** (opaque fills are `pressure: 1`), and each raw stroked path becomes `p.line`.
4. **Each dark translucent overlay (`fill="#0B0910" opacity="0.5"`) becomes a dark pencil** laid over the colour: `p.pencil(d, { color: "#0B0910", pressure: 0.5 })`. Shadows are a darker pencil, never a grey veil.
5. **Give every fill a direction.** Down a pillar or a hanging robe (about 85), along water or a floor (about 3), round a form with `fade: { rim }`. Leave the default `/` only where the form has no direction.
6. **Layer colour where it matters.** The focal shapes should show two or three pencils: add `over` in a paler or deeper colour.
7. **Leave paper.** A body should not be one burnished shape inside an outline: that reads as a sticker. Lay it at 0.4 to 0.7 so the dark paper shows between the strokes, then press harder only where the light falls (Mirror Saint's robe: a mid indigo down the whole drape, a paler pencil with `fade: { top }` on the hood and shoulders, then the lit ridges). Keep `pressure: 1` for the focal point and for small bright accents such as foam, glints and flame cores.

Before (Tidecall's sea, one of three layers): a gradient def, a flat dark base and a gradient fill.

```ts
const w1Id = p.id("w1");
const defs =
  `<defs><linearGradient id="${w1Id}" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0%" stop-color="${p.light}" stop-opacity="0.34"/>` +
  `<stop offset="14%" stop-color="${p.accent}" stop-opacity="0.56"/>` +
  `<stop offset="46%" stop-color="${p.accent}" stop-opacity="0.22"/>` +
  `<stop offset="88%" stop-color="${p.body}" stop-opacity="0.9"/>` +
  `</linearGradient></defs>`;
// ...
`<path d="${below(swell)}" fill="${NIGHT_DEEP}"/>` +
  `<path d="${below(swell)}" fill="url(#${w1Id})"/>` +
  `<path d="${line(swell)}" fill="none" stroke="${p.light}" stroke-width="${crestStroke}"/>`;
```

After: the same stops as layers of pencil, stroked flat along the water, with the tone following the wave's own crest instead of the box. The deep sea tone is laid solidly first, so the strokes over it never strobe against black.

```ts
const FLAT = 3;
const DEEP = p.mix(p.body, p.accent, 0.3);
const sea = (pts: ReadonlyArray<Pt>, depth: number, glow: number) => {
  const d = below(pts);
  return (
    p.dark(d, NIGHT_DEEP) +
    p.pencil(d, { color: DEEP, pressure: 0.9, angle: FLAT }) +
    p.pencil(d, { pressure: 0.6, angle: FLAT, fade: { top: depth } }) +
    p.pencil(d, { color: p.light, pressure: glow, angle: FLAT - 9, fade: { top: 9 } })
  );
};
// ...
sea(swell, 48, 0.3) + p.line(line(swell), { color: p.light, weight: crestStroke });
```

The three worked examples: `art/wick.ts` (a simple lesser card: a tone ramp across a cylinder, tapered rays, burnished flame), `art/tidecall.ts` (water and sky: `fade: { top }`, scumbled mist, a layered moon), `art/mirror-saint.ts` (a detailed figure: drapery with `within`, glass in three pencils, skin, wings with `over`).

### Level of detail in a piece

- The pen handles size for you. At tiny, `pencil` is a flat fill at about the same tone (a `fade` becomes one plain gradient, so layers still separate), `line` is a plain stroke, `f`, `h`, `shade` and `stars` draw nothing, and `glow` is a soft bloom. Do not write your own tiny version of a pencil fill.
- A shape under about 6 units across (a gem, a rivet, a spark) is laid solid at any size: strokes would only fray it.
- Keep the piece's existing `p.tiny ? ... : ...` branches: they decide which details exist at tiny (rays, veins, seams, spots, secondary shapes), and that is still your call. A tiny card must read as a clean silhouette in two or three tones.
- Do not branch on medium versus large for texture. The pen already draws medium coarser. Branch only where the piece did before (a line weight that needed to be heavier at medium).
- Check the three sizes that are really on screen: `play/medium-*.png` at 104 to 190px, `play/large-420.png`, `play/tiny.png`, and `mats.png`.

### Budget

A game shows 30 to 45 medium cards at once. Strokes cost bytes and raster time, so:

- A converted card's SVG should stay under about 55 KB at medium and 110 KB at large (`sheet -- <id>` prints both; the whole set averaged 21.6 KB at medium before the pencil pass).
- Hatch only what is on the card. Cut shapes that run far off the art box (a sea drawn from x -100 to 260) to a few units past it before filling them: every stroke laid off-canvas is still in the file.
- Prefer one `pencil` with `over` to three stacked fills of the same shape. Prefer `fade` on one shape to several nested shapes at stepped opacity.
- `pressure: 1` and `p.dark` are the cheap ways to occlude. Do not stack translucent fills to build up an opaque one.
- A `within` shape costs one clip path however often it is used; reuse the same path string.

### What not to do

- No `<linearGradient>`, `<radialGradient>`, `<filter>`, `<mask>`, blur or `mix-blend-mode` in a piece, and no noise or grain of your own: the renderer lays the paper tooth over everything.
- No flat fills for areas of colour (use `pencil`), except deliberate occluders (`p.dark`). Small details are laid solid by `pencil` itself.
- Keep the subject clear of its own light. A bright shape needs dark paper or a dark gap beside it to read at 104px: put a `p.dark` gap or a dark `p.line` round a pale shape that sits on pale strokes (Tidecall's sail and hull), and keep glows and mist off the focal shapes.
- No grey. A shadow is a darker or cooler pencil over the colour; a highlight is a pale pencil or a white burnish. Keep the suit colours at full strength: brights on dark paper should glow.
- No cross-hatching at right angles on large soft areas (it reads as a net). Keep passes within about 20 degrees of each other there; save a strong second angle (`over`) for small, deliberate shadows.
- No text in art, and no change to a piece's subject, composition, silhouette or `focus` band.
- Raw elements you still write yourself must carry their own `fill`: the art is drawn inside a group with `fill="none"`.
- No `Math.random()`, dates or anything else that is not the same on every render.
