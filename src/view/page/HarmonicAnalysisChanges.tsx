import clsx from "clsx";
import { actions } from "#state/app/appAction.ts";
import type {
  Condition,
  Evidence,
  Weighed,
} from "#state/harmonicAnalysis/analysis.ts";
import * as Rule from "#state/harmonicAnalysis/rule.ts";
import {
  kindName,
  layerName,
  readingName,
} from "#state/harmonicAnalysis/wording.ts";
import { analysisOf, type Model } from "#state/page/harmonicAnalysis.ts";
import {
  type ChangeGroup,
  type ChangeLine,
  changeList,
} from "#state/page/harmonicAnalysisChanges.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { TermText } from "#view/page/HarmonicAnalysisTerms.tsx";
import { LikelihoodMeter } from "#view/ui/LikelihoodMeter.tsx";

/**
 * What the current note changed: first the changes to the most likely way of hearing the passage, each with the evidence for it,
 * then the changes to the other readings that have some likelihood, and the rest once they are asked for.
 */
export function HarmonicAnalysisChanges({ model }: { model: Model }) {
  const dispatch = useAppDispatch();
  const list = changeList(analysisOf(model), model.eventIndex);
  const others = model.showsAllChanges
    ? list.others
    : list.others.slice(0, list.othersListedAtFirst);
  const unlisted = countOf(list.others) - countOf(others);
  return (
    <section className="analysis-panel analysis-changes">
      <h2>What this note changes</h2>
      {list.main.length === 0 ? (
        <p className="analysis-empty">
          {list.others.length === 0
            ? "Nothing. This note fits how the music is already heard."
            : "Nothing in the most likely way of hearing the passage. This note fits how the music is already heard."}
        </p>
      ) : (
        <ChangeItems groups={list.main} chosenId={model.chosenId} />
      )}
      {others.length > 0 && (
        <>
          <h3 className="analysis-changes-others">In other readings</h3>
          <ChangeItems groups={others} chosenId={model.chosenId} />
        </>
      )}
      {unlisted > 0 && (
        <button
          type="button"
          className="button button-quiet analysis-more-changes"
          onClick={() => dispatch(actions.harmonicAnalysisAllChangesShown())}
        >
          {unlistedText(unlisted, others.length > 0)}
        </button>
      )}
    </section>
  );
}

/** How many readings the groups change, counting those that only follow another. */
function countOf(groups: readonly ChangeGroup[]): number {
  return groups.reduce((sum, group) => sum + 1 + group.followers.length, 0);
}

function unlistedText(count: number, followsOthers: boolean): string {
  const changes = count === 1 ? "change" : "changes";
  return `Show ${count} ${followsOthers ? "more " : ""}${changes} to less likely readings`;
}

function ChangeItems({
  groups,
  chosenId,
}: {
  groups: readonly ChangeGroup[];
  chosenId: string | undefined;
}) {
  return (
    <ol className="analysis-change-list">
      {groups.map((group) => (
        <ChangeItem
          key={group.line.hypothesis.id}
          group={group}
          chosenId={chosenId}
        />
      ))}
    </ol>
  );
}

function ChangeItem({
  group,
  chosenId,
}: {
  group: ChangeGroup;
  chosenId: string | undefined;
}) {
  const { hypothesis, kinds, evidence } = group.line;
  const onlyEnds = kinds.every((kind) => kind === "Boundary");
  return (
    <li className="analysis-change">
      <ChangeHead line={group.line} chosenId={chosenId} />
      {!onlyEnds && (
        <p className="analysis-claim">
          <TermText text={hypothesis.claim} />
        </p>
      )}
      <EvidenceList evidence={evidence} />
      {group.followers.length > 0 && (
        <div className="analysis-followers">
          <h3>Following from this</h3>
          <ul>
            {group.followers.map((follower) => (
              <li key={follower.hypothesis.id}>
                <ChangeHead line={follower} chosenId={chosenId} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

/** What the note did to one reading, on a line: the kinds of change, the reading and where it lies, and how likely it was before and after. Choosing it chooses the reading. */
function ChangeHead({
  line,
  chosenId,
}: {
  line: ChangeLine;
  chosenId: string | undefined;
}) {
  const dispatch = useAppDispatch();
  const { hypothesis, kinds, before, after } = line;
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
      {[...new Set(kinds)].map((kind) => (
        <span
          key={kind}
          className={`analysis-kind analysis-kind-${kind.toLowerCase()}`}
        >
          {kindName(kind)}
        </span>
      ))}
      <span className="analysis-change-what">
        <span className="analysis-change-layer">
          {layerName(hypothesis.layer)}
        </span>{" "}
        <strong>{readingName(hypothesis)}</strong>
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
