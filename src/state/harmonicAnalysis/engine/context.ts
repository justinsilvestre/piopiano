/** An interpretation together with the music heard so far, with the lookups every detector needs. */
import type {
  Interpretation,
  Segment,
} from "#state/harmonicAnalysis/engine/interpretation.ts";
import {
  type Heard,
  soundingAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import type { PitchClass } from "#state/harmonicAnalysis/observations/pitch.ts";
import {
  memberIndexOf,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  type Numeral,
  numeralOf,
} from "#state/harmonicAnalysis/patterns/numeral.ts";

export type Context = Readonly<{
  heard: Heard;
  interpretation: Interpretation;
  /** For each event heard, the index of the segment it falls in. */
  segmentIndexByEvent: readonly number[];
  pitchClassesBySegment: readonly ReadonlySet<PitchClass>[];
  /** For each segment, the notes that begin within it. */
  notesBySegment: readonly (readonly ObservedNote[])[];
  /** The notes outside the chord of the span they begin in. */
  nonChordTones: readonly ObservedNote[];
  /** Each segment's Roman numeral, once asked for. */
  numerals: Map<number, Numeral | undefined>;
}>;

export function contextOf(
  heard: Heard,
  interpretation: Interpretation,
): Context {
  const segmentIndexByEvent: number[] = [];
  let segmentIndex = 0;
  for (let event = 0; event <= heard.eventIndex; event++) {
    while (
      (interpretation.segments[segmentIndex + 1]?.start ?? Infinity) <= event
    )
      segmentIndex++;
    segmentIndexByEvent.push(segmentIndex);
  }
  const notesBySegment: ObservedNote[][] = interpretation.segments.map(
    () => [],
  );
  for (const note of heard.notes)
    notesBySegment[segmentIndexByEvent[note.eventIndex] ?? 0]?.push(note);
  const pitchClassesBySegment = interpretation.segments.map(
    (segment) => new Set(pitchClassesOf(segment.chord)),
  );
  return {
    heard,
    interpretation,
    segmentIndexByEvent,
    pitchClassesBySegment,
    notesBySegment,
    nonChordTones: heard.notes.filter(
      (note) =>
        !pitchClassesBySegment[segmentIndexByEvent[note.eventIndex] ?? 0]?.has(
          note.pitchClass,
        ),
    ),
    numerals: new Map(),
  };
}

/**
 * The context of an interpretation at the latest event, worked out from the context of the interpretation it extends at the event before.
 * The interpretation must have the same segments, or those and one more that starts at the latest event.
 */
export function extendedContext(
  parent: Context,
  heard: Heard,
  interpretation: Interpretation,
): Context {
  const isNewSegment =
    interpretation.segments.length > parent.interpretation.segments.length;
  const latest = interpretation.segments.length - 1;
  const segment = interpretation.segments[latest];
  const pitchClassesBySegment =
    isNewSegment && segment !== undefined
      ? [
          ...parent.pitchClassesBySegment,
          new Set(pitchClassesOf(segment.chord)),
        ]
      : parent.pitchClassesBySegment;
  const struck = heard.notes.filter(
    (note) => note.eventIndex === heard.eventIndex,
  );
  const chordPitchClasses = pitchClassesBySegment[latest];
  const notesBySegment = isNewSegment
    ? [...parent.notesBySegment, struck]
    : [
        ...parent.notesBySegment.slice(0, latest),
        [...(parent.notesBySegment[latest] ?? []), ...struck],
      ];
  return {
    heard,
    interpretation,
    segmentIndexByEvent: [...parent.segmentIndexByEvent, latest],
    pitchClassesBySegment,
    notesBySegment,
    nonChordTones: [
      ...parent.nonChordTones,
      ...struck.filter((note) => !chordPitchClasses?.has(note.pitchClass)),
    ],
    numerals: new Map(),
  };
}

export function segmentIndexOf(context: Context, note: ObservedNote): number {
  return context.segmentIndexByEvent[note.eventIndex] ?? 0;
}

export function segmentOf(
  context: Context,
  note: ObservedNote,
): Segment | undefined {
  return context.interpretation.segments[segmentIndexOf(context, note)];
}

/** Whether the note belongs to the chord of the span in which it begins. */
export function isChordTone(context: Context, note: ObservedNote): boolean {
  return (
    context.pitchClassesBySegment[segmentIndexOf(context, note)]?.has(
      note.pitchClass,
    ) ?? false
  );
}

/** The event after the segment's last, which is one past the latest event heard while the segment is still going on. */
export function segmentEnd(context: Context, index: number): number {
  return (
    context.interpretation.segments[index + 1]?.start ??
    context.heard.eventIndex + 1
  );
}

export function isClosed(context: Context, index: number): boolean {
  return index < context.interpretation.segments.length - 1;
}

/** The notes that begin within the segment. */
export function notesOf(
  context: Context,
  index: number,
): readonly ObservedNote[] {
  return context.notesBySegment[index] ?? [];
}

/**
 * The segment's bass: the lowest left-hand note sounding as it starts, or failing that, the first left-hand note struck within it.
 * A segment with no left-hand note has no bass.
 */
export function bassOf(
  context: Context,
  index: number,
): ObservedNote | undefined {
  const start = context.interpretation.segments[index]?.start ?? 0;
  const atStart = soundingAt(context.heard, start)
    .filter((note) => note.hand === "LeftHand")
    .at(-1);
  if (atStart !== undefined) return atStart;
  const struck = notesOf(context, index).filter(
    (note) => note.hand === "LeftHand",
  );
  const firstEvent = struck[0]?.eventIndex;
  return struck.filter((note) => note.eventIndex === firstEvent).at(-1);
}

/** Which member of its chord the segment's bass is, counting from 0 for the root, or 0 when there is no bass or it is not in the chord. */
export function bassMemberOf(context: Context, index: number): number {
  const segment = context.interpretation.segments[index];
  const bass = bassOf(context, index);
  if (segment === undefined || bass === undefined) return 0;
  return memberIndexOf(segment.chord, bass.pitchClass) ?? 0;
}

export function numeralOfSegment(
  context: Context,
  index: number,
): Numeral | undefined {
  if (context.numerals.has(index)) return context.numerals.get(index);
  const segment = context.interpretation.segments[index];
  const numeral =
    segment === undefined
      ? undefined
      : numeralOf(segment.chord, segment.key, bassMemberOf(context, index));
  context.numerals.set(index, numeral);
  return numeral;
}

/** When an event already heard begins, or undefined for one not yet heard. */
export function timeOfEvent(
  context: Context,
  eventIndex: number,
): number | undefined {
  return eventIndex <= context.heard.eventIndex
    ? context.heard.events[eventIndex]?.onset
    : undefined;
}
