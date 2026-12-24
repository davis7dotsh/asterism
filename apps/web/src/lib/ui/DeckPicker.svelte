<!--
  The preset decks and your built decks as painted tiles, each with what it has to do to win.
  Under them, one line on how the chosen deck plays in a slot of fixed height, a look at its
  cards (where a preset's win condition can be swapped) and a way into the deck builder.
-->
<script lang="ts">
  import { DECK_SIZE, DEFAULT_RULES, PRESET_DECKS, type RulesConfig, getCard } from "@asterism/game";
  import { CUSTOM, PRESET_PLAYS, customId, deckOf, isPlayable, loadDecks } from "#lib/decks.ts";
  import { phraseOf } from "#lib/goals.ts";
  import CardsDialog from "./CardsDialog.svelte";
  import DeckTile from "./DeckTile.svelte";

  let {
    deck,
    greatWork,
    onchange,
    onnear,
    rules = DEFAULT_RULES,
    disabled = false,
    issue = null,
  }: {
    /** A preset id, or `custom:<id>`. */
    deck: string;
    greatWork: string | null;
    onchange: (deck: string, greatWork: string | null) => void;
    /** A deck is being pointed at: a good time to fetch what picking it shows. */
    onnear?: (pick: string) => void;
    /** The rules in play: some goals are smaller on a narrow mat. */
    rules?: RulesConfig;
    disabled?: boolean;
    /** Why the selected deck can't be played, shown in place of its description. */
    issue?: string | null;
  } = $props();

  let reading = $state(false);

  const built = loadDecks();
  /** After the presets: decks you can play, then the unfinished ones. */
  const mine = [...built.filter(isPlayable), ...built.filter((d) => !isPlayable(d))];
  let tiles = $derived([
    ...PRESET_DECKS.map((d) => {
      const work = d.id === deck && greatWork ? greatWork : d.greatWork;
      return { pick: d.id, name: d.name, work, note: phraseOf(work, rules), ok: true };
    }),
    ...mine.map((d) => {
      const ok = isPlayable(d);
      const note = ok ? phraseOf(d.greatWork, rules) : `Unfinished, ${d.cards.length} of ${DECK_SIZE}`;
      return { pick: CUSTOM + d.id, name: d.name, work: d.greatWork, note, ok };
    }),
  ]);

  let preset = $derived(PRESET_DECKS.find((d) => d.id === deck));
  let editing = $derived(customId(deck));
  let chosen = $derived(deckOf(deck, greatWork));
  /** How a preset plays, then the win condition in the card's own words (so the numbers follow the rules). */
  let desc = $derived(
    chosen ? `${preset ? (PRESET_PLAYS[preset.id] ?? "") : ""} ${getCard(chosen.greatWork).text}`.trim() : "",
  );
</script>

<div class="picker">
  <div class="decks" role="radiogroup" aria-label="Deck">
    {#each tiles as t (t.pick)}
      <DeckTile
        id={t.pick}
        name={t.name}
        greatWork={t.work}
        note={t.note}
        chosen={t.pick === deck}
        disabled={disabled || !t.ok}
        onpick={() => onchange(t.pick, null)}
        onnear={() => onnear?.(t.pick)}
      />
    {/each}
  </div>
  <div class="under">
    <p class={["ui-desc", "desc", { issue }]} role={issue ? "alert" : undefined}>{issue ?? desc}</p>
    <span class="links">
      <button type="button" class="ui-link" disabled={!chosen} onclick={() => (reading = true)}>See its cards</button>
      <a class="ui-link" href={editing ? `/decks?id=${editing}` : "/decks"}>{editing ? "Edit this deck" : "Build a deck"}</a>
    </span>
  </div>
</div>

{#if reading && chosen}
  <CardsDialog
    name={chosen.name}
    deck={chosen}
    {...preset && !disabled ? { own: preset.greatWork, onswap: (g: string | null) => onchange(deck, g) } : {}}
    onclose={() => (reading = false)}
  />
{/if}

<style>
  .picker {
    display: flex;
    flex-direction: column;
    gap: var(--sp-3);
    min-width: 0;
  }
  .decks {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--sp-2) var(--sp-3);
  }
  .under {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--sp-5);
    /* Two lines of description or of a deck problem fit without moving anything below. */
    height: 46px;
  }
  .desc {
    min-width: 0;
  }
  .desc.issue {
    color: var(--bad);
  }
  .links {
    flex: none;
    display: flex;
    gap: var(--sp-5);
    white-space: nowrap;
  }
  @media (max-width: 1020px) {
    .decks {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @media (max-width: 600px) {
    .decks {
      --tile-art: 52px;
      gap: var(--sp-2);
    }
    /* Four lines of description, then the links. */
    .under {
      flex-direction: column;
      align-items: flex-start;
      justify-content: flex-start;
      gap: var(--sp-2);
      height: 126px;
    }
    .desc {
      height: 92px;
      overflow: hidden;
    }
  }
  @media (max-width: 380px) {
    .decks {
      --tile-art: 34px;
      --tile-gap: 6px;
      --tile-name: 15px;
    }
  }
</style>
