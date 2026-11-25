/**
 * The leading-tone triad a lone leading tone implies: where a beat begins with the key's leading tone sounding alone, in one voice or in octaves,
 * and the chord the best path takes just before does not hold it, the key's leading-tone triad (vii° in major, vii° on the raised seventh degree in minor)
 * is offered behind the chord the ranking prefers there, or behind the next chord it prefers where it takes none (see `chordsBehind.ts`).
 * A note may imply any of the chords that hold it (Temperley, *Cognition*, pp. 159–160), and other readings of a lone line are possible (Kostka, Payne & Almén, p. 213).
 * The leading tone is usually harmonized by V or vii°, and vii° usually stands in for V, since the two share the dominant function of resolving to the tonic (p. 102),
 * so the leading-tone triad is offered beside V, which the lone line's primary triads already take in (see `behindLoneLine.ts`).
 * A lone 2̂ or 4̂ is left to the primary triads, since the source names the leading tone alone.
 * The chord offered stops holding at the next beat that strikes a note outside it, even where the chord it is offered behind ends first,
 * and it stays offered over its span where that chord is set aside or closed, as the lone line's primary triads do.
 */
import {
  type LoneBeat,
  loneBeatsOf,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindLoneLine.ts";
import type { BehindRule } from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import {
  firstBeatOutside,
  membersWithin,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/leaderBeats.ts";
import {
  pitchClassOf,
  transposed,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import { leadingToneOf } from "#state/harmonicAnalysis/patterns/tendency.ts";

export const behindLoneLeadingTone: BehindRule = {
  name: "loneLeadingTone",
  offerOf: (heard, leader, key, _before, chordAt) => {
    if (key === undefined) return undefined;
    const chord = leadingToneTriadOf(key);
    if (pitchClassOf(chord.root) === pitchClassOf(leader.chord.root))
      return undefined;
    const [beat] = loneBeatsOf(heard, leader, chordAt).filter(
      (each) => pitchClassOfBeat(each) === leadingToneOf(key),
    );
    if (beat === undefined) return undefined;
    return {
      chord,
      start: beat.event,
      reason: {
        condition:
          "The beat begins with the leading tone alone, which the chord before does not hold, and the leading tone implies this chord of the dominant.",
        isMet: true,
        noteIds: beat.notes.map((note) => note.id),
      },
    };
  },
  endsOnItsOwn: true,
  standsOnItsOwn: true,
  endOf: (heard, _leader, chord, start) =>
    firstBeatOutside(heard, chord, start),
  membersOf: (heard, companion, end) =>
    membersWithin(heard, companion.chord, { start: companion.start, end }),
};

/** The diminished triad on the key's leading tone, raised in a minor key. */
function leadingToneTriadOf(key: Key): Chord {
  return { root: transposed(key.tonic, 6, 11), quality: "Diminished" };
}

function pitchClassOfBeat(beat: LoneBeat): number | undefined {
  return beat.notes[0]?.pitchClass;
}
