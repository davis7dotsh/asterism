/**
 * Paint the card art. Usage: bun paint/cli.ts [filter ...] [--look dir] [--out dir]
 *   filter   art id or card id substrings ("wick", "tidecall.veil"); none = every painted piece
 *   --look   also write PNGs of the reference, the hint layers and the painting to this folder
 *   --out    where the assets go (default: ../painted)
 * See README.md.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { mkdir, rename, rmdir, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { CARD_LIST, type CardDef } from "@asterism/game";
import type { ArtPiece } from "../src/art/types.ts";
import { GREAT_WORK_SCHEME, MAJOR_SCHEME, SUIT_SCHEMES } from "../src/palette.ts";
import { VIEW, makeKit } from "./kit.ts";
import { encodePng, encodeWebp, openRaster } from "./raster.ts";

/**
 * The painter itself. `PAINT_ENGINE=/path/to/painter.ts` paints with another build of it, to try
 * a change beside the current one without touching what everyone else is painting with.
 */
const { hashString, paint, toRgba }: typeof import("./painter.ts") = await import(
  process.env.PAINT_ENGINE ?? "./painter.ts"
);

/** Pixels per art unit of the large asset, and how much finer the painter works. */
const SCALE = Number(process.env.PAINT_SCALE ?? 4);
const SUPER = Number(process.env.PAINT_SUPER ?? 2);
/** The small asset (mat-size cards) is the large one divided by this. */
const SMALL = 2;
const QUALITY = { large: 82, small: 84 } as const;

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const PAINTED = join(import.meta.dirname, "..", "painted");
const OUT = flag("--out") ?? PAINTED;
const MANIFEST = join(import.meta.dirname, "..", "src", "painted.ts");
const LOOK = flag("--look");
const filters = args.filter(
  (a, i) => !a.startsWith("--") && !["--out", "--look"].includes(args[i - 1] ?? ""),
);

// As `schemeOf` in render.ts, which this must not import: render.ts loads every art file, and one
// that another author has half written would stop every paint run.
const schemeOf = (c: CardDef) =>
  c.type === "lesser" && c.suit
    ? SUIT_SCHEMES[c.suit]
    : c.type === "greatWork"
      ? GREAT_WORK_SCHEME
      : MAJOR_SCHEME;

/** Every (piece, scheme) pair in the card list, once. */
const all = [
  ...new Map(
    CARD_LIST.map((c) => {
      const scheme = schemeOf(c);
      return [
        `${c.artId}.${scheme.pattern}`,
        { artId: c.artId, cardId: c.id, scheme, name: `${c.artId}.${scheme.pattern}` },
      ] as const;
    }),
  ).values(),
];
type Variant = (typeof all)[number];
const variants = all.filter(
  (v) => filters.length === 0 || filters.some((f) => v.artId.includes(f) || v.cardId.includes(f)),
);

const message = (e: unknown) => (e instanceof Error ? e.message : String(e)).split("\n")[0];

/**
 * One piece, loaded from its own file: a piece that does not load (a file mid-edit) is that
 * piece's problem only. Errors are values here: `{ piece }` or `{ error }`.
 */
const pieces = new Map<string, { piece: ArtPiece } | { error: string }>();
const loadPiece = async (artId: string) => {
  const hit = pieces.get(artId);
  if (hit) return hit;
  const loaded = await import(`../src/art/${artId}.ts`).then(
    (mod: Record<string, unknown>) => {
      const piece = Object.values(mod).find(
        (v): v is ArtPiece => typeof v === "object" && v !== null && "draw" in v,
      );
      return piece ? { piece } : { error: "no art piece exported" };
    },
    (e: unknown) => ({ error: message(e) ?? "failed to load" }),
  );
  pieces.set(artId, loaded);
  return loaded;
};

type Entry = { readonly focus: readonly [number, number]; readonly ground: string };

/** The reference's focus band, or the piece's own, for a variant. Never throws. */
const entryOf = async (v: Variant): Promise<Entry> => {
  const kit = makeKit(v.scheme, hashString(v.name));
  const loaded = await loadPiece(v.artId);
  const piece = "piece" in loaded ? loaded.piece : undefined;
  let focus: readonly [number, number] | undefined;
  try {
    focus = piece?.reference?.(kit).focus;
  } catch (e) {
    console.warn(
      `manifest: ${v.name}: reference throws (${message(e)}); using the piece's own focus`,
    );
  }
  return {
    focus: focus ?? (piece?.box ? undefined : piece?.focus) ?? [20, 220],
    ground: kit.ground,
  };
};

/** Run `work` holding the manifest lock (a directory: making one is atomic). */
const locked = async <T>(work: () => Promise<T>) => {
  const lock = `${MANIFEST}.lock`;
  for (let tries = 0; ; tries++) {
    const got = await mkdir(lock).then(
      () => true,
      () => false,
    );
    if (got) break;
    // A lock left by a run that died is taken over after 20 seconds.
    const age = await stat(lock).then(
      (st) => Date.now() - st.mtimeMs,
      () => 0,
    );
    if (age > 20_000 || tries > 400) await rmdir(lock).catch(() => undefined);
    else await new Promise((done) => setTimeout(done, 50 + Math.random() * 100));
  }
  try {
    return await work();
  } finally {
    await rmdir(lock).catch(() => undefined);
  }
};

