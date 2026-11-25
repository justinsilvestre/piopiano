/** Where a bar under the score is drawn and how much room its label has, and where an expected-next chip may begin beside the labels of its row. */
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { labelWidthOf } from "#state/page/harmonicAnalysis/labelForms.ts";
import {
  type Bar,
  groupLabelFormsOf,
  labelFormsFor,
} from "#state/page/harmonicAnalysis/timeline.ts";
import { isLyingBack } from "#view/page/harmonicAnalysis/HarmonicAnalysisLabelForms.tsx";
import {
  GAP,
  labelRoomOf,
  NARROW_BELOW,
  plainLabelRoomOf,
} from "#view/page/harmonicAnalysis/layout.ts";
import type { Positions } from "#view/page/harmonicAnalysis/positions.ts";

export type BarRoom = Readonly<{
  left: number;
  right: number;
  width: number;
  /** The room free from the bar's left edge to the next bar of its row, which a narrow bar's label may run on into. */
  room: number;
  /** The room for the bar's label, in the lettering of a wide bar. */
  labelRoom: number;
}>;

/**
 * How a bar over the given stretch is drawn, in pixels, given the time up to which its row is free and whether it is marked as changed.
 * A lead-in fades out into the bar it belongs to, so it keeps no gap at its right edge.
 */
export function barRoomOf(
  positions: Positions,
  stretch: Readonly<{
    start: number;
    end: number;
    roomEnd: number;
    isTail?: boolean;
  }>,
  isChanged: boolean,
): BarRoom {
  const left = positions.leftAt(stretch.start);
  const right = positions.leftAt(stretch.end) - (stretch.isTail ? 0 : GAP);
  const width = Math.max(right - left, NARROWEST);
  const room = Math.max(width, positions.leftAt(stretch.roomEnd) - GAP - left);
  return {
    left,
    right,
    width,
    room,
    labelRoom: labelRoomOf(width, room, isChanged),
  };
}

/**
 * The room for the words on a tab drawn as given, in pixels of the ordinary lettering of bars; a tab's smaller lettering fits more in the same width.
 * A tab still going on has nothing to its right yet, so its words may run on past its end as far as its row is free.
 */
export function tabLabelRoomOf(placed: BarRoom, isOngoing: boolean): number {
  return (
    plainLabelRoomOf(isOngoing ? placed.room : placed.width) / TAB_LETTERING
  );
}

/** How wide a tab's lettering is beside the ordinary lettering of bars, as its font sizes in the stylesheet are. */
const TAB_LETTERING = 0.68 / 0.76;

/** The narrowest a bar is drawn, in pixels. */
const NARROWEST = 14;

/**
 * Where the label of a bar of a lane ends, in pixels from the left of the sheet, taking its longest form that fits.
 * A cadence whose label lies back over the music before it has its label end at its bar's right edge.
 */
export function labelEndOf(
  positions: Positions,
  bar: Bar,
  named: (hypothesis: Hypothesis) => Hypothesis,
): number {
  const placed = barRoomOf(
    positions,
    { ...bar, isTail: bar.tail !== undefined },
    bar.change !== undefined,
  );
  const longest = longestFormOf(bar, placed, named);
  if (longest === undefined) return placed.left;
  const lettering = placed.width < NARROW_BELOW ? NARROW_LETTERING : 1;
  return placed.left + LABEL_INSET + labelWidthOf(longest) * lettering;
}

/** How far a label begins from its bar's left edge, past the bar's border and padding, and how wide a narrow bar's smaller lettering is. */
const LABEL_INSET = 5;
const NARROW_LETTERING = 0.92;

function longestFormOf(
  bar: Bar,
  placed: BarRoom,
  named: (hypothesis: Hypothesis) => Hypothesis,
): string | undefined {
  const plainRoom = plainLabelRoomOf(placed.width);
  const fitting = (forms: readonly string[], room: number) =>
    forms.find((form) => labelWidthOf(form) <= room);
  if (bar.dropped) return fitting(bar.dropped.labelForms, plainRoom);
  if (bar.tail) return fitting(bar.tail.labelForms, plainRoom);
  if (bar.tab)
    return fitting(
      bar.tab.labelForms,
      tabLabelRoomOf(placed, bar.belief.span.end === undefined),
    );
  if (bar.group)
    return fitting(groupLabelFormsOf(bar.group.readings.length), plainRoom);
  const hypothesis = named(bar.belief.hypothesis);
  if (isLyingBack(hypothesis, placed.right)) return undefined;
  return labelFormsFor(hypothesis, placed.labelRoom, bar.keepsKey)[0];
}

/**
 * Where a chip that would begin at `left` begins instead so as to leave clear the labels it would cover: just past the end of every label
 * that begins before it and runs on past its start. Each label is given by its left and right edges, in pixels.
 */
export function chipLeftBeside(
  labels: readonly Readonly<{ left: number; right: number }>[],
  left: number,
): number {
  return labels.reduce(
    (start, label) =>
      label.left <= left && label.right > start
        ? label.right + CHIP_GAP
        : start,
    left,
  );
}

/** The gap a chip leaves after the label it is set beside, in pixels. */
const CHIP_GAP = 3;
