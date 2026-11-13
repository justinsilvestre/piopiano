import { timeAdvance } from "#web/excerpt-pickup.ts";
import type { Placed } from "#web/excerpt-top-voice.ts";

const PLACED_IN_TIME = new Set([
  "note",
  "direction",
  "attributes",
  "harmony",
  "figured-bass",
]);

/** Written rest values by their length in quarter notes, longest first. */
const REST_TYPES: [string, number][] = [
  ["whole", 4],
  ["half", 2],
  ["quarter", 1],
  ["eighth", 0.5],
  ["16th", 0.25],
  ["32nd", 0.125],
];

/**
 * Rewrites a measure's upper staff as the kept notes alone, in one voice, with the staff's own rests or new ones in the gaps between them.
 * The other elements keep their order and places in time; the moves back and forth in time are written again to match.
 */
export function rebuildLine(
  measure: Element,
  upper: Placed[],
  kept: Set<Element>,
  length: number,
) {
  const children = placedChildren(measure);
  const firstNote = children.findIndex(
    (each) => each.element.tagName === "note",
  );
  const removed = new Set(upper.map((each) => each.element));
  const others = children.filter(
    (each) =>
      !removed.has(each.element) &&
      !["backup", "forward"].includes(each.element.tagName),
  );
  const leading = others.filter((each) => children.indexOf(each) < firstNote);
  const trailing = others.filter((each) => children.indexOf(each) >= firstNote);
  detachFromRemovedChords(children, removed);
  const line = lineOf(measure, upper, kept, length);
  const lowerVoice = lowerStaffVoice(children, removed, kept);
  for (const child of children) child.element.remove();
  writeInTime(measure, [...leading, ...line, ...trailing]);
  if (lowerVoice && !hasLowerStaffNote(measure))
    restOnLowerStaff(measure, lowerVoice, length);
}

/**
 * The voice of the lower staff that the measure had, when it may be left with nothing on that staff:
 * a voice written on it, or one of its voices whose notes crossed to the upper staff and were removed.
 */
function lowerStaffVoice(
  children: Placed[],
  removed: Set<Element>,
  kept: Set<Element>,
): string | null {
  for (const { element } of children) {
    if (element.tagName !== "note") continue;
    const voice = element.querySelector(":scope > voice")?.textContent ?? "";
    const isLower =
      element.querySelector(":scope > staff")?.textContent === "2";
    const isCrossed =
      removed.has(element) && !kept.has(element) && Number(voice) >= 5;
    if (isLower || isCrossed) return voice;
  }
  return null;
}

function hasLowerStaffNote(measure: Element): boolean {
  return [...measure.querySelectorAll(":scope > note > staff")].some(
    (staff) => staff.textContent === "2",
  );
}

/** Fills an empty lower staff with a rest for the whole measure, so that it does not stand blank. */
function restOnLowerStaff(measure: Element, voice: string, length: number) {
  const position = [...measure.children].reduce(
    (sum, child) => sum + timeAdvance(child),
    0,
  );
  if (position > 0) measure.append(moveElement(measure, -position));
  const rest = restElement(measure, length, false);
  rest.querySelector(":scope > rest")?.setAttribute("measure", "yes");
  rest.querySelector(":scope > voice")?.replaceChildren(voice);
  rest.innerHTML += "<staff>2</staff>";
  measure.append(rest);
}

/** Makes a chord tone on another staff whose chord began with a removed note begin a chord of its own. */
function detachFromRemovedChords(children: Placed[], removed: Set<Element>) {
  let previousNote: Element | undefined;
  for (const { element } of children) {
    if (element.tagName !== "note") continue;
    const chord = element.querySelector(":scope > chord");
    if (
      chord &&
      previousNote &&
      removed.has(previousNote) &&
      !removed.has(element)
    )
      chord.remove();
    else previousNote = element;
  }
}

function lineOf(
  measure: Element,
  upper: Placed[],
  kept: Set<Element>,
  length: number,
): Placed[] {
  const notes = upper
    .filter((each) => kept.has(each.element))
    .sort((a, b) => a.start - b.start);
  const rests = upper.filter((each) =>
    each.element.querySelector(":scope > rest"),
  );
  const hasStaff = upper.some((each) =>
    each.element.querySelector(":scope > staff"),
  );
  const line: Placed[] = [];
  let position = 0;
  for (const note of notes) {
    line.push(...gapRests(measure, rests, position, note.start, hasStaff));
    asSingleVoice(note.element);
    line.push(note);
    position = note.start + durationOf(note.element);
  }
  if (notes.length === 0)
    return [wholeMeasureRest(measure, rests, length, hasStaff)];
  return [...line, ...gapRests(measure, rests, position, length, hasStaff)];
}

