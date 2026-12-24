# Painted card art

The picture inside a card's art window is a gouache painting, made offline. Each piece has a second drawing function, `reference`, which returns the piece as a full-colour picture with no outlines. The painter rasterises that picture and paints it again in brush strokes. The result is saved as two WebP images per suit variant in `painted/` and placed in the art window by the card renderer. The frame round it stays coloured pencil.

```
src/art/<id>.ts   reference(k) -> { picture, salience, direction, crisp }   full-colour SVG and hints
paint/kit.ts      the kit `k`: colour under the suit's light, gradients, backgrounds, hint builders
paint/painter.ts  reference pixels in, painted pixels out (pure, seeded)
paint/raster.ts   SVG -> pixels (Playwright's Chromium), pixels -> WebP (Bun's own codec)
paint/cli.ts      the command: paints, writes painted/*.webp and src/painted.ts
paint/urls.ts     where the images are, for scripts (data URIs or file URLs)
```

## Run and look

```sh
vp run @asterism/card-art#paint                      # every piece that has a reference, every suit
vp run @asterism/card-art#paint -- wick              # only pieces whose art id or card id contains "wick"
vp run @asterism/card-art#paint -- wick.veil --look <dir>
vp run @asterism/card-art#sheet -- --painted wick    # the painted cards at the sizes they are seen
```

- `paint` writes `painted/<artId>.<scheme>.webp` (960px, for large cards) and `.sm.webp` (480px, for medium and tiny), then updates `src/painted.ts`, the list the renderer reads. Schemes are `ember`, `tide`, `root`, `veil`, `major`, `greatWork`.
- One piece's failure never stops the rest. A piece whose file does not load or whose reference throws is reported (`skipped <name>: ...`) and left as it was on disk; every other piece is painted, and the manifest keeps an entry for every image present. A run aimed at particular pieces exits non-zero if one of them failed; a run over everything does not. Several runs may go at once: files and the manifest are written whole (temporary file, then rename) under a lock.
- `PAINT_ENGINE=/path/to/painter.ts` paints with another build of the painter, for trying a change to it beside the current one (use `--out` to keep the results apart).
- `--look <dir>` also writes PNGs to look at: `<name>.ref.png` (your reference as the painter sees it), `<name>.png` (the painting), `<name>.crop.png` (the focal area at twice the size: judge paint quality here), `<name>.mat.png` (the whole picture at 120px: judge the read here), and the three hint layers.
- `sheet -- --painted` writes `painted/<card id>.png` and `@2x.png` (one card at 72, 107, 140, 250 and 420px wide) and `painted/all-107.png`, `all-140.png` (every painted card at mat size). Set `SHEET_OUT` to a scratch folder.
- A variant takes 11 to 14 seconds to paint (about 3,500 to 11,000 strokes); the 8 pilot variants take 1 minute 50, the whole set of 87 about 20 minutes. It is one process and one browser: do not start more than two runs at once.
- The same reference always gives the same painting: the seed is the art id and the scheme.

Always look at four images before you call a piece done: `.ref.png`, `.crop.png`, `.mat.png` and the card sheet. A piece that only works at full size has failed.

## Writing a reference

`reference: (k) => ({ picture, salience, direction, crisp, specks })`, beside `draw` in the piece's file. Everything is SVG in the same art units as `draw`: the 160×240 box, subject inside y 20..220.

**The picture must cover `k.view`**: x from -40 to 200, y from 0 to 240. That is the art box plus 40 units of bleed on each side, because the art window is nearly square and shows more width than the box has. `k.sky()` fills it for you; a floor, sea or table must run the full width (`k.view.x` to `k.view.x + k.view.w`). The subject stays where the drawn art has it. What a card shows is narrower: about x 2..158, y 20..220, and the ports cover a little more at mid height, so nothing the piece depends on belongs outside x 10..150.

Move the path strings `draw` and `reference` share out to module scope, so the two can never drift apart. Then build the picture back to front:

