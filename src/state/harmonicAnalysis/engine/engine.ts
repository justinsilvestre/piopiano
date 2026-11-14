/**
 * The analysis engine. At each event it adds the ways the event can be heard to the chart of span options,
 * then works out which hypotheses some consistent interpretation of everything so far still holds, and how much of its pattern's definition each meets.
 * It does not rank interpretations; whether and how to rank them is still to be designed.
 */
import {
  emptyChart,
  extendChart,
} from "#state/harmonicAnalysis/engine/chart.ts";
import {
  type Hypothesis,
  hypothesesOf,
} from "#state/harmonicAnalysis/engine/hypotheses.ts";
import { livenessAt } from "#state/harmonicAnalysis/engine/liveness.ts";
import {
  type Heard,
  heardUpTo,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type { Observations } from "#state/harmonicAnalysis/observations/observations.ts";

/** What the engine holds after an event: the hypotheses some consistent interpretation still holds, by id. */
export type Snapshot = Readonly<{
  heard: Heard;
  hypotheses: ReadonlyMap<string, Hypothesis>;
}>;

/** The engine's snapshot after each event of the passage, in order. */
export function analyse(observations: Observations): readonly Snapshot[] {
  const chart = emptyChart();
  return observations.events.map((_, eventIndex) => {
    const heard = heardUpTo(observations, eventIndex);
    extendChart(chart, heard);
    return {
      heard,
      hypotheses: hypothesesOf(chart, livenessAt(chart, eventIndex), heard),
    };
  });
}
