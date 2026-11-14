/**
 * The analysis engine. At each event it brings every hypothesis up to date with the notes just heard,
 * opens the hypotheses that the notes and the hypotheses just opened or changed point to,
 * and records what changed. Hypotheses that end or close are kept, as statements about the music before.
 * It does not rank competing hypotheses; whether and how to rank them is still to be designed.
 */

import { derivedCadences } from "#state/harmonicAnalysis/engine/cadenceHypotheses.ts";
import { derivedCadentialSixFours } from "#state/harmonicAnalysis/engine/cadentialSixFourHypotheses.ts";
import {
  type Change,
  changesBetween,
} from "#state/harmonicAnalysis/engine/changes.ts";
import { judgeEvent } from "#state/harmonicAnalysis/engine/chordJudge.ts";
import {
  boundedReadings,
  openedChords,
} from "#state/harmonicAnalysis/engine/chordOpening.ts";
import { derivedChromaticChords } from "#state/harmonicAnalysis/engine/chromaticChordHypotheses.ts";
import { derivedEmbellishingChords } from "#state/harmonicAnalysis/engine/embellishingChordHypotheses.ts";
import {
  openedEmbellishments,
  openedHeldOver,
  settled,
  settledPedal,
  type Toleration,
} from "#state/harmonicAnalysis/engine/embellishmentHypotheses.ts";
import { derivedFigures } from "#state/harmonicAnalysis/engine/figureHypotheses.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  openedKeys,
  updatedKey,
} from "#state/harmonicAnalysis/engine/keyHypotheses.ts";
import { derivedModulations } from "#state/harmonicAnalysis/engine/modulationHypotheses.ts";
import { derivedModulationTechniques } from "#state/harmonicAnalysis/engine/modulationTechniqueHypotheses.ts";
import { derivedNumerals } from "#state/harmonicAnalysis/engine/numeralHypotheses.ts";
import { derivedPassingChords } from "#state/harmonicAnalysis/engine/passingChordHypotheses.ts";
import { derivedPhraseGroups } from "#state/harmonicAnalysis/engine/phraseGroupHypotheses.ts";
import { derivedPhrases } from "#state/harmonicAnalysis/engine/phraseHypotheses.ts";
import { derivedPhraseLayouts } from "#state/harmonicAnalysis/engine/phraseLayoutHypotheses.ts";
import { derivedPhrasePairs } from "#state/harmonicAnalysis/engine/phrasePairHypotheses.ts";
import { derivedProgressions } from "#state/harmonicAnalysis/engine/progressionHypotheses.ts";
import { derivedSequences } from "#state/harmonicAnalysis/engine/sequenceHypotheses.ts";
import { derivedSuccessions } from "#state/harmonicAnalysis/engine/successionHypotheses.ts";
import { derivedTonicizations } from "#state/harmonicAnalysis/engine/tonicizationHypotheses.ts";
import {
  type Heard,
  heardUpTo,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type { Observations } from "#state/harmonicAnalysis/observations/observations.ts";

/** What the engine holds after an event: every hypothesis so far, by id, and what the event changed. */
export type Snapshot = Readonly<{
  heard: Heard;
  hypotheses: ReadonlyMap<string, Hypothesis>;
  changes: readonly Change[];
}>;

/** The engine's snapshot after each event of the passage, in order. */
export function analyse(observations: Observations): readonly Snapshot[] {
  let hypotheses: ReadonlyMap<string, Hypothesis> = new Map();
  return observations.events.map((_, eventIndex) => {
    const heard = heardUpTo(observations, eventIndex);
    const next = revised(heard, hypotheses);
    const changes = changesBetween(hypotheses, next, eventIndex);
    hypotheses = next;
    return { heard, hypotheses: next, changes };
  });
}

/** The hypotheses after the latest event heard, from those before it. */
export function revised(
  heard: Heard,
  before: ReadonlyMap<string, Hypothesis>,
): ReadonlyMap<string, Hypothesis> {
  const found = new Map(before);
  const tolerations: Toleration[] = [];
  const tolerate = (chordId: string, pending: Toleration["pending"][]) =>
    tolerations.push(...pending.map((each) => ({ pending: each, chordId })));
  for (const hypothesis of before.values())
    if (hypothesis.kind === "Chord") {
      const judged = judgeEvent(heard, hypothesis, heard.eventIndex);
      found.set(hypothesis.id, judged.hypothesis);
      tolerate(hypothesis.id, [...judged.tolerated]);
    } else if (hypothesis.kind === "Embellishment")
      found.set(hypothesis.id, settled(heard, hypothesis));
    else if (hypothesis.kind === "Key")
      found.set(hypothesis.id, updatedKey(heard, hypothesis));
  const chords = openedChords(heard, found, before);
  for (const { hypothesis, tolerated } of chords) {
    found.set(hypothesis.id, hypothesis);
    tolerate(hypothesis.id, [...tolerated]);
  }
  const bounded = boundedReadings(
    heard,
    found,
    chords.map((each) => each.hypothesis),
  );
  for (const hypothesis of bounded) found.set(hypothesis.id, hypothesis);
  for (const hypothesis of found.values())
    if (hypothesis.kind === "Embellishment" && hypothesis.role === "Pedal")
      found.set(hypothesis.id, settledPedal(heard, hypothesis, found));
  const opened = [
    ...openedEmbellishments(heard, tolerations, found),
    ...openedHeldOver(
      heard,
      chords.map((each) => each.hypothesis),
      found,
    ),
    ...openedKeys(
      heard,
      chords.map((each) => each.hypothesis),
      found,
    ),
  ];
  for (const hypothesis of opened) found.set(hypothesis.id, hypothesis);
  for (const hypothesis of derivedNumerals(found))
    found.set(hypothesis.id, hypothesis);
  for (const hypothesis of derivedCadences(heard, found))
    found.set(hypothesis.id, hypothesis);
  for (const hypothesis of derivedModulations(heard, found))
    found.set(hypothesis.id, hypothesis);
  for (const hypothesis of derivedEmbellishingChords(heard, found))
    found.set(hypothesis.id, hypothesis);
  for (const hypothesis of derivedPassingChords(heard, found))
    found.set(hypothesis.id, hypothesis);
  for (const hypothesis of derivedCadentialSixFours(heard, found))
    found.set(hypothesis.id, hypothesis);
  for (const hypothesis of derivedChromaticChords(heard, found))
    found.set(hypothesis.id, hypothesis);
  for (const hypothesis of derivedTonicizations(found))
    found.set(hypothesis.id, hypothesis);
  for (const hypothesis of derivedSequences(found))
    found.set(hypothesis.id, hypothesis);
  for (const hypothesis of derivedProgressions(found))
    found.set(hypothesis.id, hypothesis);
  for (const hypothesis of derivedSuccessions(found))
    found.set(hypothesis.id, hypothesis);
  for (const hypothesis of derivedFigures(heard, found))
    found.set(hypothesis.id, hypothesis);
  for (const hypothesis of derivedModulationTechniques(heard, found))
    found.set(hypothesis.id, hypothesis);
  for (const derive of [
    derivedPhrases,
    derivedPhrasePairs,
    derivedPhraseLayouts,
    derivedPhraseGroups,
  ])
    for (const hypothesis of derive(heard, found))
      found.set(hypothesis.id, hypothesis);
  return found;
}
