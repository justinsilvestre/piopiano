import {
  comesAfterLastNote,
  directionPositions,
} from "#web/excerpt-direction-places.ts";
import { removeOddHairpins } from "#web/excerpt-hairpins.ts";
import { timeAdvance } from "#web/excerpt-pickup.ts";
import { staffOf } from "#web/excerpt-pitch.ts";
import { removeIfNothingLeft } from "#web/excerpt-unplayed-marks.ts";

type PlacedDynamics = { dynamics: Element; staff: number; position: number };

/**
 * Leaves one dynamic for each moment and drops hairpins that read oddly in a short excerpt:
 * a dynamic after its staff's last note is removed, since it belongs to music the excerpt leaves out;
 * where a staff states several dynamics before its next note or rest begins, only the first stays;
 * where both staves state a dynamic at the same moment, only the upper staff's stays;
 * and a dynamic that repeats the one already in effect on its staff, with no hairpin or written change such as _cresc._ since, is removed.
 */
export function simplifyDynamics(measures: Element[]) {
  removeTrailingDynamics(measures);
  for (const measure of measures) {
    keepFirstForEachNote(measure);
    keepUpperDynamics(measure);
  }
  removeRepeatedDynamics(measures);
  removeOddHairpins(measures);
}

function removeTrailingDynamics(measures: Element[]) {
  const isTrailing = comesAfterLastNote(measures);
  for (const measure of measures)
    for (const placed of placedDynamics(measure))
      if (isTrailing(placed.dynamics.closest("direction") as Element))
        remove(placed.dynamics);
}

function removeRepeatedDynamics(measures: Element[]) {
  const inEffect = new Map<number, string>();
  for (const direction of measures.flatMap((measure) => [
    ...measure.querySelectorAll(":scope > direction"),
  ])) {
    const staff = staffOf(direction);
    if (direction.querySelector(":scope > direction-type > :is(wedge, words)"))
      inEffect.delete(staff);
    for (const dynamics of direction.querySelectorAll(
      ":scope > direction-type > dynamics",
    )) {
      const mark = dynamics.innerHTML;
      if (inEffect.get(staff) === mark) remove(dynamics);
      else inEffect.set(staff, mark);
    }
  }
}

function keepFirstForEachNote(measure: Element) {
  const starts = noteStarts(measure);
  const seen = new Set<string>();
  for (const placed of placedDynamics(measure)) {
    const earlier = (starts.get(placed.staff) ?? []).filter(
      (start) => start <= placed.position,
    );
    const key = `${placed.staff}/${Math.max(-1, ...earlier)}`;
    if (seen.has(key)) remove(placed.dynamics);
    seen.add(key);
  }
}

/** Where each staff's notes and rests begin in the measure, in divisions from its start. */
function noteStarts(measure: Element): Map<number, number[]> {
  const starts = new Map<number, number[]>();
  let position = 0;
  for (const child of measure.children) {
    const isStart =
      child.tagName === "note" &&
      !child.querySelector(":scope > :is(chord, grace)");
    if (isStart)
      starts.set(staffOf(child), [
        ...(starts.get(staffOf(child)) ?? []),
        position,
      ]);
    position += timeAdvance(child);
  }
  return starts;
}

function remove(dynamics: Element) {
  const direction = dynamics.closest("direction") as Element;
  dynamics.remove();
  removeIfNothingLeft(direction);
}

function keepUpperDynamics(measure: Element) {
  const placed = placedDynamics(measure);
  for (const lower of placed) {
    const hasUpper = placed.some(
      (other) => other.position === lower.position && other.staff < lower.staff,
    );
    if (hasUpper) remove(lower.dynamics);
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
