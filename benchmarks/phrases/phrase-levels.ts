/**
 * The levels of grouping the engine's phrase hypotheses stand at, so that the scorers can read each level apart.
 * Level 1 is the engine's phrase, which any cadence may end, and level 2 its cadenced group, one or more phrases that a structural cadence closes
 * (see `groupingLevels.ts`), with the closing sections that follow a group's perfect authentic cadence at that level. One listener may hear as a phrase what another hears as a subphrase (Kostka, Payne & Almén, p. 151).
 * The scorers learn of a hypothesis's level only through `phraseUnitOf`.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  cadencedGroup,
  cadencedGroupBegun,
  closingSection,
  phrase,
  phraseBegun,
  standingOnTheDominant,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { ofKind } from "../readings/hypothesis-index.ts";

export const PHRASE_LEVELS = [1, 2] as const;

export type PhraseLevel = (typeof PHRASE_LEVELS)[number];

/** The level of the engine's phrases, against which the expert's phrases were read before the engine had levels, and which the existing figures still read. */
export const CADENCE_LEVEL: PhraseLevel = 1;

/** A hypothesis of one level of grouping, with the event its goal arrives at, or none while it is under way. */
export type PhraseUnit = Readonly<{
  hypothesis: Hypothesis;
  level: PhraseLevel;
  goal: number | undefined;
}>;

/** The kinds of hypothesis that may stand at a level of grouping. */
const KINDS = ["Phrase", "CadencedGroup"] as const;

/** The level of each kind of unit, with the patterns of a unit heard to its cadence and of one under way. */
const UNITS = {
  Phrase: { level: 1, closed: phrase, underWay: phraseBegun },
  CadencedGroup: {
    level: 2,
    closed: cadencedGroup,
    underWay: cadencedGroupBegun,
  },
} as const;

/** The hypothesis as a unit of grouping, or undefined where it stands at no level, as a period or a sentence's presentation does. */
export function phraseUnitOf(hypothesis: Hypothesis): PhraseUnit | undefined {
  if (hypothesis.kind !== "Phrase" && hypothesis.kind !== "CadencedGroup")
    return undefined;
  const { level, closed, underWay } = UNITS[hypothesis.kind];
  if (
    hypothesis.pattern.id === closed.id ||
    hypothesis.pattern.id === closingSection.id ||
    hypothesis.pattern.id === standingOnTheDominant.id
  )
    return { hypothesis, level, goal: hypothesis.goal };
  if (hypothesis.pattern.id === underWay.id)
    return { hypothesis, level, goal: undefined };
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
