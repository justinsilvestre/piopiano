import { range } from "#core/basics.ts";
import type { Index, Selection } from "#state/library/facets.ts";
import * as Facets from "#state/library/facets.ts";
import type { Piece } from "#state/library/piece.ts";
import {
  builtIn,
  by,
  collection,
  inGenre,
  inPeriod,
  piece,
} from "#state/library/pieceFixtures.ts";
import { beyond } from "#state/sightReading/pieceGrade.ts";

const song: Piece = inGenre("Pop", by("Ann Lee", piece("Song")));

const sketch: Piece = by("Ann Lee", piece("Sketch"));

function bachWork(title: string): Piece {
  return builtIn(
    inPeriod(
      "Baroque",
      inGenre("Classical", by("Johann Sebastian Bach", piece(title))),
    ),
  );
}

const minuet: Piece = bachWork("Minuet");

const march: Piece = bachWork("March");

const etude: Piece = builtIn(
  inPeriod("Romantic", inGenre("Classical", by("Carl Czerny", piece("Etude")))),
);

const library: Index = Facets.index(
  [collection("First", [minuet, march]), collection("Studies", [etude])],
  new Map([
    ["song", { grade: 1, harderPassage: undefined }],
    ["minuet", { grade: 1, harderPassage: undefined }],
    [
      "march",
      {
        grade: 2,
        harderPassage: {
          grade: 4,
          firstMeasure: 0,
          lastMeasure: 3,
          reasons: [],
        },
      },
    ],
    ["etude", { grade: 3, harderPassage: undefined }],
  ]),
  [song, sketch, minuet, march, etude],
);

const none: Selection = Facets.none;

function titles(selection: Selection): string[] {
  return Facets.matching(selection, library).map((each) => each.title);
}

