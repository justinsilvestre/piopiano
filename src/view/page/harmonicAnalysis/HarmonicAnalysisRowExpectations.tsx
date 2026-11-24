import clsx from "clsx";
import { actions } from "#state/app/appAction.ts";
import { outcomeWords } from "#state/harmonicAnalysis/wording.ts";
import type {
  AnswerMark,
  OpenBar,
  RowExpectations,
} from "#state/page/harmonicAnalysis/expectedOnRows.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import {
  GAP,
  LANE_PADDING,
  ROW_HEIGHT,
} from "#view/page/harmonicAnalysis/layout.ts";
import type { Positions } from "#view/page/harmonicAnalysis/positions.ts";

/** How far apart marks on the same note are set, in pixels. */
const MARK_SPACING = 9;

/** The narrowest an open expectation's bar is drawn, so that its label has room past the last note. */
const NARROWEST_OPEN = 28;

/**
 * What a chord, a phrase, a progression, or a key leads the ear to expect, on the row of what is expected:
 * a dashed bar just past the cursor for each still open, and a small mark where each answered one was answered.
 */
export function RowExpectationsView({
  positions,
  row,
  chosenId,
  chipLeftIn,
}: {
  positions: Positions;
  row: RowExpectations;
  chosenId: string | undefined;
  /** Where a bar of what is expected that would begin at the given left edge on the given row of bars begins instead, clear of their labels. */
  chipLeftIn: (row: number, left: number) => number;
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
          left={chipLeftIn(stack, positions.leftAt(bar.start))}
          isChosen={bar.expectation.id === chosenId}
        />
      ))}
    </>
  );
}

/**
 * A dashed bar of what is expected, from its left edge to the beat past the cursor, or wider where its label needs it.
 * Nothing is drawn past the cursor, and the sheet leaves room past the end of the passage, so it covers no other bar's label.
 */
function OpenBarButton({
  positions,
  bar,
  stack,
  left,
  isChosen,
}: {
  positions: Positions;
  bar: OpenBar;
  stack: number;
  left: number;
  isChosen: boolean;
}) {
  const dispatch = useAppDispatch();
  const { expectation } = bar;
  const right = positions.leftAt(bar.end) - GAP;
  const minWidth = Math.max(right - left, NARROWEST_OPEN);
  const top = stack * ROW_HEIGHT + LANE_PADDING;
  return (
    <button
      type="button"
      className={clsx("analysis-expected-next", isChosen && "chosen")}
      style={{ left, minWidth, top }}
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
