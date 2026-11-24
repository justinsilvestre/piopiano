/**
 * The expectations kept from one event to the next. The expectations of a hypothesis are worked out again only where something they were worked out from
 * has changed: the hypothesis itself, another hypothesis or a place they read (see `expectationSources.ts`), or the music, while one of them still waits for a note.
 * Every other expectation is carried over as it stood, the same object, and so is every expectation no hypothesis raises any longer.
 * An expectation about a note struck before the hindsight stays as it stood, as a settled hypothesis does.
 * The expectations of a settled hypothesis leave the book, and stay in the analysis as they stood, those still waiting for an answer lapsed.
 */
import { equals } from "#core/equals.ts";
import type { Reaches } from "#state/harmonicAnalysis/engine/expectations/answerReach.ts";
import {
  type Answer,
  type Expectation,
  isOpen,
} from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import type { Hypotheses } from "#state/harmonicAnalysis/engine/expectations/expectationRaising.ts";
import {
  type RaiserBySource,
  type Raising,
  readsTouchedBy,
} from "#state/harmonicAnalysis/engine/expectations/expectationSources.ts";
import { isSpanHeard } from "#state/harmonicAnalysis/engine/expectations/expectationsKept.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import {
  hindsightStart,
  settlingEndOf,
} from "#state/harmonicAnalysis/engine/ranking/hindsight.ts";
import type { Changes } from "#state/harmonicAnalysis/engine/revision.ts";

/** An expectation an event changed, as it stood before, if it was kept, and after. */
export type ExpectationUpdate = Readonly<{
  before: Expectation | undefined;
  after: Expectation;
}>;

/** The event being worked through: what was heard, the ids and places that changed at it, and the expectations it has changed so far. */
type EventAt = Readonly<{
  heard: Heard;
  /** The first event within the hindsight. */
  horizon: number;
  touched: ReadonlySet<string>;
  updates: Map<string, ExpectationUpdate>;
}>;

/** What a hypothesis raised one way at the latest event it was worked out, and what that read. */
type Raised = Readonly<{
  source: Hypothesis;
  ids: readonly string[];
  reads: readonly string[] | undefined;
  isWaiting: boolean;
}>;

export class ExpectationBook {
  readonly #raisers: readonly RaiserBySource[];
  /** For each way of raising, what each hypothesis raised, by the hypothesis's id. */
  readonly #raised: Map<string, Raised>[];
  readonly #kept = new Map<string, Expectation>();
  /** The order in which the expectations kept were first raised, which is the order the analysis lists them in. */
  readonly #order = new Map<string, number>();
  #nextOrder = 0;
  readonly #idsByRaiser = new Map<string, Set<string>>();
  /** What changed when the latest event settled hypotheses, which the next event reads as changed. */
  #settledReads = new Set<string>();

  constructor(raisers: readonly RaiserBySource[]) {
    this.#raisers = raisers;
    this.#raised = raisers.map(() => new Map());
  }

  get(id: string): Expectation | undefined {
    return this.#kept.get(id);
  }

