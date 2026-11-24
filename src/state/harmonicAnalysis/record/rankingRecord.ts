/**
 * The engine's rankings event by event, kept as the deltas the work on a passage reports (see `analysisDelta.ts`),
 * so that best paths, which grow with the piece, are not kept whole at every event. A ranking is put back together when asked for.
 */
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import type { Rankings } from "#state/harmonicAnalysis/engine/engine.ts";
import type { RankedKind } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";
import type { RankingDelta } from "#state/harmonicAnalysis/record/analysisDelta.ts";

type Deltas = Readonly<Partial<Record<RankedKind, RankingDelta>>>;

/** How many events' rankings are kept once put together, enough for the events around the cursor. */
const RANKINGS_KEPT = 8;

export class RankingRecord {
  readonly #deltas: Deltas[] = [];
  /** Rankings put together, by event, the most recently asked for last. */
  readonly #recent = new Map<number, Rankings>();

  append(deltas: Deltas): void {
    this.#deltas.push(deltas);
  }

  /** The rankings after the event, put together from its deltas and those before it. */
  rankingsAt(event: number): Rankings {
    const kept = this.#recent.get(event);
    if (kept !== undefined) {
      this.#recent.delete(event);
      this.#recent.set(event, kept);
      return kept;
    }
    const rankings = this.#rankingsPutTogether(event);
    this.#recent.set(event, rankings);
    const oldest = this.#recent.keys().next().value;
    if (this.#recent.size > RANKINGS_KEPT && oldest !== undefined)
      this.#recent.delete(oldest);
    return rankings;
  }

  #rankingsPutTogether(event: number): Rankings {
    const deltas = this.#deltas[event] ?? {};
    return Object.fromEntries(
      Object.entries(deltas).map(([kind, delta]) => {
        const { bestKept, bestAdded, ...rest } = delta;
        const kept = this.#bestStart(kind as RankedKind, event - 1, bestKept);
        return [kind, { ...rest, best: [...kept, ...bestAdded] }];
      }),
    );
  }

  /**
   * The first segments of the best path of a kind after the event. Each event keeps some of the path of the event before,
   * so this walks back until the events seen have added every segment asked for, or until it finds the ranking put together.
   */
  #bestStart(kind: RankedKind, event: number, count: number): Segment[] {
    const parts: (readonly Segment[])[] = [];
    let wanted = count;
    for (let at = event; wanted > 0 && at >= 0; at--) {
      const known = this.#recent.get(at)?.[kind];
      if (known !== undefined) {
        parts.push(known.best.slice(0, wanted));
        break;
      }
      const delta = this.#deltas[at]?.[kind];
      if (delta === undefined) break;
      if (wanted > delta.bestKept)
        parts.push(delta.bestAdded.slice(0, wanted - delta.bestKept));
      wanted = Math.min(wanted, delta.bestKept);
    }
    return parts.reverse().flat();
  }
}
