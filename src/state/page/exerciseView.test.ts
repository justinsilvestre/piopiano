import { step, valued } from "#state/fixtures.ts";
import * as Midi from "#state/midi.ts";
import {
  inputCheckText,
  isCheckingKeyboard,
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

  describe("keyboardCheckText", () => {
    it("invites the user to play a key when an input is connected", () => {
      expect(keyboardCheckText(stagePiano)).toEqual(
        "Play any key on your keyboard to begin.",
      );
    });

    it("says that no input is connected, and where to choose one", () => {
      expect(keyboardCheckText(Midi.unavailable)).toEqual(
        "No MIDI input is connected. Plug in your keyboard, or choose it from the instrument status at the top of the screen.",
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
