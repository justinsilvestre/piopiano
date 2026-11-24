/**
 * What the engine does with the pedal points experts mark: a single tone held while the chords around it change,
 * itself decorated by the chords above it (Burstein & Straus, p. 286; Kostka, Payne & Almén, p. 210, who allow it to be struck again).
 * The engine names a pedal point as one reading of the bass over the whole pedal, and may hear a harmony held over the pedal,
 * its root on the pedal tone, as a pedal embellishes the tonic or the dominant heard where it begins and ends (Burstein & Straus, p. 286).
 * Each is scored as an engine hypothesis: offered while it is live, and a held harmony preferred where the engine's likeliest way of hearing takes it.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  likeliestWayOfHearing,
  takes,
} from "#state/harmonicAnalysis/engine/ranking/wayOfHearing.ts";
import { ofKind, spanEndOf } from "../readings/hypothesis-index.ts";
import type { MarkedPedal } from "../references/pedal-references.ts";

/**
 * Named: live pedals on the pedal's pitch class sound over more than half of the music the pedal decorates;
 * partly: they sound within the pedal, but over half of that music or less; held, preferred or offered: no pedal, but a live harmony held there
 * whose root is the pedal's pitch class, which the likeliest way of hearing takes or does not; set aside: a pedal there that is unlikely or closed;
 * never named: none of these.
 */
export type PedalStanding =
  | "Named"
  | "Partly"
  | "HeldPreferred"
  | "HeldOffered"
  | "SetAside"
  | "NeverNamed";

/** A stretch of the music, from its start to its end in whole notes. */
export type Stretch = readonly [number, number];

type Reading = Pick<Snapshot, "hypotheses" | "likelihoods" | "rankings">;

/** A share the pedals must pass: more of the music the pedal decorates than not. */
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
  const isWithin = withinTestOf(pedal, onsets, reading.hypotheses);
  const tones = pedalsOf(reading).filter(
    (each) => isWithin(each) && each.pitchClass === pedal.pitchClass,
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
  const way = likeliestWayOfHearing(reading.rankings);
  const held = ofKind(reading.hypotheses, "HeldChord").filter(
    (each) =>
      each.kind === "HeldChord" &&
      isLive(each) &&
      isWithin(each) &&
      pitchClassOf(each.chord.root) === pedal.pitchClass,
  );
  if (held.some((each) => takes(way, reading.hypotheses, each.id)))
    return "HeldPreferred";
  if (held.length > 0) return "HeldOffered";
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

/** Where the live pedals begin, in whole notes, whose span meets no expert's pedal on the same pitch class. */
export function falsePedalsOf(
  pedals: readonly MarkedPedal[],
  reading: Reading,
  onsets: readonly number[],
): readonly number[] {
  const starts = pedalsOf(reading)
    .filter(isLive)
    .filter(
      (named) =>
        !pedals.some(
          (pedal) =>
            named.pitchClass === pedal.pitchClass &&
            withinTestOf(pedal, onsets, reading.hypotheses)(named),
        ),
    )
    .flatMap((each) => onsets[each.start] ?? []);
  return [...new Set(starts)].sort((one, other) => one - other);
}

const pedalsOf = (reading: Reading) =>
  ofKind(reading.hypotheses, "Pedal").flatMap((each) =>
    each.kind === "Pedal" ? [each] : [],
  );

/** Whether a hypothesis of the reading has a span that meets the events that sound within the pedal. */
function withinTestOf(
  pedal: MarkedPedal,
  onsets: readonly number[],
  hypotheses: Reading["hypotheses"],
) {
  const first = onsets.findIndex((each) => each >= pedal.start - 1e-6);
  const last = onsets.filter((each) => each < pedal.end - 1e-6).length - 1;
  return (hypothesis: Hypothesis) => {
    const end = spanEndOf(hypotheses, hypothesis);
    return (
      first >= 0 &&
      last >= first &&
      hypothesis.start <= last &&
      (end === undefined || end > first)
    );
  };
}
