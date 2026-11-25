import { describe, expect, it } from "vitest";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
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

/** At the end of Clementi's Sonatina, F/C offered behind Am/C and D offered from beat 3 behind D are a third apart. */
describe("lanes, for two chords a third apart offered behind the chords heard", () => {
  const analysis = engineClementiSonatina();
  const end = analysis.events.length - 1;
  const relationId =
    "succession:chromatic-mediant-relationship:chord:39-41:Am:behind:loneLine:F>chord:43:D:behind:earlierBeat:D";
  const isDrawn = (chosenId?: string) =>
    lanes(analysis, end, chosenId, new Map())
      .flatMap((lane) => lane.bars)
      .some((bar) => bar.belief.hypothesis.id === relationId);

  it("draws no bracket for their relation", () => {
    expect(isDrawn()).toBe(false);
  });

  it("draws the bracket once it is chosen", () => {
    expect(isDrawn(relationId)).toBe(true);
  });
});
