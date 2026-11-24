/**
 * Where two experts read a stretch differently, whether the analysis keeps both of their readings among the hypotheses the screen shows, one, or neither.
 * A cadential six-four written as a tonic six-four by one expert and as the dominant by the other is not a difference.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type Hypothesis,
  isChordReading,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { ComparedSpan } from "../analysts/analyst-comparison.ts";
import type { TimedLabel } from "../references/roman-text-timeline.ts";
import { isSameKey, readsChordReadingAs } from "./same-reading.ts";
import { isShownAt } from "./shown-at.ts";
import { stretchesOf } from "./time-agreement.ts";

/** Time in whole notes over which the experts differ, and how much of it the analysis keeps both readings, one, or neither. */
export type DifferenceTally = Readonly<{
  time: number;
  both: number;
  one: number;
  neither: number;
}>;

/** The tallies for keys and for chords (root and triad quality). */
export type LayerDifferences = Readonly<{
  key: DifferenceTally;
  chord: DifferenceTally;
}>;

/** In hindsight, from the passage's last snapshot, and at the time, from the snapshot at the last event that begins within each stretch. */
export type Differences = Readonly<{
  hindsight: LayerDifferences;
  atTheTime: LayerDifferences;
}>;

type Reading = Pick<Snapshot, "hypotheses" | "rankings">;
type Layer = keyof LayerDifferences;

const NOTHING: DifferenceTally = { time: 0, both: 0, one: 0, neither: 0 };

/** The differences over the compared spans, given every snapshot of the passage, one per event, and each event's onset. */
export function differencesOf(
  spans: readonly ComparedSpan[],
  snapshots: readonly Reading[],
  eventOnsets: readonly number[],
): Differences {
  const last = snapshots.at(-1);
  const each = spans.map((span) => {
    const stretches = stretchesOf(
      { onset: span.start, end: span.end },
      eventOnsets,
    );
    const atTheTime = snapshots[stretches.at(-1)?.event ?? -1];
    const tallies = (reading: Reading | undefined) => ({
      key: span.key ? NOTHING : tallyOf(span, "key", { reading, stretches }),
      chord: isSameChord(span)
        ? NOTHING
        : tallyOf(span, "chord", { reading, stretches }),
    });
    return { hindsight: tallies(last), atTheTime: tallies(atTheTime) };
  });
  return summedDifferences(each);
}

export function summedDifferences(all: readonly Differences[]): Differences {
  const sum = (moment: keyof Differences, layer: Layer) =>
    all.reduce((total, each) => added(total, each[moment][layer]), NOTHING);
  return {
    hindsight: {
      key: sum("hindsight", "key"),
      chord: sum("hindsight", "chord"),
    },
    atTheTime: {
      key: sum("atTheTime", "key"),
      chord: sum("atTheTime", "chord"),
    },
  };
}

const isSameChord = (span: ComparedSpan) =>
  span.chord || span.disagreement === "CadentialSixFour";

function tallyOf(
  span: ComparedSpan,
  layer: Layer,
  {
    reading,
    stretches,
  }: Readonly<{
    reading: Reading | undefined;
    stretches: ReturnType<typeof stretchesOf>;
  }>,
): DifferenceTally {
  const live = [...(reading?.hypotheses.values() ?? [])];
  let tally = NOTHING;
  for (const { event, length } of stretches) {
    const covering = live.filter(
      (each) => reading !== undefined && isShownAt(reading, each, event),
    );
    const kept = [span.first, span.second].filter((label) =>
      covering.some((each) => readsAs(each, label, layer, event)),
    ).length;
    tally = added(tally, {
      time: length,
      both: kept === 2 ? length : 0,
      one: kept === 1 ? length : 0,
      neither: kept === 0 ? length : 0,
    });
  }
  return tally;
}

function readsAs(
  hypothesis: Hypothesis,
  label: TimedLabel,
  layer: Layer,
  event: number,
) {
  if (layer === "key")
    return hypothesis.kind === "Key" && isSameKey(hypothesis.key, label.key);
  return (
    isChordReading(hypothesis) && readsChordReadingAs(hypothesis, label, event)
  );
}

function added(one: DifferenceTally, other: DifferenceTally): DifferenceTally {
  return {
    time: one.time + other.time,
    both: one.both + other.both,
    one: one.one + other.one,
    neither: one.neither + other.neither,
  };
}
