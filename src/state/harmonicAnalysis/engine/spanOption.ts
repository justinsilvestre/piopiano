/**
 * Span options: the ways of hearing the music from an event on, as one chord in one key, until the next span begins.
 * The hard constraints every way of hearing the passage must meet are stated here. Each concerns one span, or a span and the one before it.
 */
import {
  type Heard,
  soundingAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  type Chord,
  chordId,
  chordsContaining,
  isSeventhChord,
  memberIndexOf,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  closelyRelated,
  isDiatonic,
  type Key,
  keyId,
} from "#state/harmonicAnalysis/patterns/key.ts";
import {
  type Numeral,
  numeralOf,
} from "#state/harmonicAnalysis/patterns/numeral.ts";

export type SpanOption = Readonly<{
  /** The event at which the span begins. */
  start: number;
  chord: Chord;
  key: Key;
  /** The lowest note sounding as the span begins. */
  bass: ObservedNote | undefined;
  /** Which member of the chord the bass is, counting from 0 for the root, or 0 when it is not in the chord. */
  bassMember: number;
  numeral: Numeral | undefined;
}>;

export function spanOptionOf(
  heard: Heard,
  start: number,
  chord: Chord,
  key: Key,
): SpanOption {
  const bass = soundingAt(heard, start).at(-1);
  const bassMember =
    bass === undefined ? 0 : (memberIndexOf(chord, bass.pitchClass) ?? 0);
  return {
    start,
    chord,
    key,
    bass,
    bassMember,
    numeral: numeralOf(chord, key, bassMember),
  };
}

/** The chords a span can begin with at the event: those with a note sounding there, and with their seventh sounding if they have one. */
export function chordsBeginningAt(
  heard: Heard,
  eventIndex: number,
): readonly Chord[] {
  const sounding = soundingAt(heard, eventIndex);
  const chords = new Set(
    sounding.flatMap((note) => chordsContaining(note.spelling)),
  );
  return [...chords].filter(
    (chord) =>
      !isSeventhChord(chord) ||
      sounding.some((note) => note.pitchClass === pitchClassesOf(chord)[3]),
  );
}

/** Whether the span can go on through the event: no note outside its chord, struck within the span and still sounding, is held onto a stronger beat. */
export function canGoOn(
  heard: Heard,
  option: SpanOption,
  eventIndex: number,
): boolean {
  const weight = heard.events[eventIndex]?.metricWeight ?? 0;
  return heldNotes(heard, option, eventIndex).every(
    (note) =>
      isChordTone(option, note) ||
      (heard.events[note.eventIndex]?.metricWeight ?? 0) >= weight,
  );
}

/** Whether the span can end where another begins at the event: every note struck within it and still sounding there is a chord tone. */
export function canEnd(
  heard: Heard,
  option: SpanOption,
  eventIndex: number,
): boolean {
  return heldNotes(heard, option, eventIndex).every((note) =>
    isChordTone(option, note),
  );
}

/** Whether one span can follow another: as a different harmony in the same key, or as a chord of a closely related key. */
export function canFollow(
  before: Pick<SpanOption, "chord" | "key">,
  after: Pick<SpanOption, "chord" | "key">,
): boolean {
  return keyId(before.key) === keyId(after.key)
    ? !isSameHarmony(before.chord, after.chord)
    : isDiatonic(after.chord, after.key) &&
        closelyRelated(before.key).some(
          (key) => keyId(key) === keyId(after.key),
        );
}

export function isChordTone(
  option: Pick<SpanOption, "chord">,
  note: ObservedNote,
): boolean {
  return pitchClassesOf(option.chord).includes(note.pitchClass);
}

/** The same chord, or one chord with the other's notes plus a seventh: two descriptions of one harmony. */
function isSameHarmony(first: Chord, second: Chord): boolean {
  if (chordId(first) === chordId(second)) return true;
  const firstMembers = pitchClassesOf(first);
  const secondMembers = pitchClassesOf(second);
  return (
    firstMembers[0] === secondMembers[0] &&
    (firstMembers.every((member) => secondMembers.includes(member)) ||
      secondMembers.every((member) => firstMembers.includes(member)))
  );
}

/** The notes struck within the span before the event that are still sounding at it. */
function heldNotes(
  heard: Heard,
  option: SpanOption,
  eventIndex: number,
): readonly ObservedNote[] {
  return soundingAt(heard, eventIndex).filter(
    (note) => note.eventIndex >= option.start && note.eventIndex < eventIndex,
  );
}
