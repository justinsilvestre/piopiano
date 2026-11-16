import clsx from "clsx";
import { actions } from "#state/app/appAction.ts";
import type {
  Condition,
  Evidence,
  Weighed,
} from "#state/harmonicAnalysis/analysis.ts";
import * as Rule from "#state/harmonicAnalysis/rule.ts";
import { kindName, layerName } from "#state/harmonicAnalysis/wording.ts";
import { analysisOf, type Model } from "#state/page/harmonicAnalysis.ts";
import {
  CHANGES_LISTED_AT_FIRST,
  type ChangeGroup,
  type ChangeLine,
  changeGroups,
} from "#state/page/harmonicAnalysisDetails.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { TermText } from "#view/page/HarmonicAnalysisTerms.tsx";
import { LikelihoodMeter } from "#view/ui/LikelihoodMeter.tsx";

/** The revisions the current note made, each with the evidence for it. */
export function HarmonicAnalysisChanges({ model }: { model: Model }) {
  const dispatch = useAppDispatch();
  const groups = changeGroups(analysisOf(model), model.eventIndex);
  const listed = model.showsAllChanges
    ? groups
    : groups.slice(0, CHANGES_LISTED_AT_FIRST);
  return (
    <section className="analysis-panel analysis-changes">
      <h2>What this note changes</h2>
      {groups.length === 0 ? (
        <p className="analysis-empty">
          Nothing. This note fits how the music is already heard.
        </p>
      ) : (
        <ol className="analysis-change-list">
          {listed.map((group) => (
            <ChangeItem
              key={`${group.line.change.hypothesis.id} ${group.line.change.revision.kind}`}
              group={group}
              chosenId={model.chosenId}
            />
          ))}
        </ol>
      )}
      {listed.length < groups.length && (
        <button
          type="button"
          className="button button-quiet analysis-more-changes"
          onClick={() => dispatch(actions.harmonicAnalysisAllChangesShown())}
        >
          Show the other {groups.length - listed.length} changes
        </button>
      )}
    </section>
  );
}

function ChangeItem({
  group,
  chosenId,
}: {
  group: ChangeGroup;
  chosenId: string | undefined;
}) {
  const { hypothesis, revision } = group.line.change;
  return (
    <li className="analysis-change">
      <ChangeHead line={group.line} chosenId={chosenId} />
      {revision.kind !== "Boundary" && (
        <p className="analysis-claim">
          <TermText text={hypothesis.claim} />
        </p>
      )}
      <EvidenceList evidence={revision.evidence} />
      {group.followers.length > 0 && (
        <div className="analysis-followers">
          <h3>Following from this</h3>
          <ul>
            {group.followers.map((follower) => (
              <li
                key={`${follower.change.hypothesis.id} ${follower.change.revision.kind}`}
              >
                <ChangeHead line={follower} chosenId={chosenId} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

/** One revision on a line: its kind, the hypothesis and where it lies, and how likely it was before and after. Choosing it chooses the hypothesis. */
function ChangeHead({
  line,
  chosenId,
}: {
  line: ChangeLine;
  chosenId: string | undefined;
}) {
  const dispatch = useAppDispatch();
  const { hypothesis, revision, before, after } = line.change;
  return (
    <button
      type="button"
      className="analysis-change-head"
      title={hypothesis.claim}
      aria-pressed={hypothesis.id === chosenId}
      onClick={() =>
        dispatch(actions.harmonicAnalysisHypothesisChosen(hypothesis.id))
      }
    >
      <span
        className={`analysis-kind analysis-kind-${revision.kind.toLowerCase()}`}
      >
        {kindName(revision.kind)}
      </span>
      <span className="analysis-change-what">
        <span className="analysis-change-layer">
          {layerName(hypothesis.layer)}
        </span>{" "}
        <strong>{hypothesis.label}</strong>
      </span>
      <span className="analysis-change-place">
        {line.place}
        {line.looksBack && (
          <span className="analysis-looks-back"> · looks back</span>
        )}
      </span>
      <LikelihoodMeter before={before} likelihood={after} />
    </button>
  );
}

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
