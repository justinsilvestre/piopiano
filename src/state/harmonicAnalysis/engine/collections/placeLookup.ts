/**
 * Lookups by place for builders that read hypotheses around another one, such as the chord that ends where a chord begins.
 * They find settled hypotheses as well as listed ones, in the order the hypotheses were first set.
 */
import {
  type Hypothesis,
  isLive,
  type NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  dependentsOf,
  inFirstSetOrder,
  meeting,
  meetingInAnyOrder,
  ofKinds,
  Revision,
} from "#state/harmonicAnalysis/engine/revision.ts";
import { chordId } from "#state/harmonicAnalysis/patterns/chord.ts";
import { keyId } from "#state/harmonicAnalysis/patterns/key.ts";

type OfKind<Kind extends Hypothesis["kind"]> = Extract<
  Hypothesis,
  { kind: Kind }
>;

/** Finds the live hypotheses of the kind, settled or not, that begin at an event. */
export function startingAtFinder<Kind extends Hypothesis["kind"]>(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  kind: Kind,
): (event: number) => readonly OfKind<Kind>[] {
  return finderAt(hypotheses, kind, (each) => each.start);
}

/** Finds the live hypotheses of the kind, settled or not, that end at an event. */
export function endingAtFinder<Kind extends Hypothesis["kind"]>(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  kind: Kind,
): (event: number) => readonly OfKind<Kind>[] {
  return finderAt(hypotheses, kind, (each) => each.end);
}

/** Finds the live hypotheses of the kind at an event: the listed ones grouped once by their place, and the settled ones looked up by it. */
function finderAt<Kind extends Hypothesis["kind"]>(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  kind: Kind,
  placeOf: (hypothesis: Hypothesis) => number | undefined,
): (event: number) => readonly OfKind<Kind>[] {
  const isWanted = (each: Hypothesis): each is OfKind<Kind> =>
    each.kind === kind && isLive(each);
  const listed = new Map<number, OfKind<Kind>[]>();
  for (const each of ofKinds(hypotheses, [kind])) {
    const place = placeOf(each);
    if (place === undefined || !isWanted(each)) continue;
    const group = listed.get(place);
    if (group === undefined) listed.set(place, [each]);
    else group.push(each);
  }
  const known = new Map<number, readonly OfKind<Kind>[]>();
  return (event) => {
    const found = known.get(event);
    if (found !== undefined) return found;
    const own = listed.get(event) ?? [];
    const settled =
      hypotheses instanceof Revision
        ? hypotheses
            .settledMeeting(kind, event, event)
            .filter(
              (each): each is OfKind<Kind> =>
                isWanted(each) && placeOf(each) === event,
            )
        : [];
    const all =
      settled.length === 0
        ? own
        : inFirstSetOrder(hypotheses, [...own, ...settled]);
    known.set(event, all);
    return all;
  };
}

/** The live numerals in the numeral's key whose chords end where its chord begins. */
export function numeralsBefore(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  numeral: NumeralHypothesis,
): readonly NumeralHypothesis[] {
  const start = hypotheses.get(numeral.chordId)?.start;
  if (start === undefined) return [];
  return numeralsOverChordsMeeting(hypotheses, start, start).filter(
    (each) =>
      keyId(each.key) === keyId(numeral.key) &&
      each.end === start &&
      hypotheses.get(each.chordId)?.end === start,
  );
}

/** The live numerals, settled or not, of the chords whose spans meet the events from `from` to `to`, both included. */
export function numeralsOverChordsMeeting(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  from: number,
  to: number,
): readonly NumeralHypothesis[] {
  const chords = meeting(hypotheses, ["Chord"], from, to);
  const numerals = inFirstSetOrder(
    hypotheses,
    chords.flatMap((chord) =>
      dependentsOf(hypotheses, chord.id).flatMap((id) => {
        const each = hypotheses.get(id);
        return each?.kind === "Numeral" &&
          isLive(each) &&
          each.chordId === chord.id
          ? [each]
          : [];
      }),
    ),
  );
  return numerals.filter(
    (each) => !isLeadersCopyAmong(hypotheses, each, numerals),
  );
}

/**
 * Whether the numeral is of a chord offered behind a leader of the same chord, heard from another start (see `chordsBehind.ts`),
 * where the leader's numeral in the same key is among the numerals given: there it reads the same chord as its leader, so it adds nothing.
 * A chord offered for several reasons adds nothing only where this holds of the leader of every one of them.
 */
function isLeadersCopyAmong(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  numeral: NumeralHypothesis,
  numerals: readonly NumeralHypothesis[],
): boolean {
  const chord = hypotheses.get(numeral.chordId);
  if (chord?.kind !== "Chord" || chord.behind === undefined) return false;
  return chord.behind.reasons.every(({ leaderId }) => {
    const leader = hypotheses.get(leaderId);
    return (
      leader?.kind === "Chord" &&
      chordId(leader.chord) === chordId(chord.chord) &&
      numerals.some(
        (each) =>
          each.chordId === leader.id && keyId(each.key) === keyId(numeral.key),
      )
    );
  });
}

/**
 * Whether the numeral is of a chord offered behind another (see `chordsBehind.ts`) where the same chord is found as a chord of its own over the events it holds,
 * as a leader of the same chord is, not counting a chord that ends where it begins.
 * A chord offered behind is never the chord preferred, so nothing that groups chords into larger units completes on it where the chord itself would serve.
 */
export function isOfChordFoundElsewhere(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  numeral: NumeralHypothesis,
): boolean {
  const chord = hypotheses.get(numeral.chordId);
  if (chord?.kind !== "Chord" || chord.behind === undefined) return false;
  return meetingInAnyOrder(
    hypotheses,
    "Chord",
    chord.start,
    chord.end ?? Number.POSITIVE_INFINITY,
  ).some(
    (each) =>
      each.kind === "Chord" &&
      each.behind === undefined &&
      isLive(each) &&
      (each.end === undefined || each.end > chord.start) &&
      chordId(each.chord) === chordId(chord.chord),
  );
}
