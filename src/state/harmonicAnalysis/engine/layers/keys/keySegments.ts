/**
 * Temperley's segments of a passage, the stretches the key model scores (The Cognition of Basic Musical Structures, chapter 7):
 * the fastest metrical level longer than one second at the passage's tempo (p. 190),
 * with a short opening segment kept on its own only if it is at least half a regular one (p. 368, note 7).
 */
import type { HeardSegment } from "#state/harmonicAnalysis/engine/layers/keys/keyProfiles.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type {
  Observations,
  ObservedEvent,
  ObservedNote,
} from "#state/harmonicAnalysis/engine/observations/observations.ts";

/** Where the segments lie. Positions are in whole notes from the start of the passage: segment `s` runs from `starts[s]` to the next start, or to `end`. */
export type KeySegmentation = Readonly<{
  starts: readonly number[];
  end: number;
  secondsPerWhole: number;
  /** The segment each event falls in, by event index. */
  segmentOfEvent: readonly number[];
}>;

type Measure = Readonly<{ start: number; length: number }>;

type Kept = Readonly<{
  segmentation: KeySegmentation;
  /** When each event ends, as heard at that event. */
  eventEnds: readonly number[];
  /** For each segment, the notes that sound in it, by id. */
  notesBySegment: readonly (readonly number[])[];
}>;

const TOLERANCE = 1e-6;

const keptByPassage = new WeakMap<Observations, Kept>();

export function keySegmentationOf(observations: Observations): KeySegmentation {
  return keptOf(observations).segmentation;
}

/** A segment as heard, with the pitch class of the lowest of its notes, if it has any. */
export type HeardSegmentWithBass = HeardSegment &
  Readonly<{ bassPitchClass: number | undefined }>;

/**
 * The segment as heard up to the latest event: the pitch classes of the notes begun by then that sound in it, the lowest of those notes, and its length in seconds,
 * with the latest event's segment cut at that event's end. A segment after the latest event's is empty.
 */
export function heardSegmentOf(
  heard: Heard,
  segment: number,
): HeardSegmentWithBass {
  const { segmentation, eventEnds, notesBySegment } = keptOf(
    heard.observations,
  );
  const { starts, end, secondsPerWhole, segmentOfEvent } = segmentation;
  const latest = segmentOfEvent[heard.eventIndex] ?? -1;
  if (segment > latest)
    return { pitchClasses: 0, seconds: 0, bassPitchClass: undefined };
  const start = starts[segment] ?? end;
  const cut = Math.min(
    starts[segment + 1] ?? end,
    segment === latest ? (eventEnds[heard.eventIndex] ?? end) : Infinity,
  );
  let pitchClasses = 0;
  let bass: ObservedNote | undefined;
  for (const id of notesBySegment[segment] ?? []) {
    const note = heard.observations.notes[id];
    if (
      note === undefined ||
      note.eventIndex > heard.eventIndex ||
      note.onset >= cut - TOLERANCE
    )
      continue;
    pitchClasses |= 1 << note.pitchClass;
    if (bass === undefined || note.midi < bass.midi) bass = note;
  }
  return {
    pitchClasses,
    seconds: Math.max(0, cut - start) * secondsPerWhole,
    bassPitchClass: bass?.pitchClass,
  };
}

function keptOf(observations: Observations): Kept {
  const known = keptByPassage.get(observations);
  if (known !== undefined) return known;
  const segmentation = segmentationOf(observations.events);
  const kept = {
    segmentation,
    eventEnds: eventEndsOf(observations),
    notesBySegment: notesBySegmentOf(observations, segmentation),
  };
  keptByPassage.set(observations, kept);
  return kept;
}

/** Cuts the passage at the segment level, using the tempo, time signature and beat of its first event. */
function segmentationOf(events: readonly ObservedEvent[]): KeySegmentation {
  const first = events[0];
  const bpm = first !== undefined && first.bpm > 0 ? first.bpm : 120;
  const secondsPerWhole = 240 / bpm;
  const measureLength = first?.measureLength ?? 1;
  const level = levelOf(
    first?.beatLength ?? 0.25,
    measureLength,
    secondsPerWhole,
  );
  const measures = measuresOf(events);
  const last = measures.at(-1);
  const boundaries =
    level <= measureLength + TOLERANCE
      ? boundariesWithinMeasures(measures, measureLength, level)
      : boundariesAcrossMeasures(measures, measureLength, level);
  const unique = [
    ...new Set(boundaries.map((at) => Number(at.toFixed(6)))),
  ].sort((a, b) => a - b);
  const starts = withoutShortSegments(unique, level);
  return {
    starts,
    end: last === undefined ? 0 : last.start + last.length,
    secondsPerWhole,
    segmentOfEvent: segmentsOfEvents(events, starts),
  };
}

