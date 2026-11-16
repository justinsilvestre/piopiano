import { describe, expect, it } from "vitest";
import { clementiSonatina as analysis } from "#state/harmonicAnalysis/clementiSonatina.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import {
  changeGroups,
  changeLines,
  detailsOf,
  likelihoodCurve,
} from "#state/page/harmonicAnalysisDetails.ts";

const lastEvent = analysis.events.length - 1;
/** The event at which the melody's F in measure 3 steps down to E. */
const stepDownToE = 11;

describe("changeLines", () => {
  it("says a revision looks back when it is about music heard before the event", () => {
    const line = changeLines(analysis, stepDownToE).find(
      ({ change }) => change.hypothesis.id === "passing-F-3",
    );
    expect(line?.looksBack).toBe(true);
  });

  it("does not say so of a hypothesis that begins at the event", () => {
    const line = changeLines(analysis, 0).find(
      ({ change }) => change.hypothesis.id === "key-C",
    );
    expect(line?.looksBack).toBe(false);
  });

  it("lists the spans that only come to an end after the other revisions", () => {
    const kinds = changeLines(analysis, 18).map(
      ({ change }) => change.revision.kind,
    );
    expect(kinds).toEqual(["Emergence", "Emergence", "Boundary"]);
  });

  it("says where the revised hypothesis lies", () => {
    const line = changeLines(analysis, stepDownToE).find(
      ({ change }) => change.hypothesis.id === "passing-F-3",
    );
    expect(line?.place).toBe("Measure 3, beat 1");
  });
});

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

describe("changeGroups", () => {
  /** The event at which measure 8 arrives on G. */
  const arrivalOnG = 45;
  const groups = changeGroups(analysis, arrivalOnG);
  const groupOf = (id: string) =>
    groups.find(({ line }) => line.change.hypothesis.id === id);

  it("gathers the revisions that follow from another beneath it", () => {
    const followers = groupOf("key-G")?.followers ?? [];
    expect(followers.map((line) => line.change.hypothesis.id)).toContain(
      "numeral-I-8",
    );
  });

  it("does not list a revision that follows from another on its own", () => {
    expect(groupOf("numeral-I-8")).toBeUndefined();
  });

  it("puts a revision that follows from a follower under the same top revision", () => {
    const completedTriad = changeGroups(analysis, 3).find(
      ({ line }) => line.change.hypothesis.id === "chord-C-1",
    );
    expect(
      completedTriad?.followers.map((line) => line.change.hypothesis.id),
    ).toEqual(["key-C", "key-F", "numeral-I-1"]);
  });
});
