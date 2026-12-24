<!--
  How to play in short steps, worded for the rules in play (v0 when none are given). With
  `diagrams`, each step that needs one gets a small live mat beside it, or under it where the
  column is narrow; the mats are drawn to the width there is.
-->
<script lang="ts">
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import {
    DEFAULT_RULES,
    OFFERING_GAP,
    OFFERING_HAND,
    type RulesConfig,
    constellations,
    getCard,
    previewInvoke,
    reachOf,
  } from "@asterism/game";
  import MiniMat from "#lib/lab/MiniMat.svelte";
  import { demoBoard, pathRow, resolutionRow, resonantRow } from "#lib/lab/boards.ts";
  import { sketch } from "#lib/lab/sketch.ts";
  import { cap, terms } from "#lib/terms.svelte.ts";
  import { need } from "#lib/theme/pencil.ts";

  let { rules = DEFAULT_RULES, diagrams = false }: { rules?: RulesConfig; diagrams?: boolean } = $props();
  // The plaque's shadow and the step numbers are only drawn beside the diagrams.
  $effect.pre(() => {
    if (!diagrams) return;
    need("shadows");
    sketch("steps");
  });
  let r = $derived(rules);

  const PATH = ["d0", "d1", "d2"];
  /** The width a diagram has: measured, so a phone gets the whole mat. */
  let room = $state(440);
  let W = $derived(room > 120 ? Math.min(440, room) : 440);
  const tall = (h: number) => Math.round((W * h) / 440);

  let variant = $derived({
    reversed: r.reversed,
    pathLength: r.pathLength,
    resolution: r.resolution,
    resonance: r.resonance,
  });
  let links = $derived(
    demoBoard(
      4,
      1,
      [
        { def: "wick.ember", x: 0, y: 0 },
        { def: "chalk-sigil.ember", x: 2, y: 0 },
        { def: "threshold.root", x: 3, y: 0 },
      ],
      variant,
    ),
  );
  let groups = $derived(
    demoBoard(
      4,
      2,
      [
        { def: "wick.ember", x: 0, y: 0 },
        { def: "tidecall.tide", x: 1, y: 0 },
        { def: "dowsing-rod.root", x: 1, y: 1 },
        { def: "chalk-sigil.root", x: 3, y: 0 },
        { def: "threshold.ember", x: 3, y: 1 },
      ],
      variant,
    ),
  );
  let powers = $derived(constellations(groups, 0).map((g) => g.power));
  let reach = $derived(pathRow(variant));
  let steps = $derived(constellations(reach, 0)[0]!.power);
  let held = $derived(reachOf(reach.config, steps));
  let invoke = $derived(resolutionRow(variant));
  let long = $derived(resonantRow(variant));
  const LONG = ["d0", "d1", "d2", "d3"];
  /** One card for each word that is not explained by a mat. */
  const WORDS = ["lodestone.root", "empty-chair.veil", "cinder-vow.ember"];
  let turned = $derived(
    demoBoard(
      3,
      2,
      [
        { def: "wick.ember", x: 0, y: 0 },
        { def: "ashfall.root", x: 1, y: 0, face: "down" },
        { def: "dowsing-rod.veil", x: 2, y: 0 },
        { def: "hedge-charm.tide", x: 0, y: 1 },
        { def: "shroud.veil", x: 2, y: 1, reversed: true },
      ],
      variant,
    ),
  );
</script>

