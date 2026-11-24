import clsx from "clsx";
import type { CSSProperties } from "react";
import { actions } from "#state/app/appAction.ts";
import { labelShown } from "#state/harmonicAnalysis/wording.ts";
import {
  idsOf,
  isOpen,
  type OpenChordGroup,
  openGroupIn,
} from "#state/page/harmonicAnalysis/openChordGroup.ts";
import {
  type Bar,
  type GroupShown,
  groupLabelFormsOf,
} from "#state/page/harmonicAnalysis/timeline.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { FittingForms } from "#view/page/harmonicAnalysis/HarmonicAnalysisLabelForms.tsx";
import {
  GAP,
  plainLabelRoomOf,
  ROW_HEIGHT,
} from "#view/page/harmonicAnalysis/layout.ts";
import type { Positions } from "#view/page/harmonicAnalysis/positions.ts";

/** The room the opener's arrow and the gap after it take on a group's bar, in pixels. */
const GROUP_OPENER_WIDTH = 14;

/** The one bar that stands for a group of rival readings of the same notes, which opens the list of them. */
export function ChordGroupBar({
  positions,
  bar,
  group,
  row,
  open,
}: {
  positions: Positions;
  bar: Bar;
  group: GroupShown;
  row: number;
  open: OpenChordGroup | undefined;
}) {
  const dispatch = useAppDispatch();
  const left = positions.leftAt(bar.start);
  const right = positions.leftAt(bar.end) - GAP;
  const width = Math.max(right - left, 14);
  const ids = idsOf(group.readings);
  const isExpanded = isOpen(open, ids);
  const room = plainLabelRoomOf(width) - GROUP_OPENER_WIDTH;
  return (
    <button
      type="button"
      className={clsx("analysis-group-bar", isExpanded && "open")}
      style={
        {
          left,
          width,
          top: row * ROW_HEIGHT,
          "--bar-left": left,
          "--label-room": room,
        } as CSSProperties
      }
      aria-expanded={isExpanded}
      aria-controls={`chord-group-${group.id}`}
      onClick={() => dispatch(actions.harmonicAnalysisChordGroupToggled(ids))}
    >
      <span className="analysis-bar-label">
        <FittingForms
          forms={groupLabelFormsOf(group.readings.length)}
          room={room}
        />
      </span>
    </button>
  );
}

/** The readings of the open group, each with how it differs from the chords heard. Choosing one follows it, as choosing its bar would. */
export function ChordGroupList({
  positions,
  bars,
  open,
  chosenId,
}: {
  positions: Positions;
  bars: readonly Bar[];
  open: OpenChordGroup | undefined;
  chosenId: string | undefined;
}) {
  const dispatch = useAppDispatch();
  const found = openGroupIn(bars, open);
  if (found === undefined) return null;
  const { bar, listed, hidden } = found;
  const left = positions.leftAt(bar.start);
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
                {labelShown(belief.hypothesis)}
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
