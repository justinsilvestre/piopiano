import { describe, expect, it } from "vitest";
import type { Analysis, Dependence } from "#state/harmonicAnalysis/analysis.ts";
import { heard } from "#state/harmonicAnalysis/authoring.ts";
import { groundGroupsAt } from "#state/harmonicAnalysis/groundGroups.ts";

/** A written analysis of one event in which "embellishment" rests on two chords in the given way. */
function writtenWith(dependence: Dependence): Analysis {
  return {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 1,
    hypotheses: [
      { id: "first", layer: "Harmony", label: "", claim: "" },
      { id: "second", layer: "Harmony", label: "", claim: "" },
      {
        id: "embellishment",
        layer: "Melody",
        label: "",
        claim: "",
        dependsOn: ["first", "second"],
        dependence,
      },
    ],
    events: [heard(0, "")],
  };
}

describe("groundGroupsAt in a written analysis", () => {
  it("gives each ground alone where the hypothesis needs all of them", () => {
    expect(groundGroupsAt(writtenWith("All"), 0, "embellishment")).toEqual([
      ["first"],
      ["second"],
    ]);
  });

  it("gives the grounds together where the hypothesis needs any one of them", () => {
    expect(groundGroupsAt(writtenWith("Any"), 0, "embellishment")).toEqual([
      ["first", "second"],
    ]);
  });

  it("gives no groups where the grounds only suggested the hypothesis", () => {
    expect(
      groundGroupsAt(writtenWith("Suggested"), 0, "embellishment"),
    ).toEqual([]);
  });
});
