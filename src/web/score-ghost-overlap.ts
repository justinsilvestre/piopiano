import type { Span } from "#web/score-ghost-share.ts";
import {
  type Box,
  type Footprint,
  GHOST_GAP,
  type PlacedGhost,
  stackAccidentals,
  stackColumns,
  TOLERANCE,
} from "#web/score-ghost-stack.ts";

/** The shares of their full size the accidentals of ghosts over a step's heads may be drawn at, in order of preference, the smaller ones set right against their heads. */
const ACCIDENTAL_SIZES = [1, 0.8, 0.65];
/** The most steps of a quarter of a head's width that accidentals are moved away from the ghosts. */
const MOST_SHIFTS = 16;

/**
 * Ways of drawing a step's ghosts over the step's own heads, each at its own pitch in the step's column,
 * for when the step's `share` of the score has no room beside them.
 * Ghosts a second apart are set side by side, as in a chord, where the share has room for it.
 * Their accidentals stand before them, moved ever further back while they stay within the share, or drawn smaller and right against them,
 * and are left out in the last of the ways.
 */
export function overlapFootprints(
  ghosts: readonly PlacedGhost[],
  share: Span,
  halfSpace: number,
): OverlapFootprints[] {
  const heads = overlapHeads(ghosts, share, halfSpace);
  const withoutAccidentals = {
    footprints: heads.map((head) => ({ head, accidental: undefined })),
    shift: 0,
    accidentalSize: 1,
  };
  if (ghosts.every((ghost) => ghost.accidentalWidth === 0))
    return [withoutAccidentals];
  const headsLeft = Math.min(...heads.map((head) => head.left));
  return [
    ...ACCIDENTAL_SIZES.flatMap((size) =>
      shiftedAccidentals(
        ghosts.map((ghost) => ({
          ...ghost,
          accidentalWidth: ghost.accidentalWidth * size,
        })),
        heads,
        share,
        {
          right: headsLeft - (size === 1 ? GHOST_GAP * halfSpace : 0),
          halfSpace,
        },
      ).map((each) => ({ ...each, accidentalSize: size })),
    ),
    withoutAccidentals,
  ];
}

/** Ghosts drawn over a step's heads, how far their accidentals were moved back from them, and the share of their full size those are drawn at. */
type OverlapFootprints = Readonly<{
  footprints: Footprint[];
  shift: number;
  accidentalSize: number;
}>;

/** The accidentals of ghosts drawn over a step's heads, stacked in columns ending at `right` and moved ever further back while they stay within the share. */
function shiftedAccidentals(
  ghosts: readonly PlacedGhost[],
  heads: readonly Box[],
  share: Span,
  { right, halfSpace }: Readonly<{ right: number; halfSpace: number }>,
): { footprints: Footprint[]; shift: number }[] {
  const stride = Math.max(1, (ghosts[0]?.box.width ?? 4) / 4);
  const all: { footprints: Footprint[]; shift: number }[] = [];
  for (let step = 0; step <= MOST_SHIFTS; step++) {
    const accidentals = new Map<number, Box>();
    stackAccidentals(
      ghosts,
      [...ghosts.keys()],
      right - step * stride,
      halfSpace,
      accidentals,
    );
    const lefts = [...accidentals.values()].map((box) => box.left);
    if (Math.min(...lefts) < share.left - TOLERANCE * halfSpace) break;
    all.push({
      footprints: heads.map((head, index) => ({
        head,
        accidental: accidentals.get(index),
      })),
      shift: step * stride,
    });
  }
  return all;
}

/**
 * The heads of ghosts drawn over the step's own heads: in line with them, or for ghosts a second from another, in the next column after,
 * or before where the share has no room after, or else moved as little as keeps them within the share.
 */
function overlapHeads(
  ghosts: readonly PlacedGhost[],
  share: Span,
  halfSpace: number,
): Box[] {
  const columns = stackColumns(ghosts, [], true, halfSpace);
  const placedAt = (direction: number, shift = 0) =>
    ghosts.map(({ box }, index) => ({
      ...box,
      left: box.left + direction * (columns[index] ?? 0) * box.width + shift,
    }));
  const tolerance = TOLERANCE * halfSpace;
  const after = placedAt(1);
  const right = Math.max(...after.map((box) => box.left + box.width));
  if (right <= share.right + tolerance) return after;
  const before = placedAt(-1);
  if (before.every((box) => box.left >= share.left - tolerance)) return before;
  const left = Math.min(...after.map((box) => box.left));
  return placedAt(1, Math.max(share.right - right, share.left - left));
}
