import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { keysByPlace } from "#state/page/harmonicAnalysis/keysForTest.ts";
import { parallelKeyBefore } from "#state/page/harmonicAnalysis/parallelKeys.ts";

/** The keys of `keysByPlace` with G minor offered at the third event, after G major. */
const minorAfterMajor: Analysis = {
  ...keysByPlace,
  hypotheses: (keysByPlace.hypotheses ?? []).map((hypothesis) =>
    hypothesis.id === "aside"
      ? { ...hypothesis, label: "G minor", claim: "The music is in G minor." }
      : hypothesis,
  ),
};
const byId = (id: string) =>
  (minorAfterMajor.hypotheses ?? []).find(
    (each) => each.id === id,
  ) as Hypothesis;

describe("parallelKeyBefore", () => {
  it("finds the key with the same tonic that a key begins under", () => {
    expect(parallelKeyBefore(minorAfterMajor, 2, byId("aside"))).toEqual(
      key("G"),
    );
  });

  it("finds none for the key that began first", () => {
    expect(parallelKeyBefore(minorAfterMajor, 2, byId("away"))).toBeUndefined();
  });

  it("finds none for a key with no key of the same tonic", () => {
    const aMinor = keysByPlace.hypotheses?.find((each) => each.id === "aside");
    expect(aMinor && parallelKeyBefore(keysByPlace, 2, aMinor)).toBeUndefined();
  });
});
