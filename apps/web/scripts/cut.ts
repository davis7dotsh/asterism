/**
 * Cut filmed frames (see film.ts) into a video: shots with speed changes, eased camera moves,
 * dissolves, captions and title cards, composited on a canvas in the site's own fonts and
 * piped to ffmpeg.
 *   bun scripts/cut.ts <edit.json> <out.mp4> [--base=http://localhost:5281] [--from=shot] [--to=shot]
 * edit.json: { root, size?: [w, h], fps?: 30, crf?: 23, shots: Shot[] }, times in epoch seconds.
 */
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { launch } from "./browser.ts";

type Cam = [k: number, cx: number, cy: number, zoom: number];
type Shot =
  | {
      src: string;
      a: number;
      b: number;
      speed?: number;
      cam?: Cam[];
      text?: string;
      fade?: number;
      hold?: number;
    }
  | { title: string; sub?: string; dur: number; over: { src: string; t: number }; fade?: number };
type Edit = { root: string; size?: [number, number]; fps?: number; crf?: number; shots: Shot[] };

const [editPath = "", outPath = "out.mp4"] = process.argv
  .slice(2)
  .filter((a) => !a.startsWith("--"));
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const edit: Edit = JSON.parse(readFileSync(editPath, "utf8"));
const base = arg("base") ?? "http://localhost:5281";
const [OW, OH] = edit.size ?? [1920, 1080];
const fps = edit.fps ?? 30;
const shots = edit.shots.slice(Number(arg("from") ?? 0), Number(arg("to") ?? edit.shots.length));

const times = Object.fromEntries(
  [...new Set(shots.map((s) => ("src" in s ? s.src : s.over.src)))].map((src) => [
    src,
    readFileSync(`${edit.root}/${src}/frames.jsonl`, "utf8")
      .trim()
      .split("\n")
      .map((l) => (JSON.parse(l) as { t: number }).t),
  ]),
);

const ffmpeg = spawn(
  "ffmpeg",
  [
    "-y",
    "-loglevel",
    "error",
    "-f",
    "image2pipe",
    "-framerate",
    String(fps),
    "-c:v",
    "mjpeg",
    "-i",
    "-",
    "-f",
    "lavfi",
    "-i",
    "anullsrc=channel_layout=stereo:sample_rate=44100",
    "-shortest",
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-crf",
    String(edit.crf ?? 23),
    "-profile:v",
    "high",
    "-pix_fmt",
    "yuv420p",
    "-color_range",
    "tv",
    "-c:a",
    "aac",
    "-b:a",
    "32k",
    "-movflags",
    "+faststart",
    outPath,
  ],
  { stdio: ["pipe", "inherit", "inherit"] },
);

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
page.on("pageerror", (e) => console.error("pageerror", e.message));
await page.route("**/__film/**", (route) => {
  const rel = new URL(route.request().url()).pathname.replace("/__film/", "");
  return route.fulfill({ path: `${edit.root}/${rel}`, contentType: "image/jpeg" });
});
await page.goto(base);
await page.waitForTimeout(1500);
let sent = 0;
await page.exposeFunction("emit", (b64: string) => {
  ffmpeg.stdin.write(Buffer.from(b64, "base64"));
  sent++;
});

