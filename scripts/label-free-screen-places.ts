/**
 * The places of the screen's faults, worst first, so that a report can list the few to look at on the screen:
 * the cursor's place, by measure and beat, at which the fault shows.
 */
import type { ScreenFigures } from "./label-free-screen.ts";

/** A place to put the cursor at, and how bad the fault there is: for the rows' contradictions the time it lasts, in whole notes. */
export type ScreenPlace = Readonly<{ place: string; size: number }>;

export type ScreenPlaces = Readonly<{
  hidings: readonly ScreenPlace[];
  rowMoves: readonly ScreenPlace[];
  bassDisagreements: readonly ScreenPlace[];
  keyDisagreements: readonly ScreenPlace[];
}>;

/** The most places kept for each check. */
const KEPT = 10;

/**
 * The places of each check, the worst first.
 * A bar drawn for long that is hidden for one event and shown again is the worst hiding, and one hidden for good is no fault.
 * A move of more rows is worse than a move of fewer. A contradiction that lasts longer is worse than a briefer one.
 */
export function screenPlacesOf(
  figures: ScreenFigures,
  placeOfEvent: (event: number) => string,
): ScreenPlaces {
  const worst = (places: readonly (ScreenPlace | undefined)[]) =>
    places
      .flatMap((each) => (each === undefined ? [] : [each]))
      .sort((one, other) => other.size - one.size)
      .slice(0, KEPT);
  const ofRuns = (runs: ScreenFigures["bassDisagreements"]) =>
    worst(
      runs.map((run) => ({ place: placeOfEvent(run.start), size: run.time })),
    );
  return {
    hidings: worst(
      figures.hidings
        .filter((each) => each.isShownLater)
        .map((each) => ({
          place: placeOfEvent(each.event),
          size: each.isShownNext ? 1000 + each.drawnFor : each.drawnFor,
        })),
    ),
    rowMoves: worst(
      figures.rowMoves.map((each) => ({
        place: placeOfEvent(each.event),
        size: each.rows,
      })),
    ),
    bassDisagreements: ofRuns(figures.bassDisagreements),
    keyDisagreements: ofRuns(figures.keyDisagreements),
  };
}
