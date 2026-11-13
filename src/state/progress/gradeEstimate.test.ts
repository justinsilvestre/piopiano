import type { Attempt } from "#state/progress/attempt.ts";
import {
  atDay,
  learn,
  onSection,
  perform,
} from "#state/progress/attemptFixtures.ts";
import * as GradeEstimate from "#state/progress/gradeEstimate.ts";
import type { PieceGrade } from "#state/sightReading/pieceGrade.ts";

/** Noon UTC on day 100, counted from 1 January 1970. */
const now = atDay(100, learn("a", 0)).startedAt;

const grades = new Map<string, PieceGrade>([
  ["easy", { grade: 1, harderPassage: undefined }],
  ["hard", { grade: 4, harderPassage: undefined }],
]);

function withRightHandOnly(attempt: Attempt): Attempt {
  return { ...attempt, hands: "RightOnly" };
}

describe("Progress.GradeEstimate.estimate", () => {
  describe("with pieces performed recently to Silver or better", () => {
    it("gives the highest grade among them", () => {
      expect(
        GradeEstimate.estimate(now, grades, 2, [
          atDay(90, perform("easy", 0.9)),
          atDay(95, perform("hard", 0.9)),
        ]),
      ).toEqual({ grade: 4, signal: "FromPieces" });
    });

    it("ignores pieces performed below Silver", () => {
      expect(
        GradeEstimate.estimate(now, grades, undefined, [
          atDay(90, perform("easy", 0.9)),
          atDay(95, perform("hard", 0.8)),
        ]),
      ).toEqual({ grade: 1, signal: "FromPieces" });
    });

    it("ignores pieces performed more than 60 days ago", () => {
      expect(
        GradeEstimate.estimate(now, grades, undefined, [
          atDay(90, perform("easy", 0.9)),
          atDay(39, perform("hard", 0.9)),
        ]),
      ).toEqual({ grade: 1, signal: "FromPieces" });
    });

    it("ignores runs over a section", () => {
      expect(
        GradeEstimate.estimate(now, grades, undefined, [
          atDay(90, perform("easy", 0.9)),
          atDay(95, onSection("s", perform("hard", 0.9))),
        ]),
      ).toEqual({ grade: 1, signal: "FromPieces" });
    });

    it("ignores runs with one hand", () => {
      expect(
        GradeEstimate.estimate(now, grades, undefined, [
          atDay(90, perform("easy", 0.9)),
          atDay(95, withRightHandOnly(perform("hard", 0.9))),
        ]),
      ).toEqual({ grade: 1, signal: "FromPieces" });
    });

    it("ignores Learn runs", () => {
      expect(
        GradeEstimate.estimate(now, grades, undefined, [
          atDay(90, perform("easy", 0.9)),
          atDay(95, learn("hard", 1)),
        ]),
      ).toEqual({ grade: 1, signal: "FromPieces" });
    });

    it("ignores pieces without a known grade", () => {
      expect(
        GradeEstimate.estimate(now, grades, 2, [
          atDay(95, perform("unknown", 0.9)),
        ]),
      ).toEqual({ grade: 2, signal: "FromScalesLevel" });
    });
  });

  it("falls back to the scales level", () => {
    expect(GradeEstimate.estimate(now, grades, 3, [])).toEqual({
      grade: 3,
      signal: "FromScalesLevel",
    });
  });

  it("falls back to Initial without a signal", () => {
    expect(GradeEstimate.estimate(now, grades, undefined, [])).toEqual({
      grade: 0,
      signal: "NoSignal",
    });
  });
});
