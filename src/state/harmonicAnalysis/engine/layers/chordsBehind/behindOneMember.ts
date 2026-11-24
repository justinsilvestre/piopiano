/**
 * One member under dissonances: where a beat begins with the bass, alone or doubled, under notes that each move by step into a chord within that beat or the next,
 * the chords those notes resolve into are offered from that beat behind the chord the ranking prefers there, or behind the next chord it prefers where it takes none (see `chordsBehind.ts`).
 * A pitch may be ornamental where another pitch a step or half step away closely follows it (Temperley, *Cognition*, p. 152),
 * which takes in unprepared neighbours and appoggiaturas, notes followed but not preceded by a step (p. 153).
 * The appoggiatura is most often accented and left by step (Kostka, Payne & Almén, p. 205), and an accented dissonance delays the appearance of the chord's tones (Burstein & Straus, p. 291),
 * so the chord can be heard from the beat, with only its bass sounding as a member there.
 * Each of those notes is dissonant against the bass: no third, fifth, sixth or octave above it, a fourth among the dissonances since it lies above the bass (Kostka, Payne & Almén, p. 21).
 * Each is struck on the beat or held into it, and its voice moves by step to a note on a weaker part of the measure, read as `accentedDissonance.ts` reads a delaying tone's departure.
 * The bass and the notes the dissonances move to leave the chord open, as a lone line does, so the chords offered are those a lone line implies:
 * the key's primary triads that hold them all and none of the dissonances (Temperley, *Cognition*, pp. 159–160; Burstein & Straus, pp. 114–118; see `behindLoneLine.ts`).
 * A triad on the root of the chord preferred names the harmony that chord already names, so none is offered.
 * Asking that the step come within the beat or the next is a choice of the analysis.
 * A chord offered stops holding at the next beat that strikes a note outside it, even where the chord it is offered behind ends first.
 */

import type { BehindRule } from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import {
  beatsUnderLeader,
  firstBeatOutside,
  membersWithin,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/leaderBeats.ts";
import { delayingResolutionOf } from "#state/harmonicAnalysis/engine/layers/embellishments/accentedDissonance.ts";
import {
  bassAt,
  type Heard,
  soundingAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  modulo,
  type PitchClass,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  chordId,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  type Key,
  primaryTriadsOf,
} from "#state/harmonicAnalysis/patterns/key.ts";

/** Semitones above the bass, within the octave, that make a consonance: thirds, the fifth, sixths and the octave (Kostka, Payne & Almén, p. 21). */
const CONSONANCES = [0, 3, 4, 7, 8, 9];

/** How many beats after the beat the dissonances may resolve within: that beat and the next. */
const BEATS_TO_RESOLVE = 2;

export const behindOneMember: BehindRule = {
  name: "oneMember",
  offerOf: (heard, leader, key, _before, chordAt) => {
    if (key === undefined) return undefined;
    const offers = beatsUnderLeader(heard, leader, chordAt).flatMap((beat) => {
      const resolved = resolvedAt(heard, beat);
      if (resolved === undefined) return [];
      return impliedTriadsOf(key, resolved)
        .filter(
          (chord) =>
            pitchClassOf(chord.root) !== pitchClassOf(leader.chord.root),
        )
        .map((chord) => ({
          chord,
          start: beat,
          reason: {
            condition:
              "The beat begins with this chord's bass under notes that each move by step into it, as accented dissonances do.",
            isMet: true,
            noteIds: resolved.noteIds,
          },
        }));
    });
    return offers.filter(
      (offer, index) =>
        offers.findIndex(
          (other) => chordId(other.chord) === chordId(offer.chord),
        ) === index,
    );
  },
  endsOnItsOwn: true,
  endOf: (heard, _leader, chord, start) =>
    firstBeatOutside(heard, chord, start),
  membersOf: (heard, companion, end) =>
    membersWithin(heard, companion.chord, { start: companion.start, end }),
};

/** What a beat's dissonances resolve into: the pitch classes of the bass and of the notes they move to, those of the dissonances, and the notes heard. */
type Resolved = Readonly<{
  members: ReadonlySet<PitchClass>;
  dissonances: ReadonlySet<PitchClass>;
  noteIds: readonly number[];
}>;

/** What the notes sounding at the beat resolve into, where every one of them is the bass's pitch class or an accented dissonance, and at least one is a dissonance. */
function resolvedAt(heard: Heard, beat: number): Resolved | undefined {
  const bass = bassAt(heard, beat);
  const notes = soundingAt(heard, beat);
  if (bass === undefined || !notes.some((note) => note.eventIndex === beat))
    return undefined;
  const others = notes.filter((note) => note.pitchClass !== bass.pitchClass);
  const resolutions = others.map((note) => resolutionOf(heard, note, beat));
  if (others.length === 0 || resolutions.some((each) => each === undefined))
    return undefined;
  const after = resolutions.flatMap((each) => each ?? []);
  return {
    members: new Set([bass, ...after].map((note) => note.pitchClass)),
    dissonances: new Set(others.map((note) => note.pitchClass)),
    noteIds: [...notes, ...after].map((note) => note.id),
  };
}

/** The note a note sounding at the beat, dissonant against the bass there, moves to by step, on a weaker part of the measure, within the beat or the next. */
function resolutionOf(
  heard: Heard,
  note: ObservedNote,
  beat: number,
): ObservedNote | undefined {
  const at = heard.events[beat];
  const bass = bassAt(heard, beat);
  if (
    at === undefined ||
    bass === undefined ||
    note.id === bass.id ||
    CONSONANCES.includes(modulo(note.midi - bass.midi, 12))
  )
    return undefined;
  const limit = at.onset + BEATS_TO_RESOLVE * at.beatLength;
  let until = beat;
  while (
    until < heard.eventIndex &&
    (heard.events[until + 1]?.onset ?? limit) < limit
  )
    until++;
  const after = delayingResolutionOf(heard, note, until);
  const weightOf = (event: number) => heard.events[event]?.metricWeight ?? 0;
  return after !== undefined &&
    after.eventIndex > beat &&
    weightOf(after.eventIndex) < weightOf(beat)
    ? after
    : undefined;
}

/** The key's primary triads that hold every member heard and none of the dissonances. */
function impliedTriadsOf(
  key: Key,
  { members, dissonances }: Resolved,
): readonly Chord[] {
  return primaryTriadsOf(key).filter((chord) => {
    const pitchClasses = pitchClassesOf(chord);
    return (
      [...members].every((each) => pitchClasses.includes(each)) &&
      ![...dissonances].some((each) => pitchClasses.includes(each))
    );
  });
}
