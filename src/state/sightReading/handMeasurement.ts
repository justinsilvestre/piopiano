/** The stored form of the measurements of one hand's part of a candidate excerpt, which `measured.ts` works out. */
import { z } from "zod";
import type { Json } from "#core/json.ts";
import { float } from "#core/schema.ts";
import type { HandFit } from "#state/sightReading/level.ts";

export function encode(hand: HandFit): Json {
  return {
    span: hand.span,
    longestLeap: hand.longestLeap,
    notesPerMeasure: hand.notesPerMeasure,
    legerLines: hand.legerLines,
    isInUsualClef: hand.isInUsualClef,
    distinctPitches: hand.distinctPitches,
    repeatedMeasures: hand.repeatedMeasures,
    busiestHalfNote: hand.busiestHalfNote,
    shortestValue: hand.shortestValue,
    offBeatAlone: hand.offBeatAlone,
    movesWhileHolding: hand.movesWhileHolding,
    restShare: hand.restShare,
    silentDownbeats: hand.silentDownbeats,
    endsOnChromatic: hand.endsOnChromatic,
    endsOnLeadingNote: hand.endsOnLeadingNote,
    stepwiseShare: hand.stepwiseShare,
    commonestFigure: hand.commonestFigure,
    leadingRest: hand.leadingRest,
    startsOnTail: hand.startsOnTail,
    endsOnPickup: hand.endsOnPickup,
    endsMidRun: hand.endsMidRun,
    measurePrints: [...hand.measurePrints],
  };
}

export const schema = z.object({
  span: z.int(),
  longestLeap: z.int(),
  notesPerMeasure: float,
  legerLines: z.int(),
  isInUsualClef: z.boolean(),
  distinctPitches: z.int(),
  repeatedMeasures: z.int(),
  busiestHalfNote: z.int(),
  shortestValue: float,
  offBeatAlone: float,
  movesWhileHolding: z.int(),
  restShare: float,
  silentDownbeats: z.int(),
  endsOnChromatic: z.boolean(),
  endsOnLeadingNote: z.boolean(),
  stepwiseShare: float,
  commonestFigure: z.int(),
  leadingRest: float,
  startsOnTail: z.boolean(),
  endsOnPickup: z.boolean(),
  endsMidRun: z.boolean(),
  measurePrints: z.array(z.int()),
}) satisfies z.ZodType<HandFit>;