/** The fastest of the beat, two beats in an even meter of more than two beats, the measure, two measures and four measures that lasts more than a second. */
function levelOf(
  beat: number,
  measureLength: number,
  secondsPerWhole: number,
): number {
  const beatsPerMeasure = Math.round(measureLength / beat);
  const levels = [
    beat,
    ...(beatsPerMeasure % 2 === 0 && beatsPerMeasure > 2 ? [2 * beat] : []),
    measureLength,
    2 * measureLength,
    4 * measureLength,
  ];
  return (
    levels.find((each) => each * secondsPerWhole > 1 + TOLERANCE) ??
    4 * measureLength
  );
}

/**
 * The measures of the passage, from where its events' measures begin.
 * A gap between two known measure starts is filled with measures of the earlier one's length, since measures with no note begun in them still pass.
 */
function measuresOf(events: readonly ObservedEvent[]): readonly Measure[] {
  const lengthByStart = new Map(
    events.map((event) => [event.measureStart, event.measureLength]),
  );
  const starts = [...lengthByStart.keys()].sort((a, b) => a - b);
  return starts.flatMap((start, index) => {
    const length = lengthByStart.get(start) ?? 1;
    const next = starts[index + 1] ?? start + length;
    const measures: Measure[] = [];
    for (let at = start; at < next - TOLERANCE; at += length)
      measures.push({ start: at, length: Math.min(length, next - at) });
    return measures;
  });
}

function boundariesWithinMeasures(
  measures: readonly Measure[],
  measureLength: number,
  level: number,
): number[] {
  return measures.flatMap((measure) => {
    const measureEnd = measure.start + measure.length;
    // Full measures are cut from their start; a short measure is cut back from its end, so that its beats line up.
    const isShort = measure.length < measureLength - TOLERANCE;
    const origin = isShort
      ? measureEnd - Math.ceil(measure.length / level - TOLERANCE) * level
      : measure.start;
    const boundaries: number[] = [];
    for (let at = origin; at < measureEnd - TOLERANCE; at += level)
      boundaries.push(Math.max(at, measure.start));
    return boundaries;
  });
}

function boundariesAcrossMeasures(
  measures: readonly Measure[],
  measureLength: number,
  level: number,
): number[] {
  const perSegment = Math.round(level / measureLength);
  const boundaries: number[] = [];
  let count = 0;
  for (const measure of measures) {
    const isShort = measure.length < measureLength - TOLERANCE;
    if (isShort && count === 0) {
      boundaries.push(measure.start);
      continue;
    }
    if (count % perSegment === 0) boundaries.push(measure.start);
    count++;
  }
  return boundaries;
}

/** Joins a segment shorter than half the level to its neighbor: the opening one to the next, any other to the one before. */
function withoutShortSegments(
  boundaries: readonly number[],
  level: number,
): readonly number[] {
  return boundaries.filter((start, index) => {
    if (index === 0) return true;
    if (index === 1)
      return start - (boundaries[0] ?? 0) >= level / 2 - TOLERANCE;
    const next = boundaries[index + 1];
    return next === undefined || next - start >= level / 2 - TOLERANCE;
  });
}

function segmentsOfEvents(
  events: readonly ObservedEvent[],
  starts: readonly number[],
): readonly number[] {
  let segment = 0;
  return events.map((event) => {
    while (
      segment + 1 < starts.length &&
      (starts[segment + 1] ?? 0) <= event.onset + TOLERANCE
    )
      segment++;
    return segment;
  });
}

/**
 * When each event ends as heard at that event: when the shortest of the notes begun at it ends.
 * Only the event's own notes are read, so that a passage cut short after the event gives the same end.
 */
function eventEndsOf(observations: Observations): readonly number[] {
  const ends = observations.events.map((event) => event.onset);
  const isSet = observations.events.map(() => false);
  for (const note of observations.notes) {
    const known = ends[note.eventIndex] ?? note.end;
    ends[note.eventIndex] = isSet[note.eventIndex]
      ? Math.min(known, note.end)
      : note.end;
    isSet[note.eventIndex] = true;
  }
  return ends;
}

/** Lists each note, with a length, under every segment it sounds in. */
function notesBySegmentOf(
  observations: Observations,
  segmentation: KeySegmentation,
): readonly (readonly number[])[] {
  const { starts, end } = segmentation;
  const notesBySegment = starts.map((): number[] => []);
  let first = 0;
  for (const note of observations.notes) {
    if (note.end <= note.onset) continue;
    while (
      first + 1 < starts.length &&
      (starts[first + 1] ?? end) <= note.onset + TOLERANCE
    )
      first++;
    for (
      let segment = first;
      segment < starts.length &&
      (starts[segment] ?? end) < note.end - TOLERANCE;
      segment++
    )
      notesBySegment[segment]?.push(note.id);
  }
  return notesBySegment;
}
