/** What the analysis page says about a passage analysed on the device: how far the work has come, and what it is waiting for. */
import {
  isEndOf,
  noteEventCountOf,
} from "#state/harmonicAnalysis/analysisEnd.ts";
import { label, measureOf } from "#state/harmonicAnalysis/position.ts";
import {
  analysisOf,
  type Model,
  type Placement,
  type Prepared,
} from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import { scoreStepOf } from "#state/page/harmonicAnalysis/scoreSteps.ts";

const TOLERANCE = 1 / 1024;

/** How far the analysis has come, while the music after it is still being worked out. */
export function progressLine(model: Model): string | undefined {
  if (model.prepared?.kind !== "Analysing") return undefined;
  const analysis = analysisOf(model);
  const latest = analysis.events.at(-1);
  if (latest === undefined) return undefined;
  return `Worked out up to measure ${measureOf(analysis, latest.onset)} of ${lastMeasureOf(model)}.`;
}

/** How many notes and chords the passage has, including those not worked out yet. */
export function eventCount(model: Model): number {
  return model.prepared?.kind === "Analysing"
    ? model.prepared.events
    : noteEventCountOf(analysisOf(model));
}

/** Where the cursor stands, as the page says it: the note's measure and beat and its place among the notes, or the end of the music. */
export function cursorPlaceOf(
  model: Model,
): Readonly<{ place: string; count: string }> {
  const analysis = analysisOf(model);
  const { eventIndex } = model;
  if (isEndOf(analysis, eventIndex))
    return { place: "End", count: "After the last note" };
  return {
    place: label(analysis, analysis.events[eventIndex]?.onset ?? 0),
    count: `Note ${eventIndex + 1} of ${eventCount(model)}`,
  };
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
