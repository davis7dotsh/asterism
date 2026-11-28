<!-- Practice against the bot, entirely in the page. Refresh resumes the same game. -->
<script lang="ts">
  import { goto } from "$app/navigation";
  import { Result } from "effect";
  import Game from "#lib/components/game/Game.svelte";
  import { LocalSession, loadPractice } from "#lib/session/local.svelte.ts";
  import { rulesFromParams } from "#lib/setup.ts";
  import { customId, deckListOf } from "#lib/decks.ts";
  import { loadLook } from "#lib/look.ts";
  import { loadName } from "#lib/prefs.ts";

  // `location`, not `page.url`: after the shallow replace below, a remount must resume.
  const params = new URL(location.href).searchParams;
  const saved = loadPractice();
  const fresh = params.has("deck");
  const deck = params.get("deck") ?? "orrery";
  const vs = params.get("vs") ?? (deck === "choir" ? "orrery" : "choir");

  // An unplayable deck stops here with its reason; it is never swapped for another deck.
  const decks = fresh
    ? Result.all([deckListOf(deck, params.get("gw")), deckListOf(vs, null)])
    : null;
  const problem = decks && Result.isFailure(decks) ? decks.failure : null;

  const session =
    decks && Result.isSuccess(decks)
      ? new LocalSession({
          rules: rulesFromParams(params),
          decks: decks.success,
          seat: 0,
          name: loadName(),
        })
      : !fresh && saved
        ? new LocalSession(saved.setup, saved.state, saved.history ?? [])
        : null;

  // A fresh game is now saved; drop the setup from the URL so refresh resumes it.
  if (session && fresh) void goto("/practice", { replace: true, shallow: true });
  else if (!session && !problem) void goto("/");

  const look = loadLook();
  $effect(() => () => session?.dispose());
</script>

{#if session}
  <Game {session} {look}>
    {#snippet menu()}
      <span class="where">Practice</span>
      <a href="/" class="ui-link">Leave</a>
    {/snippet}
  </Game>
{:else if problem}
  <div class="blocked">
    <p>{problem}</p>
    {#if customId(deck)}<a href="/decks?id={customId(deck)}">Open the deck builder</a>{/if}
    <a href="/">Back to the lobby</a>
  </div>
{/if}

<style>
  .blocked {
    display: grid;
    justify-items: center;
    gap: 12px;
    margin: 22vh auto 0;
    max-width: 520px;
    padding: 0 20px;
    text-align: center;
    font-size: 14px;
    color: #b9ad94;
  }
  .blocked p {
    margin: 0 0 6px;
    font-family: var(--font-serif);
    font-size: 24px;
    color: #f3dfa6;
  }
  .blocked a {
    color: #f3dfa6;
  }
  .where {
    font-family: var(--font-serif);
    font-size: 22px;
    color: #fff;
  }
</style>
