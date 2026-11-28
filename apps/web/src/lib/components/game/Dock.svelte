<!--
  The one status area: whose turn it is, what you can still do, the choice in progress
  (placement, flip, invoke, an open prompt) and, on one line under it, the prompt, a hint or
  the opponent's last move. Three fixed rows; the text changes, the rows never move.
-->
<script lang="ts">
  import { getCard, type Placement } from "@asterism/game";
  import type { Table } from "#lib/game/table.svelte.ts";
  import { KIND_COLOR, OP_LABEL } from "#lib/game/geo.ts";
  import { terms } from "#lib/terms.svelte.ts";

  let { table, width, height, compact = false }: { table: Table; width: number; height: number; compact?: boolean } =
    $props();

  let view = $derived(table.shown!);
  let session = $derived(table.session);
  let winner = $derived(view.winner);
  let seat = $derived(table.seat);
  let me = $derived(seat === null ? null : view.players[seat]);
  let mode = $derived(table.mode);
  let prompt = $derived(table.prompt);
  let tally = $derived(table.tally);
  let waiting = $derived(view.waitingOn !== null && view.waitingOn !== seat ? view.waitingOn : null);
  let mineEmpty = $derived(seat !== null && view.mats[seat].every((s) => s === null));
  /** Nothing left to play or invoke: ending the turn is the move. */
  let done = $derived(table.canEndTurn && table.playable.size === 0 && table.invokable.size === 0);

  const nameOfDef = (def: string | null) => (def ? getCard(def).name : "a hidden card");
  const cardName = (id: string) => {
    for (const m of view.mats) for (const s of m) if (s?.id === id) return nameOfDef(s.def);
    const h = view.hand.find((x) => x.id === id);
    return h ? getCard(h.def).name : table.nameOf(id);
  };
  const plural = (n: number, word: string) => `${word}${n === 1 ? "" : "s"}`;
  const turnOf = (name: string) => (name === "You" ? "Your turn" : `${name}’s turn`);

  let title = $derived.by(() => {
    if (winner === "draw") return "Drawn";
    if (winner !== null) return winner === seat ? "You win" : `${table.seatName(winner)} wins`;
    if (waiting !== null) return `${table.seatName(waiting)} is choosing`;
    if (prompt) return "Your choice";
    return turnOf(table.seatName(view.active));
  });
  let mine = $derived(winner === null ? table.myTurn || !!prompt : winner === seat);

  type Line = { tone: "plain" | "them" | "hint" | "error"; text: string };
  let line = $derived.by((): Line | null => {
    if (session.error) return { tone: "error", text: session.error };
    if (winner === "draw") return { tone: "plain", text: "Turn limit reached" };
    if (winner !== null) return { tone: "plain", text: `${getCard(view.players[winner].greatWork).name} is complete` };
    if (prompt) {
      if (prompt.type === "chooseCell") return { tone: "hint", text: `Choose a lit cell: ${cardName(prompt.card)} moves there` };
      if (prompt.type === "chooseDeckCard") return { tone: "hint", text: "Choose a card from your deck" };
      const picked = view.resolving?.picked;
      if (prompt.op === "swap" && picked) return { tone: "hint", text: `Choose a lit card to swap with ${cardName(picked)}` };
      // What happens to the card you pick, in a few words.
      const first = view.mats.flat().find((s) => s?.id === prompt.options[0]);
      const then: Record<string, string> = {
        move: ", then an empty cell to move it to",
        swap: ", then the card it swaps with",
        rotate: first?.reversed ? ": it turns back upright" : ": it turns reversed",
        flip: first?.face === "down" ? ": it flips face up" : ": it flips face down",
        destroy: ": it goes to its owner’s void",
        bounce: ": it goes back to its owner’s hand",
        ward: ": it blocks the next enemy effect",
        mark: ": it gets a sigil, +1 power",
      };
      const what = then[prompt.op];
      return { tone: "hint", text: `Choose a lit card${what ?? ""}` };
    }
    const said = table.narration;
    if (mode.t === "play") {
      const s = table.ghostSummary;
      if (!s) return { tone: "hint", text: compact ? "Tap a lit cell" : "Click a lit cell, or drag the card there" };
      const breaks = s.lost ? ` · breaks ${s.lost} ${plural(s.lost, "link")}` : "";
      if (s.enemy) return { tone: "plain", text: `Blocker on their mat${breaks}` };
      if (mode.placement === "down") return { tone: "plain", text: `Face-down blocker${breaks}` };
      return {
        tone: "plain",
        text: `${s.gained ? `+${s.gained} ${plural(s.gained, "link")}` : "No links"}${breaks} · ${terms.constellation} of ${s.size} · power ${s.power}`,
      };
    }
    if (mode.t === "invoke") {
      const n = mode.path.length;
      const next = table.nextClick;
      if (!next) return { tone: "hint", text: compact ? "Tap the last card again to invoke" : "Click the next card, or the last card again to invoke" };
      if (next.t === "invoke") return { tone: "hint", text: `Click: invoke ${n === 1 ? "this card" : `these ${n}`}` };
      if (next.t === "cut") return { tone: "hint", text: `Click: cut the path back to ${next.n}` };
      if (next.t === "extend")
        return {
          tone: "hint",
          text: `Click: trace to here, ${next.n} cards${next.of > 1 ? ` · route ${next.ix + 1} of ${next.of}, W for the next` : ""}`,
        };
      return { tone: "hint", text: "Click: start a new path here" };
    }
    if (mode.t === "flip") {
      const s = view.mats[seat ?? 0].find((x) => x?.id === mode.card);
      return { tone: "plain", text: `Flip ${nameOfDef(s?.def ?? null)} face up` };
    }
    if (table.outOfMoves && !table.animating) return { tone: "plain", text: "No moves left · ending your turn" };
    if (seat !== null && table.myTurn) {
      if (mineEmpty && table.playable.size > 0) return { tone: "hint", text: "Drag a card from your hand onto your mat" };
      if (tally.ready > 0 && me?.plays === 0 && tally.invoked === 0)
        return { tone: "hint", text: `${compact ? "Tap" : "Click"} a glowing card to invoke its ${terms.constellation}` };
    }
    // On your turn the opponent's whole turn is recapped above the dock instead.
    if (said && (seat === null || said.seat !== seat) && !(table.myTurn && table.recap.length)) return { tone: "them", text: said.text };
    if (seat !== null && !table.myTurn && waiting === null) return { tone: "plain", text: `${table.seatName(view.active)} is thinking…` };
    return null;
  });

  const PLACEMENTS: ReadonlyArray<[Placement, string, string]> = [
    ["upright", "Upright", ""],
    ["reversed", "Reversed", "R"],
    ["down", "Face down", "F"],
  ];
