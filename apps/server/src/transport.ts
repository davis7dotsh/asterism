/**
 * `Bun.serve` bridge. `Bun.serve` is called synchronously when `listen` runs (Vercel's Bun
 * runtime detects the server from that call during module startup), and each accepted
 * WebSocket is handed to Effect as a `Socket` through a `SocketServer` service that the RPC
 * server consumes. Also: `GET /health`, a per-connection rate limit, and a message size cap.
 */
import type { Server, ServerWebSocket } from "bun";
import { Array as Arr, Effect, Layer, Queue } from "effect";
import { SocketServer } from "effect/socket";
import * as Socket from "effect/socket/Socket";
import * as NetAddress from "effect/net/NetAddress";

export type TransportOptions = {
  readonly port: number;
  readonly hostname: string;
  /** Max bytes per inbound WebSocket message. */
  readonly maxMessageBytes: number;
  /** Sustained inbound messages per second per connection; excess is delayed, not dropped. */
  readonly ratePerSecond: number;
  readonly burst: number;
};

type Frame = string | Uint8Array;

type Conn = {
  buffer: Array<Frame>;
  closed: Socket.SocketError | undefined;
  wake: (() => void) | undefined;
  tokens: number;
  refilled: number;
};

/** Inbound messages waiting beyond this mean the client ignores backpressure: drop it. */
const MAX_BUFFERED = 400;

const makeSocket = (ws: ServerWebSocket<Conn>, opts: TransportOptions) => {
  const c = ws.data;
  // Token bucket: returns how long to wait before `n` more messages may be processed.
  const take = (n: number) => {
    const now = performance.now();
    c.tokens = Math.min(opts.burst, c.tokens + ((now - c.refilled) / 1000) * opts.ratePerSecond);
    c.refilled = now;
    c.tokens -= n;
    return c.tokens >= 0 ? 0 : (-c.tokens / opts.ratePerSecond) * 1000;
  };
  const pull = Effect.callback<Arr.NonEmptyReadonlyArray<Frame>, Socket.SocketError>((resume) => {
    const attempt = () => {
      const frames = c.buffer;
      if (Arr.isArrayNonEmpty(frames)) {
        c.buffer = [];
        const wait = take(frames.length);
        resume(wait > 0 ? Effect.as(Effect.sleep(wait), frames) : Effect.succeed(frames));
        return true;
      }
      if (c.closed) {
        resume(Effect.fail(c.closed));
        return true;
      }
      return false;
    };
    // `resume` may run the reading fiber synchronously, which can register the next pull,
    // so clear our waker before attempting rather than after.
    const wake = () => {
      c.wake = undefined;
      if (!attempt()) c.wake = wake;
    };
    if (!attempt()) c.wake = wake;
    return Effect.sync(() => {
      c.wake = undefined;
    });
  });
  const write = (chunk: Frame | Socket.CloseEvent) =>
    Effect.sync(() => {
      if (ws.readyState !== 1) return;
      if (typeof chunk === "string") ws.sendText(chunk);
      else if (Socket.isCloseEvent(chunk)) ws.close(chunk.code, chunk.reason);
      else ws.sendBinary(chunk);
    });
  return Socket.make({
    reader: Effect.succeed({ pull, upgrade: () => Effect.void }),
    writer: Effect.succeed({
      write,
      writeAll: (chunks) => Effect.forEach(chunks, write, { discard: true }),
    }),
  });
};

/**
 * Start listening now. Returns the `SocketServer` layer (accepted sockets queue until the
 * RPC server starts) and a hook to install the health check once the app is up.
 */
export const listen = (opts: TransportOptions) => {
  const sockets = Effect.runSync(Queue.unbounded<Socket.Socket>());
  let health: (() => Promise<boolean>) | undefined;
  // On Vercel an instance only runs while a request is in flight, so a health request that
  // arrives during startup must hold the instance open until the app is up, or startup
  // (database connect, migrations) never gets to finish.
  let markReady: () => void = () => {};
  const ready = new Promise<void>((resolve) => {
    markReady = resolve;
  });
  const startupWait = () =>
    Promise.race([ready, new Promise<void>((resolve) => setTimeout(resolve, 45_000))]);

  const server: Server<Conn> = Bun.serve<Conn>({
    port: opts.port,
    hostname: opts.hostname,
    idleTimeout: 120,
    async fetch(req, srv) {
      const url = new URL(req.url);
      if (req.headers.get("upgrade")?.toLowerCase() === "websocket") {
        const data: Conn = {
          buffer: [],
          closed: undefined,
          wake: undefined,
          tokens: opts.burst,
          refilled: performance.now(),
        };
        return srv.upgrade(req, { data })
          ? undefined
          : new Response("WebSocket upgrade failed", { status: 400 });
      }
      if (url.pathname.endsWith("/health") || url.searchParams.has("health")) {
        if (!health) await startupWait();
        const ok = health ? await health().catch(() => false) : false;
        return Response.json(
          { ok },
          { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } },
        );
      }
      return new Response("Asterism server. Connect a WebSocket to any path; GET /health.\n", {
        headers: { "content-type": "text/plain" },
      });
    },
    websocket: {
      maxPayloadLength: opts.maxMessageBytes,
      idleTimeout: 120,
      sendPings: true,
      perMessageDeflate: true,
      open(ws) {
        Queue.offerUnsafe(sockets, makeSocket(ws, opts));
      },
      message(ws, message) {
        const c = ws.data;
        if (c.buffer.length >= MAX_BUFFERED) {
          ws.close(1008, "rate limit");
          return;
        }
        c.buffer.push(message);
        c.wake?.();
      },
      close(ws, code, reason) {
        ws.data.closed = new Socket.SocketError({
          reason: new Socket.SocketCloseError({ code, closeReason: reason }),
        });
        ws.data.wake?.();
      },
    },
  });

  const socketServer = Layer.effect(
    SocketServer.SocketServer,
    Effect.gen(function* () {
      yield* Effect.addFinalizer(() => Effect.promise(() => server.stop(true)));
      return SocketServer.SocketServer.of({
        address: NetAddress.inetAddressFromIpStringUnsafe(
          server.hostname ?? opts.hostname,
          server.port ?? opts.port,
        ),
        run: (handler) =>
          Effect.gen(function* () {
            while (true) {
              const socket = yield* Queue.take(sockets);
              yield* Effect.forkScoped(Effect.scoped(handler(socket)));
            }
          }).pipe(Effect.scoped),
      });
    }),
  );

  return {
    server,
    socketServer,
    setHealth: (check: () => Promise<boolean>) => {
      health = check;
      markReady();
    },
  };
};
