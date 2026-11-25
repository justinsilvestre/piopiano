/**
 * Notes that fit two chords of one function: where the chord preferred holds only two of its members over a stretch,
 * and those two over the same bass are also the triad a third away with the bass as its root, one being the other with its root left out,
 * and the two triads have the same function in the key, the other triad is offered behind it (see `chordsBehind.ts`).
 * An inverted triad without its root may be heard as the root-position triad on its bass, and where the two share a function,
 * as IV and ii⁶ do as pre-dominants, either reading is correct (Kostka, Payne & Almén, pp. 121–122).
 * The compatibility rule alone gives no clear preference between the two roots of two such notes, as for F♯–A (Temperley, *Cognition*, p. 150).
 * The chord offered stops holding where a note that only the chord preferred has among the two is heard as its member, or where the bass moves to another member.
 *
 * vi⁶ is offered behind a root-position I (VI⁶ behind i in minor) only once its root has sounded within the span.
 * An incomplete triad almost always leaves out its fifth (p. 121), so the tonic's root and third alone are heard as the tonic.
 * vi⁶ is not a free stand-in for the root-position tonic: its usual place there is the 5–6 motion from I to ii, where the sixth above the bass, vi's root, is heard (p. 117).
 */

import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { BehindRule } from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import {
  type Heard,
  noteOf,
  soundingAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import {
  letterIndexOf,
  modulo,
  pitchClassOf,
  transposed,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  pitchClassesOf,
  type Quality,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Key, Mode } from "#state/harmonicAnalysis/patterns/key.ts";

type Degree = Readonly<{ semitones: number; quality: Quality }>;

/**
 * The triads of each degree, from 1, in each mode: in minor, the common forms from the harmonic minor (Kostka, Payne & Almén, pp. 57–58).
 * III in minor stands for the relative major key rather than the tonic (p. 105), so it is left out.
 */
const TRIADS: Readonly<Record<Mode, Readonly<Record<number, Degree>>>> = {
  Major: {
    1: { semitones: 0, quality: "Major" },
    2: { semitones: 2, quality: "Minor" },
    3: { semitones: 4, quality: "Minor" },
    4: { semitones: 5, quality: "Major" },
    5: { semitones: 7, quality: "Major" },
    6: { semitones: 9, quality: "Minor" },
    7: { semitones: 11, quality: "Diminished" },
  },
  Minor: {
    1: { semitones: 0, quality: "Minor" },
    2: { semitones: 2, quality: "Diminished" },
    4: { semitones: 5, quality: "Minor" },
    5: { semitones: 7, quality: "Major" },
    6: { semitones: 8, quality: "Major" },
    7: { semitones: 11, quality: "Diminished" },
  },
};

/**
 * The degrees of the two triads, the lower root first, that share a function with their roots a third apart:
 * ii⁶ and IV as pre-dominants (Kostka, Payne & Almén, pp. 103, 122); V and vii° as dominants (p. 102);
 * I⁶ and iii over 3̂, where the chord is almost always I⁶ (p. 101) and a rootless I⁶ after V is heard as I⁶ (p. 122);
 * and I and vi⁶, which prolongs the tonic (p. 117). IV⁶ and vi, and iii⁶ and V, have different functions and are left out.
 */
const PAIRS = [
  [2, 4],
  [5, 7],
  [1, 3],
  [6, 1],
] as const;

export const behindOneFunction: BehindRule = {
  name: "oneFunction",
  offerOf: (heard, leader, key) => {
    const partner = key === undefined ? undefined : partnerOf(leader, key);
    if (partner === undefined) return undefined;
    const { chord, needsRootHeard } = partner;
    const end = endBesideLeader(heard, leader, chord);
    if (needsRootHeard && !isRootHeard(heard, chord, leader.start, end))
      return undefined;
    const shared = sharedNoteIds(heard, leader, chord, end);
    const sharedHeard = new Set(
      shared.map((id) => noteOf(heard, id)?.pitchClass),
    );
    if ((end !== undefined && end <= leader.start) || sharedHeard.size < 2)
      return undefined;
    return {
      chord,
      reason: {
        condition:
          "The two notes of the chord heard here also make this chord over the same bass, and the two chords have the same function in the key.",
        isMet: true,
        noteIds: shared,
      },
    };
  },
  endOf: (heard, leader, chord) => endBesideLeader(heard, leader, chord),
};

/**
 * The triad that shares the leader's function a third away, with the leader's bass as the root of the upper of the two, if there is one,
 * and whether it is vi⁶ behind a root-position I, which needs its root heard.
 */
function partnerOf(
  leader: ChordHypothesis,
  key: Key,
): Readonly<{ chord: Chord; needsRootHeard: boolean }> | undefined {
  const degree = degreeOf(leader.chord, key);
  const member = leader.basses.find(
    (each) => each.from === leader.start,
  )?.member;
  if (degree === undefined || member === undefined) return undefined;
  for (const [lower, upper] of PAIRS) {
    // The bass is the upper triad's root, so the lower triad's third.
    const partner =
      degree === lower && member === 1
        ? triadOf(key, upper)
        : degree === upper && member === 0
          ? triadOf(key, lower)
          : undefined;
    if (partner !== undefined)
      return { chord: partner, needsRootHeard: degree === 1 && lower === 6 };
  }
  return undefined;
}

/** Whether the chord's root sounds at an event heard from the start until the end, if there is one. */
function isRootHeard(
  heard: Heard,
  chord: Chord,
  start: number,
  end: number | undefined,
): boolean {
  const root = pitchClassOf(chord.root);
  const last = Math.min(end ?? heard.eventIndex + 1, heard.eventIndex + 1);
  for (let event = start; event < last; event++)
    if (soundingAt(heard, event).some((note) => note.pitchClass === root))
      return true;
  return false;
}

/** The degree of the chord in the key, where it is the triad of that degree. */
function degreeOf(chord: Chord, key: Key): number | undefined {
  const degree =
    modulo(letterIndexOf(chord.root) - letterIndexOf(key.tonic), 7) + 1;
  const triad = triadOf(key, degree);
  return triad !== undefined &&
    triad.quality === chord.quality &&
    pitchClassOf(triad.root) === pitchClassOf(chord.root)
    ? degree
    : undefined;
}

function triadOf(key: Key, degree: number): Chord | undefined {
  const triad = TRIADS[key.mode][degree];
  return triad === undefined
    ? undefined
    : {
        root: transposed(key.tonic, degree - 1, triad.semitones),
        quality: triad.quality,
      };
}

/**
 * Where the chord offered stops holding beside the leader: the first member the leader hears outside the notes the two share,
 * or the first move of the bass to another member, if either has been heard.
 */
function endBesideLeader(
  heard: Heard,
  leader: ChordHypothesis,
  chord: Chord,
): number | undefined {
  const shared = pitchClassesOf(chord);
  const ends = [
    ...leader.memberIds.flatMap((id) => {
      const note = noteOf(heard, id);
      return note === undefined || shared.includes(note.pitchClass)
        ? []
        : [Math.max(note.eventIndex, leader.start)];
    }),
    ...leader.basses
      .slice(1)
      .filter((each) => each.member !== leader.basses[0]?.member)
      .map((each) => each.from),
  ];
  return ends.length === 0 ? undefined : Math.min(...ends);
}

/** The leader's members heard before the chord offered stops holding beside it. */
function sharedNoteIds(
  heard: Heard,
  leader: ChordHypothesis,
  chord: Chord,
  end: number | undefined,
): readonly number[] {
  const shared = pitchClassesOf(chord);
  return leader.memberIds.filter((id) => {
    const note = noteOf(heard, id);
    return (
      note !== undefined &&
      shared.includes(note.pitchClass) &&
      (end === undefined || note.eventIndex < end)
    );
  });
}
