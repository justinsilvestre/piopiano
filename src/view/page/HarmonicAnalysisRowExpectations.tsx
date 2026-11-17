import clsx from "clsx";
import { actions } from "#state/app/appAction.ts";
import { outcomeWords } from "#state/harmonicAnalysis/wording.ts";
import type {
  AnswerMark,
  OpenBar,
  RowExpectations,
} from "#state/page/harmonicAnalysisExpectedOnRows.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import {
  GAP,
  LANE_PADDING,
  ROW_HEIGHT,
} from "#view/page/harmonicAnalysisLayout.ts";
import type { Positions } from "#view/page/harmonicAnalysisPositions.ts";

/** How far apart marks on the same note are set, in pixels. */
const MARK_SPACING = 11;

/** The narrowest an open expectation's bar is drawn, so that its label has room past the last note. */
const NARROWEST_OPEN = 28;

/**
 * What a chord, a phrase, a progression, or a key leads the ear to expect, on the row of what is expected:
 * a dashed bar just past the cursor for each still open, and a small mark where each answered one was answered.
 */
export function RowExpectationsView({
  positions,
  passageEnd,
  row,
  chosenId,
}: {
  positions: Positions;
  /** The end of the passage, in whole notes. */
  passageEnd: number;
  row: RowExpectations;
  chosenId: string | undefined;
}) {
  return (
    <>
      {row.marks.map((mark) => (
        <AnswerMarkButton
          key={mark.expectation.id}
          positions={positions}
          mark={mark}
          isChosen={mark.expectation.id === chosenId}
        />
      ))}
      {row.open.map((bar, stack) => (
        <OpenBarButton
          key={bar.expectation.id}
          positions={positions}
          bar={bar}
          stack={stack}
          isAtEnd={bar.end >= passageEnd}
          isChosen={bar.expectation.id === chosenId}
        />
      ))}
    </>
  );
}

function OpenBarButton({
  positions,
  bar,
  stack,
  isAtEnd,
  isChosen,
}: {
  positions: Positions;
  bar: OpenBar;
  stack: number;
  isAtEnd: boolean;
  isChosen: boolean;
}) {
  const dispatch = useAppDispatch();
  const { expectation } = bar;
  const left = positions.leftAt(bar.start);
  const right = positions.leftAt(bar.end) - GAP;
  const width = Math.max(right - left, NARROWEST_OPEN);
  const top = stack * ROW_HEIGHT + LANE_PADDING;
  // At the end of the passage there is no room to the right, so the bar keeps its right edge and grows to the left to fit its label.
  return (
    <button
      type="button"
      className={clsx("analysis-expected-next", isChosen && "chosen")}
      style={
        isAtEnd
          ? {
              right: Math.max(0, positions.width - left - width),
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
  positions,
  mark,
  isChosen,
}: {
  positions: Positions;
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
        left: positions.leftAt(mark.at) - 2 + mark.besideOthers * MARK_SPACING,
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
