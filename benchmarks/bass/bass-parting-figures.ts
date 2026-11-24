/** The figures for a piece, or a group of pieces, on the time the experts name a chord and its bass, and how the engine's bass stands against theirs. */
import { BASS_STANDINGS, type BassStanding } from "./bass-standing.ts";

/**
 * Time in whole notes over which the experts name a chord and its bass (`shared`), the part of it where the engine prefers the experts' chord,
 * the part of that with the same bass, and the time in each standing of the experts' bass among the engine's where it has another.
 * `places` counts the places in each standing.
 */
export type BassPartingFigures = Readonly<{
  shared: number;
  preferred: number;
  sameBass: number;
  standings: Readonly<Record<BassStanding, number>>;
  places: Readonly<Record<BassStanding, number>>;
}>;

const NONE = Object.fromEntries(
  BASS_STANDINGS.map((standing) => [standing, 0]),
) as Record<BassStanding, number>;

export const NO_BASS_PARTINGS: BassPartingFigures = {
  shared: 0,
  preferred: 0,
  sameBass: 0,
  standings: NONE,
  places: NONE,
};

/** The time in all the standings: the time the engine prefers the experts' chord over another bass. */
export const partedTimeOf = ({ standings }: BassPartingFigures): number =>
  BASS_STANDINGS.reduce((sum, standing) => sum + standings[standing], 0);

/** Sums the figures of several pieces. */
export function summedBassPartingFigures(
  all: readonly BassPartingFigures[],
): BassPartingFigures {
  const summedBy = (of: (figures: BassPartingFigures) => number) =>
    all.reduce((sum, each) => sum + of(each), 0);
  const perStanding = (of: "standings" | "places") =>
    Object.fromEntries(
      BASS_STANDINGS.map((standing) => [
        standing,
        summedBy((each) => each[of][standing]),
      ]),
    ) as Record<BassStanding, number>;
  return {
    shared: summedBy((each) => each.shared),
    preferred: summedBy((each) => each.preferred),
    sameBass: summedBy((each) => each.sameBass),
    standings: perStanding("standings"),
    places: perStanding("places"),
  };
}
