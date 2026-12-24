<!--
  Before a game: the room code to share, the two seats facing each other (each a painting of what
  that player has to build, and whether they are ready), then on the table your deck, the rules
  (the host may change them) and one Ready button.
-->
<script lang="ts">
  import { getCard } from "@asterism/game";
  import { Result } from "effect";
  import { type DeckChoice, roomUrl } from "@asterism/protocol";
  import DeckPicker from "./DeckPicker.svelte";
  import RulesLine from "./RulesLine.svelte";
  import Table from "#lib/theme/Table.svelte";
  import { paintingOf, tintOf } from "#lib/paintings.ts";
  import { loadName, loadSetup, saveName, saveSetup } from "#lib/prefs.ts";
  import { CUSTOM, deckChoice, loadDecks } from "#lib/decks.ts";
  import type { Room } from "#lib/session/room.svelte.ts";
  import { need } from "#lib/theme/pencil.ts";

  need("good");

  let { room }: { room: Room } = $props();

  let s = $derived(room.state!);
  let lobby = $derived(s.lobby);
  /** Includes the host's picks still on their way to the server. */
  let rules = $derived(room.rules ?? lobby.rules);
  let me = $derived(room.seat);
  let link = $derived(roomUrl(location.origin, room.code));
  let copied = $state(false);
  let joinName = $state(loadName());

  const copy = async () => {
    await navigator.clipboard?.writeText(link).catch(() => undefined);
    copied = true;
    setTimeout(() => (copied = false), 1600);
  };

  /** The lobby's deck for taking the open seat; an unplayable one blocks instead of being replaced. */
  const setup = loadSetup();
  const joinDeck = deckChoice(setup.deck, setup.greatWork);
  const joinIssue = Result.isFailure(joinDeck) ? joinDeck.failure : null;

  const join = async (e: SubmitEvent) => {
    e.preventDefault();
    if (Result.isFailure(joinDeck)) return;
    saveName(joinName);
    await room.join(joinName.trim() || "Guest", joinDeck.success);
  };

  /** Your submitted deck as a lobby pick: a preset id, or the built deck it matches. */
  const pickOf = (d: DeckChoice | undefined) => {
    if (!d) return { deck: "", greatWork: null };
    if ("preset" in d) return { deck: d.preset, greatWork: d.greatWork ?? null };
    const same = loadDecks().find(
      (b) => b.greatWork === d.custom.greatWork && b.cards.join() === d.custom.cards.join(),
    );
    return { deck: same ? CUSTOM + same.id : "", greatWork: null };
  };

  const changeDeck = (deck: string, greatWork: string | null) => {
    const choice = deckChoice(deck, greatWork);
    if (Result.isFailure(choice)) return (room.error = choice.failure);
    saveSetup({ ...loadSetup(), deck, greatWork });
    room.setDeck(choice.success);
  };

  let over = $derived(lobby.status === "over");
  /** Seated and not mid-game: you can still change your deck and ready up. */
  let seated = $derived(me !== null && !!lobby.seats[me] && lobby.status !== "playing");
  let pick = $derived(pickOf(room.deck));
</script>

