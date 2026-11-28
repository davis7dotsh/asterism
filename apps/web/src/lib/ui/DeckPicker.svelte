<!--
  The preset decks and your built decks as a compact grid of emblems. The selected deck shows
  one line (how it wins) in a slot of fixed height; a win-condition swap for presets and a way
  into the deck builder sit beside it.
-->
<script module lang="ts">
  import { PENCIL, at, edge, strip } from "#lib/theme/pencil.ts";

  const seedOf = (id: string) => [...id].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7) % 9973;
  /** Each tile is its own drawing: its own box (a different corner lifted and restated) and its own patch of shading beside the emblem. */
  const tile = (id: string) => {
    const seed = seedOf(id);
    return {
      edge: edge(PENCIL.gold, { pressure: 0.26 + (seed % 5) * 0.03, seed, lift: seed % 4 }),
      patch: strip(["#5d56c8", "#8450c0", "#4a52b8"][seed % 3] ?? "#5d56c8", {
        side: "left",
        depth: 72 + (seed % 5) * 7,
        span: 83 + (seed % 23),
        pressure: 0.32,
        seed,
        length: 17,
        crowd: 1.7,
        broken: 0.8,
        angle: -66 + (seed % 6) * 9,
      }),
    };
  };
</script>

<script lang="ts">
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import { DECK_SIZE, PRESET_DECKS, getCard } from "@asterism/game";
  import { GREAT_WORKS } from "#lib/setup.ts";
  import { CUSTOM, PRESET_PLAYS, customId, isPlayable, loadDecks } from "#lib/decks.ts";
  import { need } from "#lib/theme/pencil.ts";

  need("pick");

  let {
    deck,
    greatWork,
    onchange,
    disabled = false,
    issue = null,
  }: {
    /** A preset id, or `custom:<id>`. */
    deck: string;
    greatWork: string | null;
    onchange: (deck: string, greatWork: string | null) => void;
    disabled?: boolean;
    /** Why the selected deck can't be played, shown in place of its description. */
    issue?: string | null;
  } = $props();

  const built = loadDecks();
  /** After the presets: decks you can play, then the unfinished ones. */
  const mineFirst = built.toSorted((a, b) => Number(isPlayable(b)) - Number(isPlayable(a)));
  let preset = $derived(PRESET_DECKS.find((d) => d.id === deck) ?? null);
  let editing = $derived(customId(deck));
  let mine = $derived(built.find((d) => d.id === editing) ?? null);

  /** One line: how a preset plays, then the win condition in the card's own words (so the numbers follow the rules). */
  let desc = $derived(
    preset
      ? `${PRESET_PLAYS[preset.id] ?? ""} ${getCard(greatWork ?? preset.greatWork).text}`.trim()
      : mine
        ? isPlayable(mine)
          ? getCard(mine.greatWork).text
          : `Unfinished: ${mine.cards.length} of ${DECK_SIZE} cards.`
        : "",
  );
</script>

