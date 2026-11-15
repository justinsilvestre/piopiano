import { describe, expect, it } from "vitest";
import {
  bassForTest,
  chordForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { chordsOverUnlikelyBasses } from "#state/harmonicAnalysis/engine/ranking.ts";

const hypotheses = new Map<string, Hypothesis>([
  ["bass", bassForTest("bass", [0, undefined])],
  ["early", chordForTest("early", [0, 2], ["bass"])],
  ["late", chordForTest("late", [2, undefined], ["bass"])],
]);

/** The bass is likely up to event 1 and unlikely from event 2 on. */
const isBassLikelyAt = (_id: string, event: number) => event < 2;

describe("chordsOverUnlikelyBasses", () => {
  it("makes a chord unlikely where its bass is unlikely at the chord's start", () => {
    expect(
      chordsOverUnlikelyBasses(hypotheses, isBassLikelyAt).map((each) => [
        each.id,
        each.status,
      ]),
    ).toEqual([["late", "Unlikely"]]);
  });
});
