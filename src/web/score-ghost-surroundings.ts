import type { GraphicalMeasure, GraphicalNote } from "opensheetmusicdisplay";
import { safely } from "#web/safely.ts";
import type { DrawnNote } from "#web/score-drawn-note.ts";
import { beamBoxes } from "#web/score-ghost-share.ts";
import type { Extent } from "#web/score-scroll.ts";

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

/** The drawn groups of the chords the given notes belong to, each once, with the accidentals and other signs drawn beside them. */
export function chordGroups(notes: readonly GraphicalNote[]): Element[] {
  const groups = new Set<Element>();
  for (const note of notes as DrawnNote[]) {
    const group = safely(() => note.getVFNoteSVG?.());
    if (group?.isConnected) groups.add(group.closest(".vf-stavenote") ?? group);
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

/** The drawn parts of a note's chord that mark out where its step stands: heads and accidentals. */
const STEP_PART_SELECTOR = ".vf-notehead, .vf-modifiers > *";

/** The heads and accidentals of the given notes' chords, in pixels from the top left of `origin`. */
export function stepPartBoxes(
  notes: readonly GraphicalNote[],
  origin: DOMRect,
): Box[] {
  return chordGroups(notes)
    .flatMap((group) => [...group.querySelectorAll(STEP_PART_SELECTOR)])
    .map((element) => boxOf(element, origin))
    .filter((box) => box.width > 0);
}

/**
 * The heads and accidentals of the steps drawn just before and after a step in its `line` of music, in pixels from the top left of `origin`,
 * given those of the step itself as `own`.
 */
export function neighborPartBoxes(
  index: number,
  notesByIndex: ReadonlyMap<number, readonly GraphicalNote[]>,
  own: readonly Box[],
  drawing: Readonly<{ origin: DOMRect; line: Extent }>,
): { before: Box[]; after: Box[] } {
  const middle = (box: Box) => box.left + box.width / 2;
  const ownMiddle =
    own.reduce((sum, box) => sum + middle(box), 0) / Math.max(1, own.length);
  const near: Box[] = [];
  for (
    let step = index - NEIGHBOR_STEPS;
    step <= index + NEIGHBOR_STEPS;
    step++
  )
    if (step !== index)
      near.push(
        ...stepPartBoxes(notesByIndex.get(step) ?? [], drawing.origin).filter(
          (box) =>
            box.top >= drawing.line.top &&
            box.top + box.height <= drawing.line.bottom,
        ),
      );
  return {
    before: near.filter((box) => middle(box) < ownMiddle),
    after: near.filter((box) => middle(box) > ownMiddle),
  };
}

/**
 * The beams drawn in `root` across `span` within `line`, in pixels from the top left of `origin`,
 * each cut into slices `sliceWidth` pixels wide so that the space above and below a slanted beam stays free.
 */
export function beamBoxesNear(
  root: ParentNode,
  span: Readonly<{ left: number; right: number }>,
  drawing: Readonly<{ origin: DOMRect; line: Extent; sliceWidth: number }>,
): Box[] {
  return [...root.querySelectorAll<SVGPathElement>(".vf-beam path")]
    .filter((path) => {
      const box = boxOf(path, drawing.origin);
      return (
        box.left < span.right &&
        box.left + box.width > span.left &&
        box.top >= drawing.line.top &&
        box.top <= drawing.line.bottom
      );
    })
    .flatMap((path) =>
      beamBoxes(pathCorners(path, drawing.origin), drawing.sliceWidth),
    )
    .filter((box) => box.left < span.right && box.left + box.width > span.left);
}

/** The corners of a path drawn as a polygon, in pixels from the top left of `origin`. */
function pathCorners(
  path: SVGPathElement,
  origin: DOMRect,
): { x: number; y: number }[] {
  const matrix = path.getScreenCTM();
  const numbers = (path.getAttribute("d") ?? "")
    .match(/-?\d*\.?\d+(?:e-?\d+)?/g)
    ?.map(Number);
  if (!matrix || !numbers) return [];
  const corners: { x: number; y: number }[] = [];
  for (let at = 0; at + 1 < numbers.length; at += 2) {
    const point = new DOMPoint(numbers[at], numbers[at + 1]).matrixTransform(
      matrix,
    );
    corners.push({ x: point.x - origin.left, y: point.y - origin.top });
  }
  return corners;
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
