import type { GraphicalMeasure, GraphicalNote } from "opensheetmusicdisplay";
import { safely } from "#web/safely.ts";
import type { DrawnNote } from "#web/score-drawn-note.ts";

/** A box in pixels from the top left of the score sheet. */
export type Box = { left: number; top: number; width: number; height: number };

/** How many steps on either side of a step are looked at for notes its ghosts must not cover. */
const NEIGHBOR_STEPS = 4;

/** The width given to a stem, in pixels, since a thin line is measured with no width at all. */
const STEM_WIDTH = 1.5;

/** The drawn parts of a note's chord that ghosts must keep clear of: heads, stem, flag, accidentals and dots. */
const PART_SELECTOR = ".vf-notehead, .vf-stem, .vf-flag, .vf-modifiers > *";

/** Where an element is drawn, in pixels from the top left of `origin`. */
export function boxOf(element: Element, origin: DOMRect): Box {
  const rect = element.getBoundingClientRect();
  return {
    left: rect.left - origin.left,
    top: rect.top - origin.top,
    width: rect.width,
    height: rect.height,
  };
}

/** The drawn groups of the chords the given notes belong to, each once. */
export function chordGroups(notes: readonly GraphicalNote[]): Element[] {
  const groups = new Set<Element>();
  for (const note of notes as DrawnNote[]) {
    const group = safely(() => note.getVFNoteSVG?.());
    if (group?.isConnected) groups.add(group);
  }
  return [...groups];
}

/**
 * Everything drawn near a step that its ghosts must not cover, in pixels from the top left of `origin`:
 * the accidentals before the step's own heads, the step's rests, and the parts of the notes of the steps on either side.
 */
export function obstaclesNear(
  index: number,
  notesByIndex: ReadonlyMap<number, readonly GraphicalNote[]>,
  origin: DOMRect,
): Box[] {
  const ownNotes = notesByIndex.get(index) ?? [];
  const own = [
    ...chordGroups(ownNotes).flatMap((group) => [
      ...group.querySelectorAll(".vf-modifiers > *"),
    ]),
    ...chordGroups(ownNotes.filter((note) => note.sourceNote.isRest())).flatMap(
      (group) => [...group.querySelectorAll(PART_SELECTOR)],
    ),
  ];
  const others: Element[] = [];
  for (
    let step = index - NEIGHBOR_STEPS;
    step <= index + NEIGHBOR_STEPS;
    step++
  )
    if (step !== index)
      for (const group of chordGroups(notesByIndex.get(step) ?? []))
        others.push(...group.querySelectorAll(PART_SELECTOR));
  return [...own, ...others]
    .map((element) => boxOf(element, origin))
    .filter((box) => box.height > 0)
    .map((box) => ({ ...box, width: Math.max(box.width, STEM_WIDTH) }));
}

/**
 * The room a step's ghosts have sideways, in pixels from the left of the score sheet:
 * between the heads of the steps drawn just before and after it in its line of music, given as `line`, and within its measure.
 */
export function columnOf(
  heads: readonly Box[],
  neighborHeads: readonly Box[],
  measure: Readonly<{ left: number; right: number }>,
  line: Readonly<{ top: number; bottom: number }>,
): { left: number; right: number } {
  const headsLeft = Math.min(...heads.map((head) => head.left));
  const headsRight = Math.max(...heads.map((head) => head.left + head.width));
  const onLine = neighborHeads.filter(
    (head) => head.top >= line.top && head.top <= line.bottom,
  );
  const lefts = onLine
    .filter((head) => head.left + head.width <= headsLeft)
    .map((head) => head.left + head.width);
  const rights = onLine
    .filter((head) => head.left >= headsRight)
    .map((head) => head.left);
  return {
    left: Math.max(measure.left, ...lefts),
    right: Math.min(measure.right, ...rights),
  };
}

/** The drawn signs that may open a measure: clefs, key signatures, and time signatures. */
const SIGN_SELECTOR = ".vf-clef, .vf-keysignature, .vf-timesignature";

/**
 * Where a measure of one staff is drawn, in pixels from the top left of `origin`, given the pixels per layout unit:
 * the staff's top line, the measure's left and right edges, and where any clef, key, or time signature drawn at its start in `root` ends.
 */
export function measurePlaceOf(
  measure: GraphicalMeasure,
  scale: number,
  drawing: Readonly<{ root: ParentNode; origin: DOMRect }>,
): { staffTop: number; left: number; right: number; signsEnd: number } {
  const position = measure.PositionAndShape.AbsolutePosition;
  const left = position.x * scale;
  const right = (position.x + measure.PositionAndShape.Size.width) * scale;
  const number = measure.parentSourceMeasure?.MeasureNumber;
  const signRights = [
    ...drawing.root.querySelectorAll(`.vf-measure[id="${number}"]`),
  ]
    .flatMap((group) => [...group.querySelectorAll(SIGN_SELECTOR)])
    .map((sign) => boxOf(sign, drawing.origin))
    .filter((box) => box.width > 0 && box.left >= left && box.left < right)
    .map((box) => box.left + box.width);
  return {
    staffTop: position.y * scale,
    left,
    right,
    signsEnd: Math.max(left, ...signRights),
  };
}

/** The measure a note is drawn in, or, given the position of another staff among all the sheet's staves, the same measure on that staff. */
export function graphicalMeasureOf(
  note: GraphicalNote,
  staffIndex?: number,
): GraphicalMeasure | undefined {
  const measure = note.parentVoiceEntry.parentStaffEntry.parentMeasure;
  return staffIndex === undefined
    ? measure
    : measure.parentSourceMeasure.VerticalMeasureList[staffIndex];
}
