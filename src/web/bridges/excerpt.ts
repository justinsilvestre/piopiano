import type { ScoreBridge } from "#state/bridge/bridges.ts";
import { readScore } from "#web/bridges/built-in.ts";
import { buildExcerpt } from "#web/excerpt.ts";

/** Builds the MusicXML of sight-reading excerpts, rejecting with the reason an excerpt could not be built. */
export function createExcerptBridge(): Pick<ScoreBridge, "buildExcerpt"> {
  return {
    buildExcerpt: async (score, excerpt) =>
      buildExcerpt(await readScore(score), excerpt),
  };
}
