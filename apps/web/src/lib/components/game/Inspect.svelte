<!--
  A card shown large with its full text, its ports as they work right now, its state on the
  mat, and the keywords it uses, worded for the rules in play. Fills a fixed box; long text
  scrolls inside it, the box never grows.
-->
<script lang="ts">
  import { terms } from "#lib/terms.svelte.ts";
  import { activePorts, getCard, type RulesConfig } from "@asterism/game";
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import type { Inspect } from "#lib/game/table.svelte.ts";
  import type { LookConfig } from "#lib/look.ts";
  import { define, glossaryOf } from "#lib/glossary.ts";
  import { ICONS } from "#lib/game/marks.ts";

  let {
    card,
    look,
    width,
    rules,
    height,
    row = false,
    compact = false,
    flies = false,
    onclose,
  }: {
    card: Inspect;
    look: LookConfig;
    /** Width of the card picture. */
    width: number;
    rules: RulesConfig;
    /** Fixed box height. */
    height: number;
    /** Picture left, text right; otherwise stacked. */
    row?: boolean;
    /** Phone width: smaller text. */
    compact?: boolean;
    /** The card is flying in from where it was hovered: the picture waits for it to land. */
    flies?: boolean;
    onclose: () => void;
  } = $props();

  let def = $derived(card.def ? getCard(card.def) : null);
  /** Entries that match nearly every card and explain none of them. */
  const GENERIC = new Set(["Choices", "Your cards, enemy cards"]);
  let words = $derived(
    def && def.type !== "greatWork" ? glossaryOf(def, rules).filter((w) => !GENERIC.has(w.term)) : [],
  );
  const SIDE = { N: "top", E: "right", S: "bottom", W: "left" } as const;
  let ports = $derived.by(() => {
    if (!def || def.type === "greatWork") return null;
    // The ports as they connect now: turned with the card when reversing rotates it.
    const live = activePorts(
      { id: "", def: def.id, owner: 0, face: "up", reversed: card.reversed, spent: false, ward: false, sigils: 0 },
      rules,
    );
    return live.length ? live.map((p) => SIDE[p]).join(", ") : "none";
  });
  let kind = $derived(
    !def ? "" : def.type === "greatWork" ? terms.greatWork : def.type === "major" ? "Major" : `Lesser · ${def.suit}`,
  );
  let s = $derived(card.slot);

  /**
   * The keyword list must fit its box with nothing cut off: step its type down a little,
   * then leave out entries from the end (they are all in How to play).
   */
  const fit = (node: HTMLElement) => {
    void words;
    void s;
    const rows = [...node.querySelectorAll<HTMLElement>(":scope > div")];
    for (const r of rows) r.hidden = false;
    node.style.fontSize = "";
    const over = () => node.scrollHeight > node.clientHeight + 1;
    for (let px = 14; over() && px >= 13; px -= 0.5) node.style.fontSize = `${px}px`;
    for (let i = rows.length - 1; over() && i >= 0; i--) rows[i]!.hidden = true;
  };
</script>

