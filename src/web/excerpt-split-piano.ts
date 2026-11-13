import { useCommonDivisions } from "#web/excerpt-divisions.ts";
import { timeAdvance } from "#web/excerpt-pickup.ts";
import { type InstrumentStaves, isSplitPiano } from "#web/piano-staves.ts";

/** Numbers the lower part's voices after the upper part's, following the convention of voices 5 to 8 for a piano's second staff. */
const LOWER_VOICE_OFFSET = 4;
const TIMED_ELEMENTS = new Set(["note", "backup", "forward"]);
const DROPPED_FROM_LOWER = new Set(["barline", "print"]);
const DROPPED_FROM_LOWER_ATTRIBUTES = ["divisions", "key", "time", "staves"];

/** Child elements that follow `<voice>`, `<staff>`, or a second staff's `<clef>`, by the order MusicXML prescribes. */
const AFTER_VOICE =
  "type, dot, accidental, time-modification, stem, notehead, notehead-text, staff, beam, notations, lyric, play, listen, sound";
const AFTER_STAFF = "beam, notations, lyric, play, listen, sound";
const AFTER_CLEF =
  "staff-details, transpose, for-part, directive, measure-style";

/**
 * Merges a piano written as two single-staff parts with the same name into the first part, as its two staves:
 * the second part's measures are written after a move back in time, on staff 2 and in voices of their own.
 * Leaves any other score alone.
 */
export function mergeSplitPiano(root: Element) {
  const [upper, lower] = root.querySelectorAll(":scope > part");
  if (!upper || !lower) return;
  if (!isSplitPiano(instrumentOf(root, upper), instrumentOf(root, lower)))
    return;
  useCommonDivisions([upper, lower]);
  const lowerMeasures = measuresOf(lower);
  measuresOf(upper).forEach((measure, index) => {
    const lowerMeasure = lowerMeasures[index];
    if (lowerMeasure) appendLowerStaff(measure, lowerMeasure);
  });
  const firstAttributes = leadingAttributes(measuresOf(upper)[0]);
  if (firstAttributes)
    insertInOrder(
      firstAttributes,
      textElement(root, "staves", "2"),
      "part-symbol, instruments, clef",
    );
  root
    .querySelector(
      `:scope > part-list > score-part[id="${lower.getAttribute("id")}"]`,
    )
    ?.remove();
  lower.remove();
}

function instrumentOf(root: Element, part: Element): InstrumentStaves {
  const entry = root.querySelector(
    `:scope > part-list > score-part[id="${part.getAttribute("id")}"]`,
  );
  const name = entry?.querySelector(":scope > part-name")?.textContent ?? "";
  const staves = Number(part.querySelector("staves")?.textContent ?? 1);
  return {
    name: name.trim(),
    staffIds: Array.from({ length: staves }, (_, index) => index + 1),
  };
}

function measuresOf(part: Element): Element[] {
  return [...part.querySelectorAll(":scope > measure")];
}

function appendLowerStaff(measure: Element, lowerMeasure: Element) {
  const end = [...measure.children].reduce(
    (position, child) => position + timeAdvance(child),
    0,
  );
  const leading = leadingAttributes(lowerMeasure);
  if (leading) {
    const target =
      leadingAttributes(measure) ??
      measure.insertBefore(
        measure.ownerDocument.createElement("attributes"),
        measure.firstChild,
      );
    for (const clef of numberSecondStaff(leading))
      insertInOrder(target, clef, AFTER_CLEF);
    leading.remove();
  }
  if (end > 0)
    measure.append(
      textElement(measure, "backup", `<duration>${end}</duration>`),
    );
  for (const child of [...lowerMeasure.children]) {
    if (DROPPED_FROM_LOWER.has(child.tagName)) continue;
    if (child.tagName === "attributes") numberSecondStaff(child);
    else moveToSecondStaff(child);
    if (child.children.length > 0) measure.append(child);
  }
  for (const barline of measure.querySelectorAll(
    ':scope > barline[location="right"]',
  ))
    measure.append(barline);
}

/** The `<attributes>` element before a measure's first note, if there is one. */
function leadingAttributes(measure: Element | undefined): Element | undefined {
  for (const child of measure?.children ?? []) {
    if (TIMED_ELEMENTS.has(child.tagName)) return undefined;
    if (child.tagName === "attributes") return child;
  }
  return undefined;
}

/** Drops what the upper staff already states and numbers the clefs and staff details 2, returning them. */
function numberSecondStaff(attributes: Element): Element[] {
  for (const name of DROPPED_FROM_LOWER_ATTRIBUTES)
    attributes.querySelector(`:scope > ${name}`)?.remove();
  const numbered = [
    ...attributes.querySelectorAll(":scope > clef, :scope > staff-details"),
  ];
  for (const element of numbered) element.setAttribute("number", "2");
  return numbered;
}

function moveToSecondStaff(element: Element) {
  if (element.tagName !== "note" && element.tagName !== "direction") return;
  const voice = element.querySelector(":scope > voice");
  const voiceNumber = Number(voice?.textContent ?? 1) + LOWER_VOICE_OFFSET;
  voice?.remove();
  insertInOrder(
    element,
    textElement(element, "voice", String(voiceNumber)),
    element.tagName === "note" ? AFTER_VOICE : "staff, sound, listen",
  );
  element.querySelector(":scope > staff")?.remove();
  insertInOrder(element, textElement(element, "staff", "2"), AFTER_STAFF);
}

/** Inserts a child before the first of the children matching `followers`, or at the end when there is none. */
function insertInOrder(parent: Element, child: Element, followers: string) {
  const follower = [...parent.children].find((each) => each.matches(followers));
  parent.insertBefore(child, follower ?? null);
}

function textElement(near: Element, name: string, content: string): Element {
  const element = near.ownerDocument.createElement(name);
  element.innerHTML = content;
  return element;
}
