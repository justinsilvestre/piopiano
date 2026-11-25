/**
 * The hypotheses as an event revises them, with a log of which ones changed.
 * A hypothesis set again with the same content keeps the object it had, so that what did not change stays recognisably the same.
 * Each builder of a derived layer asks for what changed since it last ran, and works out again only what rests on that.
 * A settled hypothesis is no longer listed, so that what an event works through stays as large as the hindsight,
 * but it can still be looked up by its id, as what a hypothesis rests on.
 */

import { equals } from "#core/equals.ts";
import { LayeredMap } from "#state/harmonicAnalysis/engine/collections/layeredMap.ts";
import {
  meetingAmong,
  meets,
  PlacedHypotheses,
} from "#state/harmonicAnalysis/engine/collections/placedHypotheses.ts";
import { beginningAtAny } from "#state/harmonicAnalysis/engine/collections/startIndex.ts";
import {
  type Hypothesis,
  isLive,
  type KeyHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { Range } from "#state/harmonicAnalysis/engine/rebuilding.ts";
import { keyId } from "#state/harmonicAnalysis/patterns/key.ts";

/** The hypotheses that changed, by id, each with the version seen before the change, or `undefined` for one that is new. */
export type Changes = ReadonlyMap<string, Hypothesis | undefined>;

type Entry = Readonly<{ id: string; earlier: Hypothesis | undefined }>;

/** What every revision made from one another shares: the settled hypotheses, the order in which each id was first set, and the settled hypotheses of each kind in that order. */
type Shared = {
  settled: PlacedHypotheses;
  order: Map<string, number>;
  settledInOrder: Map<Hypothesis["kind"], readonly Hypothesis[]>;
};

export class Revision extends Map<string, Hypothesis> {
  readonly #log: Entry[] = [];
  /** Shared by every revision made from this one and added to as the music goes on. */
  readonly #shared: Shared;
  readonly #dependents: LayeredMap<readonly string[]>;
  /** The listed hypotheses of each kind. A kind's map may be shared with the revision this one was made from, or with one made from it, until either changes that kind. */
  readonly #kinds: Map<Hypothesis["kind"], Map<string, Hypothesis>>;
  readonly #ownKinds = new Set<Hypothesis["kind"]>();
  readonly #lists = new Map<Hypothesis["kind"], readonly Hypothesis[]>();
  readonly #liveLists = new Map<Hypothesis["kind"], readonly Hypothesis[]>();

  /** The hypotheses before the event. A revision given keeps its own indexes, and this one starts from copies of them. */
  constructor(before: ReadonlyMap<string, Hypothesis>) {
    super();
    for (const [id, hypothesis] of before) super.set(id, hypothesis);
    if (before instanceof Revision) {
      this.#shared = before.#shared;
      this.#dependents = new LayeredMap(before.#dependents);
      this.#kinds = new Map(before.#kinds);
      before.#ownKinds.clear();
      return;
    }
    this.#shared = {
      settled: new PlacedHypotheses(),
      order: new Map(),
      settledInOrder: new Map(),
    };
    this.#dependents = new LayeredMap();
    this.#kinds = new Map();
    for (const hypothesis of before.values()) this.#index(hypothesis);
  }

  override get(id: string): Hypothesis | undefined {
    return super.get(id) ?? this.#shared.settled.get(id);
  }

  override has(id: string): boolean {
    return super.has(id) || this.#shared.settled.has(id);
  }

  /** Whether the hypothesis with the given id is listed: set and not settled. */
  isListed(id: string): boolean {
    return super.has(id);
  }

  /** Stops listing the hypotheses with the given ids, which can still be looked up, by place up to where each one's span ends. */
  settle(
    ids: Iterable<string>,
    endOf: (hypothesis: Hypothesis) => number | undefined = (each) => each.end,
  ): void {
    for (const id of ids) {
      const hypothesis = super.get(id);
      if (hypothesis === undefined) continue;
      this.#shared.settled.add(
        hypothesis,
        endOf(hypothesis),
        this.#shared.order.get(id) ?? 0,
      );
      super.delete(id);
      this.#ownKind(hypothesis.kind).delete(id);
      this.#lists.delete(hypothesis.kind);
      this.#liveLists.delete(hypothesis.kind);
    }
  }

  override set(id: string, hypothesis: Hypothesis): this {
    const earlier = this.get(id);
    if (earlier === hypothesis) return this;
    if (earlier !== undefined && equals(earlier, hypothesis)) return this;
    this.#log.push({ id, earlier });
    for (const support of earlier?.restsOn ?? [])
      this.#dependents.set(
        support,
        (this.#dependents.get(support) ?? []).filter((each) => each !== id),
      );
    this.#index(hypothesis);
    return super.set(id, hypothesis);
  }

  /** The ids of the hypotheses that name the given one among those they rest on. */
  dependentsOf(id: string): readonly string[] {
    return this.#dependents.get(id) ?? [];
  }

  /** The hypotheses of a kind, in the order they were first set. */
  ofKind<Kind extends Hypothesis["kind"]>(
    kind: Kind,
  ): readonly Extract<Hypothesis, { kind: Kind }>[] {
    const list = this.#lists.get(kind) ?? [
      ...(this.#kinds.get(kind)?.values() ?? []),
    ];
    this.#lists.set(kind, list);
    return list as readonly Extract<Hypothesis, { kind: Kind }>[];
  }

  /** The live hypotheses of a kind, in the order they were first set. */
  liveOfKind<Kind extends Hypothesis["kind"]>(
    kind: Kind,
  ): readonly Extract<Hypothesis, { kind: Kind }>[] {
    const list = this.#liveLists.get(kind) ?? this.ofKind(kind).filter(isLive);
    this.#liveLists.set(kind, list);
    return list as readonly Extract<Hypothesis, { kind: Kind }>[];
  }

  /**
   * The hypotheses of the kinds, settled or not, whose span meets the events from `from` to `to`, both included,
   * each kind in the order its hypotheses were first set.
   */
  meeting(
    kinds: readonly Hypothesis["kind"][],
    from: number,
    to: number,
  ): readonly Hypothesis[] {
    const { order } = this.#shared;
    const rankOf = (each: Hypothesis) => order.get(each.id) ?? 0;
    return kinds.flatMap((kind) => {
      const listed = meetingAmong(this.ofKind(kind), from, to, rankOf);
      const settled = this.#shared.settled
        .meetingInRankOrder(kind, from, to)
        .filter((each) => !super.has(each.id));
      return settled.length === 0
        ? listed
        : this.mergedInFirstSetOrder(listed, settled);
    });
  }

  /** The hypotheses of the kind, settled or not, that begin at one of the events, in the order they were first set. */
  beginningAt(
    kind: Hypothesis["kind"],
    starts: readonly number[],
  ): readonly Hypothesis[] {
    const listed = this.inFirstSetOrder(
      beginningAtAny(this.ofKind(kind), starts),
    );
    const settled = this.#shared.settled
      .beginningAtInRankOrder(kind, starts)
      .filter((each) => !super.has(each.id));
    return settled.length === 0
      ? listed
      : this.mergedInFirstSetOrder(listed, settled);
  }

  /**
   * The listed hypotheses of the kinds, with the settled ones whose span meets one of the ranges widened by the margin on each side,
   * each kind in the order its hypotheses were first set.
   */
  near(
    kinds: readonly Hypothesis["kind"][],
    ranges: readonly Range[],
    margin: number,
  ): readonly Hypothesis[] {
    return kinds.flatMap((kind) => {
      const listed = this.ofKind(kind);
      const reached = new Set(
        ranges.flatMap(([low, high]) =>
          this.settledMeeting(kind, low - margin, high + margin),
        ),
      );
      return reached.size === 0
        ? listed
        : this.inFirstSetOrder([...listed, ...reached]);
    });
  }

  /** The settled hypotheses of the kind whose span meets the events from `from` to `to`, both included, unless listed again. */
  settledMeeting(
    kind: Hypothesis["kind"],
    from: number,
    to: number,
  ): readonly Hypothesis[] {
    return this.#shared.settled
      .meeting(kind, from, to)
      .filter((each) => !super.has(each.id));
  }

  /** The settled hypotheses of the kind whose own span ends at the event, unless listed again. */
  settledEndingAt(
    kind: Hypothesis["kind"],
    event: number,
  ): readonly Hypothesis[] {
    return this.#shared.settled
      .endingAt(kind, event)
      .filter((each) => !super.has(each.id));
  }

  /** Every hypothesis of the kind ever settled, listed again or not, in the order they were settled. The list grows as more are settled. */
  everSettledOfKind(kind: Hypothesis["kind"]): readonly Hypothesis[] {
    return this.#shared.settled.ofKind(kind);
  }

  /** Every settled hypothesis of the kind not listed again, in the order they were first set. */
  settledOfKind<Kind extends Hypothesis["kind"]>(
    kind: Kind,
  ): readonly Extract<Hypothesis, { kind: Kind }>[] {
    const { settled, settledInOrder } = this.#shared;
    const all = settled.ofKind(kind);
    const known = settledInOrder.get(kind) ?? [];
    const ordered =
      known.length === all.length ? known : this.inFirstSetOrder([...all]);
    settledInOrder.set(kind, ordered);
    return ordered.filter(
      (each): each is Extract<Hypothesis, { kind: Kind }> =>
        each.kind === kind && !super.has(each.id),
    );
  }

  /** The settled hypotheses of the kind about the key with the given id, unless listed again. */
  settledInKeyNamed<Kind extends Hypothesis["kind"]>(
    kind: Kind,
    name: string,
  ): readonly Extract<Hypothesis, { kind: Kind }>[] {
    return this.#shared.settled
      .inKeyNamed(kind, name)
      .filter((each) => !super.has(each.id));
  }

  /** The hypotheses given, in the order they were first set: the list itself where it is in that order already. */
  inFirstSetOrder<Item extends Hypothesis>(
    hypotheses: readonly Item[],
  ): readonly Item[] {
    if (hypotheses.length < 2) return hypotheses;
    const { order } = this.#shared;
    const ranked = hypotheses.map(
      (each) => [order.get(each.id) ?? 0, each] as const,
    );
    if (ranked.every(([rank], index) => rank >= (ranked[index - 1]?.[0] ?? 0)))
      return hypotheses;
    return ranked.sort(([one], [other]) => one - other).map(([, each]) => each);
  }

  /** The hypotheses of both lists, each already in the order they were first set, in that order. */
  mergedInFirstSetOrder<Item extends Hypothesis>(
    one: readonly Item[],
    other: readonly Item[],
  ): readonly Item[] {
    const { order } = this.#shared;
    const rankOf = (item: Item | undefined) =>
      item === undefined ? Infinity : (order.get(item.id) ?? 0);
    const merged: Item[] = [];
    let [first, second] = [0, 0];
    while (first < one.length || second < other.length)
      if (rankOf(one[first]) <= rankOf(other[second]))
        merged.push(one[first++] as Item);
      else merged.push(other[second++] as Item);
    return merged;
  }

  /** The key hypotheses, settled or not, of the key with the given id, in the order they were first set. */
  keysNamed(name: string): readonly KeyHypothesis[] {
    const listed = listedKeysByName(this.ofKind("Key")).get(name) ?? [];
    const settled = this.settledInKeyNamed("Key", name);
    return settled.length === 0
      ? listed
      : this.inFirstSetOrder([...listed, ...settled]);
  }

  #index(hypothesis: Hypothesis): void {
    const { order } = this.#shared;
    if (!order.has(hypothesis.id)) order.set(hypothesis.id, order.size);
    for (const support of hypothesis.restsOn) {
      const dependents = this.#dependents.get(support) ?? [];
      if (!dependents.includes(hypothesis.id))
        this.#dependents.set(support, [...dependents, hypothesis.id]);
    }
    this.#ownKind(hypothesis.kind).set(hypothesis.id, hypothesis);
    this.#lists.delete(hypothesis.kind);
    this.#liveLists.delete(hypothesis.kind);
  }

  /** The map of the kind's listed hypotheses, copied first if it is shared. */
  #ownKind(kind: Hypothesis["kind"]): Map<string, Hypothesis> {
    const shared = this.#kinds.get(kind);
    if (shared !== undefined && this.#ownKinds.has(kind)) return shared;
    const own = new Map(shared);
    this.#kinds.set(kind, own);
    this.#ownKinds.add(kind);
    return own;
  }

  /** A place in the log, from which `changesSince` lists what changed. */
  mark(): number {
    return this.#log.length;
  }

  /** What changed after the mark, with what was there at the mark. */
  changesSince(mark: number): Changes {
    const found = new Map<string, Hypothesis | undefined>();
    for (let index = mark; index < this.#log.length; index++) {
      const { id, earlier } = this.#log[index] as Entry;
      if (!found.has(id)) found.set(id, earlier);
    }
    return found;
  }
}