```ts
reference: (k) => {
  const wax = k.tone(k.local.wax);            // cream wax under this suit's light
  const brass = k.tone(k.local.brass);
  const table = k.tone(k.local.darkWood);
  const tableTop = `M${k.view.x} 196H${k.view.x + k.view.w}V240H${k.view.x}Z`;

  const picture =
    // 1. Background: the suit's own colours. The wide glow is the suit's bright; only close to
    //    the flame does it turn warm.
    k.sky({ horizon: 176, glow: { at: [80, 104], r: 98, color: k.suit.bright, strength: 0.6 } }) +
    k.glow(80, 106, 40, k.local.flame, 0.5) +
    // 2. Somewhere to stand: dark wood, lit in a pool round the candle.
    k.fill(tableTop, k.lin([0, 196], [0, 240], [[0, table.mid], [1, table.deep]])) +
    // 3. Each thing in its own colour, turning from the light.
    k.fill(dish, k.shaded(brass, [40, 190], [124, 198])) +
    k.fill(body, k.shaded(wax, [62, 160], [100, 164])) +
    k.clip(body, k.fill(litPlane, wax.glint, 0.35)) +       // shading kept inside its body
    k.fill(dripLeftShadow, wax.shadow, 0.8) + k.fill(dripLeft, wax.glint) +
    // 4. The focal accent: a light source keeps its true colour on every suit.
    k.soft(k.fill(flame, k.local.flameEdge, 0.7), 3) +
    k.fill(flame, k.rad([80, 104], 36, [[0, k.local.flame], [0.55, k.local.flameEdge], [1, k.local.ember]], [80, 118])) +
    k.fill(hotCore, k.local.flameCore);

  return {
    picture,
    salience: k.focus(80, 106, 30, 46) + k.mark(body, 0.6, 2) + k.mark(dish, 0.45, 3),
    direction: k.dir(tableTop, 2) + k.dir(dish, 4) + k.dir(body, 88) + k.dir(flame, 90),
    crisp: k.mark(innerFlame) + k.mark(hotCore),
    specks: k.fill(starDots, k.light),                     // stars: one clean dab each, laid last
  };
},
```

That is `art/wick.ts`, shortened. The other pilots: `art/tidecall.ts` (sea and sky: bands of water, each lit along its own crest, strokes following the swell), `art/mirror-saint.ts` (a figure, and the example for the newer helpers: `k.pale` cloth that stays lighter than the night, `k.skin`, `k.at` placements shared by the picture and the hints, `k.taper` rays and trims, a value plan written down first), `art/moonwell.ts` (a Great Work composed afresh for the standard box).

What a reference is, and is not:

- **No outlines.** No contour lines, no bone-white key lines, no hatching. An edge exists because two colours meet. Thin things that really are lines (a rope, a mast, a ray) are `k.line` strokes at least 1.3 units wide, in a colour that stands off what is behind them.
- **Gradients, blurs and glows are welcome.** The painter turns everything into strokes. A gradient becomes a run of strokes of changing colour; a blurred shadow becomes soft-edged dabs.
- **Shapes may be simple.** The painter bends every outline a little (its "hand tremor"), so a ruled edge or a true ellipse does not come out ruled. Do not add noise or wobble of your own. But break up anything that repeats exactly: rays of equal length, two parallel glints, evenly spaced blocks. Vary them by hand or with `k.rnd()`.
- **Give the subject somewhere to be.** A floor, a table, water, a horizon. A subject floating on a flat ground reads as a sticker; and the ground plane is where the suit's colour and the subject's cast light meet.
- **Great Works** are composed in the standard 160×240 box like every other piece (their drawn art used a wide box, which the painting ignores). Return `focus: [top, bottom]` with the reference: the band of the picture that must stay in view.
- No text, nothing from tarot or another game, and the subject and composition of the piece stay recognisable.

## Colour

The rule from the brief: 60 to 70 percent of the picture in the suit's hue family, the rest natural local colour, one clear focal accent. The kit turns that into three habits.

