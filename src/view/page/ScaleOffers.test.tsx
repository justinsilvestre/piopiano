// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { toPath } from "#state/route.ts";
import { scaleC } from "#state/scales/attemptFixtures.ts";
import type { Action, Offer } from "#state/scales/choice.ts";
import * as Item from "#state/scales/item.ts";
import { ScaleOffersList } from "#view/page/ScaleOffers.tsx";

function offer(action: Action): Offer {
  return { item: scaleC, action, isNew: false, practicedToday: false };
}

/** An offer to play from memory with the given marks. */
function marked({
  isNew,
  practicedToday,
}: {
  isNew: boolean;
  practicedToday: boolean;
}): Offer {
  return { item: scaleC, action: "FromMemory", isNew, practicedToday };
}

function shown(anOffer: Offer): HTMLElement {
  return render(<ScaleOffersList offers={[anOffer]} />).container;
}

describe("Page.ScaleOffers", () => {
  describe("list", () => {
    it("names the item in full", () => {
      expect(shown(offer("Learn")).textContent).toContain(Item.name(scaleC));
    });

    it("links the action button to its route", () => {
      expect(
        shown(offer("FromMemory")).querySelector("a")?.getAttribute("href"),
      ).toBe(
        toPath({
          kind: "ScalesExerciseRoute",
          value: { kind: "Practice", value: Item.id(scaleC) },
        }),
      );
    });

    it("marks a new item as new", () => {
      expect(
        shown(marked({ isNew: true, practicedToday: false })).textContent,
      ).toContain("new");
    });

    it("leaves the new mark off an item that is not new", () => {
      expect(
        shown(offer("Learn")).querySelector(".scale-offer-new"),
      ).toBeNull();
    });

    it("marks an item practiced today with a labelled check mark", () => {
      expect(
        shown(marked({ isNew: false, practicedToday: true })).querySelector(
          '[aria-label="practiced today"]',
        ),
      ).not.toBeNull();
    });

    it("leaves the check mark off an item not practiced today", () => {
      expect(
        shown(offer("FromMemory")).querySelector(
          '[aria-label="practiced today"]',
        ),
      ).toBeNull();
    });
  });
});
