import { initialSeed } from "#core/random.ts";
import type { Zone } from "#core/time.ts";
import { utc } from "#core/time.ts";
import type * as AttemptModule from "#state/scales/attempt.ts";
import type { Attempt } from "#state/scales/attempt.ts";
import {
  attempt,
  scaleC,
  scaleD,
  scaleE,
} from "#state/scales/attemptFixtures.ts";
import * as Check from "#state/scales/check.ts";
import type { Item as ItemType } from "#state/scales/item.ts";
import * as Item from "#state/scales/item.ts";
import * as Requirements from "#state/scales/requirements.ts";
import * as Standing from "#state/scales/standing.ts";

const itemId = Item.id(scaleC);

const dayMillis = 24 * 60 * 60 * 1000;

const hourMillis = 60 * 60 * 1000;

/** Attempts of the given kind at the C scale with the given notes scores, one a day at noon, oldest first. */
function history(
  kind: AttemptModule.Kind,
  scores: readonly number[],
): Attempt[] {
  return scores.map((notes, index) =>
    attempt(kind, scaleC, onDay(index + 1), notes),
  );
}

function onDay(day: number): number {
  return day * dayMillis + 12 * hourMillis;
}

function standingAfter(scores: readonly number[]): Standing.Standing {
  return Standing.standing(utc, itemId, history("Daily", scores));
}

/** A poor run followed by a good one at the C scale, on each of the given days. */
function poorThenGoodOn(days: readonly number[]): Attempt[] {
  return days.flatMap((day) => [
    attempt("Daily", scaleC, onDay(day), 0.5),
    attempt("Daily", scaleC, onDay(day) + hourMillis, 0.95),
  ]);
}

const levelEightPicks: ItemType[] = Check.choose(
  initialSeed(42),
  Requirements.forLevel(8),
)[0];

/** A level check attempt of each Level 8 pick, with the notes score given for its position. */
function checkAttempts(notesAt: (index: number) => number): Attempt[] {
  return levelEightPicks.map((pick, index) =>
    attempt("LevelCheck", pick, index * 1000, notesAt(index)),
  );
}

function withTiming(timing: number | undefined, base: Attempt): Attempt {
  return { ...base, timing };
}

