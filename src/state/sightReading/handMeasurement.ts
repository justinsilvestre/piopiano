/** The stored form of the measurements of one hand's part of a candidate excerpt, which `measured.ts` works out. */
import * as D from "#core/decode.ts";
import type { Json } from "#core/json.ts";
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

export const decoder: D.Decoder<HandFit> = D.combine({
  span: D.field("span", D.int),
  longestLeap: D.field("longestLeap", D.int),
  notesPerMeasure: D.field("notesPerMeasure", D.float),
  legerLines: D.field("legerLines", D.int),
  isInUsualClef: D.field("isInUsualClef", D.bool),
  distinctPitches: D.field("distinctPitches", D.int),
  repeatedMeasures: D.field("repeatedMeasures", D.int),
  busiestHalfNote: D.field("busiestHalfNote", D.int),
  shortestValue: D.field("shortestValue", D.float),
  offBeatAlone: D.field("offBeatAlone", D.float),
  movesWhileHolding: D.field("movesWhileHolding", D.int),
  restShare: D.field("restShare", D.float),
  silentDownbeats: D.field("silentDownbeats", D.int),
  endsOnChromatic: D.field("endsOnChromatic", D.bool),
  endsOnLeadingNote: D.field("endsOnLeadingNote", D.bool),
  stepwiseShare: D.field("stepwiseShare", D.float),
  commonestFigure: D.field("commonestFigure", D.int),
  leadingRest: D.field("leadingRest", D.float),
  startsOnTail: D.field("startsOnTail", D.bool),
  endsOnPickup: D.field("endsOnPickup", D.bool),
  endsMidRun: D.field("endsMidRun", D.bool),
  measurePrints: D.field("measurePrints", D.list(D.int)),
});
