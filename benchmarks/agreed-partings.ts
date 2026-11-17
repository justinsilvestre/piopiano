/**
 * Where the experts agree, how the engine parts from their reading, most serious first: offered at the time and no longer offered in hindsight (dropped),
 * offered at neither moment, or offered in hindsight but not preferred. The rest of the time it is offered and preferred.
 */
import type { Standing } from "./reading-standing.ts";

export type Parting = "Dropped" | "NeverOffered" | "NotPreferred" | "Preferred";

/** Time in whole notes in each parting, the time in all, and the time offered in hindsight though not at the time. */
export type PartingTally = Readonly<
  Record<Parting, number> & { time: number; OfferedOnlyInHindsight: number }
>;

export const NO_PARTINGS: PartingTally = {
  time: 0,
  Dropped: 0,
  NeverOffered: 0,
  NotPreferred: 0,
  Preferred: 0,
  OfferedOnlyInHindsight: 0,
};

const isOffered = (standing: Standing) =>
  standing === "Preferred" || standing === "RankedBehind";

export function partingOf(then: Standing, now: Standing): Parting {
  if (now === "Preferred") return "Preferred";
  if (isOffered(now)) return "NotPreferred";
  return isOffered(then) ? "Dropped" : "NeverOffered";
}

/** Adds an event's length to the tally, given the reading's standing at the time and in hindsight. */
export function addedParting(
  tally: PartingTally,
  then: Standing,
  now: Standing,
  length: number,
): PartingTally {
  const parting = partingOf(then, now);
  const isOnlyInHindsight = !isOffered(then) && isOffered(now);
  return {
    ...tally,
    time: tally.time + length,
    [parting]: tally[parting] + length,
    OfferedOnlyInHindsight:
      tally.OfferedOnlyInHindsight + (isOnlyInHindsight ? length : 0),
  };
}

export function summedPartings(all: readonly PartingTally[]): PartingTally {
  return all.reduce(
    (sum, each) => ({
      time: sum.time + each.time,
      Dropped: sum.Dropped + each.Dropped,
      NeverOffered: sum.NeverOffered + each.NeverOffered,
      NotPreferred: sum.NotPreferred + each.NotPreferred,
      Preferred: sum.Preferred + each.Preferred,
      OfferedOnlyInHindsight:
        sum.OfferedOnlyInHindsight + each.OfferedOnlyInHindsight,
    }),
    NO_PARTINGS,
  );
}
