/** The engine's rankings as the screen shows them: by the screen's layers, among the hypotheses shown, with each detour taken along the best path shown. */
import type { Layer, Ranking } from "#state/harmonicAnalysis/analysis.ts";
import { detourOf, pathWithDetour } from "#state/harmonicAnalysis/detour.ts";
import type { Rankings } from "#state/harmonicAnalysis/engine/engine.ts";

/** The screen's layer for each kind of hypothesis the engine ranks and the screen shows: cadenced groups are not shown yet. */
export const LAYERS_RANKED = {
  Bass: "Voice",
  Chord: "Harmony",
  Key: "Key",
  Phrase: "Phrase",
} as const;

/** The rankings by layer, among the hypotheses shown. */
export function rankingsShownOf(
  rankings: Rankings,
  isShown: (id: string) => boolean,
): Readonly<Partial<Record<Layer, Ranking>>> {
  return Object.fromEntries(
    Object.entries(rankings).flatMap(([kind, ranking]) =>
      ranking === undefined || !(kind in LAYERS_RANKED)
        ? []
        : [
            [
              LAYERS_RANKED[kind as keyof typeof LAYERS_RANKED],
              shownOf(ranking, isShown),
            ],
          ],
    ),
  );
}

/** The ranking with only the hypotheses shown, on the best path and off it. */
export function shownOf(
  ranking: Ranking,
  isShown: (id: string) => boolean,
): Ranking {
  const best = ranking.best.filter((step) => isShown(step.id));
  return {
    ...ranking,
    best,
    alternatives: ranking.alternatives
      .filter((each) => isShown(each.id))
      .map((each) => ({
        ...each,
        detour: detourOf(
          best,
          pathWithDetour(ranking.best, each.detour).filter((step) =>
            isShown(step.id),
          ),
        ),
      })),
  };
}
