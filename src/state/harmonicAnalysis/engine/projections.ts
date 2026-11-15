/**
 * What the hypotheses of the engine lead a listener to expect next, for the screen to show past the cursor.
 * A Roman numeral, a chord heard in a key, expects each leading tone of the key struck while the chord sounds to rise to the tonic,
 * the chord's seventh to fall by step within the key, and a dominant to go on to the chord it leads to. See `patterns/tendency.ts`.
 */
import type { Projection } from "#state/harmonicAnalysis/analysis.ts";
import type {
  Hypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type {
  Observations,
  ObservedNote,
} from "#state/harmonicAnalysis/observations/observations.ts";
import {
  modulo,
  transposed,
} from "#state/harmonicAnalysis/observations/pitch.ts";
import {
  memberIndexOf,
  symbolOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import { isInScale, type Key } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  dominantExpectation,
  leadingToneExpectation,
  seventhExpectation,
} from "#state/harmonicAnalysis/patterns/tendency.ts";

const SEVENTH = 3;

/** What the hypothesis leads a listener to expect, across its span. */
export function projectionsOf(
  observations: Observations,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  hypothesis: Hypothesis,
): readonly Projection[] {
  if (hypothesis.kind !== "Numeral") return [];
  return [
    ...numeralProjections(observations, hypotheses, hypothesis),
    ...leadingToneProjections(observations, hypothesis),
  ];
}

function leadingToneProjections(
  observations: Observations,
  numeral: NumeralHypothesis,
): readonly Projection[] {
  const { key } = numeral;
  return notesIn(observations, numeral.start, numeral.end).flatMap((note) => {
    const before = observations.previousInLine.get(note.id);
    const expectation = leadingToneExpectation(key, {
      before:
        before === undefined ? undefined : observations.notes[before]?.midi,
      note: note.midi,
    });
    const midi = expectation?.projected[0];
    return midi === undefined
      ? []
      : [noteProjection(observations, note, midi, 1)];
  });
}

function numeralProjections(
  observations: Observations,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  numeral: NumeralHypothesis,
): readonly Projection[] {
  const chord = hypotheses.get(numeral.chordId);
  if (chord?.kind !== "Chord") return [];
  const goal = dominantExpectation(chord.chord, numeral.key)?.projected[0];
  const sevenths = chord.memberIds.flatMap((id) => {
    const note = observations.notes[id];
    return note !== undefined &&
      memberIndexOf(chord.chord, note.pitchClass) === SEVENTH
      ? [
          noteProjection(
            observations,
            note,
            stepBelow(note.midi, numeral.key),
            -1,
          ),
        ]
      : [];
  });
  return [
    ...(goal === undefined
      ? []
      : [
          {
            kind: "Chord" as const,
            label: symbolOf(goal),
            from: numeral.start,
            until: numeral.end,
          },
        ]),
    ...sevenths,
  ];
}

/** The step below the note that the key's scale holds, or the half step below where neither does. */
function stepBelow(midi: number, key: Key): number {
  const steps = seventhExpectation(midi).projected;
  return (
    steps.find((each) => isInScale(key, modulo(each, 12))) ?? steps[0] ?? midi
  );
}

function noteProjection(
  observations: Observations,
  note: ObservedNote,
  midi: number,
  letterSteps: number,
): Projection {
  const after = observations.nextInLine.get(note.id);
  return {
    kind: "Note",
    noteId: note.id,
    midi,
    spelling: transposed(note.spelling, letterSteps, midi - note.midi),
    letterSteps,
    from: note.eventIndex,
    until:
      after === undefined ? undefined : observations.notes[after]?.eventIndex,
  };
}

function notesIn(
  observations: Observations,
  start: number,
  end: number | undefined,
): readonly ObservedNote[] {
  return observations.notes.filter(
    (note) =>
      note.eventIndex >= start && (end === undefined || note.eventIndex < end),
  );
}
