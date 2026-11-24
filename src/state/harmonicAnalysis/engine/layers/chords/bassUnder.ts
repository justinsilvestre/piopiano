/**
 * The bass under a chord, as the joint path of chords and the bass hears it (see `chordBassRanking.ts`), and the inversion it gives the chord at each place.
 * A bass outside the chord, or no bass, gives no inversion of its own: the member in the bass before it stands, as the notes an accompaniment plays
 * within a chord create no inversion (Kostka, Payne & Almén, p. 115), and a chord begun over a held bass outside it is named without one (p. 210).
 * Nor does a bass struck between beats, or one above the real bass already heard under the chord, which belong to such a figure.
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
  nextInLine,
  noteOf,
  previousInLine,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { BEAT_WEIGHT } from "#state/harmonicAnalysis/engine/observations/metricWeight.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  isStep,
  nameOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  memberIndexOf,
  pitchClassesOf,
  symbolOf,
  wordsWithArticle,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/*
 * A bass struck later within a chord gives it a new inversion only on a beat, and only at or below the real bass already heard under it.
 * The real bass of a broken figure is told by its metric placement and its register (Kostka, Payne & Almén, p. 134).
 * The higher notes the left hand plays within one harmony fill in the chord as inner voices and create no inversion,
 * and an arpeggiation up from the primary bass note is shown with arabic numerals or not at all (p. 115).
 * Only a member struck on a beat within the chord's span sets that real bass.
 * A bass held over from before the chord began, or struck between beats, gives the chord its member until the real bass arrives.
 * Where the chord begins over a bass the ear only carries through a rest, a member struck below it within the chord's first beat is the chord's real bass
 * from where the chord begins, by register (p. 134): the arpeggiation rises from it, and the figure's higher notes are inner voices (p. 115).
 * Once that member is heard, the chord is heard over it from where it begins.
 * A higher bass struck on a downbeat takes the place of a real bass struck off one, as the primary bass note of its measure (pp. 115, 134):
 * so a cadential six-four on the downbeat after a tonic in first inversion is heard over its own bass.
 * A higher bass on the chord's fifth is the real bass, too, where the chord that follows is the root-position dominant over that fifth,
 * sounding in the same voice as the dominant begins, with no lower bass between them, and the fifth falls on a beat at least as strong as the dominant's.
 * The six-four then resolves over its bass as a cadential six-four does, on a stronger beat than the V,
 * or on the weak second beat of a triple measure before a V on the third (pp. 135–136).
 * A bass arpeggiation that reaches the fifth on a weaker beat than the V, or falls silent before it, leaves the chord as it was (p. 134).
 */

/** The dominant that follows a chord: the event it begins at, and the note in the bass there. */
type Dominant = Readonly<{ from: number; noteId: number }>;

/**
 * The bass under the chord from each event where the note in the bass changes, with the member each gives the chord.
 * `dominant` is the chord that follows it, once heard, where that chord is the dominant that would resolve this one as a six-four.
 */
export function bassesUnder(
  heard: Heard,
  chord: Chord,
  stretches: readonly BassStretch[],
  dominant?: Dominant,
): readonly BassUnder[] {
  const byRegister = bassesHeard(heard, chord, stretches, undefined);
  const sixFour =
    dominant === undefined ? undefined : sixFourBassOf(heard, chord, stretches);
  if (
    sixFour === undefined ||
    dominant === undefined ||
    !isResolvedOver(heard, chord, sixFour, dominant)
  )
    return byRegister;
  const resolved = bassesHeard(heard, chord, stretches, sixFour);
  return resolved.at(-1)?.member === FIFTH ? resolved : byRegister;
}

const FIFTH = 2;

/**
 * Whether the dominant begins over the chord's fifth, sounding in the six-four bass's voice as it begins,
 * on a beat no stronger than the one the six-four's bass was struck on.
 */
function isResolvedOver(
  heard: Heard,
  chord: Chord,
  sixFourBass: number,
  dominant: Dominant,
): boolean {
  const bass = noteOf(heard, sixFourBass);
  const under = noteOf(heard, dominant.noteId);
  return (
    bass !== undefined &&
    under !== undefined &&
    under.pitchClass === pitchClassesOf(chord)[FIFTH] &&
    under.hand === bass.hand &&
    under.voice === bass.voice &&
    under.end >= (eventOf(heard, dominant.from)?.onset ?? under.end) &&
    weightAt(heard, bass.eventIndex) >= weightAt(heard, dominant.from)
  );
}

