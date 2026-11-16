import clsx from "clsx";
import type {
  Condition,
  Evidence,
  Weighed,
} from "#state/harmonicAnalysis/analysis.ts";
import * as Rule from "#state/harmonicAnalysis/rule.ts";
import { TermText } from "#view/page/HarmonicAnalysisTerms.tsx";

/**
 * The reasons for a revision: for a finding weighed by hand, the principle it comes from, what it found, and how much it counted;
 * for a condition of the pattern's definition, whether the notes meet it; and any other finding as the sentence it is.
 */
export function EvidenceList({ evidence }: { evidence: readonly Evidence[] }) {
  if (evidence.length === 0) return null;
  return (
    <ul className="analysis-evidence">
      {evidence.map((each) => (
        <EvidenceItem key={evidenceKey(each)} each={each} />
      ))}
    </ul>
  );
}

function evidenceKey(each: Evidence): string {
  if (each.kind === "Weighed") return each.note;
  return each.kind === "Condition" ? each.condition : each.finding;
}

function EvidenceItem({ each }: { each: Evidence }) {
  if (each.kind === "Weighed") return <WeighedItem each={each} />;
  if (each.kind === "Condition") return <ConditionItem each={each} />;
  return (
    <li>
      <span className="analysis-evidence-note">
        <TermText text={each.finding} />
      </span>
    </li>
  );
}

/**
 * How a condition stands, in words and as a mark: met, not met, or not met yet where the music may still meet it.
 * The words name what follows as a condition, since a condition reads like a statement of fact.
 */
const CONDITION_STANDINGS = {
  Met: { words: "Condition met:", mark: "✓", className: "analysis-weight-up" },
  NotMet: {
    words: "Condition not met:",
    mark: "✗",
    className: "analysis-weight-down",
  },
  Pending: {
    words: "Condition not met yet:",
    mark: "…",
    className: "analysis-weight-pending",
  },
} as const;

function ConditionItem({ each }: { each: Condition }) {
  const standing =
    CONDITION_STANDINGS[
      each.isMet ? "Met" : each.isPending === true ? "Pending" : "NotMet"
    ];
  return (
    <li>
      <span className="analysis-evidence-note">
        <span className="analysis-rule">{standing.words}</span>{" "}
        <TermText text={each.condition} />
      </span>
      <span className={clsx("analysis-weight", standing.className)}>
        {standing.mark}
      </span>
    </li>
  );
}

function WeighedItem({ each }: { each: Weighed }) {
  return (
    <li>
      <span className="analysis-evidence-note">
        <span className="analysis-rule">
          <TermText text={Rule.name(each.rule)} />.
        </span>{" "}
        <TermText text={each.note} />
      </span>
      {each.weight !== 0 && (
        <span
          className={
            each.weight > 0
              ? "analysis-weight analysis-weight-up"
              : "analysis-weight analysis-weight-down"
          }
        >
          {weightText(each.weight)}
        </span>
      )}
    </li>
  );
}

/** A weight in hundredths with its sign, such as "+20" or "−15". */
function weightText(weight: number): string {
  const points = Math.round(Math.abs(weight) * 100);
  return `${weight > 0 ? "+" : "−"}${points}`;
}
