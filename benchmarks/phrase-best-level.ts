/**
 * The level of the engine's grouping that matches an expert's phrases best in a piece, as Pearce, Müllensiefen & Wiggins (2010, §4.2)
 * score each model against the listeners' segmentation that matches it best rather than against one chosen in advance.
 * A level matches by the harmonic mean of two shares in hindsight: of the expert's phrases, those whose bounds both match a live phrase of the level,
 * and of the level's live goals, those within a beat of an expert's phrase end. Where levels tie, the higher one is taken.
 */
import type { LevelFigures } from "./phrase-figures.ts";
import { CADENCE_LEVEL, type PhraseLevel } from "./phrase-levels.ts";

export function bestLevelOf(levels: readonly LevelFigures[]): PhraseLevel {
  const ranked = [...levels].sort(
    (one, other) => matchOf(other) - matchOf(one) || other.level - one.level,
  );
  return ranked[0]?.level ?? CADENCE_LEVEL;
}

/** The harmonic mean of the share of the expert's phrases named and the share of the level's goals at an expert's phrase end. */
export function matchOf(figures: LevelFigures): number {
  const named = figures.references.filter(
    (each) => each.hindsight === "MostLikely" || each.hindsight === "Named",
  ).length;
  const recall =
    figures.references.length === 0 ? 0 : named / figures.references.length;
  const goals = figures.goalsInHindsight;
  const precision =
    goals === 0 ? 0 : (goals - figures.falseInHindsight.length) / goals;
  return precision + recall === 0
    ? 0
    : (2 * precision * recall) / (precision + recall);
}
