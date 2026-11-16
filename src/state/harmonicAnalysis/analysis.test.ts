import { describe, expect, it } from "vitest";
import {
  type Analysis,
  dependentIdsAt,
  groundIdsAt,
} from "#state/harmonicAnalysis/analysis.ts";

/** A numeral that rests on a key from measure 4 in the end, but on a key from the start after the first event. */
const analysis: Analysis = {
  title: "",
  composer: "",
  excerpt: "",
  musicXml: "",
  firstMeasureNumber: 1,
  measureLength: 1,
  beatLength: 0.25,
  length: 0.5,
  events: [
    {
      onset: 0,
      heard: "",
      revisions: [],
      dependsOn: new Map([["numeral", ["chord", "key-from-start"]]]),
    },
    { onset: 0.25, heard: "", revisions: [] },
  ],
  hypotheses: [
    { id: "chord", layer: "Harmony", label: "C", claim: "" },
    { id: "key-from-start", layer: "Key", label: "F", claim: "" },
    { id: "key-from-measure-4", layer: "Key", label: "F", claim: "" },
    {
      id: "numeral",
      layer: "Function",
      label: "V",
      claim: "",
      dependsOn: ["chord", "key-from-measure-4"],
    },
  ],
};

describe("groundIdsAt", () => {
  it("gives what an event says a hypothesis rests on", () => {
    expect(groundIdsAt(analysis, 0, "numeral")).toEqual([
      "chord",
      "key-from-start",
    ]);
  });

  it("gives what the hypothesis itself says where the event says nothing", () => {
    expect(groundIdsAt(analysis, 1, "numeral")).toEqual([
      "chord",
      "key-from-measure-4",
    ]);
  });

  it("gives nothing for a hypothesis that rests on nothing", () => {
    expect(groundIdsAt(analysis, 0, "chord")).toEqual([]);
  });
});

describe("dependentIdsAt", () => {
  it("lists the hypotheses resting on the given one after the event", () => {
    expect(dependentIdsAt(analysis, 0, "key-from-start")).toEqual(["numeral"]);
  });

  it("leaves out a hypothesis that comes to rest on the given one only later", () => {
    expect(dependentIdsAt(analysis, 0, "key-from-measure-4")).toEqual([]);
  });
});