**1. Backgrounds are the suit.** `k.sky()` lays the suit's dark at the top, its mid tone at the `horizon`, and breaks it with soft patches of the neighbouring hues (so the big background strokes come out in several colours of one family). `k.suit` has the same colours by name, darkest to lightest: `deep`, `dark`, `mid`, `bright`, `haze`, and the two neighbours `cool` and `warm`. The background is more than half the picture, which is what keeps a Veil card purple.

| Scheme    | Hue family (`k.tint`)   | Light (`k.light`) |
| --------- | ----------------------- | ----------------- |
| ember     | red-orange `#C8481E`    | warm cream        |
| tide      | teal `#1D8F92`          | pale aqua         |
| root      | green `#5F8C2A`         | pale leaf         |
| veil      | purple `#7A4CC6`        | pale rose         |
| major     | midnight blue `#3F3EA6` | gold              |
| greatWork | oxblood `#A62C48`       | gold              |

**2. Things keep their own colour in the light and give it up in the shadow.** Never write a hex for an object. Take its local colour from `k.local` (wax, bone, parchment, wood, brass, gold, iron, stone, leaf, moss, water, foam, moon, skin, crimson, indigo and so on: one table, so wax is the same wax on every card) and light it:

```ts
const wax = k.tone(k.local.wax);
// wax.glint   highlight: the lit colour pushed toward the light
// wax.lit     the local colour under the suit's light: still clearly cream
// wax.mid     turning away: 24% toward the suit's hue, then 30% toward its dark
// wax.shadow  in shadow: mostly the suit (58% of the way to its dark)
// wax.deep    occlusion, the darkest accent
```

- `k.shaded(local, from, to)`: a form turning from the light, `lit` at `from`, `shadow` at `to`. Cylinders, flanks, sails.
- `k.ball(local, [cx, cy], r)`: a round form with a highlight.
- `k.pale(local)`: `tone` for pale things (bone, salt, chalk, linen, white cloth). With `tone`, a pale thing's `shadow` falls nearly to the suit's dark, so under the major scheme a white robe's shadow side is the colour of the night sky behind it. `pale` keeps `lit` and `glint` and lifts the rest: `shadow` is a tinted half-tone (bone under majors: `#6f6e86` instead of `#2e3156`), `deep` about where `tone` puts `mid`. `k.pale(local, 0.5)` goes half way. `shaded` and `ball` take either: `k.shaded(k.pale(k.local.bone), from, to)`.
- `k.skin(local = k.local.skin)`: skin. `tone` multiplies by the light's colour, which turns skin yellow under gold light (majors, Great Works) and green-grey under Tide's. `skin` keeps the lights the skin's own colour and takes the shadows through a rose-brown before they lean to the suit.
- `k.lin(from, to, stops)` and `k.rad(at, r, stops, hot?)`: your own gradients, with stops `[offset, colour, opacity?]`.
- A lit side and a shadow side must differ by a clear step. If `lit` and `shadow` of two neighbouring things land close together, the painter sees one shape.

