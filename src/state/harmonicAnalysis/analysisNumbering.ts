/**
 * The analysis's hypotheses numbered in order, with each one's rivals and the hypotheses it depends on as numbers,
 * so that work over many hypotheses at once, such as finding interpretations, can use arrays rather than sets of ids.
 * It is worked out once for each analysis.
 */
import {
  type Analysis,
  hypothesesOf,
  rivalIdsOf,
} from "#state/harmonicAnalysis/analysis.ts";

export type Numbering = Readonly<{
  numberOf: ReadonlyMap<string, number>;
  ids: readonly string[];
  rivals: readonly Int32Array[];
  dependsOn: readonly Int32Array[];
}>;

const numberings = new WeakMap<Analysis, Numbering>();

export function numberingOf(analysis: Analysis): Numbering {
  const known = numberings.get(analysis);
  if (known !== undefined) return known;
  const hypotheses = hypothesesOf(analysis);
  const ids = hypotheses.map((hypothesis) => hypothesis.id);
  const numberOf = new Map(ids.map((id, index) => [id, index]));
  const numbersOf = (list: readonly string[]) =>
    Int32Array.from(list.flatMap((id) => numberOf.get(id) ?? []));
  const numbering = {
    numberOf,
    ids,
    rivals: ids.map((id) => numbersOf(rivalIdsOf(analysis, id))),
    dependsOn: hypotheses.map((hypothesis) =>
      numbersOf(hypothesis.dependsOn ?? []),
    ),
  };
  numberings.set(analysis, numbering);
  return numbering;
}
