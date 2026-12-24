<!-- Every card of one deck, laid out to read. A preset's Great Work can be swapped here. -->
<script lang="ts">
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import { type DeckList, getCard } from "@asterism/game";
  import { cardOrder } from "#lib/decks.ts";
  import { loadLook } from "#lib/look.ts";
  import { GREAT_WORKS } from "#lib/setup.ts";
  import Dialog from "./Dialog.svelte";

  let {
    name,
    deck,
    own,
    onswap,
    onclose,
  }: {
    name: string;
    deck: DeckList;
    /** The Great Work the deck was built for; given with `onswap`. */
    own?: string;
    onswap?: ((greatWork: string | null) => void) | undefined;
    onclose: () => void;
  } = $props();
  const look = loadLook();
  let cards = $derived(deck.cards.toSorted(cardOrder).map(getCard));
</script>

<Dialog title={name} width={1080} {onclose}>
  <div class="spread">
    <div class="work">
      <CardFace card={getCard(deck.greatWork)} size="medium" {look} width={236} />
      {#if onswap}
        <select
          class="ui-input"
          aria-label="Win condition"
          value={deck.greatWork}
          onchange={(e) => onswap(e.currentTarget.value === own ? null : e.currentTarget.value)}
        >
          {#each GREAT_WORKS as g (g.id)}
            <option value={g.id}>{g.name}</option>
          {/each}
        </select>
      {/if}
    </div>
    {#each cards as c (c.id)}
      <CardFace card={c} size="medium" {look} width={148} />
    {/each}
  </div>
</Dialog>

<style>
  .spread {
    display: grid;
    grid-template-columns: repeat(auto-fill, 148px);
    justify-content: space-between;
    gap: var(--sp-4) var(--sp-3);
    padding-top: var(--sp-4);
  }
  .work {
    grid-column: span 2;
    grid-row: span 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--sp-4);
  }
  select {
    width: 236px;
  }
</style>
