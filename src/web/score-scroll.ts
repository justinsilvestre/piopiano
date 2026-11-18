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
/** The visible part of a single line: its left edge and width in viewport pixels, how far it is scrolled, and the width it can be scrolled over. */
type SidewaysView = Readonly<{
  left: number;
  width: number;
  scrollLeft: number;
  scrollWidth: number;
}>;

/** How close to either edge of the visible part of a single line the cursor may come before the line is scrolled, as a share of its width. */
const SIDE_MARGIN_SHARE = 0.12;

/**
 * How far to scroll a single line sideways to bring the cursor a third of the way across the view, or zero while it is well inside it;
 * whether to jump there rather than glide, since gliding past more than a view of music only delays the reader;
 * and whether the line is yet wide enough to scroll that far.
 */
export function sidewaysScroll(
  cursor: CursorExtent,
  view: SidewaysView,
): Readonly<{ distance: number; isJump: boolean; isReachable: boolean }> {
  const margin = view.width * SIDE_MARGIN_SHARE;
  const isComfortable =
    cursor.left >= view.left + margin &&
    cursor.right <= view.left + view.width - margin;
  if (isComfortable) return { distance: 0, isJump: false, isReachable: true };
  const distance = cursor.left - view.left - view.width / 3;
  const target = view.scrollLeft + distance;
  return {
    distance,
    isJump: Math.abs(distance) > view.width,
    isReachable: target <= view.scrollWidth - view.width,
  };
}
