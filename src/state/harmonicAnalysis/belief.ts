/** What an analysis holds true after a given event: each hypothesis proposed so far, with its span and its support. */
import { clamp } from "#core/basics.ts";
import type {
  Analysis,
  Hypothesis,
  Revision,
  Span,
} from "#state/harmonicAnalysis/analysis.ts";

export type Belief = Readonly<{
  hypothesis: Hypothesis;
  span: Span;
  /** From 0 to 1, relative to other hypotheses rather than a probability. */
  support: number;
  /** The index of the event at which the hypothesis was proposed. */
  emergedAt: number;
  /** Whether the notes have ruled the hypothesis out, as opposed to its support having fallen. */
  isRuledOut: boolean;
}>;

/** Support below this counts as set aside: still on record, but no longer a live hypothesis. */
export const SET_ASIDE_BELOW = 0.15;

/** One revision of an event, with the support of its hypothesis before and after it. */
export type Change = Readonly<{
  eventIndex: number;
  revision: Revision;
  hypothesis: Hypothesis;
  before: number;
  after: number;
  /** The hypothesis's span once the revision is made. */
  span: Span;
}>;

/** The hypotheses proposed up to and including the given event, in the order they were proposed. */
export function beliefsAt(
  analysis: Analysis,
  eventIndex: number,
): readonly Belief[] {
  return replay(analysis, eventIndex).beliefs;
}

/** The revisions made at the given event, in order. */
export function changesAt(
  analysis: Analysis,
  eventIndex: number,
): readonly Change[] {
  return replay(analysis, eventIndex).changes.filter(
    (change) => change.eventIndex === eventIndex,
  );
}

/** Every revision of one hypothesis up to and including the given event, oldest first. */
export function historyOf(
  analysis: Analysis,
  hypothesisId: string,
  eventIndex: number,
): readonly Change[] {
  return replay(analysis, eventIndex).changes.filter(
    (change) => change.hypothesis.id === hypothesisId,
  );
}

/** The time up to which the passage has been heard at an event: the onset of the next event, or the end of the passage. */
export function heardUntil(analysis: Analysis, eventIndex: number): number {
  return analysis.events[eventIndex + 1]?.onset ?? analysis.length;
}

/** The span with a definite end: its own, or the given time if it is still going on. */
export function spanUntil(
  span: Span,
  time: number,
): Readonly<{ start: number; end: number }> {
  return { start: span.start, end: span.end ?? time };
}

type Held = {
  span: Span | undefined;
  support: number;
  emergedAt: number;
  isRuledOut: boolean;
};

const replays = new WeakMap<Analysis, Map<number, Replayed>>();

type Replayed = ReturnType<typeof replayed>;

/** The beliefs and revisions up to the given event, worked out once for each event of an analysis. */
function replay(analysis: Analysis, eventIndex: number): Replayed {
  const known = replays.get(analysis) ?? new Map<number, Replayed>();
  replays.set(analysis, known);
  const found = known.get(eventIndex) ?? replayed(analysis, eventIndex);
  known.set(eventIndex, found);
  return found;
}

/** Applies every revision up to the given event, and returns the resulting beliefs with a record of each revision. */
function replayed(analysis: Analysis, eventIndex: number) {
  const held = new Map<string, Held>();
  const hypotheses = new Map(
    analysis.hypotheses.map((hypothesis) => [hypothesis.id, hypothesis]),
  );
  const pending: (Omit<Change, "span"> & { ownSpan: Span | undefined })[] = [];
  analysis.events.slice(0, eventIndex + 1).forEach((event, index) => {
    for (const revision of event.revisions) {
      const hypothesis = hypotheses.get(revision.hypothesisId);
      if (hypothesis === undefined) continue;
      const earlier = held.get(hypothesis.id);
      const before = earlier?.support ?? 0;
      const after = supportAfter(before, revision);
      const ownSpan = revision.span ?? earlier?.span;
      held.set(hypothesis.id, {
        span: ownSpan,
        support: after,
        emergedAt: earlier?.emergedAt ?? index,
        isRuledOut: revision.kind === "Closure",
      });
      pending.push({
        eventIndex: index,
        revision,
        hypothesis,
        before,
        after,
        ownSpan,
      });
    }
  });
  const spanOf = (hypothesis: Hypothesis, ownSpan: Span | undefined): Span =>
    ownSpan ??
    held.get(hypothesis.sharesSpanWith ?? "")?.span ?? {
      start: 0,
      end: undefined,
    };
  return {
    beliefs: [...held].flatMap(([id, { span, ...rest }]) => {
      const hypothesis = hypotheses.get(id);
      return hypothesis === undefined
        ? []
        : [{ hypothesis, span: spanOf(hypothesis, span), ...rest }];
    }) satisfies Belief[],
    changes: pending.map(({ ownSpan, ...change }) => ({
      ...change,
      span: spanOf(change.hypothesis, ownSpan),
    })) satisfies Change[],
  };
}

function supportAfter(before: number, revision: Revision): number {
  if (revision.support !== undefined) return revision.support;
  const gained = revision.evidence.reduce(
    (sum, evidence) =>
      sum + (evidence.kind === "Weighed" ? evidence.weight : 0),
    0,
  );
  return clamp(0, 1, Math.round((before + gained) * 100) / 100);
}
