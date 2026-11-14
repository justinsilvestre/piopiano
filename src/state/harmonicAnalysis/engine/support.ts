/**
 * Support: how a reading fares against the other ways the kept interpretations hear the same music.
 * The kept interpretations are grouped by what they hold there (the reading, a rival, or nothing of that layer),
 * each group counts with the score of its best interpretation, and a reading's support is its group's softmax share.
 * Counting each group once keeps support from depending on how many minor variants of one reading the search happens to keep.
 */
import type { Scored, State } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type Reading,
  readingsOf,
} from "#state/harmonicAnalysis/engine/readings.ts";

/** How many points of score make one interpretation e times as likely as another. */
export const TEMPERATURE = 1.5;

/** What the engine holds after an event, as readings and their support. */
export type Snapshot = Readonly<{
  state: State;
  /** The kept interpretations, best first. */
  ranked: readonly Scored[];
  /** For each kept interpretation, in the same order, the ids of the readings it contains. */
  readingIds: readonly ReadonlySet<string>[];
  /** Each reading, as the best interpretation that contains it states it. */
  readings: ReadonlyMap<string, Reading>;
  supports: ReadonlyMap<string, number>;
}>;

export function snapshotOf(state: State): Snapshot {
  const ranked = [...state.kept].sort((a, b) => b.score - a.score);
  const readingsByRank = ranked.map((scored) =>
    scored.context === undefined ? [] : readingsOf(scored.context),
  );
  const readings = new Map<string, Reading>();
  for (const own of readingsByRank)
    for (const reading of own)
      if (!readings.has(reading.id)) readings.set(reading.id, reading);
  const supports = new Map(
    [...readings.values()].map((reading) => [
      reading.id,
      supportOf(reading, ranked, readingsByRank),
    ]),
  );
  return {
    state,
    ranked,
    readingIds: readingsByRank.map(
      (own) => new Set(own.map((reading) => reading.id)),
    ),
    readings,
    supports,
  };
}

/** The reading's share among the alternatives for the same music, each at the score of its best interpretation. */
function supportOf(
  reading: Reading,
  ranked: readonly Scored[],
  readingsByRank: readonly (readonly Reading[])[],
): number {
  const bestByAlternative = new Map<string, number>();
  ranked.forEach((scored, rank) => {
    const alternative =
      alternativeTo(reading, readingsByRank[rank] ?? [])?.id ?? "none";
    if (!bestByAlternative.has(alternative))
      bestByAlternative.set(alternative, scored.score);
  });
  const ids = [...bestByAlternative.keys()];
  const shares = sharesOf(ids.map((id) => bestByAlternative.get(id) ?? 0));
  return shares[ids.indexOf(reading.id)] ?? 0;
}

/**
 * What an interpretation holds in place of the reading: for a note's role, its reading of the same note;
 * for a cadence or phrase, one of the same layer that overlaps it; otherwise the reading of the same layer in force where the reading ends,
 * or at the latest event if it is still going on. So a key that has lasted from the start is weighed against what may be replacing it now.
 */
function alternativeTo(
  reading: Reading,
  own: readonly Reading[],
): Reading | undefined {
  const sameLayer = own.filter((other) => other.layer === reading.layer);
  switch (reading.layer) {
    case "Melody":
      return sameLayer.find((other) => noteIdOf(other) === noteIdOf(reading));
    case "Cadence":
    case "Phrase":
      return sameLayer.find(
        (other) =>
          other.start < (reading.end ?? Infinity) &&
          reading.start < (other.end ?? Infinity),
      );
    default: {
      const probe =
        reading.end === undefined ? Infinity : reading.end - PROBE_BEFORE_END;
      return sameLayer.find(
        (other) =>
          other.start <= probe &&
          (other.end === undefined || probe < other.end),
      );
    }
  }
}

/** How far before its end a reading with an end is weighed: less than any note value, so the reading is still in force there. */
const PROBE_BEFORE_END = 1 / 1024;

function noteIdOf(reading: Reading): string | undefined {
  return reading.id.split(":")[1];
}

/** The softmax of the scores: each one's share of the total, where a score `TEMPERATURE` higher weighs e times as much. */
export function sharesOf(scores: readonly number[]): readonly number[] {
  const best = Math.max(...scores);
  const weights = scores.map((score) => Math.exp((score - best) / TEMPERATURE));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return weights.map((weight) => weight / total);
}

/** The best kept interpretation that contains the reading, or that leaves it out. */
export function bestWith(
  snapshot: Snapshot,
  id: string,
  isContained: boolean,
): Scored | undefined {
  const index = snapshot.readingIds.findIndex(
    (ids) => ids.has(id) === isContained,
  );
  return index < 0 ? undefined : snapshot.ranked[index];
}
