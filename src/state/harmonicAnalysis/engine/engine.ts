/**
 * The analysis engine. At each event it brings every hypothesis up to date with the notes just heard,
 * opens the hypotheses that the notes and the hypotheses just opened or changed point to,
 * and records what changed, in the hypotheses themselves, in how likely each is, and in what they lead a listener to expect. Hypotheses that end or close are kept, as statements about the music before.
 * The keys come from the notes and from the chord path as it stood after the event before (see `keyLayer.ts`), before anything is built on them at the event.
 * Chord and phrase hypotheses that rivals account for much better become unlikely before anything is built on them,
 * and are weighed again only when one of their conditions for reevaluation is met.
 * Each layer built on others is worked out again only where what it rests on changed since it was last built (see `rebuilding.ts`),
 * so that an event's work follows what changed at it rather than everything heard so far.
 */

import { equals } from "#core/equals.ts";
import type { Ranking, Segment } from "#state/harmonicAnalysis/analysis.ts";
import {
  type Change,
  changesBetween,
} from "#state/harmonicAnalysis/engine/changes.ts";
import { MapWithFallback } from "#state/harmonicAnalysis/engine/collections/mapWithFallback.ts";
import { VersionedMap } from "#state/harmonicAnalysis/engine/collections/versionedMap.ts";
import { withoutSupport } from "#state/harmonicAnalysis/engine/dependence.ts";
import {
  harmoniesOf,
  noReaches,
  type Reaches,
  reachesAfter,
  reachOf,
} from "#state/harmonicAnalysis/engine/expectations/answerReach.ts";
import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import { ExpectationBook } from "#state/harmonicAnalysis/engine/expectations/expectationBook.ts";
import {
  type Expectations,
  expectationChanges,
  RAISERS,
} from "#state/harmonicAnalysis/engine/expectations/expectations.ts";
import {
  type ChordHypothesis,
  covers,
  type Hypothesis,
  isLive,
  isOfferedBehind,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { derivedCadences } from "#state/harmonicAnalysis/engine/layers/cadences/cadenceHypotheses.ts";
import { cadencesLabelledByPhrases } from "#state/harmonicAnalysis/engine/layers/cadences/cadenceStanding.ts";
import { revisedBasses } from "#state/harmonicAnalysis/engine/layers/chords/bassHypotheses.ts";
import {
  bassesUnder,
  withBassesUnder,
} from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import { absorbedChords } from "#state/harmonicAnalysis/engine/layers/chords/chordAbsorption.ts";
import {
  type BassStretch,
  type JointStart,
  rankChordsAndBasses,
} from "#state/harmonicAnalysis/engine/layers/chords/chordBassRanking.ts";
import {
  type Judgement,
  judgeEvent,
  withoutRepeatedEnding,
} from "#state/harmonicAnalysis/engine/layers/chords/chordJudge.ts";
import {
  boundedRivals,
  openedChords,
  openedFromEarlierBeats,
  openedFromLoneLines,
  withPredecessors,
} from "#state/harmonicAnalysis/engine/layers/chords/chordOpening.ts";
import { heldChords } from "#state/harmonicAnalysis/engine/layers/chords/heldChordHypotheses.ts";
import { resolvesSixFour } from "#state/harmonicAnalysis/engine/layers/chords/resolutionCosts.ts";
import type { AskedOffers } from "#state/harmonicAnalysis/engine/layers/chordsBehind/askedOffers.ts";
import { behindArpeggiatedAugmentedSixth } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindArpeggiatedAugmentedSixth.ts";
import { behindArpeggiatedSeventh } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindArpeggiatedSeventh.ts";
import { behindAugmentedSixth } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindAugmentedSixth.ts";
import { behindCutAtEarlierBeat } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindCutAtEarlierBeat.ts";
import { behindDominantSeventh } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindDominantSeventh.ts";
import { behindEarlierBeat } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindEarlierBeat.ts";
import { behindEmbellishingChord } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindEmbellishingChord.ts";
import { behindHeldBass } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindHeldBass.ts";
import { behindLoneBeat } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindLoneBeat.ts";
import { behindLoneLeadingTone } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindLoneLeadingTone.ts";
import { behindLoneLine } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindLoneLine.ts";
import { behindOldChord } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindOldChord.ts";
import { behindOneFunction } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindOneFunction.ts";
import { behindOneMember } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindOneMember.ts";
import { behindRootAndSeventh } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindRootAndSeventh.ts";
import { behindSetAside } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindSetAside.ts";
import { behindSetAsideAsManyNotes } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindSetAsideAsManyNotes.ts";
import { behindSeventhFromTriad } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindSeventhFromTriad.ts";
import { behindThroughLeap } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindThroughLeap.ts";
import { behindTriadBeforeSeventh } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindTriadBeforeSeventh.ts";
import { behindWithoutDissonance } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindWithoutDissonance.ts";
import {
  type BehindRule,
  chordsBehind,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import { rivalsFinder } from "#state/harmonicAnalysis/engine/layers/chordsBehind/setAsideRivals.ts";
import { pendingWithinReach } from "#state/harmonicAnalysis/engine/layers/embellishments/decoration.ts";
import {
  openedEmbellishments,
  openedHeldOver,
  type Resolution,
  resolvedEmbellishments,
  settled,
  type Toleration,
} from "#state/harmonicAnalysis/engine/layers/embellishments/embellishmentHypotheses.ts";
import { derivedFigures } from "#state/harmonicAnalysis/engine/layers/embellishments/figureHypotheses.ts";
import {
  firstRestrikeFinder,
  pedalNotesFinder,
  pedalRestrikeFinder,
  pedalsHeard,
} from "#state/harmonicAnalysis/engine/layers/embellishments/pedalHypotheses.ts";
import {
  type KeyLayerState,
  newKeyLayer,
  steppedKeyLayer,
} from "#state/harmonicAnalysis/engine/layers/keys/keyLayer.ts";
import {
  type KeyStanding,
  keyStandingOf,
  keysByStatus,
} from "#state/harmonicAnalysis/engine/layers/keys/keyStanding.ts";
import { derivedModulations } from "#state/harmonicAnalysis/engine/layers/keys/modulationHypotheses.ts";
import { derivedModulationTechniques } from "#state/harmonicAnalysis/engine/layers/keys/modulationTechniqueHypotheses.ts";
import { derivedTonicizations } from "#state/harmonicAnalysis/engine/layers/keys/tonicizationHypotheses.ts";
import { derivedCadentialSixFours } from "#state/harmonicAnalysis/engine/layers/numerals/cadentialSixFourHypotheses.ts";
import { derivedChromaticChords } from "#state/harmonicAnalysis/engine/layers/numerals/chromaticChordHypotheses.ts";
import { derivedEmbellishingChords } from "#state/harmonicAnalysis/engine/layers/numerals/embellishingChordHypotheses.ts";
import { derivedNumerals } from "#state/harmonicAnalysis/engine/layers/numerals/numeralHypotheses.ts";
import { derivedPassingChords } from "#state/harmonicAnalysis/engine/layers/numerals/passingChordHypotheses.ts";
import { derivedProgressions } from "#state/harmonicAnalysis/engine/layers/numerals/progressionHypotheses.ts";
import { derivedSequences } from "#state/harmonicAnalysis/engine/layers/numerals/sequenceHypotheses.ts";
import { derivedSuccessions } from "#state/harmonicAnalysis/engine/layers/numerals/successionHypotheses.ts";
import { derivedPhraseGroups } from "#state/harmonicAnalysis/engine/layers/phrases/phraseGroupHypotheses.ts";
import {
  derivedCadencedGroups,
  derivedPhrases,
} from "#state/harmonicAnalysis/engine/layers/phrases/phraseHypotheses.ts";
import { derivedPhraseLayouts } from "#state/harmonicAnalysis/engine/layers/phrases/phraseLayoutHypotheses.ts";
import { derivedPhrasePairs } from "#state/harmonicAnalysis/engine/layers/phrases/phrasePairHypotheses.ts";
import {
  type Heard,
  hasStopped,
  heardUpTo,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type {
  Observations,
  ObservedNote,
} from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  endedBeforeFinder,
  hindsightStart,
  isSettledSpan,
  likelihoodsKept,
  settledFinder,
  settlingEndOf,
} from "#state/harmonicAnalysis/engine/ranking/hindsight.ts";
import { likelihoodsAmong } from "#state/harmonicAnalysis/engine/ranking/likelihood.ts";
import { likelihoodChanges } from "#state/harmonicAnalysis/engine/ranking/likelihoodChanges.ts";
import { likelihoodsCarried } from "#state/harmonicAnalysis/engine/ranking/likelihoodsCarried.ts";
import {
  isOutranked,
  type RankedKind,
  type RankingStart,
  rankLayer,
} from "#state/harmonicAnalysis/engine/ranking/ranking.ts";
import {
  rankedFinding,
  rankedFindings,
} from "#state/harmonicAnalysis/engine/ranking/rankingFindings.ts";
import {
  reconsideredAtCadence,
  reconsideredByNotes,
  reconsideredByOpening,
  reconsideredGroupsAtCadence,
} from "#state/harmonicAnalysis/engine/ranking/reevaluation.ts";
import {
  BuilderLog,
  type Changes,
  joined,
  Revision,
  type Unseen,
} from "#state/harmonicAnalysis/engine/revision.ts";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";

/**
 * What the engine holds after an event: every hypothesis so far, by id, and what the event changed.
 * The maps of the snapshots of one passage are views of one record kept event by event, so that a snapshot holds no copy of what came before.
 */
export type Snapshot = Readonly<{
  heard: Heard;
  hypotheses: ReadonlyMap<string, Hypothesis>;
  changes: readonly Change[];
  /** How the hypotheses of each ranked layer rank after the event. */
  rankings: Rankings;
  /** How likely each live hypothesis is next to its rivals after the event, by id, from 0 to 1. */
  likelihoods: ReadonlyMap<string, number>;
  /** Everything the hypotheses have led a listener to expect so far, by id, with what the music did with each. */
  expectations: Expectations;
  /** How late each note may be answered, as the expectations after the event were worked out with. */
  reaches: Reaches;
}>;

/** What the engine keeps from one event to the next besides the hypotheses: what each builder has yet to work from, the key layer, and the best paths of keys, phrases and cadenced groups. */
export type Memory = Readonly<{
  unseen: Unseen;
  keyLayer: KeyLayerState;
  bestKeyIds: ReadonlySet<string>;
  bestPhraseIds: ReadonlySet<string>;
  bestGroupIds: ReadonlySet<string>;
  /** Where each ranked layer's paths are weighed from at the next event. */
  rankingStarts: RankingStarts;
  /** How the keys ranked after the event. */
  keyRanking: Ranking | undefined;
  /** The best path of chords after the event, which the key layer reads at the next (see `keyHeldDominantChords.ts` and `keyOpening.ts`). */
  chordPath: readonly Segment[];
  /** How late each note that waits for its resolution may be answered, as heard by the event. */
  reaches: Reaches;
  /** What the rules offering chords behind others offered at the event, and what they read there (see `askedOffers.ts`). */
  offersBehind: AskedOffers | undefined;
}>;

/** Where each ranked layer's paths are weighed from: the chords' and the basses' are one joint path (see `chordBassRanking.ts`). */
type RankingStarts = Readonly<
  Partial<Record<Exclude<RankedKind, "Chord" | "Bass">, RankingStart>> & {
    Chord?: JointStart;
  }
>;

export type Rankings = Readonly<Partial<Record<RankedKind, Ranking>>>;

type KeyShortfallAt = (id: string, event: number) => number;

/** The engine's snapshot after each event of the passage, in order, and after the end of the passage, once the music has stopped. */
export function analyse(observations: Observations): readonly Snapshot[] {
  return [...snapshotsOf(observations)];
}

/** The engine's snapshots one event at a time, so that a long passage can be analysed in turns between other work. */
export function* snapshotsOf(
  observations: Observations,
): Generator<Snapshot, void, undefined> {
  let hypotheses: ReadonlyMap<string, Hypothesis> = new Map();
  let keyHeard: string | undefined;
  let memory: Memory = {
    unseen: new Map(),
    keyLayer: newKeyLayer(),
    bestKeyIds: new Set(),
    bestPhraseIds: new Set(),
    bestGroupIds: new Set(),
    rankingStarts: {},
    keyRanking: undefined,
    chordPath: [],
    reaches: noReaches(),
    offersBehind: undefined,
  };
  let likelihoodsBefore: ReadonlyMap<string, number> = new Map();
  const expectations = new ExpectationBook(RAISERS);
  const settledLikelihoods = new Map<string, number>();
  const record = {
    hypotheses: new VersionedMap<Hypothesis>(),
    likelihoods: new VersionedMap<number>(),
    expectations: new VersionedMap<Expectation>(),
  };
  // After the last event comes the end of the passage, where the music has stopped (see `heard.ts`).
  const end = observations.events.length;
  for (let eventIndex = 0; eventIndex <= end && end > 0; eventIndex++) {
    const heard = heardUpTo(observations, eventIndex);
    const revision = revised(heard, hypotheses, keyHeard, memory);
    const { rankings } = revision;
    const ranked = Object.values(rankings);
    const likelihoods = likelihoodsAmong(
      revision.hypotheses,
      rankings,
      revision.keyShortfallAt,
      new MapWithFallback(
        likelihoodsKept(
          likelihoodsBefore,
          revision.hypotheses,
          endedBeforeFinder(revision.hypotheses, hindsightStart(heard)),
        ),
        settledLikelihoods,
      ),
    );
    const hypothesisChanges = revision.hypotheses.changesSince(0);
    const settling = settledAfter(revision.hypotheses, hindsightStart(heard));
    const expectationUpdates = expectations.withLapses(
      expectations.advance(
        heard,
        revision.hypotheses,
        memory.reaches,
        hypothesisChanges,
      ),
      settling,
      revision.hypotheses,
      heard,
    );
    const changes = [
      ...changesBetween(hypotheses, revision.hypotheses, eventIndex),
      ...likelihoodChanges(
        revision.hypotheses,
        ranked,
        likelihoodsBefore,
        likelihoods,
        (hypothesis, risen) =>
          rankedFinding(
            heard,
            revision.hypotheses,
            rankings,
            hypothesis,
            risen,
          ),
      ),
      ...expectationChanges(expectationUpdates, eventIndex),
    ];
    const { reaches } = memory;
    keyHeard = rankings.Key?.best.at(-1)?.id;
    record.hypotheses.recordMap(
      eventIndex,
      revision.hypotheses,
      hypothesisChanges.keys(),
    );
    record.likelihoods.recordMap(eventIndex, likelihoods, [
      ...likelihoods.keys(),
      ...[...likelihoodsBefore.keys()].filter((id) => !likelihoods.has(id)),
    ]);
    record.expectations.record(
      eventIndex,
      expectationUpdates.map(({ after }) => [after.id, after]),
    );
    revision.hypotheses.settle(settling, (each) =>
      settlingEndOf(each, revision.hypotheses),
    );
    for (const id of settling) {
      const likelihood = likelihoods.get(id);
      if (likelihood !== undefined) settledLikelihoods.set(id, likelihood);
    }
    hypotheses = revision.hypotheses;
    memory = revision.memory;
    likelihoodsBefore = likelihoodsCarried(likelihoods, (id) =>
      revision.hypotheses.isListed(id),
    );
    expectations.settle(settling, revision.hypotheses);
    yield {
      heard,
      hypotheses: record.hypotheses.asOf(eventIndex),
      changes,
      rankings,
      likelihoods: record.likelihoods.asOf(eventIndex),
      expectations: record.expectations.asOf(eventIndex),
      reaches,
    };
  }
}

/**
 * The ids of the listed hypotheses that are settled once the event is heard, which later events no longer work through.
 * Their likelihoods stay as they stood, and so do the expectations they raised, with any still waiting for an answer lapsed.
 * Whatever a listed hypothesis rests on stays listed, since the builders read it when they work that one out again:
 * a cadence, for one, stays listed while a phrase ending with it does.
 */
function settledAfter(
  hypotheses: Revision,
  horizon: number,
): ReadonlySet<string> {
  const isSettled = settledFinder(hypotheses, horizon);
  const settling = new Set<string>();
  for (const [id, hypothesis] of hypotheses)
    if (isSettledSpan(hypothesis, hypotheses, horizon) && isSettled(id))
      settling.add(id);
  const isHeldByListed = (id: string) =>
    hypotheses
      .dependentsOf(id)
      .some(
        (each) =>
          !settling.has(each) && Map.prototype.has.call(hypotheses, each),
      );
  // A hypothesis kept listed holds what it rests on in turn.
  const kept = [...settling].filter(isHeldByListed);
  for (let id = kept.pop(); id !== undefined; id = kept.pop()) {
    if (!settling.delete(id)) continue;
    for (const ground of hypotheses.get(id)?.restsOn ?? [])
      if (settling.has(ground)) kept.push(ground);
  }
  return settling;
}

/**
 * The hypotheses after the latest event heard, from those before it, the key the best path heard at the event before,
 * and what the builders of derived layers have yet to work from.
 */
export function revised(
  heard: Heard,
  before: ReadonlyMap<string, Hypothesis>,
  keyHeard: string | undefined,
  memory: Memory,
): Readonly<{
  hypotheses: Revision;
  rankings: Rankings;
  /** How far the best path that hears a key at an event falls behind the best path of keys. */
  keyShortfallAt: KeyShortfallAt;
  memory: Memory;
}> {
  const found = new Revision(before);
  const log = new BuilderLog(found, memory.unseen);
  const rankings: Partial<Record<RankedKind, Ranking>> = {};
  const horizon = hindsightStart(heard);
  const isSettled = settledFinder(before, horizon);
  const rankingStarts: {
    -readonly [kind in keyof RankingStarts]: RankingStarts[kind];
  } = {};
  // A hypothesis outranked stays unlikely, even where the hypotheses it was built from would give it again, until one of its conditions for reevaluation is met.
  // One unlikely only through what it rests on comes back wherever its layer finds it again. A settled hypothesis stays as it is.
  const add = (hypotheses: Iterable<Hypothesis>) => {
    for (const hypothesis of hypotheses) {
      const known = found.get(hypothesis.id);
      if (isSettled(hypothesis.id)) continue;
      if (known === undefined || !isOutranked(known))
        found.set(hypothesis.id, hypothesis);
    }
  };
  const keys = steppedKeyLayer(
    heard,
    before,
    memory.keyLayer,
    memory.chordPath,
  );
  add(keys.hypotheses);
  // Until the keys are ranked at this event, what is built on a key reads its status.
  let keyStanding = keysByStatus;
  let keyRankingBefore = memory.keyRanking;
  const derive: Derive = (name, build) => {
    add(build(withoutSettled(log.take(name), isSettled), keyStanding));
    log.seeOwn(name);
  };
  // A reading of the bass stays a choice for the chords that open over it until the joint ranking of chords and the bass sets it aside.
  const isBassLikelyAt = (id: string, _event: number) => {
    const bass = found.get(id);
    return bass !== undefined && isLive(bass);
  };
  let keyShortfallAt: KeyShortfallAt = () => 0;
  // Where the music stops, no note is heard that the chords and the bass have not been weighed on, so they are weighed as at the last event, as the keys are.
  const notesHeard = hasStopped(heard)
    ? heardUpTo(heard.observations, heard.eventIndex - 1)
    : heard;
  let chordTiesBehind: ReadonlySet<string> = new Set();
  const rankChordsWithBass = () => {
    const ranked = rankChordsAndBasses(notesHeard, found, before, {
      start: memory.rankingStarts.Chord,
      horizon,
      keyPath: keys.ranking.best,
    });
    rankings.Chord = ranked.rankings.Chord;
    rankings.Bass = ranked.rankings.Bass;
    rankingStarts.Chord = ranked.startAfter;
    chordTiesBehind = ranked.tiedBehind;
    add(
      ranked.unlikely.map((each) => ({
        ...each,
        reasons: [...each.reasons, ...toldBy(heard, found, rankings, each)],
      })),
    );
    add(
      pedalsHeard(
        heard,
        found,
        { ...ranked.rankings, Key: keys.ranking },
        horizon,
      ),
    );
    const pedalNotesAbove = pedalNotesFinder(found.ofKind("Pedal"));
    for (const [id, stretches] of ranked.bassesUnderChords) {
      const chord = found.get(id);
      if (chord?.kind !== "Chord" || !isLive(chord)) continue;
      const pedalNoteIds = pedalNotesAbove(chord);
      const after = ranked.chordsAfter.get(id);
      const next = after === undefined ? undefined : found.get(after.chordId);
      const basses = bassesUnder(
        heard,
        chord.chord,
        withBassesBefore(chord, stretches),
        after?.noteId !== undefined &&
          next?.kind === "Chord" &&
          resolvesSixFour(chord.chord, next.chord)
          ? { from: after.from, noteId: after.noteId }
          : undefined,
      );
      const named = withBassesUnder(heard, chord, basses, pedalNoteIds);
      if (!equals(basses, chord.basses) || named.claim !== chord.claim)
        found.set(id, named);
    }
    derive("support", (changes, standing) =>
      withoutSupport(found, changes, standing.supports),
    );
  };
  const rank = (kind: GroupingKind) => {
    const ranked = rankLayer(heard, found, before, kind, {
      start: memory.rankingStarts[kind],
      horizon,
    });
    rankings[kind] = ranked.ranking;
    rankingStarts[kind] = ranked.startAfter;
    add(
      ranked.unlikely.map((each) => ({
        ...each,
        reasons: [...each.reasons, ...toldBy(heard, found, rankings, each)],
      })),
    );
    if (kind === "CadencedGroup")
      add(
        cadencesLabelledByPhrases(
          found,
          [rankings.Phrase, rankings.CadencedGroup].flatMap(
            (each) => each ?? [],
          ),
        ),
      );
    derive("support", (changes, standing) =>
      withoutSupport(found, changes, standing.supports),
    );
  };
  const applyKeyRanking = () => {
    rankings.Key = keys.ranking;
    keyShortfallAt = (id, event) => {
      const key = found.get(id);
      return key?.kind === "Key" ? keys.shortfallAt(key.key, event) : Infinity;
    };
    keyStanding = keyStandingOf(keyRankingBefore, keys.ranking, found);
    keyRankingBefore = keys.ranking;
    // A dependant of a key whose standing moved is weighed again where it begins.
    derive("support", (changes, standing) =>
      withoutSupport(found, joined(changes, standing.moved), standing.supports),
    );
  };
  const reconsidered = reconsideredByNotes(
    heard,
    before,
    memory.reaches,
  ).filter((each) => !isSettled(each.id));
  for (const hypothesis of reconsidered) found.set(hypothesis.id, hypothesis);
  const tolerations: Toleration[] = [];
  const resolutions: Resolution[] = [];
  const tolerate = (chordId: string, judged: Judgement) => {
    for (const pending of judged.tolerated)
      tolerations.push({ pending, chordId });
    for (const each of judged.resolved) resolutions.push({ ...each, chordId });
  };
  const inReach = (chord: ChordHypothesis) =>
    withPendingInReach(chord, memory.reaches, heard.eventIndex);
  const isRestrike = pedalRestrikeFinder(heard, found.ofKind("Pedal"));
  const likeliestKey = found.get(keyHeard ?? "");
  const isFirstRestrike = firstRestrikeFinder(
    heard,
    found.ofKind("Chord").filter((each) => !isOfferedBehind(each)),
    {
      likeliest: likeliestKey?.kind === "Key" ? likeliestKey.key : undefined,
      kept: found
        .ofKind("Key")
        .flatMap((each) =>
          each.kind === "Key" && covers(each, heard.eventIndex)
            ? [each.key]
            : [],
        ),
    },
  );
  const isPedalRestrikeUnder =
    (chord: ChordHypothesis) => (note: ObservedNote) =>
      isRestrike(note) || isFirstRestrike(note, chord.start);
  // A chord offered behind another follows its leader, so the judge leaves it out (see `chordsBehind.ts`).
  for (const hypothesis of [...found.values()])
    if (isOfferedBehind(hypothesis)) continue;
    else if (hypothesis.kind === "Chord" && isUnlikelyAndSounding(hypothesis))
      found.set(
        hypothesis.id,
        followedUnlikely(
          heard,
          inReach(hypothesis),
          isPedalRestrikeUnder(hypothesis),
        ),
      );
    else if (!isLive(hypothesis)) continue;
    else if (hypothesis.kind === "Chord") {
      const judged = judgeEvent(
        heard,
        inReach(hypothesis),
        heard.eventIndex,
        isPedalRestrikeUnder(hypothesis),
      );
      found.set(hypothesis.id, withoutRepeatedEnding(found, judged.hypothesis));
      tolerate(hypothesis.id, judged);
    } else if (hypothesis.kind === "Embellishment")
      found.set(hypothesis.id, settled(heard, hypothesis, memory.reaches));
  for (const hypothesis of revisedBasses(heard, found))
    found.set(hypothesis.id, hypothesis);
  const { opened, heldBack } = openedChords(
    heard,
    found,
    before,
    isBassLikelyAt,
    keyHeard,
    memory.chordPath,
  );
  const openChords = (judgements: readonly Judgement[]) => {
    for (const judged of judgements) {
      found.set(judged.hypothesis.id, judged.hypothesis);
      tolerate(judged.hypothesis.id, judged);
    }
    // Notes held over a chord's newly arrived bass that resolve as it opens are its confirmed decorations before it is weighed.
    add(
      resolvedEmbellishments(
        heard,
        judgements.flatMap((judged) =>
          judged.resolved
            .filter(({ pending }) => pending.isSuspendedOverBass)
            .map((each) => ({ ...each, chordId: judged.hypothesis.id })),
        ),
        found,
        memory.reaches,
      ),
    );
    for (const hypothesis of absorbedChords(
      heard,
      found.ofKind("Chord").filter((each) => !isOfferedBehind(each)),
    ))
      found.set(hypothesis.id, hypothesis);
    const hypotheses = judgements.map((each) => each.hypothesis);
    add(boundedRivals(heard, found, hypotheses));
    const followed = reconsideredByOpening(found, hypotheses).filter(
      (each) => !isSettled(each.id),
    );
    for (const hypothesis of followed) found.set(hypothesis.id, hypothesis);
    add(withPredecessors(found, hypotheses));
    return followed;
  };
  const followed = [...openChords(opened)];
  rankChordsWithBass();
  const isKept = (id: string) => {
    const hypothesis = found.get(id);
    return hypothesis !== undefined && isLive(hypothesis);
  };
  // A chord that only repeats part of another stands once the ranking keeps none of the chords it repeats; the ranking weighs it from the next event.
  const released = heldBack
    .filter(({ repeatedIds }) => !repeatedIds.some(isKept))
    .map((each) => each.judged);
  if (released.length > 0) followed.push(...openChords(released));
  const offersBehind = offerChordsBehind(heard, found, rankings, keyHeard, {
    isSettled,
    tiedBehind: chordTiesBehind,
    asked: memory.offersBehind,
  });
  // A chord the best path takes, just offered from an earlier beat, opens there as a chord of its own as well; the ranking weighs it from the next event.
  const fromEarlierBeats = openedFromEarlierBeats(
    heard,
    found,
    isBassLikelyAt,
    {
      keyHeard,
      chordPath: rankings.Chord?.best ?? [],
      beginnings: newlyOfferedFromEarlierBeats(
        found,
        before,
        rankings.Chord?.best ?? [],
      ),
    },
  );
  if (fromEarlierBeats.length > 0)
    followed.push(...openChords(fromEarlierBeats));
  // A harmony a lone line implies, offered behind another chord, opens as a chord of its own as well once its span has ended; the ranking weighs it from the next event.
  const fromLoneLines = openedFromLoneLines(heard, found, isBassLikelyAt, {
    keyHeard,
    chordPath: rankings.Chord?.best ?? [],
    implied: endedFromLoneLines(found, before),
  });
  if (fromLoneLines.length > 0) followed.push(...openChords(fromLoneLines));
  const chords = [
    ...opened,
    ...released,
    ...fromEarlierBeats,
    ...fromLoneLines,
  ];
  const openedChordsKept = chords
    .map((each) => each.hypothesis)
    .filter((each) => isKept(each.id));
  add(
    openedEmbellishments(
      heard,
      tolerations.filter((each) => isKept(each.chordId)),
      found,
      memory.reaches,
    ),
  );
  add(
    resolvedEmbellishments(
      heard,
      resolutions.filter((each) => isKept(each.chordId)),
      found,
      memory.reaches,
    ),
  );
  add(openedHeldOver(heard, openedChordsKept, found, memory.reaches));
  let keysHeard = memory.bestKeyIds;
  const built = () => {
    applyKeyRanking();
    const { bestKeyIds } = keyStanding;
    derive("numerals", (changes, standing) =>
      derivedNumerals(
        found,
        withKeysJoiningOrLeaving(changes, keysHeard, bestKeyIds, found),
        heard.eventIndex,
        standing,
      ),
    );
    keysHeard = bestKeyIds;
    derive("modulations", () =>
      derivedModulations(
        found,
        keys.ranking,
        rankings.Chord?.best ?? [],
        keys.windowStart,
      ),
    );
    buildOnNumerals(
      heard,
      found,
      { Phrase: memory.bestPhraseIds, CadencedGroup: memory.bestGroupIds },
      { derive, rank },
    );
  };
  built();
  // What a cadence ending a phrase bears on is ranked again with everything else, and what rests on it is built again from it.
  const atCadence = [
    ...reconsideredAtCadence(
      found,
      before,
      rankings.Phrase?.best ?? [],
      horizon,
    ),
    ...reconsideredGroupsAtCadence(
      found,
      before,
      rankings.CadencedGroup?.best ?? [],
      horizon,
    ),
  ].filter((each) => !isSettled(each.id));
  for (const hypothesis of atCadence) found.set(hypothesis.id, hypothesis);
  if (atCadence.length > 0) {
    add(
      cadencesLabelledByPhrases(
        found,
        [rankings.Phrase, rankings.CadencedGroup].flatMap((each) => each ?? []),
      ),
    );
    built();
  }
  add(heldChords(heard, found, rankings, horizon));
  for (const hypothesis of [...reconsidered, ...followed, ...atCadence])
    keepAsBefore(found, before, hypothesis.id);
  // Whatever else this event did to a settled hypothesis is undone.
  for (const id of found.changesSince(0).keys())
    if (isSettled(id)) found.set(id, before.get(id) as Hypothesis);
  return {
    hypotheses: found,
    rankings,
    keyShortfallAt,
    memory: {
      unseen: log.unseenAfter(BUILDERS),
      keyLayer: keys.state,
      bestKeyIds: keysHeard,
      bestPhraseIds: new Set(
        (rankings.Phrase?.best ?? []).map((each) => each.id),
      ),
      bestGroupIds: new Set(
        (rankings.CadencedGroup?.best ?? []).map((each) => each.id),
      ),
      rankingStarts,
      keyRanking: rankings.Key,
      chordPath: rankings.Chord?.best ?? [],
      reaches: reachesAfter(
        memory.reaches,
        heard,
        harmoniesOf(rankings.Chord?.best ?? [], found),
      ),
      offersBehind,
    },
  };
}

/** The chords offered behind others by the rules that offer them. */
const BEHIND_RULES: readonly BehindRule[] = [
  behindOneFunction,
  behindEarlierBeat,
  behindLoneBeat,
  behindOldChord,
  behindThroughLeap,
  behindWithoutDissonance,
  behindTriadBeforeSeventh,
  behindDominantSeventh,
  behindArpeggiatedSeventh,
  behindSeventhFromTriad,
  behindLoneLine,
  behindLoneLeadingTone,
  behindEmbellishingChord,
  behindOneMember,
  behindRootAndSeventh,
  behindAugmentedSixth,
  behindArpeggiatedAugmentedSixth,
];

/**
 * Brings the chords offered behind others up to date with their leaders, once the chords are ranked,
 * lists those that stand among the chord ranking's alternatives, and gives what the rules offered, for the next event. The rules read the key heard likeliest after the event before, as the opener does,
 * and a chord the ranking has set aside is read as the ranking leaves it at this event.
 */
/**
 * The chords and starts that the lone-line rule offers, whose span ended at this event: by then the notes that follow the lone beat have been heard,
 * so the chord the best path takes at the beat is the one those notes place there.
 */
function endedFromLoneLines(
  found: Revision,
  before: ReadonlyMap<string, Hypothesis>,
): readonly Readonly<{ chord: Chord; start: number; end: number }>[] {
  return found.ofKind("Chord").flatMap((each) => {
    const earlier = before.get(each.id);
    return each.kind === "Chord" &&
      each.end !== undefined &&
      (earlier === undefined || earlier.end === undefined) &&
      (each.behind?.reasons ?? []).some(
        (reason) => reason.rule === behindLoneLine.name,
      )
      ? [{ chord: each.chord, start: each.start, end: each.end }]
      : [];
  });
}

function offerChordsBehind(
  heard: Heard,
  found: Revision,
  rankings: Partial<Record<RankedKind, Ranking>>,
  keyHeard: string | undefined,
  {
    isSettled,
    tiedBehind,
    asked,
  }: Readonly<{
    isSettled: (id: string) => boolean;
    tiedBehind: ReadonlySet<string>;
    asked: AskedOffers | undefined;
  }>,
): AskedOffers | undefined {
  const ranking = rankings.Chord;
  if (ranking === undefined) return undefined;
  const key = found.get(keyHeard ?? "");
  const rivalsOf = rivalsFinder(found);
  const offered = chordsBehind(
    heard,
    found,
    ranking,
    key?.kind === "Key" ? key.key : undefined,
    [
      ...BEHIND_RULES,
      behindSetAside(found, rivalsOf),
      behindSetAsideAsManyNotes(found, rivalsOf),
      behindHeldBass(found, rivalsOf),
      behindCutAtEarlierBeat(found),
    ],
    isSettled,
    tiedBehind,
    asked,
  );
  for (const chord of offered.chords) found.set(chord.id, chord);
  rankings.Chord = offered.ranking;
  return offered.asked;
}

/** The chords and starts that the rule of the earlier beginning offers at this event behind a chord on the best path given, and did not offer behind it at the event before, with where that chord opened. */
function newlyOfferedFromEarlierBeats(
  found: Revision,
  before: ReadonlyMap<string, Hypothesis>,
  path: readonly Segment[],
): readonly Readonly<{ chord: Chord; start: number; opening: number }>[] {
  const onPath = new Set(path.map((each) => each.id));
  const leadersOf = (hypothesis: Hypothesis | undefined) =>
    hypothesis?.kind === "Chord"
      ? (hypothesis.behind?.reasons ?? []).flatMap((each) =>
          each.rule === behindEarlierBeat.name ? [each.leaderId] : [],
        )
      : [];
  return found.ofKind("Chord").flatMap((each) => {
    if (each.kind !== "Chord" || !isLive(each)) return [];
    const known = new Set(leadersOf(before.get(each.id)));
    const leader = leadersOf(each)
      .filter((id) => onPath.has(id) && !known.has(id))
      .map((id) => found.get(id))
      .find((hypothesis) => hypothesis?.kind === "Chord");
    return leader === undefined
      ? []
      : [{ chord: each.chord, start: each.start, opening: leader.start }];
  });
}

/**
 * The bass the joint path holds under a chord, after the bass the chord was last heard over before the stretch the path takes in:
 * a chord that began before the music the ranking still weighs keeps the bass it was heard over there.
 */
function withBassesBefore(
  chord: ChordHypothesis,
  stretches: readonly BassStretch[],
): readonly BassStretch[] {
  const from = stretches[0]?.from ?? chord.start;
  return from <= chord.start
    ? stretches
    : [...chord.basses.filter((each) => each.from < from), ...stretches];
}

/** The chord without the notes pending over it whose reach has passed: they lapse. */
function withPendingInReach(
  chord: ChordHypothesis,
  reaches: Reaches,
  event: number,
): ChordHypothesis {
  if (chord.pending.length === 0) return chord;
  const pending = pendingWithinReach(
    chord.pending,
    (noteId) => reachOf(reaches, noteId),
    event,
  );
  return pending === chord.pending ? chord : { ...chord, pending };
}

/** The note or chord of the latest event that told against a hypothesis as it became unlikely, where one did. */
function toldBy(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  rankings: Rankings,
  hypothesis: Hypothesis,
): readonly Reason[] {
  const told = rankedFinding(heard, hypotheses, rankings, hypothesis, false);
  return told.condition === rankedFindings.fallen ? [] : [told];
}

/** The changes without those of settled hypotheses, which the builders of derived layers no longer work from. */
function withoutSettled(
  changes: Changes,
  isSettled: (id: string) => boolean,
): Changes {
  return new Map([...changes].filter(([id]) => !isSettled(id)));
}

/** The changes, with the keys that joined or left the best path of keys counted among them. */
function withKeysJoiningOrLeaving(
  changes: Changes,
  before: ReadonlySet<string>,
  after: ReadonlySet<string>,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): Changes {
  const moved = [...before, ...after].filter(
    (id) => before.has(id) !== after.has(id) && !changes.has(id),
  );
  return joined(changes, new Map(moved.map((id) => [id, hypotheses.get(id)])));
}

/**
 * Whether the chord is unlikely and its span has not ended, whether rivals outranked it or what it rests on became unlikely.
 * An unlikely hypothesis is kept up to date so that it can be weighed again as it stands, so such a chord goes on being followed.
 */
function isUnlikelyAndSounding(chord: ChordHypothesis): boolean {
  return chord.end === undefined && chord.status === "Unlikely";
}

/**
 * An unlikely chord still sounding, with its span kept up to date by the notes just heard.
 * It stays unlikely meanwhile, and nothing opens from it.
 */
function followedUnlikely(
  heard: Heard,
  chord: ChordHypothesis,
  isPedalRestrike: (note: ObservedNote) => boolean,
): ChordHypothesis {
  const { hypothesis } = judgeEvent(
    heard,
    { ...chord, status: "Open" },
    heard.eventIndex,
    isPedalRestrike,
  );
  return hypothesis.status === "Closed"
    ? hypothesis
    : { ...hypothesis, status: "Unlikely", reasons: chord.reasons };
}

/**
 * An unlikely hypothesis weighed again and still unlikely stays as it was last weighed, unless it went on being heard, as an open chord does.
 * One that became unlikely only at this event was last weighed now, and stays as it is.
 */
function keepAsBefore(
  found: Map<string, Hypothesis>,
  before: ReadonlyMap<string, Hypothesis>,
  id: string,
): void {
  const now = found.get(id);
  const earlier = before.get(id);
  if (now === undefined || earlier === undefined) return;
  if (!isOutranked(now) || !isOutranked(earlier)) return;
  const isHeard = earlier.kind === "Chord" && earlier.end === undefined;
  if (!isHeard) found.set(id, earlier);
}

/** Adds the hypotheses a builder of a derived layer gives from what changed since it last ran, and from how the keys stand. */
type Derive = (
  name: (typeof BUILDERS)[number],
  build: (changes: Changes, standing: KeyStanding) => Iterable<Hypothesis>,
) => void;

/** The builders of derived layers, each of which keeps track of what it has worked from. */
export const BUILDERS = [
  "numerals",
  "cadences",
  "modulations",
  "embellishingChords",
  "passingChords",
  "cadentialSixFours",
  "chromaticChords",
  "tonicizations",
  "sequences",
  "progressions",
  "successions",
  "figures",
  "modulationTechniques",
  "phrases",
  "cadencedGroups",
  "phrasePairs",
  "phraseLayouts",
  "phraseGroups",
  "support",
] as const;

/** The layers of grouping, each ranked as its own path. */
type GroupingKind = "Phrase" | "CadencedGroup";

/**
 * The layers built on Roman numerals, from cadences to phrase groups, with single phrases and then cadenced groups ranked on the way,
 * given the units of each level on the best path at the event before.
 */
function buildOnNumerals(
  heard: Heard,
  found: Revision,
  bestBefore: Readonly<Record<GroupingKind, ReadonlySet<string>>>,
  {
    derive,
    rank,
  }: Readonly<{ derive: Derive; rank: (kind: GroupingKind) => void }>,
): void {
  derive("cadences", (changes) => derivedCadences(heard, found, changes));
  derive("embellishingChords", (changes) =>
    derivedEmbellishingChords(heard, found, changes),
  );
  derive("passingChords", (changes) =>
    derivedPassingChords(heard, found, changes),
  );
  derive("cadentialSixFours", (changes) =>
    derivedCadentialSixFours(heard, found, changes),
  );
  derive("chromaticChords", (changes) =>
    derivedChromaticChords(heard, found, changes),
  );
  derive("tonicizations", (changes) =>
    derivedTonicizations(found, changes, heard.eventIndex),
  );
  derive("sequences", (changes) => derivedSequences(found, changes));
  derive("progressions", (changes) => derivedProgressions(found, changes));
  derive("successions", (changes, standing) =>
    derivedSuccessions(heard, found, changes, standing),
  );
  derive("figures", (changes) => derivedFigures(heard, found, changes));
  derive("phrases", (changes) =>
    derivedPhrases(heard, found, changes, bestBefore.Phrase),
  );
  rank("Phrase");
  derive("cadencedGroups", (changes) =>
    derivedCadencedGroups(heard, found, changes, bestBefore.CadencedGroup),
  );
  derive("support", (changes, standing) =>
    withoutSupport(found, changes, standing.supports),
  );
  rank("CadencedGroup");
  derive("modulationTechniques", (changes) =>
    derivedModulationTechniques(heard, found, changes),
  );
  derive("phrasePairs", (changes) => derivedPhrasePairs(heard, found, changes));
  derive("phraseLayouts", (changes) =>
    derivedPhraseLayouts(heard, found, changes),
  );
  derive("phraseGroups", (changes) =>
    derivedPhraseGroups(heard, found, changes),
  );
  derive("support", (changes, standing) =>
    withoutSupport(found, changes, standing.supports),
  );
}
