/** A vertical extent on the page, in viewport pixels. */
export type Extent = Readonly<{ top: number; bottom: number }>;

/** How much space to leave above the cursor's line when scrolling it to the top, in pixels. */
const GAP_PIXELS = 8;
/** Distances this small are left alone, so that the view does not twitch. */
const IGNORED_PIXELS = 4;

/**
 * How far to scroll the window to bring the cursor's line to the top of the visible area, or zero when it may stay.
 * The view stays put while every line in `shown` lies in the visible area: the cursor's line and, while playing, the line after it.
 */
export function scrollDistance(shown: readonly Extent[], visible: Extent) {
  const [current] = shown;
  if (current === undefined || shown.every((line) => fits(line, visible)))
    return 0;
  const distance = current.top - GAP_PIXELS - visible.top;
  return Math.abs(distance) > IGNORED_PIXELS ? distance : 0;
}

function fits(line: Extent, visible: Extent): boolean {
  return line.top >= visible.top && line.bottom <= visible.bottom;
}

/** The cursor's horizontal extent, in viewport pixels. */
type CursorExtent = Readonly<{ left: number; right: number }>;
/**
 * The visible part of a single line: its left edge and width in viewport pixels, how much of its left edge something else covers,
 * how far it is scrolled, and the width it can be scrolled over.
 */
type SidewaysView = Readonly<{
  left: number;
  width: number;
  inset: number;
  scrollLeft: number;
  scrollWidth: number;
}>;

/**
 * Where the cursor may lie without the line being scrolled, as shares of the view's uncovered width from its uncovered left edge,
 * and where scrolling brings it: far enough across that the music just heard stays in view before it.
 */
const COMFORT_FROM_SHARE = 0.25;
const COMFORT_TO_SHARE = 0.88;
const SCROLLED_TO_SHARE = 0.45;

/**
 * How far to scroll a single line sideways to bring the cursor a little short of the middle of the uncovered view, or zero while it is well inside it;
 * whether to jump there rather than glide, since gliding past more than a view of music only delays the reader;
 * and whether the line is yet wide enough to scroll that far.
 */
export function sidewaysScroll(
  cursor: CursorExtent,
  view: SidewaysView,
): Readonly<{ distance: number; isJump: boolean; isReachable: boolean }> {
  const uncoveredLeft = view.left + view.inset;
  const uncoveredWidth = view.width - view.inset;
  const isComfortable =
    cursor.left >= uncoveredLeft + uncoveredWidth * COMFORT_FROM_SHARE &&
    cursor.right <= uncoveredLeft + uncoveredWidth * COMFORT_TO_SHARE;
  if (isComfortable) return { distance: 0, isJump: false, isReachable: true };
  const distance =
    cursor.left - uncoveredLeft - uncoveredWidth * SCROLLED_TO_SHARE;
  const target = view.scrollLeft + distance;
  return {
    distance,
    isJump: Math.abs(distance) > view.width,
    isReachable: target <= view.scrollWidth - view.width,
  };
}
