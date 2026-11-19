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
      ).toEqual([7, 7, 7]);
    });
  });

  describe("coloringToDraw", () => {
    it("is undefined when coloring is off", () => {
      expect(NoteColors.coloringToDraw(NoteColors.default_)).toEqual(undefined);
    });

    it("gives the chosen palette's colors and basis when on", () => {
      expect(
        NoteColors.coloringToDraw({
          ...NoteColors.default_,
          enabled: true,
          paletteId: NoteColors.bright.id,
        }),
      ).toEqual({
        colors: NoteColors.bright.colors,
        basis: "FixedDo",
        staves: "BothStaves",
      });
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

    it("counts the new palette with fixed do", () => {
      expect(
        NoteColors.addCustomPalette(NoteColors.default_, NoteColors.spectrum)
          .customPalettes[0]?.basis,
      ).toEqual("FixedDo");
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
      ).toEqual(NoteColors.builtInPalettes.length + 2);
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

  describe("setPaletteBasis", () => {
    it("switches a built-in palette to fixed do", () => {
      const switched = NoteColors.setPaletteBasis(
        NoteColors.default_,
        NoteColors.spectrum.id,
        "FixedDo",
      );
      expect(NoteColors.chosenPalette(switched).basis).toEqual("FixedDo");
    });

    it("forgets the choice when a built-in palette is switched back", () => {
      const switched = NoteColors.setPaletteBasis(
        NoteColors.default_,
        NoteColors.spectrum.id,
        "FixedDo",
      );
      expect(
        NoteColors.setPaletteBasis(
          switched,
          NoteColors.spectrum.id,
          "ScaleDegree",
        ).builtInBases,
      ).toEqual({});
    });

    it("changes what a custom palette's colors stand for", () => {
      expect(
        NoteColors.setPaletteBasis(withCustom, customId, "FixedDo")
          .customPalettes[0]?.basis,
      ).toEqual("FixedDo");
    });
  });

  describe("schema", () => {
    it("reads back what encode wrote", () => {
      const noteColors = NoteColors.setPaletteBasis(
        { ...withCustom, enabled: true },
        customId,
        "FixedDo",
      );
      expect(read(NoteColors.encode(noteColors))).toEqual(ok(noteColors));
    });

    it("reads back the basis chosen for a built-in palette", () => {
      const noteColors = NoteColors.setPaletteBasis(
        NoteColors.default_,
        NoteColors.tonicTriad.id,
        "FixedDo",
      );
      expect(read(NoteColors.encode(noteColors))).toEqual(ok(noteColors));
    });

    it("reads back a choice of the lower staff only", () => {
      const noteColors = {
        ...NoteColors.default_,
        staves: "LowerStaff",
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

    it("gives a palette stored without a basis the one stored for all palettes", () => {
      const stored = {
        basis: "fixed do",
        customPalettes: [
          { id: "custom-1", name: "Mine", colors: NoteColors.spectrum.colors },
        ],
      };
      expect(read(stored)).toEqual(
        ok({
          ...NoteColors.default_,
          customPalettes: [
            {
              id: "custom-1",
              name: "Mine",
              basis: "FixedDo",
              colors: NoteColors.spectrum.colors,
            },
          ],
        }),
      );
    });
  });
});
