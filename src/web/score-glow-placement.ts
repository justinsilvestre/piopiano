/** The heights of a staff's five lines, from the top. */
export type StaffLines = readonly number[];

/** Where on a staff a height lies: on a line or in a space, and, beyond the staff, whether a line is drawn above and below it. */
export type Placement = Readonly<{
  /** The height of the line or the middle of the space. */
  y: number;
  /** Half the distance between two lines. */
  step: number;
  isOnLine: boolean;
  /** Whether it lies above the staff, where no line is drawn above a space. */
  isOpenAbove: boolean;
  /** Whether it lies below the staff, where no line is drawn below a space. */
  isOpenBelow: boolean;
}>;

/** The line or space of a staff nearest a height. */
export function placementAt(lines: StaffLines, y: number): Placement {
  const top = lines[0] ?? 0;
  const bottom = lines[lines.length - 1] ?? top;
  const step = lines.length > 1 ? (bottom - top) / (lines.length - 1) / 2 : 5;
  const steps = Math.round((y - top) / step);
  const snapped = top + steps * step;
  return {
    y: snapped,
    step,
    isOnLine: steps % 2 === 0,
    isOpenAbove: snapped < top,
    isOpenBelow: snapped > bottom,
  };
}
