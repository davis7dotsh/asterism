<!--
  Lobby. Level 1: your name, create a room, or join one by code. Level 2: your deck, then the
  rules. Practice and How to play are quiet buttons under the room actions.
-->
<script lang="ts">
  import { goto } from "$app/navigation";
  import { Result } from "effect";
  import { PRESET_DECKS } from "@asterism/game";
  import { normalizeCode, tokenKey } from "@asterism/protocol";
  import DeckPicker from "#lib/ui/DeckPicker.svelte";
  import RulesLine from "#lib/ui/RulesLine.svelte";
  import Dialog from "#lib/ui/Dialog.svelte";
  import Nav from "#lib/ui/Nav.svelte";
  import Wordmark from "#lib/ui/Wordmark.svelte";
  import Orrery from "#lib/theme/Orrery.svelte";
  import { loadName, loadSetup, saveName, saveSetup } from "#lib/prefs.ts";
  import { practiceHref } from "#lib/setup.ts";
  import { deckChoice } from "#lib/decks.ts";
  import { rulesDiff } from "#lib/rules.ts";
  import { getClient } from "#lib/realtime.ts";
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
  let practising = $state(false);
  const saved = loadPractice();
  const canResume = saved !== null && saved.state.winner === null;

  let who = $derived(name.trim() || "Guest");

  const remember = () => {
    saveName(name);
    saveSetup({ deck, greatWork, vs, rules });
  };

  /** The deck this seat would submit, or why the selected one can't be played: never a stand-in. */
  let picked = $derived(deckChoice(deck, greatWork));
  let deckIssue = $derived(Result.isFailure(picked) ? picked.failure : null);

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
    void goto(practiceHref({ deck, vs, gw: greatWork, rules }));
  };
</script>

<Nav />
<main>
  <section class="hero">
    <div class="play">
      <h1><Wordmark size={68} /></h1>
      <label class="name">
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
      <div class="actions">
        <button
          type="button"
          class="ui-btn ui-primary ui-big create"
          disabled={busy !== null || !!deckIssue}
          onclick={create}
        >
          {busy === "create" ? "Opening a room…" : "Create a room"}
        </button>
        <span class="or">or</span>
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
          <button
            type="submit"
            class="ui-btn ui-big"
            disabled={busy !== null || !!deckIssue || code.trim().length === 0}
          >
            {busy === "join" ? "Joining…" : "Join"}
          </button>
        </form>
      </div>
      <p class="ui-problem problem" aria-live="polite">{problem || (deckIssue ? "Pick a playable deck to play." : "")}</p>
      <div class="second">
        <button type="button" class="ui-btn" disabled={!!deckIssue} onclick={() => (practising = true)}>
          Practice against the bot
        </button>
        <a class="ui-btn" href="/cards#rules">How to play</a>
        {#if canResume}<a class="ui-link" href="/practice">Resume practice</a>{/if}
        <a class="ui-link" href="/cards">Card library</a>
      </div>
    </div>
    <span class="orrery" aria-hidden="true"><Orrery size={290} /></span>
  </section>

  <section class="setup px-divider">
    <h2 class="ui-h3">Your deck</h2>
    <DeckPicker
      {deck}
      {greatWork}
      issue={deckIssue}
      onchange={(d, g) => {
        deck = d;
        greatWork = g;
        remember();
      }}
    />
    <RulesLine
      {rules}
      howTo={false}
      onchange={(r) => {
        rules = r;
        remember();
      }}
    />
  </section>
</main>

{#if practising}
  <Dialog title="Practice against the bot" width={460} onclose={() => (practising = false)}>
    <label class="vs">
      <span class="ui-label">The bot plays</span>
      <select
        class="ui-input"
        value={vs}
        onchange={(e) => {
          vs = e.currentTarget.value;
          remember();
        }}
      >
        {#each PRESET_DECKS as d (d.id)}
          <option value={d.id}>{d.name}</option>
        {/each}
      </select>
    </label>
    {#snippet actions()}
      <button type="button" class="ui-btn ui-primary" onclick={practice}>Start practice</button>
    {/snippet}
  </Dialog>
{/if}

<style>
  main {
    max-width: var(--page);
    margin: 0 auto;
    padding: 0 var(--gutter) var(--sp-7);
    font-size: var(--fs-body);
  }
  .hero {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--sp-7);
    padding: var(--sp-2) 0 var(--sp-4);
  }
  .play {
    display: flex;
    flex-direction: column;
    gap: var(--sp-5);
    min-width: 0;
  }
  h1 {
    margin: 0 0 var(--sp-2);
    font-weight: inherit;
  }
  .name {
    display: flex;
    flex-direction: column;
    gap: 6px;
    width: 320px;
    max-width: 100%;
  }
  .actions {
    display: flex;
    align-items: stretch;
    gap: var(--sp-4);
  }
  .create {
    /* Wide enough for "Opening a room…", so the label change never resizes the row. */
    min-width: 220px;
  }
  .or {
    align-self: center;
    color: var(--ink-soft);
  }
  .join {
    display: flex;
    gap: var(--sp-2);
  }
  .join input {
    width: 150px;
    text-transform: uppercase;
    letter-spacing: 0.2em;
    font-size: 17px;
  }
  .join input::placeholder {
    letter-spacing: normal;
    text-transform: none;
    font-size: 15px;
  }
  .join button {
    min-width: 96px;
  }
  .problem {
    min-height: 20px;
    margin-top: calc(-1 * var(--sp-3));
  }
  .orrery {
    flex: none;
    margin-right: var(--sp-6);
    pointer-events: none;
  }
  .setup {
    display: flex;
    flex-direction: column;
    gap: var(--sp-3);
    padding: 20px 0;
  }
  .second {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--sp-3) var(--sp-4);
    margin-top: calc(-1 * var(--sp-3));
  }
  .second .ui-link {
    margin-left: var(--sp-2);
  }
  .vs {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  @media (max-width: 900px) {
    .orrery {
      display: none;
    }
  }
  @media (max-width: 600px) {
    .actions {
      flex-direction: column;
    }
    .or {
      display: none;
    }
    .join input {
      flex: 1;
    }
  }
</style>
