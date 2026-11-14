/**
 * Why a reading's support changed: the detector findings that differ between the best interpretation with the reading
 * and the best without it, compared before and after the event.
 */
import type { Scored } from "#state/harmonicAnalysis/engine/engine.ts";
import { contributionsOf } from "#state/harmonicAnalysis/engine/scoring.ts";
import {
  bestWith,
  type Snapshot,
} from "#state/harmonicAnalysis/engine/support.ts";
import type { Contribution } from "#state/harmonicAnalysis/patterns/pattern.ts";
import type { Rule } from "#state/harmonicAnalysis/rule.ts";

export type Reason = Readonly<{
  rule: Rule;
  /** How much the finding moved the reading's lead over the best interpretation without it, in points of score. */
  margin: number;
  description: string;
}>;

/** Findings that moved the lead by less than this are left out. */
const SMALLEST_MARGIN = 0.05;
const MOST_REASONS = 3;

/** The findings that moved the reading's support in the given direction at the later snapshot, the largest first. */
export function reasonsFor(
  id: string,
  before: Snapshot | undefined,
  after: Snapshot,
  direction: number,
): readonly Reason[] {
  const now = marginsOf(id, after);
  const earlier =
    before === undefined || bestWith(before, id, true) === undefined
      ? new Map<string, Found>()
      : marginsOf(id, before);
  const keys = new Set([...now.keys(), ...earlier.keys()]);
  return [...keys]
    .map((key) => {
      const found = now.get(key) ?? earlier.get(key);
      return {
        key,
        change: (now.get(key)?.margin ?? 0) - (earlier.get(key)?.margin ?? 0),
        found,
      };
    })
    .filter(
      ({ change, found }) =>
        found !== undefined &&
        Math.sign(change) === Math.sign(direction) &&
        Math.abs(change) >= SMALLEST_MARGIN,
    )
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    .slice(0, MOST_REASONS)
    .map(({ change, found }) => ({
      rule: found?.rule ?? "Continuity",
      margin: change,
      description: found?.description ?? "",
    }));
}

type Found = Readonly<{ margin: number; rule: Rule; description: string }>;

/** Each finding's part in the lead of the best interpretation with the reading over the best without it. */
function marginsOf(id: string, snapshot: Snapshot): ReadonlyMap<string, Found> {
  const withIt = contributionsByKey(bestWith(snapshot, id, true));
  const withoutIt = contributionsByKey(bestWith(snapshot, id, false));
  const margins = new Map<string, Found>();
  for (const key of new Set([...withIt.keys(), ...withoutIt.keys()])) {
    const own = withIt.get(key);
    const other = withoutIt.get(key);
    const margin = (own?.amount ?? 0) - (other?.amount ?? 0);
    if (margin === 0) continue;
    const source = own ?? other;
    if (source === undefined) continue;
    margins.set(key, {
      margin,
      rule: source.rule,
      description:
        own === undefined ||
        (other !== undefined && Math.abs(other.amount) > Math.abs(own.amount))
          ? otherwise(source.description)
          : source.description,
    });
  }
  return margins;
}

const contributionsCache = new WeakMap<
  Scored,
  ReadonlyMap<string, Contribution>
>();

function contributionsByKey(
  scored: Scored | undefined,
): ReadonlyMap<string, Contribution> {
  if (scored?.context === undefined) return new Map();
  const known = contributionsCache.get(scored);
  if (known !== undefined) return known;
  const found = new Map(
    contributionsOf(scored.context).map((contribution) => [
      contribution.key,
      contribution,
    ]),
  );
  contributionsCache.set(scored, found);
  return found;
}

/** A finding of the competing interpretation, worded as such. */
function otherwise(description: string): string {
  const opening = /^(The|A) /.test(description)
    ? description.charAt(0).toLowerCase()
    : description.charAt(0);
  return `Heard the other way, ${opening}${description.slice(1)}`;
}
