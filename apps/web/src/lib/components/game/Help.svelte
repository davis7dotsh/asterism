<!-- Help over the table, in three pages of one fixed size. The words on the cards in view come first. -->
<script lang="ts">
  import { type PlayerView, getCard } from "@asterism/game";
  import RulesBrief from "#lib/components/RulesBrief.svelte";
  import Seg from "#lib/ui/Seg.svelte";
  import { glossary, glossaryOf } from "#lib/glossary.ts";

  let { view, touch = false, onclose }: { view: PlayerView; touch?: boolean; onclose: () => void } = $props();

  const TABS = [
    { value: "rules", label: "Rules" },
    { value: "controls", label: "Controls" },
    { value: "glossary", label: "Glossary" },
  ] as const;
  let tab = $state<(typeof TABS)[number]["value"]>("rules");

  let inView = $derived(
    new Set(
      [...view.hand.map((h) => h.def), ...view.mats.flatMap((m) => m.flatMap((s) => (s?.def ? [s.def] : [])))].flatMap((d) =>
        glossaryOf(getCard(d), view.config).map((g) => g.term),
      ),
    ),
  );
  let words = $derived(glossary(view.config).toSorted((a, b) => Number(inView.has(b.term)) - Number(inView.has(a.term))));

  const MOUSE = [
    ["Click, or drag", "play a hand card onto a lit cell"],
    ["A / D", "take the last or next card in your hand"],
    ["R / F", "play it reversed, or face down"],
    ["Click your cards", "trace a path along their links"],
    ["R", "invoke the traced path"],
    ["Z", "one step back on the path; in practice, take back your last play"],
    ["W, or the wheel", "another route"],
    ["Wheel", "turn the card you are placing"],
    ["Arrows, Enter", "move over the cells, and press one"],
    ["F", "flip a face-down card you clicked"],
    ["O", "offer two hand cards for one more play, while they have 2+ more face up"],
    ["S", "skip a choice; Shift+S skips the rest"],
    ["E", "end your turn"],
    ["Q", "cancel"],
    ["1 / 2 / 3", "their mat, both mats, yours"],
    ["Right-click", "read any card"],
    ["H", "a hint, in practice"],
    ["M", "sound on or off"],
  ] as const;
  const FINGER = [
    ["Tap a card, then a cell", "play it there; or drag it"],
    ["Tap it again", "read it"],
    ["Hold any card", "read it"],
    ["Tap your cards", "trace a path along their links"],
    ["Tap the last one again", "invoke the path"],
  ] as const;
</script>

<div class="help" role="dialog" aria-modal="true" aria-label="How to play" tabindex="-1">
  <div class="head">
    <h2 class="ui-h2">How to play</h2>
    <div class="tabs"><Seg label="Page" size="sm" options={TABS} value={tab} onchange={(t) => (tab = t)} /></div>
  </div>
  {#key tab}
    <div class="scroll">
      {#if tab === "rules"}
        <RulesBrief rules={view.config} diagrams />
      {:else if tab === "controls"}
        <dl class={["keys", { two: !touch }]}>
          {#each touch ? FINGER : MOUSE as [key, does] (key + does)}
            <div>
              <dt>{key}</dt>
              <dd>{does}</dd>
            </div>
          {/each}
        </dl>
      {:else}
        <dl class="glossary">
          {#each words as g (g.term)}
            <dt class={{ here: inView.has(g.term) }}>{g.term}</dt>
            <dd>{g.text}</dd>
          {/each}
        </dl>
      {/if}
    </div>
  {/key}
  <div class="foot">
    <button type="button" class="ui-btn ui-primary" onclick={onclose}>Back to the game</button>
  </div>
</div>

<style>
  .help {
    width: 860px;
    max-width: calc(100% - 20px);
    height: 640px;
    max-height: calc(100% - 32px);
    outline: none;
    display: flex;
    flex-direction: column;
    gap: var(--sp-4);
    padding: var(--sp-5);
    box-sizing: border-box;
    /* Dense small text sits here: dark shading only, no bright strokes behind it. */
    background: var(--px-tooth), var(--px-hatch-night), #15112c;
    border: 1px solid transparent;
    border-image: var(--px-frame-gold);
    border-radius: var(--radius);
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px 24px;
  }
  .tabs {
    width: 300px;
    --seg-cols: minmax(0, 1fr);
  }
  .scroll {
    flex: 1;
    overflow-y: auto;
    min-height: 0;
    padding-right: var(--sp-3);
    scrollbar-width: thin;
    scrollbar-gutter: stable;
    scrollbar-color: #d8b66a44 transparent;
  }
  dl {
    margin: 0;
    font-size: var(--fs-body);
    line-height: 1.5;
  }
  .keys div {
    display: grid;
    grid-template-columns: 178px 1fr;
    gap: var(--sp-4);
    padding-bottom: var(--sp-2);
    break-inside: avoid;
  }
  /* All of them in sight at once. */
  .two {
    columns: 2;
    column-gap: var(--sp-5);
    line-height: 1.4;
  }
  .two div {
    grid-template-columns: 118px 1fr;
    gap: var(--sp-3);
  }
  dt {
    font-weight: 600;
    color: var(--ink-soft);
  }
  .keys dt,
  dt.here {
    color: var(--gold-hi);
  }
  dd {
    margin: 0;
    color: var(--ink);
  }
  .glossary dd {
    margin-bottom: var(--sp-3);
  }
</style>
