/**
 * The analysis of a passage as the engine works it out, reported event by event as what each event adds (see `analysisDelta.ts`).
 * Each report uses only what has been heard by its event, and the work for an event grows with what the event changed
 * and with the hypotheses still live, not with everything heard before.
 */

import { equals } from "#core/equals.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { keysChanged } from "#state/harmonicAnalysis/engine/collections/mapAsOf.ts";
import {
  type Snapshot,
  snapshotsOf,
} from "#state/harmonicAnalysis/engine/engine.ts";
import { hasStopped } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { Observations } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { RestingFinder } from "#state/harmonicAnalysis/engine/output/analysisDeltaResting.ts";
import { RivalFinder } from "#state/harmonicAnalysis/engine/output/analysisDeltaRivals.ts";
import { withAugmentedSixthNamed } from "#state/harmonicAnalysis/engine/output/augmentedSixths.ts";
import { heardInWords } from "#state/harmonicAnalysis/engine/output/heardInWords.ts";
import { BassJoiner } from "#state/harmonicAnalysis/engine/output/joinedBasses.ts";
import {
  asEmerging,
  describedOf,
  isShowing,
  isShown,
} from "#state/harmonicAnalysis/engine/output/toAnalysis.ts";
import { revisionsOf } from "#state/harmonicAnalysis/engine/output/toRevisions.ts";
import type { RankedKind } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";
import {
  type Entry,
  type EventDelta,
  type RankingDelta,
  rankingDeltaOf,
} from "#state/harmonicAnalysis/record/analysisDelta.ts";

/**
 * What each event of the passage adds to its analysis, in order, as the engine hears the events,
 * and then what the end of the music adds, as one more event at the time the last note stops.
 */
export function* analysisDeltasOf(
  observations: Observations,
): Generator<EventDelta, void, undefined> {
  const deltas = new DeltaFinder(observations);
  for (const snapshot of snapshotsOf(observations))
    yield deltas.deltaAfter(snapshot);
}

/** Finds what each event adds, given the engine's snapshots one at a time from the first. */
export class DeltaFinder {
  readonly #observations: Observations;
  readonly #onsetOf: (eventIndex: number) => number;
  readonly #joiner: BassJoiner;
  readonly #shownIds = new Set<string>();
  readonly #described = new Map<
    string,
    Omit<Hypothesis, "dependsOn" | "rivals">
  >();
  readonly #resting = new RestingFinder();
  readonly #rivals = new RivalFinder();
  #before: Snapshot | undefined;

  constructor(observations: Observations) {
    this.#observations = observations;
    this.#joiner = new BassJoiner(observations);
    const length = Math.max(0, ...observations.notes.map((note) => note.end));
    this.#onsetOf = (eventIndex) =>
      observations.events[eventIndex]?.onset ?? length;
  }

  /** What the event of the engine's snapshot adds. */
  deltaAfter(engineSnapshot: Snapshot): EventDelta {
    const snapshot = this.#joiner.joined(engineSnapshot);
    const before = this.#before;
    const event = snapshot.heard.eventIndex;
    const changedIds = [
      ...keysChanged(before?.hypotheses, snapshot.hypotheses),
    ];
    const openedIds = this.#openedIn(snapshot);
    const shownIds = this.#shownIds;
    this.#before = snapshot;
    return {
      onset: this.#onsetOf(event),
      heard: heardInWords(this.#observations, event),
      ...(hasStopped(snapshot.heard) ? { isEnd: true } : {}),
      revisions: asEmerging(
        revisionsOf(snapshot, before, shownIds, this.#onsetOf),
        new Set(openedIds),
      ),
      held: {
        hypotheses: entriesChanged(before?.hypotheses, snapshot.hypotheses),
        likelihoods: entriesChanged(before?.likelihoods, snapshot.likelihoods),
        expectations: entriesChanged(
          before?.expectations,
          snapshot.expectations,
        ),
      },
      rankings: rankingDeltasOf(snapshot, before),
      described: this.#describedAnew(snapshot, [...changedIds, ...openedIds]),
      resting: this.#resting.restingAfter(
        snapshot.hypotheses,
        changedIds,
        openedIds,
        shownIds,
      ),
      rivals: [
        ...this.#rivals.pairsShown(openedIds, shownIds),
        ...this.#rivals.pairsAfter(
          snapshot.hypotheses,
          before?.hypotheses,
          changedIds,
          shownIds,
        ),
      ],
    };
  }

  /** Shows the hypotheses the event opened live, and gives their ids. */
  #openedIn(snapshot: Snapshot): readonly string[] {
    const opened: string[] = [];
    for (const change of snapshot.changes) {
      const id = change.hypothesisId;
      if (this.#shownIds.has(id) || !isShowing(change)) continue;
      if (!isShown(snapshot, id)) continue;
      this.#shownIds.add(id);
      opened.push(id);
    }
    return opened;
  }

  /** The hypotheses shown among those given whose description is new or differs from the one given before. */
  #describedAnew(snapshot: Snapshot, ids: readonly string[]) {
    return [...new Set(ids)].flatMap((id) => {
      const hypothesis = snapshot.hypotheses.get(id);
      if (hypothesis === undefined || !this.#shownIds.has(id)) return [];
      const noteIds = this.#joiner.noteIdsOf(id);
      const described = describedOf(
        this.#observations,
        withAugmentedSixthNamed(hypothesis, snapshot.hypotheses),
        noteIds,
      );
      if (equals(described, this.#described.get(id))) return [];
      this.#described.set(id, described);
      return [described];
    });
  }
}

function entriesChanged<V>(
  before: ReadonlyMap<string, V> | undefined,
  after: ReadonlyMap<string, V>,
): readonly Entry<V>[] {
  return [...keysChanged(before, after)].map((key) => [key, after.get(key)]);
}

function rankingDeltasOf(
  snapshot: Snapshot,
  before: Snapshot | undefined,
): Readonly<Partial<Record<RankedKind, RankingDelta>>> {
  return Object.fromEntries(
    Object.entries(snapshot.rankings).flatMap(([kind, ranking]) =>
      ranking === undefined
        ? []
        : [
            [
              kind,
              rankingDeltaOf(ranking, before?.rankings[kind as RankedKind]),
            ],
          ],
    ),
  );
}
