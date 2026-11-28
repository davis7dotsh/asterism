import type { Action } from "@asterism/game";
import {
  Cause,
  Context,
  Effect,
  Exit,
  Fiber,
  Layer,
  ManagedRuntime,
  Option,
  Predicate,
  Result,
  Schema,
  Stream,
} from "effect";
import { RpcClient, RpcSerialization } from "effect/rpc";
import type { RpcClientError } from "effect/rpc/RpcClientError";
import { Socket } from "effect/socket";
import { AsterismRpcs } from "./rpc.ts";
import {
  type ActError,
  type DeckChoice,
  type Emote,
  type RoomError,
  type RoomMessage,
  type RulesOverrides,
  PROTOCOL_VERSION,
  type Snapshot,
  roomError,
} from "./schema.ts";
import { type RoomState, applyMessage } from "./sync.ts";

/** The raw Effect RPC client for `AsterismRpcs`. */
export class AsterismClient extends Context.Service<
  AsterismClient,
  RpcClient.FromGroup<typeof AsterismRpcs, RpcClientError>
>()("@asterism/protocol/AsterismClient") {}

/**
 * WebSocket transport with keepalive pings and automatic reconnect (exponential backoff,
 * capped at 5s). Works with the global `WebSocket` (browsers, Bun, Node 22+).
 */
export const layerProtocol = (url: string) =>
  RpcClient.layerProtocolSocket({ retryTransientErrors: true, pingInterval: "10 seconds" }).pipe(
    Layer.provide(Socket.layerWebSocket(url, { openTimeout: "10 seconds" })),
    Layer.provide(Socket.layerWebSocketConstructorGlobal),
    Layer.provide(RpcSerialization.layerJson),
  );

/** Effect layer for `AsterismClient` against a `ws://` / `wss://` URL. */
export const layerClient = (url: string) =>
  Layer.effect(AsterismClient, RpcClient.make(AsterismRpcs)).pipe(
    Layer.provide(layerProtocol(url)),
  );

const unavailable = (e: RpcClientError) =>
  roomError("Unavailable", `Connection problem: ${e.reason._tag}`);

/** This client and the server speak different protocol versions. Permanent: reload. */
export const outdatedError = roomError(
  "Outdated",
  "The game was updated. Refresh the page (or update the CLI) to keep playing.",
);

/**
 * A defect that means the other side speaks another protocol version: the server does not
 * know an RPC (it is older), or a message from it does not decode (it is newer).
 * Transport problems are failures, never defects, so they are not confused with this.
 */
const isMismatch = (cause: Cause.Cause<unknown>) =>
  cause.reasons.some((r) => {
    if (!Cause.isDieReason(r)) return false;
    const d = r.defect;
    return (
      Schema.isSchemaError(d) ||
      (Predicate.hasProperty(d, "_tag") && d._tag === "SchemaError") ||
      (Predicate.isString(d) && d.startsWith("Unknown request tag"))
    );
  });

/** Turn version-mismatch defects into the `Outdated` room error. */
const mismatchAsOutdated = <A, E, R>(e: Effect.Effect<A, E, R>) =>
  Effect.catchCause(e, (cause): Effect.Effect<never, E | RoomError> =>
    isMismatch(cause) ? Effect.fail(outdatedError) : Effect.failCause(cause),
  );

/**
 * Version handshake: fails with `Outdated` when the server's `PROTOCOL_VERSION` differs
 * from this client's (or the server predates the handshake). `watchRoom` runs it before
 * every (re)subscribe, so a deploy that changes the protocol is noticed on reconnect.
 */
export const handshake = (client: AsterismClient["Service"]) =>
  mismatchAsOutdated(client.hello({ protocol: PROTOCOL_VERSION })).pipe(
    Effect.flatMap(({ protocol }) =>
      protocol === PROTOCOL_VERSION ? Effect.void : Effect.fail(outdatedError),
    ),
  );

/** Connection status reported by `watch`. */
export type ConnectionStatus = "connecting" | "live" | "reconnecting" | "stopped";

export type WatchHandlers = {
  /** Every applied message. `events` are new game events, for animation and logs. */
  readonly onState: (state: RoomState, msg: RoomMessage) => void;
  readonly onStatus?: (status: ConnectionStatus) => void;
  /** A permanent problem (unknown room, bad token). Watching stops. */
  readonly onError?: (error: RoomError) => void;
};

export type Watch = {
  /** Stop watching and close the stream. */
  readonly stop: () => void;
  /** Current state, null until the first snapshot. */
  readonly current: () => RoomState | null;
};

const PERMANENT: ReadonlyArray<RoomError["code"]> = ["NotFound", "BadToken", "Outdated"];

/**
 * Keep a `RoomState` in sync with the server: subscribe, apply updates, and on a gap or a
 * dropped connection resubscribe with `since` (backoff 250ms → 5s) to resume by version.
 */
