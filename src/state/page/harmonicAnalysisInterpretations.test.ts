import { describe, expect, it } from "vitest";
import { clementiSonatina as analysis } from "#state/harmonicAnalysis/clementiSonatina.ts";
import {
  choiceGroups,
  choices,
  type HeardAs,
  membersHeard,
} from "#state/page/harmonicAnalysisInterpretations.ts";

const lastEvent = analysis.events.length - 1;
const stayingInC: HeardAs = { kind: "Alternative", rootId: "key-C-on" };

describe("choices", () => {
  it("offers everything and the most likely interpretation before any alternative", () => {
    expect(
      choices(analysis, lastEvent, { kind: "Everything" })
        .slice(0, 2)
        .map((choice) => choice.heardAs.kind),
    ).toEqual(["Everything", "MostLikely"]);
  });

  it("says in which measures an alternative's root lies", () => {
    const choice = choices(analysis, lastEvent, stayingInC).find(
      (each) => each.root?.hypothesis.id === "key-C-on",
    );
    expect(choice?.place).toBe("mm. 7–8");
  });

  it("marks the chosen alternative", () => {
    const chosen = choices(analysis, lastEvent, stayingInC).filter(
      (choice) => choice.isChosen,
    );
    expect(chosen.map((choice) => choice.root?.hypothesis.id)).toEqual([
      "key-C-on",
    ]);
  });

  it("falls back to everything while the chosen alternative has not come up yet", () => {
    const chosen = choices(analysis, 0, stayingInC).filter(
      (choice) => choice.isChosen,
    );
    expect(chosen.map((choice) => choice.heardAs.kind)).toEqual(["Everything"]);
  });
});

describe("choiceGroups", () => {
  const groups = choiceGroups(analysis, lastEvent, { kind: "Everything" });

  it("puts the choices for every row first", () => {
    expect(groups.general.map((choice) => choice.heardAs.kind)).toEqual([
      "Everything",
      "MostLikely",
    ]);
  });

  it("gathers each alternative in the row of the hypothesis that sets it apart", () => {
    expect(
      groups.rows.every(({ layer, choices }) =>
        choices.every((choice) => choice.root?.hypothesis.layer === layer),
      ),
    ).toBe(true);
  });
});

describe("membersHeard", () => {
  it("gives nothing when everything is shown", () => {
    expect(
      membersHeard(analysis, lastEvent, { kind: "Everything" }),
    ).toBeUndefined();
  });

  it("leaves the rival key out of the chosen alternative", () => {
    expect(membersHeard(analysis, lastEvent, stayingInC)?.has("key-G")).toBe(
      false,
    );
  });
});
