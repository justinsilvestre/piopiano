import * as ComposerPicker from "#state/page/composerPicker.ts";

const tallied = [
  ["Johann Sebastian Bach", 5],
  ["Antonín Dvořák", 2],
  ["Edvard Grieg", 3],
  ["Erik Satie", 1],
  ["Traditional", 4],
] as const;

describe("Page.ComposerPicker", () => {
  describe("common", () => {
    it("keeps the most common composers, most pieces first", () => {
      expect(ComposerPicker.common(2, undefined, tallied)).toEqual([
        ["Johann Sebastian Bach", 5],
        ["Traditional", 4],
      ]);
    });

    it("orders composers with the same count from A to Z", () => {
      expect(
        ComposerPicker.common(2, undefined, [
          ["Erik Satie", 1],
          ["Antonín Dvořák", 1],
          ["Edvard Grieg", 1],
        ]),
      ).toEqual([
        ["Antonín Dvořák", 1],
        ["Edvard Grieg", 1],
      ]);
    });

    it("adds a selected composer outside the most common at the end", () => {
      expect(ComposerPicker.common(2, "Erik Satie", tallied)).toEqual([
        ["Johann Sebastian Bach", 5],
        ["Traditional", 4],
        ["Erik Satie", 1],
      ]);
    });

    it("does not repeat a selected composer among the most common", () => {
      expect(ComposerPicker.common(2, "Traditional", tallied)).toHaveLength(2);
    });

    it("adds a selected composer missing from the tally with no pieces", () => {
      expect(ComposerPicker.common(1, "Ann Lee", tallied)).toEqual([
        ["Johann Sebastian Bach", 5],
        ["Ann Lee", 0],
      ]);
    });
  });

  describe("search", () => {
    it("lists every composer from A to Z when nothing is typed", () => {
      expect(ComposerPicker.search("", tallied).map(([name]) => name)).toEqual([
        "Johann Sebastian Bach",
        "Antonín Dvořák",
        "Edvard Grieg",
        "Erik Satie",
        "Traditional",
      ]);
    });

    it("finds composers ignoring case", () => {
      expect(ComposerPicker.search("GRIEG", tallied)).toEqual([
        ["Edvard Grieg", 3],
      ]);
    });

    it("finds composers ignoring accents", () => {
      expect(ComposerPicker.search("dvorak", tallied)).toEqual([
        ["Antonín Dvořák", 2],
      ]);
    });

    it("finds composers by given and family name in any order", () => {
      expect(ComposerPicker.search("bach johann", tallied)).toEqual([
        ["Johann Sebastian Bach", 5],
      ]);
    });

    it("finds nothing for an unknown name", () => {
      expect(ComposerPicker.search("mozart", tallied)).toEqual([]);
    });
  });
});
