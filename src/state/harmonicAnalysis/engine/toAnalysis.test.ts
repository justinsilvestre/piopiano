import { describe, expect, it } from "vitest";
import { beliefsAt } from "#state/harmonicAnalysis/belief.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import { toAnalysis } from "#state/harmonicAnalysis/engine/toAnalysis.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  melody,
  stepsOf,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";

const passage = { title: "", composer: "", excerpt: "", musicXml: "" };

/** The engine's analysis of a melody in quarter notes, as the screen shows it. */
function analysisOf(...names: readonly string[]) {
  const observations = observe(stepsOf(melody(...names)));
  return toAnalysis(passage, observations, analyse(observations));
}

const supportAt = (eventIndex: number, id: string) =>
  beliefsAt(analysisOf("C5", "E5", "D5", "C5"), eventIndex).find(
    (belief) => belief.hypothesis.id === id,
  )?.support;

describe("toAnalysis", () => {
  it("gives a hypothesis the support the engine states", () => {
    expect(supportAt(3, "chord:0:C")).toBeCloseTo(2 / 3);
  });

  it("confirms a passing tone once the note after it is heard", () => {
    expect(supportAt(3, "melody:2:Passing")).toBe(1);
  });

  it("sets aside a hypothesis the notes rule out", () => {
    const passing = beliefsAt(analysisOf("C5", "E5", "D5", "G5"), 3).find(
      (belief) => belief.hypothesis.id === "melody:2:Passing",
    );
    expect(passing?.support).toBe(0);
  });

  it("measures spans in whole notes", () => {
    const belief = beliefsAt(analysisOf("C5", "E5", "D5", "C5"), 3).find(
      (each) => each.hypothesis.id === "melody:2:Passing",
    );
    expect(belief?.span).toEqual({ start: 0.5, end: 0.75 });
  });

  it("describes what begins at each event", () => {
    expect(analysisOf("C5", "E5").events[1]?.heard).toBe("E5 begins.");
  });

  it("names the pattern each hypothesis is an instance of", () => {
    const hypothesis = analysisOf("C5", "E5").hypotheses.find(
      (each) => each.id === "chord:0:C",
    );
    expect(hypothesis?.pattern?.id).toBe("triad-Major");
  });
});
