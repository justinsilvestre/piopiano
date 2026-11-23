/**
 * Neighbour and passing chords: where a beat within the span of the chord the ranking prefers strikes two or more notes together,
 * each closely followed in its line by a note a step away, and the notes sounding there make up a complete triad or seventh chord of the key heard,
 * that chord is offered behind the one preferred, from that beat until a note outside it is struck (see `chordsBehind.ts`).
 * A note closely followed by a step may be ornamental, but a listener still prefers to hear notes as chord tones rather than ornaments, even good candidates for ornaments
 * (Temperley, *Cognition*, pp. 151–152), and the strong beat rule prefers chords that begin on strong beats (p. 150).
 * Combinations of neighbour or passing tones can form a chord of their own, a neighbour or passing chord, which an analysis may name or leave under the harmony it embellishes
 * (Burstein & Straus, *Concise Introduction to Tonal Harmony*, pp. 329–331), as V⁴₃ and vii°⁶ do between two tonic chords (pp. 198–200).
 * So such a chord is offered and never preferred.
 * A chord on the root of the chord preferred, or on its notes spelled again, names the harmony that chord already names, so none is offered.
 * A seventh chord is complete without its fifth, the member most commonly left out (Kostka, Payne & Almén, p. 224).
 * The same page holds that a V⁷ keeps its flavour as long as neither its root nor its seventh is left out, so the key's V⁷ is also offered from its root and seventh alone.
 * Asking for a complete chord of the key, struck on a beat, is a choice of the analysis, and so is looking back one measure for such a beat.
 */
import type { BehindRule } from "#state/harmonicAnalysis/engine/chordsBehind.ts";
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isPossibleOrnament } from "#state/harmonicAnalysis/engine/possibleOrnament.ts";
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
  chordsContaining,
  familyOf,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import { isDiatonic, type Key } from "#state/harmonicAnalysis/patterns/key.ts";

/** Times closer than this are the same time. */
const TOLERANCE = 1 / 1024;

/** The members a triad or seventh chord needs sounding to be heard complete: the root, third and fifth of a triad, and the root, third and seventh of a seventh chord. */
const NEEDED = { Triad: [0, 1, 2], Seventh: [0, 1, 3] } as const;

export const behindEmbellishingChord: BehindRule = {
  name: "embellishingChord",
  offerOf: (heard, leader, key, _before, chordAt) => {
    if (key === undefined) return undefined;
    const offers = embellishingBeatsOf(heard, leader, chordAt).flatMap(
      ({ event, notes }) =>
        chordsOfKeyFrom(notes, key)
          .filter(
            (chord) =>
              pitchClassOf(chord.root) !== pitchClassOf(leader.chord.root) &&
              !isSpelledAgain(chord, leader.chord),
          )
          .map((chord) => ({
            chord,
            start: event,
            reason: {
              condition:
                "The notes struck together on this beat make up this chord of the key, and each goes on by step, as the notes of a neighbour or passing chord do.",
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
 * The beats after the leader begins, within the last measure heard, where the best path takes the leader,
 * that strike two or more pitch classes together, each note struck there a possible ornament.
 */
function embellishingBeatsOf(
  heard: Heard,
  leader: ChordHypothesis,
  chordAt: (event: number) => ChordHypothesis | undefined,
): readonly Readonly<{ event: number; notes: readonly ObservedNote[] }>[] {
  const latest = heard.events[heard.eventIndex];
  if (latest === undefined) return [];
  const found: { event: number; notes: readonly ObservedNote[] }[] = [];
  for (let event = leader.start + 1; event <= heard.eventIndex; event++) {
    const at = heard.events[event];
    if (
      at === undefined ||
      at.onset <= latest.onset - latest.measureLength ||
      chordAt(event)?.id !== leader.id ||
      !isBeatStart(at)
    )
      continue;
    const notes = soundingAt(heard, event);
    const struck = notes.filter((note) => note.eventIndex === event);
    if (
      new Set(struck.map((note) => note.pitchClass)).size >= 2 &&
      struck.every((note) => isPossibleOrnament(heard, note))
    )
      found.push({ event, notes });
  }
  return found;
}

/**
 * The triads and seventh chords of the key, other than augmented triads, that hold every note given and are complete in them,
 * or where the notes are the root and seventh of the key's V⁷ and nothing else, that V⁷.
 */
function chordsOfKeyFrom(
  notes: readonly ObservedNote[],
  key: Key,
): readonly Chord[] {
  const [first] = notes;
  if (first === undefined) return [];
  const sounding = new Set(notes.map((note) => note.pitchClass));
  const dominant: Chord = {
    root: transposed(key.tonic, 4, 7),
    quality: "DominantSeventh",
  };
  const [root, , , seventh] = pitchClassesOf(dominant);
  if (
    sounding.size === 2 &&
    sounding.has(root ?? -1) &&
    sounding.has(seventh ?? -1)
  )
    return [dominant];
  return chordsContaining(first.spelling).filter((chord) => {
    const family = familyOf(chord);
    if (family !== "Triad" && family !== "Seventh") return false;
    const members = pitchClassesOf(chord);
    return (
      chord.quality !== "Augmented" &&
      isDiatonic(chord, key) &&
      [...sounding].every((pitchClass) => members.includes(pitchClass)) &&
      NEEDED[family].every((index) => sounding.has(members[index] ?? -1))
    );
  });
}

/** Whether the chord holds the same pitch classes as the other, as a diminished seventh chord spelled from another of its notes does. */
function isSpelledAgain(chord: Chord, other: Chord): boolean {
  const members = new Set(pitchClassesOf(chord));
  const others = new Set(pitchClassesOf(other));
  return (
    members.size === others.size &&
    [...members].every((pitchClass) => others.has(pitchClass))
  );
}

/** The first event after the start given, heard so far, that strikes a note outside the chord. */
function endOf(heard: Heard, chord: Chord, start: number): number | undefined {
  const members = pitchClassesOf(chord);
  for (let event = start + 1; event <= heard.eventIndex; event++)
    if (
      soundingAt(heard, event).some(
        (note) =>
          note.eventIndex === event && !members.includes(note.pitchClass),
      )
    )
      return event;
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
