/**
 * A held harmony is one harmony heard beneath several chords, the chords between decorating it, as C under C, F/C and C.
 * It is a broader view of those chords, not a rival of them, so the page draws it on the numerals row as a bracket right under their numerals.
 */
import {
  type Analysis,
  dependentIdsAt,
  groundIdsAt,
  type Hypothesis,
  hypothesisOf,
  type Layer,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefIn,
  beliefsAt,
} from "#state/harmonicAnalysis/belief.ts";
import {
  cadentialSixFour,
  heldHarmony,
} from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import type { Shown } from "#state/page/harmonicAnalysis/barsShown.ts";

export function isHeldHarmony(hypothesis: Hypothesis): boolean {
  return hypothesis.pattern?.id === heldHarmony.id;
}

/** The row a reading is drawn on: that of its own layer, except a held harmony, which is named by Roman numeral and drawn on the numerals row. */
export function laneOf(hypothesis: Hypothesis): Layer {
  return isHeldHarmony(hypothesis) ? "Function" : hypothesis.layer;
}

/**
 * Finds the chords a held harmony takes in, in the order heard, among the chords of the way of hearing given by its members, or among all chords where none is given:
 * every chord from where the harmony begins up to where it ends, and the chord it ends on where that chord is the harmony itself again.
 * A held harmony ends where its harmony returns for the last time, or where the dominant arrives; a cadential six-four is the start of the dominant (Kostka, Payne & Almén, p. 135), so it is not taken in.
 */
export function chordsTakenInFinder(
  analysis: Analysis,
  eventIndex: number,
  memberIds: ReadonlySet<string> | undefined,
): (held: Belief) => readonly Belief[] {
  const chords = beliefsAt(analysis, eventIndex).filter(
    ({ hypothesis }) =>
      hypothesis.layer === "Harmony" &&
      !isHeldHarmony(hypothesis) &&
      hypothesis.offeredBehind === undefined &&
      (memberIds?.has(hypothesis.id) ?? true),
  );
  const isReturn = returnFinder(analysis, eventIndex);
  return (held) => {
    const end = held.span.end ?? Number.POSITIVE_INFINITY;
    return chords
      .filter(
        (chord) =>
          (chord.span.start >= held.span.start && chord.span.start < end) ||
          (chord.span.start === end && isReturn(held, chord)),
      )
      .sort((one, other) => one.span.start - other.span.start);
  };
}

/**
 * Whether a held harmony ends on its harmony heard again, as the analysis stands at its latest event, rather than on the dominant's arrival:
 * whether the chord it ends at, the last chord it rests on, is the harmony again (see `returnFinder`).
 */
export function endsOnItsHarmony(
  analysis: Analysis,
  held: Hypothesis,
): boolean {
  const latest = analysis.events.length - 1;
  const last = groundIdsAt(analysis, latest, held.id)
    .filter((id) => hypothesisOf(analysis, id)?.layer === "Harmony")
    .at(-1);
  const heldBelief = beliefIn(analysis, held.id, latest);
  const chord = beliefIn(analysis, last ?? "", latest);
  return (
    heldBelief !== undefined &&
    chord !== undefined &&
    returnFinder(analysis, latest)(heldBelief, chord)
  );
}

/** Finds whether a chord is the held harmony heard again:the same root and triad as the chord it begins with, and not a cadential six-four in its key. */
function returnFinder(
  analysis: Analysis,
  eventIndex: number,
): (held: Belief, chord: Belief) => boolean {
  const readingsOf = (id: string) =>
    dependentIdsAt(analysis, eventIndex, id).flatMap(
      (each) => beliefIn(analysis, each, eventIndex) ?? [],
    );
  const isCadentialSixFour = (chordId: string, key: string) =>
    readingsOf(chordId).some(
      (numeral) =>
        keyOf(numeral.hypothesis.label) === key &&
        readingsOf(numeral.hypothesis.id).some(
          (reading) =>
            reading.standing === "Live" &&
            reading.hypothesis.pattern?.id === cadentialSixFour.id,
        ),
    );
  return (held, chord) => {
    const first = groundIdsAt(analysis, eventIndex, held.hypothesis.id)
      .map((id) => hypothesisOf(analysis, id))
      .find((ground) => ground?.layer === "Harmony");
    return (
      first !== undefined &&
      harmonyOf(first.label) === harmonyOf(chord.hypothesis.label) &&
      !isCadentialSixFour(chord.hypothesis.id, keyOf(held.hypothesis.label))
    );
  };
}

/**
 * The harmony a chord symbol names, as the name of its triad: "C major" for "C", "C/E" or "C7", and "A minor" for "Am" or "Am7".
 * Symbols for other triads are named by their root and the rest of the symbol before any bass.
 */
export function harmonyOf(symbol: string): string {
  const [, root = "", rest = ""] = /^([A-G][♯♭𝄪𝄫]*)([^/]*)/u.exec(symbol) ?? [];
  if (/^m(?!aj)/.test(rest)) return `${root} minor`;
  return /^(maj|7|$)/.test(rest) ? `${root} major` : `${root}${rest}`;
}

/** The key a Roman numeral or a reading named by one begins with, as "C" in "C: I held". */
function keyOf(label: string): string {
  return label.split(": ")[0] ?? "";
}

/** The bars shown, with each held harmony drawn as a bracket that takes in the numerals of the way of hearing followed over the chords it takes in. */
export function withHeldHarmoniesTakingIn(
  analysis: Analysis,
  eventIndex: number,
  memberIds: ReadonlySet<string> | undefined,
  shown: readonly Shown[],
): readonly Shown[] {
  if (!shown.some(({ belief }) => isHeldHarmony(belief.hypothesis)))
    return shown;
  const chordsTakenIn = chordsTakenInFinder(analysis, eventIndex, memberIds);
  const chordOf = ({ belief: { hypothesis } }: Shown) => {
    if (
      hypothesis.layer !== "Function" ||
      !(memberIds?.has(hypothesis.id) ?? true)
    )
      return undefined;
    const chords = groundIdsAt(analysis, eventIndex, hypothesis.id).filter(
      (id) => hypothesisOf(analysis, id)?.layer === "Harmony",
    );
    return chords.length === 1 ? chords[0] : undefined;
  };
  const numeralsOf = new Map<string, string[]>();
  for (const each of shown) {
    const chord = chordOf(each);
    if (chord !== undefined)
      numeralsOf.set(chord, [
        ...(numeralsOf.get(chord) ?? []),
        each.belief.hypothesis.id,
      ]);
  }
  return shown.map((each) => {
    if (!isHeldHarmony(each.belief.hypothesis)) return each;
    const takesIn = chordsTakenIn(each.belief).flatMap(
      ({ hypothesis }) => numeralsOf.get(hypothesis.id) ?? [],
    );
    return { ...each, takesIn };
  });
}
