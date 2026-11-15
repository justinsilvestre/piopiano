/**
 * The analysis engine. At each event it brings every hypothesis up to date with the notes just heard,
 * opens the hypotheses that the notes and the hypotheses just opened or changed point to,
 * and records what changed. Hypotheses that end or close are kept, as statements about the music before.
 * Chord and key hypotheses that rivals account for much better are set aside before anything is built on them.
 */

import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import { derivedCadences } from "#state/harmonicAnalysis/engine/cadenceHypotheses.ts";
import { derivedCadentialSixFours } from "#state/harmonicAnalysis/engine/cadentialSixFourHypotheses.ts";
import {
  type Change,
  changesBetween,
} from "#state/harmonicAnalysis/engine/changes.ts";
import { judgeEvent } from "#state/harmonicAnalysis/engine/chordJudge.ts";
import {
  boundedRivals,
  openedChords,
} from "#state/harmonicAnalysis/engine/chordOpening.ts";
import { derivedChromaticChords } from "#state/harmonicAnalysis/engine/chromaticChordHypotheses.ts";
import { withoutSupport } from "#state/harmonicAnalysis/engine/dependence.ts";
import { derivedEmbellishingChords } from "#state/harmonicAnalysis/engine/embellishingChordHypotheses.ts";
import {
  openedEmbellishments,
  openedHeldOver,
  settled,
  settledPedal,
  type Toleration,
} from "#state/harmonicAnalysis/engine/embellishmentHypotheses.ts";
import { derivedFigures } from "#state/harmonicAnalysis/engine/figureHypotheses.ts";
import {
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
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
import {
  isOutranked,
  type RankedKind,
  setAside,
} from "#state/harmonicAnalysis/engine/setAside.ts";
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
  /** How the hypotheses of each ranked layer rank after the event. */
  rankings: Rankings;
}>;

export type Rankings = Readonly<Partial<Record<RankedKind, Ranking>>>;

/** The engine's snapshot after each event of the passage, in order. */
export function analyse(observations: Observations): readonly Snapshot[] {
  let hypotheses: ReadonlyMap<string, Hypothesis> = new Map();
  return observations.events.map((_, eventIndex) => {
    const heard = heardUpTo(observations, eventIndex);
    const { hypotheses: next, rankings } = revised(heard, hypotheses);
    const changes = changesBetween(hypotheses, next, eventIndex);
    hypotheses = next;
    return { heard, hypotheses: next, changes, rankings };
  });
}

/** The hypotheses after the latest event heard, from those before it. */
export function revised(
  heard: Heard,
  before: ReadonlyMap<string, Hypothesis>,
): Readonly<{
  hypotheses: ReadonlyMap<string, Hypothesis>;
  rankings: Rankings;
}> {
  const found = new Map(before);
  const rankings: Partial<Record<RankedKind, Ranking>> = {};
  // A hypothesis outranked stays set aside, even where the hypotheses it was built from would give it again.
  // One set aside only with what it rested on comes back wherever its layer finds it again.
  const add = (hypotheses: Iterable<Hypothesis>) => {
    for (const hypothesis of hypotheses) {
      const known = found.get(hypothesis.id);
      if (known === undefined || !isOutranked(known))
        found.set(hypothesis.id, hypothesis);
    }
  };
  const rank = (kind: RankedKind) => {
    const ranked = setAside(heard, found, before, kind);
    rankings[kind] = ranked.ranking;
    add(ranked.setAside);
    add(withoutSupport(found));
  };
  const tolerations: Toleration[] = [];
  const tolerate = (chordId: string, pending: Toleration["pending"][]) =>
    tolerations.push(...pending.map((each) => ({ pending: each, chordId })));
  for (const hypothesis of before.values())
    if (!isLive(hypothesis)) continue;
    else if (hypothesis.kind === "Chord") {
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
  const bounded = boundedRivals(
    heard,
    found,
    chords.map((each) => each.hypothesis),
  );
  add(bounded);
  for (const hypothesis of found.values())
    if (hypothesis.kind === "Embellishment" && hypothesis.role === "Pedal")
      found.set(hypothesis.id, settledPedal(heard, hypothesis, found));
  rank("Chord");
  const isKept = (id: string) => {
    const hypothesis = found.get(id);
    return hypothesis !== undefined && isLive(hypothesis);
  };
  const openedChordsKept = chords
    .map((each) => each.hypothesis)
    .filter((each) => isKept(each.id));
  const opened = [
    ...openedEmbellishments(
      heard,
      tolerations.filter((each) => isKept(each.chordId)),
      found,
    ),
    ...openedHeldOver(heard, openedChordsKept, found),
    ...openedKeys(heard, openedChordsKept, found),
  ];
  add(opened);
  rank("Key");
  add(derivedNumerals(found));
  add(derivedCadences(heard, found));
  add(derivedModulations(heard, found));
  add(derivedEmbellishingChords(heard, found));
  add(derivedPassingChords(heard, found));
  add(derivedCadentialSixFours(heard, found));
  add(derivedChromaticChords(heard, found));
  add(derivedTonicizations(found));
  add(derivedSequences(found));
  add(derivedProgressions(found));
  add(derivedSuccessions(found));
  add(derivedFigures(heard, found));
  add(derivedModulationTechniques(heard, found));
  add(derivedPhrases(heard, found));
  rank("Phrase");
  for (const derive of [
    derivedPhrasePairs,
    derivedPhraseLayouts,
    derivedPhraseGroups,
  ])
    add(derive(heard, found));
  add(withoutSupport(found));
  return { hypotheses: found, rankings };
}
