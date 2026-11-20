/**
 * The levels of grouping the engine's phrase hypotheses stand at, so that the scorers can read each level apart.
 * Level 1 is the idea or subphrase (Kostka, Payne & Almén, p. 151), level 2 the phrase a cadence ends (p. 150).
 * The scorers learn of a hypothesis's level only through `phraseUnitOf`.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  phrase,
  phraseBegun,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { ofKind } from "./hypothesis-index.ts";

export const PHRASE_LEVELS = [1, 2] as const;

export type PhraseLevel = (typeof PHRASE_LEVELS)[number];

/** The level of the phrase a cadence ends, against which the expert's phrases were read before the engine had levels. */
export const CADENCE_LEVEL: PhraseLevel = 2;

/** A hypothesis of one level of grouping, with the event its goal arrives at, or none while it is under way. */
export type PhraseUnit = Readonly<{
  hypothesis: Hypothesis;
  level: PhraseLevel;
  goal: number | undefined;
}>;

/** The kinds of hypothesis that may stand at a level of grouping. */
const KINDS = ["Phrase"] as const;

/** The hypothesis as a unit of grouping, or undefined where it stands at no level, as a period or a sentence's presentation does. */
export function phraseUnitOf(hypothesis: Hypothesis): PhraseUnit | undefined {
  if (hypothesis.kind !== "Phrase") return undefined;
  if (hypothesis.pattern.id === phrase.id)
    return { hypothesis, level: 2, goal: hypothesis.goal };
  if (hypothesis.pattern.id === phraseBegun.id)
    return { hypothesis, level: 2, goal: undefined };
  return undefined;
}

type Reading = Pick<Snapshot, "hypotheses" | "likelihoods">;

/** The units of the level in a reading, whatever their status. */
export function unitsAt(
  reading: Reading,
  level: PhraseLevel,
): readonly PhraseUnit[] {
  return KINDS.flatMap((kind) => ofKind(reading.hypotheses, kind))
    .flatMap((each) => phraseUnitOf(each) ?? [])
    .filter((each) => each.level === level);
}

/** The live units of the level that are most likely, the best path through the piece at that level. */
export function bestPathAt(
  reading: Reading,
  level: PhraseLevel,
): readonly PhraseUnit[] {
  return unitsAt(reading, level).filter(
    (each) =>
      isLive(each.hypothesis) &&
      (reading.likelihoods.get(each.hypothesis.id) ?? 0) >= 1 - 1e-6,
  );
}
