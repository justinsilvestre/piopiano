import clsx from "clsx";
import { type CSSProperties, memo } from "react";
import { actions } from "#state/app/appAction.ts";
import { layerName } from "#state/harmonicAnalysis/wording.ts";
import type { Bar } from "#state/page/harmonicAnalysis/timeline.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { barRoomOf } from "#view/page/harmonicAnalysis/barRoom.ts";
import { FittingForms } from "#view/page/harmonicAnalysis/HarmonicAnalysisLabelForms.tsx";
import {
  plainLabelRoomOf,
  ROW_HEIGHT,
} from "#view/page/harmonicAnalysis/layout.ts";
import { usePointing } from "#view/page/harmonicAnalysis/pointing.ts";
import type { Positions } from "#view/page/harmonicAnalysis/positions.ts";

/**
 * A chord heard from an earlier beat, drawn as a lead-in over the stretch before the bar of its chord begins, named as that chord,
 * with its right side fading out so that it reads as a possible earlier beginning of the chord that goes on above.
 * Pointing at it says which chord may begin there and how likely that is, and choosing it gives a closer look at it.
 */
export const TailButton = memo(function TailButton({
  positions,
  bar,
  row,
  isLinked,
}: {
  positions: Positions;
  bar: Bar;
  row: number;
  /** Whether the bar it belongs to is pointed at, so that it is outlined with it. */
  isLinked: boolean;
}) {
  const dispatch = useAppDispatch();
  const { hypothesis, standing, likelihood } = bar.belief;
  const pointing = usePointing(hypothesis.id);
  const { left, width } = barRoomOf(positions, { ...bar, isTail: true }, false);
  const labelRoom = plainLabelRoomOf(width);
  const sentence = bar.tail?.sentence ?? "";
  return (
    <button
      type="button"
      className={clsx(
        "analysis-bar tail",
        (standing !== "Live" || bar.rank === "SetAside") && "set-aside",
        isLinked && "linked",
        `emphasis-${bar.emphasis.toLowerCase()}`,
      )}
      style={
        {
          left,
          width,
          top: row * ROW_HEIGHT,
          "--likelihood": likelihood,
          "--bar-left": left,
          "--label-room": labelRoom,
        } as CSSProperties
      }
      title={sentence}
      aria-label={`${layerName(hypothesis.layer)}: ${sentence}`}
      aria-pressed={bar.emphasis === "Chosen"}
      onClick={() =>
        dispatch(actions.harmonicAnalysisHypothesisChosen(hypothesis.id))
      }
      {...pointing}
    >
      <span className="analysis-bar-label">
        <FittingForms forms={bar.tail?.labelForms ?? []} room={labelRoom} />
      </span>
    </button>
  );
});
