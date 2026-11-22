/**
 * The old chord kept through the beat: where the chord the ranking prefers opens on a beat over a bass that belongs to the chord before,
 * and the notes there that tell the two apart are possible accented dissonances that resolve by step within the beat,
 * the chord before is offered behind the new one (see `chordsBehind.ts`) from the beat up to the first of those resolutions.
 * Suspensions, accented passing tones and accented neighbour tones can delay the appearance of a chord's tones (Burstein & Straus, *Concise Introduction to Tonal Harmony*, p. 291),
 * so where the new chord's tones arrive is a matter of hearing. Temperley's strong beat rule weighs where the change falls but does not settle it (*Cognition*, p. 151).
 * The dissonances counted are those of Kostka, Payne & Almén's table (p. 186) that are left by step: the suspension, approached by the same tone and left by step down,
 * and the appoggiatura, passing tone and neighbour tone, approached by leap or by step and left by step.
 * They are the notes sounding at the beat that are not members of the new chord and resolve so, and every note struck there that is not a member of the chord before, which must resolve so.
 * The chord before holds only the notes sounding over its stretch that are its members, and none outside it may be struck after the beat before the resolution.
 * Ending at the resolution follows the source: the delayed chord tones appear there.
 */
import type { BehindRule } from "#state/harmonicAnalysis/engine/chordsBehind.ts";
import {
  type Heard,
  nextInLine,
  noteOf,
  previousInLine,
  soundingAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type {
  ObservedEvent,
  ObservedNote,
} from "#state/harmonicAnalysis/observations/observations.ts";
import { isStep } from "#state/harmonicAnalysis/observations/pitch.ts";
import {
  type Chord,
  chordId,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/** Times closer than this are the same time. */
const TOLERANCE = 1 / 1024;

export const behindOldChord: BehindRule = {
  name: "oldChordThroughBeat",
  offerOf: (heard, leader, _key, before) => {
    if (before === undefined || chordId(before.chord) === chordId(leader.chord))
      return undefined;
    const bass = noteOf(
      heard,
      leader.basses.find((each) => each.from === leader.start)?.noteId ?? -1,
    );
    const event = heard.events[leader.start];
    if (
      event === undefined ||
      !isBeatStart(event) ||
      bass === undefined ||
      !isMember(before.chord, bass)
    )
      return undefined;
    const kept = keptThroughBeat(
      heard,
      leader.start,
      before.chord,
      leader.chord,
    );
    if (kept === undefined) return undefined;
    return {
      chord: before.chord,
      reason: {
        condition:
          "The notes that tell the new chord from this one at the beat are accented dissonances that resolve by step within the beat, over a bass of this chord.",
        isMet: true,
        noteIds: kept.noteIds,
      },
    };
  },
  endOf: (heard, leader, chord) =>
    keptThroughBeat(heard, leader.start, chord, leader.chord)?.end,
  membersOf: (heard, companion, end) => {
    const onset = heard.events[companion.start]?.onset ?? heard.time;
    return heard.notes
      .filter(
        (note) =>
          (end === undefined || note.eventIndex < end) &&
          (note.eventIndex >= companion.start ||
            note.end > onset + TOLERANCE) &&
          isMember(companion.chord, note),
      )
      .map((note) => note.id);
  },
};

/**
 * Where the old chord stops holding through the beat at the event given, the first resolution of the dissonances there, with those dissonances,
 * if the notes there are the old chord's members and dissonances that resolve within the beat, and some note there delays a tone of the new chord.
 */
function keptThroughBeat(
  heard: Heard,
  start: number,
  old: Chord,
  next: Chord,
): Readonly<{ end: number; noteIds: readonly number[] }> | undefined {
  const at = heard.events[start];
  if (at === undefined) return undefined;
  const beatEnd = at.onset + at.beatLength - TOLERANCE;
  const sounding = soundingAt(heard, start);
  const resolutionOf = (note: ObservedNote) =>
    resolution(heard, note, start, beatEnd);
  const foreign = sounding.filter((note) => !isMember(old, note));
  if (foreign.some((note) => resolutionOf(note) === undefined))
    return undefined;
  const dissonances = sounding.filter(
    (note) =>
      !isMember(old, note) ||
      (!isMember(next, note) && resolutionOf(note) !== undefined),
  );
  if (dissonances.length === 0) return undefined;
  const end = Math.min(
    ...dissonances.map((note) => resolutionOf(note) ?? start),
  );
  const isStruckBetween = (note: ObservedNote) =>
    start < note.eventIndex && note.eventIndex < end;
  if (heard.notes.some((note) => isStruckBetween(note) && !isMember(old, note)))
    return undefined;
  return { end, noteIds: dissonances.map((note) => note.id) };
}

/**
 * The event where a note sounding at the beat resolves as an accented dissonance, if it does within the beat:
 * the next note in its line, a step away, and a step down where the note is held over or struck again at the same pitch, as a suspension is.
 * A note struck at the beat with no note before it in its line is approached in no way the table names, so it resolves nowhere.
 */
function resolution(
  heard: Heard,
  note: ObservedNote,
  start: number,
  beatEnd: number,
): number | undefined {
  const after = nextInLine(heard, note);
  if (
    after === undefined ||
    !isStep(note.midi, after.midi) ||
    after.onset >= beatEnd
  )
    return undefined;
  const approach = previousInLine(heard, note);
  const isHeldOver = note.eventIndex < start;
  if (!isHeldOver && approach === undefined) return undefined;
  const isSameTone = isHeldOver || approach?.midi === note.midi;
  return isSameTone && after.midi > note.midi ? undefined : after.eventIndex;
}

function isMember(chord: Chord, note: ObservedNote): boolean {
  return pitchClassesOf(chord).includes(note.pitchClass);
}

function isBeatStart({ onset, measureStart, beatLength }: ObservedEvent) {
  const beats = (onset - measureStart) / beatLength;
  return Math.abs(beats - Math.round(beats)) * beatLength < TOLERANCE;
}
