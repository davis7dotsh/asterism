<!-- Mat size and every rules variant, grouped, each as a labelled row of choices. -->
<script lang="ts">
  import type { RulesConfig } from "@asterism/game";
  import Seg from "./Seg.svelte";
  import { MATS, RULE_CHOICES, RULE_GROUPS } from "#lib/rules.ts";

  let {
    rules,
    onchange,
    disabled = false,
  }: { rules: RulesConfig; onchange: (rules: RulesConfig) => void; disabled?: boolean } = $props();

  let mat = $derived(MATS.findIndex((m) => m.cols === rules.cols && m.rows === rules.rows));
</script>

<div class="rules">
  {#each RULE_GROUPS as group, g (group)}
    <h3 class="ui-h3">{group}</h3>
    {#if g === 0}
      <span class="ui-label">Mat size</span>
      <Seg
        label="Mat size"
        {disabled}
        options={MATS.map((m, i) => ({ value: i, label: m.label }))}
        value={mat}
        onchange={(i) => onchange({ ...rules, cols: MATS[i]!.cols, rows: MATS[i]!.rows })}
      />
    {/if}
    {#each RULE_CHOICES.filter((c) => c.group === group) as c (c.key)}
      <span class="ui-label">{c.label}</span>
      <Seg
        label={c.label}
        {disabled}
        options={c.options}
        value={rules[c.key]}
        onchange={(v) => onchange({ ...rules, [c.key]: v })}
      />
    {/each}
  {/each}
</div>

<style>
  .rules {
    display: grid;
    grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
    --seg-cols: minmax(0, 1fr);
    gap: 8px var(--sp-4);
    align-items: center;
  }
  h3 {
    grid-column: 1 / -1;
    padding-top: 10px;
  }
  h3:first-child {
    padding-top: 0;
  }
  @media (max-width: 560px) {
    .rules {
      grid-template-columns: minmax(0, 1fr);
      --seg-pad: 4px;
      --seg-wrap: normal;
      gap: 6px;
    }
  }
</style>
