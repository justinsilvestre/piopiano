/**
 * The expectations raised by notes outside the key's scale. A key leads a listener to expect a note raised by an accidental to go on up by step,
 * and one lowered by an accidental to go on down; an augmented sixth chord expects its lowered sixth degree and raised fourth degree
 * to move apart by half step onto the fifth degree.
 * A note struck again in its line passes its expectation on to the repetition, which raises it anew.
 */
import type { Reaches } from "#state/harmonicAnalysis/engine/answerReach.ts";
import type { Expectation } from "#state/harmonicAnalysis/engine/expectation.ts";
import {
  expectationOfNote,
  type Hypotheses,
  liveOfKind,
  type Raiser,
} from "#state/harmonicAnalysis/engine/expectationRaising.ts";
import { ExpectationRuns } from "#state/harmonicAnalysis/engine/expectationRuns.ts";
import {
  type RaiserBySource,
  raiserOf,
  raisingOf,
} from "#state/harmonicAnalysis/engine/expectationSources.ts";
import { ExpectationsKept } from "#state/harmonicAnalysis/engine/expectationsKept.ts";
import { stepTendency } from "#state/harmonicAnalysis/engine/expectationsOfScaleDegrees.ts";
import {
  membersOf,
  notesWithinHindsight,
} from "#state/harmonicAnalysis/engine/expectationsOfTendencyTones.ts";
import type {
  KeyHypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  modulo,
  pitchClassOf,
} from "#state/harmonicAnalysis/observations/pitch.ts";
import { augmentedSixthResolvesOutward } from "#state/harmonicAnalysis/patterns/chromaticRules.ts";
import { alteredNoteGoesOn } from "#state/harmonicAnalysis/patterns/kostkaRules.ts";
import {
  alterationOf,
  isMinorSixthDegree,
} from "#state/harmonicAnalysis/patterns/scaleDegree.ts";
import { leadingToneOf } from "#state/harmonicAnalysis/patterns/tendency.ts";

/** The half steps above the tonic of the two notes that make an augmented sixth, each with the step that resolves it to the fifth degree. */
const AUGMENTED_SIXTH_NOTES: ReadonlyMap<number, number> = new Map([
  [8, -1],
  [6, 1],
]);

const keptOfKeys = new ExpectationRuns();
const keptOfNumerals = new ExpectationsKept();

export const chromaticNoteRaisers: readonly RaiserBySource[] = [
  (heard, hypotheses, reaches) =>
    raisingOf({
      sources: liveOfKind(hypotheses, "Key"),
      raise: (key) => alteredNotesOf(heard, key, reaches),
      readsSpan: true,
    }),
  (heard, hypotheses, reaches) =>
    raisingOf({
      sources: liveOfKind(hypotheses, "Numeral").filter(
        (numeral) => numeral.numeral.kind === "AugmentedSixth",
      ),
      raise: (numeral) =>
        keptOfNumerals.of(
          heard,
          [numeral, hypotheses.get(numeral.chordId)],
          true,
          () => augmentedSixthOf(heard, hypotheses, numeral, reaches),
        ),
      readsOf: (numeral) => [numeral.chordId],
    }),
];

export const chromaticNoteExpectations: Raiser = raiserOf(chromaticNoteRaisers);

/**
 * The expectations a key raises of the notes in its span spelled outside its scale.
 * The lowered sixth degree and the leading tone are left to the stronger rules about them.
 */
function alteredNotesOf(
  heard: Heard,
  key: KeyHypothesis,
  reaches: Reaches,
): readonly Expectation[] {
  return keptOfKeys.of(
    heard,
    key.id,
    notesWithinHindsight(heard, key),
    (note) => alteredNoteOf(heard, key, note, reaches),
  );
}

/** The expectation a key raises of the note, if the note is spelled outside its scale. */
function alteredNoteOf(
  heard: Heard,
  key: KeyHypothesis,
  note: ObservedNote,
  reaches: Reaches,
): readonly Expectation[] {
  const alteration = alterationOf(key.key, note.spelling);
  const isCoveredElsewhere =
    isMinorSixthDegree(key.key, note.spelling) ||
    note.pitchClass === leadingToneOf(key.key);
  if (alteration === 0 || isCoveredElsewhere) return [];
  const direction = Math.sign(alteration);
  return [
    expectationOfNote(
      heard,
      key.id,
      note,
      {
        ...stepTendency(alteredNoteGoesOn, note, [direction, 2 * direction]),
        inKey: key.key,
      },
      reaches,
    ),
  ];
}

/** The expectations an augmented sixth chord raises of its members on the lowered sixth and raised fourth degrees. */
function augmentedSixthOf(
  heard: Heard,
  hypotheses: Hypotheses,
  numeral: NumeralHypothesis,
  reaches: Reaches,
): readonly Expectation[] {
  const chord = hypotheses.get(numeral.chordId);
  if (chord?.kind !== "Chord") return [];
  const tonic = pitchClassOf(numeral.key.tonic);
  return membersOf(heard, chord).flatMap((note) => {
    const step = AUGMENTED_SIXTH_NOTES.get(modulo(note.pitchClass - tonic, 12));
    return step === undefined
      ? []
      : [
          expectationOfNote(
            heard,
            numeral.id,
            note,
            stepTendency(augmentedSixthResolvesOutward, note, [step]),
            reaches,
          ),
        ];
  });
}
