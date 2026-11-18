import { describe, expect, it } from "vitest";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import { toAnalysis } from "#state/harmonicAnalysis/engine/toAnalysis.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/observations/passageForTest.ts";
import { screenShowsAt } from "./screen-shown";

const block = (at: number, ...names: readonly string[]) => ({
  at,
  notes: names.map((name) => ({ name, length: 1 })),
});

/** C major then F major, each held a whole note, as the screen analyses them. */
function analysis() {
  const observations = observe(
    stepsOf([block(0, "C3", "E4", "G4", "C5"), block(1, "F3", "A4", "C5")]),
  );
  return toAnalysis(
    { title: "", composer: "", excerpt: "", musicXml: "" },
    observations,
    analyse(observations),
  );
}

describe("screenShowsAt", () => {
  it("draws the numeral of the key the interpretation followed takes", () => {
    expect(screenShowsAt(analysis(), 1)("numeral:chord:0:C:C")).toBe(true);
  });

  it("leaves out a live numeral in a key the interpretation does not take", () => {
    expect(screenShowsAt(analysis(), 1)("numeral:chord:0:C:G")).toBe(false);
  });

  it("draws a chord over the bass the interpretation takes", () => {
    expect(screenShowsAt(analysis(), 1)("chord:1:F")).toBe(true);
  });

  it("draws nothing for a hypothesis the screen does not know", () => {
    expect(screenShowsAt(analysis(), 1)("chord:9:X")).toBe(false);
  });
});
