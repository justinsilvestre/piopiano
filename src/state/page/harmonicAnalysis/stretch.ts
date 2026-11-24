import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import {
  analysisOf,
  type Model,
  type Placement,
} from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import {
  firstEventFrom,
  onsetsOf,
} from "#state/page/harmonicAnalysis/onsets.ts";
import { scoreStepOf } from "#state/page/harmonicAnalysis/scoreSteps.ts";

/** The stretch of the passage the page draws: what is in view, and a margin on either side, in whole notes from the start of the passage. */
export type Stretch = Readonly<{ start: number; end: number }>;

/**
 * The stretch of the passage whose score is drawn, from the first event drawn to where the event after the last one drawn begins,
 * once the score has placed its steps and said what it drew.
 */
export function stretchInView(model: Model): Stretch | undefined {
  const { drawn, placement } = model;
  if (drawn === undefined || placement === undefined) return undefined;
  const analysis = analysisOf(model);
  const onsetAt = (index: number) =>
    analysis.events[index]?.onset ?? analysis.length;
  const leftOfEvent = (index: number) => eventLeft(analysis, placement, index);
  return {
    start: onsetAt(
      countEvents(analysis, (index) => leftOfEvent(index) < drawn.left),
    ),
    end: onsetAt(
      countEvents(analysis, (index) => leftOfEvent(index) <= drawn.right),
    ),
  };
}

/**
 * The indices of the events that begin within the stretch, from `from` up to but not including `to`: all of them when the stretch is unknown.
 * A stretch that reaches the end of the passage takes in the end of the music.
 */
export function eventsIn(
  analysis: Analysis,
  stretch: Stretch | undefined,
): Readonly<{ from: number; to: number }> {
  const onsets = onsetsOf(analysis);
  if (stretch === undefined) return { from: 0, to: onsets.length };
  return {
    from: firstEventFrom(onsets, stretch.start),
    to:
      stretch.end >= analysis.length
        ? onsets.length
        : firstEventFrom(onsets, stretch.end),
  };
}

/** Where the event is written on the score, in pixels, or past its end when the score has not placed the event's step. */
function eventLeft(
  analysis: Analysis,
  placement: Placement,
  eventIndex: number,
): number {
  const step = scoreStepOf(analysis, eventIndex);
  return placement.lefts[step] ?? Number.POSITIVE_INFINITY;
}

/** How many events from the first pass the test, for a test that holds for every event up to some point and for none after. */
function countEvents(
  analysis: Analysis,
  passes: (eventIndex: number) => boolean,
): number {
  let low = 0;
  let high = analysis.events.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (passes(middle)) low = middle + 1;
    else high = middle;
  }
  return low;
}
