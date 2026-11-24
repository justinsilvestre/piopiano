/**
 * What lets a listener hear V as the goal of a half cadence rather than as the dominant of an authentic cadence still to come.
 * Caplin gives these as tendencies, neither necessary nor sufficient (*Cadence*, pp. 103–104), so V is heard as a half cadence's goal
 * where any one of them is met:
 * - it arrives on the downbeat of the fourth or eighth measure of the phrase under way, as in tight-knit themes (p. 103);
 * - the bass comes down to 5̂ from 6̂ or ♭6̂, or the chord before is an augmented sixth, or V/V or vii°/V over ♯4̂ (pp. 103–104);
 * - a pre-dominant is held through the measure before, so that V lands on a downbeat (p. 104).
 * All three are known as V arrives, so the half cadence is heard there, where Caplin places it (p. 47).
 * A cadential six-four before V counts as part of it: V arrives with the six-four.
 */

import type {
  Hypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedEvent } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { everyOfKind } from "#state/harmonicAnalysis/engine/revision.ts";
import { phraseBegun } from "#state/harmonicAnalysis/patterns/cadence.ts";
import {
  type Chord,
  spelledMembers,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  alterationOf,
  scaleDegreeOf,
} from "#state/harmonicAnalysis/patterns/scaleDegree.ts";

/** Where V arrives and what comes before it, as the cues read them. */
export type HalfCadenceGoal = Readonly<{
  goal: NumeralHypothesis;
  /** The event at which V's chord begins. */
  arrival: number;
  /** The numerals in V's key that end at the given event, with their chords. */
  endingAt: (event: number) => readonly ApproachChord[];
}>;

export type ApproachChord = Readonly<{
  numeral: NumeralHypothesis;
  chord: Chord;
  /** The event at which the numeral's chord begins. */
  start: number;
}>;

/** Whether V, arriving as given, meets at least one of Caplin's cues for a half cadence. */
export function isHalfCadenceCued(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  arrival: HalfCadenceGoal,
): boolean {
  return [arrival, ...sixFoursBefore(arrival)].some(
    (each) =>
      isInTypicalPhraseMeasure(heard, hypotheses, each.arrival) ||
      isApproachedAsHalfCadence(each) ||
      isAfterHeldPreDominant(heard, each),
  );
}

/**
 * V as it arrives through a cadential six-four just before it, which belongs to the dominant it delays (Kostka, Payne & Almén, p. 135),
 * so that the dominant arrives with the six-four and is approached by the chord before it.
 */
function sixFoursBefore(arrival: HalfCadenceGoal): readonly HalfCadenceGoal[] {
  return arrival
    .endingAt(arrival.arrival)
    .filter(
      ({ numeral }) =>
        numeral.numeral.kind === "Diatonic" &&
        numeral.numeral.degree === 1 &&
        numeral.bassMember === SIX_FOUR,
    )
    .map((sixFour) => ({ ...arrival, arrival: sixFour.start }));
}

/** The chord member in the bass of a six-four chord: its fifth. */
const SIX_FOUR = 2;

/**
 * The measures of a phrase in which a cadential V tends to be heard as ultimate, especially on their downbeats (Caplin, p. 103).
 * Only the downbeat counts: a V later in such a measure, with the tonic on the next downbeat, is where Caplin places
 * the penultimate dominant of an authentic cadence, shifted back so that the tonic arrives on the downbeat (p. 104).
 */
const HALF_CADENCE_MEASURES = [4, 8];

/** Positions in a measure closer than this are the same position, in whole notes. */
const TOLERANCE = 1 / 1024;

/** Whether the event is the downbeat of the fourth or eighth measure of a phrase under way, counted from its first downbeat. */
function isInTypicalPhraseMeasure(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  event: number,
): boolean {
  const arrival = heard.events[event];
  if (arrival === undefined || !isDownbeat(arrival)) return false;
  return everyOfKind(hypotheses, "Phrase").some(
    (each) =>
      each.pattern === phraseBegun &&
      isLive(each) &&
      each.start < event &&
      HALF_CADENCE_MEASURES.includes(
        measuresFromFirstDownbeat(heard, each.start, arrival),
      ),
  );
}

