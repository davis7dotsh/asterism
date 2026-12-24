/** Plain-text rendering of a seat's view, for terminals and agents. */
import {
  type Action,
  type Cell,
  type GameEvent,
  type PlayerView,
  type Seat,
  type Slot,
  activePorts,
  describeEvent,
  getCard,
  goalOf,
  locate,
  previewInvoke,
} from "@asterism/game";
import type { Lobby, Presence, Role, SeatInfo } from "@asterism/protocol";

/** `a1` = column a, row 1 (x 0, y 0). Same as the game log. */
export const cellName = (c: Cell) => `${String.fromCharCode(97 + c.x)}${c.y + 1}`;

export const parseCell = (s: string): Cell | null => {
  const m = /^([a-z])(\d+)$/i.exec(s.trim());
  return m ? { x: m[1]!.toLowerCase().charCodeAt(0) - 97, y: Number(m[2]) - 1 } : null;
};

const P = (seat: Seat) => `P${seat + 1}`;

export const defName = (def: string | null) => {
  if (def === null) return "hidden card";
  const c = getCard(def);
  return c.suit ? `${c.name} (${c.suit})` : c.name;
};

/** Name for a card id as this view knows it. */
export const nameIn = (view: PlayerView) => (id: string) => {
  const hand = view.hand.find((h) => h.id === id);
  if (hand) return defName(hand.def);
  const at = locate(view, id);
  if (at) return at.slot.def ? defName(at.slot.def) : `face-down ${id}`;
  for (const p of view.players) {
    const v = p.void.find((x) => x.id === id);
    if (v) return defName(v.def);
  }
  // An open search shows deck cards.
  const option =
    view.prompt?.type === "chooseDeckCard"
      ? view.prompt.options.find((o) => o.id === id)
      : undefined;
  if (option) return defName(option.def);
  return id;
};

const cardLine = (id: string, def: string) => {
  const c = getCard(def);
  const bits = [
    `${id} ${defName(def)}`,
    c.type !== "lesser" ? c.type : null,
    `ports ${c.ports.join("") || "-"}`,
    `power ${c.power}`,
    c.tags.length ? `tags ${c.tags.join(",")}` : null,
  ].filter(Boolean);
  const text = c.reversedText ? `${c.text} | Reversed: ${c.reversedText}` : c.text;
  return `${bits.join(" · ")}\n      "${text}"`;
};

const CELL_W = 16;
const center = (s: string, w = CELL_W) => {
  const t = s.length > w ? s.slice(0, w) : s;
  const left = Math.floor((w - t.length) / 2);
  return " ".repeat(left) + t + " ".repeat(w - t.length - left);
};

const slotLines = (slot: Slot | null, view: PlayerView): [string, string, string, string] => {
  if (!slot) return [center(""), center("·"), center(""), center("")];
  const ports = activePorts(slot, view.config);
  const has = (p: string) => ports.includes(p as "N");
  const card = slot.def ? getCard(slot.def) : null;
  const short = card
    ? `${card.name.slice(0, 10)}${card.suit ? `.${card.suit.slice(0, 2)}` : ""}`
    : "???";
  const face = slot.face === "down" ? `[down] ${slot.def ? short : "?"}` : short;
  const flags = [
    slot.id,
    slot.reversed ? "R" : null,
    slot.ward ? "W" : null,
    slot.sigils > 0 ? `*${slot.sigils}` : null,
    slot.spent ? "sp" : null,
    card && slot.face === "up" ? `p${card.power}` : null,
  ]
    .filter(Boolean)
    .join(" ");
  const mid = center(face, CELL_W - 2);
  return [
    center(has("N") ? "^" : ""),
    `${has("W") ? "<" : " "}${mid}${has("E") ? ">" : " "}`,
    center(flags),
    center(has("S") ? "v" : ""),
  ];
};

const renderMat = (view: PlayerView, seat: Seat) => {
  const { cols, rows } = view.config;
  const mat = view.mats[seat];
  const out: string[] = [];
  out.push(
    `    ${Array.from({ length: cols }, (_, x) => center(String.fromCharCode(97 + x))).join(" ")}`,
  );
  const rule = `    ${Array.from({ length: cols }, () => "-".repeat(CELL_W)).join("+")}`;
  out.push(rule);
  for (let y = 0; y < rows; y++) {
    const cells = Array.from({ length: cols }, (_, x) =>
      slotLines(mat[y * cols + x] ?? null, view),
    );
    for (let line = 0; line < 4; line++)
      out.push(`${line === 1 ? ` ${y + 1}  ` : "    "}${cells.map((c) => c[line]).join("|")}`);
    out.push(rule);
  }
  return out.join("\n");
};

