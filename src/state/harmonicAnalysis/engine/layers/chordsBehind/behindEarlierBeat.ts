/**
 * The earlier beginning: the chord the ranking prefers, heard as well from an earlier beat start up to one measure before the event where it opened,
 * offered behind it (see `chordsBehind.ts`), where the meter accents that beat more strongly than the opening,
 * every note sounding from that beat up to the opening is a member of the chord, a dissonance that delays one, or a weaker ornamental note, and some note sounds throughout.
 * Chord spans are preferred to begin on strong beats, which places changes of chord on the meter (Temperley, *Cognition*, p. 151),
 * and a change of chord costs less the stronger the beat it falls on (p. 157),
 * so the chord may be heard from a stronger beat over notes it shares with the chord before, ahead of the notes that tell it apart.
 * Suspensions, accented passing tones and accented neighbour tones can delay the appearance of a chord's tones (Burstein & Straus, *Concise Introduction to Tonal Harmony*, p. 291),
 * and a retardation can as well, most often the leading tone held over the tonic's bass at a cadence (Kostka, Payne & Almén, p. 198).
 * A retardation, like a suspension, holds on to a tone after the other parts have moved on to the next chord (pp. 195, 198),
 * so it counts only where some member of the chord is struck on that beat at a pitch that was not sounding just before.
 * A dissonance needs only to be closely followed by a note a step away, however it is approached, which takes in unprepared neighbours and appoggiaturas
 * (Temperley, *Cognition*, p. 153). So a note that is not a member may sound there too, where it is struck on that beat or held into it,
 * and its voice moves by step to a member of the chord by the time the chord opened (see `accentedDissonance.ts`), and the note in the bass at that beat is a member.
 * Where its line has no next note, as an inner voice of a block chord often has none, a member struck a step from it once it has stopped is taken as its resolution.
 * The same rule prefers ornamental dissonances that are metrically weak (p. 154), so a note outside the chord struck after that beat, on a weaker part of it, may sound there as well,
 * where its voice moves on by step closely after it: by the time the chord opened, or within a beat of the note (p. 152 measures how closely as the time from the note to the step; one beat is a choice of the analysis).
 * The rule leaves out escape tones, which are approached but not followed by step (p. 153), so one may sound there too:
 * a note reached by step and left by leap in the other direction, usually shorter than a beat and unaccented (Kostka, Payne & Almén, p. 207),
 * here struck after that beat on a weaker part of it and lasting less than a beat.
 * Of the beats that qualify, the chord is offered from the one the meter accents most strongly, as p. 157 prefers, and of those equally strong, the earliest.
 * The bass there may also be a pedal point beneath the chord, with its doublings in other octaves: a tonic or dominant that began as the root of a chord before and stays in the bass, held or struck again (see `isPedalOnPath`),
 * since the chords above a pedal need not hold it, and seem to embellish it rather than it them (Kostka, Payne & Almén, p. 210; Burstein & Straus, p. 286).
 * A chord heard from before a rest would rest on no notes there, so none reaches back over one.
 * The notes an augmented sixth chord shares with the chord before do not make it heard: it is heard only from where its augmented sixth sounds over its bass (see `augmentedSixthHeard.ts`).
 * Reaching back one measure at most is a choice of the analysis. The chord offered ends where the chord it is offered behind ends.
 */

