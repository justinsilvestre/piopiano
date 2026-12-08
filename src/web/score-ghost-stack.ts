/** A box in pixels from the top left of the score sheet. */
export type Box = Readonly<{
  left: number;
  top: number;
  width: number;
  height: number;
}>;

/** A ghost's box as first placed, lined up with the head it is measured from, and the width of the accidental written before it, or 0. */
export type PlacedGhost = Readonly<{ box: Box; accidentalWidth: number }>;

/**
 * How a step's ghosts are set out: whether those clear of the step's heads may stay in line with them,
 * and on which side of the heads the others are stacked.
 */
export type Arrangement = Readonly<{
  inLine: boolean;
  side: "Before" | "After";
}>;

/** Where one ghost is drawn: its head, and its accidental, if any. */
export type Footprint = Readonly<{ head: Box; accidental: Box | undefined }>;

/** The gap left between a ghost's accidental and what it stands beside, in half staff spaces. */
export const GHOST_GAP = 0.3;
/** The gap left between a ghost and the step's own heads, in half staff spaces, so that the two are seen apart. */
export const HEAD_GAP = 0.6;
/** How far boxes may overlap without counting as touching, in half staff spaces, since heads a third apart just meet. */
export const TOLERANCE = 0.25;
/** How tall an accidental is drawn, as a share of the height of its head. */
const ACCIDENTAL_HEIGHT = 1.5;

/**
 * The column each ghost is stacked in, as notes a second apart are set side by side in a chord:
 * 0 in line with the step's heads, whose tops are `headTops`, then 1, 2, and so on away from them.
 * Taking the ghosts from the lowest up, each goes in the first column where it is a third or more from everything already there.
 * Column 0 is open only when `inLine` is true.
 */
export function stackColumns(
  ghosts: readonly PlacedGhost[],
  headTops: readonly number[],
  inLine: boolean,
  halfSpace: number,
): number[] {
  const tops: number[][] = [[...headTops]];
  const columns: number[] = ghosts.map(() => 0);
  const lowestFirst = ghosts
    .map((ghost, index) => ({ top: ghost.box.top, index }))
    .sort((a, b) => b.top - a.top);
  for (const { top, index } of lowestFirst) {
    const isTaken = (column: number) =>
      (tops[column] ?? []).some(
        (other) => Math.abs(other - top) < 1.5 * halfSpace,
      );
    let column = inLine ? 0 : 1;
    while (isTaken(column)) column += 1;
    tops[column] = [...(tops[column] ?? []), top];
    columns[index] = column;
  }
  return columns;
}

/**
 * Where each ghost is drawn in its column, given the horizontal extent of the step's heads, with the columns beside them `shift` pixels further away.
 * Heads in column 0 stay where they were placed. Before the step's heads, the columns touch one another, and every accidental stands before all the ghosts, as in a chord.
 * After them, the accidentals of the ghosts there stand between the step's heads and theirs, while those of ghosts in line stay before the step's heads.
 * Accidentals that would touch go in separate columns, the highest nearest its head.
 */
export function stackFootprints(
  ghosts: readonly PlacedGhost[],
  columns: readonly number[],
  arrangement: Arrangement,
  heads: Readonly<{ left: number; right: number; shift: number }>,
  halfSpace: number,
): Footprint[] {
  const headGap = HEAD_GAP * halfSpace;
  const gap = GHOST_GAP * halfSpace;
  const width = Math.max(...ghosts.map((ghost) => ghost.box.width));
  const isBeside = (index: number) => (columns[index] ?? 0) > 0;
  const besideIndexes = ghosts.flatMap((_, index) =>
    isBeside(index) ? [index] : [],
  );
  const lineIndexes = ghosts.flatMap((_, index) =>
    isBeside(index) ? [] : [index],
  );
  const headLefts = new Map<number, number>();
  const accidentals = new Map<number, Box>();
  if (arrangement.side === "Before") {
    for (const index of besideIndexes)
      headLefts.set(
        index,
        heads.left - headGap - heads.shift - (columns[index] ?? 1) * width,
      );
    const leftmost =
      headLefts.size === 0
        ? heads.left - heads.shift
        : Math.min(...headLefts.values());
    stackAccidentals(
      ghosts,
      [...ghosts.keys()],
      leftmost - gap,
      halfSpace,
      accidentals,
    );
  } else {
    const after = heads.right + headGap + heads.shift;
    const accidentalsWidth = stackAccidentals(
      ghosts,
      besideIndexes,
      0,
      halfSpace,
      new Map(),
    );
    const besideStart =
      after + (accidentalsWidth === 0 ? 0 : accidentalsWidth + gap);
    for (const index of besideIndexes)
      headLefts.set(index, besideStart + ((columns[index] ?? 1) - 1) * width);
    stackAccidentals(
      ghosts,
      besideIndexes,
      besideStart - gap,
      halfSpace,
      accidentals,
    );
    stackAccidentals(
      ghosts,
      lineIndexes,
      heads.left - gap,
      halfSpace,
      accidentals,
    );
  }
  return ghosts.map(({ box }, index) => ({
    head: { ...box, left: headLefts.get(index) ?? box.left },
    accidental: accidentals.get(index),
  }));
}

/**
 * Stacks the accidentals of the ghosts at `indexes` in columns ending at `right`, the highest first, each in the column nearest its head where it touches none already there.
 * Adds each accidental's box to `boxes`, and gives the width the columns take up.
 */
export function stackAccidentals(
  ghosts: readonly PlacedGhost[],
  indexes: readonly number[],
  right: number,
  halfSpace: number,
  boxes: Map<number, Box>,
): number {
  const inset = TOLERANCE * halfSpace;
  const columns: Box[][] = [];
  let width = 0;
  const highestFirst = [...indexes].sort(
    (a, b) => (ghosts[a]?.box.top ?? 0) - (ghosts[b]?.box.top ?? 0),
  );
  for (const index of highestFirst) {
    const ghost = ghosts[index];
    if (!ghost || ghost.accidentalWidth === 0) continue;
    const height = ACCIDENTAL_HEIGHT * ghost.box.height;
    const top = ghost.box.top + ghost.box.height / 2 - height / 2;
    const touches = (column: number) =>
      (columns[column] ?? []).some(
        (other) =>
          top < other.top + other.height - inset &&
          other.top < top + height - inset,
      );
    let column = 0;
    while (touches(column)) column += 1;
    const pitch = ghost.accidentalWidth + GHOST_GAP * halfSpace;
    const box = {
      left: right - ghost.accidentalWidth - column * pitch,
      top,
      width: ghost.accidentalWidth,
      height,
    };
    columns[column] = [...(columns[column] ?? []), box];
    boxes.set(index, box);
    width = Math.max(width, (column + 1) * pitch - GHOST_GAP * halfSpace);
  }
  return width;
}
