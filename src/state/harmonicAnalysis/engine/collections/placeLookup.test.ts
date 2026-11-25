import { describe, expect, it } from "vitest";
import { numeralsOverChordsMeeting } from "#state/harmonicAnalysis/engine/collections/placeLookup.ts";
import {
  behindForTest,
  chordForTest,
  numeralForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

/**
 * C major from event 2, F major from event 2, and C major offered from event 0 behind the leaders given,
 * each read as a numeral in C major.
 */
function numeralsWithCopyBehind(...leaderIds: readonly string[]) {
  const behind = behindForTest(leaderIds[0] ?? "", "test");
  const hypotheses: readonly Hypothesis[] = [
    chordForTest("c", [2, 4]),
    { ...chordForTest("f", [2, 4]), chord: chord("F") },
    {
      ...chordForTest("copy", [0, 4], leaderIds),
      behind: {
        ...behind,
        reasons: leaderIds.map((leaderId) => ({
          ...(behind.reasons[0] as (typeof behind.reasons)[number]),
          leaderId,
        })),
      },
    },
    numeralForTest("numeral:c", [2, 4], ["c"]),
    numeralForTest("numeral:f", [2, 4], ["f"]),
    numeralForTest("numeral:copy", [0, 4], ["copy"]),
  ];
  return numeralsOverChordsMeeting(
    new Map(hypotheses.map((each) => [each.id, each])),
    0,
    4,
  ).map((each) => each.id);
}

describe("numeralsOverChordsMeeting", () => {
  describe("for a chord offered behind a leader of the same chord", () => {
    it("leaves out its numeral where its leader's numeral reads it the same", () => {
      expect(numeralsWithCopyBehind("c")).not.toContain("numeral:copy");
    });
  });

  describe("for a chord offered behind a leader of the same chord and another", () => {
    it("keeps its numeral", () => {
      expect(numeralsWithCopyBehind("c", "f")).toContain("numeral:copy");
    });
  });
});
