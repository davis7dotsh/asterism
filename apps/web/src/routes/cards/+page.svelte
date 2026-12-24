<!--
  The Library: every card, how to play, and the glossary. One page, three sections behind a
  switch (`#rules`, `#glossary`); `?card=<id>` opens a card in the focus view. The section area
  is always at least a screen tall, so filtering never moves the page chrome.
-->
<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { SUIT_NAMES } from "@asterism/card-art";
  import { CARDS, CARD_LIST, type CardDef, Suit } from "@asterism/game";
  import RulesBrief from "#lib/components/RulesBrief.svelte";
  import { glossary } from "#lib/glossary.ts";
  import { sketch } from "#lib/lab/sketch.ts";
  import { loadLook } from "#lib/look.ts";
  import { loadSetup } from "#lib/prefs.ts";
  import { terms } from "#lib/terms.svelte.ts";
  import { need } from "#lib/theme/pencil.ts";
  import LazyFace from "#lib/ui/LazyFace.svelte";
  import Nav from "#lib/ui/Nav.svelte";
  import Seg from "#lib/ui/Seg.svelte";
  import Focus from "./Focus.svelte";

  const look = loadLook();
  /** The rules last chosen in the lobby, so How to play describes the game you are about to play. */
  const rules = loadSetup().rules;
  const WORDS = glossary(rules);
  const stay = { reset: false };

  let section = $derived(
    page.url.hash === "#rules" ? "rules" : page.url.hash === "#glossary" ? "glossary" : "cards",
  );
  let focused = $derived(CARDS[page.url.searchParams.get("card") ?? ""] ?? null);
  // Each section's drawings are made when it is first shown (the rules ask for their own).
  $effect.pre(() => {
    if (section === "cards") {
      need("frame", "shadows");
      sketch("glows");
    } else if (section === "glossary") need("shade", "rows");
  });

  let kind = $state<"all" | CardDef["type"]>("all");
  let suit = $state<"all" | Suit>("all");
  let query = $state("");

  let shown = $derived.by(() => {
    const q = query.trim().toLowerCase();
    return CARD_LIST.filter(
      (c) =>
        (kind === "all" || c.type === kind) &&
        (suit === "all" || c.suit === suit) &&
        (q === "" ||
          `${c.name} ${c.suit ?? ""} ${c.tags.join(" ")} ${c.text} ${c.reversedText ?? ""}`.toLowerCase().includes(q)),
    );
  });
  let groups = $derived(
    (
      [
        { type: "lesser", title: "Lesser cards" },
        { type: "major", title: "Major cards" },
        { type: "greatWork", title: `${terms.greatWork}s` },
      ] as const
    )
      .map((g) => ({ ...g, cards: shown.filter((c) => c.type === g.type) }))
      .filter((g) => g.cards.length > 0),
  );

  const open = (id: string) => void goto(`/cards?card=${id}`, { ...stay, replace: focused !== null });
  const close = () => void goto("/cards", stay);
</script>

<svelte:head>
  <title>Library · {terms.game}</title>
</svelte:head>

