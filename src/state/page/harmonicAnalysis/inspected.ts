/**
 * What the closer look shows besides a reading's own story: how far a chosen note lies from rest, one thing expected,
 * and, for the chosen reading, what it holds at rest and what it leaves open. All of it follows the way of hearing the page follows.
 */
import { type Analysis, snapshotAt } from "#state/harmonicAnalysis/analysis.ts";
import { restOf } from "#state/harmonicAnalysis/engine/output/toRest.ts";
import type {
  ExpectationShown,
  TensionColumn,
  TensionItem,
} from "#state/harmonicAnalysis/hearing.ts";
import * as Position from "#state/harmonicAnalysis/position.ts";
import {
  expectationsAt,
  rootFollowed,
} from "#state/page/harmonicAnalysis/hearing.ts";
import { tensionRow } from "#state/page/harmonicAnalysis/tension.ts";

export type TensionLook = Readonly<{
  place: string;
  column: TensionColumn;
  /** The same note under the most likely way of hearing, while the page follows another. */
  behind: TensionColumn | undefined;
}>;

/** How far the note at the given event lies from rest, as heard at the cursor, or undefined for a note not heard yet. */
export function tensionLookAt(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
  noteEvent: number,
): TensionLook | undefined {
  const row = tensionRow(analysis, eventIndex, chosenId);
  const column = row.columnAt(noteEvent);
  const onset = analysis.events[noteEvent]?.onset ?? 0;
  return (
    column && {
      place: Position.label(analysis, onset),
      column,
      behind: row.behindAt?.(noteEvent),
    }
  );
}

/** The expectation with the given id, as the way of hearing followed holds it, or else as the most likely way does. */
export function expectationLookAt(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
  expectationId: string,
): ExpectationShown | undefined {
  const rootId = rootFollowed(analysis, eventIndex, chosenId);
  const isIt = (each: ExpectationShown) => each.id === expectationId;
  return (
    expectationsAt(analysis, eventIndex, rootId).find(isIt) ??
    expectationsAt(analysis, eventIndex).find(isIt)
  );
}

export type ReadingHeld = Readonly<{
  /** Where the reading puts the point of rest, for a reading that puts one. */
  rest: string | undefined;
  /** How far from rest the reading stands at the latest note it covers, in what it counts of the note's tension. */
  distance: readonly TensionItem[];
  /** What the reading still expects. */
  open: readonly ExpectationShown[];
}>;

/** What the chosen reading holds at rest and leaves open at the cursor, or undefined where the analysis has no engine snapshots. */
export function readingHeldAt(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string,
): ReadingHeld | undefined {
  const snapshot = snapshotAt(analysis, eventIndex);
  if (snapshot === undefined) return undefined;
  const rootId = rootFollowed(analysis, eventIndex, chosenId);
  const isOwn = (item: TensionItem) => item.readingId === chosenId;
  const { columnAt } = tensionRow(analysis, eventIndex, chosenId);
  const latest = latestColumn(eventIndex, columnAt, (column) =>
    itemsOf(column).some(isOwn),
  );
  return {
    rest: restOf(snapshot.hypotheses.get(chosenId)),
    distance: latest === undefined ? [] : itemsOf(latest).filter(isOwn),
    open: expectationsAt(analysis, eventIndex, rootId).filter(
      (each) =>
        each.outcome === "Open" &&
        each.reasons.some((reason) => reason.readingId === chosenId),
    ),
  };
}

/** The column of the latest event up to the given one that passes the test, looking back from that event. */
function latestColumn(
  eventIndex: number,
  columnAt: (event: number) => TensionColumn | undefined,
  passes: (column: TensionColumn) => boolean,
): TensionColumn | undefined {
  for (let event = eventIndex; event >= 0; event--) {
    const column = columnAt(event);
    if (column !== undefined && passes(column)) return column;
  }
  return undefined;
}

function itemsOf(column: TensionColumn): readonly TensionItem[] {
  return [column.key, column.chord, column.notes].flatMap(
    (band) => band?.items ?? [],
  );
}
