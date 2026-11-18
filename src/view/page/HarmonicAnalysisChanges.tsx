import { actions } from "#state/app/appAction.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  kindName,
  layerName,
  readingName,
} from "#state/harmonicAnalysis/wording.ts";
import { analysisOf, type Model } from "#state/page/harmonicAnalysis.ts";
import {
  type ChangeGroup,
  type ChangeLine,
  type ChangeList,
  changeList,
} from "#state/page/harmonicAnalysisChanges.ts";
import { homeKeyAt } from "#state/page/harmonicAnalysisHomeKey.ts";
import { keyReadingNamed } from "#state/page/harmonicAnalysisKeyNames.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { EvidenceList } from "#view/page/HarmonicAnalysisEvidence.tsx";
import { AnswerList } from "#view/page/HarmonicAnalysisExpectations.tsx";
import { TermText } from "#view/page/HarmonicAnalysisTerms.tsx";
import { LikelihoodMeter } from "#view/ui/LikelihoodMeter.tsx";

/**
 * What the current note changed: first the changes to the way of hearing the passage that is followed, each with the evidence for it,
 * then what the note answered of what that way of hearing expected, then the changes to the other readings that have some likelihood, and the rest once they are asked for.
 */
export function HarmonicAnalysisChanges({ model }: { model: Model }) {
  const dispatch = useAppDispatch();
  const analysis = analysisOf(model);
  const list = changeList(analysis, model.eventIndex, model.chosenId);
  const home = homeKeyAt(analysis, model.eventIndex, model.chosenId);
  const others = model.showsAllChanges
    ? list.others
    : list.others.slice(0, list.othersListedAtFirst);
  const unlisted = countOf(list.others) - countOf(others);
  return (
    <section className="analysis-panel analysis-changes">
      <h2>What this note changes</h2>
      {list.main.length === 0 ? (
        <p className="analysis-empty">{nothingText(list)}</p>
      ) : (
        <ChangeItems groups={list.main} chosenId={model.chosenId} home={home} />
      )}
      <AnswerList answers={list.answers} />
      {others.length > 0 && (
        <>
          <h3 className="analysis-changes-others">In other readings</h3>
          <ChangeItems groups={others} chosenId={model.chosenId} home={home} />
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

function nothingText(list: ChangeList): string {
  if (list.others.length === 0)
    return "Nothing. This note fits how the music is already heard.";
  const way = list.followsAlternative
    ? "the way of hearing the passage that takes the chosen reading"
    : "the most likely way of hearing the passage";
  return `Nothing in ${way}. This note fits how the music is already heard.`;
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
  home,
}: {
  groups: readonly ChangeGroup[];
  chosenId: string | undefined;
  home: Key | undefined;
}) {
  return (
    <ol className="analysis-change-list">
      {groups.map((group) => (
        <ChangeItem
          key={group.line.hypothesis.id}
          group={group}
          chosenId={chosenId}
          home={home}
        />
      ))}
    </ol>
  );
}

function ChangeItem({
  group,
  chosenId,
  home,
}: {
  group: ChangeGroup;
  chosenId: string | undefined;
  home: Key | undefined;
}) {
  const { kind, evidence } = group.line;
  const hypothesis = keyReadingNamed(group.line.hypothesis, home);
  const onlyEnds = kind === "Boundary";
  return (
    <li className="analysis-change">
      <ChangeHead line={group.line} chosenId={chosenId} home={home} />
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
                <ChangeHead line={follower} chosenId={chosenId} home={home} />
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
  home,
}: {
  line: ChangeLine;
  chosenId: string | undefined;
  home: Key | undefined;
}) {
  const dispatch = useAppDispatch();
  const { kind, before, after } = line;
  const hypothesis = keyReadingNamed(line.hypothesis, home);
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
