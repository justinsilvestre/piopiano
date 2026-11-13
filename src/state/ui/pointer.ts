/** Pointer events that tell a mouse from a touch screen, as props to spread into an element. */

import type { PointerEvent } from "react";

/** Sends a message when a mouse pointer comes over the element. On a touch screen, a tap does not send it. */
export function onMouseEnter(handler: () => void) {
  return { onPointerEnter: onMouse(handler) };
}

/** Sends a message when a mouse pointer leaves the element and everything inside it. On a touch screen, it is not sent. */
export function onMouseLeave(handler: () => void) {
  return { onPointerLeave: onMouse(handler) };
}

function onMouse(handler: () => void) {
  return (event: PointerEvent) => {
    if (event.pointerType === "mouse") handler();
  };
}
