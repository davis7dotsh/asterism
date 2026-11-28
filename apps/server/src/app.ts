/**
 * Composition root shared by the long-running server (`src/main.ts`) and the Vercel
 * Function (`api/ws.ts`).
 */
import { AsterismRpcs, PROTOCOL_VERSION } from "@asterism/protocol";
import { BunRuntime } from "@effect/platform-bun";
import { Effect, Layer } from "effect";
import { Reactivity } from "effect/reactivity";
import { RpcSerialization, RpcServer } from "effect/rpc";
import { Rooms, expiryLoop } from "./rooms.ts";
import { RoomStore, makeMemoryStore } from "./store.ts";
import { makePgStore } from "./store-pg.ts";
import { listen } from "./transport.ts";

export type ServerConfig = ReturnType<typeof readConfig>;

const num = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return v === undefined || v === "" || Number.isNaN(n) ? fallback : n;
};

/** Every setting comes from the environment; see README.md. */
export const readConfig = (env: Record<string, string | undefined>) => ({
  port: num(env.PORT, 4510),
  hostname: env.HOST ?? "0.0.0.0",
  databaseUrl: env.DATABASE_URL || undefined,
  listenUrl: env.DATABASE_URL_UNPOOLED || undefined,
  pgMaxConnections: num(env.PG_MAX_CONNECTIONS, 10),
  ttlHours: num(env.ROOM_TTL_HOURS, 72),
  maxMessageBytes: num(env.MAX_MESSAGE_BYTES, 64 * 1024),
  ratePerSecond: num(env.RATE_LIMIT_PER_SEC, 30),
  burst: num(env.RATE_LIMIT_BURST, 60),
});

export const storeLayer = (cfg: ServerConfig) =>
  cfg.databaseUrl
    ? Layer.effect(
        RoomStore,
        makePgStore({
          url: cfg.databaseUrl,
          listenUrl: cfg.listenUrl,
          maxConnections: cfg.pgMaxConnections,
        }),
      ).pipe(Layer.provide(Reactivity.layer))
    : Layer.effect(RoomStore, makeMemoryStore());

export const HandlersLive = AsterismRpcs.toLayer(
  Effect.gen(function* () {
    const rooms = yield* Rooms;
    return AsterismRpcs.of({
      // The client compares versions; the server just reports its own.
      hello: () => Effect.succeed({ protocol: PROTOCOL_VERSION }),
      createRoom: rooms.createRoom,
      joinRoom: rooms.joinRoom,
      setDeck: rooms.setDeck,
      setRules: rooms.setRules,
      setReady: rooms.setReady,
      act: rooms.act,
      snapshot: rooms.snapshot,
      subscribe: rooms.subscribe,
      emote: rooms.emote,
    });
  }),
);

/** Start listening synchronously, then run the app until interrupted. */
export const start = (env: Record<string, string | undefined> = process.env) => {
  const cfg = readConfig(env);
  const transport = listen(cfg);

  const Health = Layer.effectDiscard(
    Effect.gen(function* () {
      const rooms = yield* Rooms;
      transport.setHealth(() =>
        Effect.runPromise(
          rooms.health.pipe(
            Effect.as(true),
            Effect.catch(() => Effect.succeed(false)),
          ),
        ),
      );
      yield* Effect.logInfo(
        `asterism server on ${cfg.hostname}:${transport.server.port}, store: ${cfg.databaseUrl ? "postgres" : "memory"}`,
      );
    }),
  );

  const Rpc = RpcServer.layer(AsterismRpcs).pipe(
    Layer.provide(HandlersLive),
    Layer.provide(RpcServer.layerProtocolSocketServer),
    Layer.provide(transport.socketServer),
    Layer.provide(RpcSerialization.layerJson),
  );

  const App = Layer.mergeAll(Rpc, Health, Layer.effectDiscard(expiryLoop(cfg.ttlHours))).pipe(
    Layer.provide(Rooms.layer),
    Layer.provide(storeLayer(cfg)),
  );

  BunRuntime.runMain(Layer.launch(App));
  return transport.server;
};
