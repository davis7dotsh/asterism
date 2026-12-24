<!-- Every card of one deck, laid out to read. -->
<script lang="ts">
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import { type DeckList, getCard } from "@asterism/game";
  import { cardOrder } from "#lib/decks.ts";
  import { loadLook } from "#lib/look.ts";
  import Dialog from "./Dialog.svelte";

  let { name, deck, onclose }: { name: string; deck: DeckList; onclose: () => void } = $props();
  const look = loadLook();
  let cards = $derived(deck.cards.toSorted(cardOrder).map(getCard));
</script>

<Dialog title={name} width={1060} {onclose}>
  <div class="spread">
    <span class="work"><CardFace card={getCard(deck.greatWork)} size="medium" {look} width={250} /></span>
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
    justify-self: center;
    align-self: center;
  }
</style>
