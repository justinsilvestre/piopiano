import { describe, expect, it } from "vitest";
import { darkerThan, lightened, mixedWithWhite, vivid } from "#core/color.ts";
import type { Basis } from "#state/noteColors.ts";
import type { Key, Letter } from "#state/score/key.ts";
import type { KeySignature, Mode } from "#state/score/keySignature.ts";
import {
  forPiece,
  type NoteColoring,
  noteLook,
  signatureFills,
} from "#state/score/noteColoring.ts";

const COLORS = [
  "#d62828",
  "#f07f00",
  "#d9a400",
  "#2a9d3f",
  "#1f77d0",
  "#6a3fc8",
  "#c2378f",
];
const G_MAJOR: Key = { tonic: { letter: "G", alteration: 0 }, mode: "Major" };

function coloringIn(
  key: Key | undefined,
  fifths: number,
  basis: Basis = "ScaleDegree",
): NoteColoring {
  return forPiece({ colors: COLORS, basis, staves: "BothStaves" }, key, {
    fifths,
    mode: undefined,
  });
}

function sig(fifths: number, mode?: Mode): KeySignature {
  return { fifths, mode };
}

function note(letter: Letter, alteration = 0) {
  return { letter, alteration };
}

describe("noteLook", () => {
  describe("by scale degree", () => {
    it("gives the tonic the first color", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("G"), undefined, sig(1)).glow,
      ).toBe(COLORS[0]);
    });

    it("gives the second degree the second color", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("A"), undefined, sig(1)).glow,
      ).toBe(COLORS[1]);
    });

    it("counts a minor key's degrees from its own tonic", () => {
      const aMinor: Key = {
        tonic: { letter: "A", alteration: 0 },
        mode: "Minor",
      };
      expect(
        noteLook(coloringIn(aMinor, 0), note("A"), undefined, sig(0)).glow,
      ).toBe(COLORS[0]);
    });

    it("follows a change of key signature to the new tonic", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("D"), undefined, sig(2)).glow,
      ).toBe(COLORS[0]);
    });

    it("counts from a chosen key that its signature does not imply", () => {
      const dMajor: Key = {
        tonic: { letter: "D", alteration: 0 },
        mode: "Major",
      };
      expect(
        noteLook(coloringIn(dMajor, 1), note("D"), undefined, sig(1)).glow,
      ).toBe(COLORS[0]);
    });

    it("counts from the tonic of a stated minor mode when the piece has no key", () => {
      expect(
        noteLook(
          coloringIn(undefined, 0),
          note("A"),
          undefined,
          sig(0, "Minor"),
        ).glow,
      ).toBe(COLORS[0]);
    });

    it("counts from the signature's major tonic when the piece has no key", () => {
      expect(
        noteLook(coloringIn(undefined, -1), note("F"), undefined, sig(-1)).glow,
      ).toBe(COLORS[0]);
    });
  });

  describe("with fixed do", () => {
    it("gives a sharp the vivid color of the next letter in any key", () => {
      expect(
        noteLook(
          coloringIn(G_MAJOR, 1, "FixedDo"),
          note("F", 1),
          undefined,
          sig(1),
        ).cue,
      ).toEqual({ kind: "Sharp", color: vivid(COLORS[4] ?? "") });
    });

    it("gives C the first color in any key", () => {
      expect(
        noteLook(
          coloringIn(G_MAJOR, 1, "FixedDo"),
          note("C"),
          undefined,
          sig(1),
        ).glow,
      ).toBe(COLORS[0]);
    });
  });

  describe("for a note neither raised nor lowered", () => {
    it("glows in its own color", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("A"), undefined, sig(1)).glow,
      ).toBe(COLORS[1]);
    });

    it("glows around its head", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("A"), undefined, sig(1)).glowAt,
      ).toBe("Head");
    });

    it("has no cue", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("A"), undefined, sig(1)).cue,
      ).toBeUndefined();
    });

    it("has a pale line of its own color mixed with white", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("A"), undefined, sig(1)).paleLine,
      ).toBe(mixedWithWhite(COLORS[1] ?? "", 0.8));
    });
  });

  describe("when the key signature raises the note", () => {
    it("glows in its own color", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("F", 1), undefined, sig(1)).glow,
      ).toBe(COLORS[6]);
    });

    it("has a sharp cue in the vivid color of the degree above", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("F", 1), undefined, sig(1)).cue,
      ).toEqual({ kind: "Sharp", color: vivid(COLORS[0] ?? "") });
    });
  });

  describe("when the key signature lowers the note", () => {
    it("has a flat cue in the color of the degree below, darker than its own", () => {
      const fMajor: Key = {
        tonic: { letter: "F", alteration: 0 },
        mode: "Major",
      };
      expect(
        noteLook(coloringIn(fMajor, -1), note("B", -1), undefined, sig(-1)).cue,
      ).toEqual({
        kind: "Flat",
        color: darkerThan(COLORS[2] ?? "", COLORS[3] ?? ""),
      });
    });
  });

  describe("when a written accidental alters the note", () => {
    it("gives a sharpened note a sharp cue in the vivid color of the degree above", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("C", 1), "Sharp", sig(1)).cue,
      ).toEqual({ kind: "Sharp", color: vivid(COLORS[4] ?? "") });
    });

    it("gives a flattened note a flat cue in the color of the degree below", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("A", -1), "Flat", sig(1)).cue,
      ).toEqual({
        kind: "Flat",
        color: darkerThan(COLORS[0] ?? "", COLORS[1] ?? ""),
      });
    });
  });

  describe("for a double sharp", () => {
    const look = () =>
      noteLook(coloringIn(G_MAJOR, 1), note("F", 2), "DoubleSharp", sig(1));

    it("glows in the color of the degree above", () => {
      expect(look().glow).toBe(COLORS[0]);
    });

    it("glows where the note above sits", () => {
      expect(look().glowAt).toBe("NoteAbove");
    });

    it("has no cue", () => {
      expect(look().cue).toBeUndefined();
    });

    it("has a pale line of the glow's color mixed with white", () => {
      expect(look().paleLine).toBe(mixedWithWhite(COLORS[0] ?? "", 0.8));
    });

    it("outlines its head in the glow's color, a little lighter", () => {
      expect(look().headOutline).toBe(mixedWithWhite(COLORS[0] ?? "", 0.15));
    });

    it("fills its sign with the lightened color of the note written", () => {
      expect(look().accidentalFill).toBe(lightened(COLORS[6] ?? ""));
    });
  });

  describe("for a double flat", () => {
    const look = () =>
      noteLook(coloringIn(G_MAJOR, 1), note("B", -2), "DoubleFlat", sig(1));

    it("glows in the color of the degree below", () => {
      expect(look().glow).toBe(COLORS[1]);
    });

    it("glows where the note below sits", () => {
      expect(look().glowAt).toBe("NoteBelow");
    });

    it("has no cue", () => {
      expect(look().cue).toBeUndefined();
    });
  });

  describe("for a sharp or flat that sounds as a natural note", () => {
    it.each([
      ["E", 1, 3],
      ["B", 1, 0],
      ["F", -1, 2],
      ["C", -1, 6],
    ] as const)(
      "glows %s with alteration %d in the plain color of the next note",
      (letter, alteration, slot) => {
        expect(
          noteLook(
            coloringIn(undefined, 0, "FixedDo"),
            note(letter, alteration),
            undefined,
            sig(0),
          ).glow,
        ).toBe(COLORS[slot]);
      },
    );

    it("has no cue", () => {
      expect(
        noteLook(
          coloringIn(undefined, 0, "FixedDo"),
          note("E", 1),
          "Sharp",
          sig(0),
        ).cue,
      ).toBeUndefined();
    });

    it("glows around its head", () => {
      expect(
        noteLook(
          coloringIn(undefined, 0, "FixedDo"),
          note("C", -1),
          "Flat",
          sig(0),
        ).glowAt,
      ).toBe("Head");
    });

    it("goes by letter name when counting by scale degree", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("B", 1), "Sharp", sig(1)).glow,
      ).toBe(COLORS[3]);
    });
  });

  describe("when an accidental cancels the key signature", () => {
    it("has no cue", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("F"), "Natural", sig(1)).cue,
      ).toBeUndefined();
    });

    it("fills the natural sign with the note's own color, lightened", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("F"), "Natural", sig(1))
          .accidentalFill,
      ).toBe(lightened(COLORS[6] ?? ""));
    });
  });

  describe("with a written accidental", () => {
    it("fills a sharp with the lightened color of the note written", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("C", 1), "Sharp", sig(1))
          .accidentalFill,
      ).toBe(lightened(COLORS[3] ?? ""));
    });

    it("fills a flat with the lightened color of the note written", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("B", -1), "Flat", sig(1))
          .accidentalFill,
      ).toBe(lightened(COLORS[2] ?? ""));
    });
  });

  describe("without a written accidental", () => {
    it("has no accidental fill", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("G"), undefined, sig(1))
          .accidentalFill,
      ).toBeUndefined();
    });
  });
});

describe("signatureFills", () => {
  it("fills each sharp with the lightened color of the note it raises", () => {
    const eMajor: Key = {
      tonic: { letter: "E", alteration: 0 },
      mode: "Major",
    };
    expect(signatureFills(coloringIn(eMajor, 4), sig(4))).toEqual(
      [COLORS[1], COLORS[5], COLORS[2], COLORS[6]].map((color) =>
        lightened(color ?? ""),
      ),
    );
  });

  it("fills each flat with the lightened color of the note it lowers", () => {
    const bFlatMajor: Key = {
      tonic: { letter: "B", alteration: -1 },
      mode: "Major",
    };
    expect(signatureFills(coloringIn(bFlatMajor, -2), sig(-2))).toEqual(
      [COLORS[0], COLORS[3]].map((color) => lightened(color ?? "")),
    );
  });
});
