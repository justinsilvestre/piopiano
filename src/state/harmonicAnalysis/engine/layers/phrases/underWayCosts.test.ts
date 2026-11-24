import { describe, expect, it } from "vitest";
import {
  measuresUpTo,
  underWayCostBetween,
} from "#state/harmonicAnalysis/engine/layers/phrases/underWayCosts.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  melody,
  stepsOf,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

const heard = () => {
  const observations = observe(
    stepsOf(melody("C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5")),
  );
  return heardUpTo(observations, observations.events.length - 1);
};

function addedUp(after: number, before: number): number {
  const passage = heard();
  let cost = 0;
  for (let event = after + 1; event < before; event++)
    cost += measuresUpTo(passage, event) * 0.3;
  return cost;
}

describe("underWayCostBetween", () => {
  it("costs what adding up each event's cost does", () => {
    expect(underWayCostBetween(heard(), 1, 7, 0.3)).toBe(addedUp(1, 7));
  });

  it("costs the same once the sums are kept", () => {
    const passage = heard();
    underWayCostBetween(passage, 1, 7, 0.3);
    expect(underWayCostBetween(passage, 1, 5, 0.3)).toBe(addedUp(1, 5));
  });

  it("costs nothing before any event after the first", () => {
    expect(underWayCostBetween(heard(), 3, 4, 0.3)).toBe(0);
  });
});
