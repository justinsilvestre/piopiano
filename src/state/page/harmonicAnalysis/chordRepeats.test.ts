import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { because, emerged, heard } from "#state/harmonicAnalysis/authoring.ts";
import { beliefsAt } from "#state/harmonicAnalysis/belief.ts";
import { withoutFarChordRepeats } from "#state/page/harmonicAnalysis/chordRepeats.ts";

/** G over the whole measure, and G again from beat 3, far less likely, as if the chord began anew there; then D from beat 3, as likely as G. */
describe("withoutFarChordRepeats", () => {
  const chord = (id: string, rivals: readonly string[] = []): Hypothesis => ({
    id,
    layer: "Harmony",
    label: id.slice(0, 1),
    claim: "",
    rivals,
  });
  const passage: Analysis = {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 1,
    hypotheses: [chord("G"), chord("G again", ["G"]), chord("D", ["G"])],
    events: [
      heard(
        0,
        "",
        emerged("G", { start: 0, end: 1 }, because("Continuity", 0.6, "")),
        emerged(
          "G again",
          { start: 0.5, end: 1 },
          because("Continuity", 0.01, ""),
        ),
        emerged("D", { start: 0.5, end: 1 }, because("Continuity", 0.6, "")),
      ),
    ],
  };
  const idsDrawn = (chosenId?: string) =>
    withoutFarChordRepeats(
      passage,
      0,
      beliefsAt(passage, 0).map((belief) => ({ belief, isDerived: false })),
      chosenId,
    ).map(({ belief }) => belief.hypothesis.id);

  it("leaves out the far less likely chord", () => {
    expect(idsDrawn()).toEqual(["G", "D"]);
  });

  it("keeps the far less likely chord once it is chosen", () => {
    expect(idsDrawn("G again")).toContain("G again");
  });
});

/** G♯°7 heard twice over the same beat, both far less likely than Bø7, as at K310/1 m. 10. */
describe("withoutFarChordRepeats with two far less likely chords of one name", () => {
  const chord = (
    id: string,
    label: string,
    rivals: readonly string[] = [],
  ): Hypothesis => ({
    id,
    layer: "Harmony",
    label,
    claim: "",
    rivals,
  });
  const passage: Analysis = {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 1,
    hypotheses: [
      chord("B", "Bø7"),
      chord("G♯ short", "G♯°7", ["B"]),
      chord("G♯ long", "G♯°7", ["B"]),
    ],
    events: [
      heard(
        0,
        "",
        emerged("B", { start: 0, end: 1 }, because("Continuity", 0.6, "")),
        emerged(
          "G♯ short",
          { start: 0.25, end: 0.5 },
          because("Continuity", 0.001, ""),
        ),
        emerged(
          "G♯ long",
          { start: 0.25, end: 0.75 },
          because("Continuity", 0.001, ""),
        ),
      ),
    ],
  };

  it("draws one of them", () => {
    expect(
      withoutFarChordRepeats(
        passage,
        0,
        beliefsAt(passage, 0).map((belief) => ({ belief, isDerived: false })),
        undefined,
      ).map(({ belief }) => belief.hypothesis.id),
    ).toEqual(["B", "G♯ long"]);
  });
});
