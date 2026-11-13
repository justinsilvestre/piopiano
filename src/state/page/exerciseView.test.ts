import { step, valued } from "#state/fixtures.ts";
import { inputCheckText, keyText } from "#state/page/exerciseView.ts";
import type { Mode } from "#state/score/keySignature.ts";
import type { Step } from "#state/score/step.ts";

/** Two measures of 4/4 in D minor, written with one flat: a tune in the right hand over D and A in the left. */
const dMinorTune: readonly Step[] = [
  step(0, 0, [
    valued("Half", 0, "RightHand", 62),
    valued("Whole", 0, "LeftHand", 50),
  ]),
  step(1, 0.5, [valued("Quarter", 0, "RightHand", 65)]),
  step(2, 0.75, [valued("Quarter", 0, "RightHand", 69)]),
  step(3, 1, [
    valued("Quarter", 0, "RightHand", 61),
    valued("Whole", 0, "LeftHand", 45),
  ]),
  step(4, 1.25, [valued("Quarter", 0, "RightHand", 64)]),
  step(5, 1.5, [valued("Half", 0, "RightHand", 62)]),
].map((given) => ({ ...given, keySignature: { fifths: -1, mode: undefined } }));

function withMode(mode: Mode, steps: readonly Step[]): readonly Step[] {
  return steps.map((given) => ({
    ...given,
    keySignature: { fifths: given.keySignature.fifths, mode },
  }));
}

describe("ExerciseView", () => {
  describe("inputCheckText", () => {
    it("invites the user to play a key before any is heard", () => {
      expect(inputCheckText(undefined)).toEqual(
        "Play any key to check your keyboard",
      );
    });

    it("names the last note heard", () => {
      expect(inputCheckText(61)).toEqual("✓ Heard C♯4");
    });
  });

  describe("keyText", () => {
    it("names a minor key found from the notes when the score does not state the mode", () => {
      expect(keyText(dMinorTune)).toEqual("D minor");
    });

    it("names the mode the score states", () => {
      expect(keyText(withMode("Major", dMinorTune))).toEqual("F major");
    });

    it("names nothing for an excerpt without steps", () => {
      expect(keyText([])).toEqual(undefined);
    });
  });
});
