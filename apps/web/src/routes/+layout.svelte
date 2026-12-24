<script lang="ts">
  import { terms } from "#lib/terms.svelte.ts";
  import "./layout.css";
  import favicon from "#lib/assets/favicon.svg";
  import Backdrop from "#lib/theme/Backdrop.svelte";
  import { PENCIL_VARS, need } from "#lib/theme/pencil.ts";
  import type { LayoutProps } from "./$types";

  let { children }: LayoutProps = $props();

  // app.html paints the page's ground and a star before any of this has loaded; the real sheet is up now.
  $effect(() => document.getElementById("boot")?.remove());
</script>

<!-- The keyboard focus rings are drawn the first time a key is pressed or focus is shown, before that frame is painted, and given only to what has the focus. -->
<svelte:window
  onkeydown={() => need.within(":focus-visible", "keys")}
  onfocusin={(e) => e.target instanceof Element && e.target.matches(":focus-visible") && need.within(":focus-visible", "keys")}
/>

<svelte:head>
  <link rel="icon" href={favicon} />
  <title>{terms.game}</title>
  <!-- The pencil kit's site-wide images as --px-* custom properties (see layout.css). Generated, so not in the stylesheet. -->
  <svelte:element this={"style"}>{PENCIL_VARS}</svelte:element>
</svelte:head>

<Backdrop />
{@render children()}
