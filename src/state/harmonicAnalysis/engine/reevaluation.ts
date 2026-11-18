/**
 * Conditions for reevaluation: what brings an unlikely chord or phrase back to be weighed again, so that narrowing the analysis is never for good.
 * Each condition is new evidence that bears on the hypothesis. Until one is met, an unlikely hypothesis stays as it was last weighed.
 * - A chord is weighed again when a note of its span that waits to resolve, an embellishing tone or a chordal seventh, is followed in its line
 *   within its reach (see `answerReach.ts`), since an embellishing tone is defined by how it is left (Kostka, Payne & Almén, p. 186)
 *   and a seventh tends to fall (p. 219).
 *   Meanwhile a chord still sounding keeps its span up to date, so that it is weighed again as it stands.
 * - A dominant chord is weighed again when the root of the chord it leads to is struck as it ends or while it sounds,
 *   since a dominant tends to resolve to its tonic (Burstein & Straus, p. 163).
 * - A phrase is weighed again when a later phrase is heard to its cadence, since whether two phrases make a period depends on how their cadences compare
 *   (Burstein & Straus, p. 482; Kostka, Payne & Almén, p. 155).
 * Keys are never unlikely: a cadence that confirms a change of key only marks the new key as confirmed (see `keyConfirmation.ts`).
 * The same conditions say when the music before is settled. A cadence confirms a key only within the phrase it ends, and only the phrase just before
 * a new one can pair with it, so nothing ending before the latest phrase heard to its cadence is weighed again.
 */

import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import {
  type Reaches,
  reachOf,
} from "#state/harmonicAnalysis/engine/answerReach.ts";
import { struckAt } from "#state/harmonicAnalysis/engine/chordJudge.ts";
import {
  type ChordHypothesis,
  type Hypothesis,
  isLive,
  type KeyHypothesis,
  type PhraseHypothesis,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { confirmationBy } from "#state/harmonicAnalysis/engine/keyConfirmation.ts";
import { isOutranked } from "#state/harmonicAnalysis/engine/ranking.ts";
import { reevaluationConditions } from "#state/harmonicAnalysis/engine/reevaluationConditions.ts";
import { dominantExpectationsOf } from "#state/harmonicAnalysis/engine/resolutionCosts.ts";
import { everyOfKind } from "#state/harmonicAnalysis/engine/revision.ts";
import {
  type Heard,
  previousInLine,
} from "#state/harmonicAnalysis/observations/heard.ts";
import { isWithinReach } from "#state/harmonicAnalysis/observations/impliedVoice.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import { phrase } from "#state/harmonicAnalysis/patterns/cadence.ts";
import { memberIndexOf } from "#state/harmonicAnalysis/patterns/chord.ts";

const SEVENTH = 3;

/**
 * The unlikely chords that the notes of the latest event bear on, made likely again so that they can be weighed.
 * The reaches are those heard by the event before.
 */
export function reconsideredByNotes(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  reaches: Reaches,
): readonly Hypothesis[] {
  const settled = settledBefore(hypotheses);
  const struck = struckAt(heard, heard.eventIndex);
  const continued = struck.flatMap((note) => previousInLine(heard, note) ?? []);
  return [...hypotheses.values()].flatMap((each): readonly Hypothesis[] => {
    if (!isOutranked(each) || isSettled(each, settled)) return [];
    if (each.kind !== "Chord") return [];
    const waiting = continued.filter(
      (note) =>
        isWithinReach(reachOf(reaches, note.id), heard.eventIndex) &&
        note.eventIndex >= each.start &&
        note.eventIndex < (each.end ?? Infinity) &&
        [undefined, SEVENTH].includes(
          memberIndexOf(each.chord, note.pitchClass),
        ),
    );
    if (waiting.length > 0)
      return [
        likelyAgain(
          each,
          reevaluationConditions.chordResolution,
          waiting.map((note) => note.id),
        ),
      ];
    const roots = resolvingRoots(heard, hypotheses, each);
    return roots.length === 0
      ? []
      : [
          likelyAgain(
            each,
            reevaluationConditions.dominantResolution,
            roots.map((note) => note.id),
          ),
        ];
  });
}

/** The notes struck at the latest event on the root of the chord that the chord, as a dominant, leads to, if it ends there or still sounds. */
function resolvingRoots(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  chord: ChordHypothesis,
): readonly ObservedNote[] {
  const event = heard.eventIndex;
  if (chord.end !== undefined && chord.end !== event) return [];
  const roots = new Set(
    dominantExpectationsOf(hypotheses, chord, event).flatMap((expectation) =>
      expectation.projected.map((goal) => pitchClassOf(goal.root)),
    ),
  );
  return struckAt(heard, event).filter((note) => roots.has(note.pitchClass));
}

/**
 * The hypotheses that a phrase on the best path, heard to its cadence at the latest event, bears on:
 * the changes of key it confirms, whether likely or not, and the unlikely phrases before it.
 */
export function reconsideredAtCadence(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  before: ReadonlyMap<string, Hypothesis>,
  bestPhrases: readonly Segment[],
): readonly Hypothesis[] {
  const ending = bestPhrases.flatMap((segment) => {
    const found = hypotheses.get(segment.id);
    const earlier = before.get(segment.id);
    const isNew = earlier === undefined || !isLive(earlier);
    return found?.kind === "Phrase" && found.pattern === phrase && isNew
      ? [found]
      : [];
  });
  if (ending.length === 0) return [];
  const settled = settledBefore(hypotheses);
  return [...hypotheses.values()].flatMap((each): readonly Hypothesis[] => {
    if (isSettled(each, settled)) return [];
    if (each.kind === "Key") return confirmed(hypotheses, ending, each);
    if (each.kind !== "Phrase" || !isOutranked(each)) return [];
    if (each.pattern !== phrase) return [];
    const isEarlier = ending.some((later) => later.goal > each.goal);
    return isEarlier
      ? [likelyAgain(each, reevaluationConditions.phrasePairing, [])]
      : [];
  });
}

/**
 * The event before which the music is settled: the earliest start among the likely phrases, settled or not, that end at the latest cadence heard.
 * Before any phrase is heard to its cadence, nothing is settled.
 */
export function settledBefore(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): number {
  const phrases = everyOfKind(hypotheses, "Phrase").filter(
    (each) => each.pattern === phrase && isLive(each),
  );
  if (phrases.length === 0) return 0;
  const latestGoal = Math.max(...phrases.map((each) => each.goal));
  return Math.min(
    ...phrases
      .filter((each) => each.goal === latestGoal)
      .map((each) => each.start),
  );
}

/** A change of key not yet confirmed that one of the phrases confirms, marked confirmed. */
function confirmed(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  phrases: readonly PhraseHypothesis[],
  key: KeyHypothesis,
): readonly KeyHypothesis[] {
  if (key.start === 0 || key.confirmedBy !== undefined || !isLive(key))
    return [];
  const reason = confirmationBy(hypotheses, phrases, key);
  return reason === undefined ? [] : [{ ...key, confirmedBy: reason.via }];
}

function isSettled(hypothesis: Hypothesis, settled: number): boolean {
  if (hypothesis.kind === "Key") return hypothesis.start < settled;
  return hypothesis.end !== undefined && hypothesis.end <= settled;
}

function likelyAgain<T extends Hypothesis>(
  hypothesis: T,
  condition: string,
  noteIds: readonly number[],
): T {
  const reason: Reason = { condition, isMet: true, noteIds };
  return {
    ...hypothesis,
    status: hypothesis.end === undefined ? "Open" : "Ended",
    reasons: [reason],
  };
}
