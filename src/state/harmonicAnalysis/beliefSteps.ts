/**
 * What an analysis holds after each event, worked out once from the events' revisions.
 * A hypothesis's span, standing, and fit are those of its latest revision that states them.
 * Each hypothesis keeps the history of what it held, so that what the analysis holds after an event is put together only when asked for,
 * and the memory kept grows with the number of revisions rather than with the number of events times the number of hypotheses.
 */
import { clamp } from "#core/basics.ts";
import {
  type Analysis,
  type Hypothesis,
  hypothesisAt,
  hypothesisOf,
  likelihoodsAt,
  type Revision,
  rankingsAt,
  type Span,
  type Standing,
} from "#state/harmonicAnalysis/analysis.ts";
import type { Belief, Change } from "#state/harmonicAnalysis/belief.ts";
import {
  emptyPlaces,
  idsPlacedWithin,
  type Places,
  placed,
  placedUpTo,
} from "#state/harmonicAnalysis/beliefPlaces.ts";

/** What the analysis holds after one event. */
export type Step = Readonly<{
  beliefs: readonly Belief[];
  beliefOf: ReadonlyMap<string, Belief>;
}>;

type Held = Readonly<{
  span: Span | undefined;
  /** The sum of the weights of the hypothesis's evidence so far, kept between 0 and 1. */
  weighed: number;
  standing: Standing;
  fit: number | undefined;
  emergedAt: number;
}>;

/** What a hypothesis held after each event that revised it, oldest first. */
type History = { eventIndex: number; held: Held }[];

/**
 * What has been worked out of one analysis so far, up to and including `builtUpTo`.
 * It holds nothing that depends on how far the analysis goes, so one index serves every analysis read from the same record.
 */
type Index = {
  builtUpTo: number;
  latest: Map<string, Held>;
  histories: Map<string, History>;
  /** The hypotheses in the order they were proposed, with the event each was proposed at. */
  order: string[];
  emergedAt: number[];
  changes: (readonly Change[])[];
  changesOf: Map<string, Change[]>;
  places: Places;
};

/** The steps put together most recently, latest last. Each analysis keeps its own, as its steps describe each hypothesis as it stands after its last event. */
type Recent = (readonly [number, Step])[];

/** In an analysis that leaves standing to the weights of the evidence, a hypothesis whose weights add up to less than this is set aside. The size is a choice, not from a source. */
const SET_ASIDE_BELOW = 0.15;

/** How many steps are kept once put together, enough for the events around the cursor. */
const STEPS_KEPT = 4;

const NOTHING_HELD: Step = { beliefs: [], beliefOf: new Map() };

/** By the record the analysis is read from, or else by the analysis. */
const indexes = new WeakMap<object, Index>();
const recentSteps = new WeakMap<Analysis, Recent>();
const recentShortfalls = new WeakMap<
  object,
  (readonly [number, ReadonlyMap<string, number>])[]
>();

/** What the analysis holds after the given event, or after the last event if the passage ends sooner, or nothing before the first. */
export function stepAt(analysis: Analysis, eventIndex: number): Step {
  const at = Math.min(eventIndex, analysis.events.length - 1);
  if (at < 0) return NOTHING_HELD;
  const index = indexUpTo(analysis, at);
  const recent = recentOf(analysis);
  const kept = recent.find(([each]) => each === at)?.[1];
  if (kept !== undefined) return kept;
  const step = stepPutTogether(analysis, index, at);
  recent.push([at, step]);
  if (recent.length > STEPS_KEPT) recent.shift();
  return step;
}

/** The belief in one hypothesis after the given event, if it has been proposed by then. */
export function beliefAfter(
  analysis: Analysis,
  hypothesisId: string,
  eventIndex: number,
): Belief | undefined {
  const at = Math.min(eventIndex, analysis.events.length - 1);
  if (at < 0) return undefined;
  const index = indexUpTo(analysis, at);
  const kept = recentOf(analysis).find(([each]) => each === at)?.[1];
  if (kept !== undefined) return kept.beliefOf.get(hypothesisId);
  const hypothesis = hypothesisOf(analysis, hypothesisId);
  const shortfalls = shortfallsKeptAfter(analysis, at);
  const shortfall = (id: string) => shortfalls.get(id);
  return hypothesis && beliefFinder(analysis, index, at, shortfall)(hypothesis);
}

