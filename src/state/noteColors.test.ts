import { ok } from "#core/result.ts";
import { parse } from "#core/schema.ts";
import * as NoteColors from "#state/noteColors.ts";

const withCustom = NoteColors.addCustomPalette(
  NoteColors.default_,
  NoteColors.tonicTriad,
);
const customId = withCustom.paletteId;
const read = (stored: unknown) => parse(NoteColors.schema, stored);

describe("NoteColors", () => {
  describe("default", () => {
    it("is off", () => {
      expect(NoteColors.default_.enabled).toEqual(false);
    });

    it("chooses scale degrees", () => {
      expect(NoteColors.default_.basis).toEqual("ScaleDegree");
    });

    it("chooses Spectrum", () => {
      expect(NoteColors.chosenPalette(NoteColors.default_)).toEqual(
        NoteColors.spectrum,
      );
    });
  });

  describe("built-in palettes", () => {
    it("each have seven colors", () => {
      expect(
        NoteColors.builtInPalettes.map(({ colors }) => colors.length),
      ).toEqual([7, 7]);
    });
  });

  describe("coloringToDraw", () => {
    it("is undefined when coloring is off", () => {
      expect(NoteColors.coloringToDraw(NoteColors.default_)).toEqual(undefined);
    });

    it("gives the chosen palette's colors and the basis when on", () => {
      expect(
        NoteColors.coloringToDraw({
          ...withCustom,
          enabled: true,
          basis: "FixedDo",
        }),
      ).toEqual({ colors: NoteColors.tonicTriad.colors, basis: "FixedDo" });
    });

    it("falls back to Spectrum when the chosen palette no longer exists", () => {
      expect(
        NoteColors.coloringToDraw({
          ...NoteColors.default_,
          enabled: true,
          paletteId: "gone",
        })?.colors,
      ).toEqual(NoteColors.spectrum.colors);
    });
  });

  describe("addCustomPalette", () => {
    it("copies the colors of the given palette", () => {
      expect(withCustom.customPalettes[0]?.colors).toEqual(
        NoteColors.tonicTriad.colors,
      );
    });

    it("names the first one Custom", () => {
      expect(withCustom.customPalettes[0]?.name).toEqual("Custom");
    });

    it("names the second one Custom 2", () => {
      const twice = NoteColors.addCustomPalette(
        withCustom,
        NoteColors.spectrum,
      );
      expect(twice.customPalettes[1]?.name).toEqual("Custom 2");
    });

    it("gives each palette its own id", () => {
      const twice = NoteColors.addCustomPalette(
        withCustom,
        NoteColors.spectrum,
      );
      expect(
        new Set(NoteColors.allPalettes(twice).map(({ id }) => id)).size,
      ).toEqual(4);
    });

    it("chooses the new palette", () => {
      expect(withCustom.paletteId).toEqual(withCustom.customPalettes[0]?.id);
    });
  });

  describe("renamePalette", () => {
    it("changes the name", () => {
      expect(
        NoteColors.renamePalette(withCustom, customId, "Mine").customPalettes[0]
          ?.name,
      ).toEqual("Mine");
    });
  });

  describe("setPaletteColor", () => {
    it("changes only the given color", () => {
      expect(
        NoteColors.setPaletteColor(withCustom, customId, 2, "#000000")
          .customPalettes[0]?.colors,
      ).toEqual(
        NoteColors.tonicTriad.colors.map((color, index) =>
          index === 2 ? "#000000" : color,
        ),
      );
    });
  });

  describe("deletePalette", () => {
    it("removes the palette", () => {
      expect(
        NoteColors.deletePalette(withCustom, customId).customPalettes,
      ).toEqual([]);
    });

    it("falls back to Spectrum when it was chosen", () => {
      expect(NoteColors.deletePalette(withCustom, customId).paletteId).toEqual(
        NoteColors.spectrum.id,
      );
    });

    it("keeps the chosen palette when another is deleted", () => {
      const chosen = { ...withCustom, paletteId: "tonic-triad" };
      expect(NoteColors.deletePalette(chosen, customId).paletteId).toEqual(
        "tonic-triad",
      );
    });
  });

  describe("schema", () => {
    it("reads back what encode wrote", () => {
      const noteColors = {
        ...withCustom,
        enabled: true,
        basis: "FixedDo",
      } as const;
      expect(read(NoteColors.encode(noteColors))).toEqual(ok(noteColors));
    });

    it("reads missing data as the default", () => {
      expect(read(undefined)).toEqual(ok(NoteColors.default_));
    });

    it("reads malformed data as the default", () => {
      expect(read("rainbow")).toEqual(ok(NoteColors.default_));
    });

    it("leaves out a custom palette with an invalid color", () => {
      const stored = NoteColors.encode(withCustom) as {
        customPalettes: { colors: string[] }[];
      };
      stored.customPalettes[0]?.colors.splice(0, 1, "red");
      expect(read(stored)).toEqual(ok({ ...withCustom, customPalettes: [] }));
    });

    it("reads an unknown basis as scale degree", () => {
      expect(read({ basis: "solfège" })).toEqual(ok(NoteColors.default_));
    });
  });
});
