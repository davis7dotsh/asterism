<!-- Site links for the non-game pages. -->
<script lang="ts">
  import { terms } from "#lib/terms.svelte.ts";
  import { page } from "$app/state";
  import Wordmark from "./Wordmark.svelte";

  const LINKS = [
    { href: "/", label: "Play" },
    { href: "/cards", label: "Library" },
    { href: "/decks", label: "Decks" },
    { href: "/lab", label: "Design Lab" },
  ];
</script>

<nav>
  <!-- The lobby carries the name large, so the nav leaves it out there. The links stay put. -->
  {#if page.url.pathname !== "/"}
    <a href="/" class="home" aria-label={terms.game}><Wordmark size={26} /></a>
  {/if}
  <span class="links">
    {#each LINKS as l (l.href)}
      <a href={l.href} class={{ on: page.url.pathname === l.href }}>{l.label}</a>
    {/each}
  </span>
</nav>

<style>
  nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 64px;
    padding: 0 var(--gutter);
  }
  .home {
    text-decoration: none;
  }
  .links {
    margin-left: auto;
    display: flex;
    gap: 26px;
  }
  .links a {
    font-size: 15px;
    font-weight: 500;
    color: #d4c8ad;
    text-decoration: none;
    white-space: nowrap;
    padding-bottom: 3px;
    border-bottom: 1px solid transparent;
  }
  .links a:hover {
    color: #efe6d2;
    background: var(--px-underline-gold-soft) 0 100% / auto 6px repeat-x;
  }
  @media (max-width: 600px) {
    .links {
      gap: 14px;
    }
    /* Four links and the name do not fit a phone: keep the star, drop the word. */
    .home :global(.word) {
      display: none;
    }
  }
  .links a.on {
    color: #f3dfa6;
    background: var(--px-underline-gold) 0 100% / auto 6px repeat-x;
  }
</style>
