import type { Selection } from "#state/library/facets.ts";
import * as Facets from "#state/library/facets.ts";
import * as NoResults from "#state/page/libraryNoResults.ts";

const none: Selection = Facets.none;

const nocturneAtGrade2: Selection = { ...none, search: "nocturne", grade: 2 };

describe("Page.LibraryNoResults", () => {
  describe("explanation", () => {
    it("names the search and the grade", () => {
      expect(NoResults.explanation(nocturneAtGrade2)).toEqual(
        'Nothing called "nocturne" is at Grade 2.',
      );
    });

    it("names the search alone", () => {
      expect(NoResults.explanation({ ...none, search: "nocturne" })).toEqual(
        'Nothing is called "nocturne".',
      );
    });

    it('lists several chips with commas and "and"', () => {
      expect(
        NoResults.explanation({
          ...nocturneAtGrade2,
          period: "Baroque",
          composer: "Bach",
        }),
      ).toEqual(
        'Nothing called "nocturne" is at Grade 2, from the Baroque period, and by Bach.',
      );
    });
  });

  describe("startHint", () => {
    it("says at which grade the search starts to match", () => {
      expect(
        NoResults.startHint(nocturneAtGrade2, [
          [2, 0],
          [4, 3],
          [6, 2],
        ]),
      ).toEqual('Pieces called "nocturne" start at Grade 4.');
    });

    it("gives nothing when no grade is chosen", () => {
      expect(
        NoResults.startHint({ ...none, search: "nocturne" }, [[4, 3]]),
      ).toEqual(undefined);
    });

    it("gives nothing when no grade has matches", () => {
      expect(
        NoResults.startHint(nocturneAtGrade2, [
          [2, 0],
          [4, 0],
        ]),
      ).toEqual(undefined);
    });
  });

  describe("relaxationLabel", () => {
    it("keeps the search at any grade", () => {
      expect(
        NoResults.relaxationLabel(nocturneAtGrade2, {
          kind: "Chosen",
          value: "GradeFacet",
        }),
      ).toEqual('"nocturne" at any grade');
    });

    it("keeps the chips without the search", () => {
      expect(
        NoResults.relaxationLabel(nocturneAtGrade2, { kind: "Searched" }),
      ).toEqual("Everything at Grade 2");
    });

    it("keeps the other chips with any composer", () => {
      expect(
        NoResults.relaxationLabel(
          { ...nocturneAtGrade2, composer: "Chopin" },
          { kind: "Chosen", value: "ComposerFacet" },
        ),
      ).toEqual('"nocturne" at Grade 2 by any composer');
    });

    it("includes pieces with harder passages", () => {
      expect(
        NoResults.relaxationLabel(
          { ...nocturneAtGrade2, leaveOutHarderPassages: true },
          { kind: "LeftOutHarderPassages" },
        ),
      ).toEqual('"nocturne" at Grade 2 including pieces with harder passages');
    });

    it("drops the source", () => {
      expect(
        NoResults.relaxationLabel(
          { ...none, search: "nocturne", source: "Yours" },
          { kind: "Chosen", value: "SourceFacet" },
        ),
      ).toEqual('"nocturne" built in or your own');
    });
  });
});
