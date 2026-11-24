/**
 * The analysis of a passage as the screen keeps it while the work on it goes on: everything each event's delta reports (see `analysisDelta.ts`),
 * each part kept from the event it was set at. The record only grows, and every question put to it names an event,
 * so that the answer is the same however far the record has grown since. An `Analysis` reads it through `analysisOfRecord.ts`.
 */
import type {
  Hypothesis,
  Layer,
  MusicalEvent,
  Ranking,
} from "#state/harmonicAnalysis/analysis.ts";
import { VersionedMap } from "#state/harmonicAnalysis/engine/collections/versionedMap.ts";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import type { Hypothesis as EngineHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { Observations } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import type {
  Entry,
  EventDelta,
} from "#state/harmonicAnalysis/record/analysisDelta.ts";
import { NumeralRivalRecord } from "#state/harmonicAnalysis/record/numeralRivalRecord.ts";
import { PairRecord } from "#state/harmonicAnalysis/record/pairRecord.ts";
import { RankingRecord } from "#state/harmonicAnalysis/record/rankingRecord.ts";
import { rankingsShownOf } from "#state/harmonicAnalysis/record/rankingsShown.ts";
import { RestingRecord } from "#state/harmonicAnalysis/record/restingRecord.ts";

/** What the engine held after an event, as much of it as the screen reads at the cursor. */
export type EventSnapshot = Pick<
  Snapshot,
  "heard" | "hypotheses" | "rankings" | "expectations"
>;

type RankingsShown = Readonly<Partial<Record<Layer, Ranking>>>;

/** How many events' snapshots, rankings shown and rivals found are kept once put together, enough for the events around the cursor. */
const KEPT = 8;

export class AnalysisRecord {
  readonly observations: Observations;
  readonly #events: MusicalEvent[] = [];
  readonly #hypotheses = new VersionedMap<EngineHypothesis>();
  readonly #likelihoods = new VersionedMap<number>();
  readonly #expectations = new VersionedMap<Expectation>();
  readonly #rankings = new RankingRecord();
  readonly #descriptions = new VersionedMap<Hypothesis>();
  /** The event each hypothesis shown was first described at, and its place in the order they were. */
  readonly #emergence = new Map<
    string,
    Readonly<{ event: number; order: number }>
  >();
  readonly #resting = new RestingRecord();
  readonly #rivals = new PairRecord();
  readonly #numeralRivals = new NumeralRivalRecord(this.#hypotheses);
  readonly #rankingsShown = new Map<number, RankingsShown>();
  readonly #snapshots = new Map<number, EventSnapshot>();
  readonly #rivalsFound = new Map<number, Map<string, readonly string[]>>();

  constructor(observations: Observations) {
    this.observations = observations;
  }

  /** The events recorded so far, each with the likelihoods held after it. */
  get events(): readonly MusicalEvent[] {
    return this.#events;
  }

  /** Records the next event. */
  append(delta: EventDelta): void {
    const event = this.#events.length;
    this.#hypotheses.record(event, changesOf(delta.held.hypotheses));
    this.#numeralRivals.record(event);
    this.#likelihoods.record(event, changesOf(delta.held.likelihoods));
    this.#expectations.record(event, changesOf(delta.held.expectations));
    this.#rankings.append(delta.rankings);
    this.#describe(event, delta.described);
    this.#resting.record(event, delta.resting);
    this.#rivals.record(event, delta.rivals);
    const { onset, heard, isEnd, revisions } = delta;
    const likelihoods = this.#likelihoods.asOf(event);
    this.#events.push({
      onset,
      heard,
      ...(isEnd ? { isEnd } : {}),
      revisions,
      likelihoods,
    });
  }

  /** The hypotheses shown by the event, in the order they were first described. */
  idsShownBy(event: number): Iterable<string> {
    return this.#descriptions.keysAppearedBy(event);
  }

  isShownBy(id: string, event: number): boolean {
    const emergence = this.#emergence.get(id);
    return emergence !== undefined && emergence.event <= event;
  }

  /** The hypothesis as the screen described it after the event, without what it rests on or competes with. */
  describedAt(id: string, event: number): Hypothesis | undefined {
    return this.#descriptions.valueAt(id, event);
  }

  groundIdsAt(id: string, event: number): readonly string[] {
    return this.#resting.groundIdsAt(id, event);
  }

  /** The hypotheses that rest on the given one after the event, in the order they were first described. */
  dependentIdsAt(id: string, event: number): readonly string[] {
    const orderOf = (each: string) => this.#emergence.get(each)?.order ?? 0;
    return [...this.#resting.dependentIdsAt(id, event)].sort(
      (first, second) => orderOf(first) - orderOf(second),
    );
  }

  /**
   * The hypotheses found competing with the given one by the event, in the order they were found:
   * the pairs sent, then the rivals of the layer whose pairs are worked out here.
   */
  rivalIdsBy(id: string, event: number): readonly string[] {
    const found = kept(this.#rivalsFound, event, () => new Map());
    const known = found.get(id);
    if (known !== undefined) return known;
    const isShownBy = (each: string, by: number) => this.isShownBy(each, by);
    const rivals = [
      ...this.#rivals.idsBy(id, event),
      ...this.#numeralRivals.rivalIdsBy(id, event, isShownBy),
    ];
    found.set(id, rivals);
    return rivals;
  }

  /** The hypothesis as the engine held it after the event. */
  engineHypothesisAt(id: string, event: number): EngineHypothesis | undefined {
    return this.#hypotheses.valueAt(id, event);
  }

  /** The engine's rankings after the event. */
  engineRankingsAt(event: number): Snapshot["rankings"] {
    return this.#rankings.rankingsAt(event);
  }

  /** The rankings after the event as the screen shows them, among the hypotheses shown by then. */
  rankingsAt(event: number): RankingsShown {
    return kept(this.#rankingsShown, event, () =>
      rankingsShownOf(this.engineRankingsAt(event), (id) =>
        this.isShownBy(id, event),
      ),
    );
  }

  snapshotAt(event: number): EventSnapshot {
    return kept(this.#snapshots, event, () => ({
      heard: heardUpTo(this.observations, event),
      hypotheses: this.#hypotheses.asOf(event),
      rankings: this.engineRankingsAt(event),
      expectations: this.#expectations.asOf(event),
    }));
  }

  #describe(event: number, described: readonly Hypothesis[]): void {
    for (const { id } of described)
      if (!this.#emergence.has(id))
        this.#emergence.set(id, { event, order: this.#emergence.size });
    this.#descriptions.record(
      event,
      described.map((hypothesis) => [hypothesis.id, hypothesis]),
    );
  }
}

function changesOf<V>(
  entries: readonly Entry<V>[],
): Iterable<[string, V | undefined]> {
  return entries.map(([key, value]) => [key, value]);
}

/** The value for the event, put together once and kept among the few most recently asked for. */
function kept<V>(values: Map<number, V>, event: number, workOut: () => V): V {
  const known = values.get(event);
  values.delete(event);
  const value = known ?? workOut();
  values.set(event, value);
  const oldest = values.keys().next().value;
  if (values.size > KEPT && oldest !== undefined) values.delete(oldest);
  return value;
}
