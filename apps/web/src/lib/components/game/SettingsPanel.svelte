<!-- How the table sounds, moves and asks. Everything takes effect at once and is kept in this browser. -->
<script lang="ts">
  import Seg from "#lib/ui/Seg.svelte";
  import { SIGNS } from "#lib/game/hud.ts";
  import { type PlaySettings, settings } from "#lib/game/settings.svelte.ts";

  let now = $derived(settings.now);

  const SPEEDS = [
    { value: "slow", label: "Slow" },
    { value: "normal", label: "Normal" },
    { value: "fast", label: "Fast" },
    { value: "instant", label: "Instant" },
  ] as const satisfies ReadonlyArray<{ value: PlaySettings["speed"]; label: string }>;
  const MOTIONS = [
    { value: "system", label: "System" },
    { value: "full", label: "Full" },
    { value: "reduced", label: "Reduced" },
  ] as const satisfies ReadonlyArray<{ value: PlaySettings["motion"]; label: string }>;
  const SWITCHES = [
    ["follow", "Follow the opponent"],
    ["nudge", "Shake on hits"],
    ["confirmEnd", "Ask before ending early"],
    ["autoEnd", "End the turn when done"],
  ] as const satisfies ReadonlyArray<readonly [keyof PlaySettings, string]>;
</script>

<div class="settings">
  <div class="row">
    <label for="volume">Sound</label>
    <div class="sound">
      <button
        type="button"
        class="mute"
        aria-pressed={now.muted}
        aria-label={now.muted ? "Unmute" : "Mute"}
        title="{now.muted ? 'Unmute' : 'Mute'} (M)"
        onclick={() => settings.set({ muted: !now.muted })}
      >
        <svg viewBox="0 0 22 22" aria-hidden="true"><path d={(now.muted ? SIGNS.mute : SIGNS.sound).d} /></svg>
      </button>
      <input
        id="volume"
        type="range"
        min="0"
        max="100"
        step="5"
        value={now.volume}
        class={{ off: now.muted }}
        style:--at="{now.volume}%"
        oninput={(e) => settings.set({ volume: e.currentTarget.valueAsNumber, muted: false })}
      />
      <output>{now.muted ? "Off" : now.volume}</output>
    </div>
  </div>
  <div class="row stack">
    <span>Speed</span>
    <Seg label="Speed" size="sm" options={SPEEDS} value={now.speed} onchange={(speed) => settings.set({ speed })} />
  </div>
  <div class="row stack">
    <span>Motion</span>
    <Seg label="Motion" size="sm" options={MOTIONS} value={now.motion} onchange={(motion) => settings.set({ motion })} />
  </div>
  {#each SWITCHES as [key, label] (key)}
    <button type="button" class="row switch" role="switch" aria-checked={now[key]} onclick={() => settings.set({ [key]: !now[key] })}>
      <span>{label}</span>
      <i class={{ on: now[key] }}></i>
    </button>
  {/each}
</div>

<style>
  .settings {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 15px;
    color: var(--ink);
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    min-height: 40px;
  }
  .stack {
    flex-direction: column;
    align-items: stretch;
    gap: 7px;
    padding: 6px 0;
    --seg-cols: minmax(0, 1fr);
  }
  .sound {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .mute {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    padding: 0;
    color: var(--gold-hi);
    background: none;
    border: 0;
    border-radius: var(--radius);
    cursor: pointer;
  }
  .mute:hover {
    background: var(--px-hatch-gold-light);
  }
  .mute svg {
    width: 22px;
    height: 22px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  output {
    width: 28px;
    text-align: right;
    font-size: 14px;
    font-variant-numeric: tabular-nums;
    color: var(--ink-soft);
  }
  input {
    appearance: none;
    width: 150px;
    height: 24px;
    margin: 0;
    background: none;
    cursor: pointer;
  }
  input::-webkit-slider-runnable-track {
    height: 8px;
    background:
      var(--tx-meter-fill) 0 50% / auto 100% repeat-x,
      #d9b662;
    background-size: auto 100%;
    border-radius: 4px;
    /* The part not reached yet is dark paper. */
    box-shadow: 0 0 0 2px #05040c;
    mask: linear-gradient(90deg, #000 var(--at), #0004 var(--at));
  }
  input::-moz-range-track {
    height: 8px;
    background: linear-gradient(90deg, #d9b662 var(--at), #d9b66244 var(--at));
    border-radius: 4px;
  }
  input::-webkit-slider-thumb {
    appearance: none;
    width: 20px;
    height: 20px;
    margin-top: -6px;
    background: var(--tx-disc-badge-lit) center / contain no-repeat;
    border: 0;
  }
  input::-moz-range-thumb {
    width: 20px;
    height: 20px;
    background: var(--tx-disc-badge-lit) center / contain no-repeat;
    border: 0;
  }
  input.off {
    opacity: 0.4;
  }
  .switch {
    padding: 0;
    font: inherit;
    text-align: left;
    color: inherit;
    background: none;
    border: 0;
    cursor: pointer;
  }
  .switch:hover span {
    color: #fff;
  }
  .switch i {
    position: relative;
    flex: none;
    width: 44px;
    height: 22px;
    background: var(--px-hatch-night) #0b0818;
    border: 1px solid transparent;
    border-image: var(--px-edge-gold-soft);
    border-radius: 4px;
    transition: background-color 160ms;
  }
  .switch i::after {
    content: "";
    position: absolute;
    left: 1px;
    top: 0;
    width: 20px;
    height: 20px;
    background: var(--tx-disc-badge-spent) center / contain no-repeat;
    transition: translate 160ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .switch i.on {
    background: var(--px-hatch-gold) #3a2a0c;
    border-image: var(--px-edge-gold);
  }
  .switch i.on::after {
    translate: 21px 0;
    background-image: var(--tx-disc-badge-lit);
  }
</style>
