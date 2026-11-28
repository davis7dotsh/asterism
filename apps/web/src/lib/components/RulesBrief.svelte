<!--
  How to play in seven short steps, worded for the rules in play (v0 when none are given).
  With `diagrams`, each step that needs one gets a small live mat beside it.
-->
<script lang="ts">
  import CardFace from "@asterism/card-art/CardFace.svelte";
  import { DEFAULT_RULES, type RulesConfig, getCard, previewInvoke } from "@asterism/game";
  import MiniMat from "#lib/lab/MiniMat.svelte";
  import { demoBoard, pathRow, resolutionRow } from "#lib/lab/boards.ts";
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
  const W = 440;

  let variant = $derived({
    reversed: r.reversed,
    pathLength: r.pathLength,
    resolution: r.resolution,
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
        { def: "wick.tide", x: 3, y: 1 },
      ],
      variant,
    ),
  );
  let reach = $derived(pathRow(variant));
  let invoke = $derived(resolutionRow(variant));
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

<ol class={["steps", { diagrams }]}>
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
        <MiniMat board={links} width={W} height={150} />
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
        <MiniMat board={groups} width={W} height={250} />
        <figcaption>Two {terms.constellation}s, with power 2 and power 1.</figcaption>
      </figure>
    {/if}
  </li>
  <li>
    <div class="text">
      <h3>Power and paths</h3>
      <p>
        A path runs card to card along connections and never visits a card twice.
        {#if r.pathLength === "jumps"}
          It makes at most as many jumps as the {terms.constellation}'s power: power 2 reaches 3 cards.
        {:else}
          It holds at most as many cards as the {terms.constellation}'s power: power 2 reaches 2 cards.
        {/if}
      </p>
    </div>
    {#if diagrams}
      <figure>
        <MiniMat board={reach} path={PATH.slice(0, r.pathLength === "jumps" ? 3 : 2)} width={W} height={150} />
      </figure>
    {/if}
  </li>
  <li>
    <div class="text">
      <h3>Invoking</h3>
      <p>
        Before or after playing, <b>invoke</b> each {terms.constellation} once: put your {terms.focus} on a card and trace a path.
        {#if r.resolution === "path"}
          Every card on the path resolves in order.
        {:else}
          Only the end card resolves, its numbers raised by half the other cards on the path.
        {/if}
        The {terms.constellation} is then <b>spent</b> until your next turn.
      </p>
    </div>
    {#if diagrams}
      <figure>
        <MiniMat board={invoke} path={PATH} width={W} height={150} />
        <ol class="resolve">
          {#each previewInvoke(invoke, 0, PATH) as c (c.card)}
            <li><i>{c.index + 1}</i><b>{getCard(c.def).name}</b> {getCard(c.def).text}</li>
          {/each}
        </ol>
      </figure>
    {/if}
  </li>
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
      </p>
    </div>
    {#if diagrams}
      <figure>
        <MiniMat board={turned} width={W} height={250} />
        <figcaption>
          Above, a face-down card cuts a link. Below, a reversed card
          {r.reversed === "rotate" ? "now points left" : "keeps its ports"}.
        </figcaption>
      </figure>
    {/if}
  </li>
  <li>
    <div class="text">
      <h3>{terms.greatWork}s</h3>
      <p>
        Your <b>{terms.greatWork}</b> is how you win, and both are face up from the start. Build toward yours and
        break theirs.
      </p>
    </div>
    {#if diagrams}
      <figure class="gw">
        <CardFace card={getCard("grand-orrery")} size="medium" width={150} />
      </figure>
    {/if}
  </li>
</ol>

<style>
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
  .diagrams p {
    font-size: 17px;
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
  @media (max-width: 900px) {
    .diagrams > li {
      grid-template-columns: 34px minmax(0, 1fr);
      row-gap: 14px;
    }
    .diagrams figure {
      grid-column: 2;
      max-width: 100%;
      overflow-x: auto;
    }
    .diagrams .text {
      padding-right: 0;
    }
  }
</style>
