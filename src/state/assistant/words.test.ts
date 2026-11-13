import * as Words from "#state/assistant/words.ts";

describe("Assistant.Words", () => {
  describe("isFullerForm", () => {
    it("accepts a full name for a surname", () => {
      expect(Words.isFullerForm("Chopin", "Frédéric Chopin")).toEqual(true);
    });

    it("accepts a name written out for its initials", () => {
      expect(Words.isFullerForm("J. S. Bach", "Johann Sebastian Bach")).toEqual(
        true,
      );
    });

    it("accepts a title with its key added", () => {
      expect(
        Words.isFullerForm(
          "Prelude Op.28 No. 20",
          "Prelude in C minor, Op. 28 No. 20",
        ),
      ).toEqual(true);
    });

    it("rejects a different name", () => {
      expect(Words.isFullerForm("Chopin", "Franz Liszt")).toEqual(false);
    });

    it("rejects a form that drops a word", () => {
      expect(
        Words.isFullerForm("Prelude Op. 28 No. 20", "Prelude No. 20"),
      ).toEqual(false);
    });
  });

  describe("catalogueNumbers", () => {
    it("writes catalogue numbers the same way whatever their spelling", () => {
      expect(Words.catalogueNumbers("Träumerei, Opus 15 Nr. 7")).toEqual([
        "op 15",
        "no 7",
      ]);
    });
  });

  describe("isGenericTitle", () => {
    it("recognizes a form and a key", () => {
      expect(Words.isGenericTitle("Prelude in E minor")).toEqual(true);
    });

    it("recognizes a form with an opus number", () => {
      expect(Words.isGenericTitle("Impromptu in A-flat, Op. 12")).toEqual(true);
    });

    it("accepts a catalogue that belongs to one composer", () => {
      expect(Words.isGenericTitle("Praeludium 1, BWV 846")).toEqual(false);
    });

    it("accepts a title with a name of its own", () => {
      expect(Words.isGenericTitle("Träumerei")).toEqual(false);
    });
  });
});
