import type { Posix } from "#core/time.ts";
import { utc } from "#core/time.ts";
import { dayNumber } from "#state/calendar.ts";
import {
  addedAt,
  arrangedBy,
  builtIn,
  by,
  inGenre,
  inPeriod,
  openedAt,
  piece,
} from "#state/library/pieceFixtures.ts";
import * as PieceRow from "#state/page/libraryPieceRow.ts";
import type { PieceProgress } from "#state/progress/pieceProgress.ts";

/** Noon on a day of November 2026, in UTC. */
function day(number: number): Posix {
  return (dayNumber([2026, 11, number]) * 24 + 12) * 3600000;
}

/** What the rows look up on day 12, in a list sorted by date added when `showsDateAdded` is set. */
function foundOn12th(showsDateAdded: boolean): PieceRow.Context {
  return {
    grades: new Map(),
    progress: new Map(),
    membership: new Map(),
    zone: utc,
    now: day(12),
    showsDateAdded,
  };
}

function practiced(at: Posix): PieceProgress {
  return {
    lastPracticedAt: at,
    scores: { learn: undefined, perform: undefined },
    best: undefined,
    practiceMs: 90000,
  };
}

describe("Page.LibraryPieceRow", () => {
  describe("people", () => {
    it("names the composer", () => {
      expect(PieceRow.people(by("Satie", piece("Gymnopédie")))).toEqual(
        "Satie",
      );
    });

    it("adds the arranger after the composer", () => {
      expect(
        PieceRow.people(
          arrangedBy("Hale", by("trad.", piece("Scarborough Fair"))),
        ),
      ).toEqual("trad., arr. Hale");
    });

    it("names the arranger alone when there is no composer", () => {
      expect(PieceRow.people(arrangedBy("Hale", piece("Theme")))).toEqual(
        "arr. Hale",
      );
    });
  });

  describe("details", () => {
    it("joins the place, genre, and period", () => {
      expect(
        PieceRow.details(
          "Album for the Young",
          inPeriod("Romantic", inGenre("Classical", piece("Melody"))),
        ),
      ).toEqual("Album for the Young · Classical · Romantic");
    });

    it("names the period only once when it matches the genre", () => {
      expect(
        PieceRow.details(
          undefined,
          inPeriod("ClassicalPeriod", inGenre("Classical", piece("Sonatina"))),
        ),
      ).toEqual("Classical");
    });

    it("leaves out what is not known", () => {
      expect(
        PieceRow.details(undefined, inGenre("Jazz", piece("Rag"))),
      ).toEqual("Jazz");
    });
  });

  describe("whenParts", () => {
    it("gives the practice time and the day of the last practice", () => {
      expect(
        PieceRow.whenParts(
          foundOn12th(false),
          practiced(day(11)),
          piece("Melody"),
        ),
      ).toEqual(["1 min", "Yesterday"]);
    });

    it("says when an unpracticed piece was opened", () => {
      expect(
        PieceRow.whenParts(
          foundOn12th(false),
          undefined,
          openedAt(day(3), piece("Melody")),
        ),
      ).toEqual(["Opened Nov 3"]);
    });

    it("says opened today in lower case", () => {
      expect(
        PieceRow.whenParts(
          foundOn12th(false),
          undefined,
          openedAt(day(12), piece("Melody")),
        ),
      ).toEqual(["Opened today"]);
    });

    it("says when a piece added but never opened was added", () => {
      expect(
        PieceRow.whenParts(
          foundOn12th(false),
          undefined,
          addedAt(day(12), piece("Melody")),
        ),
      ).toEqual(["Added today"]);
    });

    it("says when a piece opened after it was added was opened", () => {
      expect(
        PieceRow.whenParts(
          foundOn12th(false),
          undefined,
          openedAt(day(11), addedAt(day(3), piece("Melody"))),
        ),
      ).toEqual(["Opened yesterday"]);
    });

    it("in a list sorted by date added gives the practice time and the day added", () => {
      expect(
        PieceRow.whenParts(
          foundOn12th(true),
          practiced(day(11)),
          addedAt(day(3), piece("Melody")),
        ),
      ).toEqual(["1 min", "Added Nov 3"]);
    });

    it("in a list sorted by date added gives the day opened for a built-in piece", () => {
      expect(
        PieceRow.whenParts(
          foundOn12th(true),
          undefined,
          openedAt(day(3), builtIn(piece("Melody"))),
        ),
      ).toEqual(["Opened Nov 3"]);
    });

    it("gives nothing for a piece never added or opened", () => {
      expect(
        PieceRow.whenParts(foundOn12th(false), undefined, piece("Melody")),
      ).toEqual([]);
    });
  });
});
