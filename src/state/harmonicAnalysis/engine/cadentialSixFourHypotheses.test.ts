import { describe, expect, it } from "vitest";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type { TestEvent } from "#state/harmonicAnalysis/observations/passageForTest.ts";

/** Chords written from the bass up, the bass in the left hand, each at its time in whole notes and lasting a quarter of a whole note. */
function chords(
  ...timed: readonly (readonly [number, readonly string[]])[]
): readonly TestEvent[] {
  return timed.map(([at, [bass = "C3", ...upper]]) => ({
    at,
    notes: [
      { name: bass, length: 0.25, hand: "LeftHand" as const },
      ...upper.map((name) => ({ name, length: 0.25 })),
    ],
  }));
}

const ii6 = ["F3", "F4", "A4", "D5"];
const sixFour = ["G2", "E4", "G4", "C5"];
const V7 = ["G2", "D4", "F4", "B4"];

/** The cadential six-four's support in C major once the passage is heard, or undefined if none is open or confirmed. */
function sixFourSupport(events: readonly TestEvent[]): number | undefined {
  const snapshot = snapshotsOf(events).at(-1);
  return [...(snapshot?.hypotheses.values() ?? [])].find(
    (each) =>
      each.kind === "EmbellishingChord" &&
      each.role === "Cadential" &&
      each.label === "Cad⁶₄" &&
      each.status !== "Closed" &&
      each.key?.tonic.letter === "C" &&
      each.key?.mode === "Major",
  )?.support;
}

describe("cadential six-fours heard by the engine", () => {
  it("opens on the six-four with only its sonority known", () => {
    expect(sixFourSupport(chords([0.5, ii6], [1, sixFour]))).toBeCloseTo(1 / 3);
  });

  it("confirms it on the downbeat once V⁷ follows over the same bass", () => {
    expect(sixFourSupport(chords([0.5, ii6], [1, sixFour], [1.5, V7]))).toBe(1);
  });

  it("leaves the accent unmet when the six-four falls on the weaker beat", () => {
    expect(
      sixFourSupport(chords([0.75, ii6], [1.5, sixFour], [2, V7])),
    ).toBeCloseTo(2 / 3);
  });
});
