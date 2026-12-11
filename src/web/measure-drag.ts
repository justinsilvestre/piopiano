import type { Extent } from "#web/score-scroll.ts";

/** A point on the screen, in viewport pixels. */
export type Point = Readonly<{ x: number; y: number }>;

/** How far a press may move, in pixels, and still count as a tap. */
const TAP_PIXELS = 6;
/** How close to the top or bottom of the visible area the pointer must come to scroll the page, in pixels. */
const EDGE_PIXELS = 60;
/** How far the page scrolls in one frame when the pointer reaches the edge, in pixels. */
const MAX_SPEED = 20;

/** Tells whether a press has moved far enough from where it started to count as a drag rather than a tap. */
export function hasMovedFarEnough(start: Point, now: Point): boolean {
  return Math.hypot(now.x - start.x, now.y - start.y) > TAP_PIXELS;
}

/** Tells whether a measure lies between the measure pressed and the measure reached, both included, in either order. */
export function isMeasureBetween(
  measure: number,
  pressed: number,
  reached: number,
): boolean {
  return (
    measure >= Math.min(pressed, reached) &&
    measure <= Math.max(pressed, reached)
  );
}

/**
 * How far to scroll the page in one frame while dragging, in pixels: negative to scroll up, positive to scroll down, and zero away from the edges.
 * The speed grows the closer the pointer comes to the top or bottom of the visible area, up to a cap at the edge and beyond it.
 */
export function autoScrollSpeed(pointerY: number, visible: Extent): number {
  const zone = Math.min(EDGE_PIXELS, (visible.bottom - visible.top) / 3);
  const intoTop = zone - (pointerY - visible.top);
  const intoBottom = zone - (visible.bottom - pointerY);
  if (intoTop > 0) return -speedAt(intoTop, zone);
  if (intoBottom > 0) return speedAt(intoBottom, zone);
  return 0;
}

function speedAt(depth: number, zone: number): number {
  return Math.round((MAX_SPEED * Math.min(depth, zone)) / zone);
}
