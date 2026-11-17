/**
 * Joins readings of the bass that follow one another on the same note into one reading, for the screen.
 * The engine opens a reading of the bass each time the bass note is struck, so a bass that stays on a note for three measures
 * comes as several readings end to end. A listener hears one bass note, so the screen shows one.
 */
import { finished, type Steps } from "#core/steps.ts";
import type { Ranking, Segment } from "#state/harmonicAnalysis/analysis.ts";
import { detourOf, pathWithDetour } from "#state/harmonicAnalysis/detour.ts";
import type { Change } from "#state/harmonicAnalysis/engine/changes.ts";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type BassHypothesis,
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { JoinedBassRecord } from "#state/harmonicAnalysis/engine/joinedBassRecord.ts";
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
  return finished(joinedBassesInSteps(observations, snapshots));
}

/** The same snapshots joined one at a time. */
export function* joinedBassesInSteps(
  observations: Observations,
  snapshots: readonly Snapshot[],
): Steps<JoinedBasses> {
  const before = yield* predecessors(observations, snapshots);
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
  const record = new JoinedBassRecord({
    headOf,
    membersOf: membersFinder(before, headOf),
  });
  const joined: Snapshot[] = [];
  for (const [index, snapshot] of snapshots.entries()) {
    joined.push({
      ...snapshot,
      ...record.joinedAfter(index, snapshot),
      changes: snapshot.changes.flatMap((change) => {
        const isJoin =
          (change.kind === "Opened" && before.has(change.hypothesisId)) ||
          (change.kind === "Bounded" &&
            continued.has(change.hypothesisId) &&
            all.get(change.hypothesisId)?.end === index);
        return isJoin ? [] : [changeJoined(change, headOf)];
      }),
      rankings: Object.fromEntries(
        Object.entries(snapshot.rankings).map(([kind, ranking]) => [
          kind,
          rankingJoined(ranking, headOf),
        ]),
      ),
    });
    yield;
  }
  return { snapshots: joined, noteIdsOf };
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
export function readingsContinued(
  observations: Observations,
  snapshots: readonly Snapshot[],
): ReadonlyMap<string, string> {
  return finished(predecessors(observations, snapshots));
}

/** The same readings found one snapshot at a time. */
function* predecessors(
  observations: Observations,
  snapshots: readonly Snapshot[],
): Steps<ReadonlyMap<string, string>> {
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
    yield;
  }
  return found;
}

/** The readings joined into each, the first one first, given the reading each continues. */
function membersFinder(
  before: ReadonlyMap<string, string>,
  headOf: (id: string) => string,
): (head: string) => readonly string[] {
  const members = new Map<string, string[]>();
  for (const id of before.keys()) {
    const head = headOf(id);
    members.set(head, [...(members.get(head) ?? [head]), id]);
  }
  return (head) => members.get(head) ?? [head];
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
    const path = pathJoined(pathWithDetour(ranking.best, each.detour), headOf);
    return [{ ...each, id, detour: detourOf(best, path) }];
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
