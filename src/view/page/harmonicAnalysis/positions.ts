import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type { Placement } from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import { leftOf } from "#state/page/harmonicAnalysis/timeline.ts";
import { LEAD_IN } from "#view/page/harmonicAnalysis/layout.ts";

/**
 * Where the rows under the score draw a time: the left edge, in pixels, of a bar that starts at it, and the width of the sheet.
 * The rows are given this rather than the analysis, so that drawing a bar does not depend on the whole analysis.
 */
export type Positions = Readonly<{
  leftAt: (time: number) => number;
  width: number;
}>;

export function positionsOf(
  analysis: Analysis,
  placement: Placement,
): Positions {
  return {
    leftAt: (time) => leftOf(analysis, placement, time) - LEAD_IN,
    width: placement.width,
  };
}
