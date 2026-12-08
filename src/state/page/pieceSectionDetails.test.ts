import { utc } from "#core/time.ts";
import * as Section from "#state/library/section.ts";
import * as PieceSectionDetails from "#state/page/pieceSectionDetails.ts";
import * as AttemptFixtures from "#state/progress/attemptFixtures.ts";

/** A Learn attempt begun at the given time, in milliseconds. */
function startedAt(time: number) {
  return { ...AttemptFixtures.learn("piece", 1), startedAt: time };
}

describe("PieceSectionDetails.attemptTime", () => {
  describe("when no other attempt began in the same minute", () => {
    it("gives the date and time to the minute", () => {
      expect(
        PieceSectionDetails.attemptTime(utc, startedAt(61000), [
          startedAt(61000),
          startedAt(130000),
        ]),
      ).toBe("1970-01-01 00:01");
    });
  });

  describe("when another attempt began in the same minute", () => {
    it("gives the time to the second", () => {
      expect(
        PieceSectionDetails.attemptTime(utc, startedAt(61000), [
          startedAt(61000),
          startedAt(100000),
        ]),
      ).toBe("1970-01-01 00:01:01");
    });
  });
});

describe("PieceSectionDetails.scoreLabel", () => {
  describe("for a run through the whole section", () => {
    it("gives the score", () => {
      expect(
        PieceSectionDetails.scoreLabel(AttemptFixtures.learn("piece", 0.9)),
      ).toBe("90%");
    });
  });

  describe("for a run begun partway through the section", () => {
    it("names the measure it began at", () => {
      expect(
        PieceSectionDetails.scoreLabel({
          ...AttemptFixtures.learn("piece", 0.9),
          partialFrom: 10,
        }),
      ).toBe("90% from m. 10");
    });
  });
});

describe("PieceSectionDetails.rangeLabel", () => {
  it("names a single measure on its own", () => {
    expect(
      PieceSectionDetails.rangeLabel(Section.wholePiece("piece", 5, 5)),
    ).toBe("Measure 5");
  });
});
