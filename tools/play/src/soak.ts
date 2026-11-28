/**
 * Bot-vs-bot soak through real servers. Each seat has its own connection (seat 0 to
 * `servers[0]`, seat 1 to `servers[1]`, so two instances test cross-instance sync), keeps its
 * view purely from the `subscribe` stream, and acts when the stream says it is its move.
 * At the end every seat's streamed view must equal a fresh snapshot: any drift is divergence.
 */
import { type Bot, PRESET_DECKS, type Seat, legalActions, stateFromView } from "@asterism/game";
import { type RoomState, type RulesOverrides, isMyMove, makeClient } from "@asterism/protocol";
import { Result } from "effect";
import { isDeepStrictEqual } from "node:util";

export type SoakOptions = {
  readonly servers: readonly [string, string];
  readonly games: number;
  readonly parallel: number;
  readonly bot: Bot;
  readonly rules?: RulesOverrides;
  readonly log: (s: string) => void;
};

type GameResult = {
  readonly code: string;
  readonly winner: string;
  readonly actions: number;
  readonly updates: number;
  readonly updateBytes: number;
  readonly errors: ReadonlyArray<string>;
  readonly ms: number;
};

const playOne = async (o: SoakOptions, index: number): Promise<GameResult> => {
  const started = performance.now();
  const clients = [makeClient(o.servers[0]), makeClient(o.servers[1])] as const;
  const errors: string[] = [];
  let actions = 0;
  let updates = 0;
  let updateBytes = 0;
  const presets = PRESET_DECKS.map((d) => d.id);
  const created = await clients[0].createRoom({
    name: `soak${index}a`,
    deck: { preset: presets[index % presets.length]! },
    ...(o.rules ? { rules: o.rules } : {}),
  });
  if (Result.isFailure(created)) throw new Error(`create: ${created.failure.message}`);
  const { code } = created.success;
  const joined = await clients[1].joinRoom({
    code,
    name: `soak${index}b`,
    deck: { preset: presets[(index + 1) % presets.length]! },
  });
  if (Result.isFailure(joined)) throw new Error(`join: ${joined.failure.message}`);
  const tokens = [created.success.token, joined.success.token] as const;

  const done = Promise.withResolvers<void>();
  const states: [RoomState | null, RoomState | null] = [null, null];
  const busy = [false, false];
  // After acting, wait for the stream to reach the version the server returned.
  const minVersion = [0, 0];
  let finished = false;

  const maybeAct = async (seat: Seat) => {
    const s = states[seat];
    if (busy[seat] || !s?.view || s.version < minVersion[seat]! || !isMyMove(s)) return;
    busy[seat] = true;
    const view = s.view;
    const action = o.bot(view, legalActions(stateFromView(view), seat), actions * 7919 + s.version);
    const r = await clients[seat].act({
      code,
      token: tokens[seat],
      action,
      expectedVersion: s.version,
    });
    busy[seat] = false;
    if (Result.isFailure(r)) {
      const stale = r.failure._tag === "RoomError" && r.failure.code === "StaleVersion";
      if (!stale)
        errors.push(
          `seat ${seat} ${JSON.stringify(action)}: ${r.failure.code} ${r.failure.message}`,
        );
      if (errors.length > 5) done.resolve();
    } else {
      actions++;
      minVersion[seat] = r.success.version;
    }
    void maybeAct(seat);
  };

  const watches = ([0, 1] as const).map((seat) =>
    clients[seat].watch(
      { code, token: tokens[seat] },
      {
        onState: (s, msg) => {
          states[seat] = s;
          if (msg._tag === "Update") {
            updates++;
            updateBytes += JSON.stringify(msg).length;
          }
          if (s.lobby.status === "over" && !finished) {
            finished = true;
            setTimeout(() => done.resolve(), 300);
          }
          void maybeAct(seat);
        },
        onError: (e) => {
          errors.push(`watch ${seat}: ${e.code} ${e.message}`);
          done.resolve();
        },
      },
    ),
  );

  await Promise.all(
    ([0, 1] as const).map((seat) =>
      clients[seat].setReady({ code, token: tokens[seat], ready: true }),
    ),
  );
  const timeout = setTimeout(() => {
    errors.push("timeout after 180s");
    done.resolve();
  }, 180_000);
  await done.promise;
  clearTimeout(timeout);

  // Divergence check: streamed state vs fresh snapshot, per seat, at the same version.
  for (const seat of [0, 1] as const) {
    const snap = await clients[seat].snapshot({ code, token: tokens[seat] });
    // The stream may trail the database briefly under load; give it time to catch up.
    const target = Result.isSuccess(snap) ? snap.success.version : 0;
    const waitStart = performance.now();
    while ((states[seat]?.version ?? 0) < target && performance.now() - waitStart < 10_000)
      await Bun.sleep(20);
    const lag = performance.now() - waitStart;
    if (lag > 1000)
      errors.push(`seat ${seat} stream lagged ${Math.round(lag)}ms behind the database`);
    const mine = states[seat];
    if (Result.isFailure(snap)) errors.push(`snapshot ${seat}: ${snap.failure.message}`);
    else if (!mine) errors.push(`seat ${seat} never synced`);
    else if (mine.version !== snap.success.version)
      errors.push(`seat ${seat} at v${mine.version}, server at v${snap.success.version}`);
    else if (!isDeepStrictEqual(mine.view, snap.success.view))
      errors.push(`seat ${seat} view diverged`);
  }
  for (const w of watches) w.stop();
  await Promise.all(clients.map((c) => c.close()));
  const winner = states[0]?.view?.winner;
  return {
    code,
    winner:
      winner === null || winner === undefined
        ? "none"
        : winner === "draw"
          ? "draw"
          : `P${winner + 1}`,
    actions,
    updates,
    updateBytes,
    errors,
    ms: performance.now() - started,
  };
};

export const soak = async (o: SoakOptions) => {
  o.log(
    `soak: ${o.games} games, ${o.parallel} at a time, seat 0 via ${o.servers[0]}, seat 1 via ${o.servers[1]}`,
  );
  const results: GameResult[] = [];
  let next = 0;
  const started = performance.now();
  const worker = async () => {
    while (next < o.games) {
      const i = next++;
      const r = await playOne(o, i).catch((e: unknown): GameResult => ({
        code: "?",
        winner: "none",
        actions: 0,
        updates: 0,
        updateBytes: 0,
        errors: [String(e)],
        ms: 0,
      }));
      results.push(r);
      o.log(
        `  game ${String(i + 1).padStart(3)} ${r.code} ${r.winner.padEnd(4)} ${String(r.actions).padStart(4)} actions ${Math.round(r.ms)}ms${r.errors.length ? `  ERRORS: ${r.errors.join(" | ")}` : ""}`,
      );
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, o.parallel) }, worker));
  const failed = results.filter((r) => r.errors.length > 0);
  const actions = results.reduce((n, r) => n + r.actions, 0);
  const updates = results.reduce((n, r) => n + r.updates, 0);
  const bytes = results.reduce((n, r) => n + r.updateBytes, 0);
  const wins = (w: string) => results.filter((r) => r.winner === w).length;
  o.log(
    `done in ${((performance.now() - started) / 1000).toFixed(1)}s: ${results.length} games, ${failed.length} with errors, ${actions} actions, P1 ${wins("P1")} / P2 ${wins("P2")} / draw ${wins("draw")} / unfinished ${wins("none")}`,
  );
  o.log(
    `update messages: ${updates}, avg ${Math.round(bytes / Math.max(1, updates))} bytes of JSON each`,
  );
  return failed.length === 0 && wins("none") === 0;
};
