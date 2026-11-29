<!-- The rules in a minute, the controls, then every keyword the cards use. -->
<script lang="ts">
  import { DEFAULT_RULES, type RulesConfig } from "@asterism/game";
  import RulesBrief from "./RulesBrief.svelte";
  import { glossary } from "#lib/glossary.ts";

  let { rules = DEFAULT_RULES, onclose }: { rules?: RulesConfig; onclose: () => void } = $props();
  let words = $derived(glossary(rules));

  const KEYS = [
    ["Click, or drag", "play a hand card onto a lit cell"],
    ["A / D", "take the last / next card in your hand"],
    ["R / F", "play it reversed / face down"],
    ["Click your cards", "trace a path to invoke"],
    ["R", "invoke the traced path (or click the last card again)"],
    ["1 / 2 / 3", "their mat / both mats / yours"],
    ["F", "flip a face-down card you clicked (R: reversed)"],
    ["W", "another route"],
    ["Z", "one step back on the path"],
    ["S", "skip a choice"],
    ["Q", "cancel"],
    ["E", "end your turn"],
    ["Right-click", "read any card (long-press on touch)"],
  ] as const;
</script>

<div class="howto" role="dialog" aria-modal="true" aria-label="How to play" tabindex="-1">
  <h2 class="ui-h2">How to play</h2>
  <div class="scroll">
    <RulesBrief {rules} />
    <h3 class="ui-h3">Controls</h3>
    <dl class="keys">
      {#each KEYS as [key, does] (key)}
        <dt>{key}</dt>
        <dd>{does}</dd>
      {/each}
    </dl>
    <h3 class="ui-h3">Glossary</h3>
    <dl class="glossary">
      {#each words as g (g.term)}
        <dt>{g.term}</dt>
        <dd>{g.text}</dd>
      {/each}
    </dl>
  </div>
  <button type="button" class="ui-btn ui-primary" onclick={onclose}>Got it</button>
</div>

<style>
  .howto {
    width: 680px;
    max-width: calc(100% - 24px);
    max-height: calc(100% - 40px);
    display: flex;
    flex-direction: column;
    gap: var(--sp-4);
    padding: var(--sp-5);
    /* Dense small text sits here: dark shading only, no bright strokes behind it. */
    background: var(--px-tooth), var(--px-hatch-night), #15112c;
    border: 1px solid transparent;
    border-image: var(--px-frame-gold);
    border-radius: var(--radius);
    box-sizing: border-box;
  }
  .scroll {
    overflow-y: auto;
    min-height: 0;
    padding-right: var(--sp-3);
    scrollbar-width: thin;
    scrollbar-color: #d8b66a44 transparent;
  }
  h3 {
    padding: var(--sp-5) 0 var(--sp-3);
    margin-top: var(--sp-5);
    border-top: 1px solid transparent;
    border-image: var(--px-rule-t);
  }
  dl {
    margin: 0;
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: var(--sp-2) var(--sp-5);
    font-size: var(--fs-body);
    line-height: 1.5;
  }
  dt {
    font-weight: 600;
    color: var(--gold-hi);
  }
  dd {
    margin: 0;
    color: var(--ink);
  }
  .glossary {
    grid-template-columns: 1fr;
    gap: 0;
  }
  .glossary dd {
    margin-bottom: var(--sp-3);
  }
  button {
    align-self: flex-start;
  }
</style>
