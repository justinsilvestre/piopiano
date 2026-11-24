import { describe, expect, it } from "vitest";
import { readRomanText } from "../references/read-roman-text";
import { timelineOf } from "../references/roman-text-timeline";
import { comparedSpansOf } from "./analyst-comparison";

const compared = (one: string, other: string) =>
  comparedSpansOf(
    timelineOf(readRomanText(one)),
    timelineOf(readRomanText(other)),
  );

const kindsOf = (one: string, other: string) =>
  compared(one, other).map((span) => span.disagreement);

describe("comparedSpansOf", () => {
  it("cuts the timeline at every label boundary of either analysis", () => {
    expect(
      compared("m1 C: I b3 V", "m1 C: I b2 IV b3 V").map((span) => [
        span.start,
        span.end,
      ]),
    ).toEqual([
      [1, 1.25],
      [1.25, 1.5],
      [1.5, 2],
    ]);
  });

  it("agrees on a seventh chord and its triad", () => {
    expect(compared("m1 C: V", "m1 C: V7")[0]?.chord).toBe(true);
  });

  it("compares inversions", () => {
    expect(compared("m1 C: V6", "m1 C: V65")[0]?.inversion).toBe(true);
  });

  describe("for the kind of disagreement", () => {
    it("finds the same chord read in another key", () => {
      expect(kindsOf("m1 C: V", "m1 G: I")).toEqual(["KeyOnly"]);
    });

    it("finds a tonic six-four against the dominant on its bass", () => {
      expect(kindsOf("m1 C: Cad64", "m1 C: V")).toEqual(["CadentialSixFour"]);
    });

    it("finds a chord held where the other analyst divides the span", () => {
      expect(kindsOf("m1 C: I", "m1 C: I b2 IV b3 I")).toEqual([
        undefined,
        "Subdivision",
        undefined,
      ]);
    });

    it("finds another root over the same span", () => {
      expect(kindsOf("m1 C: I", "m1 C: vi")).toEqual(["Other"]);
    });

    it("finds no disagreement where key and chord agree", () => {
      expect(kindsOf("m1 C: I", "m1 C: I6")).toEqual([undefined]);
    });
  });

  it("leaves out spans where either chord cannot be read", () => {
    expect(compared("m1 C: I b3 Xyz", "m1 C: I")).toHaveLength(1);
  });
});
