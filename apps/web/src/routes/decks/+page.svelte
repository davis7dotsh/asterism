<!--
  Deck builder: a Great Work and 24 cards, one of each name per suit. The pool shows every
  name with its suit variants side by side, so the singleton rule reads off the shelf.
  Decks save to this browser as you go. Fixed-height list and shelf: nothing moves.
-->
<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { SUIT_COLORS, SUIT_NAMES } from "@asterism/card-art";
  import { CARD_LIST, DECK_SIZE, PRESET_DECKS, Suit, Tag, getCard, type CardDef } from "@asterism/game";
  import LazyFace from "#lib/ui/LazyFace.svelte";
  import Nav from "#lib/ui/Nav.svelte";
  import Seg from "#lib/ui/Seg.svelte";
  import DeckTile from "#lib/ui/DeckTile.svelte";
  import { phraseOf } from "#lib/goals.ts";
  import { paintingOf } from "#lib/paintings.ts";
  import { GREAT_WORKS, practiceHref } from "#lib/setup.ts";
  import { loadSetup, saveSetup } from "#lib/prefs.ts";
  import {
    CUSTOM,
    type SavedDeck,
    cardOrder,
    deckProblems,
    loadDecks,
    newDeckId,
    saveDecks,
  } from "#lib/decks.ts";
  import { sketch } from "#lib/lab/sketch.ts";
  import { loadLook } from "#lib/look.ts";
  import { need } from "#lib/theme/pencil.ts";
  import { cap, terms } from "#lib/terms.svelte.ts";

  const look = loadLook();
  const { rules } = loadSetup();
  let decks = $state.raw(loadDecks());
  let currentId = $state<string | null>(page.url.searchParams.get("id") ?? loadDecks()[0]?.id ?? null);
  let current = $derived(decks.find((d) => d.id === currentId) ?? null);
  let inDeck = $derived(new Set(current?.cards ?? []));
  let full = $derived((current?.cards.length ?? 0) >= DECK_SIZE);
  let problems = $derived(current ? deckProblems(current) : []);
  let ready = $derived(!!current && problems.length === 0);
  need("shade", "rows", "blobs", "select", "pick");
  sketch("deck");
  // What only one state of the page shows is drawn when that state comes up, for the part that shows it.
  $effect.pre(() => {
    if (!current) sketch.within(".starts", "starts");
    else sketch.within(".bar", ready ? "full" : "filling");
  });

  let type = $state<"all" | "lesser" | "major">("all");
  let suit = $state<"all" | Suit>("all");
  let tag = $state<"all" | Tag>("all");
  let query = $state("");

  const POOL = CARD_LIST.filter((c) => c.type !== "greatWork");
  /** Names in pool order, each with its suit variants (a major is its own one-card group). */
  const GROUPS = [...Map.groupBy(POOL, (c) => c.name).entries()].map(([name, cards]) => ({
    name,
    cards,
    major: cards[0]!.type === "major",
  }));

  let shown = $derived(
    GROUPS.map((g) => ({
      ...g,
      cards: g.cards.filter(
        (c) =>
          (type === "all" || c.type === type) &&
          (suit === "all" || c.suit === suit) &&
          (tag === "all" || c.tags.includes(tag)) &&
          (query.trim() === "" ||
            `${c.name} ${c.text} ${c.reversedText ?? ""} ${c.tags.join(" ")}`
              .toLowerCase()
              .includes(query.trim().toLowerCase())),
      ),
    })).filter((g) => g.cards.length > 0),
  );

  const update = (f: (d: SavedDeck) => SavedDeck) => {
    if (!current) return;
    const next = f(current);
    decks = decks.map((d) => (d.id === next.id ? next : d));
    saveDecks(decks);
  };

  const create = (from: string) => {
    const preset = PRESET_DECKS.find((p) => p.id === from);
    const deck: SavedDeck = preset
      ? { id: newDeckId(), name: `My ${preset.name}`, greatWork: preset.greatWork, cards: [...preset.cards] }
      : { id: newDeckId(), name: "Untitled deck", greatWork: GREAT_WORKS[0]!.id, cards: [] };
    decks = [...decks, deck];
    saveDecks(decks);
    currentId = deck.id;
  };

  const toggle = (c: CardDef) => {
    // Picking a card with no deck open starts one.
    if (!current) create("empty");
    update((d) =>
      d.cards.includes(c.id)
        ? { ...d, cards: d.cards.filter((x) => x !== c.id) }
        : d.cards.length >= DECK_SIZE
          ? d
          : { ...d, cards: [...d.cards, c.id] },
    );
  };

  const duplicate = () => {
    if (!current) return;
    const copy = { ...current, id: newDeckId(), name: `${current.name}, copy` };
    decks = [...decks, copy];
    saveDecks(decks);
    currentId = copy.id;
  };

  const remove = () => {
    if (!current || !confirm(`Delete ${current.name}?`)) return;
    decks = decks.filter((d) => d.id !== current.id);
    saveDecks(decks);
    currentId = decks[0]?.id ?? null;
  };

  const use = (practice: boolean) => {
    if (!current || !ready) return;
    const setup = { ...loadSetup(), deck: CUSTOM + current.id, greatWork: null };
    saveSetup(setup);
    void goto(practice ? practiceHref({ deck: setup.deck, vs: setup.vs, gw: null, rules: setup.rules }) : "/");
  };

  /** The Great Work under the pointer, else the deck's own: named in the line under them. */
  let near = $state<string | null>(null);
  let work = $derived(getCard(near ?? current?.greatWork ?? GREAT_WORKS[0]!.id));
  let list = $derived(current ? current.cards.toSorted(cardOrder).map(getCard) : []);
  /** Phones: a little smaller, so three suit variants fit a row. */
  let vw = $state(1280);
  let phone = $derived(vw <= 480);
  /** As many names to a row as fit with their three suits side by side, the cards then grown to fill it. */
  let cardW = $derived.by(() => {
    if (vw <= 820) return phone ? 104 : 118;
    const row = vw - 64 - 360 - 48 - 24 + 32;
    const names = Math.max(1, Math.floor(row / (3 * 116 + 24 + 32)));
    return Math.min(168, Math.floor((row / names - 32 - 24) / 3));
  });
