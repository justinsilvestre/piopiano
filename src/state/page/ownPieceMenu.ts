/**
 * The ⋯ menu of one of the user's own pieces, with its Edit details and Delete actions.
 * A press outside the menu or on Escape closes it.
 */
import type { AppAction } from "#state/app/appAction.ts";
import type { Subscription } from "#state/app/subscription.ts";

/** Sends the action that closes the open menu of the piece with the given id. */
export function subscriptions(
  id: string,
  closed: AppAction,
): readonly Subscription[] {
  return [
    { type: "keyDown", key: "Escape", action: closed },
    { type: "mouseDownOutside", elementId: menuId(id), action: closed },
  ];
}

export function menuId(pieceId: string): string {
  return `own-piece-menu-${pieceId}`;
}
