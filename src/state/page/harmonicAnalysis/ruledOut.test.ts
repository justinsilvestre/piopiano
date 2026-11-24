import { describe, expect, it } from "vitest";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  melody,
  stepsOf,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { toAnalysis } from "#state/harmonicAnalysis/engine/output/toAnalysis.ts";
import { detailsOf } from "#state/page/harmonicAnalysis/details.ts";
import { allRowsOf } from "#state/page/harmonicAnalysis/rowsForTest.ts";
import { lanes } from "#state/page/harmonicAnalysis/timeline.ts";

/** C E D G: the G, a leap after the D, rules out the D as a passing tone and confirms it as an incomplete neighbor. */
const observations = observe(stepsOf(melody("C5", "E5", "D5", "G5")));
const analysis = toAnalysis(
  { title: "", composer: "", excerpt: "", musicXml: "" },
  observations,
  analyse(observations),
);

describe("a hypothesis the notes rule out", () => {
  it("gets no bar on its lane", () => {
    const ids = lanes(
      analysis,
      3,
      undefined,
      allRowsOf(analysis, undefined).lanes,
    )
      .flatMap((lane) => lane.bars)
      .map((bar) => bar.belief.hypothesis.id);
    expect(ids).not.toContain("melody:2:Passing");
  });

  it("is listed in the details of the rival that survives", () => {
    const ruledOut = detailsOf(
      analysis,
      3,
      "melody:2:IncompleteNeighbor",
    )?.held?.ruledOut.map((belief) => belief.hypothesis.id);
    expect(ruledOut).toContain("melody:2:Passing");
  });

  it("keeps its bar while it is still possible", () => {
    const ids = lanes(
      analysis,
      2,
      undefined,
      allRowsOf(analysis, undefined).lanes,
    )
      .flatMap((lane) => lane.bars)
      .map((bar) => bar.belief.hypothesis.id);
    expect(ids).toContain("melody:2:Passing");
  });
});
