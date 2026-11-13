import type { Hand } from "#state/score/hand.ts";
import { timeAdvance } from "#web/excerpt-pickup.ts";
import { readPitch, staffOf, writePitch } from "#web/excerpt-pitch.ts";

const STAFF_BY_HAND = { RightHand: 1, LeftHand: 2 } satisfies Record<
  Hand,
  number
>;
const PLACED_IN_TIME = new Set(["note", "direction", "attributes", "harmony"]);

/** Moves every pitch on one hand's staff by whole octaves, up when `octaves` is positive. */
export function shiftOctaves(measures: Element[], hand: Hand, octaves: number) {
  for (const measure of measures)
    for (const note of measure.querySelectorAll(":scope > note")) {
      const pitch = readPitch(note);
      if (pitch && staffOf(note) === STAFF_BY_HAND[hand])
        writePitch(note, { ...pitch, octave: pitch.octave + octaves });
    }
}

/**
 * Removes the other hand's staff: its notes and directions, its clef, and the moves back and forth in time that interleaved the two staves.
 * What remains is written on a single staff numbered 1.
 */
export function keepOneHand(measures: Element[], hand: Hand) {
  const staff = STAFF_BY_HAND[hand];
  for (const measure of measures) {
    keepStaffTiming(measure, staff);
    for (const attributes of measure.querySelectorAll(":scope > attributes"))
      keepStaffAttributes(attributes, staff);
    for (const number of measure.querySelectorAll("staff"))
      number.textContent = "1";
  }
}

/**
 * Removes the elements on other staves and every `<backup>` and `<forward>`,
 * then puts back only the moves in time that the remaining elements need to keep their places.
 */
function keepStaffTiming(measure: Element, staff: number) {
  let position = 0;
  let written = 0;
  for (const child of [...measure.children]) {
    const advance = timeAdvance(child);
    const isMove = child.tagName === "backup" || child.tagName === "forward";
    const isOnStaff =
      child.tagName === "note" || child.querySelector(":scope > staff");
    const isOtherStaff =
      child.tagName !== "attributes" && isOnStaff && staffOf(child) !== staff;
    if (isMove || isOtherStaff) child.remove();
    else if (PLACED_IN_TIME.has(child.tagName)) {
      if (written !== position)
        child.before(moveElement(measure, position - written));
      written = position + advance;
    }
    position += advance;
  }
}

function moveElement(measure: Element, distance: number): Element {
  const move = measure.ownerDocument.createElement(
    distance > 0 ? "forward" : "backup",
  );
  move.innerHTML = `<duration>${Math.abs(distance)}</duration>`;
  return move;
}

function keepStaffAttributes(attributes: Element, staff: number) {
  attributes.querySelector(":scope > staves")?.replaceChildren("1");
  attributes.querySelector(":scope > part-symbol")?.remove();
  const numbered = attributes.querySelectorAll(
    ":scope > clef, :scope > staff-details",
  );
  for (const element of numbered) {
    const number = Number(element.getAttribute("number") ?? 1);
    if (number === staff) element.removeAttribute("number");
    else element.remove();
  }
}
