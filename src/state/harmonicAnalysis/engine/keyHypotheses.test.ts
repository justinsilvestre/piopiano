import { describe, expect, it } from "vitest";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import {
  keepsKeyOpen,
  openedKeys,
} from "#state/harmonicAnalysis/engine/keyHypotheses.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";

/** C-major triads struck on three beats in turn. */
const tonicChords: readonly TestEvent[] = [0, 0.25, 0.5].map((at) => ({
  at,
  notes: ["C4", "E4", "G4"].map((name) => ({ name, length: 0.25 })),
}));

/** The ids of the keys a C-major chord struck at the third event opens, while C major has been heard since the first. */
function keysOpenedAgain(isLeft: (id: string) => boolean): readonly string[] {
  const heard = heardUpTo(observe(stepsOf(tonicChords)), 2);
  const hypotheses = new Map([
    ["key:0:C", keyForTest("key:0:C", [0, undefined])],
  ]);
  const chord = chordForTest("chord:2:C", [2, undefined]);
  return openedKeys(
    heard,
    [chord],
    hypotheses,
    keepsKeyOpen(heard, hypotheses, isLeft),
  ).map((each) => each.id);
}

describe("openedKeys", () => {
  it("opens no second hypothesis of a key the best path is still in", () => {
    expect(keysOpenedAgain(() => false)).not.toContain("key:2:C");
  });

  it("opens the key again where the best path has left it", () => {
    expect(keysOpenedAgain((id) => id === "key:0:C")).toContain("key:2:C");
  });
});
