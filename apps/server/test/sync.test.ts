import { describe, expect, test } from "vite-plus/test";
import { Result } from "effect";
import { DEFAULT_RULES, actingSeat, legalActions, randomBot } from "@asterism/game";
import { type Role, applyMessage } from "@asterism/protocol";
import * as Domain from "../src/domain.ts";

const seatRow = (name: string, preset: string) => ({
  name,
  deck: { preset },
  ready: false,
  tokenHash: name,
});

/** Play a random game through the pure room transitions, keeping every role synced by messages. */
const playRoom = (seed: number) => {
  let { room } = Domain.newRoom("TEST1", DEFAULT_RULES, seatRow("a", "orrery"));
  const log: Domain.LogEntry[] = [];
  const step = (r: Result.Result<Domain.Change<unknown>, unknown>) => {
    if (Result.isFailure(r)) throw new Error(JSON.stringify(r.failure));
    room = r.success.room;
    log.push(r.success.entry);
  };
  step(Domain.join(room, seatRow("b", "unmaking")));
  step(Domain.setReady(room, 0, true, `s${seed}`));
  step(Domain.setReady(room, 1, true, `s${seed}`));

  const presence = { seats: [true, true] as const, spectators: 1 };
  const roles: ReadonlyArray<Role> = [0, 1, "spectator"];
  const clients = roles.map((role) => {
    const snap = Domain.snapshotOf(room, role, presence, log);
    const applied = applyMessage(null, snap);
    if (applied._tag !== "Applied") throw new Error("gap");
    return { role, synced: Domain.syncedOf(snap), state: applied.state };
  });

  for (let i = 0; i < 3000 && room.state && room.state.winner === null; i++) {
    const seat = actingSeat(room.state)!;
    const action = randomBot(
      Domain.viewOf(room.state, seat)!,
      legalActions(room.state, seat),
      seed * 31 + i,
    );
    const before = room.version;
    step(Domain.act(room, seat, action, before));
    const entries = log.filter((e) => e.version > before);
    for (const c of clients) {
      const { msg, synced } = Domain.catchUp(c.synced, room, entries, c.role, presence);
      const applied = applyMessage(c.state, msg);
      if (applied._tag !== "Applied") throw new Error("gap");
      c.synced = synced;
      c.state = applied.state;
    }
  }
  return { room, clients };
};

describe("room sync", () => {
  test("patched views equal fresh views for both seats and spectators", () => {
    for (const seed of [1, 2, 3]) {
      const { room, clients } = playRoom(seed);
      expect(room.status).toBe("over");
      for (const c of clients) expect(c.state.view).toEqual(Domain.viewOf(room.state, c.role));
    }
  });

  test("spectators never see hands, prompts or face-down identities", () => {
    const { clients } = playRoom(4);
    const spectator = clients.find((c) => c.role === "spectator")!;
    const view = spectator.state.view!;
    expect(view.hand).toEqual([]);
    expect(view.prompt).toBeNull();
    for (const mat of view.mats)
      for (const s of mat) if (s?.face === "down") expect(s.def).toBeNull();
    for (const e of spectator.state.log)
      if (e.type === "drew" || e.type === "searched") expect(e.def).toBeNull();
  });

  test("a stale expected version is rejected before anything else", () => {
    const { room } = playRoom(5);
    const r = Domain.act(room, 0, { type: "endTurn" }, room.version - 1);
    expect(Result.isFailure(r) && r.failure.code).toBe("StaleVersion");
  });
});