</script>

<div class={["dock", { compact }]} style:width="{width}px" style:height="{height}px">
  <div class="top">
    <p class={["title", { mine, won: winner !== null && winner === seat }]} role="status">{title}</p>
    {#if seat !== null && winner === null}
      <button
        type="button"
        class={["ui-btn", "end", { "ui-primary": done }]}
        disabled={!table.canEndTurn}
        onclick={() => table.endTurn()}
      >End turn <kbd>E</kbd></button>
    {/if}
  </div>

  <div class="mid">
    {#if winner !== null}
      {#if seat !== null}
        <button type="button" class="ui-btn ui-primary" disabled={session.rematchPending} onclick={() => session.rematch()}>
          {session.rematchPending ? "Waiting for them…" : "Rematch"}
        </button>
        {#if session.changeSetup}
          <button type="button" class="ui-btn" onclick={() => session.changeSetup?.()}>Change deck or rules</button>
        {/if}
      {/if}
      <a href="/" class="ui-btn">Leave</a>
    {:else if prompt}
      <span class="what">
        <i class="dot" style:--k={KIND_COLOR[prompt.kind]}></i>
        <b>{OP_LABEL[prompt.op] ?? prompt.op}</b>
        <span class="from">{cardName(prompt.source)}</span>
      </span>
      {#if prompt.type !== "chooseDeckCard"}
        <button type="button" class="ui-btn push" onclick={() => table.act({ type: "skip" })}>Skip <kbd>S</kbd></button>
      {/if}
    {:else if waiting !== null}
      <!-- Their choice: nothing of yours to show. -->
    {:else if mode.t === "invoke"}
      {@const g = table.invokeGroup}
      {@const n = mode.path.length}
      <span class="what">
        <b>Invoke</b>
        {#if g}<span class="from" title="Power {g.power}">{n} of {g.reach}</span>{/if}
      </span>
      <button type="button" class="ui-btn push" disabled={n < 2} onclick={() => table.undoStep()}>Undo <kbd>Z</kbd></button>
      <button type="button" class="ui-btn" onclick={() => table.cancel()}>Cancel <kbd>Q</kbd></button>
      <button type="button" class="ui-btn ui-primary go" onclick={() => table.confirm()}>Invoke {n} <kbd>R</kbd></button>
    {:else if mode.t === "play"}
      <div class="seg" role="radiogroup" aria-label="Placement">
        {#each PLACEMENTS as [p, label, key] (p)}
          <button
            type="button"
            role="radio"
            aria-checked={mode.placement === p}
            class={{ on: mode.placement === p }}
            disabled={!table.placements.has(p)}
            onclick={() => table.setPlacement(p)}
          >{label}{#if key && !compact}<kbd>{key}</kbd>{/if}</button>
        {/each}
      </div>
    {:else if mode.t === "flip"}
      <div class="seg" role="radiogroup" aria-label="Flip to">
        <button type="button" role="radio" aria-checked={!mode.reversed} class={{ on: !mode.reversed }} onclick={() => table.setPlacement("upright")}>Upright</button>
        <button type="button" role="radio" aria-checked={mode.reversed} class={{ on: mode.reversed }} onclick={() => table.setPlacement("reversed")}>Reversed{#if !compact}<kbd>R</kbd>{/if}</button>
      </div>
      <button type="button" class="ui-btn push" onclick={() => table.cancel()}>Cancel <kbd>Q</kbd></button>
      <button type="button" class="ui-btn ui-primary" onclick={() => table.confirm()}>Flip <kbd>F</kbd></button>
    {:else if me && table.myTurn}
      <span class={["count", { zero: me.plays === 0 }]}><b>{me.plays}</b>{plural(me.plays, "play")} left</span>
      <span class={["count", { zero: tally.ready === 0 }]}>
        <b>{tally.ready}</b>{plural(tally.ready, terms.constellation)} ready{#if tally.invoked > 0 && me.pathBonus === 0}<span class="of">· {tally.invoked} invoked</span>{/if}
      </span>
      {#if view.config.flipCost === "free"}
        <span class={["count", { zero: me.flips === 0 }]}><b>{me.flips}</b>{plural(me.flips, "flip")}</span>
      {/if}
      {#if me.pathBonus > 0}<span class="count"><b>+{me.pathBonus}</b>path</span>{/if}
      {#if me.hexPlays > 0}<span class="count"><b>{me.hexPlays}</b>onto their mat</span>{/if}
    {:else if seat === null}
      <button type="button" class="ui-btn" onclick={() => table.switchSide()}>Watch from {table.seatName(table.opponent())}'s side</button>
    {/if}
  </div>

  <p class={["line", line?.tone]} aria-live="polite">
    {#if line}
      {#if line.tone === "them"}<i class="eye"></i>{/if}<span>{line.text}</span>
    {/if}
  </p>
</div>

<style>
  .dock {
    box-sizing: border-box;
    display: grid;
    grid-template-rows: 40px 36px 1fr;
    row-gap: 3px;
    padding: 0 6px;
    overflow: hidden;
    color: var(--ink);
  }
  .top,
  .mid {
    display: flex;
    align-items: center;
    min-width: 0;
  }
  .top {
    gap: 16px;
  }
  .title {
    margin: 0;
    flex: 1;
    min-width: 0;
    font-family: var(--font-serif);
    font-size: 38px;
    line-height: 40px;
    font-weight: 600;
    color: var(--ink-dim);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .title.mine {
    color: #fff;
  }
  .title.won {
    color: var(--gold-hi);
  }
  .end {
    flex: none;
  }
  /* Same box whether it is the gold primary or the quiet button: becoming the move never shifts it. */
  .dock :global(.ui-btn) {
    padding: 7px 14px;
    white-space: nowrap;
    text-decoration: none;
    font-variant-numeric: tabular-nums;
  }
  .dock .end {
    font-size: 17px;
    padding: 8px 18px;
  }
  kbd {
    font: inherit;
    font-size: 13px;
    font-weight: 500;
    opacity: 0.6;
    margin-left: 2px;
  }
  .mid {
    gap: 10px;
    white-space: nowrap;
  }
  .push {
    margin-left: auto;
  }
  .count {
    display: inline-flex;
    align-items: baseline;
    gap: 7px;
    margin-right: 14px;
    font-size: 16px;
    color: var(--ink);
  }
  .count b {
    font-size: 26px;
    line-height: 1;
    font-weight: 700;
    color: var(--gold-hi);
    font-variant-numeric: tabular-nums;
  }
  .count.zero,
  .count.zero b {
    color: var(--ink-dim);
  }
  .of {
    color: var(--ink-soft);
  }
  .what {
    display: inline-flex;
    align-items: baseline;
    gap: 10px;
    min-width: 0;
    font-size: 16px;
  }
  .what b {
    font-size: 20px;
    font-weight: 600;
    color: #fff;
  }
  .from {
    color: var(--ink-soft);
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* The effect's kind: a dot coloured in by hand. */
  .dot {
    flex: none;
    align-self: center;
    width: 13px;
    height: 13px;
    margin: -1px;
    background: var(--k);
    mask: var(--tx-blob) center / contain no-repeat;
  }
  /* The same drawn control as the kit's Seg: a pencilled box, ruled between its cells, the chosen one burnished gold. */
  .seg {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: 1fr;
    border: 1px solid transparent;
    border-image: var(--px-edge-gold);
    border-radius: var(--radius);
    background: var(--px-hatch-night) #0c081480;
  }
  .seg button {
    position: relative;
    font: inherit;
    font-size: 15px;
    line-height: 1.2;
    color: var(--ink);
    background: transparent;
    border: 0;
    padding: 7px 14px;
    cursor: pointer;
    white-space: nowrap;
  }
  .seg button + button {
    border-left: 1px solid transparent;
  }
  .seg button + button::before {
    content: "";
    position: absolute;
    left: -3px;
    top: 0;
    bottom: 0;
    width: 6px;
    background: var(--px-rule-v) 50% 0 / 6px auto repeat-y;
    pointer-events: none;
  }
  .seg button:first-child {
    border-radius: 3px 0 0 3px;
  }
  .seg button:last-child {
    border-radius: 0 3px 3px 0;
  }
  .seg button:hover:not(:disabled):not(.on) {
    background-image: var(--px-hatch-gold-light);
  }
  .seg .on {
    background: var(--px-burnish-gold) 20px 30px #cfaa58;
    color: #1a0f08;
    font-weight: 600;
  }
  .seg .on::before,
  .seg .on + button::before {
    background-image: var(--px-rule-v-gilt);
  }
  .seg button:disabled {
    cursor: default;
    opacity: 0.45;
  }
  .line {
    margin: 0;
    display: flex;
    align-items: center;
    gap: 9px;
    align-self: start;
    height: 24px;
    min-width: 0;
    font-size: 16px;
    color: var(--ink-soft);
    white-space: nowrap;
  }
  .line span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .line.hint {
    color: #cfe4ff;
  }
  .line.them {
    color: #f6ded6;
  }
  .line.error {
    color: var(--bad);
  }
  .eye {
    flex: none;
    width: 12px;
    height: 12px;
    margin: 0 -2px;
    background: #e0857a;
    mask: var(--tx-lozenge) center / contain no-repeat;
  }

  .compact {
    grid-template-rows: 34px 36px 1fr;
    row-gap: 3px;
    padding: 2px 2px 0;
  }
  .compact .title {
    font-size: 27px;
    line-height: 34px;
  }
  .compact .end {
    font-size: 15px;
    padding: 6px 12px;
  }
  .compact .mid {
    gap: 6px;
  }
  .compact .count {
    margin-right: 6px;
    font-size: 14px;
    gap: 4px;
  }
  .compact .count b {
    font-size: 20px;
  }
  .compact .of {
    display: none;
  }
  .compact .what,
  .compact .line {
    font-size: 14px;
  }
  .compact .seg button {
    padding: 7px 9px;
    font-size: 14px;
  }
</style>
