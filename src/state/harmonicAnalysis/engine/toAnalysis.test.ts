import { describe, expect, it } from "vitest";
import { beliefIn, beliefsAt } from "#state/harmonicAnalysis/belief.ts";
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

const beliefAfter = (id: string, ...names: readonly string[]) =>
  beliefIn(analysisOf(...names), id, 3);

describe("toAnalysis", () => {
  it("gives a hypothesis the fit the engine states", () => {
    expect(beliefAfter("chord:0:C", "C5", "E5", "D5", "C5")?.fit).toBeCloseTo(
      2 / 3,
    );
  });

  it("confirms a passing tone once the note after it is heard", () => {
    expect(beliefAfter("melody:2:Passing", "C5", "E5", "D5", "C5")?.fit).toBe(
      1,
    );
  });

  it("rules out a hypothesis whose definition the notes can no longer meet", () => {
    expect(
      beliefAfter("melody:2:Passing", "C5", "E5", "D5", "G5")?.standing,
    ).toBe("RuledOut");
  });

  it("finds a hypothesis on the best path of its layer as likely as any", () => {
    expect(beliefAfter("key:0:C", "C5", "E5", "D5", "C5")?.likelihood).toBe(1);
  });

  it("gives no likelihood to a hypothesis the notes rule out", () => {
    expect(
      beliefAfter("melody:2:Passing", "C5", "E5", "D5", "G5")?.likelihood,
    ).toBe(0);
  });

  it("says how far behind the best path a hypothesis of a ranked layer may fall", () => {
    expect(
      analysisOf("C5", "E5", "D5", "C5").events[3]?.rankings?.Key?.margin,
    ).toBe(6);
  });

  it("says that a condition still waiting to be met is not met yet", () => {
    const waiting = analysisOf("C5", "E5", "G5", "E5", "G4", "B4", "D5", "B4")
      .events.flatMap((event) => event.revisions)
      .flatMap((revision) => revision.evidence)
      .filter((each) => each.kind === "Condition" && each.isPending === true);
    expect(waiting.length).toBeGreaterThan(0);
  });

  it("measures spans in whole notes", () => {
    const belief = beliefsAt(analysisOf("C5", "E5", "D5", "C5"), 3).find(
      (each) => each.hypothesis.id === "melody:2:Passing",
    );
    expect(belief?.span).toEqual({ start: 0.5, end: 0.75 });
  });

  it("describes what begins at each event", () => {
    expect(analysisOf("C5", "E5").events[1]?.heard).toBe(
      "E in the right hand, a third above the C.",
    );
  });

  it("names a reading of the bass as the bass, after its note", () => {
    const labels = analysisOf("C5", "E5")
      .hypotheses.filter((each) => each.pattern?.id === "bass")
      .map((each) => each.label);
    expect(labels).toContain("Bass: C");
  });

  it("names the pattern each hypothesis is an instance of", () => {
    const hypothesis = analysisOf("C5", "E5").hypotheses.find(
      (each) => each.id === "chord:0:C",
    );
    expect(hypothesis?.pattern?.id).toBe("triad-Major");
  });
});
