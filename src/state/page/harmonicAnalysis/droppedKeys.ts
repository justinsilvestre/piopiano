/**
 * Traces of keys offered earlier and dropped since: where a key the analysis once held among its two likeliest no longer has a bar,
 * the key row keeps a light trace of it over the music it was offered for, saying why it was offered, where it was dropped, and how that music is heard now.
 */
import {
  type Analysis,
  type Evidence,
  hypothesisOf,
  type RevisionKind,
  rankingsAt,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefsAt,
  type Change,
  heardUntil,
  historyOf,
  spanUntil,
} from "#state/harmonicAnalysis/belief.ts";
import * as Position from "#state/harmonicAnalysis/position.ts";
import { type Shown, shownAt } from "#state/page/harmonicAnalysis/barsShown.ts";
import { keyNamedAgainst } from "#state/page/harmonicAnalysis/modeChanges.ts";
import {
  isKeyHypothesis,
  prominentKeyFinder,
} from "#state/page/harmonicAnalysis/prominentKeys.ts";
import type { Stretch } from "#state/page/harmonicAnalysis/stretch.ts";
import {
  subtractedSpans,
  type TimeSpan,
} from "#state/page/harmonicAnalysis/timeSpans.ts";

/** What the trace of a dropped key says, with the shorter forms of its label from the widest down. */
export type DroppedKey = Readonly<{
  label: string;
  labelForms: readonly string[];
  reason: string;
}>;

/** A stretch a key no longer has a bar over, with where it was first offered and where it was last dropped. */
type Trace = Readonly<{
  belief: Belief;
  span: TimeSpan;
  offered: Change | undefined;
  dropped: Change | undefined;
}>;

/** A dropped key's stretch shorter than this, in measures, is left without a trace, since a sliver would only crowd the row. A constant for showing. */
const SHORTEST_TRACE = 1;

/** The kinds of change that rule a key out or take music from it. */
const DROPPING: readonly RevisionKind[] = [
  "Closure",
  "Resegmentation",
  "Boundary",
];

/** The bars shown in the key lane at an event, followed by the traces of the keys dropped by then, over the stretch where one is given. */
export function withDroppedKeys(
  analysis: Analysis,
  eventIndex: number,
  shown: readonly Shown[],
  stretch?: Stretch,
): readonly Shown[] {
  const until = heardUntil(analysis, eventIndex);
  const held = shown.map(({ belief }) => ({
    ...spanUntil(belief.span, until),
    label: belief.hypothesis.label,
  }));
  const isProminent = prominentKeyFinder(analysis, eventIndex);
  const traces = beliefsAt(analysis, eventIndex)
    .filter(
      ({ hypothesis }) =>
        isKeyHypothesis(hypothesis) && isProminent(hypothesis.id),
    )
    .flatMap((belief) => {
      const history = historyOf(analysis, belief.hypothesis.id, eventIndex);
      return subtractedSpans(
        offeredSpanOf(analysis, history, eventIndex),
        held.filter((each) => each.label === belief.hypothesis.label),
      )
        .filter(
          (span) =>
            span.end - span.start >= SHORTEST_TRACE * analysis.measureLength,
        )
        .map((span) => ({
          belief,
          span,
          offered: history[0],
          dropped: [...history].reverse().find(isDropping),
        }));
    });
  return [
    ...shown,
    ...joinedOverlaps(traces)
      .filter((trace) => isWithin(trace.span, stretch))
      .map((trace) => shownOf(analysis, eventIndex, trace)),
  ];
}

/** The traces a key has left by the given event, each with the music it covers, for the closer look at that key. */
export function droppedStretchesOf(
  analysis: Analysis,
  eventIndex: number,
  hypothesisId: string,
): readonly Readonly<{ place: string; reason: string }>[] {
  const keys = shownAt(analysis, eventIndex)
    .filter(({ hypothesis }) => hypothesis.layer === "Key")
    .map((belief) => ({ belief, isDerived: false }));
  return withDroppedKeys(analysis, eventIndex, keys).flatMap(
    ({ belief, dropped }) =>
      dropped !== undefined && belief.hypothesis.id === hypothesisId
        ? [
            {
              place: Position.spanLabel(
                analysis,
                spanUntil(belief.span, belief.span.start),
              ),
              reason: dropped.reason,
            },
          ]
        : [],
  );
}

/** The stretch the key covered at any event up to the given one while it was offered, from its earliest start to its latest end. */
function offeredSpanOf(
  analysis: Analysis,
  history: readonly Change[],
  eventIndex: number,
): TimeSpan {
  const ends = history.map(
    (change, index) =>
      change.span.end ??
      heardUntil(
        analysis,
        (history[index + 1]?.eventIndex ?? eventIndex + 1) - 1,
      ),
  );
  return {
    start: Math.min(...history.map((change) => change.span.start)),
    end: Math.max(...ends),
  };
}

