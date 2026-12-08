/** A box in pixels from the top left of the score sheet. */
type Box = Readonly<{
  left: number;
  top: number;
  width: number;
  height: number;
}>;

/** A ghost's box as first placed, lined up with the head it is measured from, and the width of the accidental written before it, or 0. */
type PlacedGhost = Readonly<{ box: Box; accidentalWidth: number }>;

/** A horizontal stretch in pixels from the left of the score sheet. */
type Span = Readonly<{ left: number; right: number }>;

/**
 * What surrounds the ghosts of one step: the step's own heads, everything else drawn nearby that they must not cover
 * (the step's accidentals and the notes of the steps beside it), the boxes of ghosts already drawn,
 * the step's column, between the notes of the steps beside it, and its measure, between its barlines.
 */
type Surroundings = Readonly<{
  heads: readonly Box[];
  obstacles: readonly Box[];
  ghosts: readonly Box[];
  column: Span;
  measure: Span;
}>;

/** Where to draw a ghost: its horizontal center in pixels, and the share of its full size to draw it at. */
export type GhostPlace = { center: number; size: number };

/** The shares of their full size ghosts may be drawn at, in order of preference; the smallest is about the size of a cue note. */
const SIZES = [1, 0.85, 0.7];

/** The gap left between a ghost and what it stands beside, in half staff spaces. */
export const GHOST_GAP = 0.3;
/** How far boxes may overlap without counting as touching, in half staff spaces, since heads a third apart just meet. */
const TOLERANCE = 0.25;
/** How much a square pixel outside a step's column, such as over a clef, counts against a place, against one of another note it would cover. */
const BEYOND_COLUMN_WEIGHT = 0.25;
/** How much a square pixel over another ghost counts against a place, against one of a note it would cover, since two ghosts that meet are both hard to read. */
const GHOST_WEIGHT = 10;
/** How much a square pixel past a barline counts against a place, against one of another note it would cover, since a ghost there is read as part of the next measure. */
const BEYOND_MEASURE_WEIGHT = 4;
/**
 * How much a place after the step's heads counts against it, as a share of the ghost's area,
 * since a ghost there is easily read as belonging to the next note.
 */
const AFTER_SHARE = 0.5;
/** How tall an accidental is drawn, as a share of the height of its head. */
const ACCIDENTAL_HEIGHT = 1.5;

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
 * Where to draw the ghosts of one step, given half a staff space in pixels: the horizontal center of each, and the share of its size to draw it at.
 * A ghost stays in line with the step's heads where it touches nothing there, as a head a third or more from them does.
 * Otherwise it moves just before the step's heads, as notation displaces a note a second from another, with its accidental before it,
 * and further back within its column while it would touch anything, drawn smaller, down to the size of a cue note, where that helps.
 * Failing room there, it takes the place and size where it covers least, after the step's heads or just outside its column, counting what lies outside the column, such as a clef,
 * as less of a loss than a note, and another ghost or what lies past a barline as more.
 */
export function ghostPlaces(
  ghosts: readonly PlacedGhost[],
  surroundings: Surroundings,
  halfSpace: number,
): GhostPlace[] {
  const taken: Box[] = [...surroundings.heads, ...surroundings.obstacles];
  const beyondMeasure = outside(surroundings.measure);
  const ghostBoxes: Box[] = [...surroundings.ghosts];
  const beyondColumn = outside(surroundings.column);
  const headsMiddle =
    (Math.min(...surroundings.heads.map((head) => head.left)) +
      Math.max(...surroundings.heads.map((head) => head.left + head.width))) /
    2;
  return ghosts.map((ghost) => {
    const tried = [0, 1, 2, 3].flatMap((group) =>
      SIZES.flatMap((size) => {
        const shrunk = shrunken(ghost, size);
        const centers = candidateCenters(shrunk, surroundings, halfSpace);
        return (centers[group] ?? []).map((center) => {
          const boxes = footprint(shrunk, center, halfSpace);
          const cost =
            (center > headsMiddle
              ? AFTER_SHARE * ghost.box.width * ghost.box.height
              : 0) +
            coveredArea(boxes, taken, halfSpace) +
            BEYOND_MEASURE_WEIGHT *
              coveredArea(boxes, beyondMeasure, halfSpace) +
            GHOST_WEIGHT * coveredArea(boxes, ghostBoxes, halfSpace) +
            BEYOND_COLUMN_WEIGHT * coveredArea(boxes, beyondColumn, halfSpace);
          return { place: { center, size }, boxes, cost };
        });
      }),
    );
    const costs = tried.map(({ cost }) => cost);
    const best = tried[costs.indexOf(Math.min(...costs))];
    if (!best) return { center: ghost.box.left + ghost.box.width / 2, size: 1 };
    ghostBoxes.push(...best.boxes);
    return best.place;
  });
}

