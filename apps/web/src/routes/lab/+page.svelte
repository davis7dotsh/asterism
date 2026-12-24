<!--
  Design Lab: every question the conversation left open, what was said, the options side by
  side as live things, a pick and a note each. Picks persist and export as one block.
-->
<script lang="ts">
  import { terms } from "#lib/terms.svelte.ts";
  import { goto } from "$app/navigation";
  import Nav from "#lib/ui/Nav.svelte";
  import Demo from "#lib/lab/Demo.svelte";
  import { sketch } from "#lib/lab/sketch.ts";
  import { at, need } from "#lib/theme/pencil.ts";
  import { LabPicks } from "#lib/lab/picks.svelte.ts";
  import { DECIDED, QUESTIONS, type Option, type Question } from "#lib/lab/questions.ts";
  import { DEFAULT_RULES } from "@asterism/game";
  import { saveLook, saveMirror } from "#lib/look.ts";
  import { loadSetup, saveSetup } from "#lib/prefs.ts";
  import { practiceHref } from "#lib/setup.ts";
  import Dialog from "#lib/ui/Dialog.svelte";

  need("shade", "rows", "blobs", "select");
  sketch("lab");

  const lab = new LabPicks();
  let exporting = $state(false);
  let copied = $state(false);
  let text = $derived(exporting ? lab.exportText() : "");
  let pickedCount = $derived(Object.keys(lab.picks).length);

  const applyPicks = () => {
    const a = lab.applied();
    const setup = loadSetup();
    saveSetup({ ...setup, rules: a.rules });
    saveLook(a.look);
    saveMirror(a.mirror);
    return { ...a, setup };
  };

  const playPicks = () => {
    const { practice, setup } = applyPicks();
    void goto(practiceHref({ deck: setup.deck, vs: setup.vs, gw: setup.greatWork, rules: practice }));
  };

  const roomPicks = () => {
    applyPicks();
    void goto("/");
  };

  const playOption = (o: Option) => {
    const setup = loadSetup();
    const a = lab.applied();
    saveLook(a.look);
    void goto(
      practiceHref({
        deck: setup.deck,
        vs: setup.vs,
        gw: setup.greatWork,
        rules: { ...DEFAULT_RULES, ...o.rules },
      }),
    );
  };

  const copy = async () => {
    await navigator.clipboard?.writeText(text).catch(() => undefined);
    copied = true;
    setTimeout(() => (copied = false), 1500);
  };

  const AREAS = ["Rules", "Look", "Client", "Naming"] as const;
</script>

<svelte:head>
  <title>Design Lab · {terms.game}</title>
