/** The key a key reading changes the mode of, among the keys with bars at an event (see `harmonicAnalysisModeChanges.ts`). */
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import type { Belief } from "#state/harmonicAnalysis/belief.ts";
import { keyOfName, relationOf } from "#state/harmonicAnalysis/keyRelation.ts";
import { type Key, keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import { shownAt } from "#state/page/harmonicAnalysisBarsShown.ts";
import { modeChangeSentence } from "#state/page/harmonicAnalysisModeChanges.ts";

/**
 * What a closer look at a key says where it changes the mode of a key other than the home key (see `parallelKeyBefore`): the key it changes the mode of, and how.
 * Where that key is the home key, the key's relation to the home key says so already.
 */
export function keyModeChangeOf(
  analysis: Analysis,
  eventIndex: number,
  hypothesis: Hypothesis,
  home: Key | undefined,
): Readonly<{ against: string; sentence: string }> | undefined {
  const before = parallelKeyBefore(analysis, eventIndex, hypothesis);
  const key = keyOfName(hypothesis.label);
  if (before === undefined || key === undefined) return undefined;
  if (home !== undefined && keyName(home) === keyName(before)) return undefined;
  return {
    against: keyName(before),
    sentence: modeChangeSentence(key, before),
  };
}

/**
 * The key, among those with bars at the event, whose mode the key reading changes: the one with the same tonic in the other mode
 * whose bar begins before the reading's and has not ended where the reading's begins. A reading that is not a key, or that has no bar there, has none.
 */
export function parallelKeyBefore(
  analysis: Analysis,
  eventIndex: number,
  hypothesis: Hypothesis,
): Key | undefined {
  const keys = keyBeliefsAt(analysis, eventIndex);
  const own = keys.find((each) => each.belief.hypothesis.id === hypothesis.id);
  if (own === undefined) return undefined;
  const { start } = own.belief.span;
  return keys.find(
    ({ belief, key }) =>
      relationOf(own.key, key) === "Parallel" &&
      belief.span.start < start &&
      (belief.span.end ?? Number.POSITIVE_INFINITY) >= start,
  )?.key;
}

type KeyBelief = Readonly<{ belief: Belief; key: Key }>;

/** The keys with bars at the event, kept for the latest event asked about in each analysis, since every key bar asks for them. */
function keyBeliefsAt(
  analysis: Analysis,
  eventIndex: number,
): readonly KeyBelief[] {
  const known = keyBeliefsKept.get(analysis);
  if (known?.eventIndex === eventIndex) return known.keys;
  const keys = shownAt(analysis, eventIndex).flatMap((belief) => {
    const key =
      belief.hypothesis.layer === "Key"
        ? keyOfName(belief.hypothesis.label)
        : undefined;
    return key === undefined ? [] : [{ belief, key }];
  });
  keyBeliefsKept.set(analysis, { eventIndex, keys });
  return keys;
}

const keyBeliefsKept = new WeakMap<
  Analysis,
  Readonly<{ eventIndex: number; keys: readonly KeyBelief[] }>
>();
