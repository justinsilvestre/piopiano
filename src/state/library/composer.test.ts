import * as Composer from "#state/library/composer.ts";

describe("Library.Composer", () => {
  describe("listed", () => {
    it("puts the family name first", () => {
      expect(Composer.listed("Johann Sebastian Bach")).toEqual(
        "Bach, Johann Sebastian",
      );
    });

    it("keeps a note in parentheses after the given names", () => {
      expect(Composer.listed("Christian Petzold (attr. J. S. Bach)")).toEqual(
        "Petzold, Christian (attr. J. S. Bach)",
      );
    });

    it("lists a name that stands for no one person as written", () => {
      expect(Composer.listed("Traditional")).toEqual("Traditional");
    });

    it("lists a collective name of several words as written", () => {
      expect(Composer.listed("Traditional English")).toEqual(
        "Traditional English",
      );
    });

    it("keeps a generational suffix with the family name", () => {
      expect(Composer.listed("Johann Strauss II")).toEqual(
        "Strauss II, Johann",
      );
    });

    it("keeps a name already written family name first", () => {
      expect(Composer.listed("Bach, Johann Sebastian")).toEqual(
        "Bach, Johann Sebastian",
      );
    });
  });

  describe("tally", () => {
    it("sorts composers by family name", () => {
      expect(
        Composer.tally([
          "Ludwig van Beethoven",
          "Johann Sebastian Bach",
          "Frédéric Chopin",
        ]).map(([name]) => name),
      ).toEqual([
        "Johann Sebastian Bach",
        "Ludwig van Beethoven",
        "Frédéric Chopin",
      ]);
    });

    it("sorts by family name, ignoring a note in parentheses", () => {
      expect(
        Composer.tally([
          "Johann Sebastian Bach (attr.)",
          "Christian Petzold (attr. J. S. Bach)",
          "Carl Czerny",
        ]).map(([name]) => name),
      ).toEqual([
        "Johann Sebastian Bach (attr.)",
        "Carl Czerny",
        "Christian Petzold (attr. J. S. Bach)",
      ]);
    });

    it("sorts a name that stands for no one person as written", () => {
      expect(
        Composer.tally(["Traditional", "Erik Satie", "Peter Tchaikovsky"]).map(
          ([name]) => name,
        ),
      ).toEqual(["Erik Satie", "Peter Tchaikovsky", "Traditional"]);
    });

    it("sorts accented family names with their plain letters", () => {
      expect(
        Composer.tally([
          "Antonín Dvořák",
          "Ernő Dohnányi",
          "Claude Debussy",
        ]).map(([name]) => name),
      ).toEqual(["Claude Debussy", "Ernő Dohnányi", "Antonín Dvořák"]);
    });

    it("counts each composer spelled the same way as one", () => {
      expect(
        Composer.tally(["Erik Satie", "Carl Czerny", "Erik Satie"]),
      ).toEqual([
        ["Carl Czerny", 1],
        ["Erik Satie", 2],
      ]);
    });

    it("leaves out pieces without a composer", () => {
      expect(Composer.tally(["", " ", "Erik Satie"])).toEqual([
        ["Erik Satie", 1],
      ]);
    });
  });
});
