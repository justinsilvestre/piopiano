import { describe, expect, it } from "vitest";
import { beliefsAt } from "#state/harmonicAnalysis/belief.ts";
import { steps } from "#state/harmonicAnalysis/clementiSonatinaSteps.ts";
import { analyse, type State } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotOf } from "#state/harmonicAnalysis/engine/support.ts";
import { toAnalysis } from "#state/harmonicAnalysis/engine/toAnalysis.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";

// The analysis takes over a second, so the tests share one run.
const observations = observe(steps);
const states = analyse(observations);
const analysis = toAnalysis(
  { title: "Sonatina", composer: "Clementi", excerpt: "mm. 1–8", musicXml: "" },
  observations,
  states,
);
const lastEvent = states.length - 1;
const engineSupports = snapshotOf(states[lastEvent] as State).supports;
const revisions = analysis.events.flatMap((event) => event.revisions);

/** Revisions are only recorded when support moves by at least this much, so the analysis can lag the engine by less. */
const SMALLEST_CHANGE = 0.05;

describe("toAnalysis on the opening of Clementi's Sonatina", () => {
  it("has one event for each event of the passage", () => {
    expect(analysis.events).toHaveLength(observations.events.length);
  });

  it("revises only hypotheses it defines", () => {
    const ids = new Set(analysis.hypotheses.map((hypothesis) => hypothesis.id));
    expect(revisions.every((revision) => ids.has(revision.hypothesisId))).toBe(
      true,
    );
  });

  it("gives every revision a support between 0 and 1", () => {
    expect(
      revisions.every(({ support = -1 }) => support >= 0 && support <= 1),
    ).toBe(true);
  });

  it("first revises each hypothesis by its emergence", () => {
    const firsts = new Map<string, string>();
    for (const revision of revisions)
      if (!firsts.has(revision.hypothesisId))
        firsts.set(revision.hypothesisId, revision.kind);
    expect(new Set(firsts.values())).toEqual(new Set(["Emergence"]));
  });

  it("ends with each hypothesis at the support the engine gives it", () => {
    const off = beliefsAt(analysis, lastEvent).filter(
      (belief) =>
        Math.abs(
          belief.support - (engineSupports.get(belief.hypothesis.id) ?? 0),
        ) >= SMALLEST_CHANGE,
    );
    expect(off.map((belief) => belief.hypothesis.id)).toEqual([]);
  });
});