/** Write a file whole or not at all: to a temporary name beside it, then renamed over it. */
const writeAtomic = async (file: string, data: string | Uint8Array) => {
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, data);
  await rename(tmp, file);
};

/**
 * `src/painted.ts`: which variants have a painting on disk, with what the renderer needs to place
 * it (the focus band) and to show before it loads (the toned ground). It is built from the images
 * present: what this run painted gets its fresh entry, every other image keeps the entry it had
 * (which matches the image on disk even if its reference has changed since), and an image with no
 * entry gets one worked out from its piece. So an entry is never lost because some other piece
 * is broken, and two runs at once cannot drop each other's work.
 */
const writeManifest = (fresh: ReadonlyMap<string, Entry>) =>
  locked(async () => {
    const old = new Map<string, Entry>();
    const text = existsSync(MANIFEST) ? readFileSync(MANIFEST, "utf8") : "";
    for (const m of text.matchAll(
      /"([^"]+)": \{ focus: \[(-?[\d.]+), (-?[\d.]+)\], ground: "(#[0-9a-fA-F]{6})" \}/g,
    ))
      old.set(m[1]!, { focus: [Number(m[2]), Number(m[3])], ground: m[4]! });
    const onDisk = new Set(
      readdirSync(PAINTED)
        .filter((f) => f.endsWith(".webp") && !f.endsWith(".sm.webp"))
        .map((f) => f.slice(0, -".webp".length)),
    );
    const lines: string[] = [];
    for (const v of all) {
      if (!onDisk.has(v.name)) continue;
      const e = fresh.get(v.name) ?? old.get(v.name) ?? (await entryOf(v));
      lines.push(
        `  "${v.name}": { focus: [${e.focus[0]}, ${e.focus[1]}], ground: "${e.ground}" },`,
      );
    }
    await writeAtomic(
      MANIFEST,
      `// Generated by paint/cli.ts from the images in painted/. Do not edit.\n\n/** A painted variant: the band of the picture to keep in view, and the ground it is painted on. */\nexport type Painted = { readonly focus: readonly [number, number]; readonly ground: string };\n\n/** Painted art, keyed by \`<artId>.<scheme pattern>\`. A variant not listed here keeps its drawn art. */\nexport const PAINTED: Readonly<Record<string, Painted>> = {\n${lines.sort().join("\n")}${lines.length ? "\n" : ""}};\n`,
    );
    console.log(`manifest: ${lines.length} painted variants`);
  });

const doc = (body: string, defs: string, w: number, h: number, bg?: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}" width="${w}" height="${h}"><defs>${defs}</defs>${bg ? `<rect x="${VIEW.x}" y="${VIEW.y}" width="${VIEW.w}" height="${VIEW.h}" fill="${bg}"/>` : ""}${body}</svg>`;

