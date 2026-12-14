import type { Collection } from "#state/library/collection.ts";
import type { Piece } from "#state/library/piece.ts";
import {
  addedAt,
  arrangedBy,
  builtIn,
  by,
  collection,
  inGenre,
  openedAt,
  piece,
} from "#state/library/pieceFixtures.ts";
import type { Group, Lookups } from "#state/library/sort.ts";
import * as Sort from "#state/library/sort.ts";
import type { Attempt } from "#state/progress/attempt.ts";
import { atDay, learn, perform } from "#state/progress/attemptFixtures.ts";
import * as PieceProgress from "#state/progress/pieceProgress.ts";
import type { PieceGrade } from "#state/sightReading/pieceGrade.ts";

const song: Piece = openedAt(300, by("Ann Lee", piece("Song")));

const sketch: Piece = piece("Sketch");

const minuet: Piece = builtIn(by("Johann Sebastian Bach", piece("Minuet")));

const march: Piece = builtIn(by("Johann Sebastian Bach", piece("March")));

const etude: Piece = builtIn(
  inGenre("Exercise", by("Carl Czerny", piece("Etude"))),
);

const waltz: Piece = builtIn(
  inGenre("Classical", by("Friedrich Burgmüller", piece("Waltz"))),
);

const noel: Piece = builtIn(
  arrangedBy("Ann Lee", by("Traditional", piece("Noel"))),
);

const carol: Piece = openedAt(
  500,
  builtIn(arrangedBy("Ann Lee", by("Anonymous", piece("Carol")))),
);

const collections: Collection[] = [
  collection("First", [minuet, march]),
  collection("Studies", [etude, waltz]),
  collection("Carols", [noel, carol]),
];

const library: Piece[] = [
  carol,
  waltz,
  song,
  minuet,
  noel,
  sketch,
  etude,
  march,
];

const practice: Attempt[] = [
  atDay(2, learn("march", 0.5)),
  atDay(5, learn("etude", 0.9)),
  atDay(1, perform("waltz", 0.9)),
];

const grades = new Map<string, PieceGrade>([
  ["minuet", { grade: 2, harderPassage: undefined }],
  [
    "march",
    {
      grade: 1,
      harderPassage: { grade: 3, firstMeasure: 0, lastMeasure: 3, reasons: [] },
    },
  ],
  ["etude", { grade: 1, harderPassage: undefined }],
]);

function lookupsWith(attempts: readonly Attempt[]): Lookups {
  return Sort.lookups(
    collections,
    grades,
    PieceProgress.byPiece(attempts),
    library,
  );
}

function titles(sort: Sort.Sort, list: readonly Piece[]): string[] {
  return Sort.pieces(lookupsWith(practice), sort, list).map(
    (each) => each.title,
  );
}

function groupIds(sort: Sort.Sort, matching: readonly Piece[]): string[] {
  return Sort.collections(lookupsWith(practice), sort, matching).map(
    (group) => group.collection.id,
  );
}

function groupOf(
  collectionId: string,
  matching: readonly Piece[],
): Group | undefined {
  return Sort.collections(lookupsWith(practice), "SetOrder", matching).find(
    (group) => group.collection.id === collectionId,
  );
}

function perfectLearn(pieceId: string): Attempt {
  return { ...learn(pieceId, 1), wrongNotes: 0 };
}

