import { describe, expect, it } from "vitest";
import { analyse, type State } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotOf } from "#state/harmonicAnalysis/engine/support.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";
import { keyId } from "#state/harmonicAnalysis/patterns/key.ts";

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

const statesOf = (events: readonly TestEvent[]) =>
  analyse(observe(stepsOf(events)));

const supportAt = (states: readonly State[], eventIndex: number, id: string) =>
  snapshotOf(states[eventIndex] as State).supports.get(id) ?? 0;

const bestKeysAt = (states: readonly State[], eventIndex: number) =>
  states[eventIndex]?.kept[0]?.interpretation.segments.map(
    (segment) => `${segment.start}:${keyId(segment.key)}`,
  );

describe("analyse", () => {
  describe("on a scale rising over a held C", () => {
    it("does not yet hear the D as a passing tone when it sounds", () => {
      expect(supportAt(statesOf(scaleOverC), 1, "melody:2:Passing")).toBe(0);
    });

    it("hears the D as a passing tone once the E arrives", () => {
      expect(
        supportAt(statesOf(scaleOverC), 2, "melody:2:Passing"),
      ).toBeGreaterThan(0.5);
    });

    it("hears the whole run over one C-major harmony", () => {
      expect(
        statesOf(scaleOverC)[4]?.kept[0]?.interpretation.segments,
      ).toHaveLength(1);
    });
  });

  describe("on a phrase that turns to G major", () => {
    it("hears only C major before the F♯", () => {
      expect(
        new Set(
          bestKeysAt(statesOf(toTheDominant), 3)?.map(
            (place) => place.split(":")[1],
          ),
        ),
      ).toEqual(new Set(["C"]));
    });

    it("hears the change of key at the F♯ by the end", () => {
      expect(bestKeysAt(statesOf(toTheDominant), 10)).toContain("4:G");
    });

    it("hears an authentic cadence in G major at the close", () => {
      expect(
        supportAt(statesOf(toTheDominant), 10, "cadence:6:Authentic:G"),
      ).toBeGreaterThan(0.5);
    });
  });

  it("keeps every interpretation's score in order, best first", () => {
    const scores =
      statesOf(toTheDominant)
        .at(-1)
        ?.kept.map((scored) => scored.score) ?? [];
    expect(scores.slice(0, 50)).toEqual(
      [...scores.slice(0, 50)].sort((a, b) => b - a),
    );
  });
});
