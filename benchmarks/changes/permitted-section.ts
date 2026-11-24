/** Writes, as Markdown, where each loss permitted earlier stands in a run: offered again, preferred or not, or still lost. */
import type { Parting } from "../readings/agreed-partings.ts";
import type { SummaryPiece } from "../runs/summary-piece.ts";
import { type PermittedLoss, partingInRun } from "./permitted-losses.ts";

const STANDINGS = {
  Preferred: "offered again, and preferred",
  NotPreferred: "offered again, not preferred",
  Dropped: "still lost (offered at the time, set aside in hindsight)",
  NeverOffered: "still lost (never offered)",
} as const satisfies Record<Parting, string>;

export function permittedSection(
  permitted: readonly PermittedLoss[],
  pieces: readonly SummaryPiece[],
): string {
  const lines = permitted.map((loss) => {
    const parting = partingInRun(loss, pieces);
    const standing =
      parting === undefined
        ? "the run does not say (no such piece or place)"
        : STANDINGS[parting];
    const note = loss.note === "" ? "" : ` ${loss.note}`;
    return `- **${loss.piece}**, ${loss.layer.toLowerCase()}, ${loss.where}, ${loss.reading} (lost in ${loss.lostIn || "?"}, ${loss.answerable.toLowerCase()} answerable): ${standing}.${note}`;
  });
  return [
    "## Permitted losses",
    lines.length === 0 ? "The list is empty." : lines.join("\n"),
  ].join("\n\n");
}
