/**
 * What an analysis holds true after a given event: each hypothesis proposed so far, with its span and its support.
 * The revisions of an analysis are gone through once and the result kept, so that asking about any event afterwards is quick.
 */
import { clamp } from "#core/basics.ts";
import {
  type Analysis,
  type Hypothesis,
  hypothesesOf,
  type Revision,
  type Span,
} from "#state/harmonicAnalysis/analysis.ts";
import { TOLERANCE } from "#state/harmonicAnalysis/position.ts";

export type Belief = Readonly<{
  hypothesis: Hypothesis;
  span: Span;
  /** From 0 to 1, relative to other hypotheses rather than a probability. */
  support: number;
  /** The index of the event at which the hypothesis was proposed. */
  emergedAt: number;
}>;

/** Support below this counts as set aside: still on record, but no longer a live reading. */
export const SET_ASIDE_BELOW = 0.15;

/** One revision of an event, with the support of its hypothesis before and after it. */
export type Change = Readonly<{
  eventIndex: number;
  revision: Revision;
  hypothesis: Hypothesis;
  before: number;
  after: number;
  /** The hypothesis's span once the event's revisions are made. */
  span: Span;
}>;

/** The hypotheses proposed up to and including the given event, in the order they were proposed. */
export function beliefsAt(
  analysis: Analysis,
  eventIndex: number,
): readonly Belief[] {
  return proposedBy(ledgerOf(analysis), eventIndex).flatMap(
    (entry) => beliefOf(analysis, entry.hypothesis.id, eventIndex) ?? [],
  );
}

/** What the analysis holds of one hypothesis after the given event, if it has been proposed by then. */
export function beliefOf(
  analysis: Analysis,
  hypothesisId: string,
  eventIndex: number,
): Belief | undefined {
  const { entries } = ledgerOf(analysis);
  const entry = entries.get(hypothesisId);
  const latest = entry && latestChangeAt(entry, eventIndex);
  if (entry === undefined || latest === undefined) return undefined;
  return {
    hypothesis: entry.hypothesis,
    span: spanAt(entries, entry, eventIndex),
    support: latest.after,
    emergedAt: entry.emergedAt,
  };
}

/**
 * The hypotheses proposed by the given event that are about some of the music in a stretch of it,
 * given in whole notes, in the order they were proposed.
 */
export function beliefsWithin(
  analysis: Analysis,
  eventIndex: number,
  stretch: Readonly<{ start: number; end: number }>,
): readonly Belief[] {
  return proposedBy(ledgerOf(analysis), eventIndex)
    .filter(
      ({ reach }) =>
        reach.start < stretch.end - TOLERANCE &&
        stretch.start < reach.end - TOLERANCE,
    )
    .flatMap(
      (entry) => beliefOf(analysis, entry.hypothesis.id, eventIndex) ?? [],
    );
}

/**
 * What the analysis holds after the given event of each of the given hypotheses that has been proposed by then.
 * It serves to ask about the same hypotheses at one event after another.
 */
export function beliefsAmong(
  analysis: Analysis,
  hypothesisIds: readonly string[],
  eventIndex: number,
): readonly Belief[] {
  return hypothesisIds.flatMap(
    (id) => beliefOf(analysis, id, eventIndex) ?? [],
  );
}

/** The revisions made at the given event, in order. */
export function changesAt(
  analysis: Analysis,
  eventIndex: number,
): readonly Change[] {
  return ledgerOf(analysis).changesByEvent[eventIndex] ?? [];
}

/** Every revision of one hypothesis up to and including the given event, oldest first. */
export function historyOf(
  analysis: Analysis,
  hypothesisId: string,
  eventIndex: number,
): readonly Change[] {
  const changes = ledgerOf(analysis).entries.get(hypothesisId)?.changes ?? [];
  return changes.filter((change) => change.eventIndex <= eventIndex);
}

/** The span with a definite end: its own, or the given time if it is still going on. */
export function spanUntil(
  span: Span,
  time: number,
): Readonly<{ start: number; end: number }> {
  return { start: span.start, end: span.end ?? time };
}

/** Everything the revisions of an analysis did to one hypothesis. */
type Entry = {
  hypothesis: Hypothesis;
  emergedAt: number;
  changes: (Change & { span: Span })[];
  /** The span the hypothesis's own revisions had given it after each change, if any had. */
  ownSpans: (Span | undefined)[];
  /** The whole stretch of music the hypothesis was ever about, which has no end while its span never got one. */
  reach: { start: number; end: number };
};

type Ledger = Readonly<{
  entries: ReadonlyMap<string, Entry>;
  /** The entries in the order their hypotheses were proposed. */
  inOrder: readonly Entry[];
  /** For each event, how many hypotheses had been proposed once it was heard. */
  proposedCounts: readonly number[];
  changesByEvent: readonly (readonly Change[])[];
}>;

const ledgers = new WeakMap<Analysis, Ledger>();
const wholePiece: Span = { start: 0, end: undefined };

