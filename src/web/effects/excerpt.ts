import type { ScoreEffects } from "#state/effects/scoreEffects.ts";
import { readScore } from "#web/effects/built-in.ts";
import { buildExcerpt } from "#web/excerpt.ts";

/** Builds the MusicXML of sight-reading excerpts, rejecting with the reason an excerpt could not be built. */
export function createExcerptEffects(): Pick<ScoreEffects, "buildExcerpt"> {
  return {
    buildExcerpt: async (score, excerpt) =>
      buildExcerpt(await readScore(score), excerpt),
  };
}