/** How likely one hypothesis is after the given event, as its belief gives it, if it has been proposed by then. */
export function likelihoodAfter(
  analysis: Analysis,
  hypothesisId: string,
  eventIndex: number,
): number | undefined {
  const at = Math.min(eventIndex, analysis.events.length - 1);
  if (at < 0) return undefined;
  const held = heldAt(indexUpTo(analysis, at), hypothesisId, at);
  return held && likelihoodOf(analysis, hypothesisId, held, at);
}

/**
 * The beliefs after the given event in the hypotheses proposed by then whose spans reach into the stretch, in the order they were proposed.
 * A span still going on reaches as far as the passage has been heard.
 */
export function beliefsWithin(
  analysis: Analysis,
  eventIndex: number,
  stretch: Readonly<{ start: number; end: number }>,
): readonly Belief[] {
  const at = Math.min(eventIndex, analysis.events.length - 1);
  if (at < 0) return [];
  const index = indexUpTo(analysis, at);
  const until = analysis.events[at + 1]?.onset ?? analysis.length;
  const end = Math.min(stretch.end, until);
  const onset = analysis.events[at]?.onset ?? 0;
  const ids = idsPlacedWithin(
    index.places,
    Math.min(stretch.start, onset),
    end,
  );
  const shortfalls = shortfallsKeptAfter(analysis, at);
  const beliefOf = beliefFinder(analysis, index, at, (id) =>
    shortfalls.get(id),
  );
  return [...ids]
    .sort(
      (first, second) =>
        (index.places.orderOf.get(first) ?? 0) -
        (index.places.orderOf.get(second) ?? 0),
    )
    .flatMap((id) => {
      const hypothesis = hypothesisOf(analysis, id);
      const belief = hypothesis && beliefOf(hypothesis);
      if (belief === undefined) return [];
      const reach = belief.span.end ?? until;
      return belief.span.start <= end && reach >= stretch.start ? [belief] : [];
    });
}

/** The standing of one hypothesis after the given event, if it has been proposed by then. */
export function standingAfter(
  analysis: Analysis,
  hypothesisId: string,
  eventIndex: number,
): Standing | undefined {
  const at = Math.min(eventIndex, analysis.events.length - 1);
  if (at < 0) return undefined;
  return heldAt(indexUpTo(analysis, at), hypothesisId, at)?.standing;
}

/** The revisions made at the given event, in order. */
export function changesAfter(
  analysis: Analysis,
  eventIndex: number,
): readonly Change[] {
  if (eventIndex < 0 || eventIndex >= analysis.events.length) return [];
  return indexUpTo(analysis, eventIndex).changes[eventIndex] ?? [];
}

/** Every revision of one hypothesis up to and including the given event, oldest first. */
export function changesOfUpTo(
  analysis: Analysis,
  hypothesisId: string,
  eventIndex: number,
): readonly Change[] {
  const at = Math.min(eventIndex, analysis.events.length - 1);
  if (at < 0) return [];
  const changes = indexUpTo(analysis, at).changesOf.get(hypothesisId) ?? [];
  return changes.filter((change) => change.eventIndex <= at);
}

function indexUpTo(analysis: Analysis, eventIndex: number): Index {
  const source = analysis.record ?? analysis;
  const index = indexes.get(source) ?? emptyIndex();
  indexes.set(source, index);
  while (index.builtUpTo < eventIndex) built(analysis, index);
  return index;
}

function emptyIndex(): Index {
  return {
    builtUpTo: -1,
    latest: new Map(),
    histories: new Map(),
    order: [],
    emergedAt: [],
    changes: [],
    changesOf: new Map(),
    places: emptyPlaces(),
  };
}

function recentOf(analysis: Analysis): Recent {
  const known = recentSteps.get(analysis);
  if (known !== undefined) return known;
  const recent: Recent = [];
  recentSteps.set(analysis, recent);
  return recent;
}

