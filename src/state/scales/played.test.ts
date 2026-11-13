import { attempt, scaleC, scaleD } from "#state/scales/attemptFixtures.ts";
import * as Item from "#state/scales/item.ts";
import * as Played from "#state/scales/played.ts";

const itemId = Item.id(scaleC);

describe("Scales.Played.isPlayedFromScore", () => {
  it("is false without attempts", () => {
    expect(Played.isPlayedFromScore(itemId, [])).toEqual(false);
  });

  it("is true after a run from the score", () => {
    expect(
      Played.isPlayedFromScore(itemId, [
        attempt("FromScore", scaleC, 1000, 0.2),
      ]),
    ).toEqual(true);
  });

  it("is false after a run from the score of another item", () => {
    expect(
      Played.isPlayedFromScore(itemId, [attempt("FromScore", scaleD, 1000, 1)]),
    ).toEqual(false);
  });

  describe("for a user who played the item from memory before runs from the score were recorded", () => {
    it("is true after a daily attempt", () => {
      expect(
        Played.isPlayedFromScore(itemId, [attempt("Daily", scaleC, 1000, 0.2)]),
      ).toEqual(true);
    });

    it("is true after an attempt played again", () => {
      expect(
        Played.isPlayedFromScore(itemId, [attempt("Again", scaleC, 1000, 0.2)]),
      ).toEqual(true);
    });

    it("is true after a level-check attempt", () => {
      expect(
        Played.isPlayedFromScore(itemId, [
          attempt("LevelCheck", scaleC, 1000, 0.2),
        ]),
      ).toEqual(true);
    });

    it("is true after a practice attempt", () => {
      expect(
        Played.isPlayedFromScore(itemId, [
          attempt("Practice", scaleC, 1000, 0.2),
        ]),
      ).toEqual(true);
    });
  });
});
