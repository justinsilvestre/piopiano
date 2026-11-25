/**
 * Turns the reasons the engine gives for a change into the evidence the screen shows.
 * A reason is either a condition of the hypothesis's pattern, which the notes meet or fail,
 * or a finding about the hypothesis's rivals, about what it rests on, or about why its span ends, which the engine states as a full sentence.
 */

import type { Evidence, Finding } from "#state/harmonicAnalysis/analysis.ts";
import type { Change } from "#state/harmonicAnalysis/engine/changes.ts";
import { dependenceConditions } from "#state/harmonicAnalysis/engine/dependence.ts";
import type {
  Hypothesis,
  Reason,
  Status,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { withBeatsWritten } from "#state/harmonicAnalysis/position.ts";

/**
 * The evidence for a change, given the hypotheses the changed one rests on that changed at the same event.
 * An ending or a closing is explained by what no longer holds, so the conditions the notes still meet are left out of it.
 */
export function evidenceOf(
  change: Change,
  supportsChanged: readonly Hypothesis[],
): readonly Evidence[] {
  const evidence = change.reasons.map((reason) =>
    reason.isFinding === true
      ? findingOf(reason, supportsChanged)
      : {
          kind: "Condition" as const,
          condition: withBeatsWritten(reason.condition),
          isMet: reason.isMet,
          ...(reason.isPending === true ? { isPending: true } : {}),
          ...viaOf(reason.via),
        },
  );
  return change.kind === "Bounded" || change.kind === "Closed"
    ? evidence.filter((each) => each.kind !== "Condition" || !each.isMet)
    : evidence;
}

/** The status of a support that brings about each finding about what a hypothesis rests on. */
const STATUS_BEHIND: Readonly<Record<string, Status>> = {
  [dependenceConditions.Unlikely]: "Unlikely",
  [dependenceConditions.Closed]: "Closed",
};

/** The finding, naming the hypothesis it follows from: the one the engine names, or the support that changed to the status the finding speaks of. */
function findingOf(
  reason: Reason,
  supportsChanged: readonly Hypothesis[],
): Finding {
  const status = STATUS_BEHIND[reason.condition];
  const behind =
    status === undefined
      ? undefined
      : supportsChanged.find((each) => each.status === status);
  return {
    kind: "Finding",
    finding: withBeatsWritten(reason.condition),
    ...viaOf(reason.via ?? behind?.id),
  };
}

function viaOf(via: string | undefined): { via?: string } {
  return via === undefined ? {} : { via };
}
