/**
 * The bass under a chord, as the joint path of chords and the bass hears it (see `chordBassRanking.ts`), and the inversion it gives the chord at each place.
 * A bass outside the chord, or no bass, gives no inversion of its own: the member in the bass before it stands, as the notes an accompaniment plays
 * within a chord create no inversion (Kostka, Payne & Almén, p. 115), and a chord begun over a held bass outside it is named without one (p. 210).
 * Nor does a bass struck between beats, which belongs to such a figure.
 * A chord above a pedal keeps the member the pedal gives it, so that what rests on its bass, such as a cadential six-four, still reads it;
 * only its numeral is named without an inversion (p. 210).
 */
import type {
  BassUnder,
  ChordHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  bassAt,
  eventOf,
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/observations/heard.ts";
import { BEAT_WEIGHT } from "#state/harmonicAnalysis/observations/metricWeight.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import { nameOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import {
  type Chord,
  memberIndexOf,
  symbolOf,
  wordsWithArticle,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/*
 * A bass struck later within a chord gives it a new inversion only on a beat. One struck between beats belongs to the figure
 * that fills in the chord, since the real bass of a broken figure is told by its metric placement (Kostka, Payne & Almén, pp. 115, 134).
 */

/** The bass under the chord from each event where the note in the bass changes, with the member each gives the chord. */
export function bassesUnder(
  heard: Heard,
  chord: Chord,
  stretches: readonly Readonly<{ from: number; noteId: number | undefined }>[],
): readonly BassUnder[] {
  const found: BassUnder[] = [];
  for (const { from, noteId } of stretches) {
    const last = found.at(-1);
    const pitchClass =
      noteId === undefined ? undefined : noteOf(heard, noteId)?.pitchClass;
    const isPlaced =
      last === undefined ||
      (eventOf(heard, from)?.metricWeight ?? 0) >= BEAT_WEIGHT;
    const own =
      pitchClass === undefined || !isPlaced
        ? undefined
        : memberIndexOf(chord, pitchClass);
    const member = own ?? last?.member ?? 0;
    if (last === undefined || last.noteId !== noteId || last.member !== member)
      found.push({ from, noteId, member });
  }
  return found;
}

/**
 * The bass under the chord as it begins, before any path has heard it: the first of the given readings of the bass there that is one of its members,
 * or none, so that a chord is not named over a held bass outside it before the joint path says the bass goes on under it.
 */
export function openingBassUnder(
  heard: Heard,
  chord: Chord,
  start: number,
  basses: readonly (ObservedNote | undefined)[],
): readonly BassUnder[] {
  const member = basses.find(
    (note) =>
      note !== undefined && memberIndexOf(chord, note.pitchClass) !== undefined,
  );
  return bassesUnder(heard, chord, [{ from: start, noteId: member?.id }]);
}

/** The bass under the chord at the event. */
export function bassUnderAt(
  chord: ChordHypothesis,
  event: number,
): BassUnder | undefined {
  let found: BassUnder | undefined;
  for (const each of chord.basses)
    if (each.from <= event || found === undefined) found = each;
  return found;
}

/** Which member of the chord is in the bass at the event, from 0 for the root. */
export function memberInBassAt(chord: ChordHypothesis, event: number): number {
  return bassUnderAt(chord, event)?.member ?? 0;
}

/** Which member of the chord is in the bass where it begins. */
export function firstMemberInBass(chord: ChordHypothesis): number {
  return chord.basses[0]?.member ?? 0;
}

/** Which member of the chord is in the bass as it ends, or as it is heard so far. */
export function lastMemberInBass(chord: ChordHypothesis): number {
  return chord.basses.at(-1)?.member ?? 0;
}

/** The note in the bass of the chord at the event, where it begins if no event is given, or the observed bass there if the chord hears none. */
export function bassNoteOf(
  heard: Heard,
  chord: ChordHypothesis,
  event = chord.start,
): ObservedNote | undefined {
  const noteId = bassUnderAt(chord, event)?.noteId;
  return noteId === undefined ? bassAt(heard, event) : noteOf(heard, noteId);
}

/**
 * The stretches of the chord's span over one member in the bass, each with that member: where the numeral's inversion changes.
 * A chord heard over one inversion throughout has one stretch.
 */
export function inversionStretchesOf(
  chord: ChordHypothesis,
): readonly Readonly<{
  from: number;
  to: number | undefined;
  member: number;
}>[] {
  const stretches: { from: number; to: number | undefined; member: number }[] =
    [];
  for (const { from, member } of chord.basses) {
    const start =
      stretches.length === 0 ? chord.start : Math.max(from, chord.start);
    if (chord.end !== undefined && start >= chord.end) break;
    const last = stretches.at(-1);
    if (last?.member === member) continue;
    if (last?.from === start) stretches.pop();
    const before = stretches.at(-1);
    if (before?.member === member) continue;
    if (before !== undefined) before.to = start;
    stretches.push({ from: start, to: chord.end, member });
  }
  return stretches.length === 0
    ? [{ from: chord.start, to: chord.end, member: 0 }]
    : stretches;
}

/**
 * The chord with the bass under it as given, named over the bass where it begins, such as "C/E" and "a C-major triad, with E in the bass".
 * A chord above a pedal is said to be heard above it.
 */
export function withBassesUnder(
  heard: Heard,
  chord: ChordHypothesis,
  basses: readonly BassUnder[],
  pedalNoteIds: ReadonlySet<number> = new Set(),
): ChordHypothesis {
  const first = basses[0];
  const lowest =
    first?.noteId === undefined ? undefined : noteOf(heard, first.noteId);
  const isPedal = first?.noteId !== undefined && pedalNoteIds.has(first.noteId);
  const isMember =
    lowest !== undefined &&
    memberIndexOf(chord.chord, lowest.pitchClass) !== undefined;
  const label = symbolOf(chord.chord, isMember ? lowest.spelling : undefined);
  const inversion =
    lowest === undefined
      ? ""
      : isPedal
        ? `, above a pedal on ${nameOf(lowest.spelling)}`
        : !isMember
          ? `, over a held ${nameOf(lowest.spelling)}`
          : label === symbolOf(chord.chord)
            ? ""
            : `, with ${nameOf(lowest.spelling)} in the bass`;
  return {
    ...chord,
    basses,
    label,
    claim: `The notes here form ${wordsWithArticle(chord.chord)}${inversion}.`,
  };
}
