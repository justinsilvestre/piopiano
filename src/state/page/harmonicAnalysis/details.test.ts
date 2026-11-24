import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import {
  because,
  emerged,
  from,
  heard,
} from "#state/harmonicAnalysis/authoring.ts";
import { clementiSonatina as analysis } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatina.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { engineAnalysisOf } from "#state/harmonicAnalysis/engineAnalysisForTest.ts";
import {
  detailsOf,
  likelihoodCurve,
} from "#state/page/harmonicAnalysis/details.ts";
import { groupsAnalysis } from "#state/page/harmonicAnalysis/groupsForTest.ts";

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
      "key:0:F",
      "chord:0:C",
    ]);
  });
});

describe("detailsOf, for the half-diminished seventh in measure 6 of Clementi's Sonatina, proposed again at measure 7", () => {
  const analysis = engineClementiSonatina();
  const held = () =>
    detailsOf(analysis, analysis.events.length - 1, "chord:35-37:F♯ø7")?.held;

  it("lists no reading of the same chord from the same beat among its rivals", () => {
    expect(
      held()?.rivals.some((each) => each.hypothesis.label === "F♯ø7"),
    ).toBe(false);
  });

  it("tells its story from where the chord was first proposed", () => {
    expect(held()?.history[0]?.eventIndex).toBe(35);
  });

  it("tells its own proposal as its stretch placed anew", () => {
    expect(
      held()?.history.find((change) => change.eventIndex === 37)?.revision.kind,
    ).toBe("Resegmentation");
  });
});

describe("detailsOf, for a hypothesis that rests on several with one name", () => {
  const chord = (id: string): Hypothesis => ({
    id,
    layer: "Harmony",
    label: "C",
    claim: "",
  });
  const found = (weight: number) => because("Continuity", weight, "");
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
      chord("short"),
      chord("long"),
      chord("later"),
      {
        id: "note",
        layer: "Melody",
        label: "P",
        claim: "",
        dependsOn: ["short", "long", "later"],
        dependence: "Any",
      },
    ],
    events: [
      heard(
        0,
        "",
        emerged("short", from(1, 1), found(0.1)),
        emerged("long", from(1, 1), found(0.6)),
        emerged("later", from(1, 3), found(0.4)),
        emerged("note", from(1, 2), found(0.5)),
      ),
    ],
  };
  const restsOn = detailsOf(passage, 0, "note")?.held?.restsOn ?? [];

  it("lists the likeliest of those that begin together, and each that begins elsewhere", () => {
    expect(restsOn.map((each) => each.hypothesis.id)).toEqual([
      "long",
      "later",
    ]);
  });
});

describe("detailsOf, for a tonic held across a neighbor chord", () => {
  const neighbored = engineAnalysisOf(
    chords(
      ["C3", "E4", "G4", "C5"],
      ["C3", "F4", "A4", "C5"],
      ["C3", "E4", "G4", "C5"],
      ["B2", "D4", "G4", "D5"],
    ),
  );
  const held = () => detailsOf(neighbored, 3, "held:chord:0-1:C:2")?.held;
  const labelsOf = (beliefs: readonly { hypothesis: Hypothesis }[] = []) =>
    beliefs.map((each) => each.hypothesis.label);

  it("lists the chords it takes in", () => {
    expect(labelsOf(held()?.takesIn)).toEqual(["C", "F/C", "C"]);
  });

  it("lists none of the chords it takes in among its rivals", () => {
    expect(labelsOf(held()?.rivals)).not.toContain("F/C");
  });

  it("lists none of the chords it takes in among the rivals the notes ruled out", () => {
    expect(labelsOf(held()?.ruledOut)).not.toContain("F/C");
  });

  it("lists what it rests on besides the chords it takes in", () => {
    expect(labelsOf(held()?.restsOn)).toEqual(["C: I"]);
  });

  it("places it from the first chord it takes in to the end of the last", () => {
    expect(held()?.place).toBe("Measure 1 to measure 2, beat 2");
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

describe("detailsOf, for a group that may begin in several places", () => {
  const held = () => detailsOf(groupsAnalysis, 0, "from-beat-1")?.held;

  it("lists where else it may begin", () => {
    expect(held()?.beginnings.map(({ place }) => place)).toEqual([
      "Measure 1, beat 2",
    ]);
  });

  it("does not list those beginnings as what it competes with", () => {
    expect(held()?.rivals.map(({ hypothesis }) => hypothesis.id)).not.toContain(
      "from-beat-2",
    );
  });
});