**3. Light sources and the focal accent keep their true colour.** A flame is `k.local.flame` on every suit; a moon is `k.local.moon`; glowing water is its own blue. Do not pass these through `tone`. Use `k.glow(cx, cy, r, colour, opacity)` for the light they throw: it is added to what is under it (a screen blend). Even so, a wide warm glow over a cool ground goes grey: make the wide glow the suit's own bright colour (`k.sky({ glow: { color: k.suit.bright } })`) and keep the light's true colour to a tight glow of about a third of that radius (the Wick: `k.suit.bright` at r 98, `k.local.flame` at r 40). Pick one accent per piece and let nothing else compete with it: dim the second-brightest thing (the Moonwell's outer moons are darker than its full moon for this reason).

Majors and Great Works are lit with gold: put real gold (`k.tone(k.local.gold)`, `k.local.brass`) on something in the picture, a rim, a hem, a finial, or the gold will only be in the frame.

Check the result on every suit the piece is printed in. A warm accent on Ember needs more value contrast than on Veil, because it has no hue contrast to lean on.

## Hints

All three are optional SVG layers in the same box. Run with `--look` and open the hint PNGs to see what you gave the painter.

**`salience`: where the eye goes.** White means small, exact strokes; nothing means big loose ones. Without it the painter guesses (the middle of the focus band, and wherever the reference is busy), which is rarely as good.

- `k.focus(cx, cy, rx, ry, v = 1)`: a soft ellipse. One at full strength on the focal point, maybe a second at 0.8 to 0.9.
- `k.mark(d, v, grow)`: a shape at strength `v`, grown by `grow` units. Use 0.5 to 0.7 for the rest of the subject.
- Brushes by salience: under 0.2 only the three big brushes work (13, 8.6 and 5.8 units wide); from 0.2 the 3.8-unit brush joins, from 0.4 the 2.5-unit, from 0.6 the 1.6-unit, from 0.85 the 1-unit. The two smallest only touch what is clearly wrong (a highlight, a dark accent, a thin bright line): they do not tidy edges. So a form is made of strokes 2.5 to 6 units wide, a thing under 3 units across needs strong contrast with what is behind it to appear at all, and most of the background should stay at 0.
- Thin things outside the focal ellipse (rays, a rope, a rim) need their own mark, `k.mark(lines, 0.75, 1.8)`, or only the big brushes reach them and they come out as a row of beads.
- Do not flood the picture with salience. A painting that is exact everywhere looks like a filtered photograph; the loose background is what makes the exact part look painted.

**`direction`: which way strokes run.** Where you say nothing, strokes follow the form by themselves: across the reference's colour gradient, so they run down a shaded cylinder and circle a glow, and they wander where the picture is flat. Give a direction where the form has one the colours do not show. Angles are degrees from horizontal with y down, as in the pen: `0` is `—`, `-58` is `/`, `45` is `\`, `90` is `|`.

- `k.dir(d, deg)`: inside this shape, strokes run at this angle. Floors and water at 0 to 4, hanging cloth and pillars at 84 to 90, a roof along its slope.
- `k.flow(points, width)`: strokes follow a polyline within `width` of it. Waves, hair, a sleeve, a ribbon.
- `k.around(cx, cy, rx, ry, strength)`: strokes circle a point. A halo, ripples. Not a sky round a moon or a flame: rings round a light read as an onion, and the painter already leans that way by itself.
- `k.rays(cx, cy, rx, ry, strength)`: strokes run out from a point. Use it sparingly and never at full strength over a large area: a field of radial strokes reads as flower petals, not light.
- Inside a raw `<g transform>` the angle is still in card space: a sail drawn at 66 degrees inside `rotate(-14)` is `k.dir(sail, 52)`. Use `k.at` instead and the kit does that sum for you.

**Placing a group: `k.at(x, y, deg, scale, content)`.** Moves, turns and scales a group (`scale` a number, or `[sx, sy]`; negative mirrors). Write the placement once and use it in the picture and in every hint layer, so they cannot drift apart. Pass the content as a function wherever it holds direction hints: angles inside are then in the group's own space and turn (and mirror) with it.

```ts
const boat = (content: string | (() => string)) => k.at(63, 139.5, -14, 1, content);
// picture:   boat(k.fill(sail, ...) + k.fill(hull, ...))
// salience:  boat(k.mark(sail, 0.8))
// direction: boat(() => k.dir(sail, 66) + k.dir(hull, 4))     // 66 and 4 in the boat's own space
// crisp:     boat(k.mark(sail) + k.mark(hull))
```

**Tapered strokes: `k.taper(d, widths, paint, opacity?)`.** A filled stroke along `d` whose width changes: `widths` are spread evenly along its length, so `[0.4, 2.4, 0.8]` starts fine, swells and ends fine. Use it wherever a constant-width `k.line` would look ruled: grass, hair, rays, whiskers, a rope, a fold, a ripple, a highlight. `k.taperPath(d, widths)` gives the same shape as path data, for `k.mark` in the hint layers. Keep the widest part at 1.6 units or more or the brush cannot follow it.

**`specks`: small lights laid last.** Stars, sparks, glints: `specks: k.fill(dots, k.light)`. Each separate shape becomes one clean dab of its own colour on top of the finished paint. Draw them here and leave them out of `picture`: in the picture the big brushes smear each one into the background first and it ends up in a crater. Give each speck a radius of 1.2 to 2 units.

**`crisp`: edges that must stay exact.** `k.mark(d)` on the few shapes whose outline carries the piece: a flame's core, a mirror, a blade, a moon, a sail. There the painter narrows its strokes and holds them back from the neighbouring colour. Mark the heart of a thing rather than all of it (the Wick marks the inner flame and leaves the outer flame to the brush), and never mark anything soft, glowing or furry.

## How the painter works

1. **Toned ground**: the canvas starts as the scheme's dark (`k.ground`).
2. **Tremor**: the reference is bent by a slow displacement of up to 0.6 units, so nothing keeps a vector-perfect edge.
3. **Seven brushes, large to small** (13, 8.6, 5.8, 3.8, 2.5, 1.6 and 1 units wide). Each looks at the reference blurred to its own size. The first blocks in the whole picture. Each later one finds the grid cells where the canvas is furthest from the reference and lays strokes there, darkest first; small brushes only where salience allows.
4. **A stroke** starts at the worst point of its cell and is pulled along the direction field, bending with it. It rides over a slow change of colour and stops at a sudden one (an edge), so a gradient in the reference becomes a run of long strokes and not a row of chips. It carries one colour: the mean of the reference along its path, nudged in value and in warmth, as if mixed on a palette. That nudge is deliberate and visible: a form comes out as a dozen neighbouring colours, not one. Strokes are loose in the background (they overrun edges; the two biggest brushes only half obey the form and half of the looser strokes ignore it unless a `direction` hint covers the spot, so the paint does not ring every glow and silhouette; a stroke that does lie along an edge is mixed without the nudge, so it does not show as a band) and tighter at the focal point.
5. **Edges** are made by the sides of strokes: near a strong edge the finer brushes run along it (even inside a `direction` hint), and a stroke is narrowed up to the edge on the side a different colour begins. They are lost and found: along any outline there are stretches kept exact and stretches where the paint is let run over. A `crisp` mark is always kept.
6. **The footprint** is a filbert: a rounded, loaded start, bristles that each carry their own paint and run dry at their own point, so the tail breaks into streaks. The form brushes (under 7 units wide) make a flick: set down narrow, pressed out, lifted off to a point. Big strokes show bristle streaks; small touches are one flat colour.
7. **Relief**: every stroke also writes a height, with a thin raised lip along its edges and furrows where the bristles clump (tracks at least 4.5 working pixels apart, so they survive in the saved image). Small touches carry little paint, so they do not cast a dark line round small shapes. At the end the height field is lit from the upper left.
8. **Specks** are laid last, one dab each.
9. Near the picture's edge strokes are thinned out, so the ground shows between them.

It works at 8 pixels per unit (1920×1920) and saves at 4 (960px) and 2 (480px), averaged in linear light.

## In the card

- `renderCard(def, { painted })` shows the painting when the variant is listed in `src/painted.ts` and `painted(name, variant)` returns a URL; otherwise the drawn art, as before. `name` is `<artId>.<scheme>`, `variant` is `"lg"` for large cards and `"sm"` for medium and tiny.
- The picture is placed by the same rule as drawn art (safe zone fills the window; wide windows crop to the `focus` band), then scaled up if it would not cover the window. So a painted piece sits exactly where its drawn version sat.
- The window is filled with the toned ground first: that is what shows while the image loads (no layout shift: the image has a fixed place in the SVG), and in the narrow, wavering gap where the paint stops short of the pencil rim.
- The paper tooth that textures the pencil frame is left out over the painting.
- **Web app**: `CardFace.svelte` passes `paintedUrl`, built with `import.meta.glob("../painted/*.webp", { query: "?url" })`. Vite fingerprints each image into the app's immutable assets, so they are cached for good and need no configuration. After adding paintings, restart the dev server (Vite does not notice new files outside the app's root).
- **Scripts**: `paintedDataUris()` from `paint/urls.ts` inlines the images, so the SVG stays self-contained (`scripts/sheet.ts` uses it; `--drawn` shows the drawn art instead). `paintedFileUrls()` gives `file://` URLs for pages loaded from disk.

