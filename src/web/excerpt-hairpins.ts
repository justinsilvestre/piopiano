import { timeAdvance } from "./excerpt-pickup";
import { staffOf } from "./excerpt-pitch";
import { removeIfNothingLeft } from "./excerpt-unplayed-marks";

/**
 * Removes the hairpins (crescendo and diminuendo wedges) that read oddly in a short excerpt:
 * one that starts in a measure where a staff plays no note, one that continues past a barline or is never ended,
 * and one still open when the excerpt's last note begins, since it leads into music the excerpt leaves out.
 */
export function removeOddHairpins(measures: Element[]) {
  const last = measures.at(-1);
  for (const measure of measures)
    for (const start of hairpinStarts(measure)) {
      const end = hairpinEnd(start);
      const isOdd =
        hasSilentStaff(measure) ||
        end?.closest("measure") !== measure ||
        (measure === last && endsAfterLastOnset(measure, end));
      if (isOdd) for (const wedge of [start, end]) if (wedge) remove(wedge);
    }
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

function hairpinStarts(measure: Element): Element[] {
  return [
    ...measure.querySelectorAll(
      ':scope > direction > direction-type > wedge:is([type="crescendo"], [type="diminuendo"])',
    ),
  ];
}

/** The first end after a hairpin's start with the same number on the same staff, if the excerpt has one. */
function hairpinEnd(start: Element): Element | undefined {
  const number = start.getAttribute("number") ?? "1";
  const staff = staffOfWedge(start);
  const part = start.closest("part") ?? start.ownerDocument.documentElement;
  const wedges = [...part.querySelectorAll("wedge")];
  return wedges
    .slice(wedges.indexOf(start) + 1)
    .find(
      (wedge) =>
        wedge.getAttribute("type") === "stop" &&
        (wedge.getAttribute("number") ?? "1") === number &&
        staffOfWedge(wedge) === staff,
    );
}

function staffOfWedge(wedge: Element): number {
  return staffOf(wedge.closest("direction") as Element);
}

function hasSilentStaff(measure: Element): boolean {
  const notes = [...measure.querySelectorAll(":scope > note")];
  const staves = new Set(notes.map(staffOf));
  return [...staves].some(
    (staff) =>
      !notes.some(
        (note) =>
          staffOf(note) === staff && !note.querySelector(":scope > rest"),
      ),
  );
}

function endsAfterLastOnset(measure: Element, end: Element | undefined) {
  if (!end) return true;
  const endPosition =
    directionPositions(measure).get(end.closest("direction") as Element) ?? 0;
  return endPosition > lastOnset(measure);
}

/** When the measure's last note to begin begins, in divisions from the measure's start. */
function lastOnset(measure: Element): number {
  let position = 0;
  let latest = 0;
  for (const child of measure.children) {
    const isSounding =
      child.tagName === "note" && !child.querySelector(":scope > rest");
    if (isSounding && !child.querySelector(":scope > chord"))
      latest = Math.max(latest, position);
    position += timeAdvance(child);
  }
  return latest;
}

function remove(wedge: Element) {
  const direction = wedge.closest("direction") as Element;
  wedge.remove();
  removeIfNothingLeft(direction);
}
