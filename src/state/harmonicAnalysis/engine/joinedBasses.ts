/**
 * Joins readings of the bass that follow one another on the same note into one reading, for the screen.
 * The engine opens a reading of the bass each time the bass note is struck, so a bass that stays on a note for three measures
 * comes as several readings end to end. A listener hears one bass note, so the screen shows one.
 */
import type { Ranking, Segment } from "#state/harmonicAnalysis/analysis.ts";
import type { Change } from "#state/harmonicAnalysis/engine/changes.ts";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type BassHypothesis,
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { Observations } from "#state/harmonicAnalysis/observations/observations.ts";
import { nameOf } from "#state/harmonicAnalysis/observations/pitch.ts";

export type JoinedBasses = Readonly<{
  /** The snapshots with each run of readings of the bass on one note as a single reading, under the id of the first. */
  snapshots: readonly Snapshot[];
  /** The notes of each reading of the bass, by its id. */
  noteIdsOf: ReadonlyMap<string, readonly number[]>;
}>;

/**
 * The snapshots with readings of the bass joined. A reading continues another where it begins as the other ends, on a note of the same name
 * in any octave. The joined reading has the span from the first to the latest, and otherwise stands as the latest does.
 */
export function joinedBasses(
  observations: Observations,
  snapshots: readonly Snapshot[],
): JoinedBasses {
  const before = predecessors(observations, snapshots);
  const headOf = (id: string): string => {
    const earlier = before.get(id);
    return earlier === undefined ? id : headOf(earlier);
  };
  const continued = new Set(before.values());
  const all = snapshots.at(-1)?.hypotheses ?? new Map<string, Hypothesis>();
  const noteIdsOf = new Map<string, number[]>();
  for (const each of all.values())
    if (each.kind === "Bass")
      noteIdsOf.set(headOf(each.id), [
        ...(noteIdsOf.get(headOf(each.id)) ?? []),
        each.noteId,
      ]);
  return {
    snapshots: snapshots.map((snapshot, index) => ({
      ...snapshot,
      hypotheses: hypothesesJoined(snapshot.hypotheses, headOf),
      changes: snapshot.changes.flatMap((change) => {
        const isJoin =
          (change.kind === "Opened" && before.has(change.hypothesisId)) ||
          (change.kind === "Bounded" &&
            continued.has(change.hypothesisId) &&
            all.get(change.hypothesisId)?.end === index);
        return isJoin ? [] : [changeJoined(change, headOf)];
      }),
      likelihoods: likelihoodsJoined(snapshot, headOf),
      rankings: Object.fromEntries(
        Object.entries(snapshot.rankings).map(([kind, ranking]) => [
          kind,
          rankingJoined(ranking, headOf),
        ]),
      ),
    })),
    noteIdsOf,
  };
}

function changeJoined(change: Change, headOf: (id: string) => string): Change {
  return {
    ...change,
    hypothesisId: headOf(change.hypothesisId),
    reasons: change.reasons.map((reason) =>
      reason.via === undefined
        ? reason
        : { ...reason, via: headOf(reason.via) },
    ),
  };
}

/** For each reading of the bass that continues another, by id, the id of the reading it continues. */
function predecessors(
  observations: Observations,
  snapshots: readonly Snapshot[],
): ReadonlyMap<string, string> {
  const nameOfNote = (bass: BassHypothesis) => {
    const note = observations.notes[bass.noteId];
    return note === undefined ? undefined : nameOf(note.spelling);
  };
  const found = new Map<string, string>();
  for (const snapshot of snapshots) {
    const basses = [...snapshot.hypotheses.values()].filter(
      (each) => each.kind === "Bass",
    );
    for (const bass of basses) {
      if (found.has(bass.id) || bass.start !== snapshot.heard.eventIndex)
        continue;
      const earlier = basses.find(
        (other) =>
          isLive(other) &&
          other.end === bass.start &&
          nameOfNote(other) === nameOfNote(bass),
      );
      if (earlier !== undefined) found.set(bass.id, earlier.id);
    }
  }
  return found;
}

/** The hypotheses with each run of readings of the bass as one, and with what the others rest on named by the joined readings. */
function hypothesesJoined(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  headOf: (id: string) => string,
): ReadonlyMap<string, Hypothesis> {
  const joined = new Map<string, Hypothesis>();
  for (const each of hypotheses.values()) {
    const head = hypotheses.get(headOf(each.id)) ?? each;
    const restsOn = [...new Set(each.restsOn.map(headOf))];
    joined.set(head.id, { ...each, id: head.id, start: head.start, restsOn });
  }
  return joined;
}

/** How likely each hypothesis is, a joined reading being as likely as the latest reading in it. */
function likelihoodsJoined(
  snapshot: Snapshot,
  headOf: (id: string) => string,
): ReadonlyMap<string, number> {
  const joined = new Map<string, number>();
  for (const id of snapshot.hypotheses.keys()) {
    const likelihood = snapshot.likelihoods.get(id);
    if (likelihood === undefined) joined.delete(headOf(id));
    else joined.set(headOf(id), likelihood);
  }
  return joined;
}

/** The ranking with joined readings: a path passes through one once for each unbroken stretch, and a reading on the best path is no alternative to it. */
function rankingJoined(
  ranking: Ranking | undefined,
  headOf: (id: string) => string,
): Ranking | undefined {
  if (ranking === undefined) return undefined;
  const best = pathJoined(ranking.best, headOf);
  const taken = new Set(best.map((segment) => segment.id));
  const alternatives = ranking.alternatives.flatMap((each) => {
    const id = headOf(each.id);
    if (taken.has(id)) return [];
    taken.add(id);
    return [{ ...each, id, path: pathJoined(each.path, headOf) }];
  });
  return { ...ranking, best, alternatives };
}

function pathJoined(
  path: readonly Segment[],
  headOf: (id: string) => string,
): readonly Segment[] {
  const joined: Segment[] = [];
  for (const segment of path) {
    const id = headOf(segment.id);
    const last = joined.at(-1);
    if (last?.id === id && last.to === segment.from)
      joined[joined.length - 1] = { ...last, to: segment.to };
    else joined.push({ ...segment, id });
  }
  return joined;
}