  /** Brings the expectations up to date with the latest event heard and the hypotheses that changed at it, and returns those that changed, in order. */
  advance(
    heard: Heard,
    hypotheses: Hypotheses,
    reaches: Reaches,
    changes: Changes,
  ): readonly ExpectationUpdate[] {
    const event: EventAt = {
      heard,
      horizon: hindsightStart(heard),
      touched: readsChangedBy(hypotheses, changes, this.#settledReads),
      updates: new Map(),
    };
    this.#raisers.forEach((raiser, index) => {
      const raising = raiser(heard, hypotheses, reaches);
      this.#advanceRaising(raising, this.#raised[index] ?? new Map(), event);
    });
    return this.#inOrder(event.updates);
  }

  /** Works out again what each hypothesis raises one way, where it may have changed, and drops what the hypotheses no longer raise. */
  #advanceRaising(
    raising: Raising,
    raised: Map<string, Raised>,
    event: EventAt,
  ): void {
    const seen = new Set<string>();
    for (const source of raising.sources) {
      seen.add(source.id);
      const earlier = raised.get(source.id);
      if (earlier === undefined || isStale(earlier, source, event.touched))
        raised.set(source.id, this.#raise(raising, source, earlier, event));
    }
    for (const [id, earlier] of raised)
      if (!seen.has(id)) {
        for (const each of earlier.ids) this.#drop(each, event);
        raised.delete(id);
      }
  }

  /** Keeps what the hypothesis raises now, dropping what it raised before and no longer does. */
  #raise(
    raising: Raising,
    source: Hypothesis,
    earlier: Raised | undefined,
    event: EventAt,
  ): Raised {
    const expectations = raising.raise(source);
    const ids = expectations.map((each) => this.#put(each, event));
    const isStillRaised = new Set(ids);
    for (const id of earlier?.ids ?? [])
      if (!isStillRaised.has(id)) this.#drop(id, event);
    return {
      source,
      ids,
      reads: raising.readsOf(source),
      isWaiting:
        (raising.readsSpan && !isSpanHeard(event.heard, source)) ||
        expectations.some(isAwaitingNote),
    };
  }

  /**
   * Adds to the event's updates the lapse of each expectation that a hypothesis settling at the event raised and that has not been answered
   * in every way of hearing, since nothing weighs that hypothesis again. It lapses where its hypothesis ended, as far as settling goes.
   */
  withLapses(
    updates: readonly ExpectationUpdate[],
    settling: ReadonlySet<string>,
    hypotheses: Hypotheses,
    heard: Heard,
  ): readonly ExpectationUpdate[] {
    const all = new Map(updates.map((each) => [each.after.id, each]));
    for (const raiserId of settling) {
      const raiser = hypotheses.get(raiserId);
      const end = raiser && settlingEndOf(raiser, hypotheses);
      for (const id of this.#idsByRaiser.get(raiserId) ?? []) {
        const earlier = this.#kept.get(id);
        if (earlier === undefined || !isAwaitingAnswer(earlier)) continue;
        const after = lapsed(earlier, end ?? heard.eventIndex);
        this.#kept.set(id, after);
        const before = all.has(id) ? all.get(id)?.before : earlier;
        all.set(id, { before, after });
      }
    }
    return this.#inOrder(all);
  }

  /** Lets go of the expectations the hypotheses with the given ids raised, once they have settled. */
  settle(ids: ReadonlySet<string>, hypotheses: Hypotheses): void {
    this.#settledReads = new Set();
    for (const id of ids) {
      const settled = hypotheses.get(id);
      for (const each of settled ? readsTouchedBy(settled) : [id])
        this.#settledReads.add(each);
      for (const raised of this.#raised) raised.delete(id);
      for (const each of this.#idsByRaiser.get(id) ?? []) {
        this.#kept.delete(each);
        this.#order.delete(each);
      }
      this.#idsByRaiser.delete(id);
    }
  }

  /** Keeps the expectation raised, or the one kept before where it says the same, and returns its id. */
  #put(raised: Expectation, { updates }: EventAt): string {
    const { id } = raised;
    const earlier = this.#kept.get(id);
    if (raised === earlier) return id;
    const after =
      earlier === undefined ? raised : earlierIfSame(raised, earlier);
    if (after === earlier) return id;
    if (earlier === undefined) {
      this.#order.set(id, this.#nextOrder++);
      const ids = this.#idsByRaiser.get(raised.raisedBy) ?? new Set();
      this.#idsByRaiser.set(raised.raisedBy, ids.add(id));
    }
    this.#kept.set(id, after);
    updates.set(id, { before: updates.get(id)?.before ?? earlier, after });
    return id;
  }

  /**
   * Marks the expectation dropped at the event if it was still open, since nothing raises it any longer.
   * One about a note struck before the hindsight stays as it stood, since nothing that far back is weighed again.
   */
  #drop(id: string, { heard, horizon, updates }: EventAt): void {
    const earlier = this.#kept.get(id);
    if (earlier === undefined || !isOpen(earlier)) return;
    if (earlier.about.kind === "Note" && earlier.from < horizon) return;
    const after = { ...earlier, droppedAt: heard.eventIndex };
    this.#kept.set(id, after);
    updates.set(id, { before: updates.get(id)?.before ?? earlier, after });
  }

  #inOrder(
    updates: ReadonlyMap<string, ExpectationUpdate>,
  ): readonly ExpectationUpdate[] {
    return [...updates]
      .sort(
        ([one], [other]) =>
          (this.#order.get(one) ?? 0) - (this.#order.get(other) ?? 0),
      )
      .map(([, update]) => update);
  }
}

/** Whether what the hypothesis raised must be worked out again: it changed, it reads what changed, or it waits for the music. */
function isStale(
  earlier: Raised,
  source: Hypothesis,
  touched: ReadonlySet<string>,
): boolean {
  return (
    earlier.source !== source ||
    earlier.isWaiting ||
    earlier.reads === undefined ||
    earlier.reads.some((each) => touched.has(each))
  );
}

/** The ids and places that the changes and the hypotheses settled before touched, in their versions before and after. */
function readsChangedBy(
  hypotheses: Hypotheses,
  changes: Changes,
  settled: ReadonlySet<string>,
): ReadonlySet<string> {
  const touched = new Set(settled);
  for (const [id, earlier] of changes)
    for (const version of [earlier, hypotheses.get(id)])
      for (const each of version ? readsTouchedBy(version) : [id])
        touched.add(each);
  return touched;
}

/** Whether some way of hearing that takes the expectation's reading still waits for its answer: no note has answered it, and it has not lapsed. */
function isAwaitingAnswer(expectation: Expectation): boolean {
  return (
    expectation.droppedAt === undefined &&
    !expectation.answers.some(
      (answer) => answer.by.kind === "Note" || answer.outcome === "Lapsed",
    )
  );
}

/** The expectation lapsed at the event, or where it was raised if that is later. */
function lapsed(expectation: Expectation, at: number): Expectation {
  const lapse: Answer = {
    outcome: "Lapsed",
    at: Math.max(expectation.from, at),
    by: expectation.about,
  };
  return { ...expectation, answers: [...expectation.answers, lapse] };
}

/** Whether the expectation is about a note that has not been answered yet. */
function isAwaitingNote(expectation: Expectation): boolean {
  return expectation.about.kind === "Note" && expectation.answers.length === 0;
}

/** Each expectation raised that was found the same as one kept before, with that one, so that one raised again need not be compared again. */
const foundSame = new WeakMap<Expectation, Expectation>();

/** The earlier expectation where the one raised now says the same, so that what did not change stays the same object. */
function earlierIfSame(now: Expectation, earlier: Expectation): Expectation {
  if (foundSame.get(now) === earlier) return earlier;
  if (!equals(now, earlier)) return now;
  foundSame.set(now, earlier);
  return earlier;
}
