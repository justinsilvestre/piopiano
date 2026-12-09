import type { GraphicalMeasure, GraphicalNote } from "opensheetmusicdisplay";
import { chordGroups } from "#web/score-ghost-surroundings.ts";

/** A vertical extent in OSMD units. */
type Extent = { top: number; bottom: number };

/** How far above the top staff and below the bottom staff the measure boxes reach at least, in OSMD units. */
const STAFF_PADDING_UNITS = 2;
/** How far the measure boxes reach beyond the notes and measure numbers drawn outside the staves, in OSMD units. */
const DRAWN_PADDING_UNITS = 0.6;
/** How far the measure boxes reach above the brackets of first and second endings, in OSMD units, so that their edge stays clear of the bracket's line. */
const BRACKET_PADDING_UNITS = 1.2;
/** How far above its staff an ending's bracket reaches at most, in OSMD units, to tell it from what is drawn on the staff. */
const BRACKET_REACH_UNITS = 8;

/**
 * The vertical extent of each line of music, in OSMD units: from above its top staff to below its bottom staff,
 * reaching further to take in its measure numbers, the brackets of first and second endings drawn in `root`,
 * and the drawn notes, stems, and accidentals of `notes` that lie beyond the staves.
 * Notes and brackets are measured where they are drawn, against `origin`, given the pixels per unit.
 */
export function extentsBySystem(
  measures: readonly GraphicalMeasure[],
  staffHeight: number,
  notes: Iterable<readonly GraphicalNote[]>,
  drawing: Readonly<{ root: ParentNode; origin: DOMRect; scale: number }>,
): Map<unknown, Extent> {
  const extents = new Map<unknown, Extent>();
  const widen = (system: unknown, top: number, bottom: number) => {
    const known = extents.get(system);
    extents.set(system, {
      top: Math.min(known?.top ?? top, top),
      bottom: Math.max(known?.bottom ?? bottom, bottom),
    });
  };
  for (const measure of measures) {
    const staffTop = measure.PositionAndShape.AbsolutePosition.y;
    widen(
      measure.ParentMusicSystem,
      staffTop - STAFF_PADDING_UNITS,
      staffTop + staffHeight + STAFF_PADDING_UNITS,
    );
  }
  for (const system of new Set(measures.map((each) => each.ParentMusicSystem)))
    for (const label of system.MeasureNumberLabels ?? []) {
      const shape = label.PositionAndShape;
      widen(
        system,
        shape.AbsolutePosition.y + shape.BorderTop - DRAWN_PADDING_UNITS,
        shape.AbsolutePosition.y + shape.BorderBottom,
      );
    }
  for (const measure of measures) {
    const top = endingBracketTop(measure, drawing);
    if (top !== undefined)
      widen(measure.ParentMusicSystem, top - BRACKET_PADDING_UNITS, top);
  }
  for (const stepNotes of notes)
    for (const note of stepNotes) {
      const system =
        note.parentVoiceEntry?.parentStaffEntry?.parentMeasure
          ?.ParentMusicSystem;
      if (!system || !extents.has(system)) continue;
      for (const group of chordGroups([note])) {
        const rect = group.getBoundingClientRect();
        if (rect.height === 0) continue;
        widen(
          system,
          (rect.top - drawing.origin.top) / drawing.scale - DRAWN_PADDING_UNITS,
          (rect.bottom - drawing.origin.top) / drawing.scale +
            DRAWN_PADDING_UNITS,
        );
      }
    }
  return extents;
}

/**
 * The top of the bracket and number of a first or second ending drawn over a measure, in OSMD units, or `undefined` when there is none.
 * The renderer draws them as lines and text in the measure's own group, which is named by its measure number, above its staff.
 */
function endingBracketTop(
  measure: GraphicalMeasure,
  {
    root,
    origin,
    scale,
  }: Readonly<{ root: ParentNode; origin: DOMRect; scale: number }>,
): number | undefined {
  const staffTop = measure.PositionAndShape.AbsolutePosition.y;
  const number = measure.parentSourceMeasure?.MeasureNumber;
  if (number === undefined) return undefined;
  const tops = [
    ...root.querySelectorAll(
      `.vf-measure[id="${number}"] > rect, .vf-measure[id="${number}"] > text`,
    ),
  ].flatMap((element) => {
    const rect = element.getBoundingClientRect();
    const top = (rect.top - origin.top) / scale;
    const bottom = (rect.bottom - origin.top) / scale;
    return rect.height > 0 &&
      bottom <= staffTop &&
      top >= staffTop - BRACKET_REACH_UNITS
      ? [top]
      : [];
  });
  return tops.length === 0 ? undefined : Math.min(...tops);
}
