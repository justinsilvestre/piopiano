import clsx from "clsx";
import type { CSSProperties } from "react";
import { actions } from "#state/app/appAction.ts";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type { Placement } from "#state/page/harmonicAnalysis.ts";
import {
  idsOf,
  isOpen,
  type OpenChordGroup,
  openGroupIn,
} from "#state/page/harmonicAnalysisOpenChordGroup.ts";
import {
  type Bar,
  type GroupShown,
  groupLabelFor,
  leftOf,
} from "#state/page/harmonicAnalysisTimeline.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { GAP, LEAD_IN, ROW_HEIGHT } from "#view/page/harmonicAnalysisLayout.ts";

/** The room the opener's arrow takes on a group's bar, in pixels. */
const GROUP_OPENER_WIDTH = 10;

/** The one bar that stands for a group of rival readings of the same notes, which opens the list of them. */
export function ChordGroupBar({
  analysis,
  placement,
  bar,
  group,
  row,
  open,
}: {
  analysis: Analysis;
  placement: Placement;
  bar: Bar;
  group: GroupShown;
  row: number;
  open: OpenChordGroup | undefined;
}) {
  const dispatch = useAppDispatch();
  const left = leftOf(analysis, placement, bar.start) - LEAD_IN;
  const right = leftOf(analysis, placement, bar.end) - LEAD_IN - GAP;
  const width = Math.max(right - left, 14);
  const ids = idsOf(group.readings);
  const isExpanded = isOpen(open, ids);
  return (
    <button
      type="button"
      className={clsx("analysis-group-bar", isExpanded && "open")}
      style={{ left, width, top: row * ROW_HEIGHT }}
      aria-expanded={isExpanded}
      aria-controls={`chord-group-${group.id}`}
      onClick={() => dispatch(actions.harmonicAnalysisChordGroupToggled(ids))}
    >
      <span className="analysis-bar-label">
        {groupLabelFor(group.readings.length, width - GROUP_OPENER_WIDTH)}
      </span>
    </button>
  );
}

/** The readings of the open group, each with how it differs from the chords heard. Choosing one follows it, as choosing its bar would. */
export function ChordGroupList({
  analysis,
  placement,
  bars,
  open,
  chosenId,
}: {
  analysis: Analysis;
  placement: Placement;
  bars: readonly Bar[];
  open: OpenChordGroup | undefined;
  chosenId: string | undefined;
}) {
  const dispatch = useAppDispatch();
  const found = openGroupIn(bars, open);
  if (found === undefined) return null;
  const { bar, listed, hidden } = found;
  const left = leftOf(analysis, placement, bar.start) - LEAD_IN;
  return (
    <div
      className="analysis-chord-group"
      style={{ "--group-left": `${left}px` } as CSSProperties}
    >
      <ul
        id={`chord-group-${bar.group?.id}`}
        aria-label="Other readings of these notes"
      >
        {listed.map(({ belief, difference, isSetAside }) => (
          <li key={belief.hypothesis.id}>
            <button
              type="button"
              aria-pressed={belief.hypothesis.id === chosenId}
              onClick={() =>
                dispatch(
                  actions.harmonicAnalysisHypothesisChosen(
                    belief.hypothesis.id,
                  ),
                )
              }
            >
              <span
                className={clsx(
                  "analysis-group-reading",
                  isSetAside && "set-aside",
                )}
              >
                {belief.hypothesis.label}
              </span>
              <span className="analysis-group-difference">{difference}</span>
            </button>
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <button
          type="button"
          className="button button-quiet analysis-group-show-all"
          onClick={() => dispatch(actions.harmonicAnalysisChordGroupAllShown())}
        >
          Show all
        </button>
      )}
    </div>
  );
}
