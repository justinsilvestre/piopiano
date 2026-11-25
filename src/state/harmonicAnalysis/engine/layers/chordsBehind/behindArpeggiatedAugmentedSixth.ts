/**
 * The augmented sixth chord played one note after another in a single line:
 * where a note struck as the chord the ranking prefers begins completes, with an earlier note of its line, the interval of an augmented sixth or its inversion, the diminished third,
 * and the line has sounded alone since an earlier member of the chord within the measure, by chord skips between its members and steps through the notes between them,
 * the augmented sixth chord is offered behind the chord preferred from that earliest member (see `chordsBehind.ts`).
 * The tones of a chord may sound one after another rather than together, leaping from one chord tone to another, and the harmony is found by hearing them as if they sounded at once (Burstein & Straus, p. 125).
 * What defines an augmented sixth chord is the augmented sixth itself (Kostka, Payne & Almén, p. 392), between the lowered sixth degree and the raised fourth degree (p. 382),
 * which in other arrangements is inverted into a diminished third (p. 391); so the chord is heard only once both notes of that interval have sounded in the line,
 * and then from the line's first member, as the arpeggiation is heard as one chord.
 * Passing and neighbour tones move by step between the chord's tones (Burstein & Straus, pp. 129–130), so a note outside the chord may sound in the line where a step leads to it and away from it.
 * The chord is the Italian one, of the lowered sixth degree, the major third and the augmented sixth above it, or the French or German one, which add the augmented fourth or the perfect fifth (Kostka, Payne & Almén, pp. 383–386):
 * the one with fewest notes that holds every note of the line that is not a passing or neighbour tone.
 * Hearing the line within one measure, as the notes of a figure in a measure fill in one chord over its primary bass (p. 115), is a choice of the analysis.
 * The chord offered stops holding where the chord preferred hears a member outside it.
 */
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { endBesideLeader } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindDominantSeventh.ts";
import type {
  BehindRule,
  Offer,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import { membersWithin } from "#state/harmonicAnalysis/engine/layers/chordsBehind/leaderBeats.ts";
import {
  type Heard,
  previousInLine,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import {
  notesStruckBetween,
  soundingBetween,
} from "#state/harmonicAnalysis/engine/observations/heardBetween.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  isStep,
  nameOf,
  transposed,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  type Quality,
  spelledMembers,
} from "#state/harmonicAnalysis/patterns/chord.ts";

export const behindArpeggiatedAugmentedSixth: BehindRule = {
  name: "arpeggiatedAugmentedSixth",
  offerOf: (heard, leader) =>
    notesStruckAt(heard, leader).flatMap((last) => {
      const line = lineBefore(heard, last);
      const chord = chordOfLine(line);
      const first = line.find((note) => isMember(chord, note));
      return chord === undefined || first === undefined
        ? []
        : [offerFrom(chord, line, first)];
    }),
  endOf: (heard, leader, chord) => endBesideLeader(heard, leader, chord),
  membersOf: (heard, companion, end) =>
    membersWithin(heard, companion.chord, { start: companion.start, end }),
};

function offerFrom(
  chord: Chord,
  line: readonly ObservedNote[],
  first: ObservedNote,
): Offer {
  return {
    chord,
    start: first.eventIndex,
    reason: {
      condition:
        "This chord's notes are played one after another in a single line from here, both notes of its augmented sixth among them, and any other note in the line passes or turns by step between two of them.",
      isMet: true,
      noteIds: line.map((note) => note.id),
    },
  };
}

function notesStruckAt(
  heard: Heard,
  leader: ChordHypothesis,
): readonly ObservedNote[] {
  return leader.start > heard.eventIndex
    ? []
    : notesStruckBetween(heard, leader.start, leader.start + 1);
}

/** The notes of the note's line within its measure, earliest first and ending with it, as far back as nothing else sounds beside them. */
function lineBefore(heard: Heard, last: ObservedNote): readonly ObservedNote[] {
  const measureStart = heard.events[last.eventIndex]?.measureStart;
  const line = [last];
  for (
    let note = previousInLine(heard, last);
    note !== undefined &&
    note.eventIndex < last.eventIndex &&
    heard.events[note.eventIndex]?.measureStart === measureStart &&
    isAlone(heard, [note, ...line]);
    note = previousInLine(heard, note)
  )
    line.unshift(note);
  return line;
}

function isAlone(heard: Heard, line: readonly ObservedNote[]): boolean {
  const ids = new Set(line.map((note) => note.id));
  return soundingBetween(
    heard,
    line[0]?.eventIndex ?? 0,
    line.at(-1)?.eventIndex,
  ).every((note) => ids.has(note.id));
}

/** The augmented sixth chord, fewest notes first, whose augmented sixth the line's last note completes and which the line arpeggiates. */
function chordOfLine(line: readonly ObservedNote[]): Chord | undefined {
  const last = line.at(-1);
  if (last === undefined) return undefined;
  const roots = line
    .slice(0, -1)
    .flatMap((note) => [
      ...(isSixthAbove(note, last) ? [note.spelling] : []),
      ...(isSixthAbove(last, note) ? [last.spelling] : []),
    ]);
  for (const root of roots)
    for (const quality of QUALITIES) {
      const chord = { root, quality };
      if (isArpeggiated(chord, line)) return chord;
    }
  return undefined;
}

const QUALITIES: readonly Quality[] = [
  "ItalianSixth",
  "FrenchSixth",
  "GermanSixth",
];

/** Whether the second note is spelled an augmented sixth above the first, in any octave. */
function isSixthAbove(lower: ObservedNote, upper: ObservedNote): boolean {
  return nameOf(transposed(lower.spelling, 5, 10)) === nameOf(upper.spelling);
}

/** Whether the line leaps between two of the chord's members, and each of its notes is a member or passes or turns by step between its neighbours, the first and last being members. */
function isArpeggiated(chord: Chord, line: readonly ObservedNote[]): boolean {
  const isSkip = (note: ObservedNote, index: number) => {
    const before = line[index - 1];
    return (
      before !== undefined &&
      isMember(chord, before) &&
      isMember(chord, note) &&
      Math.abs(note.midi - before.midi) > 2
    );
  };
  const isStepBetween = (note: ObservedNote, index: number) => {
    const [before, after] = [line[index - 1], line[index + 1]];
    return (
      before !== undefined &&
      after !== undefined &&
      isStep(before.midi, note.midi) &&
      isStep(note.midi, after.midi)
    );
  };
  return (
    line.some(isSkip) &&
    line.every(
      (note, index) => isMember(chord, note) || isStepBetween(note, index),
    )
  );
}

function isMember(chord: Chord | undefined, note: ObservedNote): boolean {
  return (
    chord !== undefined &&
    spelledMembers(chord).map(nameOf).includes(nameOf(note.spelling))
  );
}
