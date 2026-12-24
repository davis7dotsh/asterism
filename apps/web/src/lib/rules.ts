import { DEFAULT_RULES, MAT_PRESETS, OFFERING_GAP, type RulesConfig } from "@asterism/game";

/** Sections of the rules dialog, in order. The mat size sits in the first. */
export const RULE_GROUPS = ["The mat", "Invoking", "Your turn"] as const;
type RuleGroup = (typeof RULE_GROUPS)[number];

type Choice<K extends keyof RulesConfig> = {
  readonly key: K;
  readonly group: RuleGroup;
  readonly label: string;
  readonly options: ReadonlyArray<{ readonly value: RulesConfig[K]; readonly label: string }>;
};

/** Every rules variant a room can be created with, as a short labelled choice. */
export const RULE_CHOICES = [
  {
    key: "resolution",
    group: "Invoking",
    label: "What an invoke resolves",
    options: [
      { value: "path", label: "Every card on the path" },
      { value: "end", label: "Last card only, boosted" },
    ],
  } satisfies Choice<"resolution">,
  {
    key: "pathLength",
    group: "Invoking",
    label: "An invoke's power counts",
    options: [
      { value: "jumps", label: "Jumps" },
      { value: "cards", label: "Cards" },
    ],
  } satisfies Choice<"pathLength">,
  {
    key: "resonance",
    group: "Invoking",
    label: "A long path's last card resolves twice",
    options: [
      { value: 0, label: "Never" },
      { value: 4, label: "On 4+ cards" },
      { value: 5, label: "On 5+ cards" },
    ],
  } satisfies Choice<"resonance">,
  {
    key: "soloInvokes",
    group: "Invoking",
    label: "Paths of a single card",
    options: [
      { value: 1, label: "One a turn" },
      { value: 0, label: "No limit" },
    ],
  } satisfies Choice<"soloInvokes">,
  {
    key: "offering",
    group: "Your turn",
    label: "Offering two hand cards for a play",
    options: [
      { value: true, label: `They have ${OFFERING_GAP}+ more face up` },
      { value: false, label: "Not allowed" },
    ],
  } satisfies Choice<"offering">,
  {
    key: "mulligan",
    group: "Your turn",
    label: "Redrawing your opening hand",
    options: [
      { value: true, label: "Once" },
      { value: false, label: "Not allowed" },
    ],
  } satisfies Choice<"mulligan">,
  {
    key: "reversed",
    group: "Your turn",
    label: "Playing a card reversed",
    options: [
      { value: "rotate", label: "Turns its ports too" },
      { value: "effectOnly", label: "Changes its effect only" },
    ],
  } satisfies Choice<"reversed">,
  {
    key: "flipCost",
    group: "Your turn",
    label: "Flipping a card",
    options: [
      { value: "play", label: "Uses your play" },
      { value: "free", label: "One free flip a turn" },
    ],
  } satisfies Choice<"flipCost">,
  {
    key: "hexPlay",
    group: "The mat",
    label: "Playing onto their mat",
    options: [
      { value: false, label: "Not allowed" },
      { value: true, label: "Face down, as a blocker" },
    ],
  } satisfies Choice<"hexPlay">,
  {
    key: "fullMat",
    group: "The mat",
    label: "When your mat is full",
    options: [
      { value: "blocked", label: "No more plays" },
      { value: "replace", label: "Play over a card" },
    ],
  } satisfies Choice<"fullMat">,
  {
    key: "sigilCap",
    group: "Invoking",
    label: "Sigils one card can hold",
    options: [
      { value: 3, label: "At most 3" },
      { value: 0, label: "No limit" },
    ],
  } satisfies Choice<"sigilCap">,
  {
    key: "firstPlayerDraws",
    group: "Your turn",
    label: "First player draws on turn 1",
    options: [
      { value: false, label: "No" },
      { value: true, label: "Yes" },
    ],
  } satisfies Choice<"firstPlayerDraws">,
] as const;

/** Mat sizes from the engine's presets. The largest is the casual table. */
export const MATS = Object.values(MAT_PRESETS).map((m) => ({
  cols: m.cols,
  rows: m.rows,
  label: `${m.cols} × ${m.rows}`,
}));

/** The casual table: the biggest mat preset. */
export const CASUAL_MAT = MATS[MATS.length - 1]!;

/** Only what differs from v0, for the wire. */
export const rulesDiff = (rules: RulesConfig) =>
  Object.fromEntries(
    (Object.keys(rules) as (keyof RulesConfig)[])
      .filter((k) => rules[k] !== DEFAULT_RULES[k])
      .map((k) => [k, rules[k]]),
  ) as Partial<RulesConfig>;

/** One line naming what is not standard, empty when nothing is. */
export const rulesSummary = (rules: RulesConfig) => {
  const parts: string[] = [];
  if (rules.cols !== DEFAULT_RULES.cols || rules.rows !== DEFAULT_RULES.rows)
    parts.push(`${rules.cols} × ${rules.rows} mat`);
  for (const c of RULE_CHOICES) {
    const v = rules[c.key];
    if (v !== DEFAULT_RULES[c.key]) {
      const o = c.options.find((x) => x.value === v);
      parts.push(`${c.label.toLowerCase()}: ${o?.label.toLowerCase() ?? String(v)}`);
    }
  }
  return parts.join(" · ");
};
