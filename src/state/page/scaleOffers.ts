/**
 * The scales and arpeggios offered for practice today, each with one button to learn it or to play it from memory.
 * Shown on Home and on the scales home. The views are in `ScaleOffers`.
 */

import type { Route } from "#state/route.ts";
import type { Action, Offer } from "#state/scales/choice.ts";
import * as Item from "#state/scales/item.ts";

export function actionLabel(action: Action): string {
  switch (action) {
    case "Learn":
      return "Learn";
    case "FromMemory":
      return "From memory";
  }
}

/** Where the offer's button leads: the item's score to learn it, or a practice sitting to play it from memory. */
export function actionRoute(offer: Offer): Route {
  switch (offer.action) {
    case "Learn":
      return { kind: "ScaleItemRoute", value: Item.id(offer.item) };
    case "FromMemory":
      return {
        kind: "ScalesExerciseRoute",
        value: { kind: "Practice", value: Item.id(offer.item) },
      };
  }
}
