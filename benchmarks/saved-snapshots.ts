/**
 * Turns the engine's snapshots of a passage into bytes to keep on disk, and back, so that a piece can be scored again without running the engine.
 * The maps of a passage's snapshots are views of one record (see `versionedMap.ts`), so each event keeps only the entries it changed,
 * and the record is built again from them on load. The catalog's patterns, which hold functions, are kept as their place in the catalog.
 * What each snapshot has heard is worked out again from the passage's observations, which are kept once.
 */
import v8 from "node:v8";
import zlib from "node:zlib";
import { keysChanged } from "#state/harmonicAnalysis/engine/collections/mapAsOf.ts";
import { VersionedMap } from "#state/harmonicAnalysis/engine/collections/versionedMap.ts";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { Observations } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  deltaReceived,
  deltaToSend,
} from "#state/harmonicAnalysis/record/analysisDeltaTransfer.ts";

type Entries<V> = readonly [string, V | undefined][];
type Values<M> = M extends ReadonlyMap<string, infer V> ? V : never;

type SavedEvent = Readonly<{
  hypotheses: Entries<Values<Snapshot["hypotheses"]>>;
  changes: Snapshot["changes"];
  rankings: Snapshot["rankings"];
  likelihoods: Entries<number>;
  expectations: Entries<Values<Snapshot["expectations"]>>;
  reaches: Snapshot["reaches"];
}>;

type Saved = Readonly<{
  observations: Observations | undefined;
  events: readonly SavedEvent[];
}>;

/** The snapshots of one passage, in order, as compressed bytes. */
export function bytesOfSnapshots(snapshots: readonly Snapshot[]): Buffer {
  const saved = {
    observations: snapshots[0]?.heard.observations,
    events: snapshots.map((snapshot, index) =>
      savedEventOf(snapshots[index - 1], snapshot),
    ),
  } satisfies Saved;
  return zlib.gzipSync(v8.serialize(deltaToSend(saved)));
}

/** The snapshots kept by `bytesOfSnapshots`, as the engine gave them. */
export function snapshotsOfBytes(bytes: Uint8Array): readonly Snapshot[] {
  const { observations, events } = deltaReceived<Saved>(
    v8.deserialize(zlib.gunzipSync(bytes)),
    new Map(),
  );
  const record = {
    hypotheses: new VersionedMap<Values<Snapshot["hypotheses"]>>(),
    likelihoods: new VersionedMap<number>(),
    expectations: new VersionedMap<Values<Snapshot["expectations"]>>(),
  };
  return events.map((event, index) => {
    record.hypotheses.record(index, event.hypotheses);
    record.likelihoods.record(index, event.likelihoods);
    record.expectations.record(index, event.expectations);
    return {
      heard: heardUpTo(observations as Observations, index),
      hypotheses: record.hypotheses.asOf(index),
      changes: event.changes,
      rankings: event.rankings,
      likelihoods: record.likelihoods.asOf(index),
      expectations: record.expectations.asOf(index),
      reaches: event.reaches,
    } satisfies Snapshot;
  });
}

function savedEventOf(
  before: Snapshot | undefined,
  snapshot: Snapshot,
): SavedEvent {
  return {
    hypotheses: entriesChanged(before?.hypotheses, snapshot.hypotheses),
    changes: snapshot.changes,
    rankings: snapshot.rankings,
    likelihoods: entriesChanged(before?.likelihoods, snapshot.likelihoods),
    expectations: entriesChanged(before?.expectations, snapshot.expectations),
    reaches: snapshot.reaches,
  };
}

/** The entries the map changed since the one before, in the order the record gave them, with `undefined` for each removed key. */
function entriesChanged<V>(
  before: ReadonlyMap<string, V> | undefined,
  after: ReadonlyMap<string, V>,
): Entries<V> {
  return [...keysChanged(before, after)].map((key) => [key, after.get(key)]);
}
