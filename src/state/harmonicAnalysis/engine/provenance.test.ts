import { describe, expect, it } from "vitest";
import { analyse, type State } from "#state/harmonicAnalysis/engine/engine.ts";
import { reasonsFor } from "#state/harmonicAnalysis/engine/provenance.ts";
import { snapshotOf } from "#state/harmonicAnalysis/engine/support.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  melody,
  stepsOf,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";

/** C D E in the right hand: the D, note 1, is a passing tone once the E is heard. */
const states = analyse(observe(stepsOf(melody("C5", "D5", "E5"))));
const snapshotAt = (eventIndex: number) =>
  snapshotOf(states[eventIndex] as State);

describe("reasonsFor", () => {
  it("credits one harmony going on when a passing tone is recognized", () => {
    const rules = reasonsFor(
      "melody:1:Passing",
      snapshotAt(1),
      snapshotAt(2),
      1,
    ).map((reason) => reason.rule);
    expect(rules).toContain("Continuity");
  });

  it("words a finding of the rival interpretation as heard the other way", () => {
    const descriptions = reasonsFor(
      "melody:1:Passing",
      snapshotAt(1),
      snapshotAt(2),
      1,
    ).map((reason) => reason.description);
    expect(
      descriptions.some((description) =>
        description.startsWith("Heard the other way"),
      ),
    ).toBe(true);
  });

  it("gives at most three reasons", () => {
    expect(
      reasonsFor("key:0:C", snapshotAt(0), snapshotAt(2), 1).length,
    ).toBeLessThanOrEqual(3);
  });

  it("gives only reasons that move the support the way it went", () => {
    const margins = reasonsFor(
      "melody:1:Passing",
      snapshotAt(1),
      snapshotAt(2),
      1,
    ).map((reason) => reason.margin);
    expect(margins.every((margin) => margin > 0)).toBe(true);
  });
});