/** Rests from `from` to `to`, taking the staff's own rests that begin at the right place and fit, and writing new ones otherwise. */
function gapRests(
  measure: Element,
  rests: Placed[],
  from: number,
  to: number,
  hasStaff: boolean,
): Placed[] {
  const filled: Placed[] = [];
  let position = from;
  while (position < to) {
    const own = rests.find(
      (each) =>
        each.start === position &&
        position + durationOf(each.element) <= to &&
        !filled.some((other) => other.element === each.element),
    );
    const rest = own ?? newRest(measure, to - position, hasStaff, position);
    if (!rest) break;
    if (own) asSingleVoice(own.element);
    filled.push(rest);
    position += durationOf(rest.element);
  }
  return filled;
}

function wholeMeasureRest(
  measure: Element,
  rests: Placed[],
  length: number,
  hasStaff: boolean,
): Placed {
  const own = rests.find(
    (each) => each.start === 0 && durationOf(each.element) === length,
  );
  if (own) {
    asSingleVoice(own.element);
    return own;
  }
  const rest = restElement(measure, length, hasStaff);
  rest.querySelector(":scope > rest")?.setAttribute("measure", "yes");
  return { element: rest, start: 0 };
}

/** The longest plain rest that fits in `room`, or nothing when even a thirty-second rest is too long. */
function newRest(
  measure: Element,
  room: number,
  hasStaff: boolean,
  start: number,
): Placed | null {
  const divisions = divisionsOf(measure);
  const fitting = REST_TYPES.find(
    ([, quarters]) => quarters * divisions <= room,
  );
  if (!fitting) return null;
  const [type, quarters] = fitting;
  const element = restElement(
    measure,
    Math.round(quarters * divisions),
    hasStaff,
  );
  element.querySelector(":scope > duration")?.after(typeElement(measure, type));
  return { element, start };
}

function restElement(
  measure: Element,
  duration: number,
  hasStaff: boolean,
): Element {
  const rest = measure.ownerDocument.createElement("note");
  const staff = hasStaff ? "<staff>1</staff>" : "";
  rest.innerHTML = `<rest/><duration>${duration}</duration><voice>1</voice>${staff}`;
  return rest;
}

function typeElement(measure: Element, type: string): Element {
  const element = measure.ownerDocument.createElement("type");
  element.textContent = type;
  return element;
}

/** Writes a kept note or rest in the first voice, with no forced stem, and shows a rest that was hidden behind another voice. */
function asSingleVoice(note: Element) {
  note.querySelector(":scope > chord")?.remove();
  if (note.querySelector(":scope > rest")) note.removeAttribute("print-object");
  const voice = note.querySelector(":scope > voice");
  if (voice) voice.textContent = "1";
  const stem = note.querySelector(":scope > stem");
  if (stem && stem.textContent !== "none") stem.remove();
}

/** Appends the elements so that each that is placed in time lands where it starts, a chord tone with the note before it. */
function writeInTime(measure: Element, placed: Placed[]) {
  let written = 0;
  for (const { element, start } of placed) {
    const isChordTone = element.querySelector(":scope > chord") !== null;
    if (
      PLACED_IN_TIME.has(element.tagName) &&
      !isChordTone &&
      start !== written
    )
      measure.append(moveElement(measure, start - written));
    measure.append(element);
    if (PLACED_IN_TIME.has(element.tagName) && !isChordTone)
      written = start + timeAdvance(element);
  }
}

function placedChildren(measure: Element): Placed[] {
  const placed: Placed[] = [];
  let position = 0;
  let lastStart = 0;
  for (const element of measure.children) {
    const isChordTone = element.querySelector(":scope > chord") !== null;
    const isNote = element.tagName === "note";
    placed.push({
      element,
      start: isNote && isChordTone ? lastStart : position,
    });
    if (isNote && !isChordTone) lastStart = position;
    position += timeAdvance(element);
  }
  return placed;
}

function moveElement(measure: Element, distance: number): Element {
  const move = measure.ownerDocument.createElement(
    distance > 0 ? "forward" : "backup",
  );
  move.innerHTML = `<duration>${Math.abs(distance)}</duration>`;
  return move;
}

function durationOf(note: Element): number {
  return Number(note.querySelector(":scope > duration")?.textContent ?? 0);
}

function divisionsOf(measure: Element): number {
  let element: Element | null = measure;
  while (element) {
    const divisions = Number(
      element.querySelector(":scope > attributes > divisions")?.textContent,
    );
    if (divisions > 0) return divisions;
    element = element.previousElementSibling;
  }
  return 1;
}