const main = async () => {
  await mkdir(OUT, { recursive: true });
  if (LOOK) await mkdir(LOOK, { recursive: true });
  const fresh = new Map<string, Entry>();
  const failed: string[] = [];
  const unready = new Set<string>();
  // The browser is opened for the first piece that needs it.
  let browser: Awaited<ReturnType<typeof openRaster>> | undefined;
  const started = performance.now();
  for (const v of variants) {
    const loaded = await loadPiece(v.artId);
    if ("error" in loaded) {
      console.warn(`skipped ${v.name}: its art file does not load (${loaded.error})`);
      failed.push(v.name);
      continue;
    }
    const { piece } = loaded;
    const { reference } = piece;
    if (!reference) {
      unready.add(v.artId);
      continue;
    }
    // One piece's failure (a reference that throws, a picture that will not rasterise) is
    // reported and skipped; the rest of the run and the manifest go on.
    try {
      const t0 = performance.now();
      const raster = (browser ??= await openRaster());
      const { name } = v;
      const seed = hashString(name);
      const kit = makeKit(v.scheme, seed);
      const ref = reference(kit);
      const defs = kit.defs();
      const unit = SCALE * SUPER;
      const [w, h] = [VIEW.w * unit, VIEW.h * unit];
      const [hw, hh] = [Math.round(w / 4), Math.round(h / 4)];
      const picture = await raster.rasterise(doc(ref.picture, defs, w, h, kit.ground), w, h);
      const hint = (body: string | undefined) =>
        body === undefined ? undefined : raster.rasterise(doc(body, defs, hw, hh), hw, hh);
      const [salience, direction, crisp] = [
        await hint(ref.salience),
        await hint(ref.direction),
        await hint(ref.crisp),
      ];
      const specks = await hint(ref.specks);
      const [f0, f1] = ref.focus ?? (piece.box ? undefined : piece.focus) ?? [20, 220];
      const g = [1, 3, 5].map((i) => parseInt(kit.ground.slice(i, i + 2), 16));
      const t1 = performance.now();
      const painting = paint({
        w,
        h,
        unit,
        ref: picture,
        hints: {
          w: hw,
          h: hh,
          ...(salience ? { salience } : {}),
          ...(direction ? { direction } : {}),
          ...(crisp ? { crisp } : {}),
          ...(specks ? { specks } : {}),
        },
        ground: [g[0]!, g[1]!, g[2]!],
        seed,
        focus: {
          cx: (80 - VIEW.x) * unit,
          cy: ((f0 + f1) / 2) * unit,
          rx: 62 * unit,
          ry: ((f1 - f0) / 2) * unit,
        },
      });
      const t2 = performance.now();
      const large = toRgba(painting, SUPER);
      const small = toRgba(painting, SUPER * SMALL);
      const lg = await encodeWebp(large.data, large.w, large.h, QUALITY.large);
      const sm = await encodeWebp(small.data, small.w, small.h, QUALITY.small);
      await writeAtomic(join(OUT, `${name}.webp`), lg);
      await writeAtomic(join(OUT, `${name}.sm.webp`), sm);
      if (LOOK) {
        await writeFile(join(LOOK, `${name}.png`), await encodePng(large.data, large.w, large.h));
        await writeFile(
          join(LOOK, `${name}.sm.png`),
          await encodePng(small.data, small.w, small.h),
        );
        // The focal area at twice the large asset's size, and the whole picture at mat size.
        const full = toRgba(painting, 1);
        const side = Math.round(full.w / 2);
        const [cx, cy] = [
          Math.round((full.w - side) / 2),
          Math.round(Math.max(0, Math.min(full.h - side, ((f0 + f1) / 2) * unit - side / 2))),
        ];
        const crop = new Uint8Array(side * side * 4);
        for (let y = 0; y < side; y++)
          crop.set(
            full.data.subarray(((cy + y) * full.w + cx) * 4, ((cy + y) * full.w + cx + side) * 4),
            y * side * 4,
          );
        await writeFile(join(LOOK, `${name}.crop.png`), await encodePng(crop, side, side));
        const mat = toRgba(painting, Math.round(full.w / 120));
        const big = new Uint8Array(mat.w * 4 * mat.h * 4 * 4);
        for (let y = 0; y < mat.h * 4; y++)
          for (let x = 0; x < mat.w * 4; x++)
            big.set(
              mat.data.subarray(
                ((y >> 2) * mat.w + (x >> 2)) * 4,
                ((y >> 2) * mat.w + (x >> 2)) * 4 + 4,
              ),
              (y * mat.w * 4 + x) * 4,
            );
        await writeFile(join(LOOK, `${name}.mat.png`), await encodePng(mat.data, mat.w, mat.h));
        await writeFile(join(LOOK, `${name}.mat4.png`), await encodePng(big, mat.w * 4, mat.h * 4));
        const refSmall = await raster.rasterise(
          doc(ref.picture, defs, large.w, large.h, kit.ground),
          large.w,
          large.h,
        );
        await writeFile(join(LOOK, `${name}.ref.png`), await encodePng(refSmall, large.w, large.h));
        for (const [label, data] of [
          ["salience", salience],
          ["direction", direction],
          ["crisp", crisp],
        ] as const)
          if (data) {
            // Hints are drawn on transparency: show them over black.
            const flat = new Uint8Array(data.length);
            for (let i = 0; i < data.length; i += 4) {
              const a = data[i + 3]! / 255;
              flat[i] = data[i]! * a;
              flat[i + 1] = data[i + 1]! * a;
              flat[i + 2] = data[i + 2]! * a;
              flat[i + 3] = 255;
            }
            await writeFile(join(LOOK, `${name}.${label}.png`), await encodePng(flat, hw, hh));
          }
      }
      const kb = (b: Uint8Array) => `${(b.length / 1024).toFixed(0)} KB`;
      console.log(
        `${name}: ${painting.strokes} strokes, raster ${((t1 - t0) / 1000).toFixed(1)}s, paint ${((t2 - t1) / 1000).toFixed(1)}s, ${large.w}px ${kb(lg)}, ${small.w}px ${kb(sm)}`,
      );
      fresh.set(name, { focus: [f0, f1], ground: kit.ground });
    } catch (e) {
      console.warn(`skipped ${v.name}: ${message(e)}`);
      failed.push(v.name);
    }
  }
  await browser?.close();
  if (unready.size > 0) console.log(`no reference yet: ${[...unready].join(", ")}`);
  console.log(
    `painted ${fresh.size} in ${((performance.now() - started) / 1000).toFixed(0)}s -> ${OUT}`,
  );
  if (OUT === PAINTED) await writeManifest(fresh);
  if (failed.length > 0) {
    console.warn(
      `FAILED (not painted, existing images and manifest entries kept): ${failed.join(", ")}`,
    );
    // A run aimed at particular pieces fails loudly; a run over everything does not fail
    // because of someone else's unfinished piece.
    if (filters.length > 0) process.exitCode = 1;
  }
};

await main();
