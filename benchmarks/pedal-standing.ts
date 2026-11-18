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
 * Named: live pedal tones on the pedal's pitch class sound over more than half of the music the pedal decorates;
 * partly: they sound within the pedal, but over half of that music or less; held only: no pedal tone, but a harmony held there, shown,
 * whose root is the pedal's pitch class; set aside: a pedal tone there that is unlikely or closed; never named: neither.
 */
export type PedalStanding =
  | "Named"
  | "Partly"
  | "HeldOnly"
  | "SetAside"
  | "NeverNamed";

/** A stretch of the music, from its start to its end in whole notes. */
export type Stretch = readonly [number, number];

/** A snapshot, with whether the screen draws a hypothesis there where that is known; otherwise every live hypothesis counts as drawn. */
type Reading = Pick<Snapshot, "hypotheses" | "likelihoods"> &
  Readonly<{ shows?: (id: string) => boolean }>;

/** A share the pedal tones must pass: more of the music the pedal decorates than not. */
const SHARE_NAMED = 1 / 2;

/**
 * Where the engine leaves the pedal. A pedal tone is named only where the chord above does not hold it (Kostka, Payne & Almén, p. 210),
 * and a pedal begins and ends as a member of the tonic or dominant chord (Burstein & Straus, p. 286), so the pedal tones are measured against
 * `decorated`, the stretches where the expert's own chords leave the pedal's pitch class out, or the whole pedal where there are none.
 */
export function pedalStandingOf(
  pedal: MarkedPedal,
  reading: Reading,
  onsets: readonly number[],
  decorated: readonly Stretch[] = [],
): PedalStanding {
  const isWithin = withinTestOf(pedal, onsets);
  const tones = pedalTonesOf(reading).filter(
    (each) => isWithin(each) && each.beforeMidi % 12 === pedal.pitchClass,
  );
  const live = tones.filter(isLive);
  if (live.length > 0) {
    const target =
      decorated.length > 0 ? decorated : [[pedal.start, pedal.end] as const];
    const covered = coveredLength(
      live.map((each) => stretchOf(each, onsets)),
      target,
    );
    return covered > lengthOf(target) * SHARE_NAMED + 1e-6 ? "Named" : "Partly";
  }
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

/** The stretch a hypothesis spans, from its first event's onset to the onset of the event its span ends at, or past the last event. */
function stretchOf(hypothesis: Hypothesis, onsets: readonly number[]): Stretch {
  const start = onsets[hypothesis.start] ?? 0;
  const end =
    hypothesis.end === undefined
      ? Number.POSITIVE_INFINITY
      : (onsets[hypothesis.end] ?? Number.POSITIVE_INFINITY);
  return [start, end];
}

/** How much of the target stretches the stretches cover together, each part counted once. */
function coveredLength(
  stretches: readonly Stretch[],
  targets: readonly Stretch[],
): number {
  const sorted = [...stretches].sort((one, other) => one[0] - other[0]);
  const merged: [number, number][] = [];
  for (const [start, end] of sorted) {
    const last = merged.at(-1);
    if (last !== undefined && start <= last[1])
      last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return targets.reduce(
    (sum, [from, to]) =>
      sum +
      merged.reduce(
        (part, [start, end]) =>
          part + Math.max(0, Math.min(end, to) - Math.max(start, from)),
        0,
      ),
    0,
  );
}

const lengthOf = (stretches: readonly Stretch[]) =>
  stretches.reduce((sum, [from, to]) => sum + (to - from), 0);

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
