import { timeAdvance } from "./excerpt-pickup";
import { staffOf } from "./excerpt-pitch";
import { removeIfNothingLeft } from "./excerpt-unplayed-marks";

type PlacedDynamics = { dynamics: Element; staff: number; position: number };

/**
 * Leaves one dynamic for each moment and drops hairpins over silence:
 * where the staves state different dynamics at the same moment, only the upper staff's stays,
 * and a hairpin that starts in a measure where its staff plays no note is removed with its end.
 */
export function simplifyDynamics(measures: Element[]) {
  for (const measure of measures) keepUpperDynamics(measure);
  for (const measure of measures)
    for (const wedge of hairpinStarts(measure))
      if (!playsOnStaff(measure, staffOfDirection(wedge))) removeHairpin(wedge);
}

function keepUpperDynamics(measure: Element) {
  const placed = placedDynamics(measure);
  for (const lower of placed) {
    const upper = placed.find(
      (other) => other.position === lower.position && other.staff < lower.staff,
    );
    if (upper && !isSameDynamic(upper.dynamics, lower.dynamics)) {
      const direction = lower.dynamics.closest("direction") as Element;
      lower.dynamics.remove();
      removeIfNothingLeft(direction);
    }
  }
}

function placedDynamics(measure: Element): PlacedDynamics[] {
  const placed: PlacedDynamics[] = [];
  let position = 0;
  for (const child of measure.children) {
    if (child.tagName === "direction") {
      const offset = Number(
        child.querySelector(":scope > offset")?.textContent ?? 0,
      );
      for (const dynamics of child.querySelectorAll(
        ":scope > direction-type > dynamics",
      ))
        placed.push({
          dynamics,
          staff: staffOf(child),
          position: position + offset,
        });
    }
    position += timeAdvance(child);
  }
  return placed;
}

function isSameDynamic(first: Element, second: Element): boolean {
  const names = (dynamics: Element) =>
    [...dynamics.children].map((mark) => mark.tagName).join(" ");
  return names(first) === names(second);
}

function hairpinStarts(measure: Element): Element[] {
  return [
    ...measure.querySelectorAll(
      ':scope > direction > direction-type > wedge:is([type="crescendo"], [type="diminuendo"])',
    ),
  ];
}

function staffOfDirection(element: Element): number {
  return staffOf(element.closest("direction") as Element);
}

function playsOnStaff(measure: Element, staff: number): boolean {
  return [...measure.querySelectorAll(":scope > note")].some(
    (note) => staffOf(note) === staff && !note.querySelector(":scope > rest"),
  );
}

/** Removes a hairpin's start and the first end after it with the same number on the same staff. */
function removeHairpin(start: Element) {
  const number = start.getAttribute("number") ?? "1";
  const staff = staffOfDirection(start);
  const part = start.closest("part") ?? start.ownerDocument.documentElement;
  const wedges = [...part.querySelectorAll("wedge")];
  const end = wedges
    .slice(wedges.indexOf(start) + 1)
    .find(
      (wedge) =>
        wedge.getAttribute("type") === "stop" &&
        (wedge.getAttribute("number") ?? "1") === number &&
        staffOfDirection(wedge) === staff,
    );
  for (const wedge of end ? [start, end] : [start]) {
    const direction = wedge.closest("direction") as Element;
    wedge.remove();
    removeIfNothingLeft(direction);
  }
}