<div class={["inspect", { pinned: card.pinned, row, compact, flies }]} style:height="{height}px">
  <div class="face" style:width="{width}px">
    <CardFace
      card={def}
      size="large"
      {look}
      {width}
      state={{ reversed: card.reversed, reversedView: rules.reversed === "rotate" ? "readable" : "effect" }}
    />
  </div>
  <div class="about">
    {#if def}
      <div class="name">{def.name}</div>
      <div class="meta">{kind}{def.tags.length ? ` · ${def.tags.join(", ")}` : ""}</div>
      {#if ports !== null && card.faceDown}
        <!-- Face down it has none of these: say they are printed, not working. -->
        <div class="meta">
          Printed power {def.power} · ports {def.ports.map((p) => SIDE[p]).join(", ") || "none"}<span class="turned"> (none work face down)</span>
        </div>
      {:else if ports !== null}
        <div class="meta">
          Power {def.power} · ports {ports}{#if card.reversed && rules.reversed === "rotate"}<span class="turned"> (turned with the card)</span>{/if}
        </div>
      {/if}
      <p class={{ dim: card.reversed && !!def.reversedText }}>{def.text}</p>
      {#if def.reversedText}
        <p class={{ dim: !card.reversed }}><span class="tag">Reversed</span> {def.reversedText}</p>
      {/if}
      {#if card.faceDown || s}
        <ul class="state">
          {#if card.faceDown}<li><b>Face down.</b> Only you can see it. No power, no ports, no effect; it blocks sight lines.</li>{/if}
          {#if s?.spent}<li><b>Spent.</b> Its {terms.constellation} was invoked this turn; it can be invoked again on {s.mine ? "your" : "their"} next turn.</li>{/if}
          {#if s?.ward}<li><b>Warded.</b> The next enemy effect on it is stopped.</li>{/if}
          {#if s && s.sigils > 0}<li><b>{s.sigils} sigil{s.sigils === 1 ? "" : "s"}.</b> +{s.sigils} power to its {terms.constellation}.</li>{/if}
        </ul>
      {/if}
    {:else}
      <div class="name">Face down</div>
      <p class="dim">No ports, no effect. Blocks sight lines until flipped.</p>
      {#if s?.spent}<p class="dim">{define("Spent", rules)}</p>{/if}
    {/if}
  </div>
  {#if words.length}
    <dl {@attach fit}>
      {#each words as w (w.term)}
        <div><dt>{w.term}</dt> <dd>{w.text}</dd></div>
      {/each}
    </dl>
  {/if}
  {#if card.pinned}
    <button type="button" aria-label="Close" title="Close (Esc)" onclick={onclose}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d={ICONS.close.d} /><path d={ICONS.close.again} class="again" /></svg>
    </button>
  {/if}
</div>

<style>
  .inspect {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 12px;
    box-sizing: border-box;
    overflow: hidden;
    /* A sheet of aubergine paper, shaded in broad strokes. */
    background: var(--tx-panel-aubergine), #110a1b;
    border: 1px solid transparent;
    border-image: var(--px-frame-gold);
    border-radius: var(--radius);
    pointer-events: none;
  }
  .row {
    display: grid;
    grid-template-columns: auto 1fr;
    grid-template-rows: auto 1fr;
    column-gap: 18px;
    row-gap: 12px;
    align-content: start;
  }
  /* Keywords sit under the text, beside the picture. */
  .row .face {
    grid-row: 1 / -1;
    align-self: center;
  }
  .pinned {
    pointer-events: auto;
  }
  .face {
    align-self: center;
    flex: none;
  }
  /* Opening: the words settle into place while the picture lands. */
  .about,
  dl {
    animation: settle 240ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  dl {
    animation-delay: 50ms;
  }
  .flies .face {
    animation: land 320ms ease-out both;
  }
  @keyframes settle {
    from {
      opacity: 0;
      translate: 10px 0;
    }
  }
  @keyframes land {
    0%,
    62% {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .about,
    dl,
    .flies .face {
      animation: none;
    }
  }
  .about {
    display: flex;
    flex-direction: column;
    gap: 6px;
    color: var(--ink);
    font-size: 16px;
    min-width: 0;
  }
  /* Room for the pinned Close button, kept when only peeking so pinning never rewraps. */
  .name {
    font-family: var(--font-serif);
    font-size: 30px;
    font-weight: 600;
    line-height: 1.05;
    color: #fff;
    padding-right: 34px;
  }
  .meta {
    color: var(--ink-soft);
    font-size: 14px;
    text-transform: capitalize;
  }
  .turned {
    text-transform: none;
    margin-left: 0.3em;
  }
  p {
    margin: 6px 0 0;
    line-height: 1.4;
  }
  .dim {
    color: var(--ink-dim);
  }
  .tag {
    color: var(--gold-hi);
    font-weight: 600;
  }
  .state {
    list-style: none;
    margin: 6px 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 15px;
    line-height: 1.35;
    color: #cfe0ff;
  }
  .state b {
    font-weight: 600;
    color: #8fc8ff;
  }
  dl {
    margin: 0;
    padding-top: 10px;
    border-top: 1px solid transparent;
    border-image: var(--px-rule-t);
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 14.5px;
    line-height: 1.35;
    color: var(--ink-soft);
    min-height: 0;
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: #d8b66a44 transparent;
  }
  dt,
  dd {
    display: inline;
    margin: 0;
  }
  dt {
    color: var(--gold-hi);
    font-weight: 600;
  }
  button {
    position: absolute;
    right: 10px;
    top: 10px;
    display: grid;
    place-items: center;
    color: var(--ink);
    background: var(--tx-disc-badge) center / 100% 100% no-repeat;
    border: 0;
    width: 30px;
    height: 30px;
    padding: 0;
    cursor: pointer;
  }
  button svg {
    width: 14px;
    height: 14px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linecap: round;
  }
  .again {
    stroke-width: 0.9;
    opacity: 0.5;
  }
  .compact .about {
    font-size: 14px;
  }
  .compact .name {
    font-size: 22px;
  }
  .compact .meta,
  .compact .state,
  .compact dl {
    font-size: 13px;
  }
</style>
