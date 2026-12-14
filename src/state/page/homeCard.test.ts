import * as Time from "#core/time.ts";
import { addedAt, openedAt, piece } from "#state/library/pieceFixtures.ts";
import { dateLine, relativeDay } from "#state/page/homeCard.ts";
import type * as PieceRow from "#state/page/libraryPieceRow.ts";
import { atDay, learn } from "#state/progress/attemptFixtures.ts";
import * as PieceProgress from "#state/progress/pieceProgress.ts";

const dayMillis = 24 * 60 * 60 * 1000;

/** Noon on the given day, counted from 1 January 1970. */
function day(number: number): Time.Posix {
  return number * dayMillis + Math.trunc(dayMillis / 2);
}

/** What the cards look up on day 20, with the piece "melody" practiced on day 19. */
const found: PieceRow.Context = {
  grades: new Map(),
  progress: PieceProgress.byPiece([atDay(19, learn("melody", 0.5))]),
  membership: new Map(),
  zone: Time.utc,
  now: day(20),
  showsDateAdded: false,
};

describe("Page.HomeCard", () => {
  describe("relativeDay", () => {
    it("says today", () => {
      expect(relativeDay(Time.utc, day(20), day(20))).toEqual("Today");
    });

    it("says yesterday", () => {
      expect(relativeDay(Time.utc, day(20), day(19))).toEqual("Yesterday");
    });

    it("counts the days within the last week", () => {
      expect(relativeDay(Time.utc, day(20), day(17))).toEqual("3 days ago");
    });

    it("gives the date a week ago or more", () => {
      expect(relativeDay(Time.utc, day(20), day(13))).toEqual("Jan 14");
    });
  });

  describe("dateLine", () => {
    it("says when a recently practiced piece was practiced", () => {
      expect(dateLine(found, "RecentlyPracticed", piece("Melody"))).toEqual(
        "Yesterday",
      );
    });

    it("says when a recently opened piece was opened", () => {
      expect(
        dateLine(found, "RecentlyOpened", openedAt(day(17), piece("Waltz"))),
      ).toEqual("Opened 3 days ago");
    });

    it("says when a piece never opened was added", () => {
      expect(
        dateLine(found, "RecentlyOpened", addedAt(day(19), piece("Waltz"))),
      ).toEqual("Added yesterday");
    });

    it("says when the best score was reached", () => {
      expect(dateLine(found, "BestScores", piece("Melody"))).toEqual(
        "Yesterday",
      );
    });
  });
});
