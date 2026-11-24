import { describe, expect, it } from "vitest";
import { phraseMarksOf } from "./phrase-marks";

describe("phraseMarksOf", () => {
  it("marks the label a phrase mark follows", () => {
    expect(phraseMarksOf("m2 I b3 V ||")).toEqual([{ measure: 2, beat: 3 }]);
  });

  it("marks a label on the first beat", () => {
    expect(phraseMarksOf("m5 F: V ||")).toEqual([{ measure: 5, beat: 1 }]);
  });

  it("finds no mark in a line without one", () => {
    expect(phraseMarksOf("m2 I b3 V")).toEqual([]);
  });

  it("leaves out a repeat sign", () => {
    expect(phraseMarksOf("m2 I :||")).toEqual([]);
  });
});
