<!--
  The left of the shelf: whose turn it is, what you can still do, the choice in progress
  (placement, flip, invoke, an open prompt) and, on one line under it, what to do next, why a
  click did nothing, or what the opponent did. Three fixed rows; the text changes, the rows
  never move. What to press is in ActionBox.
-->
<script lang="ts">
  import { getCard, type Placement } from "@asterism/game";
  import { renderSymbol } from "@asterism/card-art";
  import { type Table, touch } from "#lib/game/table.svelte.ts";
  import type { Helm } from "#lib/game/helm.svelte.ts";
  import { KIND_COLOR, OP_LABEL } from "#lib/game/geo.ts";
  import { SIGNS, raceOf } from "#lib/game/hud.ts";
  import { terms } from "#lib/terms.svelte.ts";

  let {
    table,
    helm,
    width,
    height,
    compact = false,
    short = false,
  }: { table: Table; helm: Helm; width: number; height: number; compact?: boolean; short?: boolean } = $props();

  let view = $derived(table.shown!);
  let session = $derived(table.session);
  let winner = $derived(view.winner);
  let seat = $derived(table.seat);
  let me = $derived(seat === null ? null : view.players[seat]);
  let mode = $derived(table.mode);
  let prompt = $derived(table.prompt);
  let tally = $derived(table.tally);
  let waiting = $derived(view.waitingOn !== null && view.waitingOn !== seat ? view.waitingOn : null);
  let foe = $derived(table.opponent());

  const nameOfDef = (def: string | null) => (def ? getCard(def).name : "a hidden card");
  const cardName = (id: string) => {
    for (const m of view.mats) for (const s of m) if (s?.id === id) return nameOfDef(s.def);
    const h = view.hand.find((x) => x.id === id);
    return h ? getCard(h.def).name : table.nameOf(id);
  };
  const plural = (n: number, word: string) => `${word}${n === 1 ? "" : "s"}`;
  const turnOf = (name: string) => (name === "You" ? "Your turn" : `${name}’s turn`);
  let tap = $derived(touch ? "Tap" : "Click");

  /** An invoke of yours is playing out: say how far along it is. */
  let playing = $derived(table.animating && table.fxPath && helm.step && table.myTurn ? helm.step : null);
  let keys = $derived(!compact && !touch);
  /** Nothing of yours to show: what they do gets the room. */
  let roomy = $derived(winner === null && !prompt && !table.myTurn);

  let title = $derived.by(() => {
    if (winner === "draw") return "Drawn";
    if (winner !== null) return winner === seat ? "You win" : `${table.seatName(winner)} wins`;
    if (waiting !== null) return `${table.seatName(waiting)} is choosing`;
    if (prompt) return prompt.type === "chooseHandCard" ? "Discard a card" : "Your choice";
    if (playing) return "Invoking";
    if (mode.t === "offer") return "Your offering";
    return turnOf(table.seatName(view.active));
  });
  let mine = $derived(winner === null ? table.myTurn || !!prompt : winner === seat);

  type Line = { tone: "plain" | "them" | "hint" | "error" | "danger"; text: string };

  const promptLine = (p: NonNullable<typeof prompt>): string => {
    if (p.type === "chooseCell") return `Choose a lit cell for ${cardName(p.card)}`;
    if (p.type === "chooseDeckCard") return `Choose a card from your ${p.from === "void" ? "void" : "deck"}`;
    if (p.type === "chooseHandCard") return `Choose the card ${cardName(p.source)} takes from you`;
    const picked = view.resolving?.picked;
    if (p.op === "swap" && picked) return `Choose a lit card to swap with ${cardName(picked)}`;
    // What happens to the card you pick, in a few words.
    const first = view.mats.flat().find((s) => s?.id === p.options[0]);
    const then: Record<string, string> = {
      move: ", then its new cell",
      swap: ", then the one it swaps with",
      rotate: first?.reversed ? ": it turns upright" : ": it turns reversed",
      flip: first?.face === "down" ? ": it flips face up" : ": it flips face down",
      destroy: ": it goes to the void",
      bounce: ": it goes back to hand",
      ward: ": it stops one enemy effect",
      mark: ": it gets a sigil, +1 power",
    };
    return `Choose a lit card${then[p.op] ?? ""}`;
  };

  /** The rules text of the card you hold, on a phone, where the hand is too small to read. */
  let held = $derived.by(() => {
    if (!compact || mode.t !== "play") return "";
    const def = view.hand.find((h) => h.id === mode.card)?.def;
    if (!def) return "";
    const c = getCard(def);
    return `${c.name}: ${mode.placement === "reversed" && c.reversedText ? c.reversedText : c.text}`;
  });

  let foeRace = $derived(raceOf(view, foe));
  let myRace = $derived(seat === null ? null : raceOf(view, seat));
  const steps = (n: number) => (n === 1 ? "one step" : `${n} steps`);

  let line = $derived.by((): Line | null => {
    if (helm.said) return { tone: helm.said.tone === "hint" ? "hint" : "error", text: helm.said.text };
    if (session.error) return { tone: "error", text: session.error };
    if (winner === "draw") return { tone: "plain", text: "The turn limit was reached" };
    if (winner !== null) return { tone: "plain", text: `${getCard(view.players[winner].greatWork).name} is complete` };
    if (prompt) return { tone: "hint", text: promptLine(prompt) };
    // Only a card you make them give up is chosen by them on your turn.
    if (waiting !== null && table.myTurn) return { tone: "plain", text: `${table.seatName(waiting)} picks a card to discard` };
    if (playing) return { tone: "plain", text: playing.index < 0 ? "" : helm.did || cardName(playing.card) };
    if (mode.t === "offer")
      return { tone: "hint", text: "Two under your deck, one more play" };
    if (mode.t === "play") {
      const s = table.ghostSummary;
      if (!s) return { tone: "hint", text: held || (touch ? "Tap a lit cell" : "Click a lit cell, or drag the card there") };
      const breaks = s.lost ? ` · breaks ${s.lost} ${plural(s.lost, "link")}` : "";
      if (s.enemy) return { tone: "plain", text: `Blocker on their mat${breaks}` };
      if (mode.placement === "down") return { tone: "plain", text: `Face-down blocker${breaks}` };
      return {
        tone: "plain",
        text: s.gained
          ? `+${s.gained} ${plural(s.gained, "link")}${breaks} · ${terms.constellation} of ${s.size} · power ${s.power}`
          : `Links to nothing${breaks} · power ${s.power}`,
      };
    }
    if (mode.t === "invoke") {
      if (helm.soloUsed) return { tone: "error", text: helm.soloUsed };
      const next = table.nextClick;
      const n = mode.path.length;
      const g = table.invokeGroup;
      const resonance = view.config.resonance;
      if (!next || next.t === "invoke") {
        if (g && n === g.reach && g.reach < g.cards.length)
          return { tone: "plain", text: `Power ${g.power} reaches ${g.reach} ${plural(g.reach, "card")}` };
        if (table.preview.at(-1)?.twice) return { tone: "hint", text: "Resonance: the last card resolves twice" };
        if (resonance > 0 && n === resonance - 1 && helm.invoke && helm.invoke.most >= resonance)
          return { tone: "hint", text: "One more card and the last resolves twice" };
        if (helm.invoke && n === helm.invoke.most)
          return { tone: "hint", text: `${tap} ${n > 1 ? "the last card" : "it"} again to invoke` };
        return { tone: "hint", text: `${tap} the next card along its links` };
      }
      if (next.t === "cut") return { tone: "hint", text: `${tap} to cut the path back to ${next.n}` };
      if (next.t === "extend")
        return {
          tone: "hint",
          text: `${tap} to trace here, ${next.n} cards${next.of > 1 ? ` · route ${next.ix + 1} of ${next.of}${keys ? ", W for the next" : ""}` : ""}`,
        };
      return { tone: "hint", text: `${tap} to start a new path here` };
    }
    if (mode.t === "flip") {
      const s = view.mats[seat ?? 0].find((x) => x?.id === mode.card);
      return { tone: "plain", text: `Flip ${nameOfDef(s?.def ?? null)} face up` };
    }
    if (seat !== null && table.myTurn) {
      if (foeRace.close)
        return { tone: "danger", text: `${table.seatName(foe)} is ${steps(foeRace.left)} from winning` };
      if (helm.ending) return { tone: "plain", text: "Nothing left to do" };
      if (myRace?.close)
        return { tone: "danger", text: `You are ${steps(myRace.left)} from winning` };
      // Their turn as it was, until your first move; then what to do next.
      const news = table.recap.findLast((l) => l.t === "mine") ?? table.recap.findLast((l) => l.t === "move");
      if (news) return { tone: "them", text: news.text };
      const next = table.advice;
      if (!next) return null;
      return { tone: "hint", text: next.t === "redraw" ? `${tap} a card, then a lit cell` : next.text };
    }
    // Their turn: what they are doing, as it happens.
    const said = table.narration;
    if (said && said.seat === view.active && said.seat !== seat) return { tone: "them", text: said.text };
    if (waiting === null) return { tone: "plain", text: `${table.seatName(view.active)} is thinking…` };
    return null;
  });

  let recap = $derived(table.myTurn && mode.t === "idle" && !prompt && !playing ? table.recap : []);
  let open = $state(false);
  /** The cards a line of theirs names, lit on the board while you point at it. */
  const point = (cards: ReadonlyArray<string>) => (table.fresh = new Set(cards));

  const PLACEMENTS: ReadonlyArray<[Placement, string, string]> = [
    ["upright", "Upright", ""],
    ["reversed", "Reversed", "R"],
    ["down", "Face down", "F"],
  ];
