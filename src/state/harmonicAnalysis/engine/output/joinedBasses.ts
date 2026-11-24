/**
 * Joins readings of the bass that follow one another on the same note into one reading, for the screen.
 * The engine opens a reading of the bass each time the bass note is struck, so a bass that stays on a note for three measures
 * comes as several readings end to end. A listener hears one bass note, so the screen shows one.
 */
import { finished, type Steps } from "#core/steps.ts";
import type { Ranking, Segment } from "#state/harmonicAnalysis/analysis.ts";
import { detourOf, pathWithDetour } from "#state/harmonicAnalysis/detour.ts";
import type { Change } from "#state/harmonicAnalysis/engine/changes.ts";
import { keysChanged } from "#state/harmonicAnalysis/engine/collections/mapAsOf.ts";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type BassHypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { Observations } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { nameOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { JoinedBassRecord } from "#state/harmonicAnalysis/engine/output/joinedBassRecord.ts";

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
  const joiner = new BassJoiner(observations);
  const joined: Snapshot[] = [];
  for (const snapshot of snapshots) {
    joined.push(joiner.joined(snapshot));
    yield;
  }
  return { snapshots: joined, noteIdsOf: joiner.noteIdsByHead() };
}

/**
 * Joins the snapshots of a passage one at a time, in order from the first event, using only what has been heard by each.
 * A reading is joined to the one it continues at the event where it begins.
 */
export class BassJoiner {
  readonly #observations: Observations;
  /** The reading each reading continues, by id, and the readings continued. */
  readonly #continued = new Map<string, string>();
  readonly #continuedIds = new Set<string>();
  readonly #members = new Map<string, string[]>();
  readonly #noteIds = new Map<string, number[]>();
  /** The readings of the bass by the event at which they end. */
  readonly #endingAt = new Map<number, Set<string>>();
  readonly #order = new Map<string, number>();
  readonly #record: JoinedBassRecord;
  #before: Snapshot | undefined;

  constructor(observations: Observations) {
    this.#observations = observations;
    this.#record = new JoinedBassRecord({
      headOf: (id) => this.headOf(id),
      membersOf: (head) => this.#members.get(head) ?? [head],
    });
  }

  /** The snapshot after the next event, joined. */
  joined(snapshot: Snapshot): Snapshot {
    const event = snapshot.heard.eventIndex;
    const changed = [
      ...keysChanged(this.#before?.hypotheses, snapshot.hypotheses),
    ];
    for (const id of changed) this.#index(snapshot, id);
    for (const id of changed) this.#admit(snapshot, id);
    const joined = this.#record.joinedAfter(event, snapshot);
    this.#before = snapshot;
    return {
      ...snapshot,
      ...joined,
      changes: snapshot.changes.flatMap((change) =>
        this.#isJoin(snapshot, change)
          ? []
          : [changeJoined(change, (id) => this.headOf(id))],
      ),
      rankings: Object.fromEntries(
        Object.entries(snapshot.rankings).map(([kind, ranking]) => [
          kind,
          rankingJoined(ranking, (id) => this.headOf(id)),
        ]),
      ),
    };
  }

  /** The first reading of the run the reading belongs to, or the reading itself. */
  headOf(id: string): string {
    const earlier = this.#continued.get(id);
    return earlier === undefined ? id : this.headOf(earlier);
  }

  /** For each reading of the bass that continues another so far, by id, the id of the reading it continues. */
  readingsContinued(): ReadonlyMap<string, string> {
    return this.#continued;
  }

  /** The notes of the joined reading, as heard so far. */
  noteIdsOf(head: string): readonly number[] | undefined {
    return this.#noteIds.get(head);
  }

  /** The notes of each joined reading, by the id of its first reading. */
  noteIdsByHead(): ReadonlyMap<string, readonly number[]> {
    return this.#noteIds;
  }

  /** Whether the change only marks a reading joined to the one before it or to the one after it. */
  #isJoin(snapshot: Snapshot, change: Change): boolean {
    const id = change.hypothesisId;
    if (change.kind === "Opened") return this.#continued.has(id);
    return (
      change.kind === "Bounded" &&
      this.#continuedIds.has(id) &&
      snapshot.hypotheses.get(id)?.end === snapshot.heard.eventIndex
    );
  }

  /** Keeps the readings of the bass indexed by where they end, and in the order they appeared. */
  #index(snapshot: Snapshot, id: string): void {
    const bass = snapshot.hypotheses.get(id);
    const before = this.#before?.hypotheses.get(id);
    if (before?.kind === "Bass" && before.end !== undefined)
      this.#endingAt.get(before.end)?.delete(id);
    if (bass?.kind !== "Bass") return;
    if (!this.#order.has(id)) this.#order.set(id, this.#order.size);
    if (bass.end !== undefined) setIn(this.#endingAt, bass.end).add(id);
  }

  /** Takes in a reading of the bass the event set, joining it to the reading it continues if it begins at the event. */
  #admit(snapshot: Snapshot, id: string): void {
    const bass = snapshot.hypotheses.get(id);
    if (bass?.kind !== "Bass" || this.#before?.hypotheses.has(id)) return;
    if (bass.start === snapshot.heard.eventIndex) this.#join(snapshot, bass);
    const head = this.headOf(id);
    this.#noteIds.set(head, [...(this.#noteIds.get(head) ?? []), bass.noteId]);
  }

  /** Joins the reading to the first live reading, in the order they appeared, that ends where it begins on a note of the same name. */
  #join(snapshot: Snapshot, bass: BassHypothesis): void {
    const name = this.#nameOfNote(bass);
    const earlier = [...(this.#endingAt.get(bass.start) ?? [])]
      .sort((a, b) => (this.#order.get(a) ?? 0) - (this.#order.get(b) ?? 0))
      .flatMap((id) => {
        const other = snapshot.hypotheses.get(id);
        return other?.kind === "Bass" ? [other] : [];
      })
      .find(
        (other) =>
          isLive(other) &&
          other.end === bass.start &&
          this.#nameOfNote(other) === name,
      );
    if (earlier === undefined) return;
    this.#continued.set(bass.id, earlier.id);
    this.#continuedIds.add(earlier.id);
    const head = this.headOf(earlier.id);
    this.#members.set(head, [...(this.#members.get(head) ?? [head]), bass.id]);
  }

  #nameOfNote(bass: BassHypothesis): string | undefined {
    const note = this.#observations.notes[bass.noteId];
    return note === undefined ? undefined : nameOf(note.spelling);
  }
}

function setIn<K>(sets: Map<K, Set<string>>, key: K): Set<string> {
  const found = sets.get(key);
  if (found !== undefined) return found;
  const created = new Set<string>();
  sets.set(key, created);
  return created;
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
  const joiner = new BassJoiner(observations);
  for (const snapshot of snapshots) joiner.joined(snapshot);
  return joiner.readingsContinued();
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
