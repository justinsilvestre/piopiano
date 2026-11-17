/** What the analysis page says about a passage analysed on the device: how far the work has come, how much of the piece it covers, and what it is waiting for. */
import { measureOf } from "#state/harmonicAnalysis/position.ts";
import {
  analysisOf,
  type Model,
  type Placement,
  type Prepared,
} from "#state/page/harmonicAnalysis.ts";
import { scoreStepOf } from "#state/page/harmonicAnalysisScoreSteps.ts";

const TOLERANCE = 1 / 1024;

/** How far the analysis has come, while the music after it is still being worked out. */
export function progressLine(model: Model): string | undefined {
  if (model.prepared?.kind !== "Analysing") return undefined;
  const analysis = analysisOf(model);
  const latest = analysis.events.at(-1);
  if (latest === undefined) return undefined;
  return `Worked out up to measure ${measureOf(analysis, latest.onset)} of ${lastMeasureOf(model)}.`;
}

/** Which measures the analysis covers, where it stops before the end of the piece. */
export function coverageLine(model: Model): string | undefined {
  const { prepared } = model;
  if (prepared?.kind !== "Analysing" && prepared?.kind !== "Ready")
    return undefined;
  const last = lastMeasureOf(model);
  if (prepared.lastMeasureOfPiece === undefined) return undefined;
  if (prepared.lastMeasureOfPiece <= last) return undefined;
  const analysis = analysisOf(model);
  const first = Math.max(
    1,
    analysis.measures?.[0]?.number ?? analysis.firstMeasureNumber,
  );
  return `For now the analysis covers measures ${first} to ${last} of this piece.`;
}

/** How many notes and chords the passage has, including those not worked out yet. */
export function eventCount(model: Model): number {
  return model.prepared?.kind === "Analysing"
    ? model.prepared.events
    : analysisOf(model).events.length;
}

/** What the page says while none of the analysis can be shown yet, or why none ever will. */
export function waitingLine(
  prepared: Exclude<Prepared, { kind: "Ready" }>,
): string {
  switch (prepared.kind) {
    case "Loading":
      return "Reading the score…";
    case "Analysing":
      return "Working out the harmonies of the first measures…";
    case "Failed":
      return prepared.opened.kind === "Piece"
        ? "Sorry, the app couldn’t work out the harmonies of this piece."
        : `The passage could not be opened: ${prepared.reason}`;
  }
}

/** Where on the score the music not worked out yet begins, in pixels, while the analysis is still being worked out. */
export function unworkedLeft(
  model: Model,
  placement: Placement,
): number | undefined {
  if (model.prepared?.kind !== "Analysing") return undefined;
  const analysis = analysisOf(model);
  return placement.lefts[scoreStepOf(analysis, analysis.events.length)];
}

/** The number of the passage's last measure. */
function lastMeasureOf(model: Model): number {
  const analysis = analysisOf(model);
  return measureOf(analysis, analysis.length - TOLERANCE);
}
