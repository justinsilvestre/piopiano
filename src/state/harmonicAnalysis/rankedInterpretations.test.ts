import { describe, expect, it } from "vitest";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import { rankedInterpretationsAt } from "#state/harmonicAnalysis/rankedInterpretations.ts";

const analysis = engineClementiSonatina();
const mostLikely = (eventIndex: number) =>
  rankedInterpretationsAt(analysis, eventIndex)?.[0]?.memberIds ?? new Set();
const alternative = (eventIndex: number, rootId: string) =>
  rankedInterpretationsAt(analysis, eventIndex)?.find(
    (each) => each.root?.hypothesis.id === rootId,
  )?.memberIds ?? new Set();

/** Event 18 is the downbeat of measure 4, event 35 the F♯ of measure 6, and event 41 the third beat of measure 7. */
describe("rankedInterpretationsAt on the opening of Clementi's Sonatina", () => {
  it("takes the chords of the best path into the most likely interpretation", () => {
    expect(mostLikely(20).has("chord:18:G")).toBe(true);
  });

  it("leaves out chords off the best path", () => {
    expect(mostLikely(20).has("chord:0:C")).toBe(false);
  });

  it("takes a numeral whose chord and key are on the best paths where it lies", () => {
    expect(mostLikely(52).has("numeral:chord:41-43:G:G")).toBe(true);
  });

  it("takes a numeral into the alternative of the key it rests on at that note, though it comes to rest on a later one", () => {
    expect(alternative(5, "key:0:F").has("numeral:chord:0:C:F")).toBe(true);
  });

  it("leaves out a numeral in a key the best path has already left", () => {
    expect(mostLikely(52).has("numeral:chord:41-43:G:C")).toBe(false);
  });

  it("takes the perfect authentic cadence in G major, whose dominant leads into its tonic", () => {
    expect(mostLikely(52).has("cadence:numeral:chord:45:G:G:Authentic")).toBe(
      true,
    );
  });

  it("takes a passing tone that rests on a chord of the best path", () => {
    expect(mostLikely(20).has("melody:15:Passing")).toBe(true);
  });

  it("lists the alternatives least far behind first", () => {
    const shortfalls = (
      analysis.events[52]?.rankings?.Harmony?.alternatives ?? []
    ).map((each) => each.shortfall);
    expect(shortfalls).toEqual([...shortfalls].sort((a, b) => a - b));
  });

  it("gives nothing for an analysis without rankings", () => {
    expect(
      rankedInterpretationsAt(
        { ...analysis, events: [{ onset: 0, heard: "", revisions: [] }] },
        0,
      ),
    ).toBeUndefined();
  });
});