const progressLine = (view: PlayerView, seat: Seat) => {
  const p = view.players[seat];
  const gw = getCard(p.greatWork);
  return `${P(seat)} Great Work: ${gw.name} [${p.progress.current}/${p.progress.target}] "${gw.text}" (${goalOf(p.greatWork).type})`;
};

export const renderPrompt = (view: PlayerView) => {
  const p = view.prompt;
  if (!p) return null;
  const nm = nameIn(view);
  const head = `PROMPT for you: ${p.op} (${p.kind}) from ${nm(p.source)}`;
  switch (p.type) {
    case "chooseCard":
      // A ward stops the next opposing effect: say which targets have one.
      return `${head}: choose a card: ${p.options.map((o) => `${o} ${nm(o)}${locate(view, o)?.slot.ward ? " [warded]" : ""}`).join(", ")} (or skip)`;
    case "chooseCell":
      return `${head}: choose a cell for ${nm(p.card)} on ${P(p.mat)}'s mat: ${p.options.map(cellName).join(" ")} (or skip)`;
    case "chooseDeckCard":
      return `${head}: choose from your ${p.from ?? "deck"}: ${p.options.map((o) => `${o.id} ${defName(o.def)}`).join(", ")} (or skip)`;
    case "chooseHandCard":
      return `${head}: you must discard. Choose from your hand: ${p.options.map((o) => `${o} ${nm(o)}`).join(", ")} (skip leaves it to chance)`;
  }
};

/** Your own seat shows what you submitted; others show only the public Great Work and size. */
const seatDeck = (s: SeatInfo) => {
  const gw = defName(s.greatWork);
  if (!s.deck) return `${gw}, ${s.deckSize} cards`;
  return "custom" in s.deck ? `custom deck, ${gw}` : `${s.deck.preset}, ${gw}`;
};

export const statusLine = (role: Role, lobby: Lobby, view: PlayerView | null) => {
  if (lobby.status === "lobby" || !view) {
    const seats = lobby.seats
      .map(
        (s, i) =>
          `${P(i === 0 ? 0 : 1)}: ${s ? `${s.name} (${seatDeck(s)})${s.ready ? " ready" : ""}` : "empty"}`,
      )
      .join(" · ");
    return `Lobby. ${seats}. Both seats ready up to start.`;
  }
  if (view.winner !== null) {
    const ready = lobby.seats
      .map((s, i) => `P${i + 1} ${s?.ready ? "ready" : "not ready"}`)
      .join(", ");
    const result =
      view.winner === "draw"
        ? "draw"
        : `${P(view.winner)} wins${role === view.winner ? " (you)" : role === "spectator" ? "" : " (not you)"}`;
    return `Game over: ${result}. Rematch when both are ready (${ready}).`;
  }
  if (view.waitingOn !== null)
    return view.waitingOn === role
      ? "Your move: a prompt is open."
      : `Waiting on ${P(view.waitingOn)} to answer a prompt.`;
  return view.active === role ? "Your move." : `Waiting on ${P(view.active)}.`;
};

export type Rendered = {
  readonly role: Role;
  readonly lobby: Lobby;
  readonly presence: Presence;
  readonly version: number;
  readonly view: PlayerView | null;
  readonly log: ReadonlyArray<GameEvent>;
};

