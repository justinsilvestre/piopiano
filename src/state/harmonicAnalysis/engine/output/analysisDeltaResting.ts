/**
 * What each hypothesis shown rests on, among the hypotheses shown, event by event, as `supportsAmong` in `dependence.ts` finds it.
 * An event can change that only for the hypotheses it changed or showed, those naming one of them, and the embellishing tones
 * whose chords begin where a chord it changed begins, so only those are looked at again.
 */
import { equals } from "#core/equals.ts";
import { supportsAmong } from "#state/harmonicAnalysis/engine/dependence.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { setIn } from "#state/harmonicAnalysis/engine/output/analysisDeltaRivals.ts";
import type { Entry } from "#state/harmonicAnalysis/record/analysisDelta.ts";

export class RestingFinder {
  readonly #order = new Map<string, number>();
  /** The hypotheses naming each one among what they rest on. */
  readonly #namingIds = new Map<string, Set<string>>();
  /** The chords by where they begin, and where each began when last seen. */
  readonly #chordIdsByStart = new Map<number, Set<string>>();
  readonly #chordStarts = new Map<string, number>();
  /** The embellishing tones by where the chords they name begin. */
  readonly #embellishmentIdsByStart = new Map<number, Set<string>>();
  readonly #resting = new Map<string, readonly string[]>();

  /**
   * What the hypotheses shown rest on after the event, where that differs from the event before,
   * given the hypotheses after it, the ids it changed, the ids it showed, and all ids shown. Events are given in order from the first.
   */
  restingAfter(
    hypotheses: ReadonlyMap<string, Hypothesis>,
    changedIds: readonly string[],
    openedIds: readonly string[],
    shownIds: ReadonlySet<string>,
  ): readonly Entry<readonly string[]>[] {
    const touched = [...changedIds, ...openedIds];
    const candidates = new Set(touched);
    for (const id of touched)
      for (const each of this.#indexed(hypotheses.get(id), id))
        candidates.add(each);
    for (const id of touched)
      for (const each of this.#namingIds.get(id) ?? []) candidates.add(each);
    return [...candidates].flatMap((id) => {
      const hypothesis = hypotheses.get(id);
      if (hypothesis === undefined || !shownIds.has(id)) return [];
      const now = this.#groundIdsOf(hypotheses, hypothesis, shownIds);
      if (equals(now, this.#resting.get(id) ?? [])) return [];
      this.#resting.set(id, now);
      return [[id, now] as const];
    });
  }

  /** Indexes the hypothesis as it stands after the event, giving the embellishing tones its change as a chord may concern. */
  #indexed(hypothesis: Hypothesis | undefined, id: string): Iterable<string> {
    if (!this.#order.has(id)) this.#order.set(id, this.#order.size);
    for (const ground of hypothesis?.restsOn ?? [])
      setIn(this.#namingIds, ground).add(id);
    if (hypothesis?.kind !== "Chord") return [];
    const before = this.#chordStarts.get(id);
    this.#chordStarts.set(id, hypothesis.start);
    setIn(this.#chordIdsByStart, hypothesis.start).add(id);
    return [
      hypothesis.start,
      ...(before === undefined ? [] : [before]),
    ].flatMap((start) => [...(this.#embellishmentIdsByStart.get(start) ?? [])]);
  }

  #groundIdsOf(
    hypotheses: ReadonlyMap<string, Hypothesis>,
    hypothesis: Hypothesis,
    shownIds: ReadonlySet<string>,
  ): readonly string[] {
    const get = (id: string) => hypotheses.get(id);
    const supports = supportsAmong(
      get,
      () => this.#chordsBeginningWith(hypotheses, hypothesis),
      hypothesis,
    );
    return supports.map((each) => each.id).filter((id) => shownIds.has(id));
  }

  /** The chords that begin where the chords an embellishing tone names begin, in the order they appeared. */
  #chordsBeginningWith(
    hypotheses: ReadonlyMap<string, Hypothesis>,
    embellishment: Hypothesis,
  ): readonly Hypothesis[] {
    const starts = embellishment.restsOn.flatMap((id) => {
      const chord = hypotheses.get(id);
      return chord?.kind === "Chord" ? [chord.start] : [];
    });
    for (const start of starts)
      setIn(this.#embellishmentIdsByStart, start).add(embellishment.id);
    const ids = new Set(
      starts.flatMap((start) => [...(this.#chordIdsByStart.get(start) ?? [])]),
    );
    return [...ids]
      .sort((a, b) => (this.#order.get(a) ?? 0) - (this.#order.get(b) ?? 0))
      .flatMap((id) => hypotheses.get(id) ?? [])
      .filter((each) => each.kind === "Chord");
  }
}
