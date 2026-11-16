/**
 * Tonicizations. One opens on an applied dominant or leading-tone chord, and is confirmed once the triad it leads to follows in the same key.
 * It closes if a chord other than that triad follows.
 */

import type {
  ChordHypothesis,
  Hypothesis,
  NumeralHypothesis,
  Reason,
  TonicizationHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  anchorsNear,
  changedRanges,
  rebuiltFrom,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import { keyId, keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  numeralConditions,
  tonicization,
} from "#state/harmonicAnalysis/patterns/numeral.ts";

export function derivedTonicizations(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  changes: Changes,
  latest: number,
): readonly TonicizationHypothesis[] {
  const all = ofKinds(hypotheses, ["Chord", "Numeral", "Tonicization"]);
  const numerals = all.flatMap((each) =>
    each.kind === "Numeral" && isLive(each) ? [each] : [],
  );
  const chordOf = (numeral: NumeralHypothesis) =>
    hypotheses.get(numeral.chordId) as ChordHypothesis;
  const near = anchorsNear(
    numerals,
    changes,
    changedRanges(
      changes,
      hypotheses,
      (each) => each.kind === "Numeral" || each.kind === "Chord",
      latest,
    ),
  );
  const found = new Map<string, TonicizationHypothesis>();
  for (const applied of numerals) {
    if (applied.numeral.kind !== "Applied" || !near.has(applied.id)) continue;
    const end = chordOf(applied).end;
    const goals =
      end === undefined
        ? []
        : numerals.filter(
            (each) =>
              keyId(each.key) === keyId(applied.key) &&
              each.numeral.kind === "Diatonic" &&
              each.numeral.degree === applied.numeral.degree &&
              chordOf(each).start === end &&
              ["Major", "Minor"].includes(chordOf(each).chord.quality),
          );
    if (end !== undefined && goals.length === 0) continue;
    const hypothesis = opened(applied, goals);
    found.set(hypothesis.id, hypothesis);
  }
  return rebuiltFrom(
    found,
    all.flatMap((each) => (each.kind === "Tonicization" ? [each] : [])),
    (each) => each.restsOn[0],
    near,
  );
}

function opened(
  applied: NumeralHypothesis,
  goals: readonly NumeralHypothesis[],
): TonicizationHypothesis {
  const [goal] = goals;
  const target = applied.numeral.text.split("/")[1] ?? "";
  const reasons: readonly Reason[] = [
    {
      condition: numeralConditions.tonicizing,
      isMet: true,
      noteIds: [],
      via: applied.id,
    },
    {
      condition: numeralConditions.tonicized,
      isMet: goal !== undefined,
      noteIds: [],
      ...(goal === undefined ? { isPending: true } : { via: goal.id }),
    },
  ];
  return {
    kind: "Tonicization",
    id: `tonicization:${applied.id}`,
    layer: "Key",
    label: `${target} tonicized`,
    claim: `In ${keyName(applied.key)}, ${target} is treated for a moment as a tonic, reached from ${applied.numeral.text}.`,
    pattern: tonicization,
    start: applied.start,
    end: goal?.end,
    status: goal === undefined ? "Open" : goal.status,
    fit: goal === undefined ? 1 / 2 : 1,
    restsOn: [applied.id, ...goals.map((each) => each.id)],
    reasons,
    key: applied.key,
    degree: applied.numeral.degree,
  };
}
