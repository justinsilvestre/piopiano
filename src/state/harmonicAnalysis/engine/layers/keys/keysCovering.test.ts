import { describe, expect, it } from "vitest";
import { keyForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  keyOnPathAt,
  keysCovering,
} from "#state/harmonicAnalysis/engine/layers/keys/keysCovering.ts";

const C_MAJOR = { tonic: { letter: "C", alter: 0 }, mode: "Major" } as const;
const A_MINOR = { tonic: { letter: "A", alter: 0 }, mode: "Minor" } as const;

/** C major from event 0, and A minor from event 4, found later and dated back to begin there. */
const hypotheses = new Map<string, Hypothesis>([
  ["key:0:C", keyForTest("key:0:C", [0, undefined])],
  ["key:4:a", { ...keyForTest("key:4:a", [4, undefined]), key: A_MINOR }],
]);

describe("keysCovering", () => {
  it("counts a key dated back to begin before the event", () => {
    expect(keysCovering(hypotheses, 5).map((each) => each.id)).toEqual([
      "key:0:C",
      "key:4:a",
    ]);
  });

  it("leaves out a key that begins after the event", () => {
    expect(keysCovering(hypotheses, 3).map((each) => each.id)).toEqual([
      "key:0:C",
    ]);
  });
});

describe("keyOnPathAt", () => {
  const path = [
    { id: "key:0:C", from: 0, to: 4 },
    { id: "key:4:a", from: 4, to: 8 },
  ];

  it("takes the key the best path of keys holds at the event", () => {
    expect(keyOnPathAt(hypotheses, path, 5)).toEqual(A_MINOR);
  });

  it("takes the key before the path moves to another", () => {
    expect(keyOnPathAt(hypotheses, path, 3)).toEqual(C_MAJOR);
  });

  it("takes none where the path does not reach the event", () => {
    expect(keyOnPathAt(hypotheses, path, 8)).toBeUndefined();
  });
});
