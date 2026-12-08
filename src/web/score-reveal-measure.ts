import type { Extent } from "#web/score-scroll.ts";

/** How much room a revealed measure needs above its box for the count of mistakes drawn just above its outline, in pixels. */
const COUNT_BADGE_PIXELS = 20;

/** The measure number in a `reveal-measure` value, such as 12 in `12@3`, or `undefined` when there is none. */
export function revealedMeasureNumber(value: string): number | undefined {
  const number = Number.parseInt(value.split("@")[0] ?? "", 10);
  return Number.isInteger(number) ? number : undefined;
}

/** The part of the page to bring into view to reveal a measure drawn in the given box: the box, with the count of its mistakes above it. */
export function revealedExtent(box: Extent): Extent {
  return { top: box.top - COUNT_BADGE_PIXELS, bottom: box.bottom };
}

/**
 * The part of the window left uncovered by the bottoms of sticky headers and the tops of sticky footers, in viewport pixels.
 * The lowest header and the highest footer bound it.
 */
export function uncoveredArea(
  headerBottoms: readonly number[],
  footerTops: readonly number[],
  windowHeight: number,
): Extent {
  return {
    top: Math.max(0, ...headerBottoms),
    bottom: Math.min(windowHeight, ...footerTops),
  };
}

/**
 * Where the bottom of a sticky header lies once the page is scrolled far enough for it to stick, in viewport pixels,
 * given its box now and the offset from the top of the window it sticks at.
 * Scrolling is worked out from there, since a header that has not stuck yet moves along with the score.
 */
export function stuckHeaderBottom(
  box: Readonly<{ bottom: number; height: number }>,
  stickyTop: number,
): number {
  return Math.min(box.bottom, stickyTop + box.height);
}
