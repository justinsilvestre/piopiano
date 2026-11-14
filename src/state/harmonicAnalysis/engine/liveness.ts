/**
 * Which states of the chart are still part of some valid way of hearing everything heard so far:
 * those at the latest event, and those that lead to a live state at the event after.
 * Worked out backward from the latest event, with how long each live state's span and key can last.
 */
import type {
  Chart,
  ChartState,
} from "#state/harmonicAnalysis/engine/chart.ts";
import type { SpanOption } from "#state/harmonicAnalysis/engine/spanOption.ts";
import { keyId } from "#state/harmonicAnalysis/patterns/key.ts";

/** An end not known yet: the span or key can last to the latest event and beyond. */
export const STILL_GOING = Number.POSITIVE_INFINITY;

export type Liveness = Readonly<{
  /** The live states, each with the latest event at which the key it is in can give way to another, or `STILL_GOING`. */
  keyEndOf: ReadonlyMap<ChartState, number>;
  /** For each span option in a live state, the latest event at which its span can end with the next one beginning, or `STILL_GOING`. */
  endOf: ReadonlyMap<SpanOption, number>;
}>;

export function livenessAt(chart: Chart, latest: number): Liveness {
  const keyEndOf = new Map<ChartState, number>();
  const endOf = new Map<SpanOption, number>();
  for (const state of chart.statesAt[latest] ?? []) {
    keyEndOf.set(state, STILL_GOING);
    endOf.set(state.option, STILL_GOING);
  }
  for (let event = latest; event > 0; event--)
    for (const state of chart.statesAt[event] ?? []) {
      const keyEnd = keyEndOf.get(state);
      if (keyEnd === undefined) continue;
      for (const before of state.before) {
        const isNewSpan = before.option !== state.option;
        // A state whose span goes on has its span's end set already, from a later state.
        const isSameKey = keyId(before.option.key) === keyId(state.option.key);
        keyEndOf.set(
          before,
          Math.max(keyEndOf.get(before) ?? event, isSameKey ? keyEnd : event),
        );
        if (isNewSpan)
          endOf.set(
            before.option,
            Math.max(endOf.get(before.option) ?? event, event),
          );
      }
    }
  return { keyEndOf, endOf };
}
