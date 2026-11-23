/**
 * The dominant seventh chord heard from its root and seventh: where the notes sounding at an event are all members of the dominant seventh chord of the key heard,
 * its root and its seventh among them, the seventh chord is offered behind the chord the ranking prefers there (see `chordsBehind.ts`),
 * from the first such event within the preferred chord's span, or within the stretch heard under no chord just before it.
 * A V⁷ heard in fewer than four parts leaves a member out, and neither its root nor its seventh can be left out without losing the sound of a seventh chord,
 * while the fifth is the member most often left out and the third is not rarely (Kostka, Payne & Almén, p. 224).
 * So its root and its seventh may stand for it. Asking for the dominant of the key heard is a choice of the analysis.
 * Behind a chord on the same root it is offered nowhere: that chord already names the dominant, whose seventh may come and go as a figure over it (p. 220),
 * and a ninth chord's numeral is its triad's with the ninth added (p. 427).
 * The chord offered stops holding where a note outside it is struck.
 */
import type { BehindRule } from "#state/harmonicAnalysis/engine/chordsBehind.ts";
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  soundingAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import {
  nameOf,
  pitchClassOf,
  transposed,
} from "#state/harmonicAnalysis/observations/pitch.ts";
import {
  type Chord,
  pitchClassesOf,
  spelledMembers,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";

export const behindRootAndSeventh: BehindRule = {
  name: "rootAndSeventh",
  offerOf: (heard, leader, key, _before, chordAt) => {
    if (key === undefined) return undefined;
    const chord = dominantSeventhOf(key);
    if (pitchClassOf(chord.root) === pitchClassOf(leader.chord.root))
      return undefined;
    const start = eventsOf(heard, leader, chordAt).find((event) =>
      isHeardFromRootAndSeventh(heard, chord, event),
    );
    if (start === undefined) return undefined;
    return {
      chord,
      start,
      reason: {
        condition:
          "The notes sounding here are all members of this seventh chord, its root and its seventh among them.",
        isMet: true,
        noteIds: soundingAt(heard, start).map((note) => note.id),
      },
    };
  },
  endOf: (heard, _leader, chord, start) => {
    const members = pitchClassesOf(chord);
    return heard.notes.find(
      (note) => note.eventIndex > start && !members.includes(note.pitchClass),
    )?.eventIndex;
  },
};

/** The dominant seventh chord of the key: its root lies a perfect fifth above the tonic. */
function dominantSeventhOf(key: Key): Chord {
  return { root: transposed(key.tonic, 4, 7), quality: "DominantSeventh" };
}

/**
 * The events the chord may be heard from, earliest first: those of the stretch the best path takes no chord in just before the leader, where nothing stops sounding,
 * then those of the leader's span heard so far.
 */
function eventsOf(
  heard: Heard,
  leader: ChordHypothesis,
  chordAt: (event: number) => ChordHypothesis | undefined,
): readonly number[] {
  let from = leader.start;
  while (
    from > 0 &&
    chordAt(from - 1) === undefined &&
    soundingAt(heard, from - 1).length > 0
  )
    from--;
  const to = Math.min(leader.end ?? heard.eventIndex + 1, heard.eventIndex + 1);
  return Array.from(
    { length: Math.max(0, to - from) },
    (_, index) => from + index,
  );
}

/** Whether a note is struck at the event, and the notes sounding there are all members of the chord, as spelled, its root and its seventh among them. */
function isHeardFromRootAndSeventh(
  heard: Heard,
  chord: Chord,
  event: number,
): boolean {
  const sounding = soundingAt(heard, event);
  const names = new Set(sounding.map((note) => nameOf(note.spelling)));
  const members = spelledMembers(chord).map(nameOf);
  return (
    sounding.some((note) => note.eventIndex === event) &&
    names.has(members[0] ?? "") &&
    names.has(members[3] ?? "") &&
    [...names].every((name) => members.includes(name))
  );
}
