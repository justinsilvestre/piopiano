import { describe, expect, it } from "vitest";
import { chords, measuresOf, stepsOf } from "#state/measureFixtures.ts";
import { measurePiece, type PieceJob } from "./piece-agreement";

const tonic = chords([[[0, 4], [64, 67, 72], [48]]]);
const dominant = chords([[[0, 4], [62, 67, 71], [43]]]);
const bars = [tonic, dominant, tonic];

const job = (texts: readonly string[], ends: PieceJob["ends"] = "Piece") =>
  measurePiece({
    score: { steps: stepsOf(bars), measures: measuresOf(bars) },
    experts: texts.map((text, index) => ({
      name: `expert ${index}`,
      text,
      cadenceTable: undefined,
      marksPhraseEnds: false,
    })),
    ends,
    measures: undefined,
  });

const CADENCE = "m1 C: I\nm2 V\nm3 I";

describe("measurePiece", () => {
  it("gives figures for each expert", () => {
    expect(job([CADENCE, CADENCE]).experts).toHaveLength(2);
  });

  it("compares the two experts over the whole passage", () => {
    expect(job([CADENCE, "m1 C: I\nm2 V7\nm3 I"]).between?.chord).toBe(3);
  });

  it("measures the time during which the experts name the same chord", () => {
    expect(job([CADENCE, CADENCE]).agreed.hindsight.chord.time).toBe(3);
  });

  it("has no comparison of experts where there is one", () => {
    expect(job([CADENCE]).between).toBeUndefined();
  });

  it("stops a theme where its analysis marks the first variation", () => {
    expect(
      job(["m1 C: I\nm2 V\nForm: Variation 1\nm3 I"], "Theme").events,
    ).toBe(2);
  });

  it("refuses a theme whose end is not marked", () => {
    expect(() => job([CADENCE], "Theme")).toThrow();
  });
});
