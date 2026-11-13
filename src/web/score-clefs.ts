import {
  ClefInstruction,
  type MusicSheet,
  type SourceStaffEntry,
} from "opensheetmusicdisplay";
import { type Clef, clefOf } from "#web/score-notation.ts";

export type Clefs = { upper: Clef; lower: Clef };
/** Which of the piano's staves a staff of the sheet is, if either. */
export type StaffRole = (staffIndex: number) => keyof Clefs | null;
/** The clefs in effect from a position in the score, in whole notes from its start, until the next change. */
type ClefsFrom = { timestamp: number; clefs: Clefs };

const USUAL_CLEFS: Clefs = { upper: "treble", lower: "bass" };
/** How far apart two positions in whole notes may be and still count as the same. */
const TOLERANCE = 1e-6;

/**
 * Lists the clefs on the piano's staves from the start of the score and after each change, in written order.
 * A clef that begins a measure counts from that measure's start,
 * even though the sheet keeps it at the end of the measure before, where it is printed as a courtesy clef.
 */
export function clefTimeline(
  sheet: MusicSheet,
  roleOf: StaffRole,
): ClefsFrom[] {
  const timeline: ClefsFrom[] = [{ timestamp: -Infinity, clefs: USUAL_CLEFS }];
  const apply = (entries: (SourceStaffEntry | undefined)[], at: number) =>
    entries.forEach((entry, staffIndex) => {
      const clef = entry?.Instructions.find(
        (instruction) => instruction instanceof ClefInstruction,
      );
      const role = roleOf(staffIndex);
      if (!clef || !role) return;
      const clefs = { ...(timeline.at(-1)?.clefs ?? USUAL_CLEFS) };
      clefs[role] = clefOf(clef as ClefInstruction);
      timeline.push({ timestamp: at, clefs });
    });
  for (const measure of sheet.SourceMeasures) {
    const start = measure.AbsoluteTimestamp.RealValue;
    apply(measure.FirstInstructionsStaffEntries, start);
    for (const container of measure.VerticalSourceStaffEntryContainers)
      apply(container.StaffEntries, start + container.Timestamp.RealValue);
    apply(
      measure.LastInstructionsStaffEntries,
      start + measure.Duration.RealValue,
    );
  }
  return timeline;
}

/** The clefs in effect at a position in the score, in whole notes from its start. */
export function clefsAt(timeline: ClefsFrom[], timestamp: number): Clefs {
  let clefs = USUAL_CLEFS;
  for (const each of timeline)
    if (each.timestamp <= timestamp + TOLERANCE) clefs = each.clefs;
  return clefs;
}
