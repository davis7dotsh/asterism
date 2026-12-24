import { type Goal, type RulesConfig, goalOf } from "@asterism/game";
import { cap, terms } from "#lib/terms.svelte.ts";

/** A goal in a few words, for a deck tile or a narrow score line. The numbers are the goal's own. */
export const goalPhrase = (goal: Goal, config: Pick<RulesConfig, "cols">) => {
  switch (goal.type) {
    case "constellationSize":
      return `${goal.n} cards linked together`;
    case "constellationCount":
      return `${goal.n} ${terms.constellation}s of ${goal.size}+`;
    case "constellationTag":
      return `${goal.n} ${cap(goal.tag)} cards linked`;
    case "opponentVoid":
      return `${goal.n} cards in their void`;
    case "pathLength":
      return `Invoke a path of ${goal.n}`;
    case "sigils":
      return `${goal.n} sigils`;
    case "constellationColumns":
      return `${goal.size}+ linked across ${Math.min(goal.n, config.cols)} columns`;
    case "corners":
      return `${goal.n} corners, ${goal.size}+ linked`;
  }
};

export const phraseOf = (greatWork: string, config: Pick<RulesConfig, "cols">) =>
  goalPhrase(goalOf(greatWork), config);
