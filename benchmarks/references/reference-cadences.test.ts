import { describe, expect, it } from "vitest";
import type { LabelledCadence } from "./cadence-labels";
import { type MeasureSpan, placeLabels } from "./place-labels";
import { readRomanText } from "./read-roman-text";
import { referenceCadencesOf } from "./reference-cadences";

const SPANS = new Map<number, MeasureSpan>(
  Array.from({ length: 8 }, (_, index) => [
    index + 1,
    { start: index, length: 1 },
  ]),
);

const SCORE = {
  beatLengthAt: () => 0.25,
  spans: SPANS,
  isTonicOnTop: () => true,
};

const expert = (
  text: string,
  labelled: readonly LabelledCadence[] | undefined = undefined,
) => ({
  name: `expert ${text.length}`,
  labels: placeLabels(readRomanText(text), SPANS),
  labelled,
  phraseMarks: undefined,
});

const CADENCE = "m1 C: I\nm2 IV\nm3 V\nm4 I";

const agreements = (...experts: ReturnType<typeof expert>[]) =>
  referenceCadencesOf(experts, SCORE).cadences.map(
    (each) => `m${each.measure} ${each.kind} ${each.agreement}`,
  );

describe("referenceCadencesOf", () => {
  it("counts a cadence both experts imply once", () => {
    expect(agreements(expert(CADENCE), expert(`${CADENCE} `))).toEqual([
      "m4 PAC Both",
    ]);
  });

  it("counts a cadence whose chords the other expert gives as shared", () => {
    expect(
      agreements(expert(CADENCE), expert("m1 C: I\nm2 I\nm3 ii6 b3 V\nm4 I")),
    ).toEqual(["m4 PAC Both"]);
  });

  it("says where the other expert's chords give another kind", () => {
    expect(
      agreements(expert(CADENCE), expert("m1 C: I\nm2 IV\nm3 V\nm4 vi")),
    ).toEqual(["m4 PAC OtherKind", "m4 DC OtherKind"]);
  });

  it("says where the other expert's chords give no cadence", () => {
    expect(
      agreements(expert(CADENCE), expert("m1 C: I\nm2 IV\nm3 V\nm4 V")),
    ).toEqual(["m4 PAC OneExpert", "m3 HC Both"]);
  });

  it("says where there is no other expert", () => {
    expect(agreements(expert(CADENCE))).toEqual(["m4 PAC OnlyExpert"]);
  });

  it("takes an expert's labelled cadences in place of derived ones", () => {
    expect(
      agreements(expert(CADENCE, [{ measure: 3, offset: 0, kind: "HC" }])),
    ).toEqual(["m3 HC OnlyExpert"]);
  });

  it("does not count the chords of an expert who labels no cadence there as shared", () => {
    expect(
      agreements(
        expert(CADENCE, [{ measure: 2, offset: 0, kind: "HC" }]),
        expert(`${CADENCE} `),
      ),
    ).toEqual(["m2 HC OneExpert", "m4 PAC OneExpert"]);
  });

  it("says which cadences are labelled", () => {
    expect(
      referenceCadencesOf(
        [expert(CADENCE, [{ measure: 3, offset: 0.25, kind: "HC" }])],
        SCORE,
      ).cadences.map((each) => [each.beat, each.source]),
    ).toEqual([[2, "Labelled"]]);
  });

  it("checks the derivation against an expert's labels", () => {
    expect(
      referenceCadencesOf(
        [
          expert(CADENCE, [
            { measure: 4, offset: 0, kind: "IAC" },
            { measure: 2, offset: 0, kind: "HC" },
          ]),
        ],
        SCORE,
      ).derivations,
    ).toEqual([
      {
        expert: expert(CADENCE).name,
        labelled: 2,
        derived: 1,
        derivedLabelled: 1,
        labelledDerived: 1,
      },
    ]);
  });
});