function weightAt(heard: Heard, event: number): number {
  return eventOf(heard, event)?.metricWeight ?? 0;
}

type BassStretch = Readonly<{ from: number; noteId: number | undefined }>;

/** The bass under the chord at each change, heard by register, except that the six-four's bass, if given, is a real bass whatever its register. */
function bassesHeard(
  heard: Heard,
  chord: Chord,
  stretches: readonly BassStretch[],
  sixFourNoteId: number | undefined,
): readonly BassUnder[] {
  const found: BassUnder[] = [];
  const start = stretches[0]?.from ?? 0;
  const opening = heldOpeningOf(heard, stretches);
  let real = openingRealBassOf(heard, stretches);
  let giver: ObservedNote | undefined;
  for (const { from, noteId } of stretches) {
    const note = noteId === undefined ? undefined : noteOf(heard, noteId);
    const fromStart =
      note !== undefined &&
      found.length > 0 &&
      isStruckUnderHeldOpening(note, opening, real)
        ? memberIndexOf(chord, note.pitchClass)
        : undefined;
    if (fromStart !== undefined && note !== undefined) {
      found.splice(0, found.length, {
        from: start,
        noteId: note.id,
        member: fromStart,
        realNoteId: note.id,
      });
      real = note;
    }
    const last = found.at(-1);
    const own =
      fromStart ??
      (note !== undefined &&
      (last === undefined ||
        noteId === sixFourNoteId ||
        isHeardOver(heard, from, note, real))
        ? memberIndexOf(chord, note.pitchClass)
        : undefined);
    if (own !== undefined) giver = note;
    if (
      own !== undefined &&
      note !== undefined &&
      isRealBass(heard, note, start)
    )
      real = note;
    const member = own ?? last?.member ?? 0;
    const realNoteId =
      note === undefined ? undefined : realBassOf(heard, note, giver).id;
    if (last === undefined || last.noteId !== noteId || last.member !== member)
      found.push({ from, noteId, member, realNoteId });
  }
  return found;
}

/** A bass held only in the ear under a chord as it begins, and the time at which the chord's first beat ends. */
type HeldOpening = Readonly<{
  held: ObservedNote;
  start: number;
  firstBeatEnd: number;
}>;

/**
 * The bass under the chord as it begins, where it was struck before the chord and no longer sounds there:
 * a figure's last note that the ear carries through a rest, which has the chord's metric placement but neither its duration nor its register.
 */
function heldOpeningOf(
  heard: Heard,
  stretches: readonly BassStretch[],
): HeldOpening | undefined {
  const first = stretches[0];
  const held =
    first?.noteId === undefined ? undefined : noteOf(heard, first.noteId);
  const event = first === undefined ? undefined : eventOf(heard, first.from);
  if (
    first === undefined ||
    held === undefined ||
    event === undefined ||
    held.eventIndex >= first.from ||
    held.end > event.onset
  )
    return undefined;
  return {
    held,
    start: first.from,
    firstBeatEnd: event.onset + event.beatLength,
  };
}

/**
 * The real bass heard under the chord from where it begins, where an earlier hearing has already set it there:
 * a first bass struck after the chord begins, which only a member struck below a bass held in the ear becomes.
 */
function openingRealBassOf(
  heard: Heard,
  stretches: readonly BassStretch[],
): ObservedNote | undefined {
  const first = stretches[0];
  if (first?.noteId === undefined) return undefined;
  const note = noteOf(heard, first.noteId);
  return note !== undefined && note.eventIndex > first.from ? note : undefined;
}

/**
 * Whether a note is struck within the chord's first beat below the bass held only in the ear as it begins, and below any real bass heard since:
 * the lowest note of the chord's first beat, which is its real bass by register (Kostka, Payne & Almén, p. 134).
 */
function isStruckUnderHeldOpening(
  note: ObservedNote,
  opening: HeldOpening | undefined,
  real: ObservedNote | undefined,
): boolean {
  return (
    opening !== undefined &&
    note.eventIndex >= opening.start &&
    note.onset < opening.firstBeatEnd &&
    note.midi <
      Math.min(opening.held.midi, real?.midi ?? Number.POSITIVE_INFINITY)
  );
}

