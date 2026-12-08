import {
  type Arrangement,
  type Box,
  type Footprint,
  type PlacedGhost,
  stackColumns,
  stackFootprints,
  TOLERANCE,
} from "#web/score-ghost-stack.ts";

/** A horizontal stretch in pixels from the left of the score sheet. */
type Span = Readonly<{ left: number; right: number }>;

/**
 * What surrounds the ghosts of one step: the step's own heads on their staff, everything else drawn nearby that they must not cover
 * (the step's accidentals and the notes of the steps beside it), the boxes of ghosts already drawn,
 * the step's column, between the notes of the steps beside it, and its measure, between the signs at its start and its closing barline.
 */
type Surroundings = Readonly<{
  heads: readonly Box[];
  obstacles: readonly Box[];
  ghosts: readonly Box[];
  column: Span;
  measure: Span;
}>;

/** Where to draw a ghost: its horizontal center in pixels, the share of its full size to draw it at, and where its accidental begins, if it has one. */
export type GhostPlace = Readonly<{
  center: number;
  size: number;
  accidentalLeft: number | undefined;
}>;

/** The shares of their full size ghosts may be drawn at, in order of preference, so that each stays easy to see. */
const SIZES = [1, 0.85];
/** The ways of setting out a step's ghosts, in order of preference. */
const ARRANGEMENTS: readonly Arrangement[] = [
  { inLine: true, side: "Before" },
  { inLine: false, side: "Before" },
  { inLine: true, side: "After" },
  { inLine: false, side: "After" },
];
/** The most steps of a quarter of a head's width that ghosts are moved away from the step's heads. */
const MOST_SHIFTS = 40;
/** How much a square pixel over a note counts against a place, against one of the ghost's own area, since a ghost must never hide a written note. */
const NOTE_WEIGHT = 30;
/** The room kept on either side of the heads and signs near a step, though not of its thin stems, in half staff spaces, so that a ghost does not seem to touch another step's note. */
const OBSTACLE_MARGIN = 0.5;
/** How much a square pixel past the measure's signs or barline counts against a place, since a ghost there is read as part of another measure or covers a clef. */
const BEYOND_MEASURE_WEIGHT = 30;
/** How much a square pixel over another ghost counts against a place, since two ghosts that meet are both hard to read. */
const GHOST_WEIGHT = 8;
/** How much a square pixel within half a staff space beside another ghost counts against a place, since ghosts that close are hard to tell apart. */
const NEAR_GHOST_WEIGHT = 0.5;
/** How much a square pixel outside a step's column, in the free space of the steps beside it, counts against a place. */
const BEYOND_COLUMN_WEIGHT = 0.25;
/** How much setting ghosts after the step's heads counts against a place, as a share of a ghost's area, since a ghost there is easily read as belonging to the next note. */
const AFTER_SHARE = 0.3;
/** How much drawing ghosts smaller counts against a place, as a share of a ghost's area. */
const SMALLER_SHARE = 0.05;
/** How much moving ghosts a head's width further from the step's heads counts against a place, as a share of a ghost's area. */
const SHIFT_SHARE = 0.1;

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
 * Where to draw the ghosts of one step, given half a staff space in pixels.
 * A ghost a third or more from the step's heads and the other ghosts stays in line with the heads.
 * The others are stacked just before the heads, as notation sets notes a second apart side by side in a chord, with every accidental before them,
 * moved further back, or drawn a little smaller, while they would touch anything.
 * Failing room there, they take the place where they cover least, which may be after the step's heads, counting what lies outside the column
 * as much less of a loss than a note, another ghost as a little less, and what lies past the measure's signs or barlines as more.
 */
export function ghostPlaces(
  ghosts: readonly PlacedGhost[],
  surroundings: Surroundings,
  halfSpace: number,
): GhostPlace[] {
  if (ghosts.length === 0 || surroundings.heads.length === 0) return [];
  const heads = {
    left: Math.min(...surroundings.heads.map((head) => head.left)),
    right: Math.max(
      ...surroundings.heads.map((head) => head.left + head.width),
    ),
  };
  const headTops = surroundings.heads.map((head) => head.top);
  let best: { footprints: Footprint[]; size: number; cost: number } | undefined;
  for (const arrangement of ARRANGEMENTS) {
    const columns = stackColumns(
      ghosts,
      headTops,
      arrangement.inLine,
      halfSpace,
    );
    for (const size of SIZES) {
      const sized = ghosts.map((ghost) => shrunken(ghost, size));
      for (const { footprints, shift } of shiftedFootprints(
        sized,
        columns,
        arrangement,
        { ...heads, reach: reachOf(surroundings, ghosts) },
        halfSpace,
      )) {
        const cost =
          placeCost(footprints, surroundings, halfSpace) +
          preferenceCost(ghosts, columns, arrangement, size) +
          SHIFT_SHARE * shift * (ghosts[0]?.box.height ?? 0);
        if (best === undefined || cost < best.cost)
          best = { footprints, size, cost };
      }
    }
  }
  return (best?.footprints ?? []).map(({ head, accidental }) => ({
    center: head.left + head.width / 2,
    size: best?.size ?? 1,
    accidentalLeft: accidental?.left,
  }));
}