<main>
<div class="pregame">
  <header class="top">
    <div class="room">
      <span class="ui-label">Room code</span>
      <div class="code px-gilt" aria-label="Room code">{room.code}</div>
    </div>
    <div class="share">
      <button type="button" class="ui-btn" onclick={copy}>{copied ? "Link copied" : "Copy invite link"}</button>
      <span class="link">{link}</span>
    </div>
    {#if over && me !== null}
      <button type="button" class="ui-link back" onclick={() => (room.setupOpen = false)}>Back to the last game</button>
    {/if}
  </header>

  <div class="seats">
    {#each [0, 1] as const as seat (seat)}
      {@const info = lobby.seats[seat]}
      {@const present = s.presence.seats[seat]}
      <section class={["seat", { open: !info, ready: info?.ready }]} style:--tint={info ? tintOf(info.greatWork) : undefined}>
        <!-- A deck stays private: only its win condition is shown. -->
        {#if info}
          {#key info.greatWork}<span class="art"><img src={paintingOf(info.greatWork)} alt="" width="480" height="480" /></span>{/key}
        {/if}
        <div class="words">
          <div class="who">
            <span class={["dot", { on: present }]} title={info ? (present ? "Here" : "Away") : undefined}></span>
            <h2 class="ui-h2 name">{info?.name ?? "Open seat"}</h2>
            {#if info}
              <span class="tag">{[me === seat ? "you" : "", seat === 0 ? "host" : ""].filter(Boolean).join(" · ")}</span>
              <span class={["state", { on: info.ready }]}>{info.ready ? "Ready" : "Not ready"}</span>
            {/if}
          </div>
          {#if info}
            <p class="ui-desc">{getCard(info.greatWork).text}</p>
          {:else if me === null}
            <form class="joinform" onsubmit={join}>
              <input class="ui-input" bind:value={joinName} placeholder="Your name" maxlength="32" aria-label="Your name" />
              <button type="submit" class="ui-btn ui-primary" disabled={!!joinIssue}>Take this seat</button>
            </form>
          {:else}
            <p class="ui-desc">Send them the link or the code.</p>
          {/if}
        </div>
      </section>
    {/each}
  </div>
</div>

<Table>
  <div class="head">
    {#if seated}<h2 class="ui-h2">Your deck</h2>{/if}
    <RulesLine {rules} canChange={me === 0 && lobby.status !== "playing"} onchange={(r) => room.setRules(r)} />
  </div>
  {#if seated}
    <DeckPicker deck={pick.deck} greatWork={pick.greatWork} {rules} onchange={changeDeck} />
  {/if}
  <div class="go">
    {#if seated}
      <button
        type="button"
        class={["ui-btn", "ui-big", "readyup", room.ready ? "on" : "ui-primary"]}
        onclick={() => room.setReady(!room.ready)}
      >
        {room.ready ? "Ready · click to wait" : over ? "Ready for the rematch" : "I'm ready"}
      </button>
    {/if}
    <p class="ui-problem problem" aria-live="polite">
      {room.error ?? (me === null && !lobby.seats[1] ? (joinIssue ?? "") : "")}
    </p>
  </div>
</Table>
</main>

<style>
  main {
    display: grid;
    /* The table goes on to the foot of the window. */
    grid-template-rows: auto 1fr;
    min-height: calc(100dvh - 64px);
    overflow-x: clip;
  }
  .pregame {
    box-sizing: border-box;
    width: 100%;
    max-width: var(--page);
    margin: 0 auto;
    padding: 0 var(--gutter);
    font-size: var(--fs-body);
  }
  .top {
    display: flex;
    align-items: flex-end;
    gap: var(--sp-6);
    padding: var(--sp-2) 0 var(--sp-5);
  }
  .room {
    display: flex;
    flex-direction: column;
    gap: var(--sp-1);
  }
  .code {
    font-family: var(--font-serif);
    font-weight: 500;
    font-size: 84px;
    line-height: 0.95;
    letter-spacing: 0.14em;
    font-variant-numeric: lining-nums;
    user-select: all;
  }
  .share {
    display: flex;
    flex-direction: column;
    gap: var(--sp-2);
    align-items: flex-start;
    min-width: 0;
    padding-bottom: 6px;
  }
  .share button {
    /* Both labels fit, so copying never resizes it. */
    min-width: 176px;
  }
  .link {
    max-width: 100%;
    overflow-wrap: anywhere;
    font-size: var(--fs-small);
    color: var(--ink-dim);
    user-select: all;
  }
  .back {
    margin-left: auto;
    padding-bottom: 6px;
  }
  .seats {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--sp-5);
    padding-bottom: 56px;
  }
  /* A player: the painting of what they have to build, giving out into its own dark ground. */
  .seat {
    display: grid;
    grid-template-columns: 170px minmax(0, 1fr);
    height: 132px;
    min-width: 0;
    background: var(--px-sink-night) 0 100% / auto 12px repeat-x, var(--px-tooth), var(--tint);
    border: 1px solid transparent;
    border-image: var(--px-edge-gold);
    border-radius: var(--radius);
  }
  .seat.ready {
    border-image: var(--px-edge-good);
  }
  .seat.open {
    grid-template-columns: minmax(0, 1fr);
    background: var(--px-tooth), #0c0a20b0;
    border-image: var(--px-edge-gold-soft);
  }
  .art {
    min-height: 0;
    overflow: clip;
    border-radius: 3px 0 0 3px;
    mask-image: linear-gradient(90deg, #000 66%, #0000);
  }
  .art img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    animation: settle 700ms cubic-bezier(0.2, 0.7, 0.2, 1);
  }
  @keyframes settle {
    from {
      transform: scale(1.25);
      opacity: 0;
    }
  }
  .words {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: var(--sp-2);
    min-width: 0;
    padding: 0 var(--sp-5) 0 var(--sp-3);
  }
  .open .words {
    padding-left: var(--sp-5);
  }
  .words .ui-desc {
    min-height: 2lh;
  }
  /* The name has a row to itself, so a long one is not cut for the tag and the state under it. */
  .who {
    display: grid;
    grid-template-columns: 21px auto minmax(0, 1fr);
    align-items: baseline;
  }
  .name {
    grid-column: 2 / -1;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .open .name {
    color: var(--ink-dim);
  }
  /* A status light scribbled in with the point: dim while the seat is away. */
  .dot {
    position: relative;
    align-self: center;
    width: 9px;
    height: 9px;
    background: var(--px-dot-off) center / 11px 11px no-repeat;
  }
  .dot.on {
    background-image: var(--px-dot-good);
  }
  .dot.on::after {
    content: "";
    position: absolute;
    inset: -12px;
    background: var(--px-halo-good) center / contain no-repeat;
  }
  .tag {
    grid-area: 2 / 2;
    font-size: var(--fs-small);
    color: var(--ink-dim);
  }
  .tag:not(:empty) {
    margin-right: var(--sp-3);
  }
  .state {
    grid-area: 2 / 3;
    font-size: var(--fs-body);
    font-weight: 500;
    color: var(--ink-dim);
  }
  .state.on {
    color: var(--good);
  }
  .joinform {
    display: flex;
    align-items: center;
    gap: var(--sp-3);
    min-height: 2lh;
  }
  .joinform input {
    flex: 1;
  }
  .head {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    align-items: baseline;
    gap: var(--sp-6);
    padding-bottom: var(--sp-3);
  }
  .head > :global(.line) {
    justify-self: end;
    max-width: 100%;
  }
  .go {
    display: flex;
    align-items: center;
    gap: var(--sp-5);
    padding-top: var(--sp-3);
    min-height: 52px;
  }
  .readyup {
    min-width: 260px;
  }
  /* Ready: the same drawn button burnished in green, a pale green pencil in its top left corner and night in the opposite foot. */
  .readyup.on {
    color: #e2f8e8;
    background-color: #215a3c;
    background-image: var(--ui-glaze, none), var(--px-good-light), var(--px-good-shade), var(--px-burnish-good);
    background-position:
      var(--px-at, 0 0),
      left top,
      right bottom,
      var(--px-at, 0 0);
    background-size: auto;
    background-repeat: repeat, no-repeat, no-repeat, repeat;
    border-image: var(--px-edge-good);
  }
  .readyup.on:hover {
    --ui-glaze: var(--px-hatch-good);
    border-image: var(--px-edge-good);
  }
  .problem {
    min-height: 20px;
  }
  @media (max-width: 600px) {
    .head {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--sp-1);
    }
    .head > :global(.line) {
      justify-self: start;
    }
  }
  @media (max-width: 900px) {
    .seat {
      grid-template-columns: 96px minmax(0, 1fr);
    }
  }
  @media (max-width: 820px) {
    .seats {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--sp-3);
      padding-bottom: 48px;
    }
    .seat {
      height: 118px;
    }
    .words {
      padding-right: var(--sp-3);
    }
    .name {
      font-size: 24px;
    }
    .top {
      flex-direction: column;
      align-items: flex-start;
      gap: var(--sp-4);
    }
    .back {
      margin-left: 0;
    }
    .code {
      font-size: 60px;
    }
    .go {
      flex-direction: column;
      align-items: stretch;
    }
  }
</style>
