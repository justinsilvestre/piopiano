import { keys } from "#core/dict.ts";
import {
  atDay,
  learn,
  onSection,
  perform,
} from "#state/progress/attemptFixtures.ts";
import * as PieceProgress from "#state/progress/pieceProgress.ts";

describe("Progress.PieceProgress", () => {
  describe("byPiece", () => {
    it("groups attempts by piece", () => {
      expect(
        keys(PieceProgress.byPiece([learn("a", 0.5), learn("b", 0.5)])),
      ).toEqual(["a", "b"]);
    });

    it("dates the last practice by the latest attempt on any section", () => {
      expect(
        PieceProgress.byPiece([
          atDay(2, learn("a", 0.5)),
          atDay(5, onSection("s1", learn("a", 0.5))),
          atDay(3, learn("a", 0.5)),
        ]).get("a")?.lastPracticedAt,
      ).toEqual(atDay(5, learn("a", 0)).startedAt);
    });

    it("adds up the practice time of every attempt", () => {
      expect(
        PieceProgress.byPiece([
          learn("a", 0.5),
          onSection("s1", learn("a", 0.5)),
        ]).get("a")?.practiceMs,
      ).toEqual(2000);
    });
  });

  describe("best", () => {
    it("is the higher score of the two modes", () => {
      expect(
        PieceProgress.byPiece([learn("a", 0.9), perform("a", 0.8)]).get("a")
          ?.best?.mode,
      ).toEqual("LearnMode");
    });

    it("is the Perform score when the two are equal", () => {
      expect(
        PieceProgress.byPiece([learn("a", 0.9), perform("a", 0.9)]).get("a")
          ?.best?.mode,
      ).toEqual("PerformMode");
    });

    it("counts only runs over the whole piece", () => {
      expect(
        PieceProgress.byPiece([
          learn("a", 0.5),
          onSection("s1", learn("a", 0.9)),
        ]).get("a")?.best?.score.percent,
      ).toEqual(0.5);
    });

    it("is absent when no run covered the whole piece", () => {
      expect(
        PieceProgress.byPiece([onSection("s1", learn("a", 0.9))]).get("a")
          ?.best,
      ).toBeUndefined();
    });

    it("is dated by the first run that reached it", () => {
      expect(
        PieceProgress.byPiece([
          atDay(4, learn("a", 0.9)),
          atDay(2, learn("a", 0.9)),
          atDay(1, learn("a", 0.5)),
        ]).get("a")?.best?.reachedAt,
      ).toEqual(atDay(2, learn("a", 0)).startedAt);
    });
  });
});
