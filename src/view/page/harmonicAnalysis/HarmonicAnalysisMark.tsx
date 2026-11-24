import clsx from "clsx";
import { type CSSProperties, memo } from "react";
import { actions } from "#state/app/appAction.ts";
import type { Layer } from "#state/harmonicAnalysis/analysis.ts";
import { layerName } from "#state/harmonicAnalysis/wording.ts";
import type { PlacedMark } from "#state/page/harmonicAnalysis/markPlaces.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { ROW_HEIGHT } from "#view/page/harmonicAnalysis/layout.ts";
import { usePointing } from "#view/page/harmonicAnalysis/pointing.ts";
import type { Positions } from "#view/page/harmonicAnalysis/positions.ts";

/**
 * Another place where a group or phrase may begin, drawn faintly in the shape of its bar's own start, darker the likelier that beginning is.
 * Before the bar it reaches on to the bar's start; where that place lies under another bar, it is drawn just inside its own bar's start.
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
  mark: PlacedMark;
  row: number;
  /** Whether the bar it belongs to is pointed at, so that it is outlined with it. */
  isLinked: boolean;
}) {
  const dispatch = useAppDispatch();
  const pointing = usePointing(mark.id);
  const left = positions.leftAt(mark.drawnAt);
  return (
    <button
      type="button"
      className={clsx(
        "analysis-mark",
        (mark.rank === "MostLikely" || mark.rank === "Close") && "strong",
        (mark.standing !== "Live" || mark.rank === "SetAside") && "set-aside",
        mark.reachesTo !== undefined && "reaches",
        mark.earlierIndex !== undefined && "earlier",
        isLinked && "linked",
        `emphasis-${mark.emphasis.toLowerCase()}`,
      )}
      style={
        {
          left: left + EARLIER_STEP * ((mark.earlierIndex ?? -1) + 1),
          top: row * ROW_HEIGHT,
          "--likelihood": mark.likelihood,
          "--reach":
            mark.reachesTo === undefined
              ? undefined
              : `${positions.leftAt(mark.reachesTo) - left}px`,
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

/** How far apart marks drawn inside the start of their bar stand, in pixels. */
const EARLIER_STEP = 4;