describe("Library.Facets", () => {
  describe("matching", () => {
    it("keeps every piece in the given order when nothing is chosen", () => {
      expect(titles(none)).toEqual([
        "Song",
        "Sketch",
        "Minuet",
        "March",
        "Etude",
      ]);
    });

    it("finds the user's own pieces", () => {
      expect(titles({ ...none, source: "Yours" })).toEqual(["Song", "Sketch"]);
    });

    it("finds the built-in pieces", () => {
      expect(titles({ ...none, source: "BuiltIn" })).toEqual([
        "Minuet",
        "March",
        "Etude",
      ]);
    });

    it("finds the pieces of a known grade, leaving out those whose grade is not known", () => {
      expect(titles({ ...none, grade: 1 })).toEqual(["Song", "Minuet"]);
    });

    it("finds the pieces of a period", () => {
      expect(titles({ ...none, period: "Baroque" })).toEqual([
        "Minuet",
        "March",
      ]);
    });

    it("finds the pieces of a genre", () => {
      expect(titles({ ...none, genre: "Pop" })).toEqual(["Song"]);
    });

    it("finds the pieces of a composer as written", () => {
      expect(titles({ ...none, composer: "Johann Sebastian Bach" })).toEqual([
        "Minuet",
        "March",
      ]);
    });

    it("finds the pieces that contain the search", () => {
      expect(titles({ ...none, search: "czer" })).toEqual(["Etude"]);
    });

    it("leaves out pieces with harder passages when asked", () => {
      expect(titles({ ...none, leaveOutHarderPassages: true })).toEqual([
        "Song",
        "Sketch",
        "Minuet",
        "Etude",
      ]);
    });
  });

  describe("counts", () => {
    it("counts each source with the other facets applied", () => {
      expect(Facets.counts({ ...none, grade: 1 }, library).sources).toEqual([
        [undefined, 2],
        ["Yours", 1],
        ["BuiltIn", 1],
      ]);
    });

    it("counts every grade in order, ignoring the chosen grade", () => {
      const expected = new Map([
        [1, 1],
        [2, 1],
        [3, 1],
      ]);
      expect(
        Facets.counts({ ...none, source: "BuiltIn", grade: 3 }, library).grades,
      ).toEqual(
        range(0, beyond).map((grade) => [grade, expected.get(grade) ?? 0]),
      );
    });

    it("counts grades without the pieces left out for harder passages", () => {
      expect(
        Facets.counts(
          { ...none, leaveOutHarderPassages: true },
          library,
        ).grades.filter(([grade]) => grade === 2),
      ).toEqual([[2, 0]]);
    });

    it("counts every period in order", () => {
      expect(
        Facets.counts({ ...none, composer: "Johann Sebastian Bach" }, library)
          .periods,
      ).toEqual([
        ["Baroque", 2],
        ["ClassicalPeriod", 0],
        ["Romantic", 0],
        ["Modern", 0],
      ]);
    });

    it("counts every genre in order", () => {
      expect(
        Facets.counts({ ...none, source: "Yours" }, library).genres,
      ).toEqual([
        ["Classical", 0],
        ["Jazz", 0],
        ["Pop", 1],
        ["FilmAndGame", 0],
        ["Folk", 0],
        ["Exercise", 0],
      ]);
    });

    it("counts every composer by family name, with the search applied", () => {
      expect(
        Facets.counts({ ...none, search: "minuet" }, library).composers,
      ).toEqual([
        ["Johann Sebastian Bach", 1],
        ["Carl Czerny", 0],
        ["Ann Lee", 0],
      ]);
    });

    it("counts composers ignoring the chosen composer", () => {
      expect(
        Facets.counts({ ...none, composer: "Carl Czerny" }, library).composers,
      ).toEqual([
        ["Johann Sebastian Bach", 2],
        ["Carl Czerny", 1],
        ["Ann Lee", 2],
      ]);
    });
  });

  describe("hiddenForUnknownGrade", () => {
    it("counts the matching pieces whose grade is not known", () => {
      expect(
        Facets.hiddenForUnknownGrade({ ...none, grade: 1 }, library),
      ).toEqual(1);
    });

    it("is 0 with no grade chosen", () => {
      expect(Facets.hiddenForUnknownGrade(none, library)).toEqual(0);
    });

    it("applies the other facets", () => {
      expect(
        Facets.hiddenForUnknownGrade(
          { ...none, grade: 1, source: "BuiltIn" },
          library,
        ),
      ).toEqual(0);
    });

    it("leaves out built-in pieces", () => {
      expect(
        Facets.hiddenForUnknownGrade(
          { ...none, grade: 1 },
          Facets.index([], new Map(), [sketch, minuet]),
        ),
      ).toEqual(1);
    });
  });

  describe("summary", () => {
    it("counts the matching pieces and their collections", () => {
      expect(Facets.summary(none, library)).toEqual({
        pieces: 5,
        collections: 2,
      });
    });

    it("counts only the collections of matching pieces", () => {
      expect(
        Facets.summary({ ...none, composer: "Johann Sebastian Bach" }, library),
      ).toEqual({ pieces: 2, collections: 1 });
    });
  });

  describe("relaxations", () => {
    it("counts the matches with each condition dropped", () => {
      expect(
        Facets.relaxations(
          { ...none, search: "lee", genre: "Classical" },
          library,
        ),
      ).toEqual([
        [{ kind: "Searched" }, 3],
        [{ kind: "Chosen", value: "GenreFacet" }, 2],
      ]);
    });

    it("drops the harder passages choice with the grade", () => {
      expect(
        Facets.relaxations(
          { ...none, grade: 2, leaveOutHarderPassages: true },
          library,
        ),
      ).toEqual([
        [{ kind: "Chosen", value: "GradeFacet" }, 5],
        [{ kind: "LeftOutHarderPassages" }, 1],
      ]);
    });
  });

  describe("relax", () => {
    it("drops the search", () => {
      expect(
        Facets.relax({ kind: "Searched" }, { ...none, search: "ann" }),
      ).toEqual(none);
    });
  });

  describe("clear", () => {
    it("clears the facet's choice", () => {
      expect(
        Facets.clear("ComposerFacet", { ...none, composer: "Carl Czerny" }),
      ).toEqual(none);
    });

    it("stops leaving out harder passages along with the grade", () => {
      expect(
        Facets.clear("GradeFacet", {
          ...none,
          grade: 2,
          leaveOutHarderPassages: true,
        }),
      ).toEqual(none);
    });
  });

  describe("isNarrowed", () => {
    it("is false when nothing is chosen", () => {
      expect(Facets.isNarrowed({ ...none, search: "  " })).toEqual(false);
    });

    it("is true with a chip chosen", () => {
      expect(Facets.isNarrowed({ ...none, source: "Yours" })).toEqual(true);
    });

    it("is true with a search", () => {
      expect(Facets.isNarrowed({ ...none, search: "bach" })).toEqual(true);
    });
  });
});