function isDropping({ revision }: Change): boolean {
  return DROPPING.includes(revision.kind) || revision.standing === "SetAside";
}

/**
 * The traces with those that name the same key over overlapping music joined into one: offered where the first of them was,
 * and dropped where the last of them was, standing for the key dropped last.
 */
function joinedOverlaps(traces: readonly Trace[]): readonly Trace[] {
  const joined: Trace[] = [];
  for (const trace of [...traces].sort((a, b) => a.span.start - b.span.start)) {
    const index = joined.findIndex(
      (other) =>
        other.belief.hypothesis.label === trace.belief.hypothesis.label &&
        other.span.end > trace.span.start,
    );
    const other = joined[index];
    if (other === undefined) joined.push(trace);
    else joined[index] = joinedTrace(other, trace);
  }
  return joined;
}

function joinedTrace(first: Trace, second: Trace): Trace {
  const dropIndex = (trace: Trace) => trace.dropped?.eventIndex ?? -1;
  const offerIndex = (trace: Trace) =>
    trace.offered?.eventIndex ?? Number.POSITIVE_INFINITY;
  const later = dropIndex(second) > dropIndex(first) ? second : first;
  return {
    belief: later.belief,
    span: {
      start: Math.min(first.span.start, second.span.start),
      end: Math.max(first.span.end, second.span.end),
    },
    offered:
      offerIndex(second) < offerIndex(first) ? second.offered : first.offered,
    dropped: later.dropped,
  };
}

function isWithin(span: TimeSpan, stretch: Stretch | undefined): boolean {
  return (
    stretch === undefined ||
    (span.end > stretch.start && span.start < stretch.end)
  );
}

function shownOf(analysis: Analysis, eventIndex: number, trace: Trace): Shown {
  const { label } = trace.belief.hypothesis;
  return {
    belief: { ...trace.belief, span: trace.span },
    isDerived: false,
    dropped: {
      label: `${label} at first`,
      labelForms: [
        ...new Set([`${label} at first`, `${keySymbolOf(label)} at first`]),
      ],
      reason: [
        offeredSentence(analysis, trace),
        trace.dropped &&
          `Dropped at ${placeOf(analysis, trace.dropped.eventIndex)}.`,
        nowSentence(analysis, eventIndex, trace.span, label),
      ]
        .filter(Boolean)
        .join(" "),
    },
  };
}

/** Why the key was offered and where, looking back where that was after the trace, or else where it was offered and that it was still heard there. */
function offeredSentence(analysis: Analysis, trace: Trace): string | undefined {
  const { offered } = trace;
  if (offered === undefined) return undefined;
  const place = placeOf(analysis, offered.eventIndex);
  const onset = analysis.events[offered.eventIndex]?.onset ?? 0;
  if (onset < trace.span.start)
    return `${trace.belief.hypothesis.label} was offered at ${place} and was still heard here at the time.`;
  // A key offered after the music of its trace was offered looking back, and its finding speaks of that music as "here".
  const when =
    onset >= trace.span.end
      ? `Offered at ${place}, looking back on this music`
      : `Offered at ${place}`;
  const finding = findingOf(offered.revision.evidence);
  return finding === undefined ? `${when}.` : `${when}: ${lowerFirst(finding)}`;
}

function findingOf(evidence: readonly Evidence[]): string | undefined {
  const first = evidence.find((each) => each.kind === "Finding");
  return first?.kind === "Finding" ? first.finding : undefined;
}

/**
 * How the best path of keys hears the trace's music at the event, where the analysis ranks keys,
 * naming a key with the same tonic as the dropped key as the mode of it, as "C minor, the minor mode of C major".
 */
function nowSentence(
  analysis: Analysis,
  eventIndex: number,
  span: TimeSpan,
  dropped: string,
): string | undefined {
  const onsetOf = (event: number) =>
    analysis.events[event]?.onset ?? analysis.length;
  const labels = (rankingsAt(analysis, eventIndex)?.Key?.best ?? [])
    .filter(
      (segment) =>
        onsetOf(segment.from) < span.end && onsetOf(segment.to) > span.start,
    )
    .flatMap((segment) => hypothesisOf(analysis, segment.id)?.label ?? []);
  const keys = [...new Set(labels)].map((key) => keyNamedAgainst(key, dropped));
  return keys.length === 0
    ? undefined
    : `This music is now heard in ${keys.join(" and ")}.`;
}

function placeOf(analysis: Analysis, eventIndex: number): string {
  return lowerFirst(
    Position.label(analysis, analysis.events[eventIndex]?.onset ?? 0),
  );
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** A key named as the numerals' keys are, "G" for G major and "Gm" for G minor, or the label as it is. */
function keySymbolOf(label: string): string {
  return label.replace(/^([A-G][♯♭𝄪𝄫]*) (major|minor)$/u, (_, tonic, mode) =>
    mode === "minor" ? `${tonic}m` : tonic,
  );
}
