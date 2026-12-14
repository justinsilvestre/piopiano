import { describe, expect, it } from "vitest";
import { handMedal } from "#state/page/pieceDock.ts";
import type { Attempt } from "#state/progress/attempt.ts";
import { learn, perform } from "#state/progress/attemptFixtures.ts";

const rightHand = (attempt: Attempt): Attempt => ({
  ...attempt,
  hands: "RightOnly",
});

describe("PieceDock.handMedal", () => {
  it("shows the medal one hand has earned", () => {
    expect(
      handMedal("Listen", "RightOnly", [rightHand(learn("p", 0.9))])?.score
        .percent,
    ).toBe(0.9);
  });

  it("shows nothing for a score below a medal", () => {
    expect(
      handMedal("Listen", "RightOnly", [rightHand(learn("p", 0.5))]),
    ).toBeUndefined();
  });

  it("shows nothing for the other hand's medal", () => {
    expect(
      handMedal("Listen", "LeftOnly", [rightHand(learn("p", 0.9))]),
    ).toBeUndefined();
  });

  it("shows nothing for a medal earned with both hands", () => {
    expect(handMedal("Listen", "RightOnly", [learn("p", 0.9)])).toBeUndefined();
  });

  describe("when both modes have a medal", () => {
    const attempts = [
      rightHand(learn("p", 0.9)),
      rightHand(perform("p", 0.75)),
    ];

    it("shows the Learn medal in Learn mode", () => {
      expect(handMedal("Learn", "RightOnly", attempts)?.mode).toBe("LearnMode");
    });

    it("shows the Perform medal in Perform mode", () => {
      expect(handMedal("Perform", "RightOnly", attempts)?.mode).toBe(
        "PerformMode",
      );
    });

    it("shows the Perform medal in Listen mode", () => {
      expect(handMedal("Listen", "RightOnly", attempts)?.mode).toBe(
        "PerformMode",
      );
    });
  });

  it("shows the other mode's medal when the chosen mode has none", () => {
    expect(
      handMedal("Perform", "RightOnly", [rightHand(learn("p", 0.9))])?.mode,
    ).toBe("LearnMode");
  });
});
