/**
 * Splits the chord time where the experts agree and the engine never offers their chord (see `never-offered-split.ts`),
 * given the same stretches, snapshots and places that the agreed figures are made from.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { partingOf } from "./agreed-partings.ts";
import type { AgreedStretch } from "./agreed-readings.ts";
import {
  isOfferedNearby,
  type NeverOfferedSplit,
  type SplitPart,
  type TimeSpan,
} from "./never-offered-split.ts";
import type { EventTimes } from "./offer-timing.ts";
import type { PartingPlace } from "./parting-places.ts";
import {
  type ReadingAt,
  readingAt,
  standingOf,
  type Target,
} from "./reading-standing.ts";
import { stretchesOf } from "./time-agreement.ts";

type Reading = Pick<Snapshot, "hypotheses" | "likelihoods" | "rankings">;

/** A never-offered slice of one event within a stretch, and whether the experts' chord is offered nearby. */
type Slice = TimeSpan & Readonly<{ isNearby: boolean }>;

/** The time and places of each part of the never-offered chord time, the places being those of `places`. */
export function neverOfferedSplitOf(
  stretches: readonly AgreedStretch[],
  snapshots: readonly Reading[],
  events: EventTimes,
  places: readonly PartingPlace[],
): NeverOfferedSplit {
  const readings = new Map<number, ReadingAt>();
  const readingOf = (index: number) => {
    const snapshot = snapshots[index];
    if (snapshot === undefined) return undefined;
    if (!readings.has(index)) readings.set(index, readingAt(snapshot));
    return readings.get(index);
  };
  const slices = stretches
    .filter((stretch) => stretch.target.layer === "Chord")
    .flatMap((stretch) => slicesOf(stretch, readingOf, snapshots, events));
  const placeParts = places
    .filter(
      ({ layer, parting }) => layer === "Chord" && parting === "NeverOffered",
    )
    .map((place) => slices.filter((slice) => isWithin(slice, place)));
  return {
    nearby: partOf(
      slices.filter((slice) => slice.isNearby),
      placeParts,
      true,
    ),
    elsewhere: partOf(
      slices.filter((slice) => !slice.isNearby),
      placeParts,
      false,
    ),
  };
}

const TOLERANCE = 1e-9;

const isWithin = (slice: TimeSpan, place: TimeSpan) =>
  slice.onset >= place.onset - TOLERANCE && slice.onset < place.end - TOLERANCE;

/** A place is nearby when all its slices are. */
function partOf(
  slices: readonly Slice[],
  placeParts: readonly (readonly Slice[])[],
  isNearby: boolean,
): SplitPart {
  return {
    places: placeParts.filter(
      (part) =>
        part.length > 0 && part.every((slice) => slice.isNearby) === isNearby,
    ).length,
    time: slices.reduce((sum, slice) => sum + slice.end - slice.onset, 0),
  };
}

function slicesOf(
  stretch: AgreedStretch,
  readingOf: (index: number) => ReadingAt | undefined,
  snapshots: readonly Reading[],
  events: EventTimes,
): readonly Slice[] {
  const heard = stretchesOf(stretch, events.onsets);
  const atTheTime = readingOf(heard.at(-1)?.event ?? -1);
  const hindsight = readingOf(snapshots.length - 1);
  if (atTheTime === undefined || hindsight === undefined) return [];
  const isOfferedAt = (event: number) =>
    [atTheTime, hindsight].some((reading) =>
      isOffered(reading, event, stretch.target),
    );
  const never = heard.filter(({ event }) => {
    const then = standingOf(atTheTime, event, stretch.target).standing;
    const now = standingOf(hindsight, event, stretch.target).standing;
    return partingOf(then, now) === "NeverOffered";
  });
  if (never.length === 0) return [];
  const offered = offeredSpansOf(stretch, events, isOfferedAt);
  return never.map(({ event }) => {
    const span = {
      onset: Math.max(stretch.onset, events.onsets[event] ?? 0),
      end: Math.min(stretch.end, events.onsets[event + 1] ?? stretch.end),
    };
    const beat = events.beats[event] ?? 0.25;
    return { ...span, isNearby: isOfferedNearby(span, stretch, beat, offered) };
  });
}

const isOffered = (reading: ReadingAt, event: number, target: Target) => {
  const { standing } = standingOf(reading, event, target);
  return standing === "Preferred" || standing === "RankedBehind";
};

/** The time of the events within a whole note of the stretch at which the chord is offered. */
function offeredSpansOf(
  stretch: AgreedStretch,
  events: EventTimes,
  isOfferedAt: (event: number) => boolean,
): readonly TimeSpan[] {
  const spans: TimeSpan[] = [];
  events.onsets.forEach((onset, event) => {
    const end =
      events.onsets[event + 1] ?? onset + (events.beats[event] ?? 0.25);
    const isNear = end > stretch.onset - 1 && onset < stretch.end + 1;
    if (isNear && isOfferedAt(event)) spans.push({ onset, end });
  });
  return spans;
}