/**
 * The real bass under a chord where the given note is in the bass, given the bass that gave the chord its member.
 * A higher note only fills in the chord as an inner voice (Kostka, Payne & Almén, p. 115), unless it takes part in passing motion (p. 186):
 * a bass part that carries a melodic line is still the bass, though its notes give no inversion (p. 134).
 * A note of the same name as the bass carries the bass on an octave or more higher, and leaves the chord's inversion as it was.
 */
function realBassOf(
  heard: Heard,
  note: ObservedNote,
  giver: ObservedNote | undefined,
): ObservedNote {
  return giver !== undefined &&
    note.midi > giver.midi &&
    note.pitchClass !== giver.pitchClass &&
    !isInPassingMotion(heard, note)
    ? giver
    : note;
}

/** Whether the note passes by step between the notes on either side of it in its line, or is one of those notes. */
function isInPassingMotion(heard: Heard, note: ObservedNote): boolean {
  const before = previousInLine(heard, note);
  const after = nextInLine(heard, note);
  return (
    isPassing(heard, note) ||
    (before !== undefined && isPassing(heard, before)) ||
    (after !== undefined && isPassing(heard, after))
  );
}

/** Whether the note is approached by step and left by step in the same direction, as a passing tone is (Kostka, Payne & Almén, p. 186). */
function isPassing(heard: Heard, note: ObservedNote): boolean {
  const before = previousInLine(heard, note);
  const after = nextInLine(heard, note);
  return (
    before !== undefined &&
    after !== undefined &&
    isStep(before.midi, note.midi) &&
    isStep(note.midi, after.midi) &&
    Math.sign(note.midi - before.midi) === Math.sign(after.midi - note.midi)
  );
}

/**
 * The notes the chords hear in the bass above their real bass, which only fill them in as inner voices (Kostka, Payne & Almén, p. 115),
 * leaving out any that one of them hears as its real bass.
 */
export function innerNoteIdsOf(
  chords: readonly ChordHypothesis[],
): ReadonlySet<number> {
  const basses = chords.flatMap((chord) => chord.basses);
  const reals = new Set(basses.map((each) => each.realNoteId));
  return new Set(
    basses.flatMap(({ noteId, realNoteId }) =>
      noteId === undefined || noteId === realNoteId || reals.has(noteId)
        ? []
        : [noteId],
    ),
  );
}

/** The latest note in the bass on the chord's fifth that was struck on a beat within the chord's span, if there is one. */
function sixFourBassOf(
  heard: Heard,
  chord: Chord,
  stretches: readonly BassStretch[],
): number | undefined {
  const start = stretches[0]?.from ?? 0;
  const fifth = pitchClassesOf(chord)[FIFTH];
  let found: number | undefined;
  for (const { noteId } of stretches) {
    const note = noteId === undefined ? undefined : noteOf(heard, noteId);
    if (
      note !== undefined &&
      note.pitchClass === fifth &&
      isRealBass(heard, note, start)
    )
      found = noteId;
  }
  return found;
}

/** Whether a bass struck later within a chord gives it a new member, over the real bass heard under it so far. */
function isHeardOver(
  heard: Heard,
  event: number,
  note: ObservedNote,
  real: ObservedNote | undefined,
): boolean {
  if (!isOnBeat(heard, event)) return false;
  return (
    real === undefined ||
    note.midi <= real.midi ||
    (isDownbeat(heard, event) && !isDownbeat(heard, real.eventIndex))
  );
}

function isDownbeat(heard: Heard, event: number): boolean {
  const found = eventOf(heard, event);
  return found !== undefined && found.onset === found.measureStart;
}

function isOnBeat(heard: Heard, event: number): boolean {
  return (eventOf(heard, event)?.metricWeight ?? 0) >= BEAT_WEIGHT;
}

/** Whether a bass sets the real bass of a chord that begins at the given event: struck on a beat within its span. */
function isRealBass(heard: Heard, note: ObservedNote, start: number): boolean {
  return note.eventIndex >= start && isOnBeat(heard, note.eventIndex);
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