export const renderState = (s: Rendered, logLines = 12) => {
  const out: string[] = [];
  const you = s.role === "spectator" ? "spectating" : `you are ${P(s.role)} (seat ${s.role})`;
  const online = `online: P1 ${s.presence.seats[0] ? "yes" : "no"}, P2 ${s.presence.seats[1] ? "yes" : "no"}${s.presence.spectators ? `, ${s.presence.spectators} watching` : ""}`;
  out.push(`Room ${s.lobby.code} · game ${s.lobby.game} · v${s.version} · ${you} · ${online}`);
  const v = s.view;
  if (!v) {
    out.push(statusLine(s.role, s.lobby, v));
    return out.join("\n");
  }
  out.push(`Turn ${v.turn} · ${P(v.active)} active · ${statusLine(s.role, s.lobby, v)}`);
  const me: Seat = s.role === "spectator" ? 0 : s.role;
  const them: Seat = me === 0 ? 1 : 0;
  for (const seat of [them, me]) {
    const p = v.players[seat];
    out.push("");
    out.push(
      `${P(seat)} mat${seat === me && s.role !== "spectator" ? " (yours)" : ""} · hand ${p.handCount} · deck ${p.deckCount} · void ${p.void.length} · plays ${p.plays}${p.hexPlays ? ` · enemy-mat plays ${p.hexPlays}` : ""}${v.config.flipCost === "free" ? ` · flips ${p.flips}` : ""}${p.pathBonus ? ` · path +${p.pathBonus}` : ""}`,
    );
    out.push(progressLine(v, seat));
    out.push(renderMat(v, seat));
    if (p.constellations.length)
      for (const c of p.constellations)
        out.push(
          `  constellation [${c.cards.join(" ")}] power ${c.power} reach ${c.reach} cards${c.spent ? " (spent)" : ""}`,
        );
    else out.push("  no constellations");
    if (p.void.length)
      out.push(`  void: ${p.void.map((x) => `${x.id} ${defName(x.def)}`).join(", ")}`);
  }
  if (s.role !== "spectator") {
    out.push("");
    out.push(`Your hand (${v.hand.length}):`);
    v.hand.forEach((h, i) => out.push(`  ${i + 1}. ${cardLine(h.id, h.def)}`));
  }
  const prompt = renderPrompt(v);
  if (prompt) out.push("", prompt);
  if (v.resolving?.queue.length)
    out.push(
      `Still resolving: ${v.resolving.queue.map((f) => `${nameIn(v)(f.source)} ${f.effect.op}`).join(", ")}`,
    );
  if (logLines > 0 && s.log.length) {
    out.push("", "Recent log:");
    for (const e of s.log.slice(-logLines)) out.push(`  ${describeEvent(e, nameIn(v))}`);
  }
  out.push(
    "",
    "Legend: ^ > v < ports · R reversed · W ward · *n sigils · sp spent · pN power · [down] face down",
  );
  return out.join("\n");
};

/** One readable line per legal action. Invokes show cells and previewed effects. */
export const describeAction = (view: PlayerView, a: Action) => {
  const nm = nameIn(view);
  const cellOf = (id: string) => {
    const at = locate(view, id);
    return at ? cellName(at.cell) : "?";
  };
  switch (a.type) {
    case "play":
      return `play ${a.card} ${nm(a.card)} at ${cellName(a.cell)}${a.mat !== undefined && a.mat !== view.seat ? " on the ENEMY mat" : ""} ${a.placement === "down" ? "face down" : a.placement}`;
    case "flip":
      return `flip ${a.card} ${nm(a.card)} (${cellOf(a.card)}) face up${a.reversed ? " reversed" : ""}`;
    case "invoke": {
      const preview = previewInvoke(view, view.seat, a.path)
        .map((c) => {
          const fx = c.effects.filter((e) => e.active).map((e) => `${e.text} [${e.kind}]`);
          return fx.length
            ? `${nm(c.card)}: ${fx.join("; ")}${c.twice ? " (twice, by resonance)" : ""}`
            : null;
        })
        .filter(Boolean);
      return `invoke ${a.path.map(cellOf).join(" -> ")} (${a.path.join(" ")})${preview.length ? ` => ${preview.join(" | ")}` : " => nothing"}`;
    }
    case "pickCard": {
      const at = locate(view, a.card);
      return `pick ${a.card} ${nm(a.card)}${at ? ` at ${cellName(at.cell)} on ${P(at.mat)}'s mat` : ""}`;
    }
    case "pickCell":
      return `pick cell ${cellName(a.cell)}`;
    case "skip":
      return view.prompt?.type === "chooseHandCard" ? "discard at random" : "skip the prompt";
    case "skipRest":
      return "skip every choice left on this path";
    case "offer":
      return `offer ${a.cards.map((c) => `${c} ${nm(c)}`).join(" and ")} to play one more card`;
    case "mulligan":
      return "redraw your opening hand";
    case "endTurn":
      return "end turn";
    case "concede":
      return "concede";
  }
};
