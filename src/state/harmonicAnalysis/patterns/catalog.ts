/** Every pattern the analysis can name and every general rule about them, in one place, so that they can be listed and checked together. */

import {
  authenticCadence,
  cadencedGroup,
  cadencedGroupBegun,
  closingSection,
  deceptiveCadence,
  deceptiveProgression,
  evadedCadence,
  halfCadence,
  imperfectAuthenticCadence,
  invertedImperfectAuthenticCadence,
  leadingToneImperfectAuthenticCadence,
  perfectAuthenticCadence,
  phrase,
  phrygianCadence,
  plagalCadence,
  standingOnTheDominant,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import {
  chordEntries,
  otherChordEntries,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import { chordRules } from "#state/harmonicAnalysis/patterns/chordRules.ts";
import { chromaticChordPatterns } from "#state/harmonicAnalysis/patterns/chromaticChord.ts";
import { chromaticRules } from "#state/harmonicAnalysis/patterns/chromaticRules.ts";
import { dominantWithSubstitutedSixth } from "#state/harmonicAnalysis/patterns/dominantWithSubstitutedSixth.ts";
import { embellishingChordPatterns } from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import { embellishingFigurePatterns } from "#state/harmonicAnalysis/patterns/embellishingFigure.ts";
import { embellishmentPatterns } from "#state/harmonicAnalysis/patterns/embellishment.ts";
import { embellishmentRules } from "#state/harmonicAnalysis/patterns/embellishmentRules.ts";
import { functionRules } from "#state/harmonicAnalysis/patterns/functionRules.ts";
import type { GeneralRule } from "#state/harmonicAnalysis/patterns/generalRule.ts";
import { functionPatterns } from "#state/harmonicAnalysis/patterns/harmonicFunction.ts";
import {
  abruptModulation,
  commonToneModulation,
  enharmonicModulation,
  keySignature,
  majorKey,
  minorKey,
  modulation,
  monophonicModulation,
  pivotChord,
  sequentialModulation,
} from "#state/harmonicAnalysis/patterns/key.ts";
import { keyRules } from "#state/harmonicAnalysis/patterns/keyRules.ts";
import { kostkaRules } from "#state/harmonicAnalysis/patterns/kostkaRules.ts";
import { mediantPatterns } from "#state/harmonicAnalysis/patterns/mediant.ts";
import {
  diatonicChord,
  secondaryDominant,
  secondaryLeadingToneChord,
  tonicization,
} from "#state/harmonicAnalysis/patterns/numeral.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";
import { periodPatterns } from "#state/harmonicAnalysis/patterns/period.ts";
import { phraseRules } from "#state/harmonicAnalysis/patterns/phraseRules.ts";
import { progressionEntries } from "#state/harmonicAnalysis/patterns/progression.ts";
import { sentencePatterns } from "#state/harmonicAnalysis/patterns/sentence.ts";
import {
  sequence,
  sequenceTypes,
  strictChromaticSequence,
} from "#state/harmonicAnalysis/patterns/sequence.ts";
import { tendencyRules } from "#state/harmonicAnalysis/patterns/tendency.ts";
import { bass } from "#state/harmonicAnalysis/patterns/voice.ts";

export const patterns: readonly Pattern[] = [
  bass,
  majorKey,
  minorKey,
  keySignature,
  modulation,
  pivotChord,
  commonToneModulation,
  enharmonicModulation,
  abruptModulation,
  sequentialModulation,
  monophonicModulation,
  ...chordEntries,
  ...otherChordEntries,
  ...embellishmentPatterns,
  ...embellishingFigurePatterns,
  diatonicChord,
  secondaryDominant,
  secondaryLeadingToneChord,
  tonicization,
  ...chromaticChordPatterns,
  dominantWithSubstitutedSixth,
  ...mediantPatterns,
  ...functionPatterns,
  ...embellishingChordPatterns,
  ...progressionEntries,
  sequence,
  ...sequenceTypes,
  strictChromaticSequence,
  authenticCadence,
  perfectAuthenticCadence,
  imperfectAuthenticCadence,
  invertedImperfectAuthenticCadence,
  leadingToneImperfectAuthenticCadence,
  evadedCadence,
  plagalCadence,
  deceptiveCadence,
  deceptiveProgression,
  halfCadence,
  phrygianCadence,
  phrase,
  cadencedGroup,
  cadencedGroupBegun,
  closingSection,
  standingOnTheDominant,
  ...sentencePatterns,
  ...periodPatterns,
];

export const generalRules: readonly GeneralRule[] = [
  ...keyRules,
  ...chordRules,
  ...embellishmentRules,
  ...functionRules,
  ...chromaticRules,
  ...phraseRules,
  ...kostkaRules,
  ...tendencyRules,
];

export function patternOf(id: string): Pattern | undefined {
  return patterns.find((pattern) => pattern.id === id);
}

/** The general rules about a pattern, for a closer look at a hypothesis of it. */
export function rulesAbout(patternId: string): readonly GeneralRule[] {
  return generalRules.filter((rule) => rule.patternIds.includes(patternId));
}