/** The index with the next event's revisions made. */
function built(analysis: Analysis, index: Index): void {
  const eventIndex = index.builtUpTo + 1;
  const event = analysis.events[eventIndex];
  index.builtUpTo = eventIndex;
  if (event === undefined) return;
  const revised = event.revisions.flatMap((revision) =>
    applied(analysis, index, eventIndex, revision),
  );
  const changes = revised.map(({ ownSpan, ...change }) => ({
    ...change,
    // Where the analysis works out likelihoods, a hypothesis's likelihood follows from the whole event rather than from each revision.
    ...(likelihoodsAt(analysis, eventIndex) === undefined
      ? {}
      : {
          before: likelihoodAt(
            analysis,
            index,
            change.hypothesis.id,
            eventIndex - 1,
          ),
          after: likelihoodAt(
            analysis,
            index,
            change.hypothesis.id,
            eventIndex,
          ),
        }),
    span: spanOf(index, change.hypothesis, ownSpan, eventIndex),
  }));
  index.changes[eventIndex] = changes;
  placedUpTo(index.places, event.onset);
  for (const change of changes) {
    const earlier = index.changesOf.get(change.hypothesis.id) ?? [];
    earlier.push(change);
    index.changesOf.set(change.hypothesis.id, earlier);
  }
}

/** A revision of an event with its hypothesis's weighed evidence before and after it, and the hypothesis's own span after it. */
type Revised = Omit<Change, "span"> & { ownSpan: Span | undefined };

/** Makes a revision to what is held, and gives the revision as made, or nothing if the analysis has no such hypothesis. */
function applied(
  analysis: Analysis,
  index: Index,
  eventIndex: number,
  revision: Revision,
): readonly Revised[] {
  const hypothesis = hypothesisAt(analysis, eventIndex, revision.hypothesisId);
  if (hypothesis === undefined) return [];
  const earlier = index.latest.get(hypothesis.id);
  const before = earlier?.weighed ?? 0;
  const after = weighedAfter(before, revision);
  const ownSpan = revision.span ?? earlier?.span;
  const held = {
    span: ownSpan,
    weighed: after,
    standing: revision.standing ?? standingWeighed(revision, after),
    fit: revision.fit ?? earlier?.fit,
    emergedAt: earlier?.emergedAt ?? eventIndex,
  };
  recorded(index, hypothesis.id, eventIndex, held);
  placed(
    index.places,
    hypothesis,
    ownSpan,
    analysis.events[eventIndex]?.onset ?? 0,
  );
  return [{ eventIndex, revision, hypothesis, before, after, ownSpan }];
}

function recorded(
  index: Index,
  id: string,
  eventIndex: number,
  held: Held,
): void {
  if (!index.latest.has(id)) {
    index.order.push(id);
    index.emergedAt.push(eventIndex);
  }
  index.latest.set(id, held);
  const history = index.histories.get(id) ?? [];
  index.histories.set(id, history);
  const last = history.at(-1);
  if (last?.eventIndex === eventIndex) last.held = held;
  else history.push({ eventIndex, held });
}

/** The beliefs in every hypothesis proposed by the event, in the order they were proposed. */
function stepPutTogether(
  analysis: Analysis,
  index: Index,
  eventIndex: number,
): Step {
  const proposed = countUpTo(index.emergedAt, (each) => each, eventIndex);
  const shortfalls = shortfallsAfter(analysis, eventIndex);
  const beliefOf = beliefFinder(analysis, index, eventIndex, (id) =>
    shortfalls.get(id),
  );
  const beliefs = index.order.slice(0, proposed).flatMap((id) => {
    const hypothesis = hypothesisOf(analysis, id);
    const belief = hypothesis && beliefOf(hypothesis);
    return belief === undefined ? [] : [belief];
  });
  return {
    beliefs,
    beliefOf: new Map(beliefs.map((belief) => [belief.hypothesis.id, belief])),
  };
}

