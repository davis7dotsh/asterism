<!-- The live illustration for one option of one Design Lab question. Fixed size per question. -->
<script lang="ts">
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import { constellations, getCard, previewInvoke, reachOf } from "@asterism/game";
  import { KIND_COLOR } from "#lib/game/geo.ts";
  import { DEFAULT_LOOK } from "#lib/look.ts";
  import { need } from "#lib/theme/pencil.ts";
  import MiniMat from "./MiniMat.svelte";
  import { demoBoard, pathRow, resolutionRow, resonantRow } from "./boards.ts";
  import type { Option, Question } from "./questions.ts";

  let { question, option }: { question: Question; option: Option } = $props();
  need("blobs");

  let rules = $derived(option.rules ?? {});
  let flipped = $state(false);
</script>

<div class="demo">
  {#if question.demo === "resolution"}
    {@const b = resolutionRow(rules)}
    {@const path = ["d0", "d1", "d2"]}
    <MiniMat board={b} {path} width={240} height={128} />
    <ol class="preview">
      {#each previewInvoke(b, 0, path) as c (c.card)}
        <li>
          <span class="n">{c.index + 1}</span>
          <span>
            <b>{getCard(c.def).name}</b>
            {#each c.effects as e, i (i)}
              <span class={["fx", { off: !e.active }]} style:--k={KIND_COLOR[e.kind]}><i></i>{e.text}</span>
            {/each}
          </span>
        </li>
      {/each}
    </ol>
  {:else if question.demo === "pathLength"}
    {@const b = pathRow(rules)}
    {@const g = constellations(b, 0)[0]!}
    {@const reach = reachOf(b.config, g.power)}
    <MiniMat board={b} path={["d0", "d1", "d2"].slice(0, reach)} width={240} height={128} />
    <p class="cap">Power {g.power} · paths of up to <b>{reach}</b> card{reach === 1 ? "" : "s"}</p>
  {:else if question.demo === "resonance"}
    {@const b = resonantRow(rules)}
    {@const path = ["d0", "d1", "d2", "d3"]}
    {@const last = previewInvoke(b, 0, path).at(-1)}
    <MiniMat board={b} {path} width={240} height={128} />
    <p class="cap">{last?.twice ? "Wick, the 4th card, draws three, twice" : "Wick, the 4th card, draws three"}</p>
  {:else if question.demo === "offering"}
    <div class={["offer", { off: !option.rules?.offering }]}>
      <CardFace card={getCard("cairn.ember")} size="tiny" width={54} />
      <CardFace card={getCard("nettle.root")} size="tiny" width={54} />
      <svg viewBox="0 0 40 20" width="40" height="20" aria-hidden="true"><path d="M3 10.6Q18 8.4 35 10M27 4.2L36 10L27.6 15.6" /></svg>
      <CardFace card={getCard("threshold.root")} size="tiny" width={54} />
    </div>
  {:else if question.demo === "matSize"}
    {@const b = demoBoard(rules.cols ?? 5, rules.rows ?? 3, [{ def: "wick.ember", x: 0, y: 0 }, { def: "dowsing-rod.veil", x: 2, y: 0 }, { def: "chalk-sigil.root", x: 0, y: 1 }])}
    <MiniMat board={b} width={240} height={168} />
  {:else if question.demo === "hex"}
    {@const b = demoBoard(3, 1, [
      { def: "wick.ember", x: 0, y: 0 },
      ...(option.rules?.hexPlay ? [{ def: "ashfall.root", x: 1, y: 0, face: "down" as const, owner: 1 as const }] : []),
      { def: "dowsing-rod.veil", x: 2, y: 0 },
    ])}
    <MiniMat board={b} width={240} height={128} cloth={1} />
    <p class="cap">{option.rules?.hexPlay ? "Your blocker cuts their link" : "Their link stands unless an effect breaks it"}</p>
  {:else if question.demo === "reversed"}
    {@const b = demoBoard(2, 2, [
      { def: "tidecall.root", x: 0, y: 0, reversed: true },
      { def: "dowsing-rod.veil", x: 1, y: 0 },
      { def: "chalk-sigil.root", x: 0, y: 1 },
    ], rules)}
    <MiniMat board={b} width={240} height={168} />
    <p class="cap">Tidecall (ports right and down) played reversed</p>
  {:else if question.demo === "flip"}
    {@const b = demoBoard(3, 1, [
      { def: "wick.ember", x: 0, y: 0 },
      { def: "dowsing-rod.veil", x: 1, y: 0, face: flipped ? "up" : "down" },
      { def: "lodestone.tide", x: 2, y: 0 },
    ])}
    <MiniMat board={b} width={240} height={128} />
    <button type="button" class="mini-btn" onclick={() => (flipped = !flipped)}>
      {flipped ? "Turn it back down" : "Flip the middle card"}
    </button>
  {:else if question.demo === "fullMat"}
    {@const b = demoBoard(3, 1, [
      { def: "wick.ember", x: 0, y: 0 },
      { def: option.rules?.fullMat === "replace" ? "hedge-charm.root" : "chalk-sigil.ember", x: 1, y: 0 },
      { def: "undertow.ember", x: 2, y: 0 },
    ])}
    <MiniMat board={b} width={240} height={128} />
    <p class="cap">{option.rules?.fullMat === "replace" ? "Hedge Charm played over Chalk Sigil" : "Nothing can be played"}</p>
  {:else if question.demo === "cards"}
    {@const look = { ...DEFAULT_LOOK, ...option.look }}
    <div class="cards">
      <CardFace card={getCard("wick.ember")} size="medium" {look} width={104} />
      <CardFace card={getCard("astrolabe")} size="medium" {look} width={104} />
    </div>
  {:else if question.demo === "mirror"}
    {@const b = demoBoard(3, 1, [{ def: "wick.ember", x: 0, y: 0 }, { def: "dowsing-rod.veil", x: 1, y: 0 }])}
    <div class={["mirror", { across: option.table?.mirror }]}>
      <MiniMat board={b} width={200} height={84} cloth={1} />
    </div>
    <MiniMat board={b} width={200} height={84} />
  {/if}
</div>

<style>
  .demo {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  .preview {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 14px;
    line-height: 1.4;
    min-height: 124px;
  }
  .preview li {
    display: flex;
    gap: 6px;
  }
  .preview b {
    font-weight: 500;
    color: #efe6d2;
    margin-right: 6px;
  }
  .n {
    color: #4dabf7;
  }
  .fx {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    margin-right: 8px;
    color: color-mix(in srgb, var(--k) 70%, #fff);
  }
  /* The effect's kind, as a scribbled dot in its colour. */
  .fx i {
    width: 9px;
    height: 9px;
    margin: -1.5px;
    mask: var(--px-blob-1) center / contain no-repeat;
    background: var(--k);
  }
  .fx:nth-child(2n) i {
    mask-image: var(--px-blob-2);
  }
  .fx.off {
    color: var(--ink-dim);
    text-decoration: line-through;
  }
  .fx.off i {
    background: #6c6250;
  }
  .cap {
    margin: 0;
    font-size: 14px;
    line-height: 1.4;
    min-height: 2.8em;
    color: var(--ink-soft);
  }
  .cap b {
    color: #f3dfa6;
  }
  .cards {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    height: 214px;
  }
  .offer {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 96px;
  }
  .offer.off {
    opacity: 0.35;
  }
  .offer path {
    fill: none;
    stroke: var(--gold-hi);
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .mirror.across {
    rotate: 180deg;
  }
  .mini-btn {
    font: inherit;
    font-size: 14px;
    color: var(--ink);
    background: var(--px-hatch-night) #0c081466;
    border: 1px solid transparent;
    border-image: var(--px-edge-gold-2);
    border-radius: var(--radius);
    padding: 6px 12px;
    cursor: pointer;
  }
  .mini-btn:hover {
    background-image: var(--px-hatch-gold-light);
    border-image: var(--px-edge-gold-strong);
  }
</style>
