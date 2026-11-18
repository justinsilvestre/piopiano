/**
 * What the engine does with the experts' pedal points in a piece: at each of them, whether the other expert marks a pedal on the same pitch class over part of the same music,
 * and what the engine names there at the time (a measure after the pedal ends) and in hindsight (after the whole piece),
 * and where it names pedal tones that no expert marks.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import type { MarkedPedal } from "./pedal-references.ts";
import {
  falsePedalsOf,
  type PedalStanding,
  pedalStandingOf,
} from "./pedal-standing.ts";
import type { MeasureSpan } from "./place-labels.ts";
import { placeOf } from "./time-place.ts";

/** Whether the other expert marks a pedal on the same pitch class over part of the same music, marks none there, or there is no other expert. */
export type PedalAgreement = "Both" | "OneExpert" | "OnlyExpert";

export type PedalResult = Readonly<{
  expert: string;
  agreement: PedalAgreement;
  where: string;
  atTheTime: PedalStanding;
  hindsight: PedalStanding;
}>;

export type PedalFigures = Readonly<{
  minutes: number;
  references: readonly PedalResult[];
  falseInHindsight: readonly string[];
}>;

type Reading = Pick<Snapshot, "hypotheses" | "likelihoods"> &
  Readonly<{ shows?: (id: string) => boolean }>;
type Expert = Readonly<{ name: string; pedals: readonly MarkedPedal[] }>;
type Score = Readonly<{
  spans: ReadonlyMap<number, MeasureSpan>;
  beatLengthAt: (measure: number) => number;
}>;

const NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];

/** Each expert's pedals, a pedal both experts mark counted once, under the first expert. */
export function pedalFiguresOf(
  experts: readonly Expert[],
  snapshots: readonly Reading[],
  passage: Readonly<{ onsets: readonly number[]; minutes: number }>,
  score: Score,
): PedalFigures {
  const last = snapshots.at(-1);
  const where = (onset: number, measure: number) =>
    placeOf(onset, score.spans, score.beatLengthAt(measure));
  const standingIn = (reading: Reading | undefined, pedal: MarkedPedal) =>
    reading === undefined
      ? "NeverNamed"
      : pedalStandingOf(pedal, reading, passage.onsets);
  const references = experts.flatMap((expert, index) => {
    const other = experts[index === 0 ? 1 : 0];
    return expert.pedals.flatMap((pedal) => {
      const agreement = agreementOf(pedal, other);
      if (index > 0 && agreement === "Both") return [];
      const atTheTime =
        snapshots[eventAMeasureAfter(pedal, passage.onsets, score)];
      return [
        {
          expert: expert.name,
          agreement,
          where: `${where(pedal.start, pedal.measure)} on ${NAMES[pedal.pitchClass]}`,
          atTheTime: standingIn(atTheTime, pedal),
          hindsight: standingIn(last, pedal),
        },
      ];
    });
  });
  const all = experts.flatMap((each) => each.pedals);
  return {
    minutes: passage.minutes,
    references,
    falseInHindsight:
      last === undefined
        ? []
        : falsePedalsOf(all, last, passage.onsets).map((onset) =>
            placeOf(
              onset,
              score.spans,
              score.beatLengthAt(measureAt(onset, score)),
            ),
          ),
  };
}

function agreementOf(
  pedal: MarkedPedal,
  other: Expert | undefined,
): PedalAgreement {
  if (other === undefined) return "OnlyExpert";
  return other.pedals.some(
    (each) =>
      each.pitchClass === pedal.pitchClass &&
      each.start < pedal.end - 1e-6 &&
      pedal.start < each.end - 1e-6,
  )
    ? "Both"
    : "OneExpert";
}

/** The last event before a measure, the one where the pedal ends, has passed since it ended. */
function eventAMeasureAfter(
  pedal: MarkedPedal,
  onsets: readonly number[],
  score: Score,
): number {
  const ending = score.spans.get(measureAt(pedal.end - 1e-6, score));
  const until = pedal.end + (ending?.length ?? 0);
  return Math.max(0, onsets.filter((each) => each < until - 1e-6).length - 1);
}

/** The number of the measure that holds the time, or the first measure's. */
function measureAt(onset: number, score: Score): number {
  const found = [...score.spans].find(
    ([, span]) =>
      span.start <= onset + 1e-6 && onset < span.start + span.length - 1e-6,
  );
  return found?.[0] ?? [...score.spans.keys()][0] ?? 0;
}