/** The changes of both, where an id changed in both keeping the version seen before the first. */
export function joined(first: Changes, second: Changes): Changes {
  if (first.size === 0) return second;
  if (second.size === 0) return first;
  const found = new Map(first);
  for (const [id, earlier] of second)
    if (!found.has(id)) found.set(id, earlier);
  return found;
}

/** The changes each builder has yet to work from, by the builder's name. */
export type Unseen = ReadonlyMap<string, Changes>;

/** Keeps track, over one event, of what each builder has worked from, so that the next event gives it only what it has not seen. */
export class BuilderLog {
  readonly #revision: Revision;
  readonly #unseen: Map<string, Changes>;
  readonly #marks = new Map<string, number>();

  constructor(revision: Revision, unseen: Unseen) {
    this.#revision = revision;
    this.#unseen = new Map(unseen);
  }

  /** What changed since the builder last ran, which it then counts as seen. */
  take(name: string): Changes {
    const changes = this.#pending(name);
    this.#unseen.delete(name);
    this.#marks.set(name, this.#revision.mark());
    return changes;
  }

  /** Counts the builder's own hypotheses, added after it ran, as seen. */
  seeOwn(name: string): void {
    this.#marks.set(name, this.#revision.mark());
  }

  /** What each builder has yet to see once the event is over. */
  unseenAfter(names: Iterable<string>): Unseen {
    return new Map([...names].map((name) => [name, this.#pending(name)]));
  }

  #pending(name: string): Changes {
    return joined(
      this.#unseen.get(name) ?? new Map(),
      this.#revision.changesSince(this.#marks.get(name) ?? 0),
    );
  }
}

/** The hypotheses of the given kinds, each kind in the order its hypotheses were first set, through the revision's index where there is one. */
export function ofKinds(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  kinds: readonly Hypothesis["kind"][],
): readonly Hypothesis[] {
  if (hypotheses instanceof Revision)
    return kinds.flatMap((kind) => hypotheses.ofKind(kind));
  return [...hypotheses.values()].filter((each) => kinds.includes(each.kind));
}

/** Whether the hypothesis with the given id is listed, rather than settled or unknown. */
export function isListed(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  id: string,
): boolean {
  return hypotheses instanceof Revision
    ? hypotheses.isListed(id)
    : hypotheses.has(id);
}

/** The hypotheses of the kind, settled or not, in the order they were first set. */
export function everyOfKind<Kind extends Hypothesis["kind"]>(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  kind: Kind,
): readonly Extract<Hypothesis, { kind: Kind }>[] {
  const listed = ofKinds(hypotheses, [kind]) as readonly Extract<
    Hypothesis,
    { kind: Kind }
  >[];
  if (!(hypotheses instanceof Revision)) return listed;
  const settled = hypotheses.settledOfKind(kind);
  return settled.length === 0
    ? listed
    : hypotheses.mergedInFirstSetOrder(
        hypotheses.inFirstSetOrder(listed),
        settled,
      );
}

/**
 * The hypotheses of the kind, settled or not, whose span meets the events from `from` to `to`, both included, in no set order.
 * It spares the work of ordering them, for a question whose answer does not depend on their order.
 */
export function meetingInAnyOrder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  kind: Hypothesis["kind"],
  from: number,
  to: number,
): readonly Hypothesis[] {
  if (!(hypotheses instanceof Revision))
    return meeting(hypotheses, [kind], from, to);
  return [
    ...meetingAmong(hypotheses.ofKind(kind), from, to),
    ...hypotheses.settledMeeting(kind, from, to),
  ];
}

/** The hypotheses of the kinds, settled or not, whose span meets the events from `from` to `to`, both included. */
export function meeting(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  kinds: readonly Hypothesis["kind"][],
  from: number,
  to: number,
): readonly Hypothesis[] {
  if (hypotheses instanceof Revision)
    return hypotheses.meeting(kinds, from, to);
  return ofKinds(hypotheses, kinds).filter((each) => meets(each, from, to));
}

/** The hypotheses of the kind, settled or not, that begin at one of the events. */
export function beginningAt(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  kind: Hypothesis["kind"],
  starts: readonly number[],
): readonly Hypothesis[] {
  if (hypotheses instanceof Revision)
    return hypotheses.beginningAt(kind, starts);
  return ofKinds(hypotheses, [kind]).filter((each) =>
    starts.includes(each.start),
  );
}

/** The key hypotheses, settled or not, of the key with the given id. */
export function keysNamed(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  name: string,
): readonly KeyHypothesis[] {
  if (hypotheses instanceof Revision) return hypotheses.keysNamed(name);
  return ofKinds(hypotheses, ["Key"]).flatMap((each) =>
    each.kind === "Key" && keyId(each.key) === name ? [each] : [],
  );
}

const keysByNameByList = new WeakMap<
  readonly Hypothesis[],
  ReadonlyMap<string, readonly KeyHypothesis[]>
>();

function listedKeysByName(
  keys: readonly Hypothesis[],
): ReadonlyMap<string, readonly KeyHypothesis[]> {
  const known = keysByNameByList.get(keys);
  if (known !== undefined) return known;
  const found = new Map<string, KeyHypothesis[]>();
  for (const each of keys)
    if (each.kind === "Key") {
      const name = keyId(each.key);
      found.set(name, [...(found.get(name) ?? []), each]);
    }
  keysByNameByList.set(keys, found);
  return found;
}

/** The ids of the hypotheses, settled or not, that name the given one among those they rest on. */
export function dependentsOf(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  id: string,
): readonly string[] {
  if (hypotheses instanceof Revision) return hypotheses.dependentsOf(id);
  return [...hypotheses.values()].flatMap((each) =>
    each.restsOn.includes(id) ? [each.id] : [],
  );
}

/** The listed hypotheses of the kinds, with the settled ones whose span meets one of the ranges widened by the margin on each side. */
export function near(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  kinds: readonly Hypothesis["kind"][],
  ranges: readonly Range[],
  margin: number,
): readonly Hypothesis[] {
  if (hypotheses instanceof Revision)
    return hypotheses.near(kinds, ranges, margin);
  return ofKinds(hypotheses, kinds);
}

/** The hypotheses given, in the order they were first set where the hypotheses are a revision, and as given otherwise. */
export function inFirstSetOrder<Item extends Hypothesis>(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  items: readonly Item[],
): readonly Item[] {
  return hypotheses instanceof Revision
    ? hypotheses.inFirstSetOrder(items)
    : items;
}
