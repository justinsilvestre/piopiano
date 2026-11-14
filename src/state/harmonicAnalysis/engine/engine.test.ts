import { describe, expect, it } from "vitest";
import {
  analyse,
  type Snapshot,
} from "#state/harmonicAnalysis/engine/engine.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";

/** C D E F G in quarter notes over a C held in the bass. The D is note 2: the C above and the bass are notes 0 and 1. */
const scaleOverC: readonly TestEvent[] = ["C5", "D5", "E5", "F5", "G5"].map(
  (name, index) => ({
    at: index / 4,
    notes: [
      { name, length: 0.25 },
      ...(index === 0
        ? [{ name: "C3", length: 1.25, hand: "LeftHand" as const }]
        : []),
    ],
  }),
);

/** A phrase in C major that turns to G major at the F♯ of event 4 and closes there. */
const toTheDominant: readonly TestEvent[] = [
  ["C5", "E4", "C3"],
  ["D5", "F4", "B2"],
  ["E5", "G4", "C3"],
  ["C5", "A4", "F3"],
  ["D5", "A4", "F#3"],
  ["B4", "G4", "G3"],
  ["C5", "A4", "F#3"],
  ["B4", "G4", "G3"],
  ["D5", "B4", "G2"],
  ["A4", "F#4", "D3"],
  ["G4", "D4", "G2"],
].map((names, index) => ({
  at: index / 2,
  notes: names.map((name, voice) => ({
    name,
    length: index === 10 ? 1 : 0.5,
    hand: voice === 2 ? ("LeftHand" as const) : undefined,
  })),
}));

const snapshotsOf = (events: readonly TestEvent[]) =>
  analyse(observe(stepsOf(events)));

// Each analysis takes a moment, so the tests share one run of each passage.
const scale = snapshotsOf(scaleOverC);
const phrase = snapshotsOf(toTheDominant);

const hypothesisAt = (
  snapshots: readonly Snapshot[],
  eventIndex: number,
  id: string,
) => snapshots[eventIndex]?.hypotheses.get(id);

/** Each snapshot's hypotheses with their spans and support, to compare runs. */
const summary = (snapshot: Snapshot | undefined) =>
  [...(snapshot?.hypotheses.values() ?? [])]
    .map(({ id, start, end, support }) => `${id}@${start}-${end}:${support}`)
    .sort();

describe("analyse", () => {
  describe("on a scale rising over a held C", () => {
    it("gives the D two thirds of a passing tone's support while it waits for the next note", () => {
      expect(hypothesisAt(scale, 1, "melody:2:Passing")?.support).toBeCloseTo(
        2 / 3,
      );
    });

    it("gives the D full support as a passing tone once the E arrives", () => {
      expect(hypothesisAt(scale, 2, "melody:2:Passing")?.support).toBe(1);
    });

    it("rules out the D as a neighbor tone once the E arrives", () => {
      expect(hypothesisAt(scale, 2, "melody:2:Neighbor")).toBeUndefined();
    });

    it("gives a C-major harmony full support once all its notes have sounded", () => {
      expect(hypothesisAt(scale, 4, "harmony:0:C")?.support).toBe(1);
    });

    it("keeps one C-major harmony over the whole run possible", () => {
      expect(hypothesisAt(scale, 4, "harmony:0:C")?.end).toBeUndefined();
    });

    it("ends a C-minor harmony by the F at the latest, since D, E, and F cannot all be passing tones over it", () => {
      expect(hypothesisAt(scale, 4, "harmony:0:Cm")?.end).toBe(0.75);
    });
  });

  describe("on a phrase that turns to G major", () => {
    it("gives C major full support before the F♯", () => {
      expect(hypothesisAt(phrase, 3, "key:0:C")?.support).toBe(1);
    });

    it("gives C major less support once the F♯ is heard", () => {
      expect(hypothesisAt(phrase, 4, "key:0:C")?.support).toBeLessThan(1);
    });

    it("gives G major from the F♯ full support by the end", () => {
      expect(hypothesisAt(phrase, 10, "key:4:G")?.support).toBe(1);
    });

    it("gives an authentic cadence in G major its chords' share of support, its place as a phrase's goal not yet known", () => {
      expect(
        hypothesisAt(phrase, 10, "cadence:6:Authentic:G")?.support,
      ).toBeCloseTo(2 / 3);
    });
  });

  it("does not read ahead: cutting the passage short leaves every earlier snapshot as it was", () => {
    const whole = phrase;
    const changed = whole.flatMap((snapshot, cut) =>
      JSON.stringify(
        summary(snapshotsOf(toTheDominant.slice(0, cut + 1)).at(-1)),
      ) === JSON.stringify(summary(snapshot))
        ? []
        : [cut],
    );
    expect(changed).toEqual([]);
  }, 60_000);
});
