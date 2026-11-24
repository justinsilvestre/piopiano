import { describe, expect, it } from "vitest";
import { readRomanText } from "../references/read-roman-text";
import { timelineOf } from "../references/roman-text-timeline";
import { comparedSpansOf } from "./analyst-comparison";
import { misalignmentOf } from "./analyst-misalignment";

const measures = (numerals: readonly string[]) =>
  numerals.map((numeral, index) => `m${index + 1} ${numeral}`).join("\n");

const flagOf = (one: readonly string[], other: readonly string[]) =>
  misalignmentOf(
    comparedSpansOf(
      timelineOf(readRomanText(`m0 C: I\n${measures(one)}`)),
      timelineOf(readRomanText(`m0 C: I\n${measures(other)}`)),
    ),
  );

const tune = ["I", "IV", "V", "vi", "ii", "V", "I", "iii"];

describe("misalignmentOf", () => {
  it("accepts analyses that mostly agree", () => {
    expect(flagOf(tune, tune)).toBeUndefined();
  });

  it("flags roots that hardly ever agree", () => {
    expect(
      flagOf(
        tune,
        tune.map(() => "bII"),
      ),
    ).toMatch(/only/);
  });

  it("flags a sudden drop partway through", () => {
    const shifted = [...tune, ...tune.slice(1), "I"];
    expect(flagOf([...tune, ...tune], shifted)).toMatch(/from there on/);
  });
});
