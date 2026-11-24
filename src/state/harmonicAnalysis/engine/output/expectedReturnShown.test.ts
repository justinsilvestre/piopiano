import { describe, expect, it } from "vitest";
import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import { keyForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { KeyHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { returnLabelOf } from "#state/harmonicAnalysis/engine/output/expectedReturnShown.ts";
import { returnToMainKey } from "#state/harmonicAnalysis/patterns/functionRules.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";

const keyOf = (id: string, key: Key): KeyHypothesis => ({
  ...keyForTest(id, [0, undefined]),
  key,
});

const hypotheses = new Map([
  ["home", keyOf("home", { tonic: { letter: "F", alter: 0 }, mode: "Major" })],
  [
    "minor",
    keyOf("minor", { tonic: { letter: "F", alter: 0 }, mode: "Minor" }),
  ],
  [
    "dominant",
    keyOf("dominant", { tonic: { letter: "C", alter: 0 }, mode: "Major" }),
  ],
]);

const returnFrom = (raisedBy: string): Expectation => ({
  id: `${returnToMainKey.id}:${raisedBy}:home`,
  raisedBy,
  presumes: ["home"],
  ground: { kind: "Tendency", rule: returnToMainKey },
  about: { kind: "Reading", hypothesisId: raisedBy },
  from: 0,
  label: "a return to F major",
  projected: [],
  answers: [],
  droppedAt: undefined,
});

describe("returnLabelOf", () => {
  it("names a return across a change of mode as the other mode of the key the music is in", () => {
    expect(returnLabelOf(returnFrom("minor"), hypotheses)).toBe(
      "a return to F major, the major mode of F minor",
    );
  });

  it("leaves a return from another key as its expectation names it", () => {
    expect(returnLabelOf(returnFrom("dominant"), hypotheses)).toBeUndefined();
  });
});
