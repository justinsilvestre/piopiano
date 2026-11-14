/** Cadences, and the phrases they close. */
import {
  bassMemberOf,
  bassOf,
  type Context,
  notesOf,
  numeralOfSegment,
  segmentEnd,
  timeOfEvent,
} from "#state/harmonicAnalysis/engine/context.ts";
import type { CadenceChoice } from "#state/harmonicAnalysis/engine/interpretation.ts";
import {
  eventOf,
  isFollowedBySilence,
  soundingAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import { keyId } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  isDominantOfKey,
  isTonic,
  type Numeral,
} from "#state/harmonicAnalysis/patterns/numeral.ts";
import {
  kostka,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

export const authenticCadence: Pattern = {
  id: "authentic-cadence",
  name: "Authentic cadence",
  layer: "Cadence",
  definition:
    "A phrase's harmonic goal reached by a tonic triad after some form of V or vii°.",
  citation: kostka(145),
  presupposes: ["diatonic-chord", "phrase"],
};

export const perfectAuthenticCadence: Pattern = {
  id: "perfect-authentic-cadence",
  name: "Perfect authentic cadence",
  layer: "Cadence",
  definition:
    "An authentic cadence from V or V⁷ to I, both in root position, with the tonic in the melody over the I. Any other authentic cadence is imperfect.",
  citation: kostka(145),
  presupposes: ["authentic-cadence"],
};

export const halfCadence: Pattern = {
  id: "half-cadence",
  name: "Half cadence",
  layer: "Cadence",
  definition:
    "A phrase that comes to rest on V, whatever chord comes before it.",
  citation: kostka(147),
  presupposes: ["diatonic-chord", "phrase"],
};

export const phrase: Pattern = {
  id: "phrase",
  name: "Phrase",
  layer: "Phrase",
  definition: "A fairly self-contained musical idea that ends with a cadence.",
  citation: kostka(150),
  presupposes: [],
};

/** A tonic in second inversion is no goal: before a cadence it only delays the dominant, as a cadential six-four. */
const SECOND_INVERSION = 2;

/** A harmonic goal falls at least this strongly in the meter: on the downbeat, or the middle of a measure of four beats. */
const GOAL_WEIGHT = 4;

/** The cadences that could close a phrase on the latest span, as the music heard so far allows. */
export function proposedCadences(context: Context): readonly CadenceChoice[] {
  const goalIndex = context.interpretation.segments.length - 1;
  const goal = context.interpretation.segments[goalIndex];
  if (
    goal === undefined ||
    context.interpretation.cadences.some(
      (cadence) => cadence.goalStart === goal.start,
    )
  )
    return [];
  return [
    ...(isAuthenticGoal(context, goalIndex) &&
    goal.start === context.heard.eventIndex
      ? [
          {
            goalStart: goal.start,
            arrival: goal.start,
            kind: "Authentic" as const,
          },
        ]
      : []),
    ...(isHalfCadenceGoal(context, goalIndex) &&
    pauseBeginsNow(context, goalIndex)
      ? [
          {
            goalStart: goal.start,
            arrival: context.heard.eventIndex,
            kind: "Half" as const,
          },
        ]
      : []),
  ];
}

export function segmentNumeral(
  context: Context,
  index: number,
): Numeral | undefined {
  return numeralOfSegment(context, index);
}

export function isAuthenticGoal(context: Context, index: number): boolean {
  const goal = context.interpretation.segments[index];
  const before = context.interpretation.segments[index - 1];
  const numeral = segmentNumeral(context, index);
  const approach = segmentNumeral(context, index - 1);
  return (
    goal !== undefined &&
    before !== undefined &&
    numeral !== undefined &&
    approach !== undefined &&
    isTonic(numeral) &&
    bassOf(context, index) !== undefined &&
    bassOf(context, index - 1) !== undefined &&
    bassMemberOf(context, index) !== SECOND_INVERSION &&
    isDominantOfKey(approach) &&
    keyId(before.key) === keyId(goal.key) &&
    (eventOf(context.heard, goal.start)?.metricWeight ?? 0) >= GOAL_WEIGHT
  );
}

export function isHalfCadenceGoal(context: Context, index: number): boolean {
  const numeral = segmentNumeral(context, index);
  const segment = context.interpretation.segments[index];
  return (
    numeral?.kind === "Diatonic" &&
    numeral.degree === 5 &&
    segment?.chord.quality === "Major" &&
    bassOf(context, index) !== undefined
  );
}

/** Whether both chords are in root position and the tonic is the highest note as the goal arrives. */
export function isPerfect(context: Context, index: number): boolean {
  const goal = context.interpretation.segments[index];
  const top = soundingAt(context.heard, goal?.start ?? 0)[0];
  return (
    goal !== undefined &&
    top !== undefined &&
    bassOf(context, index) !== undefined &&
    bassOf(context, index - 1) !== undefined &&
    bassMemberOf(context, index) === 0 &&
    bassMemberOf(context, index - 1) === 0 &&
    top.pitchClass === pitchClassOf(goal.key.tonic)
  );
}

/** The notes of the segment after which their line has fallen silent, so far. */
export function pausesIn(
  context: Context,
  index: number,
): readonly ObservedNote[] {
  return notesOf(context, index).filter((note) =>
    isFollowedBySilence(context.heard, note),
  );
}

/** Whether a note was the highest sounding when it began. */
export function isInTopLine(context: Context, note: ObservedNote): boolean {
  return soundingAt(context.heard, note.eventIndex)[0]?.id === note.id;
}

/** How long the phrase that the cadence closes lasts, in measures, from the end of the cadence before it. */
export function phraseMeasures(
  context: Context,
  cadence: CadenceChoice,
): number {
  const start = phraseStartEvent(context, cadence);
  const measure = eventOf(context.heard, cadence.goalStart)?.measureLength ?? 1;
  return (
    ((timeOfEvent(context, cadence.goalStart) ?? 0) -
      (timeOfEvent(context, start) ?? 0)) /
    measure
  );
}

/** The event at which the phrase closed by the cadence begins: just after the previous cadence's goal, or the start of the passage. */
export function phraseStartEvent(
  context: Context,
  cadence: CadenceChoice,
): number {
  const earlier = context.interpretation.cadences
    .filter((other) => other.goalStart < cadence.goalStart)
    .at(-1);
  if (earlier === undefined) return 0;
  const index = context.interpretation.segments.findIndex(
    (segment) => segment.start === earlier.goalStart,
  );
  return segmentEnd(context, index);
}

function pauseBeginsNow(context: Context, index: number): boolean {
  return pausesIn(context, index).some(
    (note) => note.end === context.heard.time,
  );
}
