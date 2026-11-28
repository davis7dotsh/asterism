<!--
  One card, large, beside its label. The stage and the label column are fixed sizes, so moving
  between cards changes what is in them and nothing else.
-->
<script module lang="ts">
  import { MARKS, PORT_CARD, STAGE_W, sketch, stage } from "#lib/lab/sketch.ts";

  /** The pencil a major or a Great Work is lit with; lesser cards use their suit's. */
  const GILT = "#e6c77e";
  /** The drawn ground for each colour and card shape shown so far. */
  const grounds = new Map<string, string>();
  const groundOf = (color: string, ratio: number, margin: number) => {
    const key = `${color} ${ratio}`;
    // Clear space to the right of the card, in the drawing's units: the stage's spare width and most of the gap before the label.
    const made = grounds.get(key) ?? stage(color, ratio, margin, 22 + Math.max(0, 150 * (0.62 * ratio - 1)));
    grounds.set(key, made);
    return made;
  };
  /**
   * The drawing's margin for a card of this height / width, so the halo reaches as far on the
   * screen round a wide plaque as round a tall card (the stage is 0.62 as wide as it is tall).
   */
  const marginOf = (ratio: number) => Math.round(40 / Math.min(0.62, 1 / ratio));
</script>

<script lang="ts">
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import { SUIT_COLORS, SUIT_NAMES } from "@asterism/card-art";
  import { CARD_LIST, type CardDef, PRESET_DECKS, type RulesConfig } from "@asterism/game";
  import { glossaryOf } from "#lib/glossary.ts";
  import { GREAT_WORK_RATIO, type LookConfig, ratioOf } from "#lib/look.ts";
  import { cap, terms } from "#lib/terms.svelte.ts";
  import { need } from "#lib/theme/pencil.ts";
  import Seg from "#lib/ui/Seg.svelte";
  import { modal } from "#lib/ui/modal.ts";

  let {
    card,
    list,
    look,
    rules,
    onopen,
    onclose,
  }: {
    card: CardDef;
    rules: RulesConfig;
    /** The cards Previous and Next walk through. */
    list: ReadonlyArray<CardDef>;
    look: LookConfig;
    onopen: (id: string) => void;
    onclose: () => void;
  } = $props();
  // Opened over a page full of cards: its drawings go on this view alone (see `onDemand`).
  sketch.within("[data-focus]", "veil");
  need.within("[data-focus]", "rings", "blobs", "select");

  /** Back to upright whenever the card changes. */
  let reversed = $derived((card.id, false));
  /** Reversed turns the card 180°, so its ports swap sides. */
  let ports = $derived(reversed ? card.ports.map((p) => TURNED[p]) : card.ports);
  /** Height / width of the card on the stage, and the ground drawn to fit it. */
  let ratio = $derived(card.type === "greatWork" ? GREAT_WORK_RATIO : ratioOf(look));
  let margin = $derived(marginOf(ratio));
  let ground = $derived(groundOf(card.suit ? SUIT_COLORS[card.suit] : GILT, ratio, margin));
  let at = $derived(list.findIndex((c) => c.id === card.id));
  const step = (by: number) => {
    const next = list[(at + by + list.length) % list.length];
    if (next) onopen(next.id);
  };

  let kind = $derived(
    card.type === "greatWork" ? terms.greatWork : card.type === "major" ? "Major" : `Lesser · ${SUIT_NAMES[card.suit ?? "ember"]}`,
  );
  let variants = $derived(CARD_LIST.filter((c) => c.name === card.name && c.type === card.type));
  let decks = $derived(PRESET_DECKS.filter((d) => d.greatWork === card.id || d.cards.includes(card.id)));
  /**
   * Only the keywords this card's own text names. The catch-all entries (they match nearly every
   * card) and "Path" beside a more specific path entry live in the Glossary section instead.
   */
  const GENERIC = new Set(["Choices", "Your cards, enemy cards", "Reversed"]);
  let words = $derived.by(() => {
    const all = glossaryOf(card, rules).filter((g) => !GENERIC.has(g.term));
    return all.some((g) => g.term !== "Path" && /path/i.test(g.term)) ? all.filter((g) => g.term !== "Path") : all;
  });
  const SIDES = { N: "top", E: "right", S: "bottom", W: "left" } as const;
  const TURNED = { N: "S", E: "W", S: "N", W: "E" } as const;

  const onkey = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.key === "Escape") onclose();
    else if (e.key === "ArrowRight" || e.key === "ArrowDown") step(1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") step(-1);
    else return;
    e.preventDefault();
  };
