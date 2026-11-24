/** Writes changed places as Markdown list items: where, how long, the experts' reading, what each run heard, and where the change arose. */
import type { Grounds } from "./loss-grounds.ts";
import type { PlaceChange } from "./place-changes.ts";
import { CHANGE_WORDS } from "./reading-change.ts";

export function placeLine(place: PlaceChange, grounds: Grounds): string {
  const length =
    place.length === undefined
      ? ""
      : `, ${Number(place.length.toFixed(4))} whole notes`;
  const unmet =
    place.unmet.length === 0 ? "" : ` Unmet after: ${place.unmet.join(" ")}`;
  return `- **${place.piece}**, ${place.layer.toLowerCase()}, ${place.where}${length}: the experts' ${place.reading}. Before: ${place.heard[0]}; after: ${place.heard[1]}.${unmet} ${groundsWords(grounds)}`;
}

export function groundsWords(grounds: Grounds): string {
  switch (grounds.kind) {
    case "Worse":
      return `Grounds: a reading it rests on was lost or weakened there too (${changesWords(grounds.changes)}).`;
    case "Better":
      return `Grounds: a reading it rests on was gained or strengthened there (${changesWords(grounds.changes)}).`;
    case "Unchanged":
      return grounds.changes.length === 0
        ? "Grounds: unchanged."
        : `Grounds: unchanged in hindsight (at the time only: ${changesWords(grounds.changes)}).`;
    case "Nothing":
      return "Grounds: its layer rests on no layer the benchmark measures.";
    case "Unknown":
      return `Grounds: cannot say, since ${grounds.why}.`;
  }
}

const changesWords = (changes: readonly PlaceChange[]) =>
  changes
    .map(
      (each) =>
        `${each.layer.toLowerCase()} ${each.where} ${each.named}, ${CHANGE_WORDS[each.change].toLowerCase()}`,
    )
    .join("; ");
