/**
 * Where commands go: a real server over WebSocket (`makeClient`), or `--local`: the server's
 * `Rooms` service in this process over a JSON file, so separate CLI invocations share rooms.
 */
import { type Client, type RoomState, isMyMove, makeClient } from "@asterism/protocol";
import {
  MemoryDataSchema,
  type MemoryData,
  Rooms,
  RoomStore,
  makeMemoryStore,
} from "@asterism/server";
import { Context, Effect, Layer, Result, Schema } from "effect";
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname } from "node:path";

export type Backend = Pick<
  Client,
  | "hello"
  | "createRoom"
  | "joinRoom"
  | "setDeck"
  | "setRules"
  | "setReady"
  | "act"
  | "snapshot"
  | "emote"
> & {
  readonly kind: "remote" | "local";
  /** Resolve when `done(state)` holds, or with null after `timeoutMs`. */
  readonly waitFor: (
    input: { readonly code: string; readonly token?: string | undefined },
    done: (state: RoomState) => boolean,
    timeoutMs: number,
  ) => Promise<RoomState | null>;
  readonly close: () => Promise<void>;
};

export const remoteBackend = (url: string): Backend => {
  const client = makeClient(url);
  return {
    ...client,
    kind: "remote",
    waitFor: (input, done, timeoutMs) =>
      new Promise((resolve) => {
        let settled = false;
        const finish = (s: RoomState | null) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          w.stop();
          resolve(s);
        };
        const timer = setTimeout(() => finish(null), timeoutMs);
        const w = client.watch(input, {
          onState: (s) => {
            if (done(s)) finish(s);
          },
          onError: () => finish(null),
        });
      }),
    close: () => client.close(),
  };
};

// ---------------------------------------------------------------------------
// Local: one JSON file, a lock file, the real `Rooms` logic.
// ---------------------------------------------------------------------------

const decodeData = Schema.decodeUnknownSync(MemoryDataSchema);

const acquireLock = async (lock: string) => {
  for (let i = 0; i < 400; i++) {
    try {
      closeSync(openSync(lock, "wx"));
      return;
    } catch {
      await Bun.sleep(25);
    }
  }
  // A crashed process left it behind.
  rmSync(lock, { force: true });
  closeSync(openSync(lock, "wx"));
};

export const localBackend = (file: string): Backend => {
  mkdirSync(dirname(file), { recursive: true });
  const lock = `${file}.lock`;

  const run = async <A>(f: (rooms: Rooms["Service"]) => Effect.Effect<A>) => {
    await acquireLock(lock);
    try {
      const saved = existsSync(file) ? decodeData(JSON.parse(readFileSync(file, "utf8"))) : null;
      const data: MemoryData = {
        rooms: { ...saved?.rooms },
        logs: Object.fromEntries(Object.entries(saved?.logs ?? {}).map(([k, v]) => [k, [...v]])),
      };
      const layer = Rooms.layer.pipe(Layer.provide(Layer.effect(RoomStore, makeMemoryStore(data))));
      const value = await Effect.runPromise(
        Effect.scoped(Effect.flatMap(Layer.build(layer), (ctx) => f(Context.get(ctx, Rooms)))),
      );
      writeFileSync(file, JSON.stringify(data));
      return value;
    } finally {
      rmSync(lock, { force: true });
    }
  };

  const call =
    <I, A, E>(pick: (rooms: Rooms["Service"]) => (input: I) => Effect.Effect<A, E>) =>
    (input: I) =>
      run((rooms) => Effect.result(pick(rooms)(input)));

  const snapshot = call((r) => r.snapshot);

  return {
    kind: "local",
    hello: () => Promise.resolve(Result.succeed(undefined)),
    createRoom: call((r) => r.createRoom),
    joinRoom: call((r) => r.joinRoom),
    setDeck: call((r) => r.setDeck),
    setRules: call((r) => r.setRules),
    setReady: call((r) => r.setReady),
    act: call((r) => r.act),
    snapshot,
    emote: call((r) => r.emote),
    waitFor: async (input, done, timeoutMs) => {
      const until = Date.now() + timeoutMs;
      while (Date.now() < until) {
        const s = await snapshot(input);
        if (Result.isFailure(s)) return null;
        const snap = s.success;
        const state: RoomState = { ...snap, log: snap.events };
        if (done(state)) return state;
        await Bun.sleep(150);
      }
      return null;
    },
    close: async () => {},
  };
};

/** The room waits on this seat, or the game is over. */
export const myTurnOrOver = (s: RoomState) =>
  isMyMove(s) || (s.lobby.status === "over" && s.view !== null);