import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isAugmentedSixthHeardAt } from "#state/harmonicAnalysis/engine/layers/chordsBehind/augmentedSixthHeard.ts";
import type { BehindRule } from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import {
  delayingResolutionOf,
  isRetardation,
} from "#state/harmonicAnalysis/engine/layers/embellishments/accentedDissonance.ts";
import { isPedalOnPath } from "#state/harmonicAnalysis/engine/layers/embellishments/pedalHypotheses.ts";
import {
  bassAt,
  type Heard,
  nextInLine,
  previousInLine,
  soundingAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type {
  ObservedEvent,
  ObservedNote,
} from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  isStep,
  nameOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  spelledMembers,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";

/** Times closer than this are the same time. */
const TOLERANCE = 1 / 1024;

export const behindEarlierBeat: BehindRule = {
  name: "earlierBeat",
  offerOf: (heard, leader, key, _before, chordAt) => {
    const pedalAt = pedalFinder(heard, leader.chord, key, chordAt);
    const start = earlierBeginningOf(heard, leader, pedalAt);
    if (start === undefined) return undefined;
    const between = soundingBetween(heard, start, leader.start);
    const members = membersAmong(leader.chord, between);
    return {
      chord: leader.chord,
      start,
      reason: {
        condition: conditionOf(
          members.length === between.length,
          pedalAt(start) !== undefined &&
            between.some((note) => note.pitchClass === pedalAt(start)),
        ),
        isMet: true,
        noteIds: members.map((note) => note.id),
      },
    };
  },
  endOf: () => undefined,
};

function conditionOf(isAllMembers: boolean, isOverPedal: boolean): string {
  const heardFrom =
    "Every note heard from this stronger beat up to where the chord was heard to begin is one of its members";
  if (isOverPedal)
    return `${heardFrom}, a dissonance that resolves into one, or the pedal point in the bass beneath it.`;
  return isAllMembers
    ? `${heardFrom}.`
    : `${heardFrom}, or a dissonance that resolves into one.`;
}

/** The pitch class of the pedal point beneath the chord at a beat, where the bass there is one and is not a member of the chord. */
function pedalFinder(
  heard: Heard,
  chord: Chord,
  key: Key | undefined,
  chordAt: (event: number) => ChordHypothesis | undefined,
): (beat: number) => number | undefined {
  return (beat) => {
    const bass = bassAt(heard, beat);
    return bass !== undefined &&
      !isMember(chord, bass) &&
      isPedalOnPath(heard, { note: bass, event: beat }, key, chordAt)
      ? bass.pitchClass
      : undefined;
  };
}

/** The beat the chord is heard from before where it opened, if one qualifies: the one the meter accents most strongly, and of those, the earliest. */
function earlierBeginningOf(
  heard: Heard,
  { chord, start }: ChordHypothesis,
  pedalAt: (beat: number) => number | undefined,
): number | undefined {
  let found: number | undefined;
  for (const beat of earlierBeatStarts(heard, start)) {
    if (!isHeardFromBeat(heard, chord, { beat, start }, pedalAt(beat))) break;
    if (
      weightOf(heard, beat) > weightOf(heard, start) &&
      isAugmentedSixthHeardAt(heard, chord, beat) &&
      (found === undefined || weightOf(heard, beat) >= weightOf(heard, found))
    )
      found = beat;
  }
  return found;
}

/**
 * Whether the chord can be heard from the beat up to the event where it opened:
 * some note sounds throughout, and every note sounding is a member of the chord, a dissonance that delays one, a weaker ornamental note,
 * or of the pitch class of the pedal point beneath it there, where one is given.
 */
export function isHeardFromBeat(
  heard: Heard,
  chord: Chord,
  { beat, start }: Readonly<{ beat: number; start: number }>,
  pedal?: number,
): boolean {
  return (
    isSoundingThroughout(heard, beat, start) &&
    soundingBetween(heard, beat, start).every(
      (note) =>
        isMember(chord, note) ||
        note.pitchClass === pedal ||
        isDelayingTone(heard, note, { chord, beat, start }) ||
        isWeakDissonance(heard, note, { beat, start }) ||
        isEscapeTone(heard, note, beat),
    )
  );
}

/** Whether a note struck after the beat, on a weaker part of it and for less than a beat, is reached by step in its line and left by leap the other way. */
function isEscapeTone(heard: Heard, note: ObservedNote, beat: number): boolean {
  const before = previousInLine(heard, note);
  const after = nextInLine(heard, note);
  const at = heard.events[note.eventIndex];
  return (
    at !== undefined &&
    before !== undefined &&
    after !== undefined &&
    note.eventIndex > beat &&
    weightOf(heard, note.eventIndex) < weightOf(heard, beat) &&
    note.end - at.onset < at.beatLength - TOLERANCE &&
    isStep(before.midi, note.midi) &&
    Math.abs(after.midi - note.midi) > 2 &&
    Math.sign(after.midi - note.midi) !== Math.sign(note.midi - before.midi)
  );
}

/**
 * Whether a note outside the chord, sounding from the beat up to where the chord opened, delays one of its tones:
 * struck on the beat or held into it, above the bass there, and its voice moving by step to a member by the time the chord opened.
 */
function isDelayingTone(
  heard: Heard,
  note: ObservedNote,
  {
    chord,
    beat,
    start,
  }: Readonly<{ chord: Chord; beat: number; start: number }>,
): boolean {
  if (note.eventIndex > beat || note.id === bassAt(heard, beat)?.id)
    return false;
  const after =
    nextInLine(heard, note) === undefined
      ? memberAStepFrom(heard, note, { chord, beat, start })
      : delayingResolutionOf(heard, note, start);
  return (
    after !== undefined &&
    after.eventIndex <= start &&
    isMember(chord, after) &&
    (!isRetardation(heard, note, beat, after) ||
      hasMovedOnTo(heard, chord, beat))
  );
}

/**
 * A member of the chord struck a step from the note after the beat and by where the chord opened, where the note has stopped by then.
 * An inner voice of a block chord often has no next note in its line, so the voice that takes it on cannot be read,
 * and a dissonance needs only to be closely followed by a note a step away (Temperley, *Cognition*, p. 153).
 */
function memberAStepFrom(
  heard: Heard,
  note: ObservedNote,
  {
    chord,
    beat,
    start,
  }: Readonly<{ chord: Chord; beat: number; start: number }>,
): ObservedNote | undefined {
  const opening = heard.events[start]?.onset ?? heard.time;
  if (note.end > opening + TOLERANCE) return undefined;
  return heard.notes.find(
    (each) =>
      each.eventIndex > beat &&
      each.eventIndex <= start &&
      isStep(note.midi, each.midi) &&
      isMember(chord, each),
  );
}

/**
 * Whether a note outside the chord, struck after the beat on a weaker part of it and before where the chord opened, is ornamental:
 * its voice moves on by step by the time the chord opened or within a beat of the note, as the ornamental dissonance rule prefers of a dissonance, metrically weak or not.
 */
function isWeakDissonance(
  heard: Heard,
  note: ObservedNote,
  { beat, start }: Readonly<{ beat: number; start: number }>,
): boolean {
  return (
    note.eventIndex > beat &&
    weightOf(heard, note.eventIndex) < weightOf(heard, beat) &&
    delayingResolutionOf(heard, note, closelyAfter(heard, note, start)) !==
      undefined
  );
}

/** The last event heard that begins less than a beat after the note, or the event given, where that is later. */
function closelyAfter(heard: Heard, note: ObservedNote, start: number): number {
  const at = heard.events[note.eventIndex];
  if (at === undefined) return start;
  let until = start;
  while (
    until < heard.eventIndex &&
    (heard.events[until + 1]?.onset ?? Number.POSITIVE_INFINITY) <
      at.onset + at.beatLength - TOLERANCE
  )
    until++;
  return until;
}

/** Whether some member of the chord is struck at the beat at a pitch that was not sounding at the event before. */
function hasMovedOnTo(heard: Heard, chord: Chord, beat: number): boolean {
  const before = new Set(soundingAt(heard, beat - 1).map((note) => note.midi));
  return soundingAt(heard, beat).some(
    (note) =>
      note.eventIndex === beat &&
      isMember(chord, note) &&
      !before.has(note.midi),
  );
}

function isMember(chord: Chord, note: ObservedNote): boolean {
  return spelledMembers(chord).map(nameOf).includes(nameOf(note.spelling));
}

export function weightOf(heard: Heard, event: number): number {
  return heard.events[event]?.metricWeight ?? 0;
}

/** The events before the given one that begin a beat, less than one measure before it, latest first. */
export function earlierBeatStarts(
  heard: Heard,
  event: number,
): readonly number[] {
  const at = heard.events[event];
  if (at === undefined) return [];
  const earliest = at.onset - at.measureLength + TOLERANCE;
  const isBeatStart = ({ onset, measureStart, beatLength }: ObservedEvent) => {
    const beats = (onset - measureStart) / beatLength;
    return Math.abs(beats - Math.round(beats)) * beatLength < TOLERANCE;
  };
  const found: number[] = [];
  for (let index = event - 1; index >= 0; index--) {
    const each = heard.events[index];
    if (each === undefined || each.onset < earliest) break;
    if (isBeatStart(each)) found.push(index);
  }
  return found;
}

/**
 * Whether some note sounds at every moment from the first event up to the second.
 * Events are the moments where notes begin, so a rest between them is a stretch where every note sounding at one event has ended before the next.
 */
function isSoundingThroughout(
  heard: Heard,
  from: number,
  until: number,
): boolean {
  for (let event = from; event < until; event++) {
    const next = heard.events[event + 1]?.onset ?? heard.time;
    const lastEnd = Math.max(
      Number.NEGATIVE_INFINITY,
      ...soundingAt(heard, event).map((note) => note.end),
    );
    if (lastEnd < next - TOLERANCE) return false;
  }
  return true;
}

/** The notes sounding from the first event up to the second, not including the notes struck there. */
export function soundingBetween(
  heard: Heard,
  from: number,
  until: number,
): readonly ObservedNote[] {
  const onset = heard.events[from]?.onset ?? heard.time;
  return heard.notes.filter(
    (note) =>
      note.eventIndex < until &&
      (note.eventIndex >= from || note.end > onset + TOLERANCE),
  );
}

export function membersAmong(
  chord: Chord,
  notes: readonly ObservedNote[],
): readonly ObservedNote[] {
  return notes.filter((note) => isMember(chord, note));
}
