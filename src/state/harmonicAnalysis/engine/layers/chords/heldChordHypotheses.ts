/**
 * Held chords: one harmony heard across a passage whose chords on the surface embellish it, offered beside those chords.
 * Passing and neighbor chords are formed by passing and neighbor tones in the bass (Burstein & Straus, p. 330), and an analysis may name
 * every chord of such a passage or only the harmony beneath them, depending on the level of detail desired (p. 331).
 * So where the chords on the best path, from a tonic of the key heard there on, have basses that move only by step or stay, in that key, the tonic is held
 * until it returns, or until the dominant arrives: V or V⁷ in root position a fifth above it, or the cadential six-four before such a V.
 * A weak dominant or other subsidiary chord prolongs the tonic, while the root-position V is the important dominant (Kostka, Payne & Almén, pp. 99, 230);
 * vi⁶ also prolongs the tonic between I and ii (p. 117). The cadential six-four is no tonic but the start of the dominant: it groups with the V
 * that follows it, the two having a dominant function (p. 135), and its sixth and fourth are accented embellishing tones above the bass of V
 * (Burstein & Straus, pp. 224, 235). A dominant over the tonic held in the bass is no root-position V, so it does not end the hold.
 * A prolongation sustains one harmony through subordinate ones, while in a cadential progression a pre-dominant leads to the root-position dominant
 * as harmonies of their own (Caplin, pp. 22–23). So a tonic held up to a dominant that a pre-dominant leads to, with no return of the tonic between them,
 * gives way to the chords it spans: it is offered as a hearing behind them.
 * Another harmony is held only from one hearing of it to its return, where the bass between them leaves the bass of the hearing before by step
 * only for notes outside the harmony and arrives on a member of it: a neighbor or passing tone in the bass (Burstein & Straus, pp. 330–331),
 * as under the passing IV⁶ between V and V⁶ (pp. 333–334) and the passing six-four in the middle of a three-note scalar figure in the bass
 * (Kostka, Payne & Almén, pp. 137–139). Over a bass that holds, only six-fours come between: the pedal six-four, as in V–(I⁶₄)–V (pp. 139–140).
 * A tonic or dominant held as a pedal beneath chords that leave it out is a pedal point, read from the bass (see `pedalHypotheses.ts`).
 * Only the longest such spans are kept, since a harmony held within another's span is part of the same passage,
 * and another harmony is not held within a tonic's span, since the tonic is the harmony prolonged across it (Kostka, Payne & Almén, p. 99).
 * A held chord stays off the paths the chords are ranked on, so the chords on the surface stay preferred.
 * It is as likely as what it rests on: the chords it spans from and to, and the numeral that hears the first as the tonic or the dominant,
 * except where it gives way to a pre-dominant and dominant.
 */

