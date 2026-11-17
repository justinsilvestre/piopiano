/**
 * The hypotheses as an event revises them, with a log of which ones changed.
 * A hypothesis set again with the same content keeps the object it had, so that what did not change stays recognisably the same.
 * Each builder of a derived layer asks for what changed since it last ran, and works out again only what rests on that.
 */

import { equals } from "#core/equals.ts";
import {
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";

/** The hypotheses that changed, by id, each with the version seen before the change, or `undefined` for one that is new. */
export type Changes = ReadonlyMap<string, Hypothesis | undefined>;

type Entry = Readonly<{ id: string; earlier: Hypothesis | undefined }>;

export class Revision extends Map<string, Hypothesis> {
  readonly #log: Entry[] = [];
  readonly #dependents: Map<string, readonly string[]>;
  readonly #kinds: Map<Hypothesis["kind"], Map<string, Hypothesis>>;
  readonly #lists = new Map<Hypothesis["kind"], readonly Hypothesis[]>();
  readonly #liveLists = new Map<Hypothesis["kind"], readonly Hypothesis[]>();

  /** The hypotheses before the event. A revision given keeps its own indexes, and this one starts from copies of them. */
  constructor(before: ReadonlyMap<string, Hypothesis>) {
    super();
    for (const [id, hypothesis] of before) super.set(id, hypothesis);
    if (before instanceof Revision) {
      this.#dependents = new Map(before.#dependents);
      this.#kinds = new Map(
        [...before.#kinds].map(([kind, each]) => [kind, new Map(each)]),
      );
      return;
    }
    this.#dependents = new Map();
    this.#kinds = new Map();
    for (const hypothesis of before.values()) this.#index(hypothesis);
  }

  override set(id: string, hypothesis: Hypothesis): this {
    const earlier = super.get(id);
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

  #index(hypothesis: Hypothesis): void {
    for (const support of hypothesis.restsOn) {
      const dependents = this.#dependents.get(support) ?? [];
      if (!dependents.includes(hypothesis.id))
        this.#dependents.set(support, [...dependents, hypothesis.id]);
    }
    const ofKind = this.#kinds.get(hypothesis.kind) ?? new Map();
    ofKind.set(hypothesis.id, hypothesis);
    this.#kinds.set(hypothesis.kind, ofKind);
    this.#lists.delete(hypothesis.kind);
    this.#liveLists.delete(hypothesis.kind);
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