</script>

<svelte:window onkeydown={onkey} />

<div class="veil" data-focus role="presentation" {@attach modal} onclick={(e) => e.target === e.currentTarget && onclose()}>
  <div class="focus" role="dialog" aria-modal="true" aria-label={card.name} tabindex="-1">
    <button type="button" class="arrow prev" aria-label="Previous card" onclick={() => step(-1)}>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d={MARKS.prev.main} /><path class="again" d={MARKS.prev.again} /></svg>
    </button>

    <div class="stage" style:--ar={1 / ratio} style:--m={margin / STAGE_W}>
      {#key card.id}
        <span class="ground" style:background-image={ground}></span>
        <span class="face">
          <CardFace {card} size="large" {look} width={480} state={{ reversed, reversedView: "readable" }} />
        </span>
      {/key}
    </div>

    <div class="label">
      <h2 class="ui-h1">{card.name}</h2>
      <p class="kind">
        {#if card.suit}<i style:background={SUIT_COLORS[card.suit]}></i>{/if}
        {kind}{card.tags.length ? ` · ${card.tags.map(cap).join(", ")}` : ""}
      </p>

      {#if card.type !== "greatWork"}
        <dl class="facts">
          <div>
            <dt class="ui-label">Power</dt>
            <dd><b>{card.power}</b></dd>
          </div>
          <div>
            <dt class="ui-label">Ports</dt>
            <dd>
              <svg viewBox="0 0 28 40" width="34" height="48" aria-hidden="true">
                <path class="shade" d={PORT_CARD.shade} />
                <path class="edge" d={PORT_CARD.edge} />
                <path class="edge again" d={PORT_CARD.again} />
                {#each ports as p (p)}<path class="port" d={PORT_CARD.port[p]} />{/each}
              </svg>
              {ports.map((p) => SIDES[p]).join(", ") || "none"}
            </dd>
          </div>
        </dl>
      {/if}

      <p class="effect">{card.text}</p>
      {#if card.reversedText}
        <p class="effect rev"><span class="ui-label">Reversed</span>{card.reversedText}</p>
        <Seg
          label="Card side"
          size="sm"
          options={[
            { value: false, label: "Upright" },
            { value: true, label: "Reversed" },
          ]}
          value={reversed}
          onchange={(v) => (reversed = v)}
        />
      {/if}

      {#if variants.length > 1}
        <div class="row">
          <span class="ui-label">Suits</span>
          <span class="thumbs">
            {#each variants as v (v.id)}
              <button
                type="button"
                class={["thumb", { on: v.id === card.id }]}
                aria-label="{v.name}, {v.suit}"
                aria-current={v.id === card.id}
                onclick={() => onopen(v.id)}
              >
                <CardFace card={v} size="tiny" {look} width={44} />
              </button>
            {/each}
          </span>
        </div>
      {/if}
      <div class="row">
        <span class="ui-label">Decks</span>
        <span class="decks">{decks.map((d) => d.name).join(", ") || "In no preset deck"}</span>
      </div>
      {#if words.length}
        <dl class="words">
          {#each words as g (g.term)}
            <div><dt>{g.term}</dt><dd>{g.text}</dd></div>
          {/each}
        </dl>
      {/if}

    </div>

    <button type="button" class="arrow next" aria-label="Next card" onclick={() => step(1)}>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d={MARKS.next.main} /><path class="again" d={MARKS.next.again} /></svg>
    </button>
    <button type="button" class="arrow close" aria-label="Close" onclick={onclose}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d={MARKS.close.main} /><path class="again" d={MARKS.close.again} /></svg>
    </button>
  </div>
</div>

<style>
  .veil {
    position: fixed;
    inset: 0;
    z-index: 150;
    display: grid;
    place-items: center;
    overflow: clip;
    /* A dark sheet laid over the page, worked broadly in aubergine. */
    background: var(--px-tooth), var(--sk-veil), #07060e;
  }
  .focus {
    --h: min(calc(100dvh - 96px), 900px);
    position: relative;
    display: grid;
    grid-template-columns: 52px calc(var(--h) * 0.62) min(540px, calc(100vw - var(--h) * 0.62 - 290px)) 52px;
    column-gap: 40px;
    align-items: center;
    height: var(--h);
  }
  .stage {
    position: relative;
    height: var(--h);
    container-type: size;
  }
  /*
    The drawn ground: tone shaded round the card in its suit's pencil, a hatched shadow and a
    close glow. It is the card's own shape, grown by the drawing's margin all round.
  */
  .ground {
    --cw: min(100cqw, 100cqh * var(--ar));
    position: absolute;
    left: 50%;
    top: 50%;
    width: calc(var(--cw) * (1 + 2 * var(--m)));
    height: calc(var(--cw) / var(--ar) + var(--cw) * 2 * var(--m));
    translate: -50% -50%;
    background: center / 100% 100% no-repeat;
    /* The pencil is lifted before the label: nothing is shaded under its text. */
    mask-image: linear-gradient(90deg, #000 calc(50% + 50cqw), #0000 calc(50% + 50cqw + 36px));
    pointer-events: none;
    animation: arrive 180ms ease-out;
  }
  .face {
    position: absolute;
    inset: 0;
    animation: arrive 180ms ease-out;
  }
  .face :global(.card-face) {
    display: block !important;
    width: 100%;
    height: 100%;
  }
  .face :global(svg) {
    display: block;
    width: 100%;
    height: 100%;
  }
  @keyframes arrive {
    from {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .face,
    .ground {
      animation: none;
    }
  }
  .label {
    position: relative;
    align-self: stretch;
    display: flex;
    flex-direction: column;
    gap: var(--sp-5);
    padding: var(--sp-5) var(--sp-3) var(--sp-5) 0;
    min-height: 0;
    /* A card with a lot to say scrolls the whole label, with a visible bar, rather than clipping. */
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: #d8b66a66 transparent;
  }
  .label > :global(*) {
    flex: none;
  }
  h2 {
    font-size: 52px;
  }
  .kind {
    margin: calc(var(--sp-3) * -1) 0 0;
    display: flex;
    align-items: center;
    gap: var(--sp-2);
    font-size: var(--fs-lead);
    color: var(--ink-soft);
  }
  /* The suit's colour as a scribbled dot. */
  .kind i {
    width: 12px;
    height: 12px;
    margin: -1px;
    mask: var(--px-blob-1) center / contain no-repeat;
  }
  .facts {
    margin: 0;
    display: flex;
    gap: var(--sp-7);
    padding: var(--sp-4) 0;
    border-block: 1px solid transparent;
    border-image: var(--px-rule-y);
  }
  .facts div {
    display: flex;
    flex-direction: column;
    gap: var(--sp-1);
  }
  .facts dd {
    margin: 0;
    display: flex;
    align-items: center;
    gap: var(--sp-3);
    height: 48px;
    font-size: var(--fs-body);
    color: var(--ink);
  }
  .facts b {
    font-family: var(--font-serif);
    font-weight: 500;
    font-size: 38px;
    font-variant-numeric: lining-nums;
    line-height: 1;
    color: var(--gold-hi);
  }
  /* The ports diagram: a sketched card, lightly shaded, with a scribbled dot on each side that has a port. */
  .facts path {
    fill: none;
    stroke: var(--ink-dim);
    stroke-width: 1.3;
    stroke-linecap: round;
  }
  .facts .shade {
    stroke-width: 1.6;
    opacity: 0.3;
  }
  .facts .again {
    stroke-width: 0.8;
    opacity: 0.6;
  }
  .facts .port {
    fill: var(--gold-hi);
    stroke: var(--gold-hi);
    stroke-width: 0.9;
    stroke-linejoin: round;
  }
  .effect {
    margin: 0;
    font-size: 20px;
    line-height: 1.45;
    color: var(--ink);
  }
  .rev {
    margin-top: calc(var(--sp-2) * -1);
  }
  .rev .ui-label {
    display: block;
    margin-bottom: 2px;
    color: var(--gold);
  }
  .label > :global(.seg) {
    align-self: flex-start;
    margin-top: calc(var(--sp-3) * -1);
  }
  .label > .words {
    margin: 0;
    padding: var(--sp-4) 0 0;
    border-top: 1px solid transparent;
    border-image: var(--px-rule-t);
    display: flex;
    flex-direction: column;
    gap: var(--sp-3);
  }
  .words dt {
    display: inline;
    font-weight: 600;
    color: var(--gold-hi);
  }
  .words dt::after {
    content: ". ";
  }
  .words dd {
    display: inline;
    margin: 0;
    color: var(--ink-soft);
  }
  .words div {
    font-size: var(--fs-small);
    line-height: 1.5;
  }
  .row {
    display: grid;
    grid-template-columns: 56px 1fr;
    align-items: center;
    gap: var(--sp-3);
  }
  .row + .row {
    margin-top: calc(var(--sp-3) * -1);
  }
  .thumbs {
    display: flex;
    gap: var(--sp-3);
  }
  .thumb {
    position: relative;
    zoom: 0.8;
    padding: 0;
    line-height: 0;
    background: none;
    border: 0;
    border-radius: 4px;
    cursor: pointer;
    opacity: 0.6;
    transition: opacity 150ms;
  }
  .thumb:hover {
    opacity: 1;
  }
  .thumb.on {
    opacity: 1;
  }
  /* The suit shown now: a firm double line drawn round its thumbnail. */
  .thumb.on::after {
    content: "";
    position: absolute;
    inset: -6px;
    border: 1px solid transparent;
    border-image: var(--px-edge-gold-select);
  }
  .decks {
    font-size: var(--fs-body);
    color: var(--ink);
  }
  /* Round buttons: a ring drawn by hand over dark shading, gone over in gold under the pointer. */
  .arrow {
    --ring: var(--px-ring-1);
    --ring-hi: var(--px-ring-hi-1);
    position: relative;
    /* Above the card's drawn ground, which reaches under the Previous button. */
    z-index: 1;
    display: grid;
    place-items: center;
    width: 52px;
    height: 52px;
    color: var(--ink);
    background: var(--ring) center / 100% 100% no-repeat, var(--px-hatch-night) #0d0b24;
    border: 0;
    border-radius: 50%;
    cursor: pointer;
  }
  .next {
    --ring: var(--px-ring-2);
    --ring-hi: var(--px-ring-hi-2);
  }
  .arrow:hover {
    background-image: var(--ring-hi), var(--px-hatch-gold-light);
  }
  .arrow path {
    fill: none;
    stroke: currentColor;
    stroke-width: 2.1;
    stroke-linecap: round;
  }
  .arrow .again {
    stroke-width: 1.1;
    opacity: 0.6;
  }
  .close {
    --ring: var(--px-ring-3);
    --ring-hi: var(--px-ring-hi-3);
    position: absolute;
    top: 0;
    right: 0;
    width: 44px;
    height: 44px;
  }
  /* Short screens (1280×720): the same label, set tighter, so it fits without scrolling. */
  @media (max-height: 800px) and (min-width: 821px) {
    .label {
      gap: 14px;
      padding-block: var(--sp-1);
    }
    h2 {
      font-size: 36px;
    }
    .kind {
      margin-top: calc(var(--sp-3) * -1);
      font-size: var(--fs-body);
    }
    .facts {
      padding: var(--sp-2) 0;
    }
    .facts dd {
      height: 40px;
    }
    .facts dd svg {
      width: 28px;
      height: 40px;
    }
    .facts b {
      font-size: 32px;
    }
    .effect {
      font-size: 18px;
      line-height: 1.4;
    }
    .label > .words {
      padding-top: var(--sp-3);
      gap: var(--sp-2);
    }
    .thumb {
      zoom: 0.65;
    }
  }
  @media (max-width: 1100px) {
    .focus {
      grid-template-columns: 44px calc(var(--h) * 0.56) minmax(0, 380px) 44px;
      column-gap: 20px;
    }
    .arrow {
      width: 44px;
      height: 44px;
    }
  }
  @media (max-width: 820px) {
    .veil {
      place-items: start center;
      overflow: hidden auto;
    }
    .focus {
      --h: auto;
      grid-template-columns: 1fr 1fr;
      gap: var(--sp-4);
      height: auto;
      width: 100%;
      box-sizing: border-box;
      padding: 64px var(--gutter) 88px;
    }
    .stage {
      grid-column: 1 / -1;
      height: min(62dvh, 150vw);
    }
    .label {
      grid-column: 1 / -1;
      margin: 0;
      padding: 0;
    }
    .label {
      overflow: visible;
    }
    h2 {
      font-size: 40px;
    }
    .arrow.prev,
    .arrow.next {
      position: fixed;
      bottom: 20px;
      background-color: var(--panel);
    }
    .prev {
      left: var(--gutter);
    }
    .next {
      right: var(--gutter);
    }
    .close {
      position: fixed;
      top: 12px;
      right: var(--gutter);
      background-color: var(--panel);
    }
  }
</style>
