/**
 * What the engine does with the pedal points experts mark: a single tone held while the chords around it change,
 * itself decorated by the chords above it (Burstein & Straus, p. 286; Kostka, Payne & Almén, p. 210, who allow it to be struck again).
 * The engine names a pedal point as a pedal tone under each chord it does not belong to, and may hear a harmony held over the pedal,
 * its root on the pedal tone, as a pedal embellishes the tonic or the dominant heard where it begins and ends (Burstein & Straus, p. 286).
 * A hypothesis counts where the analysis screen draws it (see `screen-shown.ts`): a pedal tone wherever it is live, and a held harmony,
 * in the row of chords, only over a bass the interpretation the screen follows takes.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import { ofKind } from "./hypothesis-index.ts";
import type { MarkedPedal } from "./pedal-references.ts";

/**
 * Named: a pedal tone on the pedal's pitch class within its span; held only: no pedal tone, but a harmony held there, shown, whose root is the pedal's pitch class;
 * set aside: a pedal tone there that is unlikely or closed; never named: neither.
 */
export type PedalStanding = "Named" | "HeldOnly" | "SetAside" | "NeverNamed";

/** A snapshot, with whether the screen draws a hypothesis there where that is known; otherwise every live hypothesis counts as drawn. */
type Reading = Pick<Snapshot, "hypotheses" | "likelihoods"> &
  Readonly<{ shows?: (id: string) => boolean }>;

export function pedalStandingOf(
  pedal: MarkedPedal,
  reading: Reading,
  onsets: readonly number[],
): PedalStanding {
  const isWithin = withinTestOf(pedal, onsets);
  const tones = pedalTonesOf(reading).filter(
    (each) => isWithin(each) && each.beforeMidi % 12 === pedal.pitchClass,
  );
  if (tones.some(isLive)) return "Named";
  const isHeld = ofKind(reading.hypotheses, "HeldChord").some(
    (each) =>
      each.kind === "HeldChord" &&
      isLive(each) &&
      isWithin(each) &&
      pitchClassOf(each.chord.root) === pedal.pitchClass &&
      (reading.shows?.(each.id) ?? true),
  );
  if (isHeld) return "HeldOnly";
  return tones.length > 0 ? "SetAside" : "NeverNamed";
}

/** Where the live pedal tones begin, in whole notes, whose span meets no expert's pedal on the same pitch class. */
export function falsePedalsOf(
  pedals: readonly MarkedPedal[],
  reading: Reading,
  onsets: readonly number[],
): readonly number[] {
  const starts = pedalTonesOf(reading)
    .filter(isLive)
    .filter(
      (tone) =>
        !pedals.some(
          (pedal) =>
            tone.beforeMidi % 12 === pedal.pitchClass &&
            withinTestOf(pedal, onsets)(tone),
        ),
    )
    .flatMap((each) => onsets[each.start] ?? []);
  return [...new Set(starts)].sort((one, other) => one - other);
}

const pedalTonesOf = (reading: Reading) =>
  ofKind(reading.hypotheses, "Embellishment").flatMap((each) =>
    each.kind === "Embellishment" && each.role === "Pedal" ? [each] : [],
  );

/** Whether a hypothesis's span meets the events that sound within the pedal. */
function withinTestOf(pedal: MarkedPedal, onsets: readonly number[]) {
  const first = onsets.findIndex((each) => each >= pedal.start - 1e-6);
  const last = onsets.filter((each) => each < pedal.end - 1e-6).length - 1;
  return (hypothesis: Hypothesis) =>
    first >= 0 &&
    last >= first &&
    hypothesis.start <= last &&
    (hypothesis.end === undefined || hypothesis.end > first);
}
