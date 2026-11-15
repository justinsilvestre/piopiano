/**
 * How a hypothesis depends on the hypotheses it rests on, and what becomes of it when they fall.
 * A Roman numeral needs both its chord and its key. An embellishing tone needs at least one chord that it decorates,
 * and a phrase at least one of the cadences heard at its goal. A key only names the chord that suggested it, and outlives that chord.
 */

import type { Dependence } from "#state/harmonicAnalysis/analysis.ts";
import {
  type Hypothesis,
  isLive,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { phrase } from "#state/harmonicAnalysis/patterns/cadence.ts";
import { chordId } from "#state/harmonicAnalysis/patterns/chord.ts";

export type { Dependence } from "#state/harmonicAnalysis/analysis.ts";

export function dependenceOf(hypothesis: Hypothesis): Dependence {
  if (hypothesis.kind === "Key") return "Suggested";
  if (hypothesis.kind === "Embellishment") return "Any";
  if (hypothesis.kind === "Phrase" && hypothesis.pattern === phrase)
    return "Any";
  return "All";
}

export const dependenceConditions = {
  SetAside: "What it rests on has been set aside.",
  Closed: "What it rests on can no longer hold.",
} as const;

/**
 * The live hypotheses that have lost what they rest on, set aside where what they lost was set aside and closed otherwise.
 * A hypothesis that falls this way can take others down with it, so the search goes on until nothing more falls.
 */
export function withoutSupport(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): readonly Hypothesis[] {
  const current = new Map(hypotheses);
  const fallen: Hypothesis[] = [];
  let isFalling = true;
  while (isFalling) {
    isFalling = false;
    for (const hypothesis of current.values()) {
      const status = statusAfterLoss(current, hypothesis);
      if (status === undefined) continue;
      const reason: Reason = {
        condition: dependenceConditions[status],
        isMet: false,
        noteIds: [],
      };
      const after = { ...hypothesis, status, reasons: [reason] };
      current.set(hypothesis.id, after);
      fallen.push(after);
      isFalling = true;
    }
  }
  return fallen;
}

function statusAfterLoss(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  hypothesis: Hypothesis,
): "SetAside" | "Closed" | undefined {
  const dependence = dependenceOf(hypothesis);
  if (!isLive(hypothesis) || dependence === "Suggested") return undefined;
  const supports = supportsOf(hypotheses, hypothesis);
  const lost = supports.filter((each) => !isLive(each));
  const isLost =
    supports.length > 0 &&
    (dependence === "All" ? lost.length > 0 : lost.length === supports.length);
  if (!isLost) return undefined;
  return lost.some((each) => each.status === "SetAside")
    ? "SetAside"
    : "Closed";
}

/**
 * The hypotheses the given one rests on. An embellishing tone also rests on its chords read with other endings,
 * since a hypothesis with another ending still holds its note as a decoration.
 */
export function supportsOf(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  hypothesis: Hypothesis,
): readonly Hypothesis[] {
  const named = hypothesis.restsOn.flatMap((id) => hypotheses.get(id) ?? []);
  if (hypothesis.kind !== "Embellishment") return named;
  const chords = named.flatMap((each) => (each.kind === "Chord" ? [each] : []));
  return [
    ...named,
    ...[...hypotheses.values()].filter(
      (each) =>
        each.kind === "Chord" &&
        !hypothesis.restsOn.includes(each.id) &&
        chords.some(
          (chord) =>
            chord.start === each.start &&
            chordId(chord.chord) === chordId(each.chord),
        ),
    ),
  ];
}