describe("Library.Sort", () => {
  describe("label", () => {
    it("names every sort", () => {
      expect(Sort.all.map(Sort.label)).toEqual([
        "Collection order",
        "Recently practiced",
        "Recently opened",
        "Date added",
        "Best scores",
        "Grade",
        "Title",
        "Composer",
      ]);
    });
  });

  describe("offered", () => {
    it("offers every sort where the user's own pieces may be listed", () => {
      expect(Sort.offered(true, "SetOrder")).toEqual(Sort.all);
    });

    it("leaves out the date added where only built-in pieces are listed", () => {
      expect(Sort.offered(false, "SetOrder")).not.toContain("DateAdded");
    });

    it("keeps the date added when it is the current sort", () => {
      expect(Sort.offered(false, "DateAdded")).toContain("DateAdded");
    });
  });

  describe("creditName", () => {
    it("names the composer", () => {
      expect(
        Sort.creditName({ kind: "ComposedBy", value: "Clara Schumann" }),
      ).toEqual("Clara Schumann");
    });

    it("names the arranger", () => {
      expect(
        Sort.creditName({ kind: "ArrangedBy", value: "Ana Ruiz" }),
      ).toEqual("Ana Ruiz");
    });
  });

  describe("pieces", () => {
    it("in the order of the set puts the user's own pieces first, then built-in pieces by collection", () => {
      expect(titles("SetOrder", library)).toEqual([
        "Song",
        "Sketch",
        "Minuet",
        "March",
        "Etude",
        "Waltz",
        "Noel",
        "Carol",
      ]);
    });

    it("by recent practice puts the latest first and pieces never practiced after them in set order", () => {
      expect(titles("RecentlyPracticed", library)).toEqual([
        "Etude",
        "March",
        "Waltz",
        "Song",
        "Sketch",
        "Minuet",
        "Noel",
        "Carol",
      ]);
    });

    it("by date added puts the latest added first and built-in pieces after them in set order", () => {
      const older = openedAt(900, addedAt(100, piece("Older")));
      const newer = addedAt(200, piece("Newer"));
      expect(titles("DateAdded", [march, older, minuet, newer])).toEqual([
        "Newer",
        "Older",
        "Minuet",
        "March",
      ]);
    });

    it("by recent opening puts the latest first and pieces never opened after them in set order", () => {
      expect(titles("RecentlyOpened", library)).toEqual([
        "Carol",
        "Song",
        "Sketch",
        "Minuet",
        "March",
        "Etude",
        "Waltz",
        "Noel",
      ]);
    });

    it("by best score puts the highest first, Perform before Learn, and pieces with no score after them", () => {
      expect(titles("BestScores", library)).toEqual([
        "Waltz",
        "Etude",
        "March",
        "Song",
        "Sketch",
        "Minuet",
        "Noel",
        "Carol",
      ]);
    });

    it("by best score puts a perfect run before an equal one that is not", () => {
      expect(
        Sort.pieces(
          lookupsWith([perform("minuet", 1), perfectLearn("march")]),
          "BestScores",
          [minuet, march],
        ).map((each) => each.title),
      ).toEqual(["March", "Minuet"]);
    });

    it("by grade puts the easiest first, a harder passage after none, and unknown grades last", () => {
      expect(titles("Grade", library)).toEqual([
        "Etude",
        "March",
        "Minuet",
        "Song",
        "Sketch",
        "Waltz",
        "Noel",
        "Carol",
      ]);
    });

    it("by title ignores case", () => {
      expect(
        titles("Title", [piece("banana"), piece("Cherry"), piece("apple")]),
      ).toEqual(["apple", "banana", "Cherry"]);
    });

    it("by composer sorts by family name", () => {
      expect(titles("Composer", [minuet, etude, carol])).toEqual([
        "Carol",
        "Minuet",
        "Etude",
      ]);
    });
  });

  describe("collections", () => {
    it("gives one group for each collection with a matching piece, in the order of the set", () => {
      expect(groupIds("SetOrder", [etude, song, minuet])).toEqual([
        "first",
        "studies",
      ]);
    });

    it("sorts each group's pieces", () => {
      expect(
        Sort.collections(lookupsWith(practice), "Title", library)
          .filter((group) => group.collection.id === "first")
          .flatMap((group) => group.pieces.map((each) => each.title)),
      ).toEqual(["March", "Minuet"]);
    });

    it("counts every present piece of the collection in the total", () => {
      expect(groupOf("first", [minuet])?.total).toEqual(2);
    });

    it("counts the matching pieces with progress as practiced", () => {
      expect(groupOf("studies", library)?.practiced).toEqual(2);
    });

    it("names the genres of the collection's pieces", () => {
      expect(groupOf("studies", library)?.genres).toEqual([
        "Classical",
        "Exercise",
      ]);
    });

    it("credits the composer every piece has", () => {
      expect(groupOf("first", library)?.sharedCredit).toEqual({
        kind: "ComposedBy",
        value: "Johann Sebastian Bach",
      });
    });

    it("credits the arranger every piece has when the composers differ", () => {
      expect(groupOf("carols", library)?.sharedCredit).toEqual({
        kind: "ArrangedBy",
        value: "Ann Lee",
      });
    });

    it("credits no one when the pieces not matching differ", () => {
      expect(groupOf("studies", [etude])?.sharedCredit).toEqual(undefined);
    });

    it("by recent practice orders groups by their latest piece, those not practiced last", () => {
      expect(groupIds("RecentlyPracticed", library)).toEqual([
        "studies",
        "first",
        "carols",
      ]);
    });

    it("by best score orders groups by their best piece", () => {
      expect(groupIds("BestScores", [march, waltz, noel])).toEqual([
        "studies",
        "first",
        "carols",
      ]);
    });

    it("by recent opening orders groups by their latest piece, those not opened last in set order", () => {
      expect(groupIds("RecentlyOpened", library)).toEqual([
        "carols",
        "first",
        "studies",
      ]);
    });

    it("by grade orders groups by their easiest piece", () => {
      expect(groupIds("Grade", [minuet, etude, noel])).toEqual([
        "studies",
        "first",
        "carols",
      ]);
    });

    it("by title orders groups by the collection's title", () => {
      expect(groupIds("Title", library)).toEqual([
        "carols",
        "first",
        "studies",
      ]);
    });

    it("by composer orders groups by their first composer", () => {
      expect(groupIds("Composer", library)).toEqual([
        "carols",
        "first",
        "studies",
      ]);
    });
  });
});
