import { actions } from "#state/app/appAction.ts";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type {
  ExpectationReason,
  ExpectationShown,
} from "#state/harmonicAnalysis/hearing.ts";
import * as Position from "#state/harmonicAnalysis/position.ts";
import {
  answerName,
  outcomeWords,
  strengthWords,
  weakerAnswerText,
} from "#state/harmonicAnalysis/wording.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { TermText } from "#view/page/harmonicAnalysis/HarmonicAnalysisTerms.tsx";

/**
 * What the current note, or the end of the music, answered of what was expected, each with what happened and the rules that expected it.
 * Choosing one looks at it closer.
 */
export function AnswerList({
  answers,
  isEnd,
}: {
  answers: readonly ExpectationShown[];
  isEnd: boolean;
}) {
  const dispatch = useAppDispatch();
  if (answers.length === 0) return null;
  return (
    <>
      <h3 className="analysis-answers">
        {isEnd ? "What the end of the music answers" : "What this note answers"}
      </h3>
      <ol className="analysis-change-list">
        {answers.map((answer) => (
          <li key={answer.id} className="analysis-change">
            <button
              type="button"
              className="analysis-change-head"
              onClick={() =>
                dispatch(actions.harmonicAnalysisExpectationChosen(answer.id))
              }
            >
              <span
                className={`analysis-kind analysis-kind-${answer.outcome.toLowerCase()}`}
              >
                {answerName(answer.outcome)}
              </span>
              <span className="analysis-change-what">
                <span className="analysis-change-layer">Expected</span>{" "}
                <strong>{answer.label}</strong>
              </span>
            </button>
            <ReasonList
              reasons={answer.reasons.filter(
                (reason) => reason.outcome === answer.outcome,
              )}
            />
            <WeakerList
              reasons={answer.reasons.filter(
                (reason) =>
                  reason.outcome !== answer.outcome &&
                  reason.outcome !== "Open",
              )}
            />
          </li>
        ))}
      </ol>
    </>
  );
}

/**
 * The closer look at one thing expected: where it was raised, how it stands, and each reading that expects it,
 * with the weaker expectations open on the same row that are not drawn for lack of room.
 */
export function ExpectationDetails({
  analysis,
  expectation,
  undrawn,
}: {
  analysis: Analysis;
  expectation: ExpectationShown;
  undrawn: readonly ExpectationShown[];
}) {
  const dispatch = useAppDispatch();
  const placeOf = (event: number) =>
    Position.label(analysis, analysis.events[event]?.onset ?? 0);
  return (
    <section className="analysis-panel analysis-details">
      <h2>
        <span className="analysis-change-layer">Expected</span>{" "}
        {expectation.label}
      </h2>
      <p className="analysis-standing">
        <button
          type="button"
          className="analysis-history-when"
          onClick={() =>
            dispatch(actions.harmonicAnalysisEventChosen(expectation.from))
          }
        >
          Raised at {placeOf(expectation.from)}
        </button>
        {expectation.answeredAt !== undefined && (
          <button
            type="button"
            className="analysis-history-when"
            onClick={() =>
              dispatch(
                actions.harmonicAnalysisEventChosen(
                  expectation.answeredAt ?? 0,
                ),
              )
            }
          >
            Answered at {placeOf(expectation.answeredAt)}
          </button>
        )}
        <span>{capitalized(outcomeWords(expectation.outcome))}</span>
      </p>
      <h3>Why it is expected</h3>
      <ReasonList reasons={expectation.reasons} />
      {undrawn.length > 0 && (
        <div className="analysis-related">
          <h3>Also expected on this row, not drawn for lack of room</h3>
          <ul>
            {undrawn.map((each) => (
              <li key={each.id}>
                <button
                  type="button"
                  className="analysis-related-button"
                  onClick={() =>
                    dispatch(actions.harmonicAnalysisExpectationChosen(each.id))
                  }
                >
                  <span className="analysis-change-layer">Expected</span>{" "}
                  <strong>{each.label}</strong>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** The weaker expectations of the same note that the answer settled the other way, each as a lesser line with its rule. */
function WeakerList({ reasons }: { reasons: readonly ExpectationReason[] }) {
  if (reasons.length === 0) return null;
  return (
    <ul className="analysis-evidence analysis-weaker">
      {reasons.map((reason) => (
        <li key={reason.readingId}>
          <span className="analysis-evidence-note">
            {weakerAnswerText(reason.label, reason.outcome)}{" "}
            <TermText text={reason.rule} /> <cite>{reason.citation}</cite>
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Each reading's reason to expect something: the rule, how strongly its source words it and where, and what happened.
 * A weaker expectation of the same note that expects another note says what it expects.
 */
function ReasonList({ reasons }: { reasons: readonly ExpectationReason[] }) {
  const mainLabel = reasons[0]?.label;
  return (
    <ul className="analysis-evidence analysis-expectation-reasons">
      {reasons.map((reason) => (
        <ReasonItem
          key={reason.readingId}
          reason={reason}
          isWeaker={reason.label !== mainLabel}
        />
      ))}
    </ul>
  );
}

/**
 * One reading's reason, as "Heard as C: V. The leading tone of a dominant chord almost always rises…", with its source.
 * A rule's own words say how strongly it holds; a condition of a definition is said to be one.
 */
function ReasonItem({
  reason,
  isWeaker,
}: {
  reason: ExpectationReason;
  isWeaker: boolean;
}) {
  const dispatch = useAppDispatch();
  const isDefinition = reason.strength === undefined;
  return (
    <li className={isWeaker ? "analysis-weaker" : undefined}>
      <span className="analysis-evidence-note">
        {isWeaker && <>Expected more weakly: {reason.label}. </>}
        {reason.answer !== undefined && (
          <>
            <TermText text={reason.answer} />{" "}
          </>
        )}
        <button
          type="button"
          className="analysis-rule analysis-reading-link"
          title="Look closer at this reading"
          onClick={() =>
            dispatch(actions.harmonicAnalysisHypothesisChosen(reason.readingId))
          }
        >
          Heard {reason.heardAs}
        </button>
        {isDefinition ? ". Part of its definition: " : ". "}
        <TermText text={reason.rule} /> <cite>{reason.citation}</cite>
      </span>
      {!isDefinition && (
        <span className="analysis-weight analysis-strength">
          {strengthWords(reason.strength).toLowerCase()}
        </span>
      )}
    </li>
  );
}

function capitalized(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