</svelte:head>
<Nav />
<div class="lab">
  <aside>
    <h1 class="ui-h1">Design Lab</h1>
    <div class="tools">
      <button type="button" class="ui-btn ui-primary" onclick={playPicks}>Play with my picks</button>
      <button type="button" class="ui-btn" onclick={roomPicks}>Create a room with my picks</button>
      <button type="button" class="ui-btn" onclick={() => (exporting = true)}>Export picks and notes</button>
    </div>
    <p class="count">
      <span>{pickedCount} of {QUESTIONS.length} picked</span>
      <button type="button" class="ui-link" onclick={() => confirm("Clear every pick and note?") && lab.clear()}>Clear</button>
    </p>
    <nav class="index" aria-label="Questions">
      {#each AREAS as area (area)}
        <span class="area">{area}</span>
        {#each QUESTIONS.filter((q) => q.area === area) as q (q.id)}
          <a href="#{q.id}" class={{ picked: lab.picks[q.id] !== undefined }}><i></i>{q.title}</a>
        {/each}
      {/each}
      <span class="area">Decided</span>
      <a href="#decided"><i></i>Decisions made during the build</a>
    </nav>
  </aside>

  <main>
    {#each QUESTIONS as q, qi (q.id)}
      <section id={q.id} class="q">
        <h2 class="ui-h2"><span class="num">{qi + 1}</span>{q.title}</h2>
        <div class="said">
          {#each q.said as s, i (i)}
            <p>“{s.text}” <cite>{s.at === "Brief" ? "Brief" : `${s.who}, ${s.at}`}</cite></p>
          {/each}
        </div>
        <div class="options" role="radiogroup" aria-label={q.title} style:--n={q.options.length}>
          {#each q.options as o (o.id)}
            {@const chosen = (lab.picks[q.id] ?? null) === o.id}
            <div class={["opt", { chosen, unbuilt: o.unbuilt }]} style:--px-at={at(q.id + o.id)}>
              <div class="label">{o.label}</div>
              {#if q.options.some((x) => x.note)}<div class="note">{o.note ?? ""}</div>{/if}
              {#if q.demo !== "none"}<Demo question={q} option={o} />{/if}
              <div class="row">
                <button
                  type="button"
                  role="radio"
                  aria-checked={chosen}
                  class={["ui-btn", "pick", { "ui-primary": chosen }]}
                  onclick={() => lab.pick(q.id, o.id)}>{chosen ? "Picked" : "Pick"}</button
                >
                {#if o.rules && !o.unbuilt}
                  <button type="button" class="ui-link" onclick={() => playOption(o)}>Play this</button>
                {/if}
                <span class="mark">{o.unbuilt ? "Not built" : o.id === q.current ? "Current" : ""}</span>
              </div>
            </div>
          {/each}
        </div>
        <textarea
          class="ui-input"
          rows="2"
          placeholder="Note"
          value={lab.notes[q.id] ?? ""}
          oninput={(e) => lab.note(q.id, e.currentTarget.value)}
          aria-label="Note on {q.title}"
        ></textarea>
      </section>
    {/each}

    <section id="decided" class="q">
      <h2 class="ui-h2">Decided on your behalf</h2>
      <ul class="decided">
        {#each DECIDED as d (d.id)}
          <li>
            <p>{d.text} <cite>{d.source}</cite></p>
            <input
              class="ui-input"
              placeholder="Note"
              value={lab.notes[`decided:${d.id}`] ?? ""}
              oninput={(e) => lab.note(`decided:${d.id}`, e.currentTarget.value)}
              aria-label="Note"
            />
          </li>
        {/each}
      </ul>
    </section>
  </main>
</div>

{#if exporting}
  <Dialog title="Export picks and notes" width={760} onclose={() => (exporting = false)}>
    <textarea class="ui-input export" readonly value={text} aria-label="Export"></textarea>
    {#snippet actions()}
      <button type="button" class="ui-btn" onclick={() => (exporting = false)}>Close</button>
      <button type="button" class="ui-btn ui-primary" onclick={copy}>{copied ? "Copied" : "Copy"}</button>
    {/snippet}
  </Dialog>
{/if}

<style>
  .lab {
    /* The shade under the index reaches past the screen on a phone. */
    overflow-x: clip;
    display: grid;
    grid-template-columns: 320px minmax(0, 1fr);
    gap: var(--sp-7);
    padding: var(--sp-5) var(--gutter) 0;
    height: calc(100vh - 64px);
    box-sizing: border-box;
  }
  aside {
    position: relative;
    isolation: isolate;
    display: flex;
    flex-direction: column;
    gap: var(--sp-4);
    min-height: 0;
  }
  /* A dark pencil worked under the index, giving out at its edges. */
  aside::before {
    content: "";
    position: absolute;
    z-index: -1;
    inset: -24px -32px 0;
    background: var(--px-shade) #0806168c;
    mask-image: linear-gradient(90deg, #0000, #000 40px, #000 calc(100% - 40px), #0000), linear-gradient(#0000, #000 32px, #000 calc(100% - 40px), #0000);
    mask-composite: intersect;
  }
  .tools {
    display: flex;
    flex-direction: column;
    gap: var(--sp-2);
    margin-top: var(--sp-2);
  }
  .count {
    margin: 0;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    font-size: var(--fs-body);
    color: var(--ink-soft);
    font-variant-numeric: tabular-nums;
  }
  .index {
    display: flex;
    flex-direction: column;
    gap: var(--sp-2);
    overflow-y: auto;
    padding: 0 var(--sp-2) var(--sp-5) 0;
    scrollbar-width: thin;
    scrollbar-color: #d8b66a44 transparent;
  }
  .area {
    margin-top: var(--sp-3);
    font-size: var(--fs-small);
    font-weight: 600;
    color: var(--gold-hi);
  }
  .index a {
    display: flex;
    gap: var(--sp-2);
    align-items: baseline;
    font-size: var(--fs-small);
    line-height: 1.4;
    color: var(--ink-soft);
    text-decoration: none;
  }
  .index a:hover {
    color: var(--ink);
  }
  /* An open question is a ring drawn by hand; a picked one is scribbled in with gold. */
  .index i {
    position: relative;
    flex: none;
    width: 9px;
    height: 9px;
    translate: 0 -1px;
  }
  .index i::before {
    content: "";
    position: absolute;
    inset: -2px;
    background: var(--sk-ring-sm-1) center / contain no-repeat;
  }
  .index a:nth-child(3n + 1) i::before {
    background-image: var(--sk-ring-sm-2);
  }
  .index a:nth-child(3n + 2) i::before {
    background-image: var(--sk-ring-sm-3);
  }
  .index a.picked i::before {
    background: var(--gold-hi);
    mask: var(--px-blob-1) center / contain no-repeat;
  }
  .index a.picked:nth-child(2n) i::before {
    mask-image: var(--px-blob-2);
  }
  main {
    overflow-y: auto;
    padding: 0 var(--sp-4) 96px 0;
    scrollbar-width: thin;
    scrollbar-color: #d8b66a55 transparent;
    scroll-behavior: smooth;
  }
  .q {
    display: flex;
    flex-direction: column;
    gap: var(--sp-4);
    max-width: 980px;
    padding: var(--sp-2) 0 var(--sp-7);
    margin-bottom: var(--sp-6);
    border-bottom: 1px solid transparent;
    border-image: var(--px-row-1);
    scroll-margin-top: var(--sp-2);
  }
  .q:nth-child(6n + 2) {
    border-image: var(--px-row-2);
  }
  .q:nth-child(6n + 3) {
    border-image: var(--px-row-3);
  }
  .q:nth-child(6n + 4) {
    border-image: var(--px-row-4);
  }
  .q:nth-child(6n + 5) {
    border-image: var(--px-row-5);
  }
  .q:nth-child(6n + 0) {
    border-image: var(--px-row-6);
  }
  .q:last-child {
    border: 0;
  }
  .num {
    display: inline-block;
    min-width: 40px;
    color: var(--gold);
    font-variant-numeric: lining-nums;
  }
  .said,
  .options,
  .q > textarea {
    margin-left: 40px;
  }
  .said {
    display: flex;
    flex-direction: column;
    gap: var(--sp-2);
    max-width: 760px;
    padding-left: var(--sp-4);
    /* What was said, marked down the margin with a drawn rule. */
    border-left: 2px solid transparent;
    background: var(--sk-quote) -2px 0 / 8px auto repeat-y border-box;
  }
  .q:nth-child(2n) .said {
    background-image: var(--sk-quote-2);
  }
  .said p {
    margin: 0;
    font-size: 16px;
    line-height: 1.5;
    color: var(--ink-soft);
  }
  cite {
    font-style: normal;
    font-size: var(--fs-small);
    color: var(--gold);
    white-space: nowrap;
  }
  .options {
    display: grid;
    grid-template-columns: repeat(var(--n), minmax(0, 290px));
    gap: var(--sp-4);
    margin-top: var(--sp-2);
  }
  .opt {
    position: relative;
    isolation: isolate;
    display: flex;
    flex-direction: column;
    gap: var(--sp-2);
    padding: var(--sp-4);
    border-radius: var(--radius);
    border: 1px solid transparent;
  }
  /* Not built yet: only a faint dashed outline. */
  .opt.unbuilt {
    background:
      var(--sk-box-unbuilt) center / 100% 100% no-repeat,
      var(--px-shade) var(--px-at, 0 0) #08061652;
  }
  /* The pick: a firm double line round it, the paper inside worked dark so its text stays clear… */
  .opt.chosen {
    border-image: var(--px-edge-gold-select);
    background: var(--px-shade) var(--px-at, 0 0) #0806168c;
  }
  /* …and gold shaded in from the line, giving out before the text. */
  .opt.chosen::before {
    content: "";
    position: absolute;
    z-index: -1;
    inset: 0;
    background: var(--px-hatch-gold) var(--px-at, 0 0);
    mask-image: linear-gradient(90deg, #000, #0000 15px, #0000 calc(100% - 15px), #000), linear-gradient(#000, #0000 15px, #0000 calc(100% - 15px), #000);
  }
  .label {
    font-size: 16px;
    font-weight: 600;
    line-height: 1.35;
    color: var(--ink);
    min-height: 2.7em;
  }
  .note {
    font-size: var(--fs-small);
    line-height: 1.4;
    color: var(--ink-soft);
    min-height: 2.8em;
  }
  .row {
    display: flex;
    align-items: center;
    gap: var(--sp-4);
    margin-top: auto;
    padding-top: var(--sp-2);
  }
  .pick {
    min-width: 84px;
  }
  .mark {
    margin-left: auto;
    font-size: var(--fs-small);
    color: var(--ink-dim);
    white-space: nowrap;
  }
  textarea,
  .decided input {
    resize: none;
    box-sizing: border-box;
  }
  .q > textarea {
    display: block;
    width: min(760px, calc(100% - 40px));
  }
  .decided {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--sp-5);
    max-width: 800px;
  }
  .decided p {
    margin: 0 0 var(--sp-2);
    font-size: 16px;
    line-height: 1.5;
    color: var(--ink);
  }
  .decided input {
    width: 100%;
  }
  .export {
    display: block;
    width: 100%;
    height: 56vh;
    font-family: ui-monospace, monospace;
    font-size: var(--fs-small);
  }
  @media (max-width: 900px) {
    .lab {
      grid-template-columns: minmax(0, 1fr);
      height: auto;
    }
    .index {
      display: none;
    }
    main {
      overflow: visible;
      padding-right: 0;
    }
    .options {
      grid-template-columns: minmax(0, 1fr);
    }
    .said,
    .options,
    .q > textarea {
      margin-left: 0;
    }
    .q > textarea {
      width: 100%;
    }
  }
</style>
