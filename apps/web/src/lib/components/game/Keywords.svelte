<!-- A few of the words a card uses, each on its own dark slip beside the card being read. -->
<script lang="ts">
  import { type RulesConfig, getCard } from "@asterism/game";
  import type { Inspect } from "#lib/game/table.svelte.ts";
  import { glossaryOf } from "#lib/glossary.ts";
  import { terms } from "#lib/terms.svelte.ts";

  let {
    def,
    rules,
    faceDown = false,
    slot,
    max = 3,
    height,
  }: {
    def: string | null;
    rules: RulesConfig;
    faceDown?: boolean;
    /** Its state on the mat, said first. */
    slot?: Inspect["slot"];
    max?: number;
    /** What does not fit in this is left out whole: How to play has it all. */
    height: number;
  } = $props();

  /** Entries that match nearly every card and explain none of them. */
  const GENERIC = new Set(["Choices", "Your cards, enemy cards", "Path", "Power"]);

  let slips = $derived.by(() => {
    const own = [
      ...(faceDown
        ? [{ term: "Face down", text: slot?.mine === false ? "No ports, no effect. It blocks sight lines until it is flipped." : "Only you can see it. No power, ports or effect; it blocks sight lines." }]
        : []),
      ...(slot?.spent ? [{ term: "Spent", text: `Its ${terms.constellation} was invoked this turn. It is ready again on ${slot.mine ? "your" : "their"} next one.` }] : []),
      ...(slot?.ward ? [{ term: "Warded", text: "The next enemy effect on it is stopped." }] : []),
      ...(slot && slot.sigils > 0 ? [{ term: slot.sigils === 1 ? "1 sigil" : `${slot.sigils} sigils`, text: `+${slot.sigils} power to its ${terms.constellation}.` }] : []),
    ];
    const card = def ? getCard(def) : null;
    const words = card && card.type !== "greatWork" ? glossaryOf(card, rules).filter((w) => !GENERIC.has(w.term)) : [];
    const said = new Set(own.map((w) => w.term));
    return [...own, ...words.filter((w) => !said.has(w.term))].slice(0, max);
  });

  const fit = (node: HTMLElement) => {
    void slips;
    const rows = [...node.children].filter((r) => r instanceof HTMLElement);
    for (const r of rows) r.hidden = false;
    for (let i = rows.length - 1; i > 0 && node.scrollHeight > node.clientHeight + 1; i--) rows[i]!.hidden = true;
  };
</script>

<dl style:height="{height}px" {@attach fit}>
  {#each slips as w (w.term)}
    <div><dt>{w.term}</dt><dd>{w.text}</dd></div>
  {/each}
</dl>

<style>
  dl {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
    overflow: hidden;
  }
  div {
    flex: none;
  }
  div {
    padding: 7px 11px 8px;
    background: var(--px-tooth), #0d0918f2;
    border: 1px solid transparent;
    border-image: var(--px-edge-gold-soft);
    border-radius: var(--radius);
    font-size: 13.5px;
    line-height: 1.36;
  }
  dt {
    color: var(--gold-hi);
    font-weight: 600;
  }
  dd {
    margin: 0;
    color: var(--ink);
  }
</style>