## Common failures

| What you see                                                       | Why                                                                       | Fix                                                                                                                                                                                               |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A small low-contrast detail is gone (a mast, a seam, a pupil)      | The small brushes only paint what differs strongly from what is under it  | More contrast with its surroundings, or make it wider; `crisp` and salience alone will not bring it back                                                                                          |
| An edge that matters is ragged or run over                         | Edges are lost and found unless told otherwise                            | `k.mark(shape)` in `crisp`                                                                                                                                                                        |
| A white robe, bone or salt whose shadow side vanishes into the sky | `tone`'s shadow for a pale colour is nearly the suit's dark               | `k.pale(local)`                                                                                                                                                                                   |
| Yellow or greenish skin                                            | `tone` multiplies by the suit's light                                     | `k.skin()`                                                                                                                                                                                        |
| Lines that look ruled or vector                                    | `k.line` has one width from end to end                                    | `k.taper(d, [thin, wide, thin], paint)`                                                                                                                                                           |
| A hint layer that sits beside its shape after a move               | The transform was written twice                                           | One `k.at` wrapper used in every layer                                                                                                                                                            |
| The subject melts into the background at 107px                     | Lit side of the subject and the ground behind it are close in value       | Put a paler haze or glow behind a dark subject, or a dark pool behind a pale one; add a rim light (`k.clip(shape, k.soft(k.line(shape, tone.glint, 5), 1.2))`)                                    |
| A part is missing or is one blob                                   | Too small or too close in colour for the brush that salience allows there | Make it bigger (3 units is the least), raise its contrast, mark it in `salience` at 0.5 or more                                                                                                   |
| Detail everywhere, looks like a filtered photo                     | Salience too wide                                                         | Keep full salience to the focal point; drop the rest to 0.5 or nothing                                                                                                                            |
| Muddy grey where a warm light meets a cool ground                  | A translucent warm shape laid over a cool one                             | Use `k.glow` (added light), or paint the lit thing in its own opaque colour                                                                                                                       |
| Rings of strokes round a moon or a flame                           | `k.around` on the sky, or strokes circling inside a bright disc           | Drop the hint; give the disc itself a plain `k.dir(disc, -32)`                                                                                                                                    |
| A pale line all round the subject, like a drawn contour            | Rim light too strong or too sharp                                         | Lower its opacity, blur it more, keep it to the lit side                                                                                                                                          |
| A halo that looks like petals, or rays like sausages               | `k.rays` over a large area; rays drawn as equal soft bars                 | Drop the direction hint (the painter circles a glow by itself); make rays opaque, thin and of uneven length, or turn them into a glow                                                             |
| Stars sit in dark craters                                          | They are in `picture`, so the big brushes smear them first                | Move them to `specks`                                                                                                                                                                             |
| Thin lines come out as beads or dumbbells                          | No salience there, so only wide brushes reach them                        | `k.mark(lines, 0.75, 1.8)` in `salience`, and a `direction` along them                                                                                                                            |
| Fussy stippling on a big form                                      | Many low-contrast stripes or blocks in the reference                      | Fewer, broader planes of light and shade; give the form a `k.dir`                                                                                                                                 |
| A ruled look: straight eaves, concentric rings, twin glints        | Repeated or parallel shapes in the reference                              | Break them: unequal lengths, broken arcs (`stroke-dasharray`), one of a pair lost in shadow                                                                                                       |
| The picture has a bare strip at one side                           | The reference does not cover `k.view`                                     | Run the background and the ground plane from `k.view.x` to `k.view.x + k.view.w`                                                                                                                  |
| The suit no longer dominates                                       | Too much of the picture in local colour                                   | Let shadows fall to `tone.shadow` and `tone.deep`; keep natural colour to the lit sides; make the ground plane a dark local colour (`darkWood`, `slate`, `earth`), which `tone` pulls to the suit |
| Bright thing lost on Ember, fine on Veil                           | Warm accent on a warm ground                                              | Darken the ground behind it and lighten the accent's core toward `flameCore`                                                                                                                      |
