/** How a parting from the experts' shared reading varies across a group's pieces: its time and places in all, and each piece's share. */
import type { Parted, PartingTally } from "./agreed-partings.ts";

type PieceTally = Readonly<{ name: string; tally: PartingTally }>;

/**
 * The time in the parting and the agreed time, in whole notes, and the places, all summed over the pieces.
 * Of the pieces with agreed time, how many there are, how many have any time in the parting, and the lowest and highest share of a piece's agreed time in it.
 * `most` is the piece with the most time in the parting, with the share of the parting's time that comes from it.
 */
export type PartingSpread = Readonly<{
  time: number;
  part: number;
  places: number;
  pieces: number;
  piecesWithAny: number;
  lowest: number | undefined;
  highest: number | undefined;
  most: Readonly<{ name: string; part: number }> | undefined;
}>;

const TOLERANCE = 1e-9;

export function partingSpreadOf(
  pieces: readonly PieceTally[],
  parting: Parted,
): PartingSpread {
  const measured = pieces.filter((each) => each.tally.time > TOLERANCE);
  const shares = measured.map((each) => each.tally[parting] / each.tally.time);
  const part = sumOf(measured.map((each) => each.tally[parting]));
  return {
    time: sumOf(measured.map((each) => each.tally.time)),
    part,
    places: sumOf(measured.map((each) => each.tally.places[parting])),
    pieces: measured.length,
    piecesWithAny: shares.filter((share) => share > TOLERANCE).length,
    lowest: shares.length === 0 ? undefined : Math.min(...shares),
    highest: shares.length === 0 ? undefined : Math.max(...shares),
    most: mostOf(measured, parting, part),
  };
}

function mostOf(
  pieces: readonly PieceTally[],
  parting: Parted,
  part: number,
): PartingSpread["most"] {
  if (part <= TOLERANCE) return undefined;
  const most = pieces.reduce((best, each) =>
    each.tally[parting] > best.tally[parting] ? each : best,
  );
  return { name: most.name, part: most.tally[parting] / part };
}

const sumOf = (values: readonly number[]) =>
  values.reduce((sum, each) => sum + each, 0);
