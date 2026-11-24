/**
 * What the way of hearing the passage that the page follows holds at the cursor: what it expects, and how far each note lies from rest.
 * It is read from what the engine held after the cursor's note alone. A hand-written analysis has no engine snapshots, and so holds nothing here.
 */
import { keptRecently } from "#core/keptRecently.ts";
import { type Analysis, snapshotAt } from "#state/harmonicAnalysis/analysis.ts";
import { isEndOf } from "#state/harmonicAnalysis/analysisEnd.ts";
import {
  expectationsOf,
  tensionOf,
} from "#state/harmonicAnalysis/engine/output/toHearing.ts";
import type { TensionColumnFinder } from "#state/harmonicAnalysis/engine/output/toTension.ts";
import type { ExpectationShown } from "#state/harmonicAnalysis/hearing.ts";
import type { EventSnapshot } from "#state/harmonicAnalysis/record/analysisRecord.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysis/interpretations.ts";

/**
 * The id of the ranked reading the way of hearing followed at the event goes through, or undefined where it is the most likely way.
 * It is the reading that sets the way followed apart from the most likely one.
 */
export function rootFollowed(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
): string | undefined {
  return interpretationFollowed(analysis, eventIndex, chosenId)?.root
    ?.hypothesis.id;
}

/**
 * The expectations after the event of the most likely way of hearing, or of the likeliest that takes the ranked reading given.
 * Once the music has stopped, nothing more can come, so only the expectations it answered are left.
 */
export function expectationsAt(
  analysis: Analysis,
  eventIndex: number,
  throughId?: string,
): readonly ExpectationShown[] {
  const asked = { analysis, eventIndex, throughId };
  const all = remembered(expectationsKept, asked, expectationsOf) ?? [];
  return isEndOf(analysis, eventIndex)
    ? all.filter((each) => each.outcome !== "Open")
    : all;
}

/** Finds how far each event up to the given one lies from rest, as the most likely way of hearing, or the likeliest that takes the reading given, hears it then. */
export function tensionAt(
  analysis: Analysis,
  eventIndex: number,
  throughId?: string,
): TensionColumnFinder {
  const asked = { analysis, eventIndex, throughId };
  return remembered(tensionKept, asked, tensionOf) ?? noColumns;
}

const noColumns: TensionColumnFinder = () => undefined;

type Asked = Readonly<{
  analysis: Analysis;
  eventIndex: number;
  throughId: string | undefined;
}>;

/** By the record the analysis is read from, which holds the same at an event however far it has grown, or else by the analysis. */
type Kept<Value> = WeakMap<object, Map<string, Value>>;

const expectationsKept: Kept<readonly ExpectationShown[]> = new WeakMap();
/** How many events' values are kept, enough for the events around the cursor. */
const VALUES_KEPT = 16;
const tensionKept: Kept<TensionColumnFinder> = new WeakMap();

/** Works out a value from the snapshot after the event once, and keeps it while the event is among those most recently asked about, since the page asks for it again at every redraw. */
function remembered<Value>(
  kept: Kept<Value>,
  { analysis, eventIndex, throughId }: Asked,
  workOut: (snapshot: EventSnapshot, throughId?: string) => Value,
): Value | undefined {
  const snapshot = snapshotAt(analysis, eventIndex);
  if (snapshot === undefined) return undefined;
  const source = analysis.record ?? analysis;
  const known = kept.get(source) ?? new Map<string, Value>();
  kept.set(source, known);
  const key = `${eventIndex} ${throughId ?? ""}`;
  return keptRecently(known, key, VALUES_KEPT, () =>
    workOut(snapshot, throughId),
  );
}
