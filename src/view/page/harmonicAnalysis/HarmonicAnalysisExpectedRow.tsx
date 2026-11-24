import clsx from "clsx";
import type { CSSProperties } from "react";
import { actions } from "#state/app/appAction.ts";
import { outcomeWords } from "#state/harmonicAnalysis/wording.ts";
import type {
  ExpectedBar,
  ExpectedRow as Row,
} from "#state/page/harmonicAnalysis/expected.ts";
import type { Inspected } from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { TermButton } from "#view/page/harmonicAnalysis/HarmonicAnalysisTerms.tsx";
import {
  GAP,
  LANE_PADDING,
  ROW_HEIGHT,
} from "#view/page/harmonicAnalysis/layout.ts";
import type { Positions } from "#view/page/harmonicAnalysis/positions.ts";

/** The "Next note" row: a bar from each note that raises an expectation to the note that answers it, or on past the cursor while it waits. */
export function ExpectedRow({
  positions,
  row,
  inspected,
}: {
  positions: Positions;
  row: Row;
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
          positions={positions}
          bar={bar}
          isChosen={bar.expectation.id === chosenId}
        />
      ))}
    </div>
  );
}

function ExpectedBarButton({
  positions,
  bar,
  isChosen,
}: {
  positions: Positions;
  bar: ExpectedBar;
  isChosen: boolean;
}) {
  const dispatch = useAppDispatch();
  const { expectation } = bar;
  const at = positions.leftAt;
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
