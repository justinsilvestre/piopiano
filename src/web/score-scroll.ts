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
