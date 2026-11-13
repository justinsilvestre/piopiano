import type { Posix } from "#core/time.ts";
import { utc } from "#core/time.ts";
import type * as AttemptModule from "#state/scales/attempt.ts";
import type { Attempt } from "#state/scales/attempt.ts";
import {
  attempt,
  scaleC,
  scaleD,
  scaleE,
  scaleF,
} from "#state/scales/attemptFixtures.ts";
import type { Offer } from "#state/scales/choice.ts";
import * as Choice from "#state/scales/choice.ts";
import type { Item as ItemType } from "#state/scales/item.ts";
import * as Item from "#state/scales/item.ts";
import * as Requirements from "#state/scales/requirements.ts";

const dayMillis = 24 * 60 * 60 * 1000;

/** Noon of day 10, which is today in these tests. */
const now: Posix = 10 * dayMillis + dayMillis / 2;

/** An attempt of the item and kind at noon of the given day. */
function on(
  day: number,
  kind: AttemptModule.Kind,
  item: ItemType,
  notes: number,
): Attempt {
  return attempt(kind, item, day * dayMillis + dayMillis / 2, notes);
}

/** A poor daily attempt of the item on the given day, which leaves it being worked on. */
function workedOn(item: ItemType, day: number): Attempt {
  return on(day, "Daily", item, 0.5);
}

/** Three good daily attempts of the item ending on the given day. */
function playedWell(item: ItemType, day: number): Attempt[] {
  return [3, 2, 0].map((earlier) => on(day - earlier, "Daily", item, 0.95));
}

function offers(attempts: readonly Attempt[]): Offer[] {
  return Choice.forItems(utc, now, [scaleC, scaleD, scaleE, scaleF], attempts);
}

function firstOffer(attempts: readonly Attempt[]): Offer | undefined {
  return offers(attempts)[0];
}

describe("Scales.Choice", () => {
  describe("forItems", () => {
    describe("when nothing has been played", () => {
      it("offers only the first item to introduce", () => {
        expect(offers([]).map((offer) => offer.item)).toEqual([scaleC]);
      });

      it("offers it to learn from the score", () => {
        expect(firstOffer([])?.action).toEqual("Learn");
      });

      it("marks it as new", () => {
        expect(firstOffer([])?.isNew).toEqual(true);
      });
    });

    describe("when the item to introduce was played through from the score on an earlier day", () => {
      it("offers it from memory", () => {
        expect(firstOffer([on(9, "FromScore", scaleC, 0.3)])?.action).toEqual(
          "FromMemory",
        );
      });

      it("still marks it as new", () => {
        expect(firstOffer([on(9, "FromScore", scaleC, 0.3)])?.isNew).toEqual(
          true,
        );
      });
    });

    describe("when the item to introduce was played through from the score today", () => {
      it("offers it from memory", () => {
        expect(firstOffer([on(10, "FromScore", scaleC, 0.3)])?.action).toEqual(
          "FromMemory",
        );
      });

      it("still marks it as new", () => {
        expect(firstOffer([on(10, "FromScore", scaleC, 0.3)])?.isNew).toEqual(
          true,
        );
      });

      it("marks it as practiced today", () => {
        expect(
          firstOffer([on(10, "FromScore", scaleC, 0.3)])?.practicedToday,
        ).toEqual(true);
      });
    });

    describe("when one item is being worked on", () => {
      it("offers it first, then the next item to introduce", () => {
        expect(
          offers([workedOn(scaleC, 5)]).map((offer) => offer.item),
        ).toEqual([scaleC, scaleD]);
      });

      it("offers it from memory", () => {
        expect(firstOffer([workedOn(scaleC, 5)])?.action).toEqual("FromMemory");
      });

      it("does not mark it as new", () => {
        expect(firstOffer([workedOn(scaleC, 5)])?.isNew).toEqual(false);
      });

      it("does not mark it as practiced today", () => {
        expect(firstOffer([workedOn(scaleC, 5)])?.practicedToday).toEqual(
          false,
        );
      });
    });

    describe("when two items are being worked on", () => {
      it("offers the least recently played first and introduces nothing", () => {
        expect(
          offers([workedOn(scaleC, 7), workedOn(scaleD, 5)]).map(
            (offer) => offer.item,
          ),
        ).toEqual([scaleD, scaleC]);
      });
    });

    describe("when items are played well", () => {
      it("offers them after the items being worked on, least recently played first", () => {
        expect(
          offers([
            ...playedWell(scaleC, 8),
            ...playedWell(scaleD, 6),
            workedOn(scaleE, 9),
            workedOn(scaleF, 9),
          ]).map((offer) => offer.item),
        ).toEqual([scaleE, scaleF, scaleD]);
      });

      it("offers them from memory", () => {
        expect(
          firstOffer([
            ...playedWell(scaleC, 8),
            ...playedWell(scaleD, 8),
            ...playedWell(scaleE, 8),
            ...playedWell(scaleF, 8),
          ])?.action,
        ).toEqual("FromMemory");
      });
    });

    it("offers at most three items", () => {
      expect(
        offers(
          [scaleC, scaleD, scaleE, scaleF].flatMap((item) =>
            playedWell(item, 8),
          ),
        ).length,
      ).toEqual(3);
    });

    it("offers the same items in the same order whatever is played today", () => {
      const summary = (list: readonly Offer[]) =>
        list.map((offer) => [offer.item, offer.isNew]);
      expect(
        summary(
          offers([
            workedOn(scaleC, 5),
            workedOn(scaleD, 10),
            on(10, "Practice", scaleC, 1),
          ]),
        ),
      ).toEqual(summary(offers([workedOn(scaleC, 5)])));
    });
  });

  describe("forHome", () => {
    it("offers a new user the first item of the level", () => {
      expect(
        Choice.forHome(utc, now, 1, []).map((offer) => offer.item),
      ).toEqual(Requirements.forLevel(1).slice(0, 1));
    });
  });

  describe("runsFor", () => {
    it("is three for an item coming up", () => {
      expect(Choice.runsFor(utc, Item.id(scaleC), [])).toEqual(3);
    });

    it("is three for an item being worked on", () => {
      expect(
        Choice.runsFor(utc, Item.id(scaleC), [workedOn(scaleC, 5)]),
      ).toEqual(3);
    });

    it("is one for an item played well", () => {
      expect(
        Choice.runsFor(utc, Item.id(scaleC), playedWell(scaleC, 5)),
      ).toEqual(1);
    });
  });
});
