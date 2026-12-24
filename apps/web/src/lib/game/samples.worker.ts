import { SAMPLES, type SampleName } from "./samples.ts";

/** A sound to work out: its name and note or take, at the rate of the audio device. */
export type Wanted = { readonly name: SampleName; readonly pick: number; readonly rate: number };
export type Drawn = Wanted & { readonly x: Float32Array<ArrayBuffer> };

self.addEventListener("message", ({ data }: MessageEvent<Wanted>) => {
  const x = Float32Array.from(SAMPLES[data.name](data.rate, data.pick));
  const drawn: Drawn = { ...data, x };
  self.postMessage(drawn, { transfer: [x.buffer] });
});