/**
 * The measure the event falls in, counted as heard from the first downbeat at or after the phrase's start:
 * notes before that downbeat are an upbeat, which belongs to the phrase but adds no measure.
 */
function measuresFromFirstDownbeat(
  heard: Heard,
  start: number,
  event: ObservedEvent,
): number {
  const first = heard.events[start];
  if (first === undefined) return 0;
  const counted = event.heardMeasure - first.heardMeasure + 1;
  return isUpbeat(heard, first) ? counted - 1 : counted;
}

/** Whether an event comes after its measure's downbeat, or in an opening measure shorter than a full one. */
function isUpbeat(heard: Heard, event: ObservedEvent): boolean {
  if (!isDownbeat(event)) return true;
  const following = heard.events.find(
    (each) => each.heardMeasure > event.heardMeasure,
  );
  return (
    following !== undefined &&
    following.measureStart - event.measureStart <
      event.measureLength - TOLERANCE
  );
}

function isDownbeat(event: ObservedEvent): boolean {
  return event.onset - event.measureStart <= TOLERANCE;
}

/**
 * Whether V in root position is reached as a half cadence's dominant tends to be (Caplin, pp. 103–104):
 * from a bass on 6̂ or ♭6̂ coming down to 5̂, or from an augmented sixth chord, or from V/V or vii°/V with ♯4̂ in the bass.
 */
function isApproachedAsHalfCadence({
  goal,
  arrival,
  endingAt,
}: HalfCadenceGoal): boolean {
  if (goal.bassMember !== 0) return false;
  return endingAt(arrival).some(({ numeral, chord }) => {
    const bass = spelledMembers(chord)[numeral.bassMember];
    if (bass === undefined) return false;
    const degree = scaleDegreeOf(numeral.key, bass);
    const alteration = alterationOf(numeral.key, bass);
    return (
      (degree === 6 && alteration <= 0) ||
      numeral.numeral.kind === "AugmentedSixth" ||
      (numeral.numeral.kind === "Applied" &&
        numeral.numeral.degree === 5 &&
        degree === 4 &&
        alteration === 1)
    );
  });
}

/**
 * Whether V lands on a downbeat after a pre-dominant that has lasted from the downbeat of the measure before or earlier (Caplin, p. 104).
 * A pre-dominant is a chord other than V or vii° that holds 4̂ or ♯4̂, and it may come in two chords, the second with ♯4̂ (p. 104).
 */
function isAfterHeldPreDominant(
  heard: Heard,
  { arrival, endingAt }: HalfCadenceGoal,
): boolean {
  const landing = heard.events[arrival];
  if (landing === undefined || !isDownbeat(landing)) return false;
  const isHeldFromBefore = (start: number) => {
    const first = heard.events[start];
    return (
      first !== undefined &&
      (first.heardMeasure < landing.heardMeasure - 1 ||
        (first.heardMeasure === landing.heardMeasure - 1 && isDownbeat(first)))
    );
  };
  return endingAt(arrival).some(
    (last) =>
      isPreDominant(last) &&
      (isHeldFromBefore(last.start) ||
        endingAt(last.start).some(
          (first) => isPreDominant(first) && isHeldFromBefore(first.start),
        )),
  );
}

/** Whether the chord is a pre-dominant in Caplin's sense: one other than V or vii° that holds 4̂ or ♯4̂ (p. 104). */
function isPreDominant({ numeral, chord }: ApproachChord): boolean {
  const isDominant =
    (numeral.numeral.kind === "Diatonic" ||
      numeral.numeral.kind === "Borrowed") &&
    (numeral.numeral.degree === 5 || numeral.numeral.degree === 7);
  return (
    !isDominant &&
    spelledMembers(chord).some(
      (member) =>
        scaleDegreeOf(numeral.key, member) === 4 &&
        alterationOf(numeral.key, member) >= 0,
    )
  );
}
