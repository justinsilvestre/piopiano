import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaSteps.ts";
import {
  analyse,
  type Snapshot,
} from "#state/harmonicAnalysis/engine/engine.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  joinedBasses,
  readingsContinued,
} from "#state/harmonicAnalysis/engine/output/joinedBasses.ts";

const observations = observe(steps);
const snapshots = analyse(observations);
const joined = joinedBasses(observations, snapshots).snapshots;

/** The first reading of the run each reading of the bass belongs to, or the reading itself. */
function headFinder(): (id: string) => string {
  const continued = readingsContinued(observations, snapshots);
  const headOf = (id: string): string => {
    const earlier = continued.get(id);
    return earlier === undefined ? id : headOf(earlier);
  };
  return headOf;
}

/** Each snapshot's hypotheses joined in full, one map per event, as the joining is defined. */
function hypothesesJoinedInFull(
  snapshot: Snapshot,
  headOf: (id: string) => string,
): ReadonlyMap<string, Hypothesis> {
  const found = new Map<string, Hypothesis>();
  for (const each of snapshot.hypotheses.values()) {
    const head = snapshot.hypotheses.get(headOf(each.id)) ?? each;
    const restsOn = [...new Set(each.restsOn.map(headOf))];
    found.set(head.id, { ...each, id: head.id, start: head.start, restsOn });
  }
  return found;
}

/** Each snapshot's likelihoods joined in full: a joined reading is as likely as the latest reading in it. */
function likelihoodsJoinedInFull(
  snapshot: Snapshot,
  headOf: (id: string) => string,
): ReadonlyMap<string, number> {
  const found = new Map<string, number>();
  for (const id of snapshot.hypotheses.keys()) {
    const likelihood = snapshot.likelihoods.get(id);
    if (likelihood === undefined) found.delete(headOf(id));
    else found.set(headOf(id), likelihood);
  }
  return found;
}

describe("joinedBasses, on the Clementi passage", () => {
  it("joins some readings of the bass", () => {
    expect(joined.at(-1)?.hypotheses.size).toBeLessThan(
      snapshots.at(-1)?.hypotheses.size ?? 0,
    );
  });

  it("gives at every event the hypotheses joined in full", () => {
    const headOf = headFinder();
    expect(joined.map((each) => [...each.hypotheses])).toEqual(
      snapshots.map((each) => [...hypothesesJoinedInFull(each, headOf)]),
    );
  });

  it("gives at every event the likelihoods joined in full", () => {
    const headOf = headFinder();
    expect(joined.map((each) => new Map(each.likelihoods))).toEqual(
      snapshots.map((each) => likelihoodsJoinedInFull(each, headOf)),
    );
  });
});
