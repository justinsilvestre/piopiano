import { describe, expect, it } from "vitest";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { engineAnalysisOf } from "#state/harmonicAnalysis/engineAnalysisForTest.ts";
import { readingKindName } from "#state/page/harmonicAnalysis/chordRelations.ts";
import { lanes } from "#state/page/harmonicAnalysis/timeline.ts";

/** C major, then E major, a chromatic mediant, then A minor. */
const mediants = engineAnalysisOf(
  chords(
    ["C3", "E4", "G4", "C5"],
    ["E3", "G#4", "B4", "E5"],
    ["A3", "C5", "E5", "A5"],
  ),
);

const chordBarsAt = (eventIndex: number) =>
  lanes(mediants, eventIndex, undefined, new Map()).find(
    (lane) => lane.layer === "Harmony",
  )?.bars ?? [];

describe("lanes, for two chords a third apart", () => {
  const bars = chordBarsAt(2);
  const relation = bars.find((bar) => bar.belief.hypothesis.label === "C–E");
  const idOf = (label: string) =>
    bars.find((bar) => bar.belief.hypothesis.label === label)?.belief.hypothesis
      .id;

  it("draws the relation as a bracket", () => {
    expect(relation?.isBracket).toBe(true);
  });

  it("joins the bracket to the two chords it relates", () => {
    expect(relation?.joinedTo).toEqual([idOf("C"), idOf("E")]);
  });
});

describe("readingKindName", () => {
  const relation = chordBarsAt(2).find(
    (bar) => bar.belief.hypothesis.label === "C–E",
  )?.belief.hypothesis;

  it("names a relation between chords as related chords, not as a chord", () => {
    expect(relation && readingKindName(relation)).toBe("Related chords");
  });
});
