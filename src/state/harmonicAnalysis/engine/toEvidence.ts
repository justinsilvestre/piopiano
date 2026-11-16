/**
 * Turns the reasons the engine gives for a change into the evidence the screen shows.
 * A reason is either a condition of the hypothesis's pattern, which the notes meet or fail,
 * or a finding about the hypothesis's rivals or about what it rests on, which the screen states as a plain sentence.
 */
import type { Evidence, Finding } from "#state/harmonicAnalysis/analysis.ts";
import type { Change } from "#state/harmonicAnalysis/engine/changes.ts";
import { dependenceConditions } from "#state/harmonicAnalysis/engine/dependence.ts";
import type {
  Hypothesis,
  Reason,
  Status,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { likelihoodConditions } from "#state/harmonicAnalysis/engine/likelihoodChanges.ts";
import { unlikelyConditions } from "#state/harmonicAnalysis/engine/ranking.ts";

/**
 * The evidence for a change, given the hypotheses the changed one rests on that changed at the same event.
 * An ending is explained only by what the notes no longer meet, so the conditions they still meet are left out of it.
 */
export function evidenceOf(
  change: Change,
  supportsChanged: readonly Hypothesis[],
): readonly Evidence[] {
  const evidence = change.reasons.map(
    (reason) =>
      findingOf(reason, supportsChanged) ?? {
        kind: "Condition" as const,
        condition: reason.condition,
        isMet: reason.isMet,
        ...(reason.isPending === true ? { isPending: true } : {}),
        ...viaOf(reason.via),
      },
  );
  return change.kind === "Bounded"
    ? evidence.filter((each) => each.kind !== "Condition" || !each.isMet)
    : evidence;
}

const FALLEN = {
  [likelihoodConditions.ranked]:
    "The music just heard suits its rivals better.",
  [likelihoodConditions.resting]: "What it rests on has become less likely.",
} as const;

/** The status of a support that brings about each finding about what a hypothesis rests on. */
const STATUS_BEHIND: Readonly<Record<string, Status>> = {
  [dependenceConditions.Unlikely]: "Unlikely",
  [dependenceConditions.Closed]: "Closed",
};

const OUTRANKED: readonly string[] = Object.values(unlikelyConditions);

function findingOf(
  reason: Reason,
  supportsChanged: readonly Hypothesis[],
): Finding | undefined {
  const { condition } = reason;
  if (condition in FALLEN)
    return found(
      reason.isMet ? condition : FALLEN[condition as keyof typeof FALLEN],
      reason.via,
    );
  if (OUTRANKED.includes(condition)) return found(condition, reason.via);
  const status = STATUS_BEHIND[condition];
  if (status === undefined) return undefined;
  const behind = supportsChanged.find((each) => each.status === status);
  return found(condition, reason.via ?? behind?.id);
}

function found(finding: string, via: string | undefined): Finding {
  return { kind: "Finding", finding, ...viaOf(via) };
}

function viaOf(via: string | undefined): { via?: string } {
  return via === undefined ? {} : { via };
}
