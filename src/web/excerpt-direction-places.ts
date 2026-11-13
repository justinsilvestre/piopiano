import { timeAdvance } from "#web/excerpt-pickup.ts";
import { staffOf } from "#web/excerpt-pitch.ts";

/** A moment in an excerpt: a measure's place among the excerpt's measures, and divisions from that measure's start. */
type Moment = { measure: number; position: number };

/**
 * Returns a test of whether a direction of these measures comes after the last note that its staff plays in them,
 * as a dynamic does that belongs to music the excerpt leaves out.
 */
export function comesAfterLastNote(
  measures: Element[],
): (direction: Element) => boolean {
  const lastNotes = new Map<number, Moment>();
  const directions = new Map<Element, Moment>();
  measures.forEach((measure, index) => {
    for (const [direction, position] of directionPositions(measure))
      directions.set(direction, { measure: index, position });
    for (const [staff, position] of lastOnsets(measure))
      lastNotes.set(staff, { measure: index, position });
  });
  return (direction) => {
    const moment = directions.get(direction);
    const last = lastNotes.get(staffOf(direction));
    return moment !== undefined && (!last || isLater(moment, last));
  };
}

/** The moment each direction of a measure applies at, in divisions from the measure's start. */
export function directionPositions(measure: Element): Map<Element, number> {
  const positions = new Map<Element, number>();
  let position = 0;
  for (const child of measure.children) {
    if (child.tagName === "direction") {
      const offset = Number(
        child.querySelector(":scope > offset")?.textContent ?? 0,
      );
      positions.set(child, position + offset);
    }
    position += timeAdvance(child);
  }
  return positions;
}

/** Where the last sounding note of each staff that plays in the measure begins. */
function lastOnsets(measure: Element): Map<number, number> {
  const onsets = new Map<number, number>();
  let position = 0;
  for (const child of measure.children) {
    const isOnset =
      child.tagName === "note" &&
      !child.querySelector(":scope > :is(rest, chord)");
    if (isOnset)
      onsets.set(
        staffOf(child),
        Math.max(position, onsets.get(staffOf(child)) ?? 0),
      );
    position += timeAdvance(child);
  }
  return onsets;
}

function isLater(moment: Moment, than: Moment): boolean {
  return (
    moment.measure > than.measure ||
    (moment.measure === than.measure && moment.position > than.position)
  );
}
