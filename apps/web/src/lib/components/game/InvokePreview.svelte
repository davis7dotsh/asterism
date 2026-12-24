<!--
  The path being traced, in resolution order: each card and what it will do, with its
  what will not happen on one struck line with the condition it fails. Steps the hovered card
  would add are drawn dashed until clicked.
-->
<script lang="ts">
  import { type CardEffect, type Slot, getCard } from "@asterism/game";
  import type { Table } from "#lib/game/table.svelte.ts";
  import { KIND_COLOR } from "#lib/game/geo.ts";
  import { SIGNS } from "#lib/game/hud.ts";
  import { define } from "#lib/glossary.ts";

  let { table, size = 15 }: { table: Table; size?: number } = $props();

  let view = $derived(table.shown!);
  let built = $derived(table.mode.t === "invoke" ? table.mode.path.length : 0);
  let path = $derived(table.shownPath);
  let endOnly = $derived(view.config.resolution === "end");
  /** Long enough to resonate, but its last card will have turned itself face down. */
  let mute = $derived.by(() => {
    const last = table.preview.at(-1);
    const long = view.config.resonance > 0 && path.length >= view.config.resonance;
    return long && !!last && !last.twice && last.effects.some((e) => e.active && e.op === "flip" && e.text.startsWith("Flip this card"));
  });
  let previews = $derived(new Map(table.preview.map((c) => [c.card, c])));

  const ORD = ["", "1st", "2nd", "3rd"];
  const ord = (n: number) => ORD[n] ?? `${n}th`;

  const slotOf = (id: string) => {
    for (const m of view.mats) for (const s of m) if (s?.id === id) return s;
    return null;
  };

  /** A card that echoes shows what it does here, and whose effect that is. */
  const echoOf = (slot: Slot, index: number) => {
    const def = getCard(slot.def);
    const own = slot.reversed && def.reversed ? def.reversed : def.effects;
    const before = path[index - 1];
    return before && own.some((e) => e.op === "echo") ? getCard(slotOf(before)?.def ?? null).name : null;
  };

  const condLabel = (w: NonNullable<CardEffect["when"]>) =>
    w.if === "behind" ? "Behind" : w.if === "pathPosition" ? `${ord(w.n)}+` : w.if === "leap" ? `Leap ${w.n}+` : `Ends ${w.n}+`;

  /** Why a condition fails on this path, in a few words. */
  const why = (w: NonNullable<CardEffect["when"]>, index: number, len: number) =>
    w.if === "behind"
      ? "you are not"
      : w.if === "pathPosition"
      ? `it is ${ord(index + 1)}`
      : w.if === "leap"
        ? index === 0
          ? "it starts the path"
          : "the jump onto it is short"
        : index !== len - 1
          ? "it is not the end"
          : `the path is ${len}`;

  /** What keeps an effect from happening: its condition, or that there is no room for what it brings. */
  const bar = (e: (typeof table.preview)[number]["effects"][number], index: number) => {
    const w = e.when;
    const met =
      !w || (w.if === "pathPosition" ? index + 1 >= w.n : w.if === "endsPath" && index === path.length - 1 && path.length >= w.n);
    if (w && !met) return { label: condLabel(w), title: `${why(w, index, path.length)}. ${define(termOf(w), view.config)}` };
    if (e.op === "draw" || e.op === "search" || e.op === "recover") return { label: "Hand full", title: "" };
    return e.op === "mark" ? { label: "Full", title: "" } : null;
  };

  const termOf = (w: NonNullable<CardEffect["when"]>) =>
    w.if === "pathPosition" ? "2nd+ on the path" : w.if === "leap" ? "Leap N+" : "Ends a path of N+";
</script>

