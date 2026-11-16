/**
 * What an analysis holds after each event, worked out once from what it held after the event before and the event's revisions.
 * A hypothesis's span, standing, and fit are those of its latest revision that states them.
 */
import { clamp } from "#core/basics.ts";
import {
  type Analysis,
  type Hypothesis,
  hypothesisOf,
  type MusicalEvent,
  type Revision,
  type Span,
  type Standing,
} from "#state/harmonicAnalysis/analysis.ts";
import type { Belief, Change } from "#state/harmonicAnalysis/belief.ts";

/** What the analysis holds after one event, and the revisions that event made. */
export type Step = Readonly<{
  held: ReadonlyMap<string, Held>;
  beliefs: readonly Belief[];
  beliefOf: ReadonlyMap<string, Belief>;
  changes: readonly Change[];
}>;

type Held = Readonly<{
  span: Span | undefined;
  /** The sum of the weights of the hypothesis's evidence so far, kept between 0 and 1. */
  weighed: number;
  standing: Standing;
  fit: number | undefined;
  emergedAt: number;
}>;

/** In an analysis that leaves standing to the weights of the evidence, a hypothesis whose weights add up to less than this is set aside. */
const SET_ASIDE_BELOW = 0.15;

const BEFORE_ANYTHING: Step = {
  held: new Map(),
  beliefs: [],
  beliefOf: new Map(),
  changes: [],
};

const stepsByAnalysis = new WeakMap<Analysis, Step[]>();

/** The step after the given event, or after the last event if the passage ends sooner. */
export function stepAt(analysis: Analysis, eventIndex: number): Step {
  return stepsUpTo(analysis, eventIndex).at(-1) ?? BEFORE_ANYTHING;
}

/** The steps after each event up to and including the given one, in order. */
export function stepsUpTo(
  analysis: Analysis,
  eventIndex: number,
): readonly Step[] {
  const steps = stepsByAnalysis.get(analysis) ?? [];
  stepsByAnalysis.set(analysis, steps);
  const last = Math.min(eventIndex, analysis.events.length - 1);
  for (let index = steps.length; index <= last; index++)
    steps.push(stepAfter(analysis, index, steps[index - 1] ?? BEFORE_ANYTHING));
  return steps.slice(0, last + 1);
}

/** A revision of an event with its hypothesis's weighed evidence before and after it, and the hypothesis's own span after it. */
type Revised = Omit<Change, "span"> & { ownSpan: Span | undefined };

function stepAfter(analysis: Analysis, eventIndex: number, before: Step): Step {
  const event = analysis.events[eventIndex];
  if (event === undefined) return before;
  const held = new Map(before.held);
  const revised = event.revisions.flatMap((revision) =>
    applied(analysis, eventIndex, held, revision),
  );
  const beliefs = beliefsHeld(analysis, event, held);
  const beliefOf = new Map(
    beliefs.map((belief) => [belief.hypothesis.id, belief]),
  );
  const likelihoodIn = (step: Pick<Step, "beliefOf">, id: string) =>
    step.beliefOf.get(id)?.likelihood ?? 0;
  const changes = revised.map(({ ownSpan, ...change }) => ({
    ...change,
    // Where the analysis works out likelihoods, a hypothesis's likelihood follows from the whole event rather than from each revision.
    ...(event.likelihoods === undefined
      ? {}
      : {
          before: likelihoodIn(before, change.hypothesis.id),
          after: likelihoodIn({ beliefOf }, change.hypothesis.id),
        }),
    span: spanOf(held, change.hypothesis, ownSpan),
  }));
  return { held, beliefs, beliefOf, changes };
}

/** Makes a revision to what is held, and gives the revision as made, or nothing if the analysis has no such hypothesis. */
function applied(
  analysis: Analysis,
  eventIndex: number,
  held: Map<string, Held>,
  revision: Revision,
): readonly Revised[] {
  const hypothesis = hypothesisOf(analysis, revision.hypothesisId);
  if (hypothesis === undefined) return [];
  const earlier = held.get(hypothesis.id);
  const before = earlier?.weighed ?? 0;
  const after = weighedAfter(before, revision);
  const ownSpan = revision.span ?? earlier?.span;
  held.set(hypothesis.id, {
    span: ownSpan,
    weighed: after,
    standing: revision.standing ?? standingWeighed(revision, after),
    fit: revision.fit ?? earlier?.fit,
    emergedAt: earlier?.emergedAt ?? eventIndex,
  });
  return [{ eventIndex, revision, hypothesis, before, after, ownSpan }];
}

function beliefsHeld(
  analysis: Analysis,
  event: MusicalEvent,
  held: ReadonlyMap<string, Held>,
): readonly Belief[] {
  const shortfalls = shortfallsAfter(event);
  return [...held].flatMap(([id, each]): Belief[] => {
    const hypothesis = hypothesisOf(analysis, id);
    if (hypothesis === undefined) return [];
    const { span, weighed, standing, fit, emergedAt } = each;
    return [
      {
        hypothesis,
        span: spanOf(held, hypothesis, span),
        standing,
        likelihood:
          event.likelihoods === undefined
            ? weighed
            : (event.likelihoods.get(id) ?? 0),
        shortfall: shortfalls.get(id),
        fit,
        emergedAt,
      },
    ];
  });
}

/** The hypothesis's own span, or that of the hypothesis it shares a span with. */
function spanOf(
  held: ReadonlyMap<string, Held>,
  hypothesis: Hypothesis,
  ownSpan: Span | undefined,
): Span {
  return (
    ownSpan ??
    held.get(hypothesis.sharesSpanWith ?? "")?.span ?? {
      start: 0,
      end: undefined,
    }
  );
}

/** How far each ranked hypothesis falls behind the best path of its layer after the event: nothing on the path, its shortfall off it. */
function shortfallsAfter(event: MusicalEvent): ReadonlyMap<string, number> {
  const rankings = Object.values(event.rankings ?? {});
  return new Map([
    ...rankings.flatMap(({ alternatives }) =>
      alternatives.map(({ id, shortfall }) => [id, shortfall] as const),
    ),
    ...rankings.flatMap(({ best }) => best.map(({ id }) => [id, 0] as const)),
  ]);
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