/** Finds the belief in a hypothesis after the event, given how far each ranked hypothesis falls behind its layer's best path then. */
function beliefFinder(
  analysis: Analysis,
  index: Index,
  eventIndex: number,
  shortfallOf: (id: string) => number | undefined,
): (hypothesis: Hypothesis) => Belief | undefined {
  return (hypothesis) => {
    const held = heldAt(index, hypothesis.id, eventIndex);
    if (held === undefined) return undefined;
    const { span, standing, fit, emergedAt } = held;
    return {
      hypothesis,
      span: spanOf(index, hypothesis, span, eventIndex),
      standing,
      likelihood: likelihoodOf(analysis, hypothesis.id, held, eventIndex),
      shortfall: shortfallOf(hypothesis.id),
      fit,
      emergedAt,
    };
  };
}

/** What the hypothesis held after the event, if it had been proposed by then. */
function heldAt(
  index: Index,
  id: string,
  eventIndex: number,
): Held | undefined {
  const history = index.histories.get(id) ?? [];
  const count = countUpTo(history, (each) => each.eventIndex, eventIndex);
  return history[count - 1]?.held;
}

/** How many of the items, in ascending order of their numbers, have a number of at most the limit. */
function countUpTo<T>(
  ascending: readonly T[],
  numberOf: (item: T) => number,
  limit: number,
): number {
  let low = 0;
  let high = ascending.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    const item = ascending[middle];
    if (item !== undefined && numberOf(item) <= limit) low = middle + 1;
    else high = middle;
  }
  return low;
}

function likelihoodAt(
  analysis: Analysis,
  index: Index,
  id: string,
  eventIndex: number,
): number {
  const held = eventIndex < 0 ? undefined : heldAt(index, id, eventIndex);
  return held === undefined ? 0 : likelihoodOf(analysis, id, held, eventIndex);
}

function likelihoodOf(
  analysis: Analysis,
  id: string,
  held: Held,
  eventIndex: number,
): number {
  const likelihoods = likelihoodsAt(analysis, eventIndex);
  return likelihoods === undefined ? held.weighed : (likelihoods.get(id) ?? 0);
}

/** The hypothesis's own span, or that of the hypothesis it shares a span with. */
function spanOf(
  index: Index,
  hypothesis: Hypothesis,
  ownSpan: Span | undefined,
  eventIndex: number,
): Span {
  const shared = hypothesis.sharesSpanWith;
  return (
    ownSpan ??
    (shared === undefined
      ? undefined
      : heldAt(index, shared, eventIndex)?.span) ?? {
      start: 0,
      end: undefined,
    }
  );
}

/** How far each ranked hypothesis falls behind the best path of its layer after the event: nothing on the path, its shortfall off it. */
function shortfallsAfter(
  analysis: Analysis,
  eventIndex: number,
): ReadonlyMap<string, number> {
  const rankings = Object.values(rankingsAt(analysis, eventIndex) ?? {});
  return new Map([
    ...rankings.flatMap(({ alternatives }) =>
      alternatives.map(({ id, shortfall }) => [id, shortfall] as const),
    ),
    ...rankings.flatMap(({ best }) => best.map(({ id }) => [id, 0] as const)),
  ]);
}

/** How far each ranked hypothesis falls behind after the event, as `shortfallsAfter` gives it, kept for the latest events asked about. */
function shortfallsKeptAfter(
  analysis: Analysis,
  eventIndex: number,
): ReadonlyMap<string, number> {
  const source = analysis.record ?? analysis;
  const recent = recentShortfalls.get(source) ?? [];
  recentShortfalls.set(source, recent);
  const kept = recent.find(([each]) => each === eventIndex)?.[1];
  if (kept !== undefined) return kept;
  const shortfalls = shortfallsAfter(analysis, eventIndex);
  recent.push([eventIndex, shortfalls]);
  if (recent.length > STEPS_KEPT) recent.shift();
  return shortfalls;
}

function weighedAfter(before: number, revision: Revision): number {
  const gained = revision.evidence.reduce(
    (sum, evidence) =>
      sum + (evidence.kind === "Weighed" ? evidence.weight : 0),
    0,
  );
  return clamp(0, 1, Math.round((before + gained) * 100) / 100);
}

/** The standing a revision leaves a hypothesis with where the revision does not state one. */
function standingWeighed(revision: Revision, weighed: number): Standing {
  if (revision.kind === "Closure") return "RuledOut";
  return weighed < SET_ASIDE_BELOW ? "SetAside" : "Live";
}
