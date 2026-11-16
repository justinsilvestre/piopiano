import { describe, expect, it } from "vitest";
import { clementiSonatina as analysis } from "#state/harmonicAnalysis/clementiSonatina.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import {
  detailsOf,
  likelihoodCurve,
} from "#state/page/harmonicAnalysisDetails.ts";

const lastEvent = analysis.events.length - 1;

describe("detailsOf", () => {
  it("gives nothing when no hypothesis is chosen", () => {
    expect(detailsOf(analysis, 0, undefined)).toBeUndefined();
  });

  it("gives a hypothesis that is not proposed yet without what is held of it", () => {
    expect(detailsOf(analysis, 0, "key-G")?.held).toBeUndefined();
  });

  it("lists the rivals proposed so far", () => {
    const rivals = detailsOf(analysis, lastEvent, "key-G")?.held?.rivals ?? [];
    expect(rivals.map((rival) => rival.hypothesis.id)).toEqual(["key-C-on"]);
  });

  it("lists what the hypothesis rests on", () => {
    const restsOn =
      detailsOf(analysis, lastEvent, "numeral-I-8")?.held?.restsOn ?? [];
    expect(restsOn.map((each) => each.hypothesis.id)).toEqual([
      "key-G",
      "chord-G-8",
    ]);
  });
});

describe("detailsOf in an analysis worked out from the notes", () => {
  it("lists what the hypothesis rests on at that note, though it comes to rest on something else later", () => {
    const restsOn =
      detailsOf(engineClementiSonatina(), 5, "numeral:chord:0:C:F")?.held
        ?.restsOn ?? [];
    expect(restsOn.map((each) => each.hypothesis.id)).toEqual([
      "chord:0:C",
      "key:0:F",
    ]);
  });
});

describe("likelihoodCurve", () => {
  it("runs from the event that proposed the hypothesis to the end of the current event", () => {
    expect(likelihoodCurve(analysis, "chord-Am-1", 4)).toEqual([
      [1, 0.2],
      [3, 0.05],
      [5, 0.05],
    ]);
  });
});
