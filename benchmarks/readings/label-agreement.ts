/** Compares each expert label with what the likeliest way of hearing takes over the label's time. */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { likeliestWayOfHearing } from "#state/harmonicAnalysis/engine/ranking/wayOfHearing.ts";
import type { PlacedLabel } from "../references/place-labels.ts";
import { type Heard, heardAt } from "./heard-at.ts";
import { type TimeAgreement, timeAgreementOf } from "./time-agreement.ts";

/** One label, the event it is matched with, what the likeliest way of hearing takes there, and how much of the label's time it agrees with the expert. */
export type LabelAgreement = Readonly<{
  label: PlacedLabel;
  event: number | undefined;
  heard: Heard;
  overTime: TimeAgreement;
}>;

export type Reading = Pick<Snapshot, "hypotheses" | "rankings">;

/**
 * Each label compared with the reading at the event at or first after its onset, given each event's onset.
 * Where no event begins before the label ends, the label is matched with the event sounding at its onset.
 */
export function labelAgreementsOf(
  labels: readonly PlacedLabel[],
  reading: Reading,
  eventOnsets: readonly number[],
): readonly LabelAgreement[] {
  const way = likeliestWayOfHearing(reading.rankings);
  const heardByEvent = eventOnsets.map((_, event) =>
    heardAt(reading.hypotheses, way, event),
  );
  return labels.map((label) => {
    const event = eventOf(label, eventOnsets);
    return {
      label,
      event,
      heard: heardAt(reading.hypotheses, way, event),
      overTime: timeAgreementOf(label, heardByEvent, eventOnsets),
    };
  });
}

/** The event at or first after the label's onset, or, where none begins before the label ends, the event sounding at its onset. */
export function eventOf(
  label: PlacedLabel,
  eventOnsets: readonly number[],
): number | undefined {
  const tolerance = 1e-6;
  const after = eventOnsets.findIndex(
    (onset) => onset >= label.onset - tolerance,
  );
  if (after >= 0 && (eventOnsets[after] ?? 0) < label.end - tolerance)
    return after;
  const before = eventOnsets.filter(
    (onset) => onset < label.onset - tolerance,
  ).length;
  return before > 0 ? before - 1 : undefined;
}
