/**
 * The changes an expert's Roman numeral can carry in brackets, as the When in Rome corpus writes them:
 * `[no3]` leaves a member of the chord out, and `[add4]` adds a note at an interval above the root, raised by `#` or lowered by `b`.
 */
import { labelWidthOf } from "#state/page/harmonicAnalysisTimeline.ts";

/** The numeral with its changes left out, such as "V7/vi" for "V7[no3][add4]/vi". */
export function numeralWithoutChanges(numeral: string): string {
  return numeral.replace(CHANGE, "");
}

/** The numeral's changes in words, such as "V7 without its third, with a fourth above its root", or nothing if it has none. */
export function changesInWords(numeral: string): string | undefined {
  const changes = [...numeral.matchAll(CHANGE)];
  if (changes.length === 0) return undefined;
  const missing = changes.flatMap(([, kind, , size]) =>
    kind === "no" ? [intervalName(size)] : [],
  );
  const added = changes.flatMap(([, kind, accidental, size]) =>
    kind === "add" ? [addedName(accidental, size)] : [],
  );
  const without =
    missing.length > 0 ? ` without its ${missing.join(" or ")}` : "";
  const separator = without === "" ? " " : ", ";
  const adding =
    added.length > 0 ? `${separator}with ${listOf(added)} above its root` : "";
  return `${numeralWithoutChanges(numeral)}${without}${adding}`;
}

const CHANGE = /\[(no|add)(#|b)?(\d+)\]/g;

const INTERVALS: Readonly<Record<string, string>> = {
  "1": "root",
  "2": "second",
  "3": "third",
  "4": "fourth",
  "5": "fifth",
  "6": "sixth",
  "7": "seventh",
  "8": "octave",
  "9": "ninth",
};

function intervalName(size: string | undefined): string {
  return INTERVALS[size ?? ""] ?? size ?? "";
}

function addedName(
  accidental: string | undefined,
  size: string | undefined,
): string {
  const alteration =
    accidental === "#" ? "raised " : accidental === "b" ? "lowered " : "";
  return `a ${alteration}${intervalName(size)}`;
}

function listOf(names: readonly string[]): string {
  return names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/**
 * The label to draw on an expert's bar, given the room for it in pixels: the whole label, or else the numeral without its changes,
 * marked as shortened, or else none.
 */
export function expertLabelFor(label: string, room: number): string {
  const short = numeralWithoutChanges(label);
  const forms = short === label ? [label] : [label, `${short}…`];
  return forms.find((form) => labelWidthOf(form) <= room) ?? "";
}
