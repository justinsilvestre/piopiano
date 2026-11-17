/**
 * Hypotheses kept by kind and ordered by where they begin, so that those whose span meets a range of events
 * are found at about the cost of what is found.
 */
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { keyId } from "#state/harmonicAnalysis/patterns/key.ts";

/**
 * The longest spans, in events, of the tiers hypotheses are kept in. A lookup reads a tier from as far before the range as its longest span,
 * so short spans, which are most of them, are kept apart from longer ones. Spans longer than the last are kept apart and read whole.
 */
const TIERS = [4, 16, 64] as const;

/** The hypotheses of each tier, ordered by where they begin, and those with long or open spans. */
type Kept = { tiers: Hypothesis[][]; long: Hypothesis[] };

const keptByList = new WeakMap<readonly Hypothesis[], Kept>();

/** The hypotheses of the list whose span meets the events from `from` to `to`, both included, through an index kept while the list is. */
export function meetingAmong(
  list: readonly Hypothesis[],
  from: number,
  to: number,
): readonly Hypothesis[] {
  const kept = keptByList.get(list) ?? keptOf(list);
  keptByList.set(list, kept);
  return meetingIn(kept, from, to);
}

export class PlacedHypotheses {
  readonly #byId = new Map<string, Hypothesis>();
  readonly #byKind = new Map<Hypothesis["kind"], Kept>();
  readonly #byKeyName = new Map<string, Hypothesis[]>();

  get(id: string): Hypothesis | undefined {
    return this.#byId.get(id);
  }

  has(id: string): boolean {
    return this.#byId.has(id);
  }

  add(hypothesis: Hypothesis): void {
    this.#byId.set(hypothesis.id, hypothesis);
    if ("key" in hypothesis && hypothesis.key !== undefined) {
      const named = `${hypothesis.kind}:${keyId(hypothesis.key)}`;
      this.#byKeyName.set(named, [
        ...(this.#byKeyName.get(named) ?? []),
        hypothesis,
      ]);
    }
    const kept = this.#byKind.get(hypothesis.kind) ?? keptOf([]);
    this.#byKind.set(hypothesis.kind, kept);
    const tier = tierOf(hypothesis);
    if (tier === undefined) {
      kept.long.push(hypothesis);
      return;
    }
    const ordered = kept.tiers[tier] as Hypothesis[];
    ordered.splice(
      firstStartingFrom(ordered, hypothesis.start + 1),
      0,
      hypothesis,
    );
  }

  /** The hypotheses of the kind whose span meets the events from `from` to `to`, both included. */
  meeting(
    kind: Hypothesis["kind"],
    from: number,
    to: number,
  ): readonly Hypothesis[] {
    const kept = this.#byKind.get(kind);
    return kept === undefined ? [] : meetingIn(kept, from, to);
  }

  /** The hypotheses of the kind about the key with the given id: the key hypotheses of that key, or the numerals, cadences and other readings in it. */
  inKeyNamed<Kind extends Hypothesis["kind"]>(
    kind: Kind,
    name: string,
  ): readonly Extract<Hypothesis, { kind: Kind }>[] {
    return (this.#byKeyName.get(`${kind}:${name}`) ?? []).filter(
      (each): each is Extract<Hypothesis, { kind: Kind }> => each.kind === kind,
    );
  }
}

/** Whether the hypothesis's span, its last event counted as the one its end names, meets the events from `from` to `to`. */
export function meets(
  hypothesis: Hypothesis,
  from: number,
  to: number,
): boolean {
  return hypothesis.start <= to && (hypothesis.end ?? Infinity) >= from;
}

function keptOf(list: readonly Hypothesis[]): Kept {
  const kept: Kept = { tiers: TIERS.map(() => []), long: [] };
  for (const each of list) {
    const tier = tierOf(each);
    if (tier === undefined) kept.long.push(each);
    else kept.tiers[tier]?.push(each);
  }
  for (const ordered of kept.tiers)
    ordered.sort((one, other) => one.start - other.start);
  return kept;
}

function meetingIn(kept: Kept, from: number, to: number): Hypothesis[] {
  const found = kept.long.filter((each) => meets(each, from, to));
  kept.tiers.forEach((ordered, tier) => {
    for (
      let index = firstStartingFrom(ordered, from - (TIERS[tier] ?? 0));
      index < ordered.length && (ordered[index] as Hypothesis).start <= to;
      index++
    ) {
      const each = ordered[index] as Hypothesis;
      if (meets(each, from, to)) found.push(each);
    }
  });
  return found;
}

/** The tier the hypothesis's span belongs to, or none for a long or open span. */
function tierOf(hypothesis: Hypothesis): number | undefined {
  const span = (hypothesis.end ?? Infinity) - hypothesis.start;
  const tier = TIERS.findIndex((longest) => span <= longest);
  return tier < 0 ? undefined : tier;
}

function firstStartingFrom(
  ordered: readonly Hypothesis[],
  start: number,
): number {
  let low = 0;
  let high = ordered.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((ordered[middle] as Hypothesis).start < start) low = middle + 1;
    else high = middle;
  }
  return low;
}
