/**
 * The expectations raised by tendency tones. A key leads a listener to expect each of its leading tones to rise to the tonic,
 * a dominant chord heard in a key expects the same more strongly of its leading tone in an outer voice,
 * and a seventh chord expects its seventh to fall by step. See `patterns/tendency.ts` for the rules.
 * A note struck again in its line passes its expectation on to the repetition, which raises it anew.
 */
import type { Expectation } from "#state/harmonicAnalysis/engine/expectation.ts";
import {
  expectationOfNote,
  type Hypotheses,
  liveOfKind,
  type NoteTendency,
  type Raiser,
  type Verdict,
} from "#state/harmonicAnalysis/engine/expectationRaising.ts";
import type {
  ChordHypothesis,
  Hypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  bassAt,
  type Heard,
  noteOf,
  previousInLine,
  topAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  familyOf,
  memberIndexOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import type { GeneralRule } from "#state/harmonicAnalysis/patterns/generalRule.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  chordalSeventhFalls,
  leadingToneExpectation,
  leadingToneOf,
  leadingToneRises,
  outerLeadingToneRises,
  seventhExpectation,
} from "#state/harmonicAnalysis/patterns/tendency.ts";

const SEVENTH = 3;

export const tendencyToneExpectations: Raiser = (heard, hypotheses) => [
  ...liveOfKind(hypotheses, "Key").flatMap((key) =>
    notesWithin(heard, key).flatMap((note) => {
      const tendency = risingOf(heard, key.key, note, leadingToneRises);
      return tendency === undefined
        ? []
        : [expectationOfNote(heard, key.id, note, tendency)];
    }),
  ),
  ...liveOfKind(hypotheses, "Numeral").flatMap((numeral) =>
    outerLeadingTonesOf(heard, hypotheses, numeral),
  ),
  ...liveOfKind(hypotheses, "Chord").flatMap((chord) =>
    seventhsOf(heard, chord),
  ),
];

/**
 * What the rule expects of the note, if the note is the key's leading tone: the tonic a half step above.
 * A line falling by step from the tonic through the leading tone releases it.
 */
function risingOf(
  heard: Heard,
  key: Key,
  note: ObservedNote,
  rule: GeneralRule,
): NoteTendency | undefined {
  if (note.pitchClass !== leadingToneOf(key)) return undefined;
  const tendency = leadingToneExpectation(key, {
    before: previousInLine(heard, note)?.midi,
    note: note.midi,
  });
  return (
    tendency && {
      ground: { kind: "Tendency", rule },
      groundId: rule.id,
      steps: [{ letters: 1, semitones: 1 }],
      verdictOn: unlessRepeated(note, tendency.isMetBy),
    }
  );
}

/** The expectations a dominant chord of a key raises of its leading tones struck in the highest or the lowest voice. */
function outerLeadingTonesOf(
  heard: Heard,
  hypotheses: Hypotheses,
  numeral: NumeralHypothesis,
): readonly Expectation[] {
  const chord = hypotheses.get(numeral.chordId);
  const isDominantOfKey =
    numeral.harmonicFunction === "Dominant" &&
    numeral.numeral.kind === "Diatonic";
  if (chord?.kind !== "Chord" || !isDominantOfKey) return [];
  return membersOf(heard, chord)
    .filter(
      (note) =>
        isWithin(numeral, note.eventIndex) && isInOuterVoice(heard, note),
    )
    .flatMap((note) => {
      const tendency = risingOf(
        heard,
        numeral.key,
        note,
        outerLeadingToneRises,
      );
      return tendency === undefined
        ? []
        : [expectationOfNote(heard, numeral.id, note, tendency)];
    });
}

function seventhsOf(
  heard: Heard,
  chord: ChordHypothesis,
): readonly Expectation[] {
  const family = familyOf(chord.chord);
  if (family !== "Seventh" && family !== "Ninth") return [];
  return membersOf(heard, chord)
    .filter((note) => memberIndexOf(chord.chord, note.pitchClass) === SEVENTH)
    .map((note) =>
      expectationOfNote(heard, chord.id, note, {
        ground: { kind: "Tendency", rule: chordalSeventhFalls },
        groundId: chordalSeventhFalls.id,
        steps: [
          { letters: -1, semitones: -1 },
          { letters: -1, semitones: -2 },
        ],
        inWords: "down by step",
        verdictOn: unlessRepeated(note, seventhExpectation(note.midi).isMetBy),
      }),
    );
}

/** The verdict, except that the same note struck again releases the expectation, since the repetition raises it anew. */
export function unlessRepeated(
  note: ObservedNote,
  verdictOn: (nextMidi: number) => Verdict,
): (nextMidi: number) => Verdict {
  return (next) => (next === note.midi ? undefined : verdictOn(next));
}

/** Whether the note is the highest or the lowest heard where it begins. */
export function isInOuterVoice(heard: Heard, note: ObservedNote): boolean {
  return (
    topAt(heard, note.eventIndex)?.id === note.id ||
    bassAt(heard, note.eventIndex)?.id === note.id
  );
}

/** The notes heard as members of the chord. */
export function membersOf(
  heard: Heard,
  chord: ChordHypothesis,
): readonly ObservedNote[] {
  return chord.memberIds.flatMap((id) => noteOf(heard, id) ?? []);
}

/** The notes that begin within the hypothesis's span. */
export function notesWithin(
  heard: Heard,
  hypothesis: Hypothesis,
): readonly ObservedNote[] {
  return heard.notes.filter((note) => isWithin(hypothesis, note.eventIndex));
}

function isWithin(hypothesis: Hypothesis, event: number): boolean {
  return (
    hypothesis.start <= event &&
    (hypothesis.end === undefined || event < hypothesis.end)
  );
}
