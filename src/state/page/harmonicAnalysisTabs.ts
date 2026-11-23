/**
 * A tonicization is a moment inside a key, not a key of its own (see `harmonicAnalysisTonicizations.ts`),
 * so it is drawn as a tab joined to the underside of its key's bar, over the stretch of its applied chord and the chord it tonicizes,
 * rather than as a bar ranked among the keys. Where its key has no bar over that stretch, it has none either.
 */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type { Belief } from "#state/harmonicAnalysis/belief.ts";
import { keyOfName } from "#state/harmonicAnalysis/keyRelation.ts";
import { keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import type { Shown } from "#state/page/harmonicAnalysisBarsShown.ts";
import type { Placed } from "#state/page/harmonicAnalysisLanePlacement.ts";
import {
  tonicizationLabelForms,
  tonicizationOf,
} from "#state/page/harmonicAnalysisTonicizations.ts";

export type Tab = Readonly<{
  /** The words on the tab, from the widest form down. */
  labelForms: readonly string[];
  /** Whether the chord it tonicizes has yet to arrive, so that its edge is dashed. */
  isAwaitingGoal: boolean;
  /** How likely the key it hangs from is, so that it is drawn in that bar's tint. */
  keyLikelihood: number;
}>;

/**
 * The bars of the key row with each tonicization moved beneath the bar of its key, over only the stretch it shares with that bar,
 * and with those whose key has no bar there left out. Other bars are given back as they are.
 */
export function withTabsBeneathKeys(
  analysis: Analysis,
  shown: readonly Shown[],
): readonly Shown[] {
  const keys = shown.flatMap((bar) => {
    const key = keyOfName(bar.belief.hypothesis.label);
    return bar.dropped === undefined && key !== undefined
      ? [{ belief: bar.belief, name: keyName(key) }]
      : [];
  });
  return shown.flatMap((bar) => {
    const found = tonicizationOf(analysis, bar.belief.hypothesis);
    if (found === undefined) return [bar];
    const owner = keys.find(
      ({ belief, name }) =>
        name === keyName(found.key) &&
        overlapOf(belief, bar.belief) !== undefined,
    );
    const span = owner && overlapOf(owner.belief, bar.belief);
    return owner === undefined || span === undefined
      ? []
      : [
          {
            ...bar,
            belief: { ...bar.belief, span },
            beneath: owner.belief.hypothesis.id,
            isTab: true,
          },
        ];
  });
}

/** The stretch two readings share, or nothing where they do not overlap. A stretch with no end is still going on. */
function overlapOf(one: Belief, other: Belief): Belief["span"] | undefined {
  const start = Math.max(one.span.start, other.span.start);
  const ends = [one.span.end, other.span.end].flatMap((end) =>
    end === undefined ? [] : [end],
  );
  const end = ends.length === 0 ? undefined : Math.min(...ends);
  return end === undefined || start < end ? { start, end } : undefined;
}

/** Finds how a placed bar is drawn as a tab, or nothing for a bar of its own. */
export function tabFinder(
  analysis: Analysis,
  placed: readonly Placed[],
): (bar: Placed) => Tab | undefined {
  const byId = new Map(placed.map((bar) => [bar.belief.hypothesis.id, bar]));
  return (bar) => {
    const owner = byId.get(bar.tabOf ?? "");
    if (owner === undefined) return undefined;
    const { hypothesis, fit } = bar.belief;
    return {
      labelForms: tonicizationLabelForms(tonicizationOf(analysis, hypothesis)),
      isAwaitingGoal: fit !== undefined && fit < 1,
      keyLikelihood: owner.belief.likelihood,
    };
  };
}
