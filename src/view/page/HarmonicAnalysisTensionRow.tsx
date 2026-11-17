import clsx from "clsx";
import { actions } from "#state/app/appAction.ts";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { heardUntil } from "#state/harmonicAnalysis/belief.ts";
import type { TensionColumn } from "#state/harmonicAnalysis/hearing.ts";
import * as Position from "#state/harmonicAnalysis/position.ts";
import {
  analysisOf,
  type Model,
  type Placement,
} from "#state/page/harmonicAnalysis.ts";
import { tensionRow } from "#state/page/harmonicAnalysisTension.ts";
import { leftOf } from "#state/page/harmonicAnalysisTimeline.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { TermButton } from "#view/page/HarmonicAnalysisTerms.tsx";
import { GAP, LEAD_IN } from "#view/page/harmonicAnalysisLayout.ts";

/** How tall one unit of tension is drawn, and the most the row shows, in pixels. A taller column is cut off at the top. */
const UNIT = 2;
const ROW_HEIGHT = 40;

const BANDS = ["key", "chord", "notes"] as const;

/** What each band counts, in plain words, for the row's legend and for each column's description. */
const BAND_NAMES = {
  key: "Key from home",
  chord: "Chord from tonic",
  notes: "How the notes sit in the chord",
} as const;

/**
 * The "Tension" row: for each note up to the cursor, a column of three bands stacked from the bottom, the key's distance from the home key,
 * the chord's from the tonic, and the how the notes sit in the chord. While a rival reading is followed, the most likely way of hearing is outlined behind.
 */
export function TensionRow({
  model,
  placement,
}: {
  model: Model;
  placement: Placement;
}) {
  const analysis = analysisOf(model);
  if (analysis.snapshots === undefined) return null;
  const { eventIndex, chosenId, inspected } = model;
  const row = tensionRow(analysis, eventIndex, chosenId);
  const chosenEvent =
    inspected?.kind === "Tension" ? inspected.eventIndex : undefined;
  return (
    <div
      className="analysis-lane analysis-tension"
      style={{ height: ROW_HEIGHT + 16 }}
    >
      <div className="analysis-tension-key">
        <TermButton term="Tension" className="analysis-lane-name">
          Tension
        </TermButton>
        <ul className="analysis-tension-legend">
          {BANDS.map((band) => (
            <li key={band} className={`band-${band}`}>
              {BAND_NAMES[band]}
            </li>
          ))}
        </ul>
      </div>
      {row.columns.map((column, index) => (
        <TensionColumnButton
          // biome-ignore lint/suspicious/noArrayIndexKey: the columns never change order.
          key={index}
          analysis={analysis}
          placement={placement}
          index={index}
          column={column}
          behind={row.behind?.[index]}
          isChosen={index === chosenEvent}
        />
      ))}
    </div>
  );
}

function TensionColumnButton({
  analysis,
  placement,
  index,
  column,
  behind,
  isChosen,
}: {
  analysis: Analysis;
  placement: Placement;
  index: number;
  column: TensionColumn;
  behind: TensionColumn | undefined;
  isChosen: boolean;
}) {
  const dispatch = useAppDispatch();
  const at = (time: number) => leftOf(analysis, placement, time) - LEAD_IN;
  const left = at(analysis.events[index]?.onset ?? 0);
  const width = Math.max(at(heardUntil(analysis, index)) - GAP - left, 4);
  const place = Position.label(analysis, analysis.events[index]?.onset ?? 0);
  return (
    <button
      type="button"
      className={clsx("analysis-tension-column", isChosen && "chosen")}
      style={{ left, width, height: ROW_HEIGHT }}
      aria-label={`Tension at ${place.toLowerCase()}: ${descriptionOf(column)}`}
      aria-pressed={isChosen}
      onClick={() => dispatch(actions.harmonicAnalysisTensionChosen(index))}
    >
      {behind !== undefined && (
        <span
          className="analysis-tension-behind"
          style={{ height: heightOf(totalOf(behind)) }}
        />
      )}
      {BANDS.map((band) => (
        <span
          key={band}
          className={`analysis-tension-band band-${band}`}
          style={{ height: heightOf(column[band]?.sum ?? 0) }}
        />
      ))}
    </button>
  );
}

function heightOf(amount: number): number {
  return Math.min(ROW_HEIGHT, amount * UNIT);
}

function totalOf(column: TensionColumn): number {
  return BANDS.reduce((sum, band) => sum + (column[band]?.sum ?? 0), 0);
}

/** The column in words: each band's amount, and a band with nothing to measure from said to be absent. */
function descriptionOf(column: TensionColumn): string {
  return BANDS.map((band) => {
    const sum = column[band]?.sum;
    return `${BAND_NAMES[band].toLowerCase()} ${sum ?? "not measured"}`;
  }).join(", ");
}
