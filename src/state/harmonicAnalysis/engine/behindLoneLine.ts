/**
 * The harmony a lone line implies: where a beat begins with one pitch class sounding alone, in one voice or in octaves, and the chord the best path takes just before does not hold it,
 * the primary triads of the key heard that hold it are offered behind the chord the ranking prefers there, or behind the next chord it prefers where it takes none (see `chordsBehind.ts`).
 * An unaccompanied melody implies harmonies that its notes alone do not name: a note may imply any of the chords that hold it,
 * and the listener chooses among them by the harmonies heard around it, preferring roots close to them on the line of fifths, and by the strong beat rule, which keeps changes of harmony on strong beats
 * (Temperley, *Cognition*, pp. 159–160). Naming the harmony of a lone line is a matter of interpretation, and other readings are possible (Kostka, Payne & Almén, p. 213),
 * so these chords are offered and never preferred.
 * The tonic, subdominant and dominant triads, I, IV and V (i, iv and V in minor), represent the three functions that make up the harmonic patterns of most tonal music,
 * and a harmonization chooses chords that hold the melody's notes (Burstein & Straus, *Concise Introduction to Tonal Harmony*, pp. 114–118).
 * Their roots are also the three nearest the tonic on the line of fifths, as the variance rule prefers within a key. Offering only these three is a choice of the analysis.
 * A triad on the root of the chord preferred names the harmony that chord already names, so none is offered.
 * A chord offered stops holding at the next beat that strikes a note outside it. Looking back one measure for such a beat is a choice of the analysis.
 */
import type { BehindRule } from "#state/harmonicAnalysis/engine/chordsBehind.ts";
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  soundingAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type {
  ObservedEvent,
  ObservedNote,
} from "#state/harmonicAnalysis/observations/observations.ts";
import {
  pitchClassOf,
  transposed,
} from "#state/harmonicAnalysis/observations/pitch.ts";
import {
  type Chord,
  chordId,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";

/** Times closer than this are the same time. */
const TOLERANCE = 1 / 1024;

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
  endOf: (heard, _leader, chord, start) => endOf(heard, chord, start),
  membersOf: (heard, companion, end) =>
    soundingWithin(heard, companion.start, end)
      .filter((note) =>
        pitchClassesOf(companion.chord).includes(note.pitchClass),
      )
      .map((note) => note.id),
};

/**
 * The beats that begin with one pitch class sounding alone, struck there, which the chord the best path takes at the event before does not hold:
 * those where the best path takes no chord, from the start of that stretch up to where the leader begins,
 * and those within the last measure heard where the best path takes the leader.
 */
function loneBeatsOf(
  heard: Heard,
  leader: ChordHypothesis,
  chordAt: (event: number) => ChordHypothesis | undefined,
): readonly Readonly<{ event: number; notes: readonly ObservedNote[] }>[] {
  const latest = heard.events[heard.eventIndex];
  if (latest === undefined) return [];
  let first = leader.start;
  while (first > 0 && chordAt(first - 1) === undefined) first--;
  const found: { event: number; notes: readonly ObservedNote[] }[] = [];
  for (let event = first; event <= heard.eventIndex; event++) {
    const at = heard.events[event];
    if (
      at === undefined ||
      (event >= leader.start &&
        (at.onset <= latest.onset - latest.measureLength ||
          chordAt(event)?.id !== leader.id))
    )
      continue;
    const notes = soundingAt(heard, event);
    const pitchClass = lonePitchClassOf(notes);
    if (
      pitchClass !== undefined &&
      isBeatStart(at) &&
      notes.some((note) => note.eventIndex === event) &&
      !isHeldBy(chordAt(event - 1), pitchClass)
    )
      found.push({ event, notes });
  }
  return found;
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

/** I, IV and V of a major key, or i, iv and V of a minor one. */
function primaryTriadsOf(key: Key): readonly Chord[] {
  const minor = key.mode === "Minor";
  return [
    {
      root: key.tonic,
      quality: minor ? "Minor" : "Major",
    },
    {
      root: transposed(key.tonic, 3, 5),
      quality: minor ? "Minor" : "Major",
    },
    { root: transposed(key.tonic, 4, 7), quality: "Major" },
  ];
}

/** The first beat after the start given, heard so far, that strikes a note outside the chord. */
function endOf(heard: Heard, chord: Chord, start: number): number | undefined {
  const members = pitchClassesOf(chord);
  for (let event = start + 1; event <= heard.eventIndex; event++) {
    const at = heard.events[event];
    if (
      at !== undefined &&
      isBeatStart(at) &&
      soundingAt(heard, event).some(
        (note) =>
          note.eventIndex === event && !members.includes(note.pitchClass),
      )
    )
      return event;
  }
  return undefined;
}

function isBeatStart({
  onset,
  measureStart,
  beatLength,
}: ObservedEvent): boolean {
  const beats = (onset - measureStart) / beatLength;
  return Math.abs(beats - Math.round(beats)) * beatLength < TOLERANCE;
}

/** The notes sounding from the event given up to the end given, held into it or struck after it. */
function soundingWithin(
  heard: Heard,
  start: number,
  end: number | undefined,
): readonly ObservedNote[] {
  const onset = heard.events[start]?.onset ?? heard.time;
  return heard.notes.filter(
    (note) =>
      (end === undefined || note.eventIndex < end) &&
      (note.eventIndex >= start || note.end > onset + TOLERANCE),
  );
}
