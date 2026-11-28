import { Seat } from "@asterism/game";
import { Emote, type Role } from "@asterism/protocol";
import { PgClient } from "@effect/sql-pg";
import { Effect, Option, Redacted, Result, Schedule, Schema, Stream } from "effect";
import { Reactivity } from "effect/reactivity";
import { type Change, LogEntry, RoomRow } from "./domain.ts";
import { RoomMissing, RoomStore, type Signal, StoreError } from "./store.ts";

const CHANNEL = "asterism";

/** Idempotent schema. Runs at every startup under an advisory lock, so instances can race. */
const MIGRATIONS = [
  `create table if not exists asterism_rooms (
    code text primary key,
    status text not null,
    rules jsonb not null,
    seats jsonb not null,
    game int not null,
    version int not null,
    state jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`,
  `create index if not exists asterism_rooms_updated on asterism_rooms (updated_at)`,
  `create table if not exists asterism_log (
    code text not null references asterism_rooms (code) on delete cascade,
    version int not null,
    game int not null,
    kind text not null,
    seat smallint,
    action jsonb,
    events jsonb not null,
    created_at timestamptz not null default now(),
    primary key (code, version)
  )`,
  `create table if not exists asterism_presence (
    conn text primary key,
    code text not null,
    role text not null,
    seen_at timestamptz not null default now()
  )`,
  `create index if not exists asterism_presence_code on asterism_presence (code)`,
];

/** Presence rows older than this are ignored (their instance died without cleanup). */
const PRESENCE_TTL_SECONDS = 90;

const decodeRoom = Schema.decodeUnknownEffect(RoomRow);
const decodeLog = Schema.decodeUnknownEffect(Schema.Array(LogEntry));

const storeError = (message: string) => (cause: unknown) => new StoreError({ message, cause });

const SignalPayload = Schema.Union([
  Schema.Struct({ t: Schema.Literal("v"), c: Schema.String, v: Schema.Int }),
  Schema.Struct({ t: Schema.Literal("p"), c: Schema.String }),
  Schema.Struct({ t: Schema.Literal("e"), c: Schema.String, s: Seat, e: Emote }),
]);
const SignalJson = Schema.fromJsonString(SignalPayload);
const encodeSignal = Schema.encodeSync(SignalJson);
const decodeSignal = Schema.decodeUnknownOption(SignalJson);

const toPayload = (s: Exclude<Signal, { _tag: "Resync" }>): typeof SignalPayload.Type =>
  s._tag === "Version"
    ? { t: "v", c: s.code, v: s.version }
    : s._tag === "Presence"
      ? { t: "p", c: s.code }
      : { t: "e", c: s.code, s: s.seat, e: s.emote };

const fromPayload = (p: typeof SignalPayload.Type): Signal =>
  p.t === "v"
    ? { _tag: "Version", code: p.c, version: p.v }
    : p.t === "p"
      ? { _tag: "Presence", code: p.c }
      : { _tag: "Emote", code: p.c, seat: p.s, emote: p.e };

export type PgStoreConfig = {
  /** Pooled URL for queries and transactions. */
  readonly url: string;
  /** Direct URL for LISTEN (poolers in transaction mode drop LISTEN). Defaults to `url`. */
  readonly listenUrl?: string | undefined;
  readonly maxConnections?: number | undefined;
};

/**
 * Postgres `RoomStore`. Rooms hold the full `GameState` and version; every change is one
 * transaction (row lock + version check + log append + `pg_notify`).
 */
