/** Which kinds of hypothesis the engine builds on which, as its hypotheses at one moment show it. */
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";

/** For each kind of hypothesis present, the kinds that hypotheses of that kind take for granted, in alphabetical order. */
export type RestsOnTable = Readonly<Record<string, readonly string[]>>;

export function restsOnTableOf(
  hypotheses: ReadonlyMap<string, Pick<Hypothesis, "kind" | "restsOn">>,
): RestsOnTable {
  const table = new Map<string, Set<string>>();
  for (const hypothesis of hypotheses.values()) {
    const kinds = table.get(hypothesis.kind) ?? new Set<string>();
    for (const id of hypothesis.restsOn) {
      const ground = hypotheses.get(id);
      if (ground !== undefined) kinds.add(ground.kind);
    }
    table.set(hypothesis.kind, kinds);
  }
  return Object.fromEntries(
    [...table]
      .sort(([one], [other]) => one.localeCompare(other))
      .map(([kind, grounds]) => [kind, [...grounds].sort()]),
  );
}
