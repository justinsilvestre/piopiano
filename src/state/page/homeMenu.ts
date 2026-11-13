/** A button that opens a short list of choices, as in Home's headings. A press outside the list or on Escape closes it. */
import type { AppAction } from "#state/app/appAction.ts";
import type { Subscription } from "#state/app/subscription.ts";

export type Option = Readonly<{
  label: string;
  isChosen: boolean;
  onChoose: () => void;
}>;

/** Subscribes to the action that closes the open menu with the given element id. */
export function subscriptions(
  id: string,
  onClose: AppAction,
): readonly Subscription[] {
  return [
    { type: "keyDown", key: "Escape", action: onClose },
    { type: "mouseDownOutside", elementId: id, action: onClose },
  ];
}
