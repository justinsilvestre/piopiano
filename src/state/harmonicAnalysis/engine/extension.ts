/**
 * The ways an interpretation can take in a new event: the current harmony goes on, or a new one begins,
 * in the same key or a closely related one; and a phrase may close with a cadence.
 */
import {
  type Context,
  contextOf,
  extendedContext,
} from "#state/harmonicAnalysis/engine/context.ts";
import type {
  Interpretation,
  Segment,
} from "#state/harmonicAnalysis/engine/interpretation.ts";
import {
  type Heard,
  soundingAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import { proposedCadences } from "#state/harmonicAnalysis/patterns/cadence.ts";
import {
  type Chord,
  chordId,
  chordsContaining,
  isSeventhChord,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  allKeys,
  closelyRelated,
  isDiatonic,
  type Key,
  keyId,
} from "#state/harmonicAnalysis/patterns/key.ts";

/** How many chords a new span may be heard as, of those that fit the notes sounding as it starts best. */
const CHORDS_PER_SPAN = 6;

/** New segments that start at the latest event, by the chord and key of the segment before. Shared by the interpretations extended at one event. */
export type SegmentCache = Map<string, readonly Segment[]>;

/** Each extension of an interpretation, with its context at the latest event. `parent` is the interpretation's context at the event before, if any. */
export function extensionsOf(
  heard: Heard,
  parent: Context | undefined,
  interpretation: Interpretation,
  cache: SegmentCache,
): readonly Context[] {
  const current = interpretation.segments.at(-1);
  const cacheKey =
    current === undefined
      ? ""
      : `${chordId(current.chord)}|${keyId(current.key)}`;
  const segments = cache.get(cacheKey) ?? newSegments(heard, current);
  cache.set(cacheKey, segments);
  const segmentations = [
    ...(current === undefined ? [] : [interpretation]),
    ...segments.map((segment) => ({
      ...interpretation,
      segments: [...interpretation.segments, segment],
    })),
  ];
  return segmentations.flatMap((each) => {
    const context =
      parent === undefined
        ? contextOf(heard, each)
        : extendedContext(parent, heard, each);
    return [
      context,
      ...proposedCadences(context).map((cadence) => ({
        ...context,
        interpretation: { ...each, cadences: [...each.cadences, cadence] },
        numerals: new Map(),
      })),
    ];
  });
}

function newSegments(
  heard: Heard,
  current: Segment | undefined,
): readonly Segment[] {
  return chordCandidates(heard, current).flatMap((chord) =>
    keyCandidates(chord, current?.key).map((key) => ({
      start: heard.eventIndex,
      chord,
      key,
    })),
  );
}

function keyCandidates(chord: Chord, current: Key | undefined): readonly Key[] {
  if (current === undefined)
    return allKeys().filter((key) => isDiatonic(chord, key));
  return [
    current,
    ...closelyRelated(current).filter((key) => isDiatonic(chord, key)),
  ];
}

/** The chords that best fit the notes sounding at the latest event, other than the current one. */
function chordCandidates(
  heard: Heard,
  current: Segment | undefined,
): readonly Chord[] {
  const sounding = soundingAt(heard, heard.eventIndex);
  const struck = sounding.filter(
    (note) => note.eventIndex === heard.eventIndex,
  );
  const bass = sounding.at(-1);
  const seen = new Set<string>(
    current === undefined ? [] : [chordId(current.chord)],
  );
  const candidates: { chord: Chord; fit: number }[] = [];
  for (const note of struck)
    for (const chord of chordsContaining(note.spelling)) {
      const id = chordId(chord);
      if (seen.has(id)) continue;
      seen.add(id);
      const members = pitchClassesOf(chord);
      if (
        isSeventhChord(chord) &&
        !sounding.some((each) => each.pitchClass === members[3])
      )
        continue;
      const fit =
        sounding.reduce(
          (sum, each) =>
            sum +
            (members.includes(each.pitchClass)
              ? each.eventIndex === heard.eventIndex
                ? 1
                : 0.5
              : 0),
          0,
        ) +
        (bass?.pitchClass === members[0] ? 0.5 : 0) -
        (isSeventhChord(chord) ? 0.4 : 0) +
        (current !== undefined && isDiatonic(chord, current.key) ? 0.3 : 0) -
        Math.abs(chord.root.alter) * 0.2;
      candidates.push({ chord, fit });
    }
  return candidates
    .sort((a, b) => b.fit - a.fit)
    .slice(0, CHORDS_PER_SPAN)
    .map((candidate) => candidate.chord);
}
