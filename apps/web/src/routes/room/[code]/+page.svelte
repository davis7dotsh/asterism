<!--
  A room: pre-game until both seats are ready, then the table. A token from `#token=` or
  localStorage puts you back in your seat; without one you watch.
-->
<script lang="ts">
  import { terms } from "#lib/terms.svelte.ts";
  import { page } from "$app/state";
  import Game from "#lib/components/game/Game.svelte";
  import Nav from "#lib/ui/Nav.svelte";
  import PreGame from "#lib/ui/PreGame.svelte";
  import { Room, adoptToken } from "#lib/session/room.svelte.ts";
  import { loadLook } from "#lib/look.ts";
  import { modal } from "#lib/ui/modal.ts";

  const code = page.params.code ?? "";
  const room = new Room(code, adoptToken(code));
  const look = loadLook();
  $effect(() => () => room.stop());

  /** The socket can take a long time to notice a dropped network; the browser knows at once. */
  let offline = $state(!navigator.onLine);
  let s = $derived(room.state);
  /** After a game a seat may step back to the deck and rules before the rematch. */
  let inGame = $derived(
    !!s?.view && (s.lobby.status === "playing" || (s.lobby.status === "over" && !room.setupOpen)),
  );
  /** Short, for the menu; the full word is the tooltip. */
  let SHORT = $derived({
    local: "",
    connecting: "Connecting",
    online: room.seat === null ? "Watching" : "Live",
    reconnecting: "Reconnecting",
    offline: "Offline",
  });
  const LABEL = {
    local: "",
    connecting: "Connecting",
    online: "Connected",
    reconnecting: "Reconnecting",
    offline: "Offline",
  } as const;
</script>

<svelte:window ononline={() => (offline = false)} onoffline={() => (offline = true)} />

<svelte:head><title>{room.code} · {terms.game}</title></svelte:head>

{#if room.outdated}
  <!-- A deploy changed the protocol: say so calmly and offer the one fix. -->
  <div class="outdated" role="alertdialog" aria-modal="true" aria-label="The game was updated" tabindex="-1" {@attach modal}>
    <p class="big">The game was updated</p>
    <p>Refresh to keep playing. Your seat in room {room.code} is kept.</p>
    <button type="button" class="ui-btn ui-primary ui-big" onclick={() => location.reload()}>Refresh</button>
  </div>
{/if}

{#if inGame}
  {#key s?.lobby.game}
    <Game session={room} {look} notice={offline ? "Reconnecting…" : room.connection === "online" || room.connection === "local" ? "" : `${LABEL[room.connection]}…`}>
      {#snippet menu()}
        <span class="room">Room <b>{room.code}</b></span>
        <a href="/" class="ui-link">Leave</a>
        <span class={["conn", room.connection]} title={LABEL[room.connection]}><i></i>{SHORT[room.connection]}</span>
      {/snippet}
    </Game>
  {/key}
{:else}
  <Nav />
  {#if s}
    <PreGame {room} />
  {:else}
    <p class="status">{room.outdated ? "" : (room.fatal ?? `${LABEL[room.connection]}…`)}</p>
  {/if}
{/if}

<style>
  .room {
    font-size: 14px;
    color: #e3d8bf;
  }
  .room b {
    font-weight: 500;
    letter-spacing: 0.12em;
    color: #f3dfa6;
  }
  .conn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-size: 14px;
    color: #b9ad94;
    margin-left: auto;
    order: 10;
  }
  /* The connection light is a dot scribbled in pencil: dim when off, green when live. */
  .conn i {
    width: 7px;
    height: 7px;
    background: var(--px-dot-off) center / 9px 9px no-repeat;
  }
  .conn.online i {
    background-image: var(--px-dot-good);
  }
  .conn.reconnecting i,
  .conn.connecting i {
    background-image: var(--px-dot-warn);
    animation: pulse 1.2s ease-in-out infinite;
  }
  @keyframes pulse {
    50% {
      opacity: 0.3;
    }
  }
  .link {
    font-size: 14px;
    color: #b9ad94;
    text-decoration: none;
  }
  .link:hover {
    color: #fff;
  }
  .outdated {
    position: fixed;
    inset: 0;
    z-index: 200;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 12px;
    text-align: center;
    /* The page behind is worked over in dark pencil. */
    background: var(--px-hatch-night-heavy) #07060de6;
    color: #d4c8ad;
    font-size: 15px;
  }
  .outdated p {
    margin: 0;
  }
  .outdated .big {
    font-family: var(--font-serif);
    font-size: 34px;
    color: #f3dfa6;
    margin-bottom: 4px;
  }
  .status {
    text-align: center;
    margin-top: 20vh;
    font-family: var(--font-serif);
    font-size: 24px;
    color: #b9ad94;
  }
</style>