describe("Scales.Standing", () => {
  describe("standing", () => {
    it("is coming up before any attempt", () => {
      expect(standingAfter([])).toEqual("ComingUp");
    });

    it("is being worked on after one poor attempt", () => {
      expect(standingAfter([0.5])).toEqual("BeingWorkedOn");
    });

    it("is being worked on after one good attempt", () => {
      expect(standingAfter([0.95])).toEqual("BeingWorkedOn");
    });

    it("is played well after three good attempts", () => {
      expect(standingAfter([0.95, 0.95, 0.95])).toEqual("PlayedWell");
    });

    it("counts exactly 90% as good", () => {
      expect(standingAfter([0.9, 0.9, 0.9])).toEqual("PlayedWell");
    });

    it("is being worked on with only two good attempts", () => {
      expect(standingAfter([0.95, 0.95, 0.5])).toEqual("BeingWorkedOn");
    });

    it("is played well with three good attempts of the last five when the latest is good", () => {
      expect(standingAfter([0.95, 0.95, 0.5, 0.5, 0.95])).toEqual("PlayedWell");
    });

    it("is being worked on when the latest attempt is poor, though three of five were good", () => {
      expect(standingAfter([0.95, 0.95, 0.5, 0.95, 0.5])).toEqual(
        "BeingWorkedOn",
      );
    });

    it("goes back to being worked on when played poorly after being played well", () => {
      expect(standingAfter([0.95, 0.95, 0.95, 0.5])).toEqual("BeingWorkedOn");
    });

    it("is played well again after good attempts follow a poor one", () => {
      expect(standingAfter([0.95, 0.95, 0.95, 0.5, 0.95])).toEqual(
        "PlayedWell",
      );
    });

    it("forgets attempts older than the last five", () => {
      expect(standingAfter([0.95, 0.95, 0.5, 0.5, 0.5, 0.95])).toEqual(
        "BeingWorkedOn",
      );
    });

    it("counts level-check attempts", () => {
      expect(
        Standing.standing(
          utc,
          itemId,
          history("LevelCheck", [0.95, 0.95, 0.95]),
        ),
      ).toEqual("PlayedWell");
    });

    it("ignores attempts played again after the score was shown", () => {
      expect(
        Standing.standing(utc, itemId, history("Again", [0.95, 0.95, 0.95])),
      ).toEqual("ComingUp");
    });

    it("is not changed by a poor attempt played again", () => {
      expect(
        Standing.standing(utc, itemId, [
          ...history("Daily", [0.95, 0.95, 0.95]),
          attempt("Again", scaleC, onDay(9), 0.1),
        ]),
      ).toEqual("PlayedWell");
    });

    it("counts attempts from practice sittings", () => {
      expect(
        Standing.standing(utc, itemId, history("Practice", [0.95, 0.95, 0.95])),
      ).toEqual("PlayedWell");
    });

    it("ignores runs from the score", () => {
      expect(
        Standing.standing(
          utc,
          itemId,
          history("FromScore", [0.95, 0.95, 0.95]),
        ),
      ).toEqual("ComingUp");
    });

    it("ignores attempts of other items", () => {
      expect(
        Standing.standing(
          utc,
          Item.id(scaleD),
          history("Daily", [0.95, 0.95, 0.95]),
        ),
      ).toEqual("ComingUp");
    });

    it("does not depend on the order the attempts are listed in", () => {
      expect(
        Standing.standing(
          utc,
          itemId,
          [...history("Daily", [0.95, 0.95, 0.95, 0.5])].reverse(),
        ),
      ).toEqual("BeingWorkedOn");
    });

    describe("when an item is played several times a day", () => {
      it("is being worked on after three good attempts on one day", () => {
        expect(
          Standing.standing(
            utc,
            itemId,
            [0, 1, 2].map((hour) =>
              attempt("Daily", scaleC, onDay(1) + hour * hourMillis, 0.95),
            ),
          ),
        ).toEqual("BeingWorkedOn");
      });

      it("counts the best attempt of each day", () => {
        expect(
          Standing.standing(utc, itemId, poorThenGoodOn([1, 2, 3])),
        ).toEqual("PlayedWell");
      });

      it("counts the best attempt of the latest day, though a poorer one came after it", () => {
        expect(
          Standing.standing(utc, itemId, [
            ...poorThenGoodOn([1, 2, 3]),
            attempt("Daily", scaleC, onDay(3) + 2 * hourMillis, 0.5),
          ]),
        ).toEqual("PlayedWell");
      });

      it("groups attempts by the local calendar day", () => {
        const twoHoursAhead: Zone = { offsetMinutes: 120 };
        expect(
          Standing.standing(twoHoursAhead, itemId, [
            attempt("Daily", scaleC, 2 * dayMillis - hourMillis, 0.95),
            attempt("Daily", scaleC, 2 * dayMillis + hourMillis, 0.95),
            attempt("Daily", scaleC, onDay(3), 0.95),
          ]),
        ).toEqual("BeingWorkedOn");
      });
    });
  });

  describe("nextToIntroduce", () => {
    it("is the first coming-up item when none is being worked on", () => {
      expect(Standing.nextToIntroduce(utc, [scaleC, scaleD], [])).toEqual(
        scaleC,
      );
    });

    it("skips items already played", () => {
      expect(
        Standing.nextToIntroduce(
          utc,
          [scaleC, scaleD],
          history("Daily", [0.5]),
        ),
      ).toEqual(scaleD);
    });

    it("is still given when one item is being worked on", () => {
      expect(
        Standing.nextToIntroduce(
          utc,
          [scaleC, scaleD, scaleE],
          history("Daily", [0.5]),
        ),
      ).toEqual(scaleD);
    });

    it("is nothing when two items are being worked on", () => {
      expect(
        Standing.nextToIntroduce(
          utc,
          [scaleC, scaleD, scaleE],
          [...history("Daily", [0.5]), attempt("Daily", scaleD, onDay(5), 0.5)],
        ),
      ).toEqual(undefined);
    });

    it("is nothing when no item is coming up", () => {
      expect(
        Standing.nextToIntroduce(utc, [scaleC], history("Daily", [0.5])),
      ).toEqual(undefined);
    });
  });

  describe("isCheckUnlocked", () => {
    it("is true when every item is played well", () => {
      expect(
        Standing.isCheckUnlocked(
          utc,
          [scaleC],
          history("Daily", [0.95, 0.95, 0.95]),
        ),
      ).toEqual(true);
    });

    it("is false when one item is not yet played well", () => {
      expect(
        Standing.isCheckUnlocked(
          utc,
          [scaleC, scaleD],
          history("Daily", [0.95, 0.95, 0.95]),
        ),
      ).toEqual(false);
    });

    it("is false when the level has no items", () => {
      expect(Standing.isCheckUnlocked(utc, [], [])).toEqual(false);
    });
  });

  describe("checkVerdict", () => {
    it("passes at 85% notes and 85% timing on average", () => {
      expect(
        Standing.checkVerdict([
          attempt("LevelCheck", scaleC, 1, 0.85),
          attempt("LevelCheck", scaleD, 2, 0.85),
        ]).passed,
      ).toEqual(true);
    });

    it("fails when the notes average is below 85%", () => {
      expect(
        Standing.checkVerdict([
          attempt("LevelCheck", scaleC, 1, 0.9),
          attempt("LevelCheck", scaleD, 2, 0.7),
        ]).passed,
      ).toEqual(false);
    });

    it("fails when the timing average is below 85%", () => {
      expect(
        Standing.checkVerdict([
          withTiming(0.5, attempt("LevelCheck", scaleC, 1, 1)),
        ]).passed,
      ).toEqual(false);
    });

    it("leaves an attempt without timing out of the timing average", () => {
      expect(
        Standing.checkVerdict([
          withTiming(undefined, attempt("LevelCheck", scaleC, 1, 1)),
          withTiming(0.9, attempt("LevelCheck", scaleD, 2, 1)),
        ]).passed,
      ).toEqual(true);
    });

    it("fails when no attempt has a timing score", () => {
      expect(
        Standing.checkVerdict([
          withTiming(undefined, attempt("LevelCheck", scaleC, 1, 1)),
        ]).passed,
      ).toEqual(false);
    });

    it("fails without attempts", () => {
      expect(Standing.checkVerdict([]).passed).toEqual(false);
    });

    it("lists items whose own notes score was below the pass mark, even when the check passes", () => {
      expect(
        Standing.checkVerdict([
          attempt("LevelCheck", scaleC, 1, 1),
          attempt("LevelCheck", scaleD, 2, 0.8),
          attempt("LevelCheck", scaleE, 3, 1),
        ]).fellShort,
      ).toEqual([Item.id(scaleD)]);
    });

    it("lists no item when all reach the pass mark", () => {
      expect(
        Standing.checkVerdict([attempt("LevelCheck", scaleC, 1, 0.85)])
          .fellShort,
      ).toEqual([]);
    });

    describe("for the check chosen from Level 8", () => {
      it("passes when every pick is played well", () => {
        expect(Standing.checkVerdict(checkAttempts(() => 0.95)).passed).toEqual(
          true,
        );
      });

      it("lists the one pick played poorly", () => {
        expect(
          Standing.checkVerdict(
            checkAttempts((index) => (index === 2 ? 0.5 : 0.95)),
          ).fellShort,
        ).toEqual(levelEightPicks.slice(2, 3).map(Item.id));
      });
    });
  });
});
