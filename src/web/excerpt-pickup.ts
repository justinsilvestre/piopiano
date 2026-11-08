import { type AttributesInEffect, measureLength } from "./excerpt-attributes";

/**
 * Marks a measure as a pickup (an incomplete measure before the first full one) when its notes fill less than its time signature,
 * and tells whether it is one.
 */
export function markPickup(
  measure: Element,
  state: AttributesInEffect,
): boolean {
  const fullLength = measureLength(state);
  const isPickup = fullLength !== null && filledLength(measure) < fullLength;
  if (isPickup) measure.setAttribute("implicit", "yes");
  else measure.removeAttribute("implicit");
  return isPickup;
}

/** The furthest point the measure's notes reach, in divisions of a quarter note. */
export function filledLength(measure: Element): number {
  let position = 0;
  let furthest = 0;
  for (const child of measure.children) {
    position += timeAdvance(child);
    furthest = Math.max(furthest, position);
  }
  return furthest;
}

/** How far an element moves the current position within a measure. Chord tones and grace notes do not move it. */
export function timeAdvance(element: Element): number {
  const duration = Number(
    element.querySelector(":scope > duration")?.textContent ?? 0,
  );
  if (element.tagName === "backup") return -duration;
  if (element.tagName === "forward") return duration;
  if (element.tagName !== "note") return 0;
  const isSimultaneous = element.querySelector(
    ":scope > chord, :scope > grace",
  );
  return isSimultaneous ? 0 : duration;
}
