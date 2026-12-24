<!--
  Learn to play: short lessons on the real table, with the real rules. The strip over the
  opponent's score line says what to do; everything else is the game as it always is.
-->
<script lang="ts">
  import Game from "#lib/components/game/Game.svelte";
  import { LESSONS } from "#lib/lessons/lessons.ts";
  import { LessonSession } from "#lib/lessons/session.svelte.ts";
  import { lessonsDone } from "#lib/lessons/done.svelte.ts";
  import { loadLook } from "#lib/look.ts";
  import { loadName } from "#lib/prefs.ts";
  import { terms } from "#lib/terms.svelte.ts";
  import Strip from "./Strip.svelte";

  // `?lesson=offer` opens that one. Otherwise the first not finished yet, or the first of all.
  const asked = new URL(location.href).searchParams.get("lesson");
  const find = (test: (id: string) => boolean) => LESSONS.findIndex((l) => test(l.id));
  const start = Math.max(0, asked ? find((id) => id === asked) : find((id) => !lessonsDone.has(id)));

  const session = new LessonSession(loadName(), start);
  const look = loadLook();
  $effect(() => () => session.dispose());

  // Each lesson opens on the mat it is about. The table's own view keys do it, so you may still look around.
  $effect(() => {
    const key = session.lesson.both ? "2" : "3";
    void session.deals;
    window.dispatchEvent(new KeyboardEvent("keydown", { key }));
  });
</script>

<svelte:head><title>Learn to play · {terms.game}</title></svelte:head>

<Game {session} {look}>
  {#snippet menu()}
    <span class="where">Learn to play</span>
    <a href="/" class="ui-link">Leave</a>
  {/snippet}
</Game>
<Strip {session} {look} />

<style>
  .where {
    font-family: var(--font-serif);
    font-size: 22px;
    color: #fff;
  }
</style>
