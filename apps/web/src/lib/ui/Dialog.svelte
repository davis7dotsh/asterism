<!--
  A modal dialog: dims the page, traps focus (see `modal`), closes on Escape or a click on the
  backdrop. One title, the body, then an optional row of actions.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { modal } from "./modal.ts";

  let {
    title,
    onclose,
    children,
    actions,
    width = 560,
  }: {
    title: string;
    onclose: () => void;
    children: Snippet;
    actions?: Snippet;
    width?: number;
  } = $props();
</script>

<div
  class="veil"
  role="presentation"
  onclick={(e) => e.target === e.currentTarget && onclose()}
  onkeydown={(e) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    onclose();
  }}
  {@attach modal}
>
  <div class="box" role="dialog" aria-modal="true" aria-label={title} tabindex="-1" style:max-width="{width}px">
    <header>
      <h2 class="ui-h2">{title}</h2>
      <button type="button" class="x" aria-label="Close" onclick={onclose}>
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <g fill="none" stroke="currentColor" stroke-linecap="round">
            <path d="M3 4.3Q7 6.1 13.5 12.7M12.7 3Q10.4 8.2 3.6 13.6" stroke="#6b6350" stroke-width="2.8" opacity="0.6" />
            <path d="M2.8 3.9Q6.6 5.8 13.3 12.4M12.4 2.7Q10.2 7.9 3.4 13.3" stroke-width="1.6" />
            <path d="M5.2 4.6Q9.4 7.6 11.6 10.4M10.9 5.6Q8.6 8.4 5.6 10.2" stroke-width="0.9" opacity="0.5" />
            <path d="M2.8 3.9Q6.6 5.8 13.3 12.4M12.4 2.7Q10.2 7.9 3.4 13.3" stroke="#171230" stroke-width="2" stroke-linecap="butt" stroke-dasharray="0.8 4.4 0.6 6.2" />
          </g>
        </svg>
      </button>
    </header>
    <div class="body">{@render children()}</div>
    {#if actions}<footer>{@render actions()}</footer>{/if}
  </div>
</div>

<style>
  .veil {
    position: fixed;
    inset: 0;
    z-index: 150;
    display: grid;
    /* minmax: a wide body scrolls or shrinks, it never widens the box past the screen. */
    grid-template-columns: minmax(0, 1fr);
    place-items: center;
    padding: var(--sp-4);
    /* The page behind is worked over in dark pencil. */
    background: var(--px-hatch-night-heavy) #07060dd9;
  }
  .box {
    width: 100%;
    max-height: calc(100dvh - 32px);
    display: flex;
    flex-direction: column;
    /* A sheet of its own: bare panel paper under the text, indigo and aubergine worked firmly into two corners. */
    background:
      var(--px-paper-tl) left top no-repeat,
      var(--px-paper-br) right bottom no-repeat,
      var(--px-tooth),
      var(--panel);
    border: 1px solid transparent;
    border-image: var(--px-frame-gold);
    border-radius: var(--radius);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--sp-4);
    padding: 20px var(--sp-5) var(--sp-3);
    /* A rule under the title, drawn end to end. */
    background: var(--px-rule-ends) center bottom / calc(100% - 2 * var(--sp-5)) 6px no-repeat;
  }
  .x {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    color: var(--ink-soft);
    background: none;
    border: 0;
    border-radius: var(--radius);
    cursor: pointer;
  }
  .x:hover {
    color: var(--ink);
    background: var(--px-hatch-lilac);
  }
  .body {
    overflow-y: auto;
    padding: 0 var(--sp-5) var(--sp-5);
  }
  footer {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: var(--sp-3);
    padding: var(--sp-3) var(--sp-5);
    border-top: 1px solid transparent;
    border-image: var(--px-rule-t);
  }
</style>