import type { Ranking, Segment } from "#state/harmonicAnalysis/analysis.ts";
import {
  type ChordHypothesis,
  type HeldChordHypothesis,
  type Hypothesis,
  isLive,
  type NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { memberInBassAt } from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import {
  bassAt,
  eventOf,
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import type { RankedKind } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";
import { noLongerGiven } from "#state/harmonicAnalysis/engine/rebuilding.ts";
import { ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";
import {
  type Chord,
  pitchClassesOf,
  wordsWithArticle,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  embellishingChordConditions,
  heldHarmony,
} from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import { type Key, keyId } from "#state/harmonicAnalysis/patterns/key.ts";

/**
 * The chords on the surface the held chord is read from: the chord the span begins with, and where it ends, the chord that ends it;
 * and whether a pre-dominant leads on to the dominant that ends it.
 */
type Span = Readonly<{
  from: Placed;
  to: Placed;
  givesWay: boolean;
}>;

/** A span held from a tonic, with the numeral that hears its first chord so. */
type HeldSpan = Span & Readonly<{ numeral: NumeralHypothesis }>;

/**
 * A chord the best path takes in, from one event up to another, with the pitch classes of its bass as heard within its first beat,
 * of the lowest note in the bass anywhere in its span, and of the bass the path holds under it where it ends.
 */
type Placed = Readonly<{
  chord: ChordHypothesis;
  from: number;
  to: number;
  bass: number | undefined;
  lowest: number | undefined;
  last: number | undefined;
}>;

/**
 * The held chords the best paths give now, from the chords that end after the hindsight's start, or after the start of a held chord not yet settled,
 * and every earlier held chord within the hindsight that they no longer give, closed.
 */
export function heldChords(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  rankings: Readonly<Partial<Record<RankedKind, Ranking>>>,
  horizon: number,
): readonly HeldChordHypothesis[] {
  const after = Math.min(
    horizon,
    ...[...hypotheses.values()].flatMap((each) =>
      each.kind === "HeldChord" && isLive(each) && (each.end ?? 0) > horizon
        ? [each.start]
        : [],
    ),
  );
  const placed = (rankings.Chord?.best ?? []).flatMap((segment) => {
    const chord = hypotheses.get(segment.id);
    return chord?.kind === "Chord" && segment.to > after
      ? [
          {
            chord,
            from: segment.from,
            to: segment.to,
            bass:
              lowestBassOf(heard, segment, beatEndOf(heard, segment.from)) ??
              bassPitchClassOf(chord, segment.from),
            lowest:
              lowestBassOf(heard, segment, Infinity) ??
              bassPitchClassOf(chord, segment.from),
            last: lastBassOf(heard, chord, segment.to),
          },
        ]
      : [];
  });
  const keyAt = keyFinder(hypotheses, rankings.Key?.best ?? []);
  const numerals = numeralsByChord(hypotheses);
  const numeralsOf = numeralsFinder(numerals, keyAt);
  const spans = placed.flatMap((each, index) =>
    numeralsOf(each).flatMap((numeral) => {
      const inKey = (other: Placed) => {
        const key = keyAt(other.from);
        return key !== undefined && keyId(key) === keyId(numeral.key)
          ? (numerals.get(other.chord.id) ?? []).filter(
              (one) => keyId(one.key) === keyId(key),
            )
          : undefined;
      };
      const found = isTonic(numeral)
        ? spanFrom(heard, placed, index, inKey)
        : returnSpanFrom(heard, placed, index, inKey);
      return found.map((span) => ({ ...span, numeral }));
    }),
  );
  const found = new Map(
    outermostByTonic(spans)
      .map(opened)
      .map((each) => [each.id, each] as const),
  );
  // A held chord that ended before the hindsight's start is kept as it was, as every reading of music left that far behind is.
  const lost = [...hypotheses.values()].flatMap((each) =>
    each.kind === "HeldChord" &&
    isLive(each) &&
    !found.has(each.id) &&
    (each.end ?? 0) > horizon
      ? [{ ...each, status: "Closed" as const, reasons: [noLongerGiven] }]
      : [],
  );
  return [...found.values(), ...lost];
}

/** Finds the key the best path of keys takes at an event. */
function keyFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  keyPath: readonly Segment[],
): (event: number) => Key | undefined {
  return (event) => {
    const segment = keyPath.find(
      (each) => each.from <= event && event < each.to,
    );
    const key = hypotheses.get(segment?.id ?? "");
    return key?.kind === "Key" ? key.key : undefined;
  };
}

/**
 * The pitch class of the lowest note in the bass from the chord's first event up to its end or to the given time, whichever comes first.
 * Where the bass arpeggiates, the note heard as the real bass depends on metric placement, duration, and register (Kostka, Payne & Almén, p. 134),
 * so a bass that falls to a lower note of the chord, as from the root to the fifth beneath it, is heard over that lower note.
 */
function lowestBassOf(
  heard: Heard,
  { from, to }: Readonly<{ from: number; to: number }>,
  until: number,
): number | undefined {
  let lowest: ObservedNote | undefined;
  for (let index = from; index < to; index++) {
    const event = eventOf(heard, index);
    if (event === undefined || event.onset >= until) break;
    const bass = bassAt(heard, index);
    if (bass !== undefined && (lowest === undefined || bass.midi < lowest.midi))
      lowest = bass;
  }
  return lowest?.pitchClass;
}

function beatEndOf(heard: Heard, eventIndex: number): number {
  const event = eventOf(heard, eventIndex);
  return event === undefined ? 0 : event.onset + event.beatLength;
}

/**
 * Finds the numerals that hear a chord on the path as a harmony that may be held, in the key heard where the chord begins.
 * A tonic is prolonged up to the dominant or to its own return (Kostka, Payne & Almén, pp. 99, 117, 230), and any underlying harmony through the passing
 * and neighbor chords that embellish it (Burstein & Straus, pp. 330–331), so a diatonic harmony of the key is held, in root position or first inversion.
 * A six-four is left out: over its fifth in the bass it is a passing or embellishing chord itself (Kostka, Payne & Almén, pp. 137–140; Burstein & Straus, pp. 224, 235).
 */
function numeralsFinder(
  numerals: ReadonlyMap<string, readonly NumeralHypothesis[]>,
  keyAt: (event: number) => Key | undefined,
): (placed: Placed) => readonly NumeralHypothesis[] {
  return ({ chord, from, bass }) => {
    const key = keyAt(from);
    const [, , fifth] = pitchClassesOf(chord.chord);
    if (key === undefined || bass === fifth) return [];
    const degreeOf = (each: NumeralHypothesis) =>
      each.numeral.kind === "Diatonic" ? each.numeral.degree : undefined;
    const inKey = (numerals.get(chord.id) ?? []).filter(
      (each) => keyId(each.key) === keyId(key),
    );
    return inKey.filter((each) => degreeOf(each) !== undefined).slice(0, 1);
  };
}

function isTonic({ numeral }: NumeralHypothesis): boolean {
  return numeral.kind === "Diatonic" && numeral.degree === 1;
}

/**
 * The longest span held from the chord at the index, a harmony other than the tonic: through each return of its harmony
 * while the bass from one hearing to the next embellishes it, in the key heard at the chord, up to the last such return,
 * if a chord of another harmony comes between.
 * The given function finds a chord's numerals in the harmony's key, or nothing where the key heard at the chord is another.
 */
function returnSpanFrom(
  heard: Heard,
  placed: readonly Placed[],
  index: number,
  inKey: (placed: Placed) => readonly NumeralHypothesis[] | undefined,
): readonly Span[] {
  const first = placed[index] as Placed;
  const members = new Set(pitchClassesOf(first.chord.chord));
  let hearing = index;
  for (let next = index + 1; next < placed.length; next++) {
    const after = placed[next] as Placed;
    if (inKey(after) === undefined) break;
    if (!isSameHarmony(first.chord.chord, after.chord.chord)) continue;
    const basses = placed
      .slice(hearing + 1, next + 1)
      .flatMap((each, offset) =>
        bassesBetween(heard, placed[hearing + offset] as Placed, each),
      );
    const between = placed.slice(hearing + 1, next);
    if (between.length > 0 && !isEmbellishingBass(basses, members, between))
      break;
    hearing = next;
  }
  const isEmbellished = placed
    .slice(index + 1, hearing)
    .some((each) => !isSameHarmony(first.chord.chord, each.chord.chord));
  return isEmbellished
    ? [{ from: first, to: placed[hearing] as Placed, givesWay: false }]
    : [];
}

/**
 * Whether the pitch classes of the bass, from one hearing of a harmony to the next, move by step or stay, and either hold the first one throughout
 * beneath six-fours only, or leave it only for notes outside the harmony, as a neighbor or passing tone does, and arrive on a member of it.
 */
function isEmbellishingBass(
  basses: readonly number[],
  members: ReadonlySet<number>,
  between: readonly Placed[],
): boolean {
  const [start] = basses;
  const inner = basses.slice(1, -1);
  const last = basses.at(-1);
  if (!isStepwise(basses) || last === undefined || !members.has(last))
    return false;
  return (
    (basses.every((each) => each === start) &&
      between.every(
        (each) => each.bass === pitchClassesOf(each.chord.chord)[2],
      )) ||
    (inner.length > 0 && inner.every((each) => !members.has(each)))
  );
}

/**
 * The longest span held from the chord at the index: through the chords after it while each bass moves by step or stays, from chord to chord
 * and through any events between them that no chord on the path takes in, and while the key heard stays the tonic's,
 * to the last return of its harmony, or to the first arrival of the dominant, if a chord of another harmony comes between.
 * A span up to the dominant gives way where a pre-dominant has come since the tonic's last return.
 * The given function finds a chord's numerals in the tonic's key, or nothing where the key heard at the chord is another.
 */
function spanFrom(
  heard: Heard,
  placed: readonly Placed[],
  index: number,
  inKey: (placed: Placed) => readonly NumeralHypothesis[] | undefined,
): readonly Span[] {
  const first = placed[index] as Placed;
  let end: Placed | undefined;
  let hasOther = false;
  let hasPredominant = false;
  for (let next = index + 1; next < placed.length; next++) {
    const before = placed[next - 1] as Placed;
    const after = placed[next] as Placed;
    const numerals = inKey(after);
    if (
      numerals === undefined ||
      !isStepwise(bassesBetween(heard, before, after))
    )
      break;
    if (isDominantArriving(first, after, placed[next + 1])) {
      if (hasOther)
        return [{ from: first, to: after, givesWay: hasPredominant }];
      break;
    }
    if (isSameHarmony(first.chord.chord, after.chord.chord)) {
      if (hasOther) end = after;
      hasPredominant = false;
    } else {
      hasOther = true;
      hasPredominant ||= numerals.some(isPredominant);
    }
  }
  return end === undefined ? [] : [{ from: first, to: end, givesWay: false }];
}

/** The live numerals of each chord, by the chord's id. */
function numeralsByChord(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): ReadonlyMap<string, readonly NumeralHypothesis[]> {
  const numerals = new Map<string, NumeralHypothesis[]>();
  for (const each of ofKinds(hypotheses, ["Numeral"]))
    if (each.kind === "Numeral" && isLive(each))
      numerals.set(each.chordId, [...(numerals.get(each.chordId) ?? []), each]);
  return numerals;
}

/**
 * Whether the numeral names a pre-dominant: a chord whose main role is to lead to the dominant.
 * Caplin counts II⁶ and IV, the applied dominants of V, the augmented sixths, and the Neapolitan (p. 23), the subdominant function's chords
 * (Burstein & Straus, p. 116; Kostka, Payne & Almén, p. 99), and the augmented sixths among the strongest of them (Kostka, Payne & Almén, pp. 382–383).
 */
function isPredominant({
  numeral,
  harmonicFunction,
}: NumeralHypothesis): boolean {
  return (
    harmonicFunction === "Subdominant" ||
    numeral.kind === "AugmentedSixth" ||
    (numeral.kind === "Applied" && numeral.degree === 5)
  );
}

/**
 * The pitch classes of the bass from one chord on the path to the next: the bass the first one ends over, the bass of each event between, and the next one's bass.
 * A bass that moves within a chord, as one rising by step through it does, goes on to the next chord from where it has reached.
 */
function bassesBetween(
  heard: Heard,
  before: Placed,
  after: Placed,
): readonly number[] {
  const between = Array.from(
    { length: Math.max(0, after.from - before.to) },
    (_, offset) => bassAt(heard, before.to + offset)?.pitchClass,
  );
  return [before.last ?? before.bass, ...between, after.bass].flatMap((each) =>
    each === undefined ? [] : [each],
  );
}

/** The pitch class of the bass the path holds under the chord at its last event before the given one, where it holds one. */
function lastBassOf(
  heard: Heard,
  chord: ChordHypothesis,
  to: number,
): number | undefined {
  const noteId = chord.basses.filter((each) => each.from < to).at(-1)?.noteId;
  return noteId === undefined ? undefined : noteOf(heard, noteId)?.pitchClass;
}

function bassPitchClassOf(
  chord: ChordHypothesis,
  event: number,
): number | undefined {
  return pitchClassesOf(chord.chord)[memberInBassAt(chord, event)];
}

/** Whether each pitch class lies a step or half step from the one before, in either direction and any octave, or repeats it. */
function isStepwise(pitchClasses: readonly number[]): boolean {
  return pitchClasses.every((each, index) => {
    const before = pitchClasses[index - 1];
    return before === undefined || STEPS.has((each - before + 12) % 12);
  });
}

/** The rises in pitch class, from 0 to 11, that a repeat, a half step, or a whole step makes in either direction. */
const STEPS: ReadonlySet<number> = new Set([0, 1, 2, 10, 11]);

/** Whether the two chords are one harmony: the same root and triad, whatever their seventh or bass. */
function isSameHarmony(one: Chord, other: Chord): boolean {
  const triad = (chord: Chord) => pitchClassesOf(chord).slice(0, 3).join();
  return triad(one) === triad(other);
}

/**
 * Whether the dominant of the tonic arrives with the chord: V or V⁷ in root position, or a cadential six-four,
 * the tonic's triad over its fifth followed directly by such a V over the same bass.
 */
function isDominantArriving(
  tonic: Placed,
  chord: Placed,
  next: Placed | undefined,
): boolean {
  const fifth = pitchClassesOf(tonic.chord.chord)[2];
  return (
    isDominantOf(tonic, chord) ||
    (next !== undefined &&
      isSameHarmony(tonic.chord.chord, chord.chord.chord) &&
      chord.bass === fifth &&
      next.bass === fifth &&
      isDominantOf(tonic, next))
  );
}

/**
 * Whether the later chord is a major triad or dominant seventh chord a fifth above the root of the major or minor triad, with its own root in the bass
 * as the lowest note there in its span, so that a dominant whose bass reaches its root under a held tonic is heard in root position from where it begins.
 */
function isDominantOf(tonic: Placed, chord: Placed): boolean {
  const [root = 0] = pitchClassesOf(tonic.chord.chord);
  const [dominant] = pitchClassesOf(chord.chord.chord);
  const { quality } = chord.chord.chord;
  return (
    (tonic.chord.chord.quality === "Major" ||
      tonic.chord.chord.quality === "Minor") &&
    (quality === "Major" || quality === "DominantSeventh") &&
    chord.lowest === dominant &&
    dominant === (root + 7) % 12
  );
}

/** The spans of tonics not lying within another, and the spans of other harmonies lying neither within another nor within a tonic's. */
function outermostByTonic(spans: readonly HeldSpan[]): readonly HeldSpan[] {
  const tonics = outermost(spans.filter((each) => isTonic(each.numeral)));
  const others = outermost(spans.filter((each) => !isTonic(each.numeral)));
  return [
    ...tonics,
    ...others.filter((span) => !tonics.some((tonic) => isWithin(span, tonic))),
  ];
}

function isWithin(span: HeldSpan, other: HeldSpan): boolean {
  return (
    span !== other &&
    other.from.from <= span.from.from &&
    span.to.from <= other.to.from
  );
}

/** The spans not lying within another, which a harmony held over a longer passage takes in. */
function outermost(spans: readonly HeldSpan[]): readonly HeldSpan[] {
  return spans.filter((span) => !spans.some((other) => isWithin(span, other)));
}

function opened({
  from,
  to,
  numeral,
  givesWay,
}: HeldSpan): HeldChordHypothesis {
  const { chord } = from.chord;
  const bassMember = memberInBassAt(from.chord, from.from);
  return {
    kind: "HeldChord",
    id: `held:${from.chord.id}:${to.from}`,
    layer: "Harmony",
    label: `${numeral.label} held`,
    claim: `${capitalized(wordsWithArticle(chord))} is the harmony beneath the chords here, which embellish it.`,
    pattern: heldHarmony,
    start: from.from,
    end: to.from,
    status: "Ended",
    fit: 1,
    restsOn: [from.chord.id, numeral.id, to.chord.id],
    reasons: [
      {
        condition: embellishingChordConditions.held,
        isMet: true,
        noteIds: [],
        via: to.chord.id,
      },
    ],
    chord,
    bassMember,
    givesWay,
  };
}

function capitalized(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
