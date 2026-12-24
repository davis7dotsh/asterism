<!--
  Lobby. The table is laid: the chosen deck held up over it in the orrery, the eight decks on the
  cloth. One gold button, and which it is depends on what this browser has done so far: learn to
  play, then practise, then pick a game back up. Playing a friend and practice each open a dialog.
-->
<script lang="ts">
  import { goto } from "$app/navigation";
  import { Result } from "effect";
  import { PRESET_DECKS } from "@asterism/game";
  import { normalizeCode, tokenKey } from "@asterism/protocol";
  import DeckHero from "#lib/ui/DeckHero.svelte";
  import DeckPicker from "#lib/ui/DeckPicker.svelte";
  import DeckTile from "#lib/ui/DeckTile.svelte";
  import RulesLine from "#lib/ui/RulesLine.svelte";
  import Dialog from "#lib/ui/Dialog.svelte";
  import Nav from "#lib/ui/Nav.svelte";
  import Seg from "#lib/ui/Seg.svelte";
  import Wordmark from "#lib/ui/Wordmark.svelte";
  import Table from "#lib/theme/Table.svelte";
  import { loadBot, loadName, loadSetup, saveBot, saveName, saveSetup } from "#lib/prefs.ts";
  import { BOT_OPTIONS, practiceHref } from "#lib/setup.ts";
  import { deckChoice, deckOf, showpieces } from "#lib/decks.ts";
  import { phraseOf } from "#lib/goals.ts";
  import { warmPaintings } from "#lib/paintings.ts";
  import { rulesDiff } from "#lib/rules.ts";
  import { getClient } from "#lib/realtime.ts";
  import { lessonsDone } from "#lib/lessons/done.svelte.ts";
  import { loadPractice } from "#lib/session/local.svelte.ts";

  const initial = loadSetup();
  let name = $state(loadName());
  let deck = $state(initial.deck);
  let greatWork = $state<string | null>(initial.greatWork);
  let vs = $state(initial.vs);
  let rules = $state.raw(initial.rules);
  let code = $state("");
  let busy = $state<"create" | "join" | null>(null);
  let problem = $state("");
  const saved = loadPractice();
  const canResume = saved !== null && saved.state.winner === null;
  const newcomer = saved === null && lessonsDone.count === 0;
  /** Gentle until you have beaten it. */
  let bot = $state(loadBot() ?? (saved && saved.state.winner === saved.setup.seat ? "steady" : "gentle"));
  /** `?practice` comes from a game's "Change deck". */
  let open = $state<"practice" | "friend" | null>(new URL(location.href).searchParams.has("practice") ? "practice" : null);

  let who = $derived(name.trim() || "Guest");

  const remember = () => {
    saveName(name);
    saveSetup({ deck, greatWork, vs, rules });
  };

  /** The deck this seat would submit, or why the selected one can't be played: never a stand-in. */
  let picked = $derived(deckChoice(deck, greatWork));
  let deckIssue = $derived(Result.isFailure(picked) ? picked.failure : null);
  /** What the orrery shows. A deck that is gone leaves the first one there. */
  let shown = $derived(deckOf(deck, greatWork) ?? PRESET_DECKS[0]!);

  const close = () => {
    open = null;
    problem = "";
  };

  const create = async () => {
    if (Result.isFailure(picked)) return;
    remember();
    busy = "create";
    const r = await getClient().createRoom({ name: who, deck: picked.success, rules: rulesDiff(rules) });
    busy = null;
    if (Result.isFailure(r)) return (problem = r.failure.message);
    localStorage.setItem(tokenKey(r.success.code), r.success.token);
    await goto(`/room/${r.success.code}`);
  };

  const join = async (e: SubmitEvent) => {
    e.preventDefault();
    const c = normalizeCode(code);
    if (c.length < 4) return (problem = "Room codes have five letters");
    remember();
    // Already seated here (e.g. another tab): just go back in.
    if (localStorage.getItem(tokenKey(c))) return goto(`/room/${c}`);
    if (Result.isFailure(picked)) return;
    busy = "join";
    const r = await getClient().joinRoom({ code: c, name: who, deck: picked.success });
    busy = null;
    if (Result.isFailure(r)) {
      // Full or started: watch instead.
      if (r.failure._tag === "RoomError" && r.failure.code === "RoomFull") return goto(`/room/${c}`);
      return (problem = r.failure.message);
    }
    localStorage.setItem(tokenKey(r.success.code), r.success.token);
    await goto(`/room/${r.success.code}`);
  };

  const practice = () => {
    if (deckIssue) return;
    remember();
    saveBot(bot);
    void goto(practiceHref({ deck, vs, gw: greatWork, rules, bot }));
  };
