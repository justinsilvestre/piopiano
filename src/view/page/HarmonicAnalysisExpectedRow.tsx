import clsx from "clsx";
import type { CSSProperties } from "react";
import { actions } from "#state/app/appAction.ts";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { outcomeWords } from "#state/harmonicAnalysis/wording.ts";
import type { Inspected, Placement } from "#state/page/harmonicAnalysis.ts";
import type {
  ExpectedBar,
  ExpectedRow as Row,
} from "#state/page/harmonicAnalysisExpected.ts";
import { leftOf } from "#state/page/harmonicAnalysisTimeline.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { TermButton } from "#view/page/HarmonicAnalysisTerms.tsx";
import {
  GAP,
  LANE_PADDING,
  LEAD_IN,
  ROW_HEIGHT,
} from "#view/page/harmonicAnalysisLayout.ts";

/** The "Next note" row: a bar from each note that raises an expectation to the note that answers it, or on past the cursor while it waits. */
export function ExpectedRow({
  analysis,
  row,
  placement,
  inspected,
}: {
  analysis: Analysis;
  row: Row;
  placement: Placement;
  inspected: Inspected | undefined;
}) {
  const chosenId =
    inspected?.kind === "Expectation" ? inspected.expectationId : undefined;
  return (
    <div
      className="analysis-lane analysis-lane-expected"
      style={{ height: row.rowCount * ROW_HEIGHT + 2 * LANE_PADDING }}
    >
      <TermButton term="Expectation" className="analysis-lane-name">
        Next note
      </TermButton>
      {row.bars.map((bar) => (
        <ExpectedBarButton
          key={`${bar.expectation.id} ${bar.start}`}
          analysis={analysis}
          placement={placement}
          bar={bar}
          isChosen={bar.expectation.id === chosenId}
        />
      ))}
    </div>
  );
}

function ExpectedBarButton({
  analysis,
  placement,
  bar,
  isChosen,
}: {
  analysis: Analysis;
  placement: Placement;
  bar: ExpectedBar;
  isChosen: boolean;
}) {
  const dispatch = useAppDispatch();
  const { expectation } = bar;
  const at = (time: number) => leftOf(analysis, placement, time) - LEAD_IN;
  const left = at(bar.start);
  const width = Math.max(at(bar.end) - GAP - left, 14);
  return (
    <button
      type="button"
      className={clsx(
        "analysis-expected",
        `outcome-${expectation.outcome.toLowerCase()}`,
        isChosen && "chosen",
      )}
      style={
        {
          left,
          width,
          top: bar.row * ROW_HEIGHT + LANE_PADDING,
          "--heard": `${Math.max(0, at(bar.heardEnd) - left)}px`,
          "--room": `${Math.max(width, at(bar.roomEnd) - GAP - left)}px`,
        } as CSSProperties
      }
      title={`${expectation.label}: ${outcomeWords(expectation.outcome)}`}
      aria-label={`Expected ${expectation.label}: ${outcomeWords(expectation.outcome)}`}
      aria-pressed={isChosen}
      onClick={() =>
        dispatch(actions.harmonicAnalysisExpectationChosen(expectation.id))
      }
    >
      <span className="analysis-expected-label">{expectation.label}</span>
    </button>
  );
}