export const makePgStore = Effect.fnUntraced(function* (config: PgStoreConfig) {
  const sql = yield* PgClient.make({
    url: Redacted.make(config.url),
    maxConnections: config.maxConnections ?? 10,
    // Safe behind PgBouncer-style transaction poolers.
    prepare: false,
    applicationName: "asterism-server",
    // Serverless Postgres (Neon) can take several seconds to wake from autosuspend.
    connectTimeout: "20 seconds",
  }).pipe(Effect.mapError(storeError("connect")));

  yield* sql
    .withTransaction(
      Effect.gen(function* () {
        yield* sql`select pg_advisory_xact_lock(727274)`;
        for (const m of MIGRATIONS) yield* sql.unsafe(m);
      }),
    )
    .pipe(
      Effect.retry({ times: 5, schedule: Schedule.spaced("1 second") }),
      Effect.mapError(storeError("migrate")),
    );

  const q = <A>(what: string, e: Effect.Effect<A, unknown>) =>
    e.pipe(Effect.mapError(storeError(what)));

  const loadRow = (code: string, lock: boolean) =>
    Effect.gen(function* () {
      const rows = lock
        ? yield* sql`select code, status, rules, seats, game, version, state from asterism_rooms where code = ${code} for update`
        : yield* sql`select code, status, rules, seats, game, version, state from asterism_rooms where code = ${code}`;
      const row = rows[0];
      return row === undefined ? null : yield* decodeRoom(row);
    });

  const insertLog = (code: string, e: LogEntry) =>
    sql`insert into asterism_log (code, version, game, kind, seat, action, events)
        values (${code}, ${e.version}, ${e.game}, ${e.kind}, ${e.seat}, ${sql.json(e.action)}, ${sql.json(e.events)})`;

  const notify = (s: Exclude<Signal, { _tag: "Resync" }>) =>
    sql`select pg_notify(${CHANNEL}, ${encodeSignal(toPayload(s))})`;

  const reactivity = yield* Reactivity.Reactivity;

  // LISTEN on a dedicated (unpooled) connection, reconnecting forever. After each
  // (re)connect a `Resync` tells the hub to reload rooms it watches.
  const signals: Stream.Stream<Signal> = Stream.unwrap(
    Effect.gen(function* () {
      const listener = yield* PgClient.makeClient({
        url: Redacted.make(config.listenUrl ?? config.url),
        applicationName: "asterism-listen",
      });
      const queue = yield* listener.listen(CHANNEL);
      const resync: Signal = { _tag: "Resync" };
      return Stream.make(resync).pipe(
        Stream.concat(
          Stream.fromQueue(queue).pipe(
            Stream.map((n) => decodeSignal(n.payload)),
            Stream.filter(Option.isSome),
            Stream.map((o) => fromPayload(o.value)),
          ),
        ),
      );
    }),
  ).pipe(
    Stream.tapError((e) => Effect.logWarning("LISTEN connection lost, reconnecting", e)),
    Stream.retry(Schedule.spaced("1 second")),
    Stream.orDie,
    Stream.provideService(Reactivity.Reactivity, reactivity),
  );

  return RoomStore.of({
    create: (room, entry) =>
      q(
        "create",
        sql.withTransaction(
          Effect.gen(function* () {
            const inserted = yield* sql`
              insert into asterism_rooms (code, status, rules, seats, game, version, state)
              values (${room.code}, ${room.status}, ${sql.json(room.rules)}, ${sql.json(room.seats)},
                      ${room.game}, ${room.version}, ${sql.json(room.state)})
              on conflict (code) do nothing
              returning code`;
            if (inserted.length === 0) return false;
            yield* insertLog(room.code, entry);
            return true;
          }),
        ),
      ),
    load: (code) => q("load", loadRow(code, false)),
    update: <A, E>(code: string, f: (room: RoomRow) => Result.Result<Change<A>, E>) =>
      sql
        .withTransaction(
          Effect.gen(function* () {
            const room = yield* q("lock", loadRow(code, true));
            if (room === null) return yield* new RoomMissing({ code });
            const r = f(room);
            if (Result.isFailure(r)) return yield* Effect.fail(r.failure);
            const { room: next, entry } = r.success;
            if (next.version !== room.version + 1 || entry.version !== next.version)
              return yield* new StoreError({ message: "version must advance by exactly 1" });
            yield* q(
              "write",
              Effect.all([
                sql`update asterism_rooms set status = ${next.status}, rules = ${sql.json(next.rules)},
                    seats = ${sql.json(next.seats)}, game = ${next.game}, version = ${next.version},
                    state = ${sql.json(next.state)}, updated_at = now()
                    where code = ${code} and version = ${room.version}`,
                insertLog(code, entry),
                // Delivered to listeners on commit, so nobody sees an uncommitted version.
                notify({ _tag: "Version", code, version: next.version }),
              ]),
            );
            return r.success;
          }),
        )
        .pipe(
          Effect.catchTag("SqlError", (e) =>
            Effect.fail(new StoreError({ message: "update", cause: e })),
          ),
        ),
    log: (code, after, limit) =>
      q(
        "log",
        Effect.flatMap(
          sql`select * from (
                select version, game, kind, seat, action, events from asterism_log
                where code = ${code} and version > ${after} order by version desc limit ${limit}
              ) t order by version asc`,
          decodeLog,
        ),
      ),
    signal: (s) => (s._tag === "Resync" ? Effect.void : q("notify", notify(s)).pipe(Effect.asVoid)),
    signals,
    presenceAdd: (conn, code, role: Role) =>
      q(
        "presence",
        sql`insert into asterism_presence (conn, code, role) values (${conn}, ${code}, ${String(role)})
            on conflict (conn) do update set seen_at = now()`,
      ).pipe(Effect.asVoid),
    presenceRemove: (conn) =>
      q("presence", sql`delete from asterism_presence where conn = ${conn}`).pipe(Effect.asVoid),
    presenceTouch: (conns) =>
      conns.length === 0
        ? Effect.void
        : q(
            "presence",
            sql`update asterism_presence set seen_at = now() where conn in ${sql.in(conns)}`,
          ).pipe(Effect.asVoid),
    presence: (code) =>
      q(
        "presence",
        sql<{ role: string; n: number }>`
          select role, count(*)::int as n from asterism_presence
          where code = ${code} and seen_at > now() - make_interval(secs => ${PRESENCE_TTL_SECONDS})
          group by role`,
      ).pipe(
        Effect.map((rows) => {
          const n = (role: string) => rows.find((r) => r.role === role)?.n ?? 0;
          return {
            seats: [n("0") > 0, n("1") > 0] as [boolean, boolean],
            spectators: n("spectator"),
          };
        }),
      ),
    expire: (hours) =>
      q(
        "expire",
        Effect.gen(function* () {
          yield* sql`delete from asterism_presence where seen_at < now() - make_interval(secs => ${PRESENCE_TTL_SECONDS * 4})`;
          const gone =
            yield* sql`delete from asterism_rooms where updated_at < now() - make_interval(hours => ${hours}) returning code`;
          return gone.length;
        }),
      ),
    ping: q("ping", sql`select 1`).pipe(Effect.asVoid),
  });
});
