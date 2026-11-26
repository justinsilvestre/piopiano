/**
 * The harmony a lone line implies: where a beat begins with one pitch class sounding alone, in one voice or in octaves, and the chord the best path takes just before does not hold it,
 * the primary triads of the key heard that hold it are offered behind the chord the ranking prefers there, or behind the next chord it prefers where it takes none (see `chordsBehind.ts`).
 * An unaccompanied melody implies harmonies that its notes alone do not name: a note may imply any of the chords that hold it,
 * and the listener chooses among them by the harmonies heard around it, preferring roots close to them on the line of fifths, and by the strong beat rule, which keeps changes of harmony on strong beats
 * (Temperley, *Cognition*, pp. 159–160). The opener hears a beat of one pitch class as these chords of its own, and the ranking chooses among them (see `chordOpening.ts`).
 * Naming the harmony of a lone line is a matter of interpretation, and other readings are possible (Kostka, Payne & Almén, p. 213),
 * so those the ranking does not keep, and those the opener does not hear, are still offered here.
 * Once such a chord's span has ended, the opener also hears it as a chord of its own where the chord the best path takes at the beat does not hold the note (see `openedFromLoneLines` in `chordOpening.ts`).
 * The tonic, subdominant and dominant triads, I, IV and V (i, iv and V in minor), represent the three functions that make up the harmonic patterns of most tonal music,
 * and a harmonization chooses chords that hold the melody's notes (Burstein & Straus, *Concise Introduction to Tonal Harmony*, pp. 114–118).
 * Their roots are also the three nearest the tonic on the line of fifths, as the variance rule prefers within a key. Offering only these three is a choice of the analysis.
 * A triad on the root of the chord preferred names the harmony that chord already names, so none is offered.
 * A chord offered stops holding at the next beat that strikes a note outside it, even where the chord it is offered behind ends first.
 * Since the listener chooses the harmony from the context rather than from the chord preferred over the same note, a chord offered here stands on its own:
 * it stays offered over its span where the chord it is offered behind is set aside or closed.
 * Such a beat is looked for within the measure up to the event before the latest, since the opener weighs a lone beat as a chord of its own only once the beat has passed (see `chordOpening.ts`).
 * Looking back one measure is a choice of the analysis.
 */

import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { BehindRule } from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import {
  beatsUnderLeader,
  firstBeatOutside,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/leaderBeats.ts";
import {
  type Heard,
  soundingAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  chordId,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import { primaryTriadsOf } from "#state/harmonicAnalysis/patterns/key.ts";

export const behindLoneLine: BehindRule = {
  name: "loneLine",
  offerOf: (heard, leader, key, _before, chordAt) => {
    if (key === undefined) return undefined;
    const offers = loneBeatsOf(heard, leader, chordAt).flatMap(
      ({ event, notes }) =>
        primaryTriadsOf(key)
          .filter(
            (chord) =>
              pitchClassesOf(chord).includes(notes[0]?.pitchClass ?? -1) &&
              pitchClassOf(chord.root) !== pitchClassOf(leader.chord.root),
          )
          .map((chord) => ({
            chord,
            start: event,
            reason: {
              condition:
                "The beat begins with this note alone, which the chord before does not hold, and the note implies this harmony of the key.",
              isMet: true,
              noteIds: notes.map((note) => note.id),
            },
          })),
    );
    return offers.filter(
      (offer, index) =>
        offers.findIndex(
          (other) => chordId(other.chord) === chordId(offer.chord),
        ) === index,
    );
  },
  endsOnItsOwn: true,
  namedByItsRoot: true,
  endOf: (heard, _leader, chord, start) =>
    firstBeatOutside(heard, chord, start),
};

/** A beat that begins with one pitch class sounding alone, and the notes sounding as it begins. */
export type LoneBeat = Readonly<{
  event: number;
  notes: readonly ObservedNote[];
}>;

/** The beats under the leader that begin with one pitch class sounding alone, struck there, which the chord the best path takes at the event before does not hold. */
export function loneBeatsOf(
  heard: Heard,
  leader: ChordHypothesis,
  chordAt: (event: number) => ChordHypothesis | undefined,
): readonly LoneBeat[] {
  const counted = Math.max(0, heard.eventIndex - 1);
  return beatsUnderLeader(heard, leader, chordAt, counted).flatMap((event) => {
    const notes = soundingAt(heard, event);
    const pitchClass = lonePitchClassOf(notes);
    return pitchClass !== undefined &&
      notes.some((note) => note.eventIndex === event) &&
      !isHeldBy(chordAt(event - 1), pitchClass)
      ? [{ event, notes }]
      : [];
  });
}

function isHeldBy(
  chord: ChordHypothesis | undefined,
  pitchClass: number,
): boolean {
  return (
    chord !== undefined && pitchClassesOf(chord.chord).includes(pitchClass)
  );
}

function lonePitchClassOf(notes: readonly ObservedNote[]): number | undefined {
  const pitchClasses = new Set(notes.map((note) => note.pitchClass));
  const [only] = pitchClasses;
  return pitchClasses.size === 1 ? only : undefined;
}
