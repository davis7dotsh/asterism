<!-- A row of mutually exclusive choices. Equal-width cells, so switching never reflows. -->
<script lang="ts" generics="T">
  import { at } from "#lib/theme/pencil.ts";

  const hash = (label: string) => [...label].reduce((h, c) => h + c.charCodeAt(0), label.length);
  /** Stacked controls each get one of the four drawings of the box, so no two in a column match. */
  const boxOf = (label: string) => `var(--px-edge-gold${["", "-2", "-3", "-4"][hash(label) % 4]})`;

  let {
    options,
    value,
    onchange,
    label,
    disabled = false,
    size = "md",
  }: {
    options: ReadonlyArray<{ readonly value: T; readonly label: string }>;
    value: T;
    onchange: (value: T) => void;
    label: string;
    disabled?: boolean;
    size?: "sm" | "md";
  } = $props();
</script>

<div class={["seg", size, { turned: hash(label) % 3 === 0 }]} role="radiogroup" aria-label={label} style:--px-at={at(label)} style:--px-at-x={at(label).split(" ")[0]} style:--seg-edge={boxOf(label)} style:--seg-light="{96 + (hash(label) % 5) * 22}px" style:--seg-shade="{84 + ((hash(label) >> 2) % 5) * 26}px">
  {#each options as o (String(o.value))}
    <button
      type="button"
      role="radio"
      aria-checked={o.value === value}
      class={{ on: o.value === value }}
      {disabled}
      onclick={() => onchange(o.value)}>{o.label}</button
    >
  {/each}
</div>

<style>
  .seg {
    display: grid;
    /* A parent may set `--seg-cols: minmax(0, 1fr)` for equal cells, `--seg-pad` and `--seg-wrap: normal` for tight ones. */
    grid-auto-columns: var(--seg-cols, auto);
    grid-auto-flow: column;
    border: 1px solid transparent;
    border-image: var(--seg-edge, var(--px-edge-gold));
    border-radius: var(--radius);
    background:
      var(--px-well-night) var(--px-at-x) 0 / auto 13px repeat-x,
      var(--px-tooth),
      #0b0818;
  }
  button {
    position: relative;
    font: inherit;
    font-size: var(--fs-body);
    line-height: 1.2;
    color: var(--ink);
    background: transparent;
    border: 0;
    padding: 9px var(--seg-pad, 12px);
    cursor: pointer;
    white-space: var(--seg-wrap, nowrap);
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sm button {
    font-size: var(--fs-small);
    padding: 7px 10px;
  }
  /* Cells are parted by a short pencil stroke, each a different one; the burnished cell covers the ones beside it. */
  button + button {
    border-left: 1px solid transparent;
  }
  button + button::before {
    content: "";
    position: absolute;
    left: -3px;
    top: 6px;
    bottom: 6px;
    width: 6px;
    background: var(--px-tick-v) center / 6px 100% no-repeat;
    pointer-events: none;
  }
  button:nth-child(3n) + button::before {
    background-image: var(--px-tick-v-2);
  }
  button:nth-child(3n + 2) + button::before {
    background-image: var(--px-tick-v-3);
  }
  /* The burnished cell has a pale drawn edge on both sides instead of a cut one. */
  .on::before,
  .on::after {
    content: "";
    position: absolute;
    left: -2px;
    top: 0;
    bottom: 0;
    width: 6px;
    background: var(--px-rule-v-gilt) 50% 0 / 6px auto repeat-y;
    pointer-events: none;
  }
  .on::after {
    left: auto;
    right: -2px;
  }
  /* The fill stays inside the turned corners of the box. */
  button:first-child {
    border-radius: 3px 0 0 3px;
  }
  button:last-child {
    border-radius: 0 3px 3px 0;
  }
  .on:first-child::before,
  .on:last-child::after,
  .on + button::before {
    display: none;
  }
  button:hover:not(:disabled):not(.on) {
    background-image: var(--px-hatch-lilac);
  }
  button:active:not(:disabled):not(.on) {
    background-image: var(--px-hatch-gold-light);
  }
  /* The chosen cell is burnished like the primary button: even gold, a white-gold pencil in one top corner, umber in the opposite foot. */
  .on {
    /* How far the corner work reaches is the control's own, so a column of them is not one stamp. */
    background:
      var(--px-gild-light) left top / var(--seg-light) auto no-repeat,
      var(--px-gild-shade) right bottom / var(--seg-shade) auto no-repeat,
      var(--px-burnish-gold) var(--px-at),
      #cfa750;
    color: #1a0f08;
    font-weight: 600;
  }
  .turned .on {
    background-image: var(--px-gild-light-2), var(--px-gild-shade-2), var(--px-burnish-gold);
    background-position:
      right top,
      left bottom,
      var(--px-at);
  }
  button:focus-visible {
    outline-offset: -3px;
    z-index: 1;
  }
  button:disabled {
    cursor: default;
    opacity: 0.55;
  }
</style>
