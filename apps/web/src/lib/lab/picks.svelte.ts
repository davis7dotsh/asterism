import { Option, Schema } from "effect";
import { DEFAULT_RULES, type RulesConfig } from "@asterism/game";
import { DEFAULT_LOOK, type LookConfig, saveLook, saveMirror } from "#lib/look.ts";
import { QUESTIONS } from "./questions.ts";
import { refreshTerms } from "#lib/terms.svelte.ts";

const KEY = "asterism:lab";
const Stored = Schema.fromJsonString(
  Schema.Struct({
    picks: Schema.Record(Schema.String, Schema.String),
    notes: Schema.Record(Schema.String, Schema.String),
  }),
);
const decode = Schema.decodeUnknownOption(Stored);

/** The viewer's choices and notes in the Design Lab, kept in localStorage. */
export class LabPicks {
  picks = $state<Record<string, string>>({});
  notes = $state<Record<string, string>>({});

  constructor() {
    const raw = localStorage.getItem(KEY);
    const s = raw ? Option.getOrNull(decode(raw)) : null;
    if (s) {
      this.picks = { ...s.picks };
      this.notes = { ...s.notes };
    }
  }

  #save() {
    localStorage.setItem(KEY, JSON.stringify({ picks: this.picks, notes: this.notes }));
    refreshTerms();
  }

  pick(q: string, option: string) {
    this.picks[q] = option;
    this.#save();
    // Look and table picks take effect at once, everywhere; rules wait for a game.
    const a = this.applied();
    saveLook(a.look);
    saveMirror(a.mirror);
  }

  note(q: string, text: string) {
    this.notes[q] = text;
    this.#save();
  }

  clear() {
    this.picks = {};
    this.notes = {};
    this.#save();
    saveLook(DEFAULT_LOOK);
    saveMirror(false);
  }

  /** Picked option, or the current default. */
  chosen(q: string) {
    const question = QUESTIONS.find((x) => x.id === q);
    const id = this.picks[q] ?? question?.current;
    return question?.options.find((o) => o.id === id) ?? null;
  }

  /**
   * Rules, look and table settings from every pick, over the defaults. `rules` are for rooms
   * (competitive); `practice` adds the casual table pick, since practice is casual play.
   */
  applied() {
    let rules: RulesConfig = DEFAULT_RULES;
    let casual: Partial<RulesConfig> = {};
    let look: LookConfig = DEFAULT_LOOK;
    let mirror = false;
    for (const q of QUESTIONS) {
      const o = this.chosen(q.id);
      if (!o || o.unbuilt) continue;
      if (o.rules && q.id === "casual") casual = o.rules;
      else if (o.rules) rules = { ...rules, ...o.rules };
      if (o.look) look = { ...look, ...o.look };
      if (o.table) mirror = o.table.mirror;
    }
    return { rules, practice: { ...rules, ...casual }, look, mirror };
  }

  /** Everything picked or noted, as one block to paste back to the developers. */
  exportText() {
    const lines = ["## Asterism Design Lab picks", ""];
    for (const q of QUESTIONS) {
      const picked = this.picks[q.id];
      const note = this.notes[q.id]?.trim();
      if (!picked && !note) continue;
      const o = q.options.find((x) => x.id === (picked ?? q.current));
      const same = !picked || picked === q.current;
      lines.push(
        `- **${q.title}** → ${o?.label ?? picked}${same ? " (keep current)" : ""}${note ? `\n  - Note: ${note}` : ""}`,
      );
    }
    const decided = Object.entries(this.notes).filter(
      ([k, v]) => k.startsWith("decided:") && v.trim(),
    );
    if (decided.length) {
      lines.push("", "### Notes on decisions made during the build", "");
      for (const [k, v] of decided) lines.push(`- ${k.slice(8)}: ${v.trim()}`);
    }
    const json = {
      picks: this.picks,
      notes: Object.fromEntries(Object.entries(this.notes).filter(([, v]) => v.trim())),
    };
    lines.push("", "```json", JSON.stringify(json), "```");
    return lines.join("\n");
  }
}
