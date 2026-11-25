/** Measures shared by the rows under the score, in pixels. */

/** How far a bar starts to the left of the note it begins on, and the gap it leaves before the next bar. */
export const LEAD_IN = 9;
export const GAP = 3;
/** The height of each row of bars, and the room left above and below a row's bars. */
export const ROW_HEIGHT = 18;
export const LANE_PADDING = 1;
/** A bar narrower than this has no room for the mark of what changed beside its label, and lets its label run on into free room to its right. */
export const NARROW_BELOW = 64;
/** A bar narrower than this, such as one under a single short note, has no room for padding either. */
export const TIGHT_BELOW = 34;
/** The room a wide bar's padding and border take beside its label, and the room the mark of what changed takes before it. */
const BAR_INSET = 10;
const CHANGE_MARK_WIDTH = 12;
/** The room a narrow bar's padding and border take beside its label, and how much less than the free room a label running on may take. */
const NARROW_BAR_INSET = 8;
const RUN_ON_INSET = 6;
/** How wide a narrow bar's smaller lettering is, next to a wide bar's. */
const NARROW_LETTERING_SHARE = 0.92;

/**
 * The room a bar's label has, in the lettering of a wide bar, given the bar's width, the room free to its right in its row,
 * measured from the bar's left edge, and whether the bar is marked as changed.
 * A narrow bar's label may run on into the free room, and a tight bar's, centered, may reach past its edges into half the gap on each side.
 */
export function labelRoomOf(
  width: number,
  room: number,
  isChanged = false,
): number {
  if (width >= NARROW_BELOW)
    return width - BAR_INSET - (isChanged ? CHANGE_MARK_WIDTH : 0);
  return narrowLabelRoomOf(width, room) / NARROW_LETTERING_SHARE;
}

/** The room the label of a bar drawn in one lettering at any width has, given the bar's width. */
export function plainLabelRoomOf(width: number): number {
  return width - BAR_INSET;
}

function narrowLabelRoomOf(width: number, room: number): number {
  if (room > width) return room - RUN_ON_INSET;
  return width < TIGHT_BELOW ? width + GAP : width - NARROW_BAR_INSET;
}
