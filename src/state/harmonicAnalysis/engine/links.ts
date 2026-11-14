/**
 * How readings relate, worked out from which kept interpretations contain them:
 * a reading rests on another found in every interpretation that holds it, and two readings compete when none holds both.
 * Only readings that overlap in time are compared, and a reading rests only on readings of the layers it builds on.
 */
import type { Layer } from "#state/harmonicAnalysis/analysis.ts";
import type { Reading } from "#state/harmonicAnalysis/engine/readings.ts";
import type { Snapshot } from "#state/harmonicAnalysis/engine/support.ts";

export type Links = Readonly<{
  dependsOn: readonly string[];
  rivals: readonly string[];
  sharesSpanWith: string | undefined;
}>;

const BUILDS_ON: Readonly<Record<Layer, readonly Layer[]>> = {
  Melody: ["Harmony"],
  Harmony: [],
  Function: ["Harmony", "Key"],
  Key: [],
  Cadence: ["Function"],
  Phrase: ["Cadence"],
};

export function linksOf(
  snapshots: readonly Snapshot[],
  ids: readonly string[],
  readings: ReadonlyMap<string, Reading>,
): ReadonlyMap<string, Links> {
  const occurrences = occurrencesOf(snapshots, ids);
  const links = new Map<string, Links>();
  for (const id of ids) {
    const reading = readings.get(id);
    const own = occurrences.get(id) ?? new Set<number>();
    if (reading === undefined) continue;
    const others = ids.filter(
      (other) => other !== id && overlaps(reading, readings.get(other)),
    );
    const dependsOn = others.filter((other) => {
      const layer = readings.get(other)?.layer;
      const theirs = occurrences.get(other);
      return (
        layer !== undefined &&
        BUILDS_ON[reading.layer].includes(layer) &&
        theirs !== undefined &&
        [...own].every((each) => theirs.has(each))
      );
    });
    const rivals = others.filter(
      (other) =>
        readings.get(other)?.layer === reading.layer &&
        areRivals(own, occurrences.get(other)),
    );
    links.set(id, {
      dependsOn,
      rivals,
      sharesSpanWith:
        reading.layer === "Function" ? harmonyOf(id, ids) : undefined,
    });
  }
  return links;
}

/** For each reading, the kept interpretations that contain it, each as its snapshot's index times a thousand plus its rank. */
function occurrencesOf(
  snapshots: readonly Snapshot[],
  ids: readonly string[],
): ReadonlyMap<string, ReadonlySet<number>> {
  const shown = new Set(ids);
  const occurrences = new Map<string, Set<number>>();
  snapshots.forEach((snapshot, snapshotIndex) => {
    snapshot.readingIds.forEach((readingIds, rank) => {
      for (const id of readingIds)
        if (shown.has(id))
          occurrences.set(
            id,
            (occurrences.get(id) ?? new Set()).add(snapshotIndex * 1000 + rank),
          );
    });
  });
  return occurrences;
}

/** Whether two readings were both kept at some event, yet no interpretation ever held both. */
function areRivals(
  own: ReadonlySet<number>,
  theirs: ReadonlySet<number> | undefined,
): boolean {
  if (theirs === undefined) return false;
  const snapshotsOf = (set: ReadonlySet<number>) =>
    new Set([...set].map((each) => Math.floor(each / 1000)));
  const ownSnapshots = snapshotsOf(own);
  const isEverTogether = [...snapshotsOf(theirs)].some((each) =>
    ownSnapshots.has(each),
  );
  return isEverTogether && ![...own].some((each) => theirs.has(each));
}

function overlaps(reading: Reading, other: Reading | undefined): boolean {
  if (other === undefined) return false;
  return (
    reading.start < (other.end ?? Infinity) &&
    other.start < (reading.end ?? Infinity)
  );
}

/** The harmony a Roman numeral names, which has the same start and chord. */
function harmonyOf(
  functionId: string,
  ids: readonly string[],
): string | undefined {
  const [, start, chord] = functionId.split(":");
  const harmonyId = `harmony:${start}:${chord}`;
  return ids.includes(harmonyId) ? harmonyId : undefined;
}
