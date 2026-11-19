import { describe, expect, it } from "vitest";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { emerged, heard } from "#state/harmonicAnalysis/authoring.ts";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  numeralForTest,
  progressionForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { standsAsHeardSoFar } from "#state/harmonicAnalysis/standsAsHeardSoFar.ts";

const tonic = numeralForTest("tonic", [0, 1]);
const tonicAgain = numeralForTest("tonic again", [1, 2]);
const dominant = {
  ...numeralForTest("dominant", [1, 2]),
  harmonicFunction: "Dominant" as const,
};
const arrival = numeralForTest("arrival", [2, 3]);

/** An analysis of two events whose engine held the hypotheses given, in which the hypotheses named are revised at the second event. */
function analysisOf(
  hypotheses: readonly Hypothesis[],
  revisedIds: readonly string[],
): Analysis {
  const snapshot = {
    hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
  } as unknown as Snapshot;
  return {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 1,
    hypotheses: [],
    events: [
      heard(0, ""),
      heard(
        0.5,
        "",
        ...revisedIds.map((id) => emerged(id, { start: 0.5, end: undefined })),
      ),
    ],
    snapshots: [snapshot, snapshot],
  };
}

const isTaken =
  (...ids: readonly string[]) =>
  (ground: string) =>
    ids.includes(ground);

describe("standsAsHeardSoFar", () => {
  const progression = progressionForTest(
    "progression",
    [0, undefined],
    ["tonic", "dominant", "arrival"],
  );

  it("holds for a progression whose newest numeral, not taken yet, is revised at the event", () => {
    expect(
      standsAsHeardSoFar(
        analysisOf([progression, tonic, dominant, arrival], ["arrival"]),
        1,
        "progression",
        isTaken("tonic", "dominant"),
      ),
    ).toBe(true);
  });

  it("holds for a progression whose newest numeral, not taken yet, is still sounding", () => {
    const sounding = numeralForTest("arrival", [2, undefined]);
    expect(
      standsAsHeardSoFar(
        analysisOf([progression, tonic, dominant, sounding], []),
        1,
        "progression",
        isTaken("tonic", "dominant"),
      ),
    ).toBe(true);
  });

  it("fails for a progression whose numeral not taken has ended and was not revised at the event", () => {
    expect(
      standsAsHeardSoFar(
        analysisOf([progression, tonic, dominant, arrival], []),
        1,
        "progression",
        isTaken("tonic", "dominant"),
      ),
    ).toBe(false);
  });

  it("fails for a progression whose numerals taken have only the tonic function", () => {
    const onTonics = progressionForTest(
      "progression",
      [0, undefined],
      ["tonic", "tonic again", "arrival"],
    );
    expect(
      standsAsHeardSoFar(
        analysisOf([onTonics, tonic, tonicAgain, arrival], ["arrival"]),
        1,
        "progression",
        isTaken("tonic", "tonic again"),
      ),
    ).toBe(false);
  });

  it("fails for a progression whose earlier numeral is not taken", () => {
    expect(
      standsAsHeardSoFar(
        analysisOf([progression, tonic, dominant, arrival], ["arrival"]),
        1,
        "progression",
        isTaken("tonic", "arrival"),
      ),
    ).toBe(false);
  });

  it("fails for a hypothesis other than a progression", () => {
    expect(
      standsAsHeardSoFar(
        analysisOf([progression, tonic, dominant, arrival], ["arrival"]),
        1,
        "arrival",
        isTaken("tonic", "dominant"),
      ),
    ).toBe(false);
  });
});
