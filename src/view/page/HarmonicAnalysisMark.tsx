import clsx from "clsx";
import { type CSSProperties, memo } from "react";
import { actions } from "#state/app/appAction.ts";
import type { Layer } from "#state/harmonicAnalysis/analysis.ts";
import { layerName } from "#state/harmonicAnalysis/wording.ts";
import type { Mark } from "#state/page/harmonicAnalysisMarks.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { ROW_HEIGHT } from "#view/page/harmonicAnalysisLayout.ts";
import { usePointing } from "#view/page/harmonicAnalysisPointing.ts";
import type { Positions } from "#view/page/harmonicAnalysisPositions.ts";

/**
 * Another place where a group or phrase may begin, drawn as a dashed upright line on its bar's line, heavier the likelier that beginning is.
 * Pointing at it says where and how likely, and outlines the bar it belongs to. Choosing it chooses the reading from that beginning.
 */
export const MarkButton = memo(function MarkButton({
  positions,
  layer,
  mark,
  row,
  isLinked,
}: {
  positions: Positions;
  layer: Layer;
  mark: Mark;
  row: number;
  /** Whether the bar it belongs to is pointed at, so that it is outlined with it. */
  isLinked: boolean;
}) {
  const dispatch = useAppDispatch();
  const pointing = usePointing(mark.id);
  return (
    <button
      type="button"
      className={clsx(
        "analysis-mark",
        (mark.rank === "MostLikely" || mark.rank === "Close") && "strong",
        (mark.standing !== "Live" || mark.rank === "SetAside") && "set-aside",
        isLinked && "linked",
        `emphasis-${mark.emphasis.toLowerCase()}`,
      )}
      style={
        {
          left: positions.leftAt(mark.time),
          top: row * ROW_HEIGHT,
          "--likelihood": mark.likelihood,
        } as CSSProperties
      }
      title={mark.sentence}
      aria-label={`${layerName(layer)}: ${mark.sentence}`}
      aria-pressed={mark.emphasis === "Chosen"}
      onClick={() =>
        dispatch(actions.harmonicAnalysisHypothesisChosen(mark.id))
      }
      {...pointing}
    />
  );
});
