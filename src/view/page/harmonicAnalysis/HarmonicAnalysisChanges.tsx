import { actions } from "#state/app/appAction.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { isEndOf } from "#state/harmonicAnalysis/analysisEnd.ts";
import { kindName, readingName } from "#state/harmonicAnalysis/wording.ts";
import {
  type ChangeGroup,
  type ChangeLine,
  type ChangeList,
  changeList,
} from "#state/page/harmonicAnalysis/changes.ts";
import { readingKindName } from "#state/page/harmonicAnalysis/chordRelations.ts";
import {
  analysisOf,
  type Model,
} from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import { homeKeyAt } from "#state/page/harmonicAnalysis/homeKey.ts";
import { readingNamed } from "#state/page/harmonicAnalysis/keyNames.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { EvidenceList } from "#view/page/harmonicAnalysis/HarmonicAnalysisEvidence.tsx";
import { AnswerList } from "#view/page/harmonicAnalysis/HarmonicAnalysisExpectations.tsx";
import { TermText } from "#view/page/harmonicAnalysis/HarmonicAnalysisTerms.tsx";
import { LikelihoodMeter } from "#view/ui/LikelihoodMeter.tsx";

/**
 * What the current note, or the end of the music, changed: first the changes to the way of hearing the passage that is followed, each with the evidence for it,
 * then what the note answered of what that way of hearing expected, then the changes to the other readings that have some likelihood, and the rest once they are asked for.
 */
export function HarmonicAnalysisChanges({ model }: { model: Model }) {
  const dispatch = useAppDispatch();
  const analysis = analysisOf(model);
  const list = changeList(analysis, model.eventIndex, model.chosenId);
  const home = homeKeyAt(analysis, model.eventIndex, model.chosenId);
  const named = (hypothesis: Hypothesis) =>
    readingNamed(analysis, hypothesis, home, model.eventIndex);
  const others = model.showsAllChanges
    ? list.others
    : list.others.slice(0, list.othersListedAtFirst);
  const unlisted = countOf(list.others) - countOf(others);
  const isEnd = isEndOf(analysis, model.eventIndex);
  return (
    <section className="analysis-panel analysis-changes">
      <h2>
        {isEnd ? "What the end of the music changes" : "What this note changes"}
      </h2>
      {list.main.length === 0 ? (
        <p className="analysis-empty">{nothingText(list, isEnd)}</p>
      ) : (
        <ChangeItems
          groups={list.main}
          chosenId={model.chosenId}
          named={named}
        />
      )}
      <AnswerList answers={list.answers} isEnd={isEnd} />
      {others.length > 0 && (
        <>
          <h3 className="analysis-changes-others">In other readings</h3>
          <ChangeItems
            groups={others}
            chosenId={model.chosenId}
            named={named}
          />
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

function nothingText(list: ChangeList, isEnd: boolean): string {
  const fits = `${isEnd ? "Stopping here" : "This note"} fits how the music is already heard.`;
  if (list.others.length === 0) return `Nothing. ${fits}`;
  const way = list.followsAlternative
    ? "the way of hearing the passage that takes the chosen reading"
    : "the most likely way of hearing the passage";
  return `Nothing in ${way}. ${fits}`;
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
  named,
}: {
  groups: readonly ChangeGroup[];
  chosenId: string | undefined;
  named: (hypothesis: Hypothesis) => Hypothesis;
}) {
  return (
    <ol className="analysis-change-list">
      {groups.map((group) => (
        <ChangeItem
          key={group.line.hypothesis.id}
          group={group}
          chosenId={chosenId}
          named={named}
        />
      ))}
    </ol>
  );
}

function ChangeItem({
  group,
  chosenId,
  named,
}: {
  group: ChangeGroup;
  chosenId: string | undefined;
  named: (hypothesis: Hypothesis) => Hypothesis;
}) {
  const { kind, evidence } = group.line;
  const hypothesis = named(group.line.hypothesis);
  const onlyEnds = kind === "Boundary";
  return (
    <li className="analysis-change">
      <ChangeHead line={group.line} chosenId={chosenId} named={named} />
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
                <ChangeHead line={follower} chosenId={chosenId} named={named} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

/** What the note did to one reading, on a line: the kind of change, the reading and where it lies, and how likely it was before and after. Choosing it chooses the reading. */
function ChangeHead({
  line,
  chosenId,
  named,
}: {
  line: ChangeLine;
  chosenId: string | undefined;
  named: (hypothesis: Hypothesis) => Hypothesis;
}) {
  const dispatch = useAppDispatch();
  const { kind, before, after } = line;
  const hypothesis = named(line.hypothesis);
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
      <span className={`analysis-kind analysis-kind-${kind.toLowerCase()}`}>
        {kindName(kind)}
      </span>
      <span className="analysis-change-what">
        <span className="analysis-change-layer">
          {readingKindName(hypothesis)}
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
