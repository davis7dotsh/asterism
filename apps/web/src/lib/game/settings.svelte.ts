import { Option, Schema } from "effect";

const STORE = "asterism:play";

/** How the table plays and sounds. Kept in this browser; every key has a default, so old saves decode. */
const PlaySettings = Schema.Struct({
  /** 0 to 100. */
  volume: Schema.Int,
  muted: Schema.Boolean,
  speed: Schema.Literals(["slow", "normal", "fast", "instant"]),
  motion: Schema.Literals(["system", "full", "reduced"]),
  /** Small knocks of the table on hits. */
  nudge: Schema.Boolean,
  /** Move the view to what the opponent is doing. */
  follow: Schema.Boolean,
  /** Ask again when ending a turn with something left to do. */
  confirmEnd: Schema.Boolean,
  /** End the turn once nothing is left to do. */
  autoEnd: Schema.Boolean,
});
export type PlaySettings = typeof PlaySettings.Type;

export const DEFAULT_SETTINGS: PlaySettings = {
  volume: 60,
  muted: false,
  speed: "normal",
  motion: "system",
  nudge: true,
  follow: true,
  confirmEnd: true,
  autoEnd: true,
};

/** What each speed does to every beat of the table. */
const PACE: Record<PlaySettings["speed"], number> = { slow: 1.4, normal: 1, fast: 0.6, instant: 0 };

const decode = Schema.decodeUnknownOption(PlaySettings);

const load = (): PlaySettings => {
  if (typeof localStorage === "undefined") return DEFAULT_SETTINGS;
  const parsed = Option.liftThrowable((raw: string): unknown => JSON.parse(raw))(
    localStorage.getItem(STORE) ?? "{}",
  );
  const saved = Option.getOrElse(parsed, () => ({}));
  return Option.getOrElse(
    decode({ ...DEFAULT_SETTINGS, ...(typeof saved === "object" ? saved : {}) }),
    () => DEFAULT_SETTINGS,
  );
};

const systemReduced =
  typeof matchMedia === "undefined" ? null : matchMedia("(prefers-reduced-motion: reduce)");

class Settings {
  now = $state.raw(load());
  #system = $state(systemReduced?.matches ?? false);

  constructor() {
    systemReduced?.addEventListener("change", (e) => (this.#system = e.matches));
  }

  /** Nothing travels, shakes or flashes: things fade instead. */
  get reduced() {
    return this.now.motion === "system" ? this.#system : this.now.motion === "reduced";
  }

  /** Multiplier for every wait and animation. 0 plays nothing. */
  get pace() {
    return PACE[this.now.speed];
  }

  /** Loudness from 0 to 1. */
  get gain() {
    return this.now.muted ? 0 : this.now.volume / 100;
  }

  set(change: Partial<PlaySettings>) {
    this.now = { ...this.now, ...change };
    localStorage.setItem(STORE, JSON.stringify(this.now));
  }
}

export const settings = new Settings();
