/**
 * Conditions for reevaluation: what brings an unlikely chord, key, or phrase back to be weighed again, so that narrowing the analysis is never for good.
 * Each condition is new evidence that bears on the hypothesis. Until one is met, an unlikely hypothesis stays as it was last weighed.
 * - A chord is weighed again when a note of its span that waits to resolve, an embellishing tone or a chordal seventh, is followed in its line
 *   within its reach (see `answerReach.ts`), since an embellishing tone is defined by how it is left (Kostka, Payne & Almén, p. 186)
 *   and a seventh tends to fall (p. 219).
 *   Meanwhile a chord still sounding keeps its span up to date, so that it is weighed again as it stands.
 * - A dominant chord is weighed again when the root of the chord it leads to is struck as it ends or while it sounds,
 *   since a dominant tends to resolve to its tonic (Burstein & Straus, p. 163).
 * - A key is weighed again when a note outside the key heard until now belongs to its scale, since a change of key shows itself through accidentals
 *   (Burstein & Straus, p. 368; Kostka, Payne & Almén, p. 299), and when a cadence confirms it (see `keyConfirmation.ts`).
 * - A phrase is weighed again when a later phrase is heard to its cadence, since whether two phrases make a period depends on how their cadences compare
 *   (Burstein & Straus, p. 482; Kostka, Payne & Almén, p. 155).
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
import { isInScale } from "#state/harmonicAnalysis/patterns/key.ts";

const SEVENTH = 3;

/**
 * The unlikely chords and keys that the notes of the latest event bear on, made likely again so that they can be weighed.
 * A note bears on a key when it lies outside the key the best path heard at the event before, which is what an accidental shows.
 * The reaches are those heard by the event before.
 */
export function reconsideredByNotes(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  keyHeard: string | undefined,
  reaches: Reaches,
): readonly Hypothesis[] {
  const settled = settledBefore(hypotheses);
  const struck = struckAt(heard, heard.eventIndex);
  const current = hypotheses.get(keyHeard ?? "");
  const foreign = struck.filter(
    (note) =>
      current?.kind === "Key" && !isInScale(current.key, note.pitchClass),
  );
  const continued = struck.flatMap((note) => previousInLine(heard, note) ?? []);
  return [...hypotheses.values()].flatMap((each): readonly Hypothesis[] => {
    if (!isOutranked(each) || isSettled(each, settled)) return [];
    if (each.kind === "Chord") {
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
    }
    if (each.kind !== "Key") return [];
    const accidentals = foreign.filter((note) =>
      isInScale(each.key, note.pitchClass),
    );
    return accidentals.length === 0
      ? []
      : [
          likelyAgain(
            each,
            reevaluationConditions.keyAccidental,
            accidentals.map((note) => note.id),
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
 * the changes of key it confirms, whether likely or not, and the unlikely phrases before it whose goal lies within the hindsight, which starts at `horizon`.
 * A phrase whose goal lies before it can no longer be weighed.
 */
export function reconsideredAtCadence(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  before: ReadonlyMap<string, Hypothesis>,
  bestPhrases: readonly Segment[],
  horizon: number,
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
    if (each.pattern !== phrase || each.goal < horizon) return [];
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

/** A change of key not yet confirmed that one of the phrases confirms, marked confirmed, and made likely again if it was not. */
function confirmed(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  phrases: readonly PhraseHypothesis[],
  key: KeyHypothesis,
): readonly KeyHypothesis[] {
  const isCandidate =
    key.start > 0 &&
    key.confirmedBy === undefined &&
    (isLive(key) || isOutranked(key));
  if (!isCandidate) return [];
  const reason = confirmationBy(hypotheses, phrases, key);
  if (reason === undefined) return [];
  return [
    {
      ...key,
      status: isLive(key) ? key.status : "Open",
      confirmedBy: reason.via,
      reasons: [reason],
    },
  ];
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