<div class="picker">
  <div class="decks" role="radiogroup" aria-label="Deck">
    {#each PRESET_DECKS as d (d.id)}
      {@const art = tile(d.id)}
      <button
        type="button"
        role="radio"
        aria-checked={d.id === deck}
        class={["deck", { on: d.id === deck }]}
        style:--px-at={at(d.id)}
        style:--tile-edge={art.edge}
        style:--tile-patch={art.patch}
        {disabled}
        onclick={() => onchange(d.id, null)}
      >
        <span class="plaque">
          <CardFace card={getCard(d.id === deck && greatWork ? greatWork : d.greatWork)} size="tiny" width={40} />
        </span>
        <span class="name">{d.name}</span>
      </button>
    {/each}
    {#each mineFirst as d (d.id)}
      {@const pick = CUSTOM + d.id}
      {@const ok = isPlayable(d)}
      {@const art = tile(d.id)}
      <button
        type="button"
        role="radio"
        aria-checked={pick === deck}
        class={["deck", { on: pick === deck }]}
        style:--px-at={at(d.id)}
        style:--tile-edge={art.edge}
        style:--tile-patch={art.patch}
        disabled={disabled || !ok}
        onclick={() => onchange(pick, null)}
      >
        <span class="plaque"><CardFace card={getCard(d.greatWork)} size="tiny" width={40} /></span>
        <span class="name">{d.name}{#if !ok}<small>Unfinished</small>{/if}</span>
      </button>
    {/each}
  </div>
  <div class="under">
    <p class={["ui-desc", "desc", { issue }]} role={issue ? "alert" : undefined}>{issue ?? desc}</p>
    {#if preset}
      <select
        class="ui-input"
        aria-label="Win condition"
        {disabled}
        value={greatWork ?? ""}
        onchange={(e) => onchange(deck, e.currentTarget.value || null)}
      >
        <option value="">Deck's own win condition</option>
        {#each GREAT_WORKS.filter((g) => g.id !== preset.greatWork) as g (g.id)}
          <option value={g.id}>Swap in {g.name}</option>
        {/each}
      </select>
    {/if}
    <a class="ui-link" href={editing ? `/decks?id=${editing}` : "/decks"}>{editing ? "Edit this deck" : "Build a deck"}</a>
  </div>
</div>

<style>
  .picker {
    display: flex;
    flex-direction: column;
    gap: var(--sp-3);
    min-width: 0;
  }
  .decks {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
    gap: var(--sp-2);
  }
  /* A tile is a drawn control: bare dark paper shaded at the foot, with one patch of pencil worked in beside the emblem that runs out before the name. Box and patch are the tile's own. */
  .deck {
    display: flex;
    gap: var(--sp-3);
    align-items: center;
    text-align: left;
    font: inherit;
    color: var(--ink);
    background-color: #0c0a20;
    background-image: var(--ui-glaze, none), var(--ui-patch, var(--tile-patch)), var(--px-sink-night), var(--px-tooth);
    background-position:
      0 var(--px-at-y, 0),
      0 0,
      var(--px-at, 0) 100%,
      var(--px-at, 0 0);
    background-size:
      auto,
      auto,
      auto 12px,
      auto;
    background-repeat: repeat-y, repeat-y, repeat-x, repeat;
    border: 1px solid transparent;
    border-image: var(--tile-edge, var(--px-edge-gold-soft));
    border-radius: var(--radius);
    padding: 6px 10px 6px 6px;
    min-width: 0;
    cursor: pointer;
  }
  /* Hover goes over the edge again and works a paler pencil in beside the emblem, over the tile's own patch. The firm pale line and the gold are kept for the chosen deck. */
  .deck:hover:not(:disabled):not(.on) {
    --ui-glaze: var(--px-lift-lilac);
    border-image: var(--px-edge-gold);
  }
  .deck:disabled {
    cursor: default;
    opacity: 0.5;
  }
  /* The chosen deck: dark umber paper, gold pressed in down its left side and giving out before the name, inside a firm double line with light coming off it. */
  .deck.on {
    background-color: #1f160a;
    --ui-patch: var(--px-lift-gold);
    border-image: var(--px-edge-gold-chosen);
  }
  .deck:focus-visible {
    outline: none;
    border-image: var(--px-edge-gold-keys);
  }
  .plaque {
    flex: none;
    width: 40px;
  }
  .name {
    min-width: 0;
    font-size: var(--fs-body);
    font-weight: 500;
    line-height: 1.25;
  }
  .name small {
    display: block;
    font-size: var(--fs-small);
    font-weight: 400;
  }
  .on .name {
    color: var(--gold-hi);
  }
  .under {
    display: flex;
    align-items: center;
    gap: var(--sp-4);
    /* Two lines of description or of a deck problem fit without moving anything below. */
    min-height: 46px;
  }
  .desc {
    flex: 1;
    min-width: 0;
    line-height: 1.5;
  }
  .desc.issue {
    color: var(--bad);
  }
  select {
    flex: none;
    max-width: 240px;
  }
  .ui-link {
    flex: none;
    white-space: nowrap;
  }
  @media (max-width: 600px) {
    .under {
      flex-wrap: wrap;
    }
    .desc {
      flex-basis: 100%;
    }
  }
</style>
