import clsx from "clsx";
import { actions } from "#state/app/appAction.ts";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { outcomeWords } from "#state/harmonicAnalysis/wording.ts";
import type { Placement } from "#state/page/harmonicAnalysis.ts";
import type {
  AnswerMark,
  OpenBar,
  RowExpectations,
} from "#state/page/harmonicAnalysisExpectedOnRows.ts";
import { leftOf } from "#state/page/harmonicAnalysisTimeline.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import {
  GAP,
  LANE_PADDING,
  LEAD_IN,
  ROW_HEIGHT,
} from "#view/page/harmonicAnalysisLayout.ts";

/** How far apart marks on the same note are set, in pixels. */
const MARK_SPACING = 11;

/** The narrowest an open expectation's bar is drawn, so that its label has room past the last note. */
const NARROWEST_OPEN = 28;

/**
 * What a chord, a phrase, a progression, or a key leads the ear to expect, on the row of what is expected:
 * a dashed bar just past the cursor for each still open, and a small mark where each answered one was answered.
 */
export function RowExpectationsView({
  analysis,
  placement,
  row,
  chosenId,
}: {
  analysis: Analysis;
  placement: Placement;
  row: RowExpectations;
  chosenId: string | undefined;
}) {
  return (
    <>
      {row.marks.map((mark) => (
        <AnswerMarkButton
          key={mark.expectation.id}
          analysis={analysis}
          placement={placement}
          mark={mark}
          isChosen={mark.expectation.id === chosenId}
        />
      ))}
      {row.open.map((bar, stack) => (
        <OpenBarButton
          key={bar.expectation.id}
          analysis={analysis}
          placement={placement}
          bar={bar}
          stack={stack}
          isChosen={bar.expectation.id === chosenId}
        />
      ))}
    </>
  );
}

function OpenBarButton({
  analysis,
  placement,
  bar,
  stack,
  isChosen,
}: {
  analysis: Analysis;
  placement: Placement;
  bar: OpenBar;
  stack: number;
  isChosen: boolean;
}) {
  const dispatch = useAppDispatch();
  const { expectation } = bar;
  const left = leftOf(analysis, placement, bar.start) - LEAD_IN;
  const right = leftOf(analysis, placement, bar.end) - LEAD_IN - GAP;
  const width = Math.max(right - left, NARROWEST_OPEN);
  const top = stack * ROW_HEIGHT + LANE_PADDING;
  // At the end of the passage there is no room to the right, so the bar keeps its right edge and grows to the left to fit its label.
  const isAtEnd = bar.end >= analysis.length;
  return (
    <button
      type="button"
      className={clsx("analysis-expected-next", isChosen && "chosen")}
      style={
        isAtEnd
          ? {
              right: Math.max(0, placement.width - left - width),
              minWidth: width,
              top,
            }
          : { left, width, top }
      }
      title={`${expectation.label} is expected next.`}
      aria-label={`Expected next: ${expectation.label}`}
      aria-pressed={isChosen}
      onClick={() =>
        dispatch(actions.harmonicAnalysisExpectationChosen(expectation.id))
      }
    >
      → {expectation.label}
    </button>
  );
}

function AnswerMarkButton({
  analysis,
  placement,
  mark,
  isChosen,
}: {
  analysis: Analysis;
  placement: Placement;
  mark: AnswerMark;
  isChosen: boolean;
}) {
  const dispatch = useAppDispatch();
  const { expectation } = mark;
  const words = `${expectation.label}: ${outcomeWords(expectation.outcome)}`;
  return (
    <button
      type="button"
      className={clsx(
        "analysis-answer-mark",
        `outcome-${expectation.outcome.toLowerCase()}`,
        isChosen && "chosen",
      )}
      style={{
        left:
          leftOf(analysis, placement, mark.at) -
          LEAD_IN -
          2 +
          mark.besideOthers * MARK_SPACING,
      }}
      title={words}
      aria-label={`Expected ${words}`}
      aria-pressed={isChosen}
      onClick={() =>
        dispatch(actions.harmonicAnalysisExpectationChosen(expectation.id))
      }
    />
  );
}