</script>

<div
  class={["dock", { compact, short, roomy }]}
  style:width="{width}px"
  style:height="{height}px"
  style:--k={prompt ? KIND_COLOR[prompt.kind] : null}
>
  <div class="top">
    <p class={["title", { mine, won: winner !== null && winner === seat }]} role="status">{title}</p>
    {#if recap.length > 1 || (recap.length === 1 && line?.tone === "danger")}
      <!-- Everything they did, over the foot of the mats for as long as you look at it. -->
      <div
        class="their"
        role="presentation"
        onpointerenter={(e) => e.pointerType !== "touch" && (open = true)}
        onpointerleave={(e) => {
          if (e.pointerType !== "touch") open = false;
          point([]);
        }}
      >
        <button type="button" class="handle" aria-expanded={open} onclick={() => (open = !open)}>Their turn</button>
        {#if open}
          <ul class="recap">
            {#each recap as l, i (i)}
              <li class={l.t} onpointerenter={() => point(l.cards)}>{l.text}</li>
            {/each}
          </ul>
        {/if}
      </div>
    {/if}
    {#if helm.hints && seat !== null && winner === null}
      <button
        type="button"
        class={["tip", { off: !helm.canHint && !table.hinting, busy: table.hinting }]}
        disabled={!helm.canHint}
        title="Show me a move (H)"
        onclick={() => void helm.hint()}
      >
        <svg viewBox="0 0 22 22" aria-hidden="true"><path d={SIGNS.hint.d} /><path d={SIGNS.hint.again} class="again" /></svg>Hint
      </button>
    {/if}
  </div>

  <div class="mid">
    {#if winner !== null}
      <a href="/" class="ui-btn">Leave</a>
      <button type="button" class="ui-btn" onclick={() => (table.finale = true)}>Result</button>
    {:else if prompt}
      <span class="what">
        <i class="kind">{@html renderSymbol(prompt.kind, { size: 20, color: KIND_COLOR[prompt.kind] })}</i>
        <b>{prompt.type === "chooseHandCard" ? "Discard" : (OP_LABEL[prompt.op] ?? prompt.op)}</b>
        <span class="from">{cardName(prompt.source)}</span>
      </span>
    {:else if playing}
      <span class="what"><b>{Math.max(1, playing.index + 1)} of {playing.of}</b><span class="from">{cardName(playing.card)}</span></span>
    {:else if waiting !== null}
      <!-- Their choice: nothing of yours to show. -->
    {:else if mode.t === "invoke"}
      <span class="what">
        <b>{mode.path.length} {plural(mode.path.length, "card")}</b>
        {#if table.invokeGroup}<span class="from">of {helm.invoke?.most ?? 1} it can reach</span>{/if}
      </span>
      <button type="button" class="ui-btn push" disabled={mode.path.length < 2} onclick={() => table.undoStep()}>Undo{#if keys}<kbd>Z</kbd>{/if}</button>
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
          >{label}{#if key && keys}<kbd>{key}</kbd>{/if}</button>
        {/each}
      </div>
    {:else if mode.t === "flip"}
      <div class="seg" role="radiogroup" aria-label="Flip to">
        <button type="button" role="radio" aria-checked={!mode.reversed} class={{ on: !mode.reversed }} onclick={() => table.setPlacement("upright")}>Upright</button>
        <button type="button" role="radio" aria-checked={mode.reversed} class={{ on: mode.reversed }} onclick={() => table.setPlacement("reversed")}>Reversed{#if keys}<kbd>R</kbd>{/if}</button>
      </div>
    {:else if me && table.myTurn}
      <span class={["count", { zero: me.plays === 0 }]}><b>{me.plays}</b>{plural(me.plays, "play")}</span>
      <span class={["count", { zero: tally.ready === 0 }]}><b>{tally.ready}</b>to invoke</span>
      {#if view.config.flipCost === "free"}
        <span class={["count", { zero: me.flips === 0 }]}><b>{me.flips}</b>{plural(me.flips, "flip")}</span>
      {/if}
      {#if me.pathBonus > 0}<span class="count"><b>+{me.pathBonus}</b>path</span>{/if}
      {#if me.hexPlays > 0}<span class="count"><b>{me.hexPlays}</b>onto theirs</span>{/if}
      {#if table.canUndo}
        <button type="button" class="ui-btn push" onclick={() => table.undoStep()}>Undo{#if keys}<kbd>Z</kbd>{/if}</button>
      {/if}
    {/if}
  </div>

  <div class={["line", line?.tone]}>
    {#if line?.tone === "them"}<i class="eye"></i>{/if}
    <p aria-live="polite">{line?.text ?? ""}</p>
  </div>
</div>

<style>
  .dock {
    position: relative;
    box-sizing: border-box;
    display: grid;
    grid-template-rows: 40px 34px 24px;
    row-gap: 3px;
    padding: 0 4px;
    color: var(--ink);
  }
  .top,
  .mid {
    display: flex;
    align-items: center;
    min-width: 0;
  }
  .title {
    margin: 0;
    flex: 1;
    min-width: 0;
    font-family: var(--font-serif);
    font-size: 36px;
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
  .tip {
    flex: none;
    display: flex;
    align-items: center;
    gap: 5px;
    position: relative;
    padding: 5px 6px;
    font: inherit;
    font-size: 14px;
    color: var(--ink-soft);
    background: none;
    border: 0;
    border-radius: var(--radius);
    cursor: pointer;
  }
  .tip svg {
    width: 17px;
    height: 17px;
    fill: none;
    stroke: var(--gold);
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .tip.busy svg {
    animation: think 1.6s linear infinite;
  }
  @keyframes think {
    to {
      rotate: 1turn;
    }
  }
  .tip:hover:not(:disabled) {
    color: #fff;
    background: var(--px-hatch-gold-light);
  }
  /* Not now: it keeps its place, quietly. */
  .tip.off {
    opacity: 0.35;
    cursor: default;
  }
  .again {
    stroke-width: 0.8;
    opacity: 0.5;
  }
  .dock :global(.ui-btn) {
    padding: 6px 13px;
    white-space: nowrap;
    text-decoration: none;
    font-variant-numeric: tabular-nums;
  }
  kbd {
    font: inherit;
    font-size: 13px;
    font-weight: 500;
    opacity: 0.6;
    margin-left: 6px;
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
    gap: 6px;
    margin-right: 12px;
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
    color: #8f8570;
  }
  .what {
    display: inline-flex;
    align-items: baseline;
    gap: 9px;
    min-width: 0;
    font-size: 16px;
  }
  .what b {
    font-size: 20px;
    font-weight: 600;
    color: var(--k, #fff);
  }
  .from {
    color: var(--ink-soft);
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .kind {
    flex: none;
    align-self: center;
    display: block;
    width: 20px;
    height: 20px;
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
    padding: 6px 13px;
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
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    font-size: 15px;
    color: var(--ink-soft);
  }
  .line p {
    margin: 0;
    flex: 0 1 auto;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* Two rows for what they do: how such a sentence ends is what matters. */
  .roomy .mid {
    display: none;
  }
  .roomy .line {
    grid-row: 2 / 4;
    align-self: end;
    align-items: flex-start;
  }
  .roomy .line p {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    white-space: normal;
    line-height: 20px;
  }
  .roomy .eye {
    margin-top: 4px;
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
  .line.danger {
    color: #ffc46b;
    font-weight: 600;
  }
  .eye {
    flex: none;
    width: 12px;
    height: 12px;
    margin: 0 -2px 0 0;
    background: #e0857a;
    mask: var(--tx-lozenge) center / contain no-repeat;
  }
  /* Holds the slip as well as its handle, so the pointer can go from one to the other. */
  .their {
    flex: none;
    margin-right: 6px;
  }
  .handle {
    flex: none;
    font: inherit;
    font-size: 14px;
    font-weight: 500;
    color: #f0c2b8;
    background: var(--px-underline-gold-soft) 0 100% / auto 6px repeat-x;
    border: 0;
    padding: 1px 0 2px;
    cursor: help;
    position: relative;
  }
  /* A finger needs more than the words. */
  .handle::after,
  .tip::after {
    content: "";
    position: absolute;
    inset: -8px -4px;
  }
  /* What they did, on a scrap of their own oxblood paper. */
  .recap {
    position: absolute;
    left: 0;
    bottom: calc(100% + 2px);
    z-index: 40;
    margin: 0;
    padding: 9px 16px 9px 13px;
    list-style: none;
    font-size: 15px;
    font-weight: 400;
    line-height: 1.4;
    color: #f6ded6;
    background: var(--px-tooth), var(--tx-paper-oxblood), #1c0a12;
    border: 1px solid transparent;
    border-image: var(--tx-edge-salmon);
    border-radius: var(--radius);
    animation: recap 180ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  @keyframes recap {
    from {
      opacity: 0;
      translate: 0 8px;
    }
  }
  .recap li {
    padding-left: 17px;
    position: relative;
    white-space: nowrap;
  }
  .recap .score,
  .recap .more {
    color: #ffd9a0;
  }
  .recap li:hover {
    color: #fff;
  }
  .recap li::before {
    content: "";
    position: absolute;
    left: -1px;
    top: calc(0.7em - 5px);
    width: 11px;
    height: 11px;
    background: #e0857a;
    mask: var(--tx-lozenge) center / contain no-repeat;
  }

  /* On a tall window the main button takes the right end of the first two rows; the line below has two lines to itself. */
  .compact {
    grid-template-rows: 40px 40px 38px;
    row-gap: 4px;
    padding: 0 2px;
  }
  .compact .top,
  .compact .mid {
    margin-right: 140px;
  }
  .compact .title {
    font-size: 27px;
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
  .compact .what {
    font-size: 14px;
  }
  .compact .what b {
    font-size: 17px;
  }
  .compact .line {
    font-size: 14px;
    line-height: 19px;
    align-items: flex-start;
  }
  .compact .line p {
    white-space: normal;
    line-height: 19px;
    max-height: 38px;
  }
  .compact .eye {
    margin-top: 4px;
  }
  .compact .seg button {
    padding: 10px 7px;
    font-size: 13.5px;
  }
  /* A phone on its side: less height, fingers as large. */
  .short {
    grid-template-rows: 30px 40px 22px;
    row-gap: 2px;
  }
  .short .title {
    font-size: 27px;
    line-height: 30px;
  }
  .short .seg button {
    padding: 10px 10px;
  }
  .short .mid :global(.ui-btn) {
    padding: 9px 13px;
  }
</style>
