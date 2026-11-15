import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatinaSteps.ts";
import { withoutSupport } from "#state/harmonicAnalysis/engine/dependence.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";

const snapshots = analyse(observe(steps.slice(0, 13)));
const latest = snapshots.at(-1)?.hypotheses ?? new Map<string, Hypothesis>();

/** The latest hypotheses with one of them unlikely. */
function withUnlikely(id: string): ReadonlyMap<string, Hypothesis> {
  const hypothesis = latest.get(id);
  if (hypothesis === undefined) throw new Error(`No hypothesis ${id}`);
  return new Map([...latest, [id, { ...hypothesis, status: "Unlikely" }]]);
}

const fallenIds = (hypotheses: ReadonlyMap<string, Hypothesis>) =>
  withoutSupport(hypotheses).map((each) => each.id);

describe("withoutSupport", () => {
  it("makes a numeral unlikely whose key is unlikely", () => {
    expect(fallenIds(withUnlikely("key:0:C"))).toContain(
      "numeral:chord:0-10:C:C",
    );
  });

  it("keeps a key whose suggesting chord is unlikely", () => {
    expect(fallenIds(withUnlikely("chord:0-10:C"))).not.toContain("key:0:C");
  });

  it("finds nothing to make unlikely while every support holds", () => {
    expect(fallenIds(latest)).toEqual([]);
  });
});
