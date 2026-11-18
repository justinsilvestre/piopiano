import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { measureStartsIn } from "#state/page/harmonicAnalysisMeasureStarts.ts";
import type { Stretch } from "#state/page/harmonicAnalysisStretch.ts";
import type { Positions } from "#view/page/harmonicAnalysisPositions.ts";

/** The number of each measure in the stretch drawn, along the bottom of the score, where its music begins. */
export function MeasureNumbers({
  analysis,
  positions,
  stretch,
}: {
  analysis: Analysis;
  positions: Positions;
  stretch: Stretch | undefined;
}) {
  return (
    <div className="analysis-measure-numbers">
      {measureStartsIn(analysis, stretch).map(({ number, start }) => (
        <span
          key={start}
          className="analysis-measure-number"
          style={{ left: positions.leftAt(start) }}
        >
          {number}
        </span>
      ))}
    </div>
  );
}
