import { step, valued } from "#state/fixtures.ts";
import * as Midi from "#state/midi.ts";
import {
  isCheckingKeyboard,
  isNotationHidden,
  keyboardCheckText,
  keyText,
} from "#state/page/exerciseView.ts";
import type { Mode } from "#state/score/keySignature.ts";
import type { Step } from "#state/score/step.ts";

const stagePiano: Midi.State = {
  ...Midi.unavailable,
  supported: true,
  inputs: [{ id: "1", name: "Stage Piano" }],
  activeInputId: "1",
};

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
  describe("keyboardCheckText", () => {
    it("invites the user to play a key when an input is connected", () => {
      expect(keyboardCheckText(stagePiano)).toEqual(
        "Play any key on your keyboard to begin.",
      );
    });

    it("says that no keyboard is connected yet", () => {
      expect(keyboardCheckText(Midi.unavailable)).toEqual(
        "No keyboard is connected yet. Plug yours in, then play any key to begin.",
      );
    });
  });

  describe("isCheckingKeyboard", () => {
    it("is true while the first exercise is being prepared", () => {
      expect(isCheckingKeyboard(false, { kind: "Building" })).toEqual(true);
    });

    it("is false once a key has been heard", () => {
      expect(isCheckingKeyboard(true, { kind: "Building" })).toEqual(false);
    });
  });

  describe("isNotationHidden", () => {
    it("is true while a new pattern's card is shown", () => {
      expect(
        isNotationHidden(true, { kind: "Introducing", value: "half-notes" }),
      ).toEqual(true);
    });

    it("is true while waiting for a first key", () => {
      expect(isNotationHidden(false, { kind: "Checking" })).toEqual(true);
    });

    it("is false while the music is looked over", () => {
      expect(
        isNotationHidden(true, {
          kind: "Looking",
          startedAt: 0,
          heard: undefined,
        }),
      ).toEqual(false);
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
