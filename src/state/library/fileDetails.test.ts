import { type Credit, type Declared, none } from "#state/library/declared.ts";
import * as FileDetails from "#state/library/fileDetails.ts";

function credit(
  justify: string | undefined,
  fontSize: number,
  y: number,
  lines: string[],
): Credit {
  return {
    types: [],
    lines,
    fontSize,
    justify,
    defaultY: y,
    page: 1,
  };
}

function typed(role: string, lines: string[]): Credit {
  return {
    types: [role],
    lines,
    fontSize: undefined,
    justify: undefined,
    defaultY: undefined,
    page: 1,
  };
}

function printed(credits: Credit[]): Declared {
  return { ...none, credits };
}

/** The first page of a prelude from the Well-Tempered Clavier as MuseScore exports it. */
const bachPrelude = printed([
  credit("center", 24, 1793, ["Praeludium 1"]),
  credit("center", 12, 1731, ["BWV 846"]),
  credit("right", 12, 1628, ["Johann Sebastian Bach", "1685 – 1750"]),
]);

describe("Library.FileDetails.fromDeclared", () => {
  describe("when the file declares its title and composer", () => {
    it("takes the work title", () => {
      expect(
        FileDetails.fromDeclared({
          ...none,
          workTitle: "Kinderszenen",
          movementTitle: "Träumerei",
        }).title,
      ).toEqual("Kinderszenen");
    });

    it("falls back to the movement title", () => {
      expect(
        FileDetails.fromDeclared({ ...none, movementTitle: "Träumerei" }).title,
      ).toEqual("Träumerei");
    });

    it("takes the composer creator", () => {
      expect(
        FileDetails.fromDeclared({
          ...none,
          creators: [
            { role: "lyricist", name: "Someone" },
            { role: "composer", name: "Chopin" },
          ],
        }).composer,
      ).toEqual("Chopin");
    });

    it("takes the arranger creator", () => {
      expect(
        FileDetails.fromDeclared({
          ...none,
          creators: [{ role: "arranger", name: "J. Smith" }],
        }).arranger,
      ).toEqual("J. Smith");
    });

    it("ignores a placeholder title in favor of the printed one", () => {
      expect(
        FileDetails.fromDeclared({
          ...bachPrelude,
          workTitle: "Untitled score",
        }).title,
      ).toEqual("Praeludium 1, BWV 846");
    });
  });

  describe("when the title and composer are only printed on the page", () => {
    it("takes the largest centered text as the title, with the catalogue number beneath it", () => {
      expect(FileDetails.fromDeclared(bachPrelude).title).toEqual(
        "Praeludium 1, BWV 846",
      );
    });

    it("takes the right-aligned name as the composer, without the dates", () => {
      expect(FileDetails.fromDeclared(bachPrelude).composer).toEqual(
        "Johann Sebastian Bach",
      );
    });

    it("takes the topmost text when sizes are equal", () => {
      expect(
        FileDetails.fromDeclared(
          printed([
            credit(undefined, 12, 1500, ["Lower"]),
            credit(undefined, 12, 1700, ["Upper"]),
          ]),
        ).title,
      ).toEqual("Upper");
    });

    it("uses the roles the file states", () => {
      expect(
        FileDetails.fromDeclared(
          printed([
            typed("composer", ["Chopin"]),
            typed("title", ["Prelude Op.28 No. 20"]),
          ]),
        ).composer,
      ).toEqual("Chopin");
    });

    it("uses a title the file marks as one", () => {
      expect(
        FileDetails.fromDeclared(
          printed([
            typed("composer", ["Chopin"]),
            typed("title", ["Prelude Op.28 No. 20"]),
          ]),
        ).title,
      ).toEqual("Prelude Op.28 No. 20");
    });

    it("ignores placeholders left by notation software", () => {
      expect(
        FileDetails.fromDeclared(
          printed([
            typed("title", ["Untitled score"]),
            typed("composer", ["Composer / arranger"]),
          ]),
        ),
      ).toEqual({ title: "", composer: "", arranger: "" });
    });

    it("does not take the rights line as the composer", () => {
      expect(
        FileDetails.fromDeclared(
          printed([credit("right", 10, 100, ["© 2019 Ruth Okafor"])]),
        ).composer,
      ).toEqual("");
    });

    it("ignores text on later pages", () => {
      expect(
        FileDetails.fromDeclared(
          printed([
            {
              types: [],
              lines: ["Page two"],
              fontSize: undefined,
              justify: undefined,
              defaultY: undefined,
              page: 2,
            },
          ]),
        ).title,
      ).toEqual("");
    });
  });

  describe("when the page credits an arrangement", () => {
    it("takes the arranger from the credit", () => {
      expect(
        FileDetails.fromDeclared(
          printed([
            credit("right", 10, 100, ["Ludwig van Beethoven, arr. J. Smith"]),
          ]),
        ).arranger,
      ).toEqual("J. Smith");
    });

    it("keeps the composer before the credit", () => {
      expect(
        FileDetails.fromDeclared(
          printed([
            credit("right", 10, 100, ["Ludwig van Beethoven, arr. J. Smith"]),
          ]),
        ).composer,
      ).toEqual("Ludwig van Beethoven");
    });

    it("does not take an arranger-only line as the composer", () => {
      expect(
        FileDetails.fromDeclared(
          printed([
            credit("right", 10, 200, ["Arranged by Jane Doe"]),
            credit("right", 10, 100, ["Erik Satie"]),
          ]),
        ).composer,
      ).toEqual("Erik Satie");
    });

    it("does not take an arrangement credit as the title", () => {
      expect(
        FileDetails.fromDeclared(
          printed([
            credit("center", 14, 200, ["arr. for piano by Jane Doe"]),
            credit("center", 12, 100, ["Greensleeves"]),
          ]),
        ).title,
      ).toEqual("Greensleeves");
    });
  });
});
