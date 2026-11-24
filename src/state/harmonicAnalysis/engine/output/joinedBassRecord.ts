/**
 * The hypotheses and likelihoods of a passage's snapshots with each run of bass readings on one note joined (see `joinedBasses.ts`),
 * recorded event by event, so that each joined snapshot holds views of one record rather than copies.
 */

import { keysChanged } from "#state/harmonicAnalysis/engine/collections/mapAsOf.ts";
import { VersionedMap } from "#state/harmonicAnalysis/engine/collections/versionedMap.ts";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";

/** Which reading each reading is joined into, and the readings joined into each, the first one first. */
export type Joining = Readonly<{
  headOf: (id: string) => string;
  membersOf: (head: string) => readonly string[];
}>;

type Held = Pick<Snapshot, "hypotheses" | "likelihoods">;

export class JoinedBassRecord {
  readonly #joining: Joining;
  readonly #hypotheses = new VersionedMap<Hypothesis>();
  readonly #likelihoods = new VersionedMap<number>();
  #before: Held | undefined;

  constructor(joining: Joining) {
    this.#joining = joining;
  }

  /** The hypotheses and likelihoods after the event, joined. Snapshots are given one at a time, in order from the first event. */
  joinedAfter(event: number, snapshot: Held): Held {
    const heads = new Set(
      [
        ...keysChanged(this.#before?.hypotheses, snapshot.hypotheses),
        ...keysChanged(this.#before?.likelihoods, snapshot.likelihoods),
      ].map(this.#joining.headOf),
    );
    this.#hypotheses.record(
      event,
      [...heads].map((head) => [head, this.#joinedHypothesis(snapshot, head)]),
    );
    this.#likelihoods.record(
      event,
      [...heads].map((head) => [head, this.#joinedLikelihood(snapshot, head)]),
    );
    this.#before = snapshot;
    return {
      hypotheses: this.#hypotheses.asOf(event),
      likelihoods: this.#likelihoods.asOf(event),
    };
  }

  /** The joined reading: the latest reading in it, under the id and from the start of the first, with what it rests on named by joined readings. */
  #joinedHypothesis(snapshot: Held, head: string): Hypothesis | undefined {
    const first = snapshot.hypotheses.get(head);
    const latest = this.#latestMember(snapshot, head);
    const found =
      latest === undefined ? undefined : snapshot.hypotheses.get(latest);
    if (first === undefined || found === undefined) return undefined;
    const restsOn = [...new Set(found.restsOn.map(this.#joining.headOf))];
    return { ...found, id: head, start: first.start, restsOn };
  }

  /** A joined reading is as likely as the latest reading in it. */
  #joinedLikelihood(snapshot: Held, head: string): number | undefined {
    const latest = this.#latestMember(snapshot, head);
    return latest === undefined ? undefined : snapshot.likelihoods.get(latest);
  }

  #latestMember(snapshot: Held, head: string): string | undefined {
    let latest: string | undefined;
    for (const id of this.#joining.membersOf(head))
      if (snapshot.hypotheses.has(id)) latest = id;
    return latest;
  }
}
