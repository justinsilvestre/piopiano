import clsx from "clsx";
import { actions } from "#state/app/appAction.ts";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type { Inspected, Placement } from "#state/page/harmonicAnalysis.ts";
import type {
  ExpertBar,
  ExpertRow,
} from "#state/page/harmonicAnalysisExpertRows.ts";
import { leftOf } from "#state/page/harmonicAnalysisTimeline.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { TermButton } from "#view/page/HarmonicAnalysisTerms.tsx";
import {
  GAP,
  LANE_PADDING,
  LEAD_IN,
  ROW_HEIGHT,
} from "#view/page/harmonicAnalysisLayout.ts";

/** One row of an expert's analysis, shown whole: a bar for each of the expert's chords, or for each stretch in one key. */
export function ExpertRowView({
  analysis,
  placement,
  row,
  inspected,
}: {
  analysis: Analysis;
  placement: Placement;
  row: ExpertRow;
  inspected: Inspected | undefined;
}) {
  const chosenStart =
    inspected?.kind === "Expert" &&
    inspected.expert === row.expert &&
    inspected.row === row.kind
      ? inspected.start
      : undefined;
  return (
    <div
      className="analysis-lane analysis-lane-expert"
      style={{ height: ROW_HEIGHT + 2 * LANE_PADDING }}
    >
      <TermButton term="ExpertReading" className="analysis-lane-name">
        {row.name}
      </TermButton>
      {row.bars.map((bar) => (
        <ExpertBarButton
          key={bar.start}
          analysis={analysis}
          placement={placement}
          row={row}
          bar={bar}
          isChosen={bar.start === chosenStart}
        />
      ))}
    </div>
  );
}

function ExpertBarButton({
  analysis,
  placement,
  row,
  bar,
  isChosen,
}: {
  analysis: Analysis;
  placement: Placement;
  row: ExpertRow;
  bar: ExpertBar;
  isChosen: boolean;
}) {
  const dispatch = useAppDispatch();
  const left = leftOf(analysis, placement, bar.start) - LEAD_IN;
  const right = leftOf(analysis, placement, bar.end) - LEAD_IN - GAP;
  return (
    <button
      type="button"
      className={clsx("analysis-bar analysis-expert-bar", isChosen && "chosen")}
      style={{ left, width: Math.max(right - left, 14), top: LANE_PADDING }}
      title={`${row.name}: ${bar.label}`}
      aria-label={`${row.name}: ${bar.label}, from measure ${bar.first.measure}, beat ${bar.first.beat}`}
      aria-pressed={isChosen}
      onClick={() =>
        dispatch(
          actions.harmonicAnalysisExpertLabelChosen(
            row.expert,
            row.kind,
            bar.start,
          ),
        )
      }
    >
      <span className="analysis-bar-label">{bar.label}</span>
    </button>
  );
}