/** A ghost drawn at a share of its size, about its own middle. */
function shrunken(
  { box, accidentalWidth }: PlacedGhost,
  size: number,
): PlacedGhost {
  const width = box.width * size;
  const height = box.height * size;
  return {
    box: {
      left: box.left + (box.width - width) / 2,
      top: box.top + (box.height - height) / 2,
      width,
      height,
    },
    accidentalWidth: accidentalWidth * size,
  };
}

/** Boxes covering everything to the left and right of a span. */
function outside({ left, right }: Span): Box[] {
  const far = 1e6;
  return [
    { left: left - far, top: -far, width: far, height: 2 * far },
    { left: right, top: -far, width: far, height: 2 * far },
  ];
}

/**
 * The places to try for a ghost, in groups in order of preference: in line unless it is a second or less from a head there,
 * then ever further before the step's heads within its column, then ever further after them,
 * and last, for want of room, just outside the column on either side or partly over the step's heads.
 * Each size is tried in one group before the next group is.
 */
function candidateCenters(
  { box, accidentalWidth }: PlacedGhost,
  { heads, column }: Surroundings,
  halfSpace: number,
): number[][] {
  const gap = GHOST_GAP * halfSpace;
  const half = box.width / 2;
  const stride = box.width / 4;
  const accidentalRoom = accidentalWidth === 0 ? 0 : accidentalWidth + gap;
  const headsLeft = Math.min(...heads.map((head) => head.left));
  const headsRight = Math.max(...heads.map((head) => head.left + head.width));
  const firstBefore = headsLeft - gap - half;
  // A ghost after the heads touches them, as a note a second from another is displaced in a chord, unless its accidental must come between.
  const firstAfter =
    headsRight + (accidentalWidth === 0 ? 0 : gap + accidentalRoom) + half;
  const before: number[] = [];
  for (
    let center = firstBefore;
    center - half - accidentalRoom >= column.left;
    center -= stride
  )
    before.push(center);
  const after: number[] = [];
  for (let center = firstAfter; center + half <= column.right; center += stride)
    after.push(center);
  const isSecondAway = heads.some(
    (head) => Math.abs(head.top - box.top) < 1.5 * halfSpace,
  );
  return [
    isSecondAway ? [] : [box.left + half],
    before,
    after,
    [firstBefore, firstAfter, firstBefore + stride],
  ];
}

/** The boxes a ghost centered on `center` takes up: its head, and its accidental before it, if any. */
function footprint(
  { box, accidentalWidth }: PlacedGhost,
  center: number,
  halfSpace: number,
): Box[] {
  const head = { ...box, left: center - box.width / 2 };
  if (accidentalWidth === 0) return [head];
  const height = ACCIDENTAL_HEIGHT * box.height;
  const accidental = {
    left: head.left - GHOST_GAP * halfSpace - accidentalWidth,
    top: head.top + head.height / 2 - height / 2,
    width: accidentalWidth,
    height,
  };
  return [head, accidental];
}

/** How much of the given boxes overlap those already taken, in square pixels, ignoring a slight overlap at the edges. */
function coveredArea(
  boxes: readonly Box[],
  taken: readonly Box[],
  halfSpace: number,
): number {
  const inset = TOLERANCE * halfSpace;
  let area = 0;
  for (const box of boxes)
    for (const other of taken) {
      const width =
        Math.min(box.left + box.width, other.left + other.width) -
        Math.max(box.left, other.left) -
        inset;
      const height =
        Math.min(box.top + box.height, other.top + other.height) -
        Math.max(box.top, other.top) -
        inset;
      if (width > 0 && height > 0) area += width * height;
    }
  return area;
}

/**
 * The ledger lines a head needs, given its place in half staff spaces below the top line of a five-line staff:
 * each line's place on the same scale, from the staff outwards.
 */
export function ledgerLineOffsets(place: number): number[] {
  const offsets: number[] = [];
  for (let line = -2; line >= place; line -= 2) offsets.push(line);
  for (let line = 10; line <= place; line += 2) offsets.push(line);
  return offsets;
}