<!-- Every diagram has the same width, so one of them is measured for all. -->
{#snippet measured()}<span class="room" bind:clientWidth={room}></span>{/snippet}

<div class="brief">
<ol class={["steps", { diagrams }]}>
  <li>
    <div class="text">
      <h3>{terms.greatWork}s</h3>
      <p>
        Your <b>{terms.greatWork}</b> is how you win, and both are face up from the start. Build toward yours and
        break theirs.
        {#if r.turnLimit > 0}If nobody has won after {r.turnLimit} turns each, the game is a draw.{/if}
      </p>
    </div>
    {#if diagrams}
      <figure class="gw">
        <CardFace card={getCard("grand-orrery")} size="medium" width={150} />
      </figure>
    {/if}
  </li>
  <li>
    <div class="text">
      <h3>Play a card</h3>
      <p>
        On your turn, draw a card{r.firstPlayerDraws ? "" : " (the first player skips this on turn 1)"}, then play one
        onto your own {r.cols} × {r.rows} mat. Cards stay where they are played.
        {#if r.fullMat === "replace"}On a full mat you may play over one of your cards.{/if}
      </p>
    </div>
  </li>
  <li>
    <div class="text">
      <h3>Ports and connections</h3>
      <p>
        The marks on a card's edges are its <b>ports</b>. Two face-up cards in the same row or column are
        <b>connected</b> when their ports face each other with nothing between them. They need not touch.
      </p>
    </div>
    {#if diagrams}
      <figure>
        {@render measured()}
        <MiniMat board={links} width={W} height={tall(150)} />
        <figcaption>The first two connect across the gap. The third has no port facing back.</figcaption>
      </figure>
    {/if}
  </li>
  <li>
    <div class="text">
      <h3>{cap(terms.constellation)}s</h3>
      <p>
        A connected group is a <b>{terms.constellation}</b>. Its <b>power</b> is the stars on its cards plus any
        sigils{r.sigilCap > 0 ? ` (at most ${r.sigilCap} on a card)` : ""}.
      </p>
    </div>
    {#if diagrams}
      <figure>
        <MiniMat board={groups} width={W} height={tall(250)} />
        <figcaption>Two {terms.constellation}s, with power {powers.join(" and power ")}: count the stars, not the cards.</figcaption>
      </figure>
    {/if}
  </li>
  <li>
    <div class="text">
      <h3>Power and paths</h3>
      <p>
        A path runs card to card along connections and never visits a card twice.
        {#if r.pathLength === "jumps"}
          Power is how many steps it can take: power 2 reaches 3 cards.
        {:else}
          Power is how many cards it can hold: power 2 reaches 2 cards.
        {/if}
      </p>
    </div>
    {#if diagrams}
      <figure>
        <MiniMat board={reach} path={PATH.slice(0, held)} width={W} height={tall(150)} />
        <figcaption>Power {steps}: {r.pathLength === "jumps" ? `${steps} steps, ` : ""}{held} cards.</figcaption>
      </figure>
    {/if}
  </li>
  <li>
    <div class="text">
      <h3>Invoking</h3>
      <p>
        Before or after playing, <b>invoke</b> each {terms.constellation} once: click a card, then the next ones along its links.
        {#if r.resolution === "path"}
          Every card on the path resolves in order.
        {:else}
          Only the end card resolves, its numbers raised by half the other cards on the path.
        {/if}
        The {terms.constellation} is then <b>spent</b> until your next turn.
        {#if r.soloInvokes === 1}One path a turn may be a single card; the others need two or more.{/if}
      </p>
    </div>
    {#if diagrams}
      <figure>
        <MiniMat board={invoke} path={PATH} width={W} height={tall(150)} />
        <ol class="resolve">
          {#each previewInvoke(invoke, 0, PATH) as c (c.card)}
            <li><i>{c.index + 1}</i><b>{getCard(c.def).name}</b> {getCard(c.def).text}</li>
          {/each}
        </ol>
      </figure>
    {/if}
  </li>
  {#if r.resonance > 0 && r.resolution === "path"}
    <li>
      <div class="text">
        <h3>Resonance</h3>
        <p>
          The last card of a path of <b>{r.resonance} or more</b> cards resolves a second time, so end a
          long path on the one you want twice. Effects that harm the enemy do not repeat, nor does a card that
          turns itself face down.
        </p>
      </div>
      {#if diagrams}
        <figure>
          <MiniMat board={long} path={LONG.slice(0, r.pathLength === "jumps" ? 4 : 3)} width={W} height={tall(170)} />
          <figcaption>
            {r.resonance === 4 && r.pathLength === "jumps"
              ? "Wick is 4th, so it draws three cards, twice."
              : "This path is too short: each card resolves once."}
          </figcaption>
        </figure>
      {/if}
    </li>
  {/if}
  <li>
    <div class="text">
      <h3>Reversed and face down</h3>
      <p>
        Play a card <b>reversed</b>
        {#if r.reversed === "rotate"}
          and it turns 180°: its ports point the other way and it uses its reversed effect if it has one.
        {:else}
          and it uses its reversed effect if it has one. Its ports stay as printed.
        {/if}
        Play it <b>face down</b> and it has no ports, power or effect. It only blocks, until you flip it
        {r.flipCost === "play" ? "in place of your play" : "(one free flip a turn)"}.
        {#if r.hexPlay}You may play face down onto their mat too.{/if}
        Some cards turn themselves face down once they have done something, and then no longer count as linked.
      </p>
    </div>
    {#if diagrams}
      <figure>
        <MiniMat board={turned} width={W} height={tall(250)} />
        <figcaption>
          Above, a face-down card cuts a link. Below, a reversed card
          {r.reversed === "rotate" ? "now points left" : "keeps its ports"}.
        </figcaption>
      </figure>
    {/if}
  </li>
  {#if r.mulligan || r.offering}
    <li>
      <div class="text">
        <h3>Cards you do not need</h3>
        <p>
          {#if r.mulligan}Before you do anything else in the game, you may <b>redraw</b> your whole hand once.{/if}
          {#if r.offering}Once a turn, while your opponent has at least {OFFERING_GAP} more face-up cards than you, you may make an <b>offering</b>: put two hand cards under your deck to play one more card. You need {OFFERING_HAND} cards in hand.{/if}
          {#if r.handLimit > 0}While you hold {r.handLimit} cards, effects bring you no more.{/if}
          When an effect makes you <b>discard</b>, you choose which card goes.
        </p>
      </div>
    </li>
  {/if}
  <li>
    <div class="text">
      <h3>Words to know</h3>
      <dl>
        <dt>Repeat</dt>
        <dd>Do what the card before this one on the path did. First on a path, it does nothing.</dd>
        <dt>Behind</dt>
        <dd>Only while they have more face-up cards than you.</dd>
        <dt>When destroyed</dt>
        <dd>Happens for you as the card goes to your void, the pile of lost cards.</dd>
      </dl>
    </div>
    {#if diagrams}
      <figure class="faces">
        {#each WORDS as id (id)}
          <CardFace card={getCard(id)} size="medium" width={138} />
        {/each}
      </figure>
    {/if}
  </li>
</ol>
</div>

<style>
  .brief {
    container-type: inline-size;
  }
  .room {
    display: block;
    height: 0;
    margin-bottom: -8px;
  }
  .steps {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 18px;
    counter-reset: step;
  }
  .steps > li {
    counter-increment: step;
    display: grid;
    grid-template-columns: 30px minmax(0, 1fr);
    column-gap: 10px;
  }
  .steps > li::before {
    content: counter(step);
    font-family: var(--font-serif);
    font-size: 22px;
    line-height: 26px;
    color: #d8b66a;
  }
  h3 {
    margin: 0 0 4px;
    font-family: var(--font-serif);
    font-weight: 500;
    font-size: 22px;
    line-height: 26px;
    color: #f3dfa6;
  }
  p {
    margin: 0;
    font-size: 15px;
    line-height: 1.55;
    color: #efe6d2;
  }
  b {
    color: #f3dfa6;
    font-weight: 600;
  }

  dl {
    margin: 0;
    font-size: 15px;
    line-height: 1.5;
    color: #efe6d2;
  }
  dt {
    font-weight: 600;
    color: #f3dfa6;
  }
  dd {
    margin: 0 0 8px;
  }

  /* The Library: roomier, with a diagram column that never moves the text. */
  .diagrams {
    gap: 44px;
  }
  .diagrams > li {
    grid-template-columns: 44px minmax(0, 520px) 440px;
    column-gap: 24px;
    justify-content: space-between;
    align-items: start;
  }
  .diagrams > li::before {
    font-size: 34px;
    line-height: 34px;
  }
  /* A light rule in the gap between two steps. */
  .diagrams > li + li {
    position: relative;
  }
  .diagrams > li + li::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    top: -25px;
    height: 6px;
    background: var(--px-rule) 0 50% / auto 6px repeat-x;
    pointer-events: none;
  }
  .diagrams > li:nth-child(odd)::after {
    background-position: -170px 50%;
  }
  .diagrams h3 {
    font-size: 30px;
    line-height: 34px;
    margin-bottom: 8px;
  }
  .diagrams :is(p, dl) {
    font-size: 17px;
  }
  .faces {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
  }
  .faces :global(svg) {
    width: 100%;
    height: auto;
  }
  .diagrams .text {
    padding-right: 24px;
  }
  figure {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  figcaption {
    font-size: 14px;
    line-height: 1.4;
    color: #cfc3a8;
  }
  /* The plaque lies on the page: a hatched shadow falls from it. */
  .gw {
    align-items: flex-start;
  }
  .gw :global(.card-face) {
    position: relative;
    isolation: isolate;
  }
  .gw :global(.card-face)::before {
    content: "";
    position: absolute;
    z-index: -1;
    inset: -5% -10%;
    background: var(--px-shadow-2) center / 100% 100% no-repeat;
  }
  .resolve {
    list-style: none;
    margin: 4px 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    font-size: 15px;
    line-height: 1.4;
    color: #efe6d2;
  }
  .resolve li {
    display: grid;
    grid-template-columns: 22px 1fr;
    gap: 2px 10px;
  }
  /* The step numbers of the path, as on the mat: scribbled blue discs. */
  .resolve i {
    grid-row: span 2;
    width: 22px;
    height: 22px;
    background: var(--sk-step-1) center / contain no-repeat;
    color: #04121f;
    font-style: normal;
    font-weight: 600;
    font-size: 13px;
    line-height: 22px;
    text-align: center;
  }
  .resolve li:nth-child(2) i {
    background-image: var(--sk-step-2);
  }
  .resolve li:nth-child(3) i {
    background-image: var(--sk-step-3);
  }
  .resolve b {
    display: block;
  }
  @container (max-width: 860px) {
    .diagrams > li {
      grid-template-columns: 34px minmax(0, 1fr);
      row-gap: 14px;
    }
    .diagrams figure {
      grid-column: 2;
      min-width: 0;
      max-width: 440px;
    }
    .diagrams .text {
      padding-right: 0;
    }
  }
  /* A phone: the diagrams take the whole column, under the number too. */
  @container (max-width: 480px) {
    .diagrams > li {
      column-gap: 6px;
    }
    .diagrams h3 {
      font-size: 26px;
    }
    .diagrams :is(p, dl) {
      font-size: 16px;
    }
    .diagrams figure {
      grid-column: 1 / -1;
    }
  }
</style>