</script>

{#snippet practiceButton(label: string, gold = false)}
  <button type="button" class={["ui-btn", "ui-big", { "ui-primary": gold }]} disabled={!!deckIssue} onclick={() => (open = "practice")}>
    {label}
  </button>
{/snippet}
{#snippet friendButton()}
  <button type="button" class="ui-btn ui-big" disabled={!!deckIssue} onclick={() => (open = "friend")}>Play a friend</button>
{/snippet}

<Nav />
<main>
  <section class="hero">
    <div class="play">
      <h1><Wordmark size={78} /></h1>
      <!-- Three places, always filled, so what is in them never moves the page. -->
      <div class="acts">
        {#if newcomer}
          <a class="ui-btn ui-primary ui-big" href="/learn">Learn to play</a>
          {@render practiceButton("Practice")}
          {@render friendButton()}
        {:else if canResume}
          <a class="ui-btn ui-primary ui-big" href="/practice">Resume practice</a>
          {@render practiceButton("New practice")}
          {@render friendButton()}
        {:else}
          {@render practiceButton("Practice", true)}
          {@render friendButton()}
          <a class="ui-btn ui-big" href="/learn">Learn to play</a>
        {/if}
      </div>
      <div class="more">
        {#if canResume}<a class="ui-link" href="/learn">Learn to play</a>{/if}
        <a class="ui-link" href="/cards#rules">How to play</a>
        <a class="ui-link" href="/cards">All cards</a>
      </div>
    </div>
    <div class="held"><DeckHero greatWork={shown.greatWork} cards={shown.cards} /></div>
  </section>

  <Table>
    <div class="head">
      <h2 class="ui-h2">Your deck</h2>
      <RulesLine
        {rules}
        howTo={false}
        onchange={(r) => {
          rules = r;
          remember();
        }}
      />
    </div>
    <DeckPicker
      {deck}
      {greatWork}
      {rules}
      issue={deckIssue}
      onnear={(pick) => {
        const d = deckOf(pick, null);
        if (d) void warmPaintings([d.greatWork, ...showpieces(d.cards, 4)]);
      }}
      onchange={(d, g) => {
        deck = d;
        greatWork = g;
        remember();
      }}
    />
  </Table>
</main>

{#if open === "practice"}
  <Dialog title="Practice" width={720} onclose={close}>
    <div class="form">
      <span class="ui-label">Bot</span>
      <Seg label="Bot" options={BOT_OPTIONS} value={bot} onchange={(b) => (bot = b)} />
      <span class="ui-label">Bot's deck</span>
      <div class="foes" role="radiogroup" aria-label="Bot's deck">
        {#each PRESET_DECKS as d (d.id)}
          <DeckTile
            id={`vs ${d.id}`}
            name={d.name}
            greatWork={d.greatWork}
            note={phraseOf(d.greatWork, rules)}
            chosen={d.id === vs}
            onpick={() => {
              vs = d.id;
              remember();
            }}
          />
        {/each}
      </div>
    </div>
    {#snippet actions()}
      <span class="mine">You play {shown.name}</span>
      <button type="button" class="ui-btn ui-primary" onclick={practice}>Start</button>
    {/snippet}
  </Dialog>
{:else if open === "friend"}
  <Dialog title="Play a friend" width={480} onclose={close}>
    <div class="form">
      <label class="field">
        <span class="ui-label">Your name</span>
        <input
          class="ui-input"
          bind:value={name}
          maxlength="32"
          placeholder="Guest"
          autocomplete="nickname"
          onchange={() => saveName(name)}
        />
      </label>
      <button type="button" class="ui-btn ui-primary ui-big" disabled={busy !== null} onclick={create}>
        {busy === "create" ? "Opening a room…" : "Create a room"}
      </button>
      <div class="or"><span>or join one</span></div>
      <form class="join" onsubmit={join}>
        <input
          class="ui-input"
          bind:value={code}
          placeholder="Room code"
          maxlength="5"
          autocapitalize="characters"
          spellcheck="false"
          aria-label="Room code"
        />
        <button type="submit" class="ui-btn ui-big" disabled={busy !== null || code.trim().length === 0}>
          {busy === "join" ? "Joining…" : "Join"}
        </button>
      </form>
      <p class="ui-problem problem" aria-live="polite">{problem}</p>
    </div>
  </Dialog>
{/if}

<style>
  main {
    font-size: var(--fs-body);
    overflow-x: clip;
    display: grid;
    /* The table takes what it needs at the foot of the window; the deck is held up in the rest. */
    grid-template-rows: minmax(290px, 1fr) auto;
    min-height: calc(100dvh - 64px);
  }
  .hero {
    /* As wide as the space over the table is tall lets the dial be: the dial is 0.72 of this. */
    --held: clamp(420px, (100dvh - 340px) * 1.18, 860px);
    box-sizing: border-box;
    width: 100%;
    max-width: var(--page);
    margin: 0 auto;
    padding: 0 var(--gutter);
    display: grid;
    grid-template-columns: 400px minmax(0, 1fr);
    align-items: center;
    gap: var(--sp-7);
  }
  @media (min-width: 1700px) {
    main {
      --page: 1480px;
    }
  }
  .play {
    display: flex;
    flex-direction: column;
    gap: var(--sp-5);
    padding-bottom: var(--sp-6);
  }
  h1 {
    margin: 0;
    font-weight: inherit;
  }
  .acts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--sp-3);
  }
  .acts > :global(:first-child) {
    grid-column: 1 / -1;
    padding-block: 18px;
    font-size: 19px;
  }
  .more {
    display: flex;
    gap: var(--sp-5);
  }
  /* The drawing reaches past its row above and below; only the dial has to fit. */
  .held {
    position: relative;
    align-self: stretch;
    z-index: -1;
  }
  .held > :global(*) {
    position: absolute;
    left: 55%;
    top: 47%;
    width: var(--held);
    translate: -50% -50%;
  }
  .head {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    align-items: baseline;
    justify-items: end;
    gap: var(--sp-6);
    padding-bottom: var(--sp-3);
  }
  .form {
    display: flex;
    flex-direction: column;
    gap: var(--sp-3);
    padding-top: var(--sp-4);
  }
  .form :global(.seg) {
    --seg-cols: minmax(0, 1fr);
    margin-bottom: var(--sp-2);
  }
  .foes {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--sp-2) var(--sp-3);
    --tile-h: 68px;
    --tile-art: 84px;
  }
  .mine {
    margin-right: auto;
    color: var(--ink-soft);
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-bottom: var(--sp-2);
  }
  .or {
    display: flex;
    align-items: center;
    gap: var(--sp-3);
    color: var(--ink-soft);
  }
  .or::before,
  .or::after {
    content: "";
    flex: 1;
    height: 6px;
    background: var(--px-rule-ends) center / 100% 6px no-repeat;
  }
  .join {
    display: flex;
    gap: var(--sp-2);
  }
  .join input {
    flex: 1;
    min-width: 0;
    text-transform: uppercase;
    letter-spacing: 0.2em;
    font-size: 17px;
  }
  .join input::placeholder {
    letter-spacing: normal;
    text-transform: none;
    font-size: 16px;
  }
  .join button {
    min-width: 112px;
  }
  .problem {
    min-height: 20px;
  }
  @media (max-width: 900px) {
    main {
      grid-template-rows: auto auto;
    }
    .hero {
      --held: min(118vw, 560px);
      grid-template-columns: minmax(0, 1fr);
      gap: 0;
    }
    .held {
      order: -1;
      height: calc(var(--held) * 0.76);
    }
    .held > :global(*) {
      left: 50%;
      top: 50%;
    }
    /* No room for the planets without them crossing the name. */
    .held :global(:is(.orbit, .track)) {
      display: none;
    }
    .play {
      align-items: center;
      padding: var(--sp-3) 0 var(--sp-7);
    }
    .acts {
      width: 100%;
      max-width: 440px;
    }
  }
  @media (max-width: 600px) {
    .foes {
      grid-template-columns: minmax(0, 1fr);
      --tile-h: 54px;
      --tile-art: 60px;
    }
  }
</style>
