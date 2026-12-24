<!--
  One deck to choose: a crop of its Great Work's painting giving out into the painting's own dark
  ground, its name and what it has to do to win. The size is the grid's, whatever it says.
-->
<script module lang="ts">
  import { PENCIL, edge, seedOf } from "#lib/theme/pencil.ts";

  /** Each tile's box is its own drawing: a different corner lifted and gone over again. */
  const boxOf = (id: string) => {
    const seed = seedOf(id) % 9973;
    return edge(PENCIL.gold, { pressure: 0.3 + (seed % 5) * 0.03, seed, lift: seed % 4 });
  };
</script>

<script lang="ts">
  import { paintingOf, tintOf } from "#lib/paintings.ts";
  import { at, need } from "#lib/theme/pencil.ts";

  need("pick");

  let {
    id,
    name,
    greatWork,
    note,
    chosen,
    disabled = false,
    onpick,
    onnear,
  }: {
    id: string;
    name: string;
    greatWork: string;
    /** The second line: the goal, or what is missing. */
    note: string;
    /** Left out where the tiles are not a set to choose from: a plain button then. */
    chosen?: boolean;
    disabled?: boolean;
    onpick: () => void;
    /** The pointer or the keyboard is on the tile: a good time to fetch what a pick would show. */
    onnear?: () => void;
  } = $props();
</script>

<button
  type="button"
  role={chosen === undefined ? undefined : "radio"}
  aria-checked={chosen}
  class={["deck", { on: chosen }]}
  style:--tint={tintOf(greatWork)}
  style:--box={boxOf(id)}
  style:--px-at={at(id)}
  {disabled}
  onclick={onpick}
  onpointerenter={onnear}
  onfocus={onnear}
>
  <span class="art"><img src={paintingOf(greatWork)} alt="" width="480" height="480" draggable="false" /></span>
  <span class="words">
    <span class="name">{name}</span>
    <span class="note">{note}</span>
  </span>
</button>

<style>
  .deck {
    position: relative;
    display: grid;
    grid-template-columns: var(--tile-art, 86px) minmax(0, 1fr);
    align-items: center;
    gap: var(--tile-gap, 10px);
    height: var(--tile-h, 84px);
    min-width: 0;
    padding: 0 var(--sp-2) 0 0;
    font: inherit;
    text-align: left;
    color: var(--ink);
    background: var(--px-sink-night) 0 100% / auto 12px repeat-x, var(--px-tooth) var(--px-at), var(--tint);
    border: 1px solid transparent;
    border-image: var(--box);
    border-radius: var(--radius);
    cursor: pointer;
  }
  .art {
    align-self: stretch;
    min-height: 0;
    overflow: clip;
    border-radius: 3px 0 0 3px;
    /* The painting gives out into the ground it is painted on. */
    mask-image: linear-gradient(90deg, #000 62%, #0000);
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 400ms cubic-bezier(0.2, 0.7, 0.2, 1);
  }
  .words {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .name,
  .note {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    overflow-wrap: break-word;
  }
  .name {
    font-size: var(--tile-name, 16px);
    font-weight: 600;
    line-height: 1.2;
  }
  .note {
    font-size: var(--fs-small);
    line-height: 1.3;
    color: var(--ink-soft);
  }
  .deck:hover:not(:disabled) img,
  .on img {
    transform: scale(1.09);
  }
  .deck:hover:not(:disabled):not(.on) {
    border-image: var(--px-edge-gold-strong);
  }
  .deck:disabled {
    cursor: default;
  }
  .deck:disabled:not(.on) {
    opacity: 0.55;
  }
  /* The chosen deck: a firm double line with light coming off it, and its name in gold. */
  .on {
    border-image: var(--px-edge-gold-chosen);
  }
  .on .name {
    color: var(--gold-hi);
  }
  .deck:focus-visible {
    outline: none;
    border-image: var(--px-edge-gold-keys);
  }
  @media (prefers-reduced-motion: reduce) {
    img {
      transition: none;
    }
  }
</style>