{#snippet lines(c: (typeof table.preview)[number], index: number)}
  {#each c.effects as e, i (i)}
    {@const b = e.active ? null : bar(e, index)}
    <span class={["fx", { off: !e.active }]} style:--k={KIND_COLOR[e.kind]}>
      <i></i>
      <span>
        {#if b}<abbr class="cond" title={b.title || null}>{b.label}:</abbr>{/if}
        <span class="txt">{e.text}</span>
      </span>
    </span>
  {:else}
    <span class="fx off"><i></i><span class="txt">No effect</span></span>
  {/each}
{/snippet}

<ol class="preview" style:--fs="{size}px">
  {#each path as id, index (id)}
    {@const c = previews.get(id)}
    {@const slot = slotOf(id)}
    {@const echo = slot ? echoOf(slot, index) : null}
    <li class={{ pending: index >= built }}>
      <span class="pos">{index + 1}</span>
      <span class="pname">{getCard(slot?.def ?? null).name}{#if echo}<em>as {echo}</em>{/if}</span>
      <span class="effects">
        {#if c}{@render lines(c, index)}
        {:else if endOnly}
          <span class="fx off carry"><i></i><span>Carries the path; only the end card resolves</span></span>
        {/if}
      </span>
    </li>
    {#if c?.twice}
      <!-- Resonance: the last card sounds again, harm apart. -->
      <li class={["again", { pending: index >= built }]}>
        <span class="pos"><svg viewBox="0 0 22 22" aria-hidden="true"><path d={SIGNS.again.d} /><path d={SIGNS.again.again} class="thin" /></svg></span>
        <span class="pname">{getCard(slot?.def ?? null).name}<em>again, by resonance</em></span>
        <span class="effects">
          {@render lines({ ...c, effects: c.effects.filter((e) => e.active && e.kind !== "harm") }, index)}
        </span>
      </li>
    {:else if mute && index === path.length - 1}
      <li class="mute">Turns face down, so it does not repeat</li>
    {/if}
  {/each}
</ol>

<style>
  .preview {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: var(--fs);
    line-height: 1.35;
  }
  li {
    position: relative;
    display: grid;
    grid-template-columns: 22px minmax(0, 1fr);
    column-gap: 6px;
    padding: 2px 0 2px 0;
    border-left: 2px solid transparent;
  }
  li.pending {
    opacity: 0.62;
    padding-left: 4px;
    margin-left: -6px;
  }
  /* A step not yet clicked: a broken blue pencil line down its side. */
  li.pending::before {
    content: "";
    position: absolute;
    left: -4px;
    top: 0;
    bottom: 0;
    width: 6px;
    background: #4dabf7;
    mask: var(--tx-bar-dash) 50% 0 / 6px auto repeat-y;
  }
  .pos {
    grid-row: span 2;
    color: #4dabf7;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .pname {
    color: #fff;
    font-weight: 600;
  }
  .pname em {
    margin-left: 0.5em;
    font-style: normal;
    font-weight: 500;
    color: #e6c77e;
  }
  .pos svg {
    width: 17px;
    height: 17px;
    margin: 1px 0 -3px -2px;
    fill: none;
    stroke: #ffd37a;
    stroke-width: 1.8;
    stroke-linecap: round;
  }
  .pos .thin {
    stroke-width: 0.9;
    opacity: 0.6;
  }
  .effects {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .effects {
    min-width: 0;
  }
  .fx {
    display: flex;
    align-items: baseline;
    gap: 6px;
    color: color-mix(in srgb, var(--k) 70%, #fff);
  }
  .fx > i {
    width: 9px;
    height: 9px;
    margin: -1.5px;
    background: var(--k);
    mask: var(--tx-blob) center / contain no-repeat;
    flex: none;
    translate: 0 -1px;
  }
  .fx.off {
    color: #a3977f;
  }
  .fx.off > span {
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  li.mute {
    display: block;
    padding-left: 30px;
    color: #a3977f;
  }
  .fx.off .txt {
    text-decoration: line-through;
    text-decoration-color: #7d725c99;
  }
  .fx.off > i {
    background: #6c6250;
  }
  .fx.carry > span {
    font-style: italic;
  }
  .cond {
    text-decoration: none;
    font-weight: 600;
    color: #e6c77e;
    cursor: help;
  }
  .fx.off .cond {
    color: #b08a7e;
    display: inline;
  }
</style>