function ledgerOf(analysis: Analysis): Ledger {
  const known = ledgers.get(analysis);
  if (known) return known;
  const entries = new Map<string, Entry>();
  const hypotheses = hypothesesOf(analysis);
  const changesByEvent = analysis.events.map((event, eventIndex) =>
    event.revisions.flatMap(
      (revision) => recorded(hypotheses, entries, revision, eventIndex) ?? [],
    ),
  );
  // A map lists its entries in the order they were added, which is the order the hypotheses were proposed in.
  const inOrder = [...entries.values()];
  const ledger = {
    entries,
    inOrder,
    proposedCounts: proposedCountsOf(analysis, inOrder),
    changesByEvent,
  };
  for (const entry of inOrder)
    entry.changes.forEach((change, position) => {
      change.span =
        entry.ownSpans[position] ?? spanAt(entries, entry, change.eventIndex);
    });
  for (const entry of inOrder) entry.reach = ownReachOf(analysis, entry);
  for (const entry of inOrder) widenBySharedSpan(entries, entry);
  ledgers.set(analysis, ledger);
  return ledger;
}

/** Makes one revision, unless its hypothesis is unknown. */
function recorded(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  entries: Map<string, Entry>,
  revision: Revision,
  eventIndex: number,
): Entry["changes"][number] | undefined {
  const hypothesis = hypotheses.get(revision.hypothesisId);
  if (hypothesis === undefined) return undefined;
  const entry = entries.get(hypothesis.id) ?? fresh(hypothesis, eventIndex);
  entries.set(hypothesis.id, entry);
  const before = entry.changes.at(-1)?.after ?? 0;
  const after = supportAfter(before, revision);
  const change = {
    eventIndex,
    revision,
    hypothesis,
    before,
    after,
    span: wholePiece,
  };
  entry.changes.push(change);
  entry.ownSpans.push(revision.span ?? entry.ownSpans.at(-1));
  return change;
}

function fresh(hypothesis: Hypothesis, eventIndex: number): Entry {
  return {
    hypothesis,
    emergedAt: eventIndex,
    changes: [],
    ownSpans: [],
    reach: { start: 0, end: Number.POSITIVE_INFINITY },
  };
}

function proposedCountsOf(
  analysis: Analysis,
  inOrder: readonly Entry[],
): number[] {
  let count = 0;
  return analysis.events.map((_, eventIndex) => {
    while (
      (inOrder[count]?.emergedAt ?? Number.POSITIVE_INFINITY) <= eventIndex
    )
      count += 1;
    return count;
  });
}

function proposedBy(ledger: Ledger, eventIndex: number): readonly Entry[] {
  const last = Math.min(eventIndex, ledger.proposedCounts.length - 1);
  return ledger.inOrder.slice(0, ledger.proposedCounts[last] ?? 0);
}

/** The position in an entry's changes of the last one made by the given event, or -1 if none was. */
function latestPositionAt(entry: Entry, eventIndex: number): number {
  let low = -1;
  let high = entry.changes.length - 1;
  // Most questions are about an event after the hypothesis's last revision.
  if ((entry.changes[high]?.eventIndex ?? 0) <= eventIndex) return high;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if ((entry.changes[middle]?.eventIndex ?? 0) <= eventIndex) low = middle;
    else high = middle - 1;
  }
  return low;
}

function latestChangeAt(entry: Entry, eventIndex: number): Change | undefined {
  return entry.changes[latestPositionAt(entry, eventIndex)];
}

/** A hypothesis's span after the given event: its own, or that of the hypothesis it shares a span with, or the whole piece. */
function spanAt(
  entries: ReadonlyMap<string, Entry>,
  entry: Entry,
  eventIndex: number,
): Span {
  const shared = entries.get(entry.hypothesis.sharesSpanWith ?? "");
  return (
    entry.ownSpans[latestPositionAt(entry, eventIndex)] ??
    (shared && shared.ownSpans[latestPositionAt(shared, eventIndex)]) ??
    wholePiece
  );
}

/**
 * The stretch covered by every span the hypothesis's own revisions gave it.
 * A span still going on reaches as far as the event that replaced it, or has no end if nothing did.
 */
function ownReachOf(analysis: Analysis, entry: Entry): Entry["reach"] {
  let start = Number.POSITIVE_INFINITY;
  let end = Number.NEGATIVE_INFINITY;
  entry.ownSpans.forEach((span, position) => {
    if (span === undefined) return;
    start = Math.min(start, span.start);
    const replacedAt = entry.changes.find(
      (_, later) => later > position && entry.ownSpans[later] !== span,
    )?.eventIndex;
    const replacedOnset =
      replacedAt === undefined
        ? Number.POSITIVE_INFINITY
        : (analysis.events[replacedAt]?.onset ?? Number.POSITIVE_INFINITY);
    end = Math.max(end, span.end ?? replacedOnset);
  });
  return { start, end };
}

/** Adds the reach of the hypothesis whose span this one shares, for as long as it had no span of its own. */
function widenBySharedSpan(entries: ReadonlyMap<string, Entry>, entry: Entry) {
  if (!entry.ownSpans.includes(undefined)) return;
  const shared = entries.get(entry.hypothesis.sharesSpanWith ?? "")?.reach ?? {
    start: 0,
    end: Number.POSITIVE_INFINITY,
  };
  entry.reach = {
    start: Math.min(entry.reach.start, shared.start),
    end: Math.max(entry.reach.end, shared.end),
  };
}

function supportAfter(before: number, revision: Revision): number {
  const gained = revision.evidence.reduce(
    (sum, evidence) => sum + evidence.weight,
    0,
  );
  return clamp(0, 1, Math.round((before + gained) * 100) / 100);
}
