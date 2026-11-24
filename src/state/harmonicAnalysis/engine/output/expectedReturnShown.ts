/** How the screen words the expectation of a return to the key a passage began in. */
import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { relationOf } from "#state/harmonicAnalysis/keyRelation.ts";
import { keyNameByMode } from "#state/harmonicAnalysis/keyRelationWords.ts";
import { returnToMainKey } from "#state/harmonicAnalysis/patterns/functionRules.ts";

/**
 * The words for a return to the key the passage began in from a key with the same tonic, named as the other mode of the key the music is in,
 * as the key row names a change of mode: "a return to F major, the major mode of F minor". Any other expectation gets no words here.
 */
export function returnLabelOf(
  expectation: Expectation,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): string | undefined {
  const { ground } = expectation;
  if (ground.kind !== "Tendency" || ground.rule.id !== returnToMainKey.id)
    return undefined;
  const from = hypotheses.get(expectation.raisedBy);
  const home = hypotheses.get(expectation.presumes[0] ?? "");
  if (from?.kind !== "Key" || home?.kind !== "Key") return undefined;
  return relationOf(from.key, home.key) === "Parallel"
    ? `a return to ${keyNameByMode(home.key, from.key)}`
    : undefined;
}
