/** The menu that chooses the order of the library's list, also used on a collection's page. */
import type { AppAction } from "#state/app/appAction.ts";
import type { Subscription } from "#state/app/subscription.ts";
import type { Sort } from "#state/library/sort.ts";
import * as SortModule from "#state/library/sort.ts";

/** The id of the element that holds the menu and its button. A press outside it closes the menu. */
export const menuId = "library-sort-menu";

/** The name of a sort as the menu shows it, which says which way grades go. */
export function sortLabel(sort: Sort): string {
  if (sort === "Grade") return "Grade, easiest first";
  return SortModule.label(sort);
}

/** Closes the open menu on Escape and on a press outside it. */
export function subscriptions(
  onClose: AppAction,
  isOpen: boolean,
): readonly Subscription[] {
  if (!isOpen) return [];
  return [
    { type: "keyDown", key: "Escape", action: onClose },
    { type: "mouseDownOutside", elementId: menuId, action: onClose },
  ];
}
