import type { Hand } from "#state/score/hand.ts";
import * as KeyFinding from "#state/score/keyFinding.ts";
import type { Step } from "#state/score/step.ts";
import type { Print } from "#state/sightReading/fingerprint.ts";
import * as Fingerprint from "#state/sightReading/fingerprint.ts";
import * as IrregularTuplets from "#state/sightReading/irregularTuplets.ts";
import type { Placement } from "#state/sightReading/octaveShift.ts";
import * as OctaveShift from "#state/sightReading/octaveShift.ts";
import * as Busiest from "#state/sightReading/part/busiest.ts";
import type { HandPart } from "#state/sightReading/part/hand.ts";
import * as PartHand from "#state/sightReading/part/hand.ts";
import * as Patterns from "#state/sightReading/part/patterns.ts";
import type { Removals } from "#state/sightReading/reworking.ts";
import * as Reworking from "#state/sightReading/reworking.ts";

/**
 * What measuring a candidate excerpt needs from the music of one of its measures, as written or as some adaptations leave it.
 * Each measure is measured once, and a candidate's measurements are combined from the parts of its measures.
 *
 * `first` and `last` are the measure's first and last steps, and `struck` counts the notes both hands strike.
 * `rightTally` and `leftTally` are what finding the key needs from each hand's notes, and `busiest` counts the strikes of both hands together.
 * `marksDynamic` tells that a dynamic is marked in the measure, and `longestIrregularTuplet` is the most notes in one of its irregular tuplets.
 */
export type Part = Readonly<{
  first: Step;
  last: Step;
  struck: number;
  rightTally: KeyFinding.Tally;
  leftTally: KeyFinding.Tally;
  patterns: Patterns.Patterns;
  right: HandPart;
  left: HandPart;
  busiest: Busiest.Busiest;
  print: Print;
  removals: Removals;
  placement: Placement;
  marksDynamic: boolean;
  longestIrregularTuplet: number;
}>;

/** The part of a measure with the given steps, in time order, or nothing when it has none. */
export function ofSteps(steps: readonly Step[]): Part | undefined {
  const first = steps[0];
  const last = steps[steps.length - 1];
  return first === undefined || last === undefined
    ? undefined
    : partOf(steps, first, last);
}

function partOf(steps: readonly Step[], first: Step, last: Step): Part {
  return {
    first,
    last,
    struck: steps.flatMap((step) =>
      step.notes.filter((note) => !note.tiedFromPrevious),
    ).length,
    rightTally: KeyFinding.tally(inHand("RightHand", steps)),
    leftTally: KeyFinding.tally(inHand("LeftHand", steps)),
    patterns: Patterns.ofSteps(steps),
    right: PartHand.ofSteps("RightHand", steps),
    left: PartHand.ofSteps("LeftHand", steps),
    busiest: Busiest.ofTimes(steps.flatMap(strikeTimes)),
    print: Fingerprint.ofMeasure(steps),
    removals: Reworking.removalsOf(steps),
    placement: OctaveShift.placementOf(steps),
    marksDynamic: steps.some((step) => step.marksDynamic),
    longestIrregularTuplet: IrregularTuplets.longest(steps),
  };
}

function inHand(hand: Hand, steps: readonly Step[]): Step[] {
  return steps.map((step) => ({
    ...step,
    notes: step.notes.filter((note) => note.hand === hand),
  }));
}

/** The step's time once for each hand that strikes a note there. */
function strikeTimes(step: Step): number[] {
  return (["RightHand", "LeftHand"] satisfies Hand[])
    .filter((hand) =>
      step.notes.some((note) => note.hand === hand && !note.tiedFromPrevious),
    )
    .map(() => step.timestamp);
}
