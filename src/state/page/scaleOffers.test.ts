import * as ScaleOffers from "#state/page/scaleOffers.ts";
import { scaleC } from "#state/scales/attemptFixtures.ts";
import type { Action, Offer } from "#state/scales/choice.ts";
import * as Item from "#state/scales/item.ts";

function offer(action: Action): Offer {
  return { item: scaleC, action, isNew: false, practicedToday: false };
}

describe("Page.ScaleOffers", () => {
  describe("actionLabel", () => {
    it("is Learn for an item to learn from its score", () => {
      expect(ScaleOffers.actionLabel("Learn")).toBe("Learn");
    });

    it("is From memory for an item to play from memory", () => {
      expect(ScaleOffers.actionLabel("FromMemory")).toBe("From memory");
    });
  });

  describe("actionRoute", () => {
    it("opens the item's score to learn it", () => {
      expect(ScaleOffers.actionRoute(offer("Learn"))).toEqual({
        kind: "ScaleItemRoute",
        value: Item.id(scaleC),
      });
    });

    it("starts a practice sitting to play it from memory", () => {
      expect(ScaleOffers.actionRoute(offer("FromMemory"))).toEqual({
        kind: "ScalesExerciseRoute",
        value: { kind: "Practice", value: Item.id(scaleC) },
      });
    });
  });
});
