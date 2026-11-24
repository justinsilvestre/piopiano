import clsx from "clsx";
import { type CSSProperties, memo } from "react";
import { actions } from "#state/app/appAction.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import {
  labelShown,
  layerName,
  likelihoodWord,
} from "#state/harmonicAnalysis/wording.ts";
import type { Bar } from "#state/page/harmonicAnalysis/timeline.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import {
  barRoomOf,
  tabLabelRoomOf,
} from "#view/page/harmonicAnalysis/barRoom.ts";
import { FittingForms } from "#view/page/harmonicAnalysis/HarmonicAnalysisLabelForms.tsx";
import {
  plainLabelRoomOf,
  ROW_HEIGHT,
} from "#view/page/harmonicAnalysis/layout.ts";
import { usePointing } from "#view/page/harmonicAnalysis/pointing.ts";
import type { Positions } from "#view/page/harmonicAnalysis/positions.ts";

/**
 * A tonicization, drawn as a tab joined to the underside of its key's bar in that bar's tint, named for the chord it tonicizes.
 * Its edge is dashed until that chord arrives. While it is still going on, its words may run on past its end where its row is free. Pointing at it says that the music stays in the key, and choosing it gives a closer look at it.
 */
export const TabButton = memo(function TabButton({
  positions,
  bar,
  row,
  isLinked,
  named,
}: {
  positions: Positions;
  bar: Bar;
  row: number;
  /** Whether the bar of its key is pointed at, so that it is outlined with it. */
  isLinked: boolean;
  /** Names a reading as the page shows it. */
  named: (hypothesis: Hypothesis) => Hypothesis;
}) {
  const dispatch = useAppDispatch();
  const { standing } = bar.belief;
  const hypothesis = named(bar.belief.hypothesis);
  const pointing = usePointing(hypothesis.id);
  const placed = barRoomOf(positions, bar, false);
  const { left, width, room } = placed;
  const labelRoom = tabLabelRoomOf(placed, bar.belief.span.end === undefined);
  return (
    <button
      type="button"
      className={clsx(
        "analysis-bar tab",
        bar.tab?.isAwaitingGoal && "awaiting",
        labelRoom > tabLabelRoomOf(placed, false) && "spills",
        (standing !== "Live" || bar.rank === "SetAside") && "set-aside",
        isLinked && "linked",
        `emphasis-${bar.emphasis.toLowerCase()}`,
      )}
      style={
        {
          left,
          width,
          top: row * ROW_HEIGHT,
          "--likelihood": bar.tab?.keyLikelihood ?? 1,
          "--room": `${room}px`,
          "--bar-left": left,
          "--label-room": labelRoom,
        } as CSSProperties
      }
      title={hypothesis.claim}
      aria-label={`${layerName(hypothesis.layer)}: ${labelShown(hypothesis)}. ${hypothesis.claim} ${likelihoodWord(standing, bar.rank)}.`}
      aria-pressed={bar.emphasis === "Chosen"}
      onClick={() =>
        dispatch(actions.harmonicAnalysisHypothesisChosen(hypothesis.id))
      }
      {...pointing}
    >
      <span className="analysis-bar-label">
        <FittingForms forms={bar.tab?.labelForms ?? []} room={labelRoom} />
      </span>
    </button>
  );
});