export const watchRoom = (
  client: AsterismClient["Service"],
  input: { readonly code: string; readonly token?: string | undefined },
  handlers: WatchHandlers,
) => {
  let state: RoomState | null = null;
  let attempt = 0;
  const status = (s: ConnectionStatus) => handlers.onStatus?.(s);

  const once = Effect.suspend(() => {
    const since = state?.version;
    let resumed = since !== undefined;
    const stream = client
      .subscribe({
        code: input.code,
        ...(input.token ? { token: input.token } : {}),
        ...(since !== undefined ? { since } : {}),
      })
      .pipe(
        Stream.runForEach((msg) => {
          const r = applyMessage(state, msg, resumed);
          if (msg._tag === "Snapshot") {
            resumed = false;
            attempt = 0;
            status("live");
          }
          if (r._tag === "Gap") return Effect.fail({ _tag: "Gap" as const });
          state = r.state;
          handlers.onState(r.state, msg);
          return Effect.void;
        }),
      );
    return Effect.andThen(handshake(client), mismatchAsOutdated(stream));
  });

  // Resubscribe forever (the stream only ends when the server goes away), except on a
  // permanent room error. Backoff 250ms doubling to 5s, reset by every snapshot.
  // Any end of the stream is retried: failures, server-side interruption (an instance
  // shutting down) and defects alike. Only our own interruption (`stop()`) ends the loop.
  const loop: Effect.Effect<void> = Effect.gen(function* () {
    while (true) {
      const exit = yield* Effect.exit(once);
      const error = Exit.isFailure(exit) ? Cause.findErrorOption(exit.cause) : Option.none();
      if (
        Option.isSome(error) &&
        error.value._tag === "RoomError" &&
        PERMANENT.includes(error.value.code)
      ) {
        handlers.onError?.(error.value);
        return;
      }
      status("reconnecting");
      yield* Effect.sleep(Math.min(5000, 250 * 2 ** attempt++));
    }
  });

  return loop.pipe(
    Effect.ensuring(Effect.sync(() => status("stopped"))),
    Effect.as({ current: () => state }),
  );
};

/**
 * A ready-made Promise API over one WebSocket connection, for the browser and Bun alike.
 * Every call resolves to a `Result` (never rejects for expected failures). Connection
 * problems come back as `RoomError` with code `Unavailable`.
 *
 *     const client = makeClient("ws://host:port/rpc")
 *     const r = await client.createRoom({ name: "Ada", deck: { preset: "orrery" } })
 *     if (Result.isSuccess(r)) localStorage.setItem(tokenKey(r.success.code), r.success.token)
 *     const w = client.watch({ code, token }, { onState: (s) => render(s) })
 */
export const makeClient = (url: string) => {
  const runtime = ManagedRuntime.make(layerClient(url));

  const call = <A, E>(f: (c: AsterismClient["Service"]) => Effect.Effect<A, E | RpcClientError>) =>
    runtime.runPromise(
      mismatchAsOutdated(AsterismClient.use(f)).pipe(
        Effect.catchIf(isClientError, (e) => Effect.fail(unavailable(e))),
        Effect.result,
      ),
    );

  return {
    // createRoom and joinRoom shake hands first: a page from before a protocol change must
    // never make a room or take a seat on the new server, only learn it is outdated.
    /** Version handshake: `Result<void, RoomError>`, `Outdated` on a protocol mismatch. */
    hello: () => call(handshake),
    createRoom: (input: {
      readonly name: string;
      readonly deck: DeckChoice;
      readonly rules?: RulesOverrides;
    }) => call((c) => Effect.andThen(handshake(c), c.createRoom(input))),
    joinRoom: (input: {
      readonly code: string;
      readonly name: string;
      readonly deck: DeckChoice;
    }) => call((c) => Effect.andThen(handshake(c), c.joinRoom(input))),
    setDeck: (input: {
      readonly code: string;
      readonly token: string;
      readonly deck: DeckChoice;
    }) => call((c) => c.setDeck(input)),
    setRules: (input: {
      readonly code: string;
      readonly token: string;
      readonly rules: RulesOverrides;
    }) => call((c) => c.setRules(input)),
    setReady: (input: { readonly code: string; readonly token: string; readonly ready: boolean }) =>
      call((c) => c.setReady(input)),
    act: (input: {
      readonly code: string;
      readonly token: string;
      readonly action: Action;
      readonly expectedVersion?: number;
    }): Promise<Result.Result<{ readonly version: number }, ActError>> => call((c) => c.act(input)),
    snapshot: (input: {
      readonly code: string;
      readonly token?: string;
      readonly since?: number;
    }): Promise<Result.Result<Snapshot, RoomError>> => call((c) => c.snapshot(input)),
    emote: (input: { readonly code: string; readonly token: string; readonly emote: Emote }) =>
      call((c) => c.emote(input)),
    /** Live room state with automatic resume. Call `stop()` when done. */
    watch: (
      input: { readonly code: string; readonly token?: string | undefined },
      handlers: WatchHandlers,
    ): Watch => {
      let state: RoomState | null = null;
      const fiber = runtime.runFork(
        AsterismClient.use((c) =>
          watchRoom(c, input, {
            ...handlers,
            onState: (s, m) => {
              state = s;
              handlers.onState(s, m);
            },
          }),
        ),
      );
      handlers.onStatus?.("connecting");
      return {
        stop: () => {
          runtime.runFork(Fiber.interrupt(fiber));
        },
        current: () => state,
      };
    },
    /** Close the connection. */
    close: () => runtime.dispose(),
  };
};

export type Client = ReturnType<typeof makeClient>;

const isClientError = (e: unknown): e is RpcClientError =>
  typeof e === "object" && e !== null && "_tag" in e && e._tag === "RpcClientError";
