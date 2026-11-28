<!--
  The rules in one quiet line: what differs from standard, a Change control that opens the
  full picker in a dialog, and a link to how to play.
-->
<script lang="ts">
  import { DEFAULT_RULES, type RulesConfig } from "@asterism/game";
  import Dialog from "./Dialog.svelte";
  import RulesPicker from "./RulesPicker.svelte";
  import { rulesSummary } from "#lib/rules.ts";

  let {
    rules,
    onchange,
    canChange = true,
    howTo = true,
  }: {
    rules: RulesConfig;
    onchange: (rules: RulesConfig) => void;
    canChange?: boolean;
    /** Off where the page already has a How to play action. */
    howTo?: boolean;
  } = $props();

  let open = $state(false);
  let summary = $derived(rulesSummary(rules));
</script>

<div class="line">
  <span class="ui-label">Rules</span>
  <span class="summary" title={summary || undefined}>{summary || "Standard"}</span>
  {#if canChange}
    <button type="button" class="ui-link" aria-label="Change rules" onclick={() => (open = true)}>Change</button>
  {/if}
  {#if howTo}<a class="ui-link" href="/cards#rules">How to play</a>{/if}
</div>

{#if open}
  <Dialog title="Rules" width={760} onclose={() => (open = false)}>
    <RulesPicker {rules} {onchange} />
    {#snippet actions()}
      <button
        type="button"
        class="ui-link reset"
        style:visibility={summary ? "visible" : "hidden"}
        onclick={() => onchange(DEFAULT_RULES)}>Back to standard</button
      >
      <button type="button" class="ui-btn ui-primary" onclick={() => (open = false)}>Done</button>
    {/snippet}
  </Dialog>
{/if}

<style>
  .line {
    position: relative;
    display: flex;
    align-items: baseline;
    gap: var(--sp-4);
    min-width: 0;
    font-size: var(--fs-body);
  }
  /* A small star pencilled in the margin beside the line; it hangs outside the column, so nothing moves for it. */
  .line::before {
    content: "";
    position: absolute;
    left: -26px;
    top: 50%;
    width: 16px;
    height: 16px;
    margin-top: -8px;
    background: var(--px-star-gold-rays) center / contain no-repeat;
    opacity: 0.85;
    pointer-events: none;
  }
  @media (max-width: 820px) {
    .line::before {
      display: none;
    }
  }
  .summary {
    flex: 0 1 auto;
    min-width: 0;
    color: var(--ink);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .line > :not(.summary) {
    flex: none;
  }
  .reset {
    margin-right: auto;
  }
</style>
