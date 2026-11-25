import clsx from "clsx";
import type { CSSProperties } from "react";
import { actions } from "#state/app/appAction.ts";
import { beatName } from "#state/harmonicAnalysis/position.ts";
import {
  changesInWords,
  expertLabelFormsOf,
} from "#state/page/harmonicAnalysis/expertNumeral.ts";
import type {
  ExpertBar,
  ExpertRow,
} from "#state/page/harmonicAnalysis/expertRows.ts";
import type { Inspected } from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { FittingForms } from "#view/page/harmonicAnalysis/HarmonicAnalysisLabelForms.tsx";
import { TermButton } from "#view/page/harmonicAnalysis/HarmonicAnalysisTerms.tsx";
import {
  GAP,
  LANE_PADDING,
  plainLabelRoomOf,
  ROW_HEIGHT,
} from "#view/page/harmonicAnalysis/layout.ts";
import type { Positions } from "#view/page/harmonicAnalysis/positions.ts";

/** One row of an expert's analysis, shown whole: a bar for each of the expert's chords, or for each stretch in one key. */
export function ExpertRowView({
  positions,
  row,
  inspected,
}: {
  positions: Positions;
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
          key={`${bar.start} ${bar.first.key} ${bar.label}`}
          positions={positions}
          row={row}
          bar={bar}
          isChosen={bar.start === chosenStart}
        />
      ))}
    </div>
  );
}

function ExpertBarButton({
  positions,
  row,
  bar,
  isChosen,
}: {
  positions: Positions;
  row: ExpertRow;
  bar: ExpertBar;
  isChosen: boolean;
}) {
  const dispatch = useAppDispatch();
  const left = positions.leftAt(bar.start);
  const right = positions.leftAt(bar.end) - GAP;
  const width = Math.max(right - left, 14);
  const room = plainLabelRoomOf(width);
  const words = changesInWords(bar.label);
  const named =
    words === undefined ? bar.label : `${bar.label}, that is, ${words}`;
  return (
    <button
      type="button"
      className={clsx("analysis-bar analysis-expert-bar", isChosen && "chosen")}
      style={
        {
          left,
          width,
          top: LANE_PADDING,
          "--bar-left": left,
          "--label-room": room,
        } as CSSProperties
      }
      title={`${row.name}: ${named}`}
      aria-label={`${row.name}: ${named}, from measure ${bar.first.measure}, beat ${beatName(bar.first.beat)}`}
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
      <span className="analysis-bar-label">
        <FittingForms forms={expertLabelFormsOf(bar.label)} room={room} />
      </span>
    </button>
  );
}