<Nav />
<main>
  <header>
    <h1 class="ui-h1">{section === "rules" ? "How to play" : "Library"}</h1>
    <Seg
      label="Section"
      options={[
        { value: "cards", label: "Cards" },
        { value: "rules", label: "Rules" },
        { value: "glossary", label: "Glossary" },
      ] as const}
      value={section}
      onchange={(v) => void goto(v === "cards" ? "/cards" : `/cards#${v}`, stay)}
    />
  </header>

  {#if section === "cards"}
    <section class="cards" aria-label="Cards">
      <div class="filters">
        <input class="ui-input search" type="search" placeholder="Search cards" aria-label="Search cards" bind:value={query} />
        <Seg
          label="Kind"
          options={[
            { value: "all", label: "All" },
            { value: "lesser", label: "Lesser" },
            { value: "major", label: "Major" },
            { value: "greatWork", label: terms.greatWork },
          ] as const}
          value={kind}
          onchange={(v) => (kind = v)}
        />
        <Seg
          label="Suit"
          options={[{ value: "all" as const, label: "Any suit" }, ...Suit.literals.map((s) => ({ value: s, label: SUIT_NAMES[s] }))]}
          value={suit}
          onchange={(v) => (suit = v)}
        />
        <span class="count">{shown.length} of {CARD_LIST.length}</span>
      </div>

      {#each groups as g (g.type)}
        <div class="group">
          <h2 class="ui-h2">{g.title}</h2>
          <div class={["grid", { wide: g.type === "greatWork" }]}>
          {#each g.cards as c (c.id)}
            <button type="button" class={["card", c.suit]} aria-label="{c.name}{c.suit ? `, ${c.suit}` : ''}" onclick={() => open(c.id)}>
              <LazyFace card={c} {look} width={c.type === "greatWork" ? 220 : 172} />
            </button>
          {/each}
          </div>
        </div>
      {:else}
        <p class="none">Nothing matches.</p>
      {/each}
    </section>
  {:else if section === "rules"}
    <section class="rules" aria-label="Rules">
      <a class="ui-btn ui-primary learn" href="/learn">Learn by playing</a>
      <RulesBrief {rules} diagrams />
    </section>
  {:else}
    <section aria-label="Glossary">
      <dl class="glossary">
        {#each WORDS as g (g.term)}
          <div>
            <dt>{g.term}</dt>
            <dd>{g.text}</dd>
          </div>
        {/each}
      </dl>
    </section>
  {/if}
</main>

{#if focused}
  <Focus {rules} card={focused} list={shown} {look} onopen={open} onclose={close} />
{/if}

<style>
  main {
    /* Card glows and the glossary's shade reach past a phone's screen; clip makes no scroller, so the filters still stick. */
    overflow-x: clip;
    max-width: var(--page);
    margin: 0 auto;
    padding: var(--sp-5) var(--gutter) 96px;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--sp-5);
    margin-bottom: var(--sp-6);
  }
  section {
    min-height: 100vh;
  }
  .filters {
    position: sticky;
    top: 0;
    z-index: 5;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--sp-3) var(--sp-4);
    margin: 0 calc(var(--sp-4) * -1);
    padding: var(--sp-3) var(--sp-4);
    border-radius: var(--radius);
    /* Worked dark enough that the cards passing under it do not show through. */
    background: var(--px-tooth), var(--px-hatch-night) #0b0816f5;
  }
  .filters::before {
    content: "";
    position: absolute;
    inset: 0;
    border: 1px solid transparent;
    border-image: var(--px-frame-gold-soft);
    pointer-events: none;
  }
  .search {
    flex: 1;
    min-width: 200px;
  }
  .count {
    min-width: 72px;
    text-align: right;
    font-size: var(--fs-small);
    font-variant-numeric: tabular-nums;
    color: var(--ink-soft);
  }
  .group {
    display: flex;
    flex-direction: column;
    gap: var(--sp-5);
    padding-top: var(--sp-7);
  }
  /* Each heading runs out into a drawn rule. */
  .group h2 {
    display: flex;
    align-items: center;
    gap: var(--sp-4);
  }
  .group h2::after {
    content: "";
    flex: 1;
    height: 6px;
    background: var(--px-rule) 0 50% / auto 6px repeat-x;
  }
  .group:nth-child(odd) h2::after {
    background-position: -150px 50%;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, 172px);
    justify-content: space-between;
    gap: var(--sp-6) var(--sp-5);
  }
  .wide {
    grid-template-columns: repeat(auto-fill, 220px);
  }
  .card {
    position: relative;
    isolation: isolate;
    padding: 0;
    line-height: 0;
    border: 0;
    background: none;
    border-radius: 10px;
    cursor: pointer;
    transition: transform 180ms;
  }
  /* Under each card, its shadow hatched on the page; over it, a glow of light strokes for the pointer. */
  .card::before,
  .card::after {
    content: "";
    position: absolute;
    inset: -5% -10%;
    background: var(--px-shadow-1) center / 100% 100% no-repeat;
    pointer-events: none;
  }
  .card::before {
    z-index: -1;
    transition: transform 180ms;
  }
  .card:nth-child(3n + 2)::before {
    background-image: var(--px-shadow-2);
  }
  .card:nth-child(3n)::before {
    background-image: var(--px-shadow-3);
  }
  .card::after {
    background-image: var(--sk-glow);
    opacity: 0;
    transition: opacity 180ms;
  }
  .ember::after {
    background-image: var(--sk-glow-ember);
  }
  .tide::after {
    background-image: var(--sk-glow-tide);
  }
  .root::after {
    background-image: var(--sk-glow-root);
  }
  .veil::after {
    background-image: var(--sk-glow-veil);
  }
  .card:hover,
  .card:focus-visible {
    transform: translateY(-5px);
  }
  /* The card lifts; its shadow stays on the page and falls further. */
  .card:hover::before,
  .card:focus-visible::before {
    transform: translate(2px, 8px);
  }
  .card:hover::after,
  .card:focus-visible::after {
    opacity: 1;
  }
  .none {
    margin: var(--sp-7) 0;
    font-size: var(--fs-lead);
    color: var(--ink-soft);
  }
  .learn {
    margin-bottom: var(--sp-6);
  }
  .glossary {
    position: relative;
    isolation: isolate;
    margin: 0;
    max-width: 860px;
    display: flex;
    flex-direction: column;
  }
  /* A dark pencil worked under the list, giving out at its edges. */
  .glossary::before {
    content: "";
    position: absolute;
    z-index: -1;
    inset: -36px -56px;
    background: var(--px-shade) #08061670;
    mask-image: linear-gradient(90deg, #0000, #000 72px, #000 calc(100% - 72px), #0000), linear-gradient(#0000, #000 48px, #000 calc(100% - 48px), #0000);
    mask-composite: intersect;
  }
  .glossary div {
    display: grid;
    grid-template-columns: 220px 1fr;
    gap: var(--sp-5);
    padding: var(--sp-4) 0;
    border-bottom: 1px solid transparent;
    border-image: var(--px-row-1);
  }
  .glossary div:nth-child(6n + 2) {
    border-image: var(--px-row-2);
  }
  .glossary div:nth-child(6n + 3) {
    border-image: var(--px-row-3);
  }
  .glossary div:nth-child(6n + 4) {
    border-image: var(--px-row-4);
  }
  .glossary div:nth-child(6n + 5) {
    border-image: var(--px-row-5);
  }
  .glossary div:nth-child(6n + 0) {
    border-image: var(--px-row-6);
  }
  dt {
    font-family: var(--font-serif);
    font-size: var(--fs-h3);
    line-height: 1.2;
    color: var(--gold-hi);
  }
  dd {
    margin: 0;
    font-size: 16px;
    line-height: 1.55;
    color: var(--ink);
  }
  @media (max-width: 820px) {
    header {
      flex-direction: column;
      align-items: flex-start;
      gap: var(--sp-4);
    }
    /* It would take a quarter of a phone's screen. */
    .filters {
      position: relative;
    }
    .grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      justify-items: center;
    }
    .card :global(svg) {
      max-width: 100%;
      height: auto;
    }
    .glossary div {
      grid-template-columns: 1fr;
      gap: var(--sp-1);
    }
  }
</style>
