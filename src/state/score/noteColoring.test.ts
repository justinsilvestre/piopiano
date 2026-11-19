import { describe, expect, it } from "vitest";
import { lightened } from "#core/color.ts";
import type { Basis } from "#state/noteColors.ts";
import type { Key, Letter } from "#state/score/key.ts";
import type { KeySignature, Mode } from "#state/score/keySignature.ts";
import {
  forPiece,
  type NoteColoring,
  noteLook,
  PLAIN_OUTLINE,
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
        noteLook(coloringIn(G_MAJOR, 1), note("G"), undefined, sig(1)).head,
      ).toBe(COLORS[0]);
    });

    it("gives the second degree the second color", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("A"), undefined, sig(1)).head,
      ).toBe(COLORS[1]);
    });

    it("counts a minor key's degrees from its own tonic", () => {
      const aMinor: Key = {
        tonic: { letter: "A", alteration: 0 },
        mode: "Minor",
      };
      expect(
        noteLook(coloringIn(aMinor, 0), note("A"), undefined, sig(0)).head,
      ).toBe(COLORS[0]);
    });

    it("follows a change of key signature to the new tonic", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("D"), undefined, sig(2)).head,
      ).toBe(COLORS[0]);
    });

    it("counts from a chosen key that its signature does not imply", () => {
      const dMajor: Key = {
        tonic: { letter: "D", alteration: 0 },
        mode: "Major",
      };
      expect(
        noteLook(coloringIn(dMajor, 1), note("D"), undefined, sig(1)).head,
      ).toBe(COLORS[0]);
    });

    it("counts from the tonic of a stated minor mode when the piece has no key", () => {
      expect(
        noteLook(
          coloringIn(undefined, 0),
          note("A"),
          undefined,
          sig(0, "Minor"),
        ).head,
      ).toBe(COLORS[0]);
    });

    it("counts from the signature's major tonic when the piece has no key", () => {
      expect(
        noteLook(coloringIn(undefined, -1), note("F"), undefined, sig(-1)).head,
      ).toBe(COLORS[0]);
    });
  });

  describe("with fixed do", () => {
    it("gives C the first color in any key", () => {
      expect(
        noteLook(
          coloringIn(G_MAJOR, 1, "FixedDo"),
          note("C"),
          undefined,
          sig(1),
        ).head,
      ).toBe(COLORS[0]);
    });
  });

  describe("when the key signature alters the note", () => {
    it("outlines a raised note in the color of the degree above", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("F", 1), undefined, sig(1))
          .outline,
      ).toBe(COLORS[0]);
    });

    it("outlines a lowered note in the color of the degree below", () => {
      const fMajor: Key = {
        tonic: { letter: "F", alteration: 0 },
        mode: "Major",
      };
      expect(
        noteLook(coloringIn(fMajor, -1), note("B", -1), undefined, sig(-1))
          .outline,
      ).toBe(COLORS[2]);
    });
  });

  describe("when a written accidental alters the note", () => {
    it("outlines a sharpened note in the color of the degree above", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("C", 1), "Sharp", sig(1)).outline,
      ).toBe(COLORS[4]);
    });
  });

  describe("when an accidental cancels the key signature", () => {
    it("draws the plain outline", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("F"), "Natural", sig(1)).outline,
      ).toBe(PLAIN_OUTLINE);
    });

    it("fills the natural sign with the note's own color, lightened", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("F"), "Natural", sig(1))
          .accidentalFill,
      ).toBe(lightened(COLORS[6] ?? ""));
    });
  });

  describe("with a written accidental", () => {
    it("fills a sharp with the lightened color of the degree above", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("C", 1), "Sharp", sig(1))
          .accidentalFill,
      ).toBe(lightened(COLORS[4] ?? ""));
    });

    it("fills a flat with the lightened color of the degree below", () => {
      expect(
        noteLook(coloringIn(G_MAJOR, 1), note("B", -1), "Flat", sig(1))
          .accidentalFill,
      ).toBe(lightened(COLORS[1] ?? ""));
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
