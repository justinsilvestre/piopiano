/**
 * Keys named by how they relate to the home key (see `harmonicAnalysisHomeKey.ts`), wherever the analysis page shows them.
 */
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { keyOfName } from "#state/harmonicAnalysis/keyRelation.ts";
import {
  keyNameBeside,
  keyRelationSentences,
} from "#state/harmonicAnalysis/keyRelationWords.ts";
import { type Key, keyName } from "#state/harmonicAnalysis/patterns/key.ts";

/**
 * The reading as the page shows it: a key named by how it relates to the home key, with its own name for a narrow bar,
 * and its sentence saying the same where the sentence only names the key. Any other reading, or a key where no home key is heard, is given back as it is.
 */
export function keyReadingNamed(
  hypothesis: Hypothesis,
  home: Key | undefined,
): Hypothesis {
  const key =
    hypothesis.layer === "Key" ? keyOfName(hypothesis.label) : undefined;
  if (key === undefined || home === undefined) return hypothesis;
  const byHome = namedKept.get(hypothesis) ?? new Map<string, Hypothesis>();
  namedKept.set(hypothesis, byHome);
  const homeName = keyName(home);
  const known = byHome.get(homeName);
  if (known !== undefined) return known;
  const named = namedFor(hypothesis, keyNameBeside(key, home));
  byHome.set(homeName, named);
  return named;
}

/** The readings named so far, by reading and then by the name of the home key, so that a bar is drawn again only when its name changes. */
const namedKept = new WeakMap<Hypothesis, Map<string, Hypothesis>>();

function namedFor(hypothesis: Hypothesis, label: string): Hypothesis {
  const { claim } = hypothesis;
  const isPlain = claim === `The music is in ${hypothesis.label}.`;
  return {
    ...hypothesis,
    label,
    shortLabel: hypothesis.label,
    claim: isPlain ? `The music is in ${label}.` : claim,
  };
}

/** What a closer look at a key says about how it relates to the home key, or nothing for another reading or where no home key is heard. */
export function keyRelationOf(
  hypothesis: Hypothesis,
  home: Key | undefined,
): readonly string[] {
  const key =
    hypothesis.layer === "Key" ? keyOfName(hypothesis.label) : undefined;
  return key === undefined || home === undefined
    ? []
    : keyRelationSentences(key, home);
}
