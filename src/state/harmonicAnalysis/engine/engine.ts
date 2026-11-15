/**
 * The analysis engine. At each event it brings every hypothesis up to date with the notes just heard,
 * opens the hypotheses that the notes and the hypotheses just opened or changed point to,
 * and records what changed. Hypotheses that end or close are kept, as statements about the music before.
 * Chord, key, and phrase hypotheses that rivals account for much better become unlikely before anything is built on them,
 * and are weighed again only when one of their conditions for reevaluation is met.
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
  type ChordHypothesis,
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
import {
  isOutranked,
  type RankedKind,
  rankLayer,
} from "#state/harmonicAnalysis/engine/ranking.ts";
import {
  reconsideredAtCadence,
  reconsideredByNotes,
} from "#state/harmonicAnalysis/engine/reevaluation.ts";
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
  /** How the hypotheses of each ranked layer rank after the event. */
  rankings: Rankings;
}>;

export type Rankings = Readonly<Partial<Record<RankedKind, Ranking>>>;

/** The engine's snapshot after each event of the passage, in order. */
export function analyse(observations: Observations): readonly Snapshot[] {
  let hypotheses: ReadonlyMap<string, Hypothesis> = new Map();
  let keyHeard: string | undefined;
  return observations.events.map((_, eventIndex) => {
    const heard = heardUpTo(observations, eventIndex);
    const { hypotheses: next, rankings } = revised(heard, hypotheses, keyHeard);
    const changes = changesBetween(hypotheses, next, eventIndex);
    hypotheses = next;
    keyHeard = rankings.Key?.best.at(-1)?.id;
    return { heard, hypotheses: next, changes, rankings };
  });
}

/** The hypotheses after the latest event heard, from those before it and the key the best path heard at the event before. */
export function revised(
  heard: Heard,
  before: ReadonlyMap<string, Hypothesis>,
  keyHeard: string | undefined,
): Readonly<{
  hypotheses: ReadonlyMap<string, Hypothesis>;
  rankings: Rankings;
}> {
  const found = new Map(before);
  const rankings: Partial<Record<RankedKind, Ranking>> = {};
  // A hypothesis outranked stays unlikely, even where the hypotheses it was built from would give it again, until one of its conditions for reevaluation is met.
  // One unlikely only through what it rests on comes back wherever its layer finds it again.
  const add = (hypotheses: Iterable<Hypothesis>) => {
    for (const hypothesis of hypotheses) {
      const known = found.get(hypothesis.id);
      if (known === undefined || !isOutranked(known))
        found.set(hypothesis.id, hypothesis);
    }
  };
  const rank = (kind: RankedKind) => {
    const ranked = rankLayer(heard, found, before, kind);
    rankings[kind] = ranked.ranking;
    add(ranked.unlikely);
    add(withoutSupport(found));
  };
  const reconsidered = reconsideredByNotes(heard, before, keyHeard);
  for (const hypothesis of reconsidered) found.set(hypothesis.id, hypothesis);
  const tolerations: Toleration[] = [];
  const tolerate = (chordId: string, pending: Toleration["pending"][]) =>
    tolerations.push(...pending.map((each) => ({ pending: each, chordId })));
  for (const hypothesis of [...found.values()])
    if (hypothesis.kind === "Chord" && isUnlikelyAndSounding(hypothesis))
      found.set(hypothesis.id, followedUnlikely(heard, hypothesis));
    else if (!isLive(hypothesis)) continue;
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
  const built = () => {
    rank("Key");
    const bestKeyIds = (rankings.Key?.best ?? []).map((each) => each.id);
    add(derivedNumerals(found, new Set(bestKeyIds)));
    buildOnNumerals(heard, found, add, rank);
  };
  built();
  // What a cadence ending a phrase bears on is ranked again with everything else, and what rests on it is built again from it.
  const atCadence = reconsideredAtCadence(
    found,
    before,
    rankings.Phrase?.best ?? [],
  );
  for (const hypothesis of atCadence) found.set(hypothesis.id, hypothesis);
  if (atCadence.length > 0) built();
  for (const hypothesis of [...reconsidered, ...atCadence])
    keepAsBefore(found, before, hypothesis.id);
  return { hypotheses: found, rankings };
}

function isUnlikelyAndSounding(chord: ChordHypothesis): boolean {
  return chord.end === undefined && isOutranked(chord);
}

/**
 * An unlikely chord still sounding, with its span kept up to date by the notes just heard, so that it can be weighed again as it stands.
 * It stays unlikely meanwhile, and nothing opens from it.
 */
function followedUnlikely(
  heard: Heard,
  chord: ChordHypothesis,
): ChordHypothesis {
  const { hypothesis } = judgeEvent(
    heard,
    { ...chord, status: "Open" },
    heard.eventIndex,
  );
  return hypothesis.status === "Closed"
    ? hypothesis
    : { ...hypothesis, status: "Unlikely", reasons: chord.reasons };
}

/**
 * An unlikely hypothesis weighed again and still unlikely stays as it was last weighed, unless it went on being heard, as an open chord does,
 * or a cadence confirmed it.
 */
function keepAsBefore(
  found: Map<string, Hypothesis>,
  before: ReadonlyMap<string, Hypothesis>,
  id: string,
): void {
  const now = found.get(id);
  const earlier = before.get(id);
  if (now === undefined || earlier === undefined || !isOutranked(now)) return;
  const isHeard = earlier.kind === "Chord" && earlier.end === undefined;
  const isConfirmed =
    now.kind === "Key" &&
    earlier.kind === "Key" &&
    now.confirmedBy !== earlier.confirmedBy;
  if (!isHeard && !isConfirmed) found.set(id, earlier);
}

/** The layers built on Roman numerals, from cadences to phrase groups, with single phrases ranked on the way. */
function buildOnNumerals(
  heard: Heard,
  found: ReadonlyMap<string, Hypothesis>,
  add: (hypotheses: Iterable<Hypothesis>) => void,
  rank: (kind: RankedKind) => void,
): void {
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
}
