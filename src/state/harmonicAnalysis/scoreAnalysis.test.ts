import { describe, expect, it } from "vitest";
import { note, step } from "#state/fixtures.ts";
import {
  analysisOfScore,
  type Rules,
  timedMeasures,
  writtenSteps,
} from "#state/harmonicAnalysis/scoreAnalysis.ts";
import * as KeySignature from "#state/score/keySignature.ts";
import type { Measure } from "#state/score/measure.ts";
import type { Step } from "#state/score/step.ts";

/** A written measure at a position, starting at a time, with a length and a time signature given as beats over beat type. */
function measure(
  index: number,
  start: number,
  length: number,
  [beats, beatType]: readonly [number, number] = [4, 4],
): Measure {
  return {
    index,
    number: index + 1,
    start,
    length,
    timeSignature: { beats, beatType },
    keySignature: KeySignature.none,
    barline: "Single",
    startsRepeat: false,
    endsRepeat: false,
    ending: undefined,
  };
}

/** A step of one note in the measure at the given position, at a time in whole notes. */
function stepIn(measureIndex: number, timestamp: number, index: number): Step {
  return {
    ...step(index, timestamp, [note("RightHand", 60)]),
    measureIndex,
    measureNumber: measureIndex + 1,
  };
}

/** Two measures played twice over, as a repeat sign after the second has them performed. */
const repeated = [
  stepIn(0, 0, 0),
  stepIn(0, 0.5, 1),
  stepIn(1, 1, 2),
  stepIn(0, 0, 3),
  stepIn(0, 0.5, 4),
  stepIn(1, 1, 5),
  stepIn(2, 2, 6),
];

describe("writtenSteps", () => {
  it("takes each measure once, however often it is performed", () => {
    expect(writtenSteps(repeated).map((each) => each.index)).toEqual([
      0, 1, 2, 6,
    ]);
  });

  it("puts a measure reached out of order back in its place in the score", () => {
    const jumping = [stepIn(0, 0, 0), stepIn(2, 2, 1), stepIn(1, 1, 2)];
    expect(writtenSteps(jumping).map((each) => each.measureIndex)).toEqual([
      0, 1, 2,
    ]);
  });
});

describe("timedMeasures", () => {
  it("counts a pickup at the start as the end of a full measure", () => {
    const [pickup] = timedMeasures([measure(0, 0, 0.25), measure(1, 0.25, 1)]);
    expect(pickup?.countedFrom).toBe(0.75);
  });

  it("counts a full measure from its first beat", () => {
    const [, full] = timedMeasures([measure(0, 0, 0.25), measure(1, 0.25, 1)]);
    expect(full?.countedFrom).toBe(0);
  });

  it("counts a short measure after a full one from its first beat", () => {
    const [, short] = timedMeasures([measure(0, 0, 1), measure(1, 1, 0.75)]);
    expect(short?.countedFrom).toBe(0);
  });

  it("counts the second part of a split measure from where the first part stopped", () => {
    const [, , second] = timedMeasures([
      measure(0, 0, 1),
      measure(1, 1, 0.75),
      measure(2, 1.75, 0.25),
    ]);
    expect(second?.countedFrom).toBe(0.75);
  });

  it("counts dotted beats in a compound meter", () => {
    const [compound] = timedMeasures([measure(0, 0, 0.75, [6, 8])]);
    expect(compound?.beatLength).toBe(0.375);
  });
});

describe("analysisOfScore", () => {
  const score = {
    steps: repeated,
    measures: [measure(0, 0, 1), measure(1, 1, 1), measure(2, 2, 1)],
  };

  it("makes one event for each written step, at its written time", () => {
    expect(analysisOfScore(score).events.map((event) => event.onset)).toEqual([
      0, 0.5, 1, 2,
    ]);
  });

  it("describes what is heard at each event", () => {
    expect(analysisOfScore(score).events[0]?.heard).toBe("Right hand: C.");
  });

  it("has no readings without rules", () => {
    expect(analysisOfScore(score).hypotheses).toEqual([]);
  });

  it("lasts to the end of the last measure", () => {
    expect(analysisOfScore(score).length).toBe(3);
  });

  it("lets the rules hear one step at a time, carrying what they keep", () => {
    const counting: Rules<number> = {
      start: 0,
      hear: (heardSoFar, { index }) => ({
        memory: heardSoFar + 1,
        proposed: [
          { id: `step-${index}`, layer: "Melody", label: "", claim: "" },
        ],
        revisions: [
          {
            hypothesisId: `step-${index}`,
            kind: "Emergence",
            evidence: [
              { rule: "Continuity", weight: 0, note: `${heardSoFar} before` },
            ],
          },
        ],
      }),
    };
    expect(
      analysisOfScore(score, counting).events.map(
        (event) => event.revisions[0]?.evidence[0]?.note,
      ),
    ).toEqual(["0 before", "1 before", "2 before", "3 before"]);
  });
});
