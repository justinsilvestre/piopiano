import clsx from "clsx";
import { type CSSProperties, memo } from "react";
import { actions } from "#state/app/appAction.ts";
import { layerName } from "#state/harmonicAnalysis/wording.ts";
import { labelWidthOf } from "#state/page/harmonicAnalysisLabelForms.ts";
import { TAIL_LABEL_FORMS } from "#state/page/harmonicAnalysisTails.ts";
import type { Bar } from "#state/page/harmonicAnalysisTimeline.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { FittingForms } from "#view/page/HarmonicAnalysisLabelForms.tsx";
import { barRoomOf } from "#view/page/harmonicAnalysisBarRoom.ts";
import {
  GAP,
  plainLabelRoomOf,
  ROW_HEIGHT,
} from "#view/page/harmonicAnalysisLayout.ts";
import { usePointing } from "#view/page/harmonicAnalysisPointing.ts";
import type { Positions } from "#view/page/harmonicAnalysisPositions.ts";

/**
 * A chord heard from an earlier beat, drawn as a tail over the stretch before the bar of its chord begins, with a riser joining it to that bar's start.
 * It says "may begin here" where it has room, or just before it where it is too narrow and its row is free there,
 * and pointing at it says which chord may begin there and how likely that is.
 * Choosing it gives a closer look at it.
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
  const wordsBefore = wordsBeforeOf(
    labelRoom,
    left - positions.leftAt(bar.tail?.roomStart ?? bar.start) - GAP,
  );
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
          "--rows-below": bar.tail?.rowsBelow ?? 1,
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
      {wordsBefore === undefined ? (
        <span className="analysis-bar-label">
          <FittingForms forms={TAIL_LABEL_FORMS} room={labelRoom} />
        </span>
      ) : (
        <span
          className="analysis-tail-words-before"
          style={
            {
              "--label-left": left - WORDS_GAP - labelWidthOf(wordsBefore),
            } as CSSProperties
          }
        >
          {wordsBefore}
        </span>
      )}
    </button>
  );
});

/** The gap between words set just before a tail and the tail, in pixels. */
const WORDS_GAP = 4;

/**
 * The words set just before a tail, given the room for a label in the tail and the room free before it in its row, in pixels:
 * the longest form that fits before it, where none fits in the tail. None where a form fits in the tail.
 */
function wordsBeforeOf(
  labelRoom: number,
  roomBefore: number,
): string | undefined {
  const fits = (room: number) =>
    TAIL_LABEL_FORMS.find((form) => labelWidthOf(form) <= room);
  return fits(labelRoom) === undefined
    ? fits(roomBefore - WORDS_GAP)
    : undefined;
}