</script>

<svelte:head>
  <title>Decks · {terms.game}</title>
</svelte:head>

<svelte:window bind:innerWidth={vw} />

<Nav />
<main>
  <aside>
    <div class="top">
      <h1 class="ui-h1">Decks</h1>
      <select
        class="ui-input"
        aria-label="New deck"
        value=""
        onchange={(e) => {
          if (e.currentTarget.value) create(e.currentTarget.value);
          e.currentTarget.value = "";
        }}
      >
        <option value="" hidden>New deck</option>
        <option value="empty">Empty</option>
        {#each PRESET_DECKS as p (p.id)}<option value={p.id}>From {p.name}</option>{/each}
      </select>
    </div>

    {#if current}
      {#if decks.length > 1}
        <select class="ui-input" aria-label="Your decks" value={currentId ?? ""} onchange={(e) => (currentId = e.currentTarget.value || null)}>
          {#each decks as d (d.id)}<option value={d.id}>{d.name}</option>{/each}
        </select>
      {/if}
      <input
        class="name"
        aria-label="Deck name"
        maxlength="40"
        value={current.name}
        oninput={(e) => {
          const name = e.currentTarget.value;
          update((d) => ({ ...d, name }));
        }}
      />

      <div class="gws" role="radiogroup" aria-label={terms.greatWork}>
        {#each GREAT_WORKS as g (g.id)}
          <button
            type="button"
            role="radio"
            aria-checked={current.greatWork === g.id}
            aria-label={g.name}
            class={["gw", { on: current.greatWork === g.id }]}
            onclick={() => update((d) => ({ ...d, greatWork: g.id }))}
            onpointerenter={() => (near = g.id)}
            onpointerleave={() => (near = null)}
          >
            <img src={paintingOf(g.id)} alt="" width="480" height="480" draggable="false" />
          </button>
        {/each}
      </div>
      <p class="gwline"><b>{work.name}.</b> {work.text}</p>

      <div class="count">
        <span class="n"><b>{current.cards.length}</b> / {DECK_SIZE}</span>
        <span class={["status", { ok: ready }]} role="status">
          {#if ready}Ready to play{:else if current.cards.length < DECK_SIZE}{DECK_SIZE - current.cards.length} more to add{:else}{cap(problems[0] ?? "")}{/if}
        </span>
      </div>
      <span class={["bar", { ok: ready }]}><i style:--left="{(1 - current.cards.length / DECK_SIZE) * 100}%"></i></span>

      <ol class="list">
        {#each list as c (c.id)}
          <li>
            <span class="dot" style:background={c.suit ? SUIT_COLORS[c.suit] : "#e6c77e"}></span>
            <span class="cname">{c.name}</span>
            <span class="csuit">{c.suit ? SUIT_NAMES[c.suit] : "Major"}</span>
            <button type="button" class="x" aria-label="Take {c.name} out" onclick={() => toggle(c)}>×</button>
          </li>
        {/each}
      </ol>

      <div class="actions">
        <button type="button" class="ui-btn ui-primary" disabled={!ready} onclick={() => use(true)}>Practice with it</button>
        <button type="button" class="ui-btn" disabled={!ready} onclick={() => use(false)}>Use for rooms</button>
        <button type="button" class="ui-link" onclick={duplicate}>Duplicate</button>
        <button type="button" class="ui-link" onclick={remove}>Delete</button>
      </div>
    {:else}
      <h2 class="ui-h3">Start from</h2>
      <div class="starts">
        {#each PRESET_DECKS as p (p.id)}
          <DeckTile
            id={p.id}
            name={p.name}
            greatWork={p.greatWork}
            note={phraseOf(p.greatWork, rules)}
            onpick={() => create(p.id)}
          />
        {/each}
        <button type="button" class="empty" onclick={() => create("empty")}>An empty deck</button>
      </div>
    {/if}
  </aside>

  <section class="pool" aria-label="Card pool">
    <div class="filters">
      <input class="ui-input search" type="search" placeholder="Search cards" aria-label="Search" bind:value={query} />
      <Seg
        label="Type"
        size={phone ? "sm" : "md"}
        options={[
          { value: "all", label: "All" },
          { value: "lesser", label: "Lesser" },
          { value: "major", label: "Major" },
        ] as const}
        value={type}
        onchange={(v) => (type = v)}
      />
      <Seg
        label="Suit"
        size={phone ? "sm" : "md"}
        options={[{ value: "all" as const, label: "Any suit" }, ...Suit.literals.map((s) => ({ value: s, label: SUIT_NAMES[s] }))]}
        value={suit}
        onchange={(v) => (suit = v)}
      />
      <select class="ui-input" aria-label="Tag" bind:value={tag}>
        <option value="all">Any tag</option>
        {#each Tag.literals as t (t)}<option value={t}>{cap(t)}</option>{/each}
      </select>
    </div>

    <div class="shelf">
      {#each shown as g (g.name)}
        {@const have = g.cards.filter((c) => inDeck.has(c.id)).length}
        <div class="group">
          <div class="ghead">
            <span class="gname">{g.name}</span>
            {#if current && have > 0}<span class="have">{have} in deck</span>{/if}
          </div>
          <div class="variants">
            {#each g.cards as c (c.id)}
              {@const on = inDeck.has(c.id)}
              <button
                type="button"
                class={["card", { on, blocked: !on && full }]}
                disabled={!on && full}
                aria-pressed={on}
                aria-label="{c.name}{c.suit ? `, ${c.suit}` : ''}"
                onclick={() => toggle(c)}
              >
                <LazyFace card={c} {look} width={cardW} />
                <span class="mark">{on ? "In deck" : full ? "Full" : "Add"}</span>
              </button>
            {/each}
          </div>
        </div>
      {:else}
        <p class="none">Nothing matches.</p>
      {/each}
    </div>
  </section>
</main>

<style>
  main {
    /* The shade under the column reaches past the screen on a phone. */
    overflow-x: clip;
    display: grid;
    grid-template-columns: 360px minmax(0, 1fr);
    gap: var(--sp-7);
    padding: var(--sp-5) var(--gutter) 0;
    height: calc(100vh - 64px);
    box-sizing: border-box;
  }
  aside {
    position: relative;
    isolation: isolate;
    display: flex;
    flex-direction: column;
    gap: var(--sp-4);
    min-height: 0;
    padding-bottom: var(--sp-5);
  }
  /* A dark pencil worked under the deck column, giving out at its edges. */
  aside::before {
    content: "";
    position: absolute;
    z-index: -1;
    inset: -24px -32px 0;
    background: var(--px-shade) #08061670;
    mask-image: linear-gradient(90deg, #0000, #000 40px, #000 calc(100% - 40px), #0000), linear-gradient(#0000, #000 32px, #000 calc(100% - 40px), #0000);
    mask-composite: intersect;
  }
  .starts {
    display: flex;
    flex-direction: column;
    gap: var(--sp-2);
    --tile-h: 64px;
    --tile-art: 92px;
    min-height: 0;
    overflow-y: auto;
    /* Room for the drawn edges, which spill past their boxes. */
    padding: 4px;
    margin: -4px;
    scrollbar-width: thin;
    scrollbar-color: #d8b66a44 transparent;
  }
  .starts > :global(*) {
    flex: none;
  }
  /* The empty deck: nothing painted in, only a dashed outline. */
  .empty {
    min-height: 48px;
    padding: 0 var(--sp-4);
    font: inherit;
    font-size: 16px;
    font-weight: 600;
    text-align: left;
    color: var(--ink);
    border: 0;
    background: var(--sk-box-dash) center / 100% 100% no-repeat;
    cursor: pointer;
  }
  .empty:hover {
    color: var(--gold-hi);
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--sp-4);
  }
  .name {
    font: inherit;
    font-family: var(--font-serif);
    font-size: var(--fs-h2);
    line-height: 1.2;
    padding: var(--sp-1) 0;
    min-width: 0;
    color: var(--ink);
    background: transparent;
    border: 0;
    border-bottom: 1px solid transparent;
    border-image: var(--px-rule-b);
    border-radius: 0;
  }
  .name:focus {
    outline: none;
    border-image: var(--sk-rule-b-firm);
  }
  .gws {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--sp-2);
  }
  .gw {
    height: 52px;
    padding: 0;
    overflow: clip;
    border: 1px solid transparent;
    border-image: var(--px-edge-gold-soft);
    border-radius: var(--radius);
    background: none;
    cursor: pointer;
  }
  .gw img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 50% 42%;
    opacity: 0.5;
    transition:
      opacity 150ms,
      transform 300ms;
  }
  .gw:hover img,
  .gw.on img {
    opacity: 1;
    transform: scale(1.1);
  }
  /* The chosen one: a firm double line drawn round it. */
  .gw.on {
    border-image: var(--px-edge-gold-chosen);
  }
  .gwline {
    margin: 0;
    font-size: var(--fs-body);
    line-height: 1.45;
    color: var(--ink);
    height: 2.9em;
    overflow: hidden;
  }
  .gwline b {
    color: var(--gold-hi);
    font-weight: 600;
  }
  .count {
    display: flex;
    align-items: baseline;
    gap: var(--sp-4);
    min-height: 44px;
  }
  .n {
    flex: none;
    font-size: var(--fs-body);
    color: var(--ink-soft);
    font-variant-numeric: tabular-nums lining-nums;
    min-width: 76px;
  }
  .n b {
    font-family: var(--font-serif);
    font-size: var(--fs-h2);
    font-weight: 500;
    color: var(--gold-hi);
  }
  .status {
    font-size: var(--fs-body);
    line-height: 1.35;
    color: var(--gold-hi);
  }
  .status.ok {
    color: var(--good);
  }
  /*
    The count as a hatched bar: light strokes the whole way for the deck's size, gone over
    firmly in gold as far as it is filled, and in green once it is ready. Drawn taller than
    the 3px it takes up.
  */
  .bar {
    position: relative;
    display: block;
    flex: none;
    height: 3px;
    margin-top: calc(var(--sp-2) * -1);
  }
  .bar::before,
  .bar i {
    content: "";
    position: absolute;
    inset: -5px 0 -4px;
    background: var(--sk-meter-track) 0 50% / 100% 100% no-repeat;
  }
  .bar i {
    background-image: var(--sk-meter);
    clip-path: inset(0 var(--left) 0 0);
  }
  .bar.ok i {
    background-image: var(--sk-meter-good);
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0 var(--sp-2) 0 0;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: #d8b66a44 transparent;
    display: flex;
    flex-direction: column;
  }
  .list li {
    display: grid;
    grid-template-columns: 10px 1fr auto 28px;
    align-items: center;
    gap: var(--sp-3);
    height: 34px;
    flex: none;
    font-size: var(--fs-body);
    color: var(--ink);
    border-bottom: 1px solid transparent;
    border-image: var(--px-row-1);
  }
  .list li:nth-child(6n + 2) {
    border-image: var(--px-row-2);
  }
  .list li:nth-child(6n + 3) {
    border-image: var(--px-row-3);
  }
  .list li:nth-child(6n + 4) {
    border-image: var(--px-row-4);
  }
  .list li:nth-child(6n + 5) {
    border-image: var(--px-row-5);
  }
  .list li:nth-child(6n + 0) {
    border-image: var(--px-row-6);
  }
  /* The suit's colour as a scribbled dot. */
  .dot {
    width: 11px;
    height: 11px;
    margin: -1px;
    mask: var(--px-blob-1) center / contain no-repeat;
  }
  .list li:nth-child(2n) .dot {
    mask-image: var(--px-blob-2);
  }
  .list li:nth-child(3n) .dot {
    mask-image: var(--px-blob-3);
  }
  .csuit {
    font-size: var(--fs-small);
    color: var(--ink-soft);
  }
  .x {
    font: inherit;
    font-size: 20px;
    line-height: 1;
    height: 28px;
    /* The cross is drawn; the character only names it. */
    color: transparent;
    background: var(--sk-cross) center / 15px no-repeat;
    border: 0;
    border-radius: var(--radius);
    cursor: pointer;
    padding: 0;
  }
  .x:hover {
    background:
      var(--sk-cross-hi) center / 15px no-repeat,
      var(--px-hatch-gold-light);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--sp-3) var(--sp-4);
  }
  .pool {
    display: flex;
    flex-direction: column;
    gap: var(--sp-5);
    min-height: 0;
    min-width: 0;
  }
  .filters {
    display: flex;
    flex-wrap: wrap;
    gap: var(--sp-3);
    align-items: center;
  }
  .search {
    flex: 1;
    min-width: 160px;
  }
  .shelf {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    /* The left ports and the glow round a chosen card reach past the card. */
    padding: 4px var(--sp-3) var(--sp-7) 14px;
    margin: -4px 0 0 -14px;
    scrollbar-width: thin;
    scrollbar-color: #d8b66a55 transparent;
    display: flex;
    flex-wrap: wrap;
    align-content: flex-start;
    gap: var(--sp-6) var(--sp-6);
  }
  .group {
    display: flex;
    flex-direction: column;
    gap: var(--sp-3);
  }
  .ghead {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--sp-3);
    height: 28px;
  }
  .gname {
    font-family: var(--font-serif);
    font-size: var(--fs-h3);
    color: var(--ink);
    white-space: nowrap;
  }
  .have {
    font-size: var(--fs-small);
    color: var(--good);
    white-space: nowrap;
  }
  .variants {
    display: flex;
    gap: var(--sp-3);
  }
  .card {
    position: relative;
    padding: 0;
    border: 0;
    background: none;
    border-radius: 8px;
    line-height: 0;
    cursor: pointer;
    transition:
      transform 150ms,
      opacity 150ms;
  }
  .card:disabled {
    cursor: default;
  }
  .card:hover:not(:disabled) {
    transform: translateY(-3px);
  }
  /* In the deck: a firm gold line drawn round the card, with a fringe of light strokes. */
  .card.on::after {
    content: "";
    position: absolute;
    inset: -5% -10%;
    background: var(--sk-glow-on) center / 100% 100% no-repeat;
    pointer-events: none;
  }
  .card.on:nth-child(2n)::after {
    background-image: var(--sk-glow-on-2);
  }
  .card.blocked {
    opacity: 0.45;
  }
  .mark {
    position: absolute;
    z-index: 1;
    left: 50%;
    /* Hung on the foot of the card, clear of its text. */
    bottom: -17px;
    translate: -50% 0;
    padding: 3px 10px;
    border-radius: var(--radius);
    font-size: var(--fs-small);
    font-weight: 500;
    line-height: 16px;
    white-space: nowrap;
    color: var(--ink);
    background: var(--px-shade) #1a1538;
    border: 1px solid transparent;
    border-image: var(--px-edge-gold-strong);
    opacity: 0;
    transition: opacity 120ms;
  }
  .card:hover .mark,
  .card.on .mark {
    opacity: 1;
  }
  .card.on .mark {
    color: #1a0f08;
    font-weight: 600;
    background: var(--px-burnish-gold) #cfaa58;
    border-image: var(--px-edge-gilt);
  }
  .none {
    margin: 0;
    font-size: var(--fs-lead);
    color: var(--ink-soft);
  }
  /* A narrow window, or a short one such as a phone on its side: one column that scrolls. */
  @media (max-width: 820px), (max-height: 600px) {
    main {
      /* minmax: the card shelf's rows must never widen the page past the screen. */
      grid-template-columns: minmax(0, 1fr);
      gap: var(--sp-5);
      height: auto;
      padding-bottom: var(--sp-7);
    }
    .list {
      flex: none;
      height: 272px;
    }
    .shelf {
      flex: none;
      /* Never less than a card and its heading. */
      height: max(75vh, 420px);
      overflow-x: hidden;
      gap: var(--sp-5) var(--sp-4);
    }
    .group {
      max-width: 100%;
    }
    .variants {
      flex-wrap: wrap;
      gap: var(--sp-2);
    }
    .filters :global(.seg) {
      max-width: 100%;
    }
  }
</style>
