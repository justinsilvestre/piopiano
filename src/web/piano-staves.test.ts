import { describe, expect, it } from "vitest";
import { pianoStaffIds, staffIdsByHand } from "#web/piano-staves.ts";

describe("pianoStaffIds", () => {
  it("takes the staves of the first instrument", () => {
    expect(
      pianoStaffIds([
        { name: "Piano", staffIds: [1, 2] },
        { name: "Violin", staffIds: [3] },
      ]),
    ).toEqual([1, 2]);
  });

  it("joins a piano written as two single-staff parts of the same name", () => {
    expect(
      pianoStaffIds([
        { name: "piano", staffIds: [1] },
        { name: "piano", staffIds: [2] },
      ]),
    ).toEqual([1, 2]);
  });

  it("leaves out a second single-staff part of another name", () => {
    expect(
      pianoStaffIds([
        { name: "Flute", staffIds: [1] },
        { name: "Piano", staffIds: [2] },
      ]),
    ).toEqual([1]);
  });
});

describe("staffIdsByHand", () => {
  describe("of the piano alone", () => {
    it("gives the first staff to the right hand and the others to the left", () => {
      expect(
        staffIdsByHand([{ name: "Piano", staffIds: [1, 2, 3] }], "PianoOnly"),
      ).toEqual({ RightHand: [1], LeftHand: [2, 3] });
    });

    it("leaves out the staves of other instruments", () => {
      expect(
        staffIdsByHand(
          [
            { name: "Keyboard Right", staffIds: [1, 2] },
            { name: "Keyboard Left", staffIds: [3, 4] },
          ],
          "PianoOnly",
        ),
      ).toEqual({ RightHand: [1], LeftHand: [2] });
    });
  });

  describe("of every part", () => {
    it("reads one part of two staves as the piano alone is read", () => {
      expect(
        staffIdsByHand([{ name: "Piano", staffIds: [1, 2] }], "EveryPart"),
      ).toEqual({ RightHand: [1], LeftHand: [2] });
    });

    it("reads one part of three staves as the piano alone is read", () => {
      expect(
        staffIdsByHand([{ name: "Piano", staffIds: [1, 2, 3] }], "EveryPart"),
      ).toEqual({ RightHand: [1], LeftHand: [2, 3] });
    });

    it("gives each hand the part written for it, where each part has two staves", () => {
      expect(
        staffIdsByHand(
          [
            { name: "Keyboard Right", staffIds: [1, 2] },
            { name: "Keyboard Left", staffIds: [3, 4] },
          ],
          "EveryPart",
        ),
      ).toEqual({ RightHand: [1, 2], LeftHand: [3, 4] });
    });

    it("gives the upper two of four single-staff parts to the right hand", () => {
      expect(
        staffIdsByHand(
          [1, 2, 3, 4].map((id) => ({ name: "", staffIds: [id] })),
          "EveryPart",
        ),
      ).toEqual({ RightHand: [1, 2], LeftHand: [3, 4] });
    });

    it("gives a lone staff to the right hand", () => {
      expect(
        staffIdsByHand([{ name: "Flute", staffIds: [1] }], "EveryPart"),
      ).toEqual({ RightHand: [1], LeftHand: [] });
    });
  });
});
