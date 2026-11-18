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

/** A hypothesis with the event its span is taken to end at, which a settled hypothesis may give although it names no end. */
type Placed = Readonly<{ hypothesis: Hypothesis; end: number | undefined }>;

/** The hypotheses of each tier, ordered by where they begin, and those with long or open spans. */
type Kept = { tiers: Placed[][]; long: Placed[] };

const keptByList = new WeakMap<readonly Hypothesis[], Kept>();

/** The hypotheses of the list whose span meets the events from `from` to `to`, both included, through an index kept while the list is. */
export function meetingAmong(
  list: readonly Hypothesis[],
  from: number,
  to: number,
): readonly Hypothesis[] {
  const kept =
    keptByList.get(list) ??
    keptOf(list.map((hypothesis) => ({ hypothesis, end: hypothesis.end })));
  keptByList.set(list, kept);
  return meetingIn(kept, from, to);
}

export class PlacedHypotheses {
  readonly #byId = new Map<string, Hypothesis>();
  readonly #byKind = new Map<Hypothesis["kind"], Kept>();
  readonly #byKeyName = new Map<string, Hypothesis[]>();
  readonly #all = new Map<Hypothesis["kind"], Hypothesis[]>();
  readonly #byEnd = new Map<string, Hypothesis[]>();

  get(id: string): Hypothesis | undefined {
    return this.#byId.get(id);
  }

  has(id: string): boolean {
    return this.#byId.has(id);
  }

  /** Keeps the hypothesis, found by place as far as the given end, which is its own unless said otherwise. */
  add(hypothesis: Hypothesis, end = hypothesis.end): void {
    this.#byId.set(hypothesis.id, hypothesis);
    const ofKind = this.#all.get(hypothesis.kind) ?? [];
    ofKind.push(hypothesis);
    this.#all.set(hypothesis.kind, ofKind);
    if (hypothesis.end !== undefined) {
      const ending = `${hypothesis.kind}:${hypothesis.end}`;
      this.#byEnd.set(ending, [...(this.#byEnd.get(ending) ?? []), hypothesis]);
    }
    if ("key" in hypothesis && hypothesis.key !== undefined) {
      const named = `${hypothesis.kind}:${keyId(hypothesis.key)}`;
      this.#byKeyName.set(named, [
        ...(this.#byKeyName.get(named) ?? []),
        hypothesis,
      ]);
    }
    const kept = this.#byKind.get(hypothesis.kind) ?? keptOf([]);
    this.#byKind.set(hypothesis.kind, kept);
    const placed = { hypothesis, end };
    const tier = tierOf(placed);
    if (tier === undefined) {
      kept.long.push(placed);
      return;
    }
    const ordered = kept.tiers[tier] as Placed[];
    ordered.splice(firstStartingFrom(ordered, hypothesis.start + 1), 0, placed);
  }

  /** Every hypothesis of the kind kept, in the order they were kept. The list grows as more are kept. */
  ofKind(kind: Hypothesis["kind"]): readonly Hypothesis[] {
    return this.#all.get(kind) ?? [];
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

  /** The hypotheses of the kind whose own span ends at the event, in the order they were kept. */
  endingAt(kind: Hypothesis["kind"], event: number): readonly Hypothesis[] {
    return this.#byEnd.get(`${kind}:${event}`) ?? [];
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

function keptOf(list: readonly Placed[]): Kept {
  const kept: Kept = { tiers: TIERS.map(() => []), long: [] };
  for (const each of list) {
    const tier = tierOf(each);
    if (tier === undefined) kept.long.push(each);
    else kept.tiers[tier]?.push(each);
  }
  for (const ordered of kept.tiers)
    ordered.sort((one, other) => one.hypothesis.start - other.hypothesis.start);
  return kept;
}

function meetingIn(kept: Kept, from: number, to: number): Hypothesis[] {
  const isMeeting = ({ hypothesis, end }: Placed) =>
    hypothesis.start <= to && (end ?? Infinity) >= from;
  const found = kept.long.filter(isMeeting).map((each) => each.hypothesis);
  kept.tiers.forEach((ordered, tier) => {
    for (
      let index = firstStartingFrom(ordered, from - (TIERS[tier] ?? 0));
      index < ordered.length &&
      (ordered[index] as Placed).hypothesis.start <= to;
      index++
    ) {
      const each = ordered[index] as Placed;
      if (isMeeting(each)) found.push(each.hypothesis);
    }
  });
  return found;
}

/** The tier the span belongs to, or none for a long or open span. */
function tierOf({ hypothesis, end }: Placed): number | undefined {
  const span = (end ?? Infinity) - hypothesis.start;
  const tier = TIERS.findIndex((longest) => span <= longest);
  return tier < 0 ? undefined : tier;
}

function firstStartingFrom(ordered: readonly Placed[], start: number): number {
  let low = 0;
  let high = ordered.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((ordered[middle] as Placed).hypothesis.start < start) low = middle + 1;
    else high = middle;
  }
  return low;
}
