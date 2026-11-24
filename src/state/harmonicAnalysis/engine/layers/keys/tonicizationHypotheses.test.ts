import { describe, expect, it } from "vitest";
import {
  chords,
  labelsOf,
} from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { numeralConditions } from "#state/harmonicAnalysis/patterns/numeral.ts";

const tonic = ["C3", "E4", "G4", "C5"];
const dominantOfDominant = ["D3", "F#4", "A4", "D5"];
const tonicSixFour = ["G2", "C4", "E4", "G4"];
const dominant = ["G2", "B3", "D4", "G4"];
const dominantSeventh = ["G2", "B3", "D4", "F4"];

/** How the tonicization of V in C major stands on the condition that the triad it leads to follows, as the last event is heard. */
function goalConditionAfter(events: readonly TestEvent[]) {
  const tonicization = [
    ...(snapshotsOf(events)[events.length - 1]?.hypotheses.values() ?? []),
  ].find(
    (each) =>
      each.kind === "Tonicization" &&
      each.label === "V tonicized" &&
      each.claim.startsWith("In C major"),
  );
  const reason = tonicization?.reasons.find(
    (each) => each.condition === numeralConditions.tonicized,
  );
  return (
    reason && { isMet: reason.isMet, isPending: reason.isPending ?? false }
  );
}

describe("tonicizations heard by the engine", () => {
  it("waits for the triad V/V leads to while V/V still sounds", () => {
    expect(goalConditionAfter(chords(tonic, dominantOfDominant))).toEqual({
      isMet: false,
      isPending: true,
    });
  });

  it("no longer waits once the triad V/V leads to follows", () => {
    expect(
      goalConditionAfter(
        chords(tonic, dominantOfDominant, ["G2", "D4", "G4", "B4"]),
      ),
    ).toEqual({ isMet: true, isPending: false });
  });

  it("hears V/V leading to V as V tonicized", () => {
    const events = chords(tonic, dominantOfDominant, ["G2", "D4", "G4", "B4"]);
    expect(labelsOf(events, "Tonicization")).toContain("V tonicized");
  });

  it("hears no tonicization once V/V moves elsewhere", () => {
    const events = chords(tonic, dominantOfDominant, ["E3", "E4", "G4", "C5"]);
    expect(labelsOf(events, "Tonicization")).not.toContain("V tonicized");
  });

  describe("when a cadential six-four follows V/V", () => {
    it("waits for V while the six-four sounds", () => {
      expect(
        goalConditionAfter(chords(tonic, dominantOfDominant, tonicSixFour)),
      ).toEqual({ isMet: false, isPending: true });
    });

    it("no longer waits once V follows the six-four", () => {
      expect(
        goalConditionAfter(
          chords(tonic, dominantOfDominant, tonicSixFour, dominant),
        ),
      ).toEqual({ isMet: true, isPending: false });
    });

    it("hears V tonicized once V follows the six-four", () => {
      const events = chords(tonic, dominantOfDominant, tonicSixFour, dominant);
      expect(labelsOf(events, "Tonicization")).toContain("V tonicized");
    });

    it("hears no tonicization once the six-four moves elsewhere", () => {
      const events = chords(tonic, dominantOfDominant, tonicSixFour, [
        "A2",
        "C4",
        "F4",
        "A4",
      ]);
      expect(labelsOf(events, "Tonicization")).not.toContain("V tonicized");
    });
  });

  describe("when V/V leads to V with its seventh", () => {
    it("no longer waits once V⁷ follows", () => {
      expect(
        goalConditionAfter(chords(tonic, dominantOfDominant, dominantSeventh)),
      ).toEqual({ isMet: true, isPending: false });
    });

    it("still hears V tonicized once V's seventh is added", () => {
      const events = chords(
        tonic,
        dominantOfDominant,
        dominant,
        dominantSeventh,
      );
      expect(labelsOf(events, "Tonicization")).toContain("V tonicized");
    });
  });
});
