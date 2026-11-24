import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type { Placement } from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import {
  measureStartsIn,
  unplayedMeasuresIn,
} from "#state/page/harmonicAnalysis/measureStarts.ts";
import type { Stretch } from "#state/page/harmonicAnalysis/stretch.ts";
import { LEAD_IN } from "#view/page/harmonicAnalysis/layout.ts";
import type { Positions } from "#view/page/harmonicAnalysis/positions.ts";

/**
 * The number of each measure in the stretch drawn, along the bottom of the score, where its music begins,
 * and the name of each measure the passage leaves unplayed there, such as a first ending, where its music is drawn.
 */
export function MeasureNumbers({
  analysis,
  placement,
  positions,
  stretch,
}: {
  analysis: Analysis;
  placement: Placement;
  positions: Positions;
  stretch: Stretch | undefined;
}) {
  return (
    <div className="analysis-measure-numbers">
      {measureStartsIn(analysis, stretch).map(({ name, start }) => (
        <span
          key={start}
          className="analysis-measure-number"
          style={{ left: positions.leftAt(start) }}
        >
          {name}
        </span>
      ))}
      {unplayedMeasuresIn(analysis, placement, stretch).map(
        ({ name, left }) => (
          <span
            key={name}
            className="analysis-measure-number unplayed"
            style={{ left: left - LEAD_IN }}
            title={`Measure ${name} is not played here.`}
          >
            {name}
          </span>
        ),
      )}
    </div>
  );
}
