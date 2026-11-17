/**
 * Whether a key supports what is built on it at one place: Roman numerals, changes of key, successions, and whatever depends on a key.
 * A Roman numeral names a chord's function in the key the music is heard in at that chord, so a key supports what is built at an event
 * where it is not set aside there (see `isOutrankedAt`): within the margin of keys at that event, or held offered there.
 * A key is held offered while it awaits proof, as the old key does after a change of key until a cadence confirms the change,
 * and while the music is away from it by a change of key that no cadence has confirmed.
 * Such a key stays one the music can be heard in: a change of key without a cadence that confirms it is a tonicization (Burstein & Straus, pp. 374, 386),
 * a passage that goes on to cadence in the home key is heard in that key (Kostka, Payne & Almén, p. 256),
 * and even cadences in other keys can be heard as embellishing chords of the home key, which the ear does not lose track of (p. 154).
 * Once the music has left a key, so that the key falls beyond the margin at a place, nothing new is built in it there.
 * What is built on a key asks about it where it begins, except a change of key, which asks about the key it leaves just before the change:
 * just before it begins, or, where the music is already heard in the new key there, just before the music came to the new key.
 */

import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import {
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  mergedRanges,
  type Range,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import { keyId } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  isOutrankedAt,
  placesOf,
} from "#state/harmonicAnalysis/shortfallByPlace.ts";

/** How the keys stand by place for the builders at one ranking of keys, and where that changed since the ranking before. */
export type KeyStanding = Readonly<{
  /** Whether the key hypothesis supports what is built on it at the event. */
  isHeardAt: (key: Hypothesis, event: number) => boolean;
  /** Whether the key hypothesis supports the hypothesis built on it, at the place where that hypothesis asks about its key. */
  supports: (built: Hypothesis, key: Hypothesis) => boolean;
  /** The ids of the key hypotheses on the best path of keys. */
  bestKeyIds: ReadonlySet<string>;
  /** The keys whose standing changed somewhere in their spans. */
  moved: Changes;
  /** The events, first and last, at which a key's standing changed. */
  movedRanges: readonly Range[];
}>;

/** Keys standing as their status says, wherever they are asked about. */
export const keysByStatus: KeyStanding = {
  isHeardAt: (key) => isLive(key),
  supports: (_built, key) => isLive(key),
  bestKeyIds: new Set(),
  moved: new Map(),
  movedRanges: [],
};

/** Whether the key hypothesis is live and, as the ranking of keys stands, not set aside at the event. */
export function isKeyHeardAt(
  ranking: Ranking | undefined,
  key: Hypothesis,
  event: number,
): boolean {
  return (
    isLive(key) &&
    (ranking === undefined || !isOutrankedAt(ranking, key.id, event))
  );
}

/** How the keys stand at the ranking given, with what changed since the ranking before. */
export function keyStandingOf(
  before: Ranking | undefined,
  after: Ranking,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): KeyStanding {
  const moved = new Map<string, Hypothesis | undefined>();
  const movedRanges: Range[] = [];
  for (const key of ofKinds(hypotheses, ["Key"])) {
    if (!isLive(key)) continue;
    const ranges = rangesBetween(
      setAsideOf(before, key),
      setAsideOf(after, key),
    );
    if (ranges.length === 0) continue;
    moved.set(key.id, key);
    movedRanges.push(...ranges);
  }
  return {
    isHeardAt: (key, event) => isKeyHeardAt(after, key, event),
    supports: (built, key) =>
      isKeyHeardAt(after, key, placeOfKeyFor(after, hypotheses, built)),
    bestKeyIds: new Set(after.best.map((each) => each.id)),
    moved,
    movedRanges: mergedRanges(movedRanges),
  };
}

/** The event at which the hypothesis asks whether the keys it rests on are heard, as the best path of keys stands. */
function placeOfKeyFor(
  ranking: Ranking,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  built: Hypothesis,
): number {
  if (built.kind !== "Modulation") return built.start;
  const before = Math.max(built.start - 1, 0);
  const segment = ranking.best.find(
    (each) => each.from <= before && before < each.to,
  );
  const key = hypotheses.get(segment?.id ?? "");
  const isInNewKey = key?.kind === "Key" && keyId(key.key) === keyId(built.to);
  return isInNewKey && segment !== undefined
    ? Math.max(segment.from - 1, 0)
    : before;
}

type Stretch = Readonly<{ from: number; to: number }>;

/**
 * The stretches of the key's span over which the ranking sets it aside, from where it begins.
 * Before the places the ranking divides its span into, the key stands as it does at the first of them.
 */
function setAsideOf(
  ranking: Ranking | undefined,
  key: Hypothesis,
): readonly Stretch[] {
  if (ranking === undefined) return [];
  const places = placesOf(ranking, key.id) ?? [];
  const first = places[0];
  const before =
    first !== undefined && key.start < first.from
      ? [{ from: key.start, to: first.from, isOutranked: first.isOutranked }]
      : [];
  return [...before, ...places].filter((each) => each.isOutranked);
}

/** The events at which one set of stretches covers and the other does not, as ranges of first and last event. */
function rangesBetween(
  first: readonly Stretch[],
  second: readonly Stretch[],
): readonly Range[] {
  const bounds = [
    ...new Set([...first, ...second].flatMap((each) => [each.from, each.to])),
  ].sort((one, other) => one - other);
  const covers = (stretches: readonly Stretch[], event: number) =>
    stretches.some((each) => each.from <= event && event < each.to);
  return bounds.slice(1).flatMap((to, index) => {
    const from = bounds[index] as number;
    return covers(first, from) === covers(second, from) ? [] : [[from, to - 1]];
  });
}
