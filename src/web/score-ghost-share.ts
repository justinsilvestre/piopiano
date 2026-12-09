import type { Box } from "#web/score-ghost-stack.ts";

/** A horizontal stretch in pixels from the left of the score sheet. */
export type Span = Readonly<{ left: number; right: number }>;

/** A point in pixels from the top left of the score sheet. */
type Point = Readonly<{ x: number; y: number }>;

/**
 * The horizontal share of the score that belongs to one step, so that anything drawn in it reads as part of that step:
 * from halfway to the notes and accidentals of the steps drawn `before` it to halfway to those drawn `after` it, and within its `measure`.
 * The step's `own` notes and accidentals always lie within it, so that it never reaches past the step's own accidental towards the step before.
 */
export function stepShare(
  own: readonly Box[],
  neighbors: Readonly<{ before: readonly Box[]; after: readonly Box[] }>,
  measure: Span,
): Span {
  const ownLeft = Math.min(...own.map((box) => box.left));
  const ownRight = Math.max(...own.map((box) => box.left + box.width));
  const beforeRights = neighbors.before
    .map((box) => box.left + box.width)
    .filter((right) => right > measure.left);
  const afterLefts = neighbors.after
    .map((box) => box.left)
    .filter((left) => left < measure.right);
  const left =
    beforeRights.length === 0
      ? measure.left
      : (Math.max(...beforeRights) + ownLeft) / 2;
  const right =
    afterLefts.length === 0
      ? measure.right
      : (ownRight + Math.min(...afterLefts)) / 2;
  return {
    left: Math.max(measure.left, Math.min(ownLeft, left)),
    right: Math.min(measure.right, Math.max(ownRight, right)),
  };
}

/**
 * Boxes that together cover a slanted beam drawn as the polygon through `corners`, each `sliceWidth` pixels wide or less,
 * so that the free space above and below the beam is not counted as covered.
 */
export function beamBoxes(
  corners: readonly Point[],
  sliceWidth: number,
): Box[] {
  if (corners.length < 3) return [];
  const left = Math.min(...corners.map(({ x }) => x));
  const right = Math.max(...corners.map(({ x }) => x));
  const boxes: Box[] = [];
  for (let x = left; x < right; x += sliceWidth) {
    const end = Math.min(right, x + sliceWidth);
    const ys = [x, end].flatMap((at) => heightsAt(corners, at));
    const top = Math.min(...ys);
    boxes.push({
      left: x,
      top,
      width: end - x,
      height: Math.max(...ys) - top,
    });
  }
  return boxes;
}

/** Where the edges of the polygon through `corners` cross the vertical line at `x`. */
function heightsAt(corners: readonly Point[], x: number): number[] {
  const ys: number[] = [];
  corners.forEach((start, index) => {
    const end = corners[(index + 1) % corners.length] ?? start;
    const low = Math.min(start.x, end.x);
    const high = Math.max(start.x, end.x);
    if (x < low || x > high) return;
    ys.push(
      high === low
        ? start.y
        : start.y + ((end.y - start.y) * (x - start.x)) / (end.x - start.x),
    );
    if (high === low) ys.push(end.y);
  });
  return ys;
}