/**
 * How far the ghosts of a step may reach sideways: a head's width past their column into the free space of the steps beside it,
 * and never past the measure's signs or barlines.
 */
function reachOf(
  { column, measure }: Surroundings,
  ghosts: readonly PlacedGhost[],
): Span {
  const width = ghosts[0]?.box.width ?? 0;
  return {
    left: Math.max(measure.left, column.left - width),
    right: Math.min(measure.right, column.right + width),
  };
}

/** The footprints of the ghosts in an arrangement, moved ever further from the step's heads, while they stay within their `reach`. */
function shiftedFootprints(
  ghosts: readonly PlacedGhost[],
  columns: readonly number[],
  arrangement: Arrangement,
  bounds: Readonly<{ left: number; right: number; reach: Span }>,
  halfSpace: number,
): { footprints: Footprint[]; shift: number }[] {
  const stride = Math.max(1, (ghosts[0]?.box.width ?? 4) / 4);
  const all: { footprints: Footprint[]; shift: number }[] = [];
  for (let step = 0; step <= MOST_SHIFTS; step++) {
    const footprints = stackFootprints(
      ghosts,
      columns,
      arrangement,
      { left: bounds.left, right: bounds.right, shift: step * stride },
      halfSpace,
    );
    all.push({ footprints, shift: step * stride });
    const boxes = footprints.flatMap(boxesOf);
    const isPast =
      arrangement.side === "Before"
        ? Math.min(...boxes.map((box) => box.left)) < bounds.reach.left
        : Math.max(...boxes.map((box) => box.left + box.width)) >
          bounds.reach.right;
    if (isPast || columns.every((column) => column === 0)) break;
  }
  return all;
}

/** How much the ghosts in their footprints cover what they should not, weighed by what it is. */
function placeCost(
  footprints: readonly Footprint[],
  surroundings: Surroundings,
  halfSpace: number,
): number {
  const boxes = footprints.flatMap(boxesOf);
  // Barlines and signs keep the same room as notes, beyond the overlap that `coveredArea` ignores.
  const edgeMargin = (OBSTACLE_MARGIN + TOLERANCE) * halfSpace;
  return (
    NOTE_WEIGHT *
      coveredArea(
        boxes,
        [
          ...surroundings.heads,
          ...surroundings.obstacles.map((obstacle) =>
            obstacle.width < halfSpace
              ? obstacle
              : {
                  ...obstacle,
                  left: obstacle.left - OBSTACLE_MARGIN * halfSpace,
                  width: obstacle.width + 2 * OBSTACLE_MARGIN * halfSpace,
                },
          ),
        ],
        halfSpace,
      ) +
    GHOST_WEIGHT * coveredArea(boxes, surroundings.ghosts, halfSpace) +
    NEAR_GHOST_WEIGHT *
      coveredArea(
        boxes,
        surroundings.ghosts.map((ghost) => ({
          ...ghost,
          left: ghost.left - halfSpace,
          width: ghost.width + 2 * halfSpace,
        })),
        halfSpace,
      ) +
    BEYOND_MEASURE_WEIGHT *
      coveredArea(
        boxes,
        outside(inset(surroundings.measure, edgeMargin)),
        halfSpace,
      ) +
    BEYOND_COLUMN_WEIGHT *
      coveredArea(boxes, outside(surroundings.column), halfSpace)
  );
}

/** What an arrangement and size cost against the ideal of full-size ghosts before the step's heads, as a share of a ghost's area. */
function preferenceCost(
  ghosts: readonly PlacedGhost[],
  columns: readonly number[],
  arrangement: Arrangement,
  size: number,
): number {
  const box = ghosts[0]?.box;
  const area = box === undefined ? 0 : box.width * box.height;
  const isAfter =
    arrangement.side === "After" && columns.some((column) => column > 0);
  return (
    (isAfter ? AFTER_SHARE * area : 0) + (size < 1 ? SMALLER_SHARE * area : 0)
  );
}

function boxesOf({ head, accidental }: Footprint): Box[] {
  return accidental === undefined ? [head] : [head, accidental];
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

/** A span narrowed by `margin` on either side. */
function inset({ left, right }: Span, margin: number): Span {
  return { left: left + margin, right: right - margin };
}

/** Boxes covering everything to the left and right of a span. */
function outside({ left, right }: Span): Box[] {
  const far = 1e6;
  return [
    { left: left - far, top: -far, width: far, height: 2 * far },
    { left: right, top: -far, width: far, height: 2 * far },
  ];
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
