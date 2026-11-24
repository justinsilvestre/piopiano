/**
 * The pairs of hypotheses shown found competing, event by event, as `rivalIndex.ts` defines rivals.
 * Each event looks only at the hypotheses live after it, and a pair is told once, at the first event both of its hypotheses are shown after it was found.
 * Pairs within `UNSENT_RIVALS_LAYER` are neither looked for nor told: the screen works them out when asked.
 */
import { equals } from "#core/equals.ts";
import {
  type Hypothesis,
  isLive,
  overlaps,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  isBarePhrase,
  isRivalOf,
  listIn,
  rivalIdsOf,
  rivalryAmong,
  type Sorted,
} from "#state/harmonicAnalysis/engine/ranking/rivalIndex.ts";
import { UNSENT_RIVALS_LAYER } from "#state/harmonicAnalysis/record/analysisDelta.ts";

type Pair = readonly [string, string];

export class RivalFinder {
  /** The order in which the hypotheses appeared, by id. */
  readonly #order = new Map<string, number>();
  readonly #liveIds = new Set<string>();
  readonly #embellishmentIdsByNote = new Map<number, Set<string>>();
  /** The hypotheses naming each one among what they rest on. */
  readonly #namingIds = new Map<string, Set<string>>();
  /** The hypotheses told as rivals of each, by id. */
  readonly #told = new Map<string, Set<string>>();
  /** For each hypothesis not shown, the hypotheses found competing with it. */
  readonly #waiting = new Map<string, Set<string>>();

  /** The pairs found before that are told now that the given hypotheses are shown, given all hypotheses shown. */
  pairsShown(
    openedIds: readonly string[],
    shownIds: ReadonlySet<string>,
  ): readonly Pair[] {
    const pairs: Pair[] = [];
    for (const id of openedIds) this.#tellWaiting(id, shownIds, pairs);
    return pairs;
  }

  /**
   * The pairs the event found competing that are told for the first time, given the hypotheses after it and before it,
   * the ids it changed, and the ids shown. Events are given in order from the first.
   * A pair found once stays found, so only pairs the event can have changed are looked at: the rivals of the hypotheses it changed
   * or whose grounds it changed, and whether the live hypotheses that may count one of these among their rivals do so.
   */
  pairsAfter(
    hypotheses: ReadonlyMap<string, Hypothesis>,
    before: ReadonlyMap<string, Hypothesis> | undefined,
    changedIds: readonly string[],
    shownIds: ReadonlySet<string>,
  ): readonly Pair[] {
    for (const id of changedIds) this.#index(hypotheses.get(id), id);
    const live = [...this.#liveIds].flatMap((id) => hypotheses.get(id) ?? []);
    const sorted = this.#sortedOf(hypotheses, live);
    const rivalry = rivalryAmong(hypotheses, sorted);
    const seeds = this.#inOrder(this.#seedsOf(hypotheses, before, changedIds));
    const pairs: Pair[] = [];
    for (const id of seeds) {
      const seed = hypotheses.get(id);
      if (seed === undefined) continue;
      if (this.#liveIds.has(id))
        for (const rival of rivalIdsOf(rivalry, seed))
          this.#found([id, rival], shownIds, pairs);
      for (const other of this.#neighboursOf(sorted, live, seed))
        if (isRivalOf(rivalry, other, seed))
          this.#found([other.id, id], shownIds, pairs);
    }
    return pairs;
  }

  #index(hypothesis: Hypothesis | undefined, id: string): void {
    if (!this.#order.has(id)) this.#order.set(id, this.#order.size);
    if (hypothesis !== undefined && isLive(hypothesis)) this.#liveIds.add(id);
    else this.#liveIds.delete(id);
    for (const ground of hypothesis?.restsOn ?? [])
      setIn(this.#namingIds, ground).add(id);
    if (hypothesis?.kind === "Embellishment")
      setIn(this.#embellishmentIdsByNote, hypothesis.noteId).add(id);
  }

  /** The ids the event changed, with every hypothesis resting, directly or through others, on one whose grounds it changed. */
  #seedsOf(
    hypotheses: ReadonlyMap<string, Hypothesis>,
    before: ReadonlyMap<string, Hypothesis> | undefined,
    changedIds: readonly string[],
  ): ReadonlySet<string> {
    const seeds = new Set(changedIds);
    const regrounded = changedIds.filter(
      (id) => !equals(hypotheses.get(id)?.restsOn, before?.get(id)?.restsOn),
    );
    const resting = new Set<string>(regrounded);
    for (const id of resting)
      for (const each of this.#namingIds.get(id) ?? []) resting.add(each);
    for (const id of resting) seeds.add(id);
    return seeds;
  }

  /** The live hypotheses that may count the given one among their rivals, the given one included where it is live. */
  #neighboursOf(
    sorted: Sorted,
    live: readonly Hypothesis[],
    hypothesis: Hypothesis,
  ): readonly Hypothesis[] {
    const sameLayer = (sorted.liveByLayer.get(hypothesis.layer) ?? []).filter(
      (other) => overlaps(other, hypothesis),
    );
    const sameNote =
      hypothesis.kind === "Embellishment"
        ? sorted.embellishmentsOf(hypothesis.noteId).filter(isLive)
        : [];
    const cadences = isBarePhrase(hypothesis)
      ? live.filter((each) => each.kind === "Cadence")
      : [];
    return [...sameLayer, ...sameNote, ...cadences];
  }

  #inOrder(ids: Iterable<string>): readonly string[] {
    return [...ids].sort(
      (a, b) => (this.#order.get(a) ?? 0) - (this.#order.get(b) ?? 0),
    );
  }

  #sortedOf(
    hypotheses: ReadonlyMap<string, Hypothesis>,
    live: readonly Hypothesis[],
  ): Sorted {
    const liveByLayer = new Map<string, Hypothesis[]>();
    for (const each of live)
      if (each.layer !== UNSENT_RIVALS_LAYER)
        listIn(liveByLayer, each.layer).push(each);
    const embellishmentsOf = (noteId: number) =>
      [...(this.#embellishmentIdsByNote.get(noteId) ?? [])]
        .flatMap((id) => hypotheses.get(id) ?? [])
        .filter(
          (each) => each.kind === "Embellishment" && each.noteId === noteId,
        );
    return { liveByLayer, embellishmentsOf };
  }

  /** Tells the pairs found before the hypothesis was shown whose other hypothesis is shown now. */
  #tellWaiting(id: string, shownIds: ReadonlySet<string>, pairs: Pair[]) {
    const partners = this.#waiting.get(id);
    if (partners === undefined) return;
    this.#waiting.delete(id);
    for (const partner of partners)
      if (shownIds.has(partner)) this.#tell([id, partner], pairs);
  }

  #found(pair: Pair, shownIds: ReadonlySet<string>, pairs: Pair[]): void {
    const [first, second] = pair;
    if (shownIds.has(first) && shownIds.has(second)) this.#tell(pair, pairs);
    if (!shownIds.has(first)) setIn(this.#waiting, first).add(second);
    if (!shownIds.has(second)) setIn(this.#waiting, second).add(first);
  }

  #tell(pair: Pair, pairs: Pair[]): void {
    const [first, second] = pair;
    if (this.#told.get(first)?.has(second)) return;
    setIn(this.#told, first).add(second);
    setIn(this.#told, second).add(first);
    pairs.push(pair);
  }
}

export function setIn<K>(sets: Map<K, Set<string>>, key: K): Set<string> {
  const found = sets.get(key);
  if (found !== undefined) return found;
  const created = new Set<string>();
  sets.set(key, created);
  return created;
}
