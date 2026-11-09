import { directionPositions, removeOddHairpins } from "./excerpt-hairpins";
import { staffOf } from "./excerpt-pitch";
import { removeIfNothingLeft } from "./excerpt-unplayed-marks";

type PlacedDynamics = { dynamics: Element; staff: number; position: number };

/**
 * Leaves one dynamic for each moment and drops hairpins that read oddly in a short excerpt:
 * where both staves state a dynamic at the same moment, only the upper staff's stays.
 */
export function simplifyDynamics(measures: Element[]) {
  for (const measure of measures) keepUpperDynamics(measure);
  removeOddHairpins(measures);
}

function keepUpperDynamics(measure: Element) {
  const placed = placedDynamics(measure);
  for (const lower of placed) {
    const hasUpper = placed.some(
      (other) => other.position === lower.position && other.staff < lower.staff,
    );
    if (hasUpper) {
      const direction = lower.dynamics.closest("direction") as Element;
      lower.dynamics.remove();
      removeIfNothingLeft(direction);
    }
  }
}

function placedDynamics(measure: Element): PlacedDynamics[] {
  const placed: PlacedDynamics[] = [];
  for (const [direction, position] of directionPositions(measure))
    for (const dynamics of direction.querySelectorAll(
      ":scope > direction-type > dynamics",
    ))
      placed.push({ dynamics, staff: staffOf(direction), position });
  return placed;
}
