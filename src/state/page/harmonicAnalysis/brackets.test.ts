import { describe, expect, it } from "vitest";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { engineAnalysisOf } from "#state/harmonicAnalysis/engineAnalysisForTest.ts";
import { lanes } from "#state/page/harmonicAnalysis/timeline.ts";

/** C, then F over C, then C again, a neighbor chord between two hearings of the tonic, then G over B. */
const analysis = engineAnalysisOf(
  chords(
    ["C3", "E4", "G4", "C5"],
    ["C3", "F4", "A4", "C5"],
    ["C3", "E4", "G4", "C5"],
    ["B2", "D4", "G4", "D5"],
  ),
);

const HELD = "held:chord:0-1:C:2";

function laneAt(layer: string, chosenId?: string) {
  return lanes(analysis, 3, chosenId, new Map()).find(
    (lane) => lane.layer === layer,
  );
}

function barOf(layer: string, id: string, chosenId?: string) {
  return laneAt(layer, chosenId)?.bars.find(
    (bar) => bar.belief.hypothesis.id === id,
  );
}

describe("lanes, for a tonic held across a neighbor chord", () => {
  it("draws no bar for the held harmony on the chords row", () => {
    expect(barOf("Harmony", HELD)).toBeUndefined();
  });

  it("draws the held harmony on the numerals row as a bracket", () => {
    expect(barOf("Function", HELD)?.isBracket).toBe(true);
  });

  it("joins the bracket to the numerals of the chords it takes in", () => {
    expect(barOf("Function", HELD)?.joinedTo).toEqual([
      "numeral:chord:0-1:C:C",
      "numeral:chord:1-2:F:C",
      "numeral:chord:2-3:C:C",
    ]);
  });

  it("draws the bracket from the start of the first numeral to the end of the last", () => {
    const bracket = barOf("Function", HELD);
    expect([bracket?.start, bracket?.end]).toEqual([0, 1.5]);
  });

  it("lies in the row right under the numerals it takes in", () => {
    expect(barOf("Function", HELD)?.row).toBe(
      (barOf("Function", "numeral:chord:1-2:F:C")?.row ?? -1) + 1,
    );
  });

  it("leaves the lead-in to the neighbor chord's numeral beneath it", () => {
    const leadIn = laneAt("Function")?.bars.find(
      (bar) => bar.tail !== undefined,
    );
    expect(leadIn?.row).toBe((barOf("Function", HELD)?.row ?? -1) + 1);
  });

  it("lies above the progression over the same chords", () => {
    expect(barOf("Function", HELD)?.row).toBeLessThan(
      barOf("Function", "progression:TonicDominantTonic:numeral:chord:2-3:C:C")
        ?.row ?? -1,
    );
  });

  it("is drawn solid, as the way of hearing followed takes it", () => {
    expect(barOf("Function", HELD)?.leads).toBe(true);
  });

  describe("with the held harmony chosen", () => {
    it("marks a chord it takes in as supporting it", () => {
      expect(barOf("Harmony", "chord:1-2:F", HELD)?.emphasis).toBe(
        "Supporting",
      );
    });

    it("marks the tail of a chord it takes in as supporting it", () => {
      expect(
        barOf("Harmony", "chord:1-2:F:behind:earlierBeat:F", HELD)?.emphasis,
      ).toBe("Supporting");
    });
  });

  describe("with a chord it takes in chosen", () => {
    it("marks the bracket as supporting it", () => {
      expect(barOf("Function", HELD, "chord:1-2:F")?.emphasis).toBe(
        "Supporting",
      );
    });
  });
});

describe("lanes, for a tonic held up to the dominant over chords the analysis lists as its rivals", () => {
  const rising = engineAnalysisOf(
    chords(
      ["C3", "E4", "G4", "C5"],
      ["D3", "F4", "A4", "D5"],
      ["E3", "G4", "C5", "E5"],
      ["F3", "A4", "C5", "F5"],
      ["G3", "B4", "D5", "G5"],
    ),
  );

  it("draws the bracket solid, as the way of hearing followed takes it", () => {
    const bracket = lanes(rising, 4, undefined, new Map())
      .find((lane) => lane.layer === "Function")
      ?.bars.find((bar) => bar.belief.hypothesis.id === "held:chord:0:C:4");
    expect(bracket?.leads).toBe(true);
  });
});
