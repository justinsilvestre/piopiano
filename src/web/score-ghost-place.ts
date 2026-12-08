/** A box in pixels from the top left of the score sheet. */
type Box = { left: number; top: number; width: number; height: number };

/** How many half staff spaces a ghost lined up with its step's heads must keep from each of them: just under a fourth. */
const CLEARANCE = 2.5;

/** A ghost's box as first placed, lined up with the head it is measured from, and whether an accidental is written before it. */
type PlacedGhost = { box: Box; hasAccidental: boolean };

/**
 * Where to draw a ghost note head: the size of the head it is measured from, `letterSteps` letter names above it (or, if negative, below),
 * given half a staff space in pixels, and centered on `center`.
 */
export function ghostBox(
  head: Box,
  letterSteps: number,
  halfSpace: number,
  center: number,
): Box {
  return {
    left: center - head.width / 2,
    top: head.top - letterSteps * halfSpace,
    width: head.width,
    height: head.height,
  };
}

/**
 * The horizontal centers for the ghosts of one step, given the step's own heads and half a staff space, in pixels.
 * A ghost stays in line with the head it is measured from when it lies at least a fourth from every head there,
 * since heads a third apart touch once a ghost is drawn larger than the score's own.
 * Otherwise it moves just after the step's heads, leaving room for its accidental, and further on, with room for its accidental, while it would touch another ghost.
 */
export function ghostCenters(
  heads: readonly Box[],
  ghosts: readonly PlacedGhost[],
  halfSpace: number,
): number[] {
  const stepRight = Math.max(...heads.map((head) => head.left + head.width));
  const placed: Box[] = [];
  return ghosts.map(({ box, hasAccidental }) => {
    const candidates = [
      box.left + box.width / 2,
      stepRight + box.width * (hasAccidental ? 3 / 2 : 5 / 6),
    ];
    let center = candidates.find(
      (each) =>
        !touchesAny([...heads, ...placed], box, each, CLEARANCE * halfSpace),
    );
    if (center === undefined) {
      center = candidates[1] ?? 0;
      while (touchesAny(placed, box, center, halfSpace * 1.5))
        center += box.width * (hasAccidental ? 2 : 1);
    }
    placed.push({ ...box, left: center - box.width / 2 });
    return center;
  });
}

/** Whether a box moved to be centered on `center` would lie within `reach` pixels above or below any of the others and overlap it sideways. */
function touchesAny(
  others: readonly Box[],
  box: Box,
  center: number,
  reach: number,
): boolean {
  return others.some(
    (other) =>
      Math.abs(other.top - box.top) < reach &&
      Math.abs(other.left + other.width / 2 - center) < box.width,
  );
}
