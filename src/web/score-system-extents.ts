import type { GraphicalMeasure, GraphicalNote } from "opensheetmusicdisplay";
import { chordGroups } from "#web/score-ghost-surroundings.ts";

/** A vertical extent in OSMD units. */
type Extent = { top: number; bottom: number };

/** How far above the top staff and below the bottom staff the measure boxes reach at least, in OSMD units. */
const STAFF_PADDING_UNITS = 2;
/** How far the measure boxes reach beyond the notes and measure numbers drawn outside the staves, in OSMD units. */
const DRAWN_PADDING_UNITS = 0.6;

/**
 * The vertical extent of each line of music, in OSMD units: from above its top staff to below its bottom staff,
 * reaching further to take in its measure numbers and the drawn notes, stems, and accidentals of `notes` that lie beyond the staves.
 * Notes are measured where they are drawn, against `origin`, given the pixels per unit.
 */
export function extentsBySystem(
  measures: readonly GraphicalMeasure[],
  staffHeight: number,
  notes: Iterable<readonly GraphicalNote[]>,
  drawing: Readonly<{ origin: DOMRect; scale: number }>,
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
