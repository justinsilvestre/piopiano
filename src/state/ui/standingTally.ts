/** How many of a level's patterns, scales, or arpeggios stand where: a bar divided in proportion, with the counts beneath it. */

import type { Mark } from "#state/ui/standingMark.ts";

export type Tally = Readonly<{
  well: number;
  workedOn: number;
  comingUp: number;
}>;

/** Counts marks. What is not available yet counts as coming up. */
export function count(marks: readonly Mark[]): Tally {
  const countOf = (mark: Mark) =>
    marks.filter((candidate) => candidate === mark).length;
  return {
    well: countOf("Well"),
    workedOn: countOf("WorkedOn"),
    comingUp: countOf("ComingUp") + countOf("NotAvailable"),
  };
}

export function segmentClass(mark: Mark): string {
  switch (mark) {
    case "Well":
      return "standing-tally-well";
    case "WorkedOn":
      return "standing-tally-worked-on";
    default:
      return "standing-tally-coming-up";
  }
}
