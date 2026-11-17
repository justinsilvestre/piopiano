/**
 * The parts shared by everything that raises expectations: an expectation about a note, answered by the note that follows it in its voice,
 * and an expectation about a chord, answered by each chord hypothesis that begins where it ends.
 * Both read the music through `Heard`, so an expectation is answered only by what has been heard.
 */
import type {
  Answer,
  Expectation,
  Ground,
  Outcome,
  Projected,
} from "#state/harmonicAnalysis/engine/expectation.ts";
import {
  type ChordHypothesis,
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { liveChordsStartingAt } from "#state/harmonicAnalysis/engine/liveIndex.ts";
import { ofKinds, Revision } from "#state/harmonicAnalysis/engine/revision.ts";
import {
  type Heard,
  nextInLine,
} from "#state/harmonicAnalysis/observations/heard.ts";
import {
  type Continuation,
  continuationInVoice,
} from "#state/harmonicAnalysis/observations/impliedVoice.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  modulo,
  nameOf,
  transposed,
} from "#state/harmonicAnalysis/observations/pitch.ts";
import {
  type Chord,
  symbolOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import { isInScale, type Key } from "#state/harmonicAnalysis/patterns/key.ts";

export type Hypotheses = ReadonlyMap<string, Hypothesis>;

/** Works out the expectations some kind of reading raises, with the answers heard so far. */
export type Raiser = (
  heard: Heard,
  hypotheses: Hypotheses,
) => readonly Expectation[];

/** Whether what followed met the expectation, or undefined where it releases it. */
export type Verdict = boolean | undefined;

export function outcomeOf(verdict: Verdict): Outcome {
  if (verdict === undefined) return "Released";
  return verdict ? "Met" : "GoneAgainst";
}

/** The live hypotheses of a kind, in the order they were first set. */
export function liveOfKind<Kind extends Hypothesis["kind"]>(
  hypotheses: Hypotheses,
  kind: Kind,
): readonly Extract<Hypothesis, { kind: Kind }>[] {
  if (hypotheses instanceof Revision) return hypotheses.liveOfKind(kind);
  return ofKinds(hypotheses, [kind]).filter(
    (each): each is Extract<Hypothesis, { kind: Kind }> =>
      each.kind === kind && isLive(each),
  );
}

/** What a reading expects of the note that follows a note in its line. */
export type NoteTendency = Readonly<{
  ground: Ground;
  /** The id of the ground, which with the reading and the note names the expectation. */
  groundId: string;
  /** The notes that would meet it, the most expected first, each as letter names and half steps above the note; negative for below. */
  steps: readonly Readonly<{ letters: number; semitones: number }>[];
  /** What is expected of the note, in words that follow its name, where no note can be named beforehand. */
  inWords?: string;
  /**
   * The key the reading hears the note in, where it has one. Of the notes that would meet the expectation, those of the key's scale
   * are then expected first, since a step is heard as a step of the scale unless the music says otherwise.
   */
  inKey?: Key;
  /** What the next note in the line, by its MIDI number, does with the expectation. */
  verdictOn: (nextMidi: number) => Verdict;
}>;

/**
 * The expectation the reading raises about the note. A tendency is answered by the note that carries on the note's voice, which in a broken-chord
 * texture need not be the next note of its line (see `impliedVoice.ts`). A condition of a definition is about the line itself,
 * and is answered by the next note in it.
 */
export function expectationOfNote(
  heard: Heard,
  raisedBy: string,
  note: ObservedNote,
  tendency: NoteTendency,
): Expectation {
  const after = followerOf(heard, note, tendency.ground);
  const projected = scaleStepsFirst(
    tendency.steps.map(({ letters, semitones }) => ({
      kind: "Note" as const,
      midi: note.midi + semitones,
      spelling: transposed(note.spelling, letters, semitones),
    })),
    tendency.inKey,
  );
  return {
    id: `${tendency.groundId}:${raisedBy}:${note.id}`,
    raisedBy,
    presumes: [],
    ground: tendency.ground,
    about: { kind: "Note", noteId: note.id },
    from: note.eventIndex,
    label: `${nameOf(note.spelling)} ${tendency.inWords ?? `to ${namesOf(projected)}`}`,
    projected,
    answers:
      after === undefined
        ? []
        : [
            {
              outcome: outcomeOf(tendency.verdictOn(after.note.midi)),
              at: after.at,
              by: { kind: "Note", noteId: after.note.id },
            },
          ],
    droppedAt: undefined,
  };
}

/** The notes in the order given, with those of the key's scale moved ahead of the others. */
function scaleStepsFirst<Note extends Readonly<{ midi: number }>>(
  notes: readonly Note[],
  key: Key | undefined,
): readonly Note[] {
  if (key === undefined) return notes;
  const isOfScale = (note: Note) => isInScale(key, modulo(note.midi, 12));
  return [
    ...notes.filter(isOfScale),
    ...notes.filter((each) => !isOfScale(each)),
  ];
}

function followerOf(
  heard: Heard,
  note: ObservedNote,
  ground: Ground,
): Continuation | undefined {
  if (ground.kind === "Tendency") return continuationInVoice(heard, note);
  const next = nextInLine(heard, note);
  return next && { note: next, at: next.eventIndex };
}

/** What a reading expects of the chord that follows a chord. */
export type ChordTendency = Readonly<{
  ground: Ground;
  groundId: string;
  /** The chords that would meet it, the most expected first. */
  goals: readonly Chord[];
  /** What a chord hypothesis that follows does with the expectation. */
  verdictOn: (next: ChordHypothesis) => Verdict;
}>;

/**
 * The expectation the reading raises about the chord hypothesis, from the event the reading begins at.
 * Every live chord hypothesis that begins where the chord ends answers it, each for the ways of hearing that take that hypothesis.
 */
export function expectationOfChord(
  hypotheses: Hypotheses,
  raisedBy: Readonly<{ id: string; start: number }>,
  chord: ChordHypothesis,
  tendency: ChordTendency,
): Expectation {
  const projected: readonly Projected[] = tendency.goals.map((goal) => ({
    kind: "Chord",
    chord: goal,
  }));
  return {
    id: `${tendency.groundId}:${raisedBy.id}`,
    raisedBy: raisedBy.id,
    presumes: [],
    ground: tendency.ground,
    about: { kind: "Reading", hypothesisId: chord.id },
    from: raisedBy.start,
    label: `${symbolOf(chord.chord)} to ${namesOf(projected.slice(0, 1))}`,
    projected,
    answers: chordsAfter(hypotheses, chord).map(
      (next): Answer => ({
        outcome: outcomeOf(tendency.verdictOn(next)),
        at: next.start,
        by: { kind: "Reading", hypothesisId: next.id },
      }),
    ),
    droppedAt: undefined,
  };
}

/** The live chord hypotheses that begin where the chord ends. */
export function chordsAfter(
  hypotheses: Hypotheses,
  chord: ChordHypothesis,
): readonly ChordHypothesis[] {
  return chord.end === undefined
    ? []
    : liveChordsStartingAt(hypotheses, chord.end).filter(
        (each) => each.id !== chord.id,
      );
}

function namesOf(projected: readonly Projected[]): string {
  const names = projected.map((each) =>
    each.kind === "Note" ? nameOf(each.spelling) : symbolOf(each.chord),
  );
  return [...new Set(names)].join(" or ");
}
