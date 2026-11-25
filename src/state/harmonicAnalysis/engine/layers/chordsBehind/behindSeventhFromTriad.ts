/**
 * The seventh chord behind the triad of its upper notes, where its root sounds within the triad's span or follows it closely:
 * where the chord the ranking prefers is a triad whose notes heard are all upper members of a dominant or a diminished seventh chord, its seventh among them,
 * and the seventh chord's root sounds within the triad's span, or is struck after it no later than the end of the beat after the one the triad begins on,
 * at a moment when every note sounding belongs to the seventh chord, the seventh chord is offered behind the triad (see `chordsBehind.ts`).
 * vii° and V share the dominant function, and moving from one to the other is not a progression at all (Kostka, Payne & Almén, p. 102),
 * and a vii° in a texture of three voices is heard as a V whose root is left out (Burstein & Straus, p. 299).
 * The diminished seventh chord on the leading tone has the dominant function as well (Kostka, Payne & Almén, p. 242).
 * A seventh chord keeps its sound only with its root and its seventh (p. 224), so the root must be heard.
 * In keyboard accompaniments the notes of a chord are often played one after another, and together they fill in one chord (p. 115),
 * so the root may arrive after the upper notes, as long as what sounds with it still belongs to the seventh chord.
 * How late the root may come, to the end of the next beat, is a choice of the analysis, not from a source.
 * The chord offered stops holding where the triad hears a member outside the seventh chord.
 * Where the triad ends first, the seventh chord goes on behind the chords preferred next for as long as the notes struck are its members,
 * or passing and neighbour tones between them (see `endThroughDecorations.ts`): a note outside a chord that only decorates one of its tones does not change the harmony.
 * So V⁴₃ goes on being offered where its root arrives under its upper notes and a neighbour tone in the melody makes them sound like another triad,
 * such as III⁺⁶ or iii⁶, which with the dominant's root beneath works as a dominant, not as a mediant (Kostka, Payne & Almén, p. 420).
 */

import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  endBesideLeader,
  notesOf,
  seventhChordsOver,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindDominantSeventh.ts";
import type { BehindRule } from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import { endThroughDecorations } from "#state/harmonicAnalysis/engine/layers/chordsBehind/endThroughDecorations.ts";
import {
  eventOf,
  type Heard,
  soundingAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import {
  notesStruckBetween,
  soundingBetween,
} from "#state/harmonicAnalysis/engine/observations/heardBetween.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { nameOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/** Times closer than this are the same time. */
const TOLERANCE = 1 / 1024;

/** How many beats, counted from the start of the beat the triad begins on, the root may take to arrive. */
const REACH_IN_BEATS = 2;

export const behindSeventhFromTriad: BehindRule = {
  name: "seventhFromTriad",
  offerOf: (heard, leader) => {
    const notes = notesOf(heard, leader);
    const chords = [
      ...seventhChordsOver(notes, "DominantSeventh"),
      ...seventhChordsOver(notes, "DiminishedSeventh"),
    ];
    for (const chord of chords) {
      const rootNotes = rootNoteIds(heard, leader, chord);
      if (rootNotes.length === 0) continue;
      return {
        chord,
        reason: {
          condition:
            "The notes of the chord heard here are the upper notes of this seventh chord, its seventh among them, and its root sounds with them or straight after them.",
          isMet: true,
          noteIds: [...notes.map((note) => note.id), ...rootNotes],
        },
      };
    }
    return undefined;
  },
  endsOnItsOwn: true,
  endOf: (heard, leader, chord) =>
    endBesideLeader(heard, leader, chord) ??
    (leader.end === undefined
      ? undefined
      : endThroughDecorations(heard, chord, leader.end)),
  membersOf: (heard, companion, end) =>
    soundingBetween(heard, companion.start, end)
      .filter((note) =>
        pitchClassesOf(companion.chord).includes(note.pitchClass),
      )
      .map((note) => note.id),
  givesWay: true,
};

/**
 * The notes of the seventh chord's root, as spelled, that sound within the triad's span,
 * or that are struck after it within the reach, where every note sounding then belongs to the seventh chord.
 */
function rootNoteIds(
  heard: Heard,
  leader: ChordHypothesis,
  chord: Chord,
): readonly number[] {
  const root = nameOf(chord.root);
  const isRoot = (note: ObservedNote) => nameOf(note.spelling) === root;
  const within = soundingBetween(heard, leader.start, leader.end).filter(
    isRoot,
  );
  const end = leader.end;
  if (within.length > 0 || end === undefined)
    return within.map((note) => note.id);
  const reach = reachOf(heard, leader.start);
  const members = pitchClassesOf(chord);
  return notesStruckBetween(heard, end)
    .filter(
      (note) =>
        note.onset < reach - TOLERANCE &&
        isRoot(note) &&
        soundingAt(heard, note.eventIndex).every((each) =>
          members.includes(each.pitchClass),
        ),
    )
    .map((note) => note.id)
    .slice(0, 1);
}

/** The time by which the root must arrive: the end of the beat after the one the event given falls on. */
function reachOf(heard: Heard, event: number): number {
  const at = eventOf(heard, event);
  if (at === undefined) return Number.NEGATIVE_INFINITY;
  const beat = Math.floor(
    (at.onset - at.measureStart) / at.beatLength + TOLERANCE,
  );
  return at.measureStart + (beat + REACH_IN_BEATS) * at.beatLength;
}
