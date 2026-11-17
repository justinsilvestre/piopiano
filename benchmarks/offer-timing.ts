/**
 * How soon the engine comes to offer the reading of a stretch the experts share: the first event after whose snapshot a live hypothesis holding
 * the reading covers part of the stretch heard so far. The stretch's whole time counts as offered by its own first event, within one beat after it,
 * by the stretch's end, later than that, or never.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { AgreedStretch } from "./agreed-readings.ts";
import { holds, type Target } from "./reading-standing.ts";
import { stretchesOf } from "./time-agreement.ts";

export type Timing =
  | "ByFirstEvent"
  | "WithinBeat"
  | "ByEnd"
  | "Later"
  | "Never";

export type TimingTally = Readonly<Record<Timing, number> & { time: number }>;

export type LayerTimings = Readonly<{ key: TimingTally; chord: TimingTally }>;

/** Each event's onset and the length of a beat in the time signature there, in whole notes. */
export type EventTimes = Readonly<{
  onsets: readonly number[];
  beats: readonly number[];
}>;

type Reading = Pick<Snapshot, "hypotheses">;

const NOTHING: TimingTally = {
  time: 0,
  ByFirstEvent: 0,
  WithinBeat: 0,
  ByEnd: 0,
  Later: 0,
  Never: 0,
};

const TOLERANCE = 1e-9;

export function offerTimingsOf(
  stretches: readonly AgreedStretch[],
  snapshots: readonly Reading[],
  events: EventTimes,
): LayerTimings {
  const tallies = { key: NOTHING, chord: NOTHING };
  for (const stretch of stretches) {
    const heard = stretchesOf(stretch, events.onsets);
    const first = heard[0]?.event;
    const last = heard.at(-1)?.event;
    if (first === undefined || last === undefined) continue;
    const offered = firstOfferedAt(snapshots, stretch.target, { first, last });
    const timing = timingOf(offered, { stretch, first, last, events });
    const layer = stretch.target.layer === "Key" ? "key" : "chord";
    const time = heard.reduce((sum, each) => sum + each.length, 0);
    tallies[layer] = added(tallies[layer], timing, time);
  }
  return tallies;
}

/** The first event at whose snapshot a live hypothesis holding the target covers an event of the stretch heard by then. */
function firstOfferedAt(
  snapshots: readonly Reading[],
  target: Target,
  { first, last }: Readonly<{ first: number; last: number }>,
): number | undefined {
  const candidates = [...(snapshots.at(-1)?.hypotheses.values() ?? [])].filter(
    (each) => each.start <= last && holds(each, target),
  );
  let found: number | undefined;
  for (const { id, start } of candidates)
    for (
      let at = Math.max(first, start);
      at < (found ?? snapshots.length);
      at++
    ) {
      const then = snapshots[at]?.hypotheses.get(id);
      if (then && isOfferedFor(then, target, Math.min(last, at), first)) {
        found = at;
        break;
      }
    }
  return found;
}

/** Whether the hypothesis is live, holds the target, and covers an event from `first` to `upTo`. */
function isOfferedFor(
  hypothesis: Hypothesis,
  target: Target,
  upTo: number,
  first: number,
): boolean {
  return (
    isLive(hypothesis) &&
    holds(hypothesis, target) &&
    hypothesis.start <= upTo &&
    (hypothesis.end === undefined || hypothesis.end > first)
  );
}

function timingOf(
  offered: number | undefined,
  {
    stretch,
    first,
    last,
    events,
  }: Readonly<{
    stretch: AgreedStretch;
    first: number;
    last: number;
    events: EventTimes;
  }>,
): Timing {
  if (offered === undefined) return "Never";
  if (offered <= first) return "ByFirstEvent";
  const beatEnd = stretch.onset + (events.beats[first] ?? 0);
  if ((events.onsets[offered] ?? Infinity) <= beatEnd + TOLERANCE)
    return "WithinBeat";
  return offered <= last ? "ByEnd" : "Later";
}

function added(tally: TimingTally, timing: Timing, time: number): TimingTally {
  return { ...tally, time: tally.time + time, [timing]: tally[timing] + time };
}

export function summedTimings(all: readonly TimingTally[]): TimingTally {
  return all.reduce(
    (sum, each) => ({
      time: sum.time + each.time,
      ByFirstEvent: sum.ByFirstEvent + each.ByFirstEvent,
      WithinBeat: sum.WithinBeat + each.WithinBeat,
      ByEnd: sum.ByEnd + each.ByEnd,
      Later: sum.Later + each.Later,
      Never: sum.Never + each.Never,
    }),
    NOTHING,
  );
}