await page.evaluate(
  async ({ shots, times, OW, OH, fps }) => {
    const emit = Reflect.get(window, "emit") as (b: string) => Promise<void>;
    const display = '"Cormorant Garamond Variable", Georgia, serif';
    const body = '"Inter Variable", system-ui, sans-serif';
    await Promise.all([
      document.fonts.load(`700 80px ${display}`),
      document.fonts.load(`500 40px ${body}`),
    ]);
    const canvas = new OffscreenCanvas(OW, OH);
    const g = canvas.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    const keep = new OffscreenCanvas(OW, OH);
    const kg = keep.getContext("2d")!;

    const cache = new Map<string, ImageBitmap>();
    const frame = async (src: string, t: number) => {
      const ts = times[src]!;
      let lo = 0;
      let hi = ts.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (ts[mid]! <= t) lo = mid;
        else hi = mid - 1;
      }
      const key = `${src}/frames/${String(lo).padStart(6, "0")}.jpg`;
      const hit = cache.get(key);
      if (hit) return hit;
      const bmp = await createImageBitmap(await (await fetch(`/__film/${key}`)).blob());
      cache.set(key, bmp);
      if (cache.size > 12) {
        const first = cache.keys().next().value!;
        cache.get(first)!.close();
        cache.delete(first);
      }
      return bmp;
    };
    const ease = (k: number) => k * k * (3 - 2 * k);
    const camAt = (cam: [number, number, number, number][] | undefined, k: number) => {
      if (!cam?.length) return { cx: 0.5, cy: 0.5, z: 1 };
      const j = cam.findIndex((c) => c[0] >= k);
      if (j <= 0) {
        const c = j === 0 ? cam[0]! : cam[cam.length - 1]!;
        return { cx: c[1], cy: c[2], z: c[3] };
      }
      const [p, q] = [cam[j - 1]!, cam[j]!];
      const e = ease((k - p[0]) / (q[0] - p[0]));
      // Zoom eases in log space so the move feels even.
      return {
        cx: p[1] + (q[1] - p[1]) * e,
        cy: p[2] + (q[2] - p[2]) * e,
        z: Math.exp(Math.log(p[3]) + (Math.log(q[3]) - Math.log(p[3])) * e),
      };
    };
    const draw = (bmp: ImageBitmap, c: { cx: number; cy: number; z: number }, alpha: number) => {
      const w = bmp.width / c.z;
      const h = bmp.height / c.z;
      const x = Math.min(bmp.width - w, Math.max(0, c.cx * bmp.width - w / 2));
      const y = Math.min(bmp.height - h, Math.max(0, c.cy * bmp.height - h / 2));
      g.globalAlpha = alpha;
      g.drawImage(bmp, x, y, w, h, 0, 0, OW, OH);
      g.globalAlpha = 1;
    };
    const caption = (text: string, k: number, dur: number) => {
      const a = Math.min(1, (k * dur) / 0.35, ((1 - k) * dur) / 0.35);
      if (a <= 0) return;
      g.save();
      g.globalAlpha = Math.max(0, a);
      const grad = g.createLinearGradient(0, OH * 0.74, 0, OH);
      grad.addColorStop(0, "rgba(8,5,20,0)");
      grad.addColorStop(0.55, "rgba(8,5,20,0.82)");
      grad.addColorStop(1, "rgba(8,5,20,0.94)");
      g.fillStyle = grad;
      g.fillRect(0, OH * 0.74, OW, OH * 0.26);
      g.font = `700 ${Math.round(OH * 0.088)}px ${display}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.shadowColor = "rgba(0,0,0,0.9)";
      g.shadowBlur = OH * 0.012;
      g.fillStyle = "#f6e7b8";
      g.fillText(text, OW / 2, OH * 0.905);
      g.restore();
    };
    const out = async () => {
      const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.95 });
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let s = "";
      for (let i = 0; i < bytes.length; i += 0x8000)
        s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      await emit(btoa(s));
    };

    for (const shot of shots) {
      kg.drawImage(canvas, 0, 0);
      const fade = shot.fade ?? 0;
      if ("title" in shot) {
        const bmp = await frame(shot.over.src, shot.over.t);
        const n = Math.round(shot.dur * fps);
        for (let i = 0; i < n; i++) {
          const k = i / n;
          const tau = i / fps;
          g.drawImage(keep, 0, 0);
          g.save();
          g.globalAlpha = fade ? Math.min(1, tau / fade) : 1;
          g.filter = `blur(${Math.round(OH * 0.012)}px) brightness(0.42) saturate(1.15)`;
          const z = 1.08 + 0.05 * k;
          g.drawImage(bmp, (OW * (1 - z)) / 2, (OH * (1 - z)) / 2, OW * z, OH * z);
          g.filter = "none";
          const a = Math.min(1, tau / 0.5, (shot.dur - tau) / 0.3);
          g.globalAlpha = Math.max(0, a);
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.shadowColor = "rgba(0,0,0,0.85)";
          g.shadowBlur = OH * 0.02;
          g.fillStyle = "#f6e7b8";
          g.font = `700 ${Math.round(OH * 0.22)}px ${display}`;
          g.fillText(shot.title, OW / 2, OH * (shot.sub ? 0.44 : 0.5));
          if (shot.sub) {
            g.fillStyle = "#e9e2f5";
            g.font = `500 ${Math.round(OH * 0.05)}px ${body}`;
            g.fillText(shot.sub, OW / 2, OH * 0.62);
          }
          g.restore();
          await out();
        }
        continue;
      }
      const speed = shot.speed ?? 1;
      const dur = (shot.b - shot.a) / speed + (shot.hold ?? 0);
      const n = Math.round(dur * fps);
      // Sped-up shots blend a few source moments per frame, like a longer shutter.
      const taps = speed >= 3 ? 4 : speed >= 1.7 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const k = i / Math.max(1, n - 1);
        const tau = i / fps;
        const c = camAt(shot.cam, k);
        for (let j = 0; j < taps; j++) {
          const t = Math.min(shot.b, shot.a + (tau + j / taps / fps) * speed);
          draw(await frame(shot.src, t), c, 1 / (j + 1));
        }
        if (fade && tau < fade) {
          g.globalAlpha = 1 - tau / fade;
          g.drawImage(keep, 0, 0);
          g.globalAlpha = 1;
        }
        if (shot.text) caption(shot.text, k, dur);
        await out();
      }
    }
  },
  { shots, times, OW, OH, fps },
);

ffmpeg.stdin.end();
await new Promise((done) => ffmpeg.on("exit", done));
await browser.close();
console.log("frames", sent, "seconds", (sent / fps).toFixed(1), "->", outPath);
