/**
 * The seventh chord played one note after another from a stronger beat before the triad of its upper notes:
 * where the chord the ranking prefers is a triad whose notes heard are all upper members of a dominant or a diminished seventh chord, its seventh among them,
 * and an earlier beat within the measure before it is accented more strongly, begins with the seventh chord's root struck in the bass,
 * and is followed up to the triad by nothing but the seventh chord's members and the notes that decorate them,
 * the seventh chord is offered behind the triad from that beat (see `chordsBehind.ts`), across the chords the ranking prefers in between.
 * The tones of a chord may sound one after another rather than together, and the harmony is found by hearing them as if they sounded at once (Burstein & Straus, p. 125),
 * as the notes played in turn in a keyboard accompaniment fill in one chord (Kostka, Payne & Almén, p. 115).
 * The real bass of such a figure is told by its metric placement, duration and register (p. 134), so the chord begins where its bass is struck on the stronger beat.
 * A seventh chord keeps its sound only with its root and its seventh (p. 237). The triad holds the seventh, so the chord is heard from where its root is struck, in the bass, as the note the triad lacks.
 * The diminished seventh chord on the leading tone has the dominant function, in root position or inverted (p. 242).
 * Which notes may decorate the chord, and which beat is chosen, follow the earlier beginning (see `behindEarlierBeat.ts`):
 * changes of chord are preferred on strong beats (Temperley, *Cognition*, pp. 151, 157), and the beat the meter accents most strongly is chosen, and of those equally strong, the earliest.
 * A chord on the seventh chord's root between that beat and the triad already names the harmony, so none is offered across one.
 * Reaching back one measure at most is a choice of the analysis.
 * The chord offered stops holding where the triad hears a member outside the seventh chord.
 */

import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  endBesideLeader,
  notesOf,
  seventhChordsOver,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindDominantSeventh.ts";
import {
  earlierBeatStarts,
  isHeardFromBeat,
  membersAmong,
  weightOf,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindEarlierBeat.ts";
import type { BehindRule } from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import {
  bassAt,
  type Heard,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { soundingBetween } from "#state/harmonicAnalysis/engine/observations/heardBetween.ts";
import {
  nameOf,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";

export const behindArpeggiatedSeventh: BehindRule = {
  name: "arpeggiatedSeventh",
  offerOf: (heard, leader, _key, _before, chordAt) => {
    const notes = notesOf(heard, leader);
    const chords = [
      ...seventhChordsOver(notes, "DominantSeventh"),
      ...seventhChordsOver(notes, "DiminishedSeventh"),
    ];
    for (const chord of chords) {
      const start = beginningOf(heard, chord, leader, chordAt);
      if (start === undefined) continue;
      const between = membersAmong(
        chord,
        soundingBetween(heard, start, leader.start),
      );
      return {
        chord,
        start,
        reason: {
          condition:
            "This seventh chord's root is struck in the bass on a stronger beat before the chord heard here, whose notes are its upper notes, its seventh among them, and every note in between belongs to it or decorates one that does.",
          isMet: true,
          noteIds: [...between, ...notes].map((note) => note.id),
        },
      };
    }
    return undefined;
  },
  endOf: (heard, leader, chord) => endBesideLeader(heard, leader, chord),
  membersOf: (heard, companion, end) =>
    soundingBetween(heard, companion.start, end)
      .filter((note) =>
        pitchClassesOf(companion.chord).includes(note.pitchClass),
      )
      .map((note) => note.id),
};

/** The beat the seventh chord is heard from before the triad, if one qualifies: the one the meter accents most strongly, and of those, the earliest. */
function beginningOf(
  heard: Heard,
  chord: Chord,
  leader: ChordHypothesis,
  chordAt: (event: number) => ChordHypothesis | undefined,
): number | undefined {
  const root = pitchClassOf(chord.root);
  let found: number | undefined;
  for (const beat of earlierBeatStarts(heard, leader.start)) {
    if (
      !isHeardFromBeat(heard, chord, { beat, start: leader.start }) ||
      chordsBetween(chordAt, beat, leader.start).some(
        (each) => pitchClassOf(each.chord.root) === root,
      )
    )
      break;
    if (
      weightOf(heard, beat) > weightOf(heard, leader.start) &&
      (found === undefined ||
        weightOf(heard, beat) >= weightOf(heard, found)) &&
      isRootStruckInBass(heard, chord, beat)
    )
      found = beat;
  }
  return found;
}

/** Whether the note in the bass at the beat is struck there and is the chord's root, as spelled. */
function isRootStruckInBass(heard: Heard, chord: Chord, beat: number): boolean {
  const bass = bassAt(heard, beat);
  return (
    bass !== undefined &&
    bass.eventIndex === beat &&
    nameOf(bass.spelling) === nameOf(chord.root)
  );
}

function chordsBetween(
  chordAt: (event: number) => ChordHypothesis | undefined,
  from: number,
  until: number,
): readonly ChordHypothesis[] {
  const found: ChordHypothesis[] = [];
  for (let event = from; event < until; event++) {
    const chord = chordAt(event);
    if (chord !== undefined) found.push(chord);
  }
  return found;
}
