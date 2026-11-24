/**
 * Losses of the experts' readings accepted earlier, kept by hand as a JSON list, and where each stands in a later run.
 * Each entry names the piece, the layer, the place as the per-piece reports write it, the reading (a cadence by its kind),
 * the commit that lost it, the layer held answerable, and a note.
 */
import type { Parting } from "../readings/agreed-partings.ts";
import { timeInTable } from "../references/measure-table.ts";
import type { SummaryPiece } from "../runs/summary-piece.ts";
import type { MeasuredLayer } from "./layer-grounds.ts";
import type { PlaceChange } from "./place-changes.ts";
import { cadencePartingOf } from "./reading-change.ts";

export type PermittedLoss = Readonly<{
  piece: string;
  layer: MeasuredLayer;
  where: string;
  reading: string;
  lostIn: string;
  answerable: MeasuredLayer;
  note: string;
}>;

/** How the engine parts from the permitted loss's reading in the run, or undefined where the run does not say. */
export function partingInRun(
  loss: PermittedLoss,
  pieces: readonly SummaryPiece[],
): Parting | undefined {
  const piece = pieces.find((each) => each.name === loss.piece);
  if (piece === undefined) return undefined;
  if (loss.layer === "Cadence") {
    const found = piece.cadences.references.find(
      (each) => each.kind === loss.reading && each.where === loss.where,
    );
    return found && cadencePartingOf(found.atTheTime, found.hindsight);
  }
  const time =
    piece.measures === undefined
      ? piece.partingPlaces.find((each) => each.where === loss.where)?.onset
      : timeInTable(piece.measures, loss.where);
  if (time === undefined) return undefined;
  const part = piece.partingPlaces
    .flatMap((place) => place.parts)
    .find(
      (each) =>
        each.layer === loss.layer &&
        each.reading === loss.reading &&
        each.onset <= time + TOLERANCE &&
        time < each.end - TOLERANCE,
    );
  return part?.parting ?? "Preferred";
}

/** A new loss as an entry of the list, held answerable in its own layer, with the commit and note to fill in. */
export const permittedLossOf = (
  place: PlaceChange,
  lostIn: string,
): PermittedLoss => ({
  piece: place.piece,
  layer: place.layer,
  where: place.where,
  reading: place.named,
  lostIn,
  answerable: place.layer,
  note: "",
});

const TOLERANCE = 1e-6;
