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

/**
 * A hypothesis with the event its span is taken to end at, which a settled hypothesis may give although it names no end,
 * and its rank in the order the caller lists hypotheses in.
 */
type Placed = Readonly<{
  hypothesis: Hypothesis;
  end: number | undefined;
  rank: number;
}>;

/** The hypotheses of each tier, ordered by where they begin, and those with long or open spans. */
type Kept = { tiers: Placed[][]; long: Placed[] };

const keptByList = new WeakMap<readonly Hypothesis[], Kept>();
const rankedByList = new WeakMap<readonly Hypothesis[], Kept>();

/**
 * The hypotheses of the list whose span meets the events from `from` to `to`, both included, through an index kept while the list is.
 * Given each hypothesis's rank, they come in order of rank, those of the same rank as the index finds them.
 */
export function meetingAmong(
  list: readonly Hypothesis[],
  from: number,
  to: number,
  rankOf?: (hypothesis: Hypothesis) => number,
): readonly Hypothesis[] {
  const byList = rankOf === undefined ? keptByList : rankedByList;
  const kept =
    byList.get(list) ??
    keptOf(
      list.map((hypothesis) => ({
        hypothesis,
        end: hypothesis.end,
        rank: rankOf?.(hypothesis) ?? 0,
      })),
    );
  byList.set(list, kept);
  const found = placedMeeting(kept, from, to);
  return (rankOf === undefined ? found : inRankOrder(found)).map(
    (each) => each.hypothesis,
  );
}

export class PlacedHypotheses {
  readonly #byId = new Map<string, Hypothesis>();
  readonly #byKind = new Map<Hypothesis["kind"], Kept>();
  readonly #byKeyName = new Map<string, Hypothesis[]>();
  readonly #all = new Map<Hypothesis["kind"], Hypothesis[]>();
  readonly #byEnd = new Map<string, Hypothesis[]>();
  readonly #byStart = new Map<string, Placed[]>();

  get(id: string): Hypothesis | undefined {
    return this.#byId.get(id);
  }

  has(id: string): boolean {
    return this.#byId.has(id);
  }

  /** Keeps the hypothesis, found by place as far as the given end, which is its own unless said otherwise, with its rank among the hypotheses kept. */
  add(hypothesis: Hypothesis, end = hypothesis.end, rank = 0): void {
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
    const placed = { hypothesis, end, rank };
    const beginning = `${hypothesis.kind}:${hypothesis.start}`;
    this.#byStart.set(beginning, [
      ...(this.#byStart.get(beginning) ?? []),
      placed,
    ]);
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
    return kept === undefined
      ? []
      : placedMeeting(kept, from, to).map((each) => each.hypothesis);
  }

  /** The hypotheses of the kind whose span meets the events from `from` to `to`, both included, in order of rank. */
  meetingInRankOrder(
    kind: Hypothesis["kind"],
    from: number,
    to: number,
  ): readonly Hypothesis[] {
    const kept = this.#byKind.get(kind);
    return kept === undefined
      ? []
      : inRankOrder(placedMeeting(kept, from, to)).map(
          (each) => each.hypothesis,
        );
  }

  /** The hypotheses of the kind that begin at one of the events, in order of rank. */
  beginningAtInRankOrder(
    kind: Hypothesis["kind"],
    starts: Iterable<number>,
  ): readonly Hypothesis[] {
    const found = [...new Set(starts)].flatMap(
      (start) => this.#byStart.get(`${kind}:${start}`) ?? [],
    );
    return inRankOrder(found).map((each) => each.hypothesis);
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

/** The placed hypotheses in order of rank, those of the same rank in the order given. */
function inRankOrder(placed: Placed[]): readonly Placed[] {
  return placed.length < 2
    ? placed
    : placed.sort((one, other) => one.rank - other.rank);
}

function placedMeeting(kept: Kept, from: number, to: number): Placed[] {
  const isMeeting = ({ hypothesis, end }: Placed) =>
    hypothesis.start <= to && (end ?? Infinity) >= from;
  const found = kept.long.filter(isMeeting);
  kept.tiers.forEach((ordered, tier) => {
    for (
      let index = firstStartingFrom(ordered, from - (TIERS[tier] ?? 0));
      index < ordered.length &&
      (ordered[index] as Placed).hypothesis.start <= to;
      index++
    ) {
      const each = ordered[index] as Placed;
      if (isMeeting(each)) found.push(each);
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
