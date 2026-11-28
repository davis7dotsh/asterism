<!--
  Game log built from events: turn headings, one line per move, and a move's steps (an
  invoke's effects, a flip's reveal) nested under it. Fixed box, sticks to the newest line.
-->
<script lang="ts">
  import type { Seat } from "@asterism/game";
  import type { LogLine } from "#lib/game/table.svelte.ts";
  import { KIND_COLOR } from "#lib/game/geo.ts";

  let {
    lines,
    near,
    size = 15,
  }: { lines: ReadonlyArray<LogLine>; near: Seat; size?: number } = $props();

  const stick = (node: HTMLElement) => {
    const observer = new MutationObserver(() => {
      node.scrollTop = node.scrollHeight;
    });
    observer.observe(node, { childList: true, subtree: true });
    node.scrollTop = node.scrollHeight;
    return () => observer.disconnect();
  };
</script>

<ol class="log" {@attach stick} aria-label="Game log" aria-live="polite" style:--fs="{size}px">
  {#each lines as l (l.id)}
    <li
      class={[l.level, { near: l.seat === near, far: l.seat !== null && l.seat !== near }]}
      style:--k={l.kind ? KIND_COLOR[l.kind] : null}
    >
      {#if l.level === "turn"}<i class="sigil"></i>{/if}{l.text}
    </li>
  {/each}
</ol>

<style>
  .log {
    list-style: none;
    margin: 0;
    padding: 0 4px 4px 0;
    height: 100%;
    overflow-y: auto;
    font-size: var(--fs);
    line-height: 1.45;
    color: var(--ink-soft);
    scrollbar-width: thin;
    scrollbar-color: #d8b66a33 transparent;
  }
  li.top {
    padding: 3px 0 1px 12px;
    color: #e6dcc4;
    position: relative;
  }
  li.top::before {
    content: "";
    position: absolute;
    left: 0;
    top: calc(3px + 0.72em - 5px);
    width: 10px;
    height: 10px;
    background: #d8b66ab0;
    mask: var(--tx-lozenge) center / contain no-repeat;
  }
  li.top.far::before {
    background: #e0857a;
  }
  li.top.near::before {
    background: #8fb7ff;
  }
  li.sub {
    margin-left: 4px;
    padding: 0 0 0 18px;
    /* A light ruled line down the side of a move's steps. */
    border-left: 1px solid transparent;
    background: var(--px-rule-v) -3.5px 0 / 6px auto repeat-y;
    position: relative;
    font-size: calc(var(--fs) - 0.5px);
    color: var(--ink-soft);
  }
  li.sub::before {
    content: "";
    position: absolute;
    left: 5px;
    top: calc(0.72em - 4px);
    width: 9px;
    height: 9px;
    background: var(--k, #8a7d66);
    mask: var(--tx-blob) center / contain no-repeat;
  }
  li.turn {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 10px 0 3px;
    color: #efe6d2;
    font-family: var(--font-serif);
    font-size: calc(var(--fs) + 2.5px);
    font-weight: 500;
  }
  li.turn:first-child {
    padding-top: 2px;
  }
  .sigil {
    width: 14px;
    height: 14px;
    background: var(--px-star-gold) center / contain no-repeat;
  }
  li.turn.far {
    color: #f0c2b8;
  }
  li.turn.near {
    color: #cfe0ff;
  }
</style>
