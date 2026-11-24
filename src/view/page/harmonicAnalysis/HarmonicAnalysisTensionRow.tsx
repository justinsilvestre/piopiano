import clsx from "clsx";
import { actions } from "#state/app/appAction.ts";
import { hasSnapshots } from "#state/harmonicAnalysis/analysis.ts";
import { heardUntil } from "#state/harmonicAnalysis/belief.ts";
import type { TensionColumn } from "#state/harmonicAnalysis/hearing.ts";
import * as Position from "#state/harmonicAnalysis/position.ts";
import {
  analysisOf,
  type Model,
} from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import {
  eventsIn,
  type Stretch,
} from "#state/page/harmonicAnalysis/stretch.ts";
import {
  tensionRow,
  tensionUnitOver,
  totalOf,
} from "#state/page/harmonicAnalysis/tension.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { TermButton } from "#view/page/harmonicAnalysis/HarmonicAnalysisTerms.tsx";
import { GAP } from "#view/page/harmonicAnalysis/layout.ts";
import type { Positions } from "#view/page/harmonicAnalysis/positions.ts";

/** How tall the row is, and one unit of tension where every column shown fits it, in pixels. */
const SCALE = { rowHeight: 40, usualUnit: 2 };

const BANDS = ["key", "chord", "notes"] as const;

/** What each band counts, in plain words, for the row's legend and for each column's description. */
const BAND_NAMES = {
  key: "Key from home",
  chord: "Chord from tonic",
  notes: "How the notes sit in the chord",
} as const;

/**
 * The "Tension" row: for each note up to the cursor within the stretch drawn, a column of three bands stacked from the bottom, the key's distance from the home key,
 * the chord's from the tonic, and how the notes sit in the chord. While a rival reading is followed, the most likely way of hearing is outlined behind.
 * The columns are drawn to a common scale that fits the tallest of them in the row.
 */
export function TensionRow({
  model,
  positions,
  stretch,
}: {
  model: Model;
  positions: Positions;
  stretch: Stretch | undefined;
}) {
  const analysis = analysisOf(model);
  if (!hasSnapshots(analysis)) return null;
  const { eventIndex, chosenId, inspected } = model;
  const row = tensionRow(analysis, eventIndex, chosenId);
  const chosenEvent =
    inspected?.kind === "Tension" ? inspected.eventIndex : undefined;
  const { from, to } = eventsIn(analysis, stretch);
  const heard = { from, to: Math.min(to, eventIndex + 1) };
  const unit = tensionUnitOver(row, heard, SCALE);
  return (
    <div
      className="analysis-lane analysis-tension"
      style={{ height: SCALE.rowHeight + 16 }}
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
      {indicesFrom(heard.from, heard.to).map((index) => {
        const column = row.columnAt(index);
        if (column === undefined) return null;
        const onset = analysis.events[index]?.onset ?? 0;
        const left = positions.leftAt(onset);
        return (
          <TensionColumnButton
            key={index}
            index={index}
            place={Position.label(analysis, onset)}
            left={left}
            width={Math.max(
              positions.leftAt(heardUntil(analysis, index)) - GAP - left,
              4,
            )}
            column={column}
            behind={row.behindAt?.(index)}
            unit={unit}
            isChosen={index === chosenEvent}
          />
        );
      })}
    </div>
  );
}

function TensionColumnButton({
  index,
  place,
  left,
  width,
  column,
  behind,
  unit,
  isChosen,
}: {
  index: number;
  /** Where the column's note is, in words, such as "Measure 4, beat 1". */
  place: string;
  left: number;
  width: number;
  column: TensionColumn;
  behind: TensionColumn | undefined;
  /** The pixels a unit of tension takes in the row. */
  unit: number;
  isChosen: boolean;
}) {
  const dispatch = useAppDispatch();
  return (
    <button
      type="button"
      className={clsx("analysis-tension-column", isChosen && "chosen")}
      style={{ left, width, height: SCALE.rowHeight }}
      aria-label={`Tension at ${place.toLowerCase()}: ${descriptionOf(column)}`}
      aria-pressed={isChosen}
      onClick={() => dispatch(actions.harmonicAnalysisTensionChosen(index))}
    >
      {behind !== undefined && (
        <span
          className="analysis-tension-behind"
          style={{ height: totalOf(behind) * unit }}
        />
      )}
      {BANDS.map((band) => (
        <span
          key={band}
          className={`analysis-tension-band band-${band}`}
          style={{ height: (column[band]?.sum ?? 0) * unit }}
        />
      ))}
    </button>
  );
}

/** The column in words: each band's amount, and a band with nothing to measure from said to be absent. */
function descriptionOf(column: TensionColumn): string {
  return BANDS.map((band) => {
    const sum = column[band]?.sum;
    return `${BAND_NAMES[band].toLowerCase()} ${sum ?? "not measured"}`;
  }).join(", ");
}

function indicesFrom(from: number, to: number): readonly number[] {
  return Array.from(
    { length: Math.max(0, to - from) },
    (_, offset) => from + offset,
  );
}
