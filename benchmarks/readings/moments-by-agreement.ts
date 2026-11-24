/**
 * The readings the engine offers per moment over the time two experts agree and over the time they differ, for keys and for chords,
 * at the time, from the snapshot at the last event of each stretch, and in hindsight, from the last snapshot.
 * With one expert, all of the expert's time counts as agreeing.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import type { ComparedSpan } from "../analysts/analyst-comparison.ts";
import type { PlacedLabel } from "../references/place-labels.ts";
import {
  type MomentTally,
  momentTallyOf,
  NO_MOMENTS,
  summedMoments,
} from "./moment-readings.ts";
import { stretchesOf } from "./time-agreement.ts";

/** A stretch, whether the experts agree on its key, and whether they agree on its chord, if they name one. */
export type AgreementPlace = Readonly<{
  onset: number;
  end: number;
  key: Agreement;
  chord: Agreement | undefined;
}>;

type Agreement = "Agree" | "Differ";

type Category = "keysAgree" | "keysDiffer" | "chordsAgree" | "chordsDiffer";

export type MomentsByAgreement = Readonly<Record<Category, MomentTally>>;

export type MomentFigures = Readonly<{
  atTheTime: MomentsByAgreement;
  hindsight: MomentsByAgreement;
}>;

const NOTHING: MomentsByAgreement = {
  keysAgree: NO_MOMENTS,
  keysDiffer: NO_MOMENTS,
  chordsAgree: NO_MOMENTS,
  chordsDiffer: NO_MOMENTS,
};

/** A cadential six-four written as I by one expert and as V by the other counts as the same chord. */
export function placesOfSpans(
  spans: readonly ComparedSpan[],
): readonly AgreementPlace[] {
  return spans.map((span) => ({
    onset: span.start,
    end: span.end,
    key: span.key ? "Agree" : "Differ",
    chord:
      span.chord || span.disagreement === "CadentialSixFour"
        ? "Agree"
        : "Differ",
  }));
}

export function placesOfLabels(
  labels: readonly PlacedLabel[],
): readonly AgreementPlace[] {
  return labels.map((label) => ({
    onset: label.onset,
    end: label.end,
    key: "Agree",
    chord: label.chord === undefined ? undefined : "Agree",
  }));
}

export function momentFiguresOf(
  places: readonly AgreementPlace[],
  snapshots: readonly Pick<Snapshot, "heard" | "hypotheses" | "rankings">[],
  eventOnsets: readonly number[],
): MomentFigures {
  let atTheTime = NOTHING;
  let hindsight = NOTHING;
  for (const place of places) {
    const events = stretchesOf(place, eventOnsets);
    const then = momentTallyOf(events, snapshots[events.at(-1)?.event ?? -1]);
    const now = momentTallyOf(events, snapshots.at(-1));
    atTheTime = addedAt(atTheTime, place, then);
    hindsight = addedAt(hindsight, place, now);
  }
  return { atTheTime, hindsight };
}

function addedAt(
  sums: MomentsByAgreement,
  place: AgreementPlace,
  tally: MomentTally,
): MomentsByAgreement {
  const keys = place.key === "Agree" ? "keysAgree" : "keysDiffer";
  const chords =
    place.chord === undefined
      ? undefined
      : place.chord === "Agree"
        ? "chordsAgree"
        : "chordsDiffer";
  const withKeys = { ...sums, [keys]: summedMoments([sums[keys], tally]) };
  return chords === undefined
    ? withKeys
    : { ...withKeys, [chords]: summedMoments([sums[chords], tally]) };
}

export function summedMomentFigures(
  all: readonly MomentFigures[],
): MomentFigures {
  const sum = (moment: keyof MomentFigures, category: Category) =>
    summedMoments(all.map((each) => each[moment][category]));
  const at = (moment: keyof MomentFigures): MomentsByAgreement => ({
    keysAgree: sum(moment, "keysAgree"),
    keysDiffer: sum(moment, "keysDiffer"),
    chordsAgree: sum(moment, "chordsAgree"),
    chordsDiffer: sum(moment, "chordsDiffer"),
  });
  return { atTheTime: at("atTheTime"), hindsight: at("hindsight") };
}
