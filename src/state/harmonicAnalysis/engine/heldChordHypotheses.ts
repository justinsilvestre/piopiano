/**
 * Held chords: one harmony heard across a passage whose chords on the surface embellish it, offered beside those chords.
 * Passing and neighbor chords are formed by passing and neighbor tones in the bass (Burstein & Straus, p. 227), and an analysis may name
 * every chord of such a passage or only the harmony beneath them, depending on the level of detail wanted (p. 228).
 * So where the chords on the best path, from a tonic of the key heard there on, have basses that move only by step or stay, in that key, the tonic is held
 * until it returns, or until a dominant in root position arrives a fifth above it. A weak dominant or other subsidiary chord prolongs the tonic,
 * while the root-position V is the important dominant (Kostka, Payne & Almén, pp. 99, 230); vi⁶ also prolongs the tonic between I and ii (p. 117).
 * Only the longest such spans are kept, since a harmony held within another's span is part of the same passage.
 * A held chord stays off the paths the chords are ranked on, so the chords on the surface stay preferred.
 * It is as likely as what it rests on: the chords it spans from and to, and the numeral that hears the first as the tonic.
 */

import type { Ranking, Segment } from "#state/harmonicAnalysis/analysis.ts";
import {
  type ChordHypothesis,
  type HeldChordHypothesis,
  type Hypothesis,
  isLive,
  type NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { RankedKind } from "#state/harmonicAnalysis/engine/ranking.ts";
import { noLongerGiven } from "#state/harmonicAnalysis/engine/rebuilding.ts";
import { ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";
import {
  bassAt,
  type Heard,
} from "#state/harmonicAnalysis/observations/heard.ts";
import {
  type Chord,
  pitchClassesOf,
  symbolOf,
  wordsWithArticle,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  embellishingChordConditions,
  heldHarmony,
} from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import { type Key, keyId } from "#state/harmonicAnalysis/patterns/key.ts";

/** The chords on the surface the held chord is read from: the chord the span begins with, and where it ends, the chord that ends it. */
type Span = Readonly<{
  from: Placed;
  to: Placed;
}>;

/** A span held from a tonic, with the numeral that hears its first chord as the tonic. */
type TonicSpan = Span & Readonly<{ tonic: NumeralHypothesis }>;

/** A chord the best path takes in, from one event up to another. */
type Placed = Readonly<{ chord: ChordHypothesis; from: number; to: number }>;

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
      ? [{ chord, from: segment.from, to: segment.to }]
      : [];
  });
  const keyAt = keyFinder(hypotheses, rankings.Key?.best ?? []);
  const tonicOf = tonicFinder(hypotheses, keyAt);
  const spans = placed.flatMap((each, index) => {
    const tonic = tonicOf(each);
    const isInKey = (other: Placed) => {
      const key = keyAt(other.from);
      return (
        key !== undefined &&
        tonic !== undefined &&
        keyId(key) === keyId(tonic.key)
      );
    };
    return tonic === undefined
      ? []
      : spanFrom(heard, placed, index, isInKey).map((span) => ({
          ...span,
          tonic,
        }));
  });
  const found = new Map(
    outermost(spans)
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
 * Finds the numeral that hears a chord on the path as the tonic of the key heard where the chord begins, in root position or first inversion, if one does.
 * The sources' held harmonies are tonics prolonged up to the dominant or to their own return (Kostka, Payne & Almén, pp. 99, 117, 230),
 * so only a tonic is held. A tonic six-four is left out: over the dominant in the bass it embellishes V (Burstein & Straus, p. 224).
 */
function tonicFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  keyAt: (event: number) => Key | undefined,
): (placed: Placed) => NumeralHypothesis | undefined {
  const numerals = new Map<string, NumeralHypothesis[]>();
  for (const each of ofKinds(hypotheses, ["Numeral"]))
    if (each.kind === "Numeral" && isLive(each))
      numerals.set(each.chordId, [...(numerals.get(each.chordId) ?? []), each]);
  return ({ chord, from }) => {
    const key = keyAt(from);
    return chord.bassMember === 2 || key === undefined
      ? undefined
      : (numerals.get(chord.id) ?? []).find(
          (each) =>
            keyId(each.key) === keyId(key) &&
            each.numeral.kind === "Diatonic" &&
            each.numeral.degree === 1,
        );
  };
}

/**
 * The longest span held from the chord at the index: through the chords after it while each bass moves by step or stays, from chord to chord
 * and through any events between them that no chord on the path takes in, and while the key heard stays the tonic's,
 * to the last return of its harmony, or to the first dominant in root position a fifth above it, if a chord of another harmony comes between.
 */
function spanFrom(
  heard: Heard,
  placed: readonly Placed[],
  index: number,
  isInKey: (placed: Placed) => boolean,
): readonly Span[] {
  const first = placed[index] as Placed;
  let end: Placed | undefined;
  let hasOther = false;
  for (let next = index + 1; next < placed.length; next++) {
    const before = placed[next - 1] as Placed;
    const after = placed[next] as Placed;
    if (!isInKey(after) || !isStepwise(bassesBetween(heard, before, after)))
      break;
    if (isDominantOf(first.chord, after.chord)) {
      if (hasOther) end = after;
      break;
    }
    if (isSameHarmony(first.chord.chord, after.chord.chord)) {
      if (hasOther) end = after;
    } else hasOther = true;
  }
  return end === undefined ? [] : [{ from: first, to: end }];
}

/** The pitch classes of the bass from one chord on the path to the next: the first one's bass, the bass of each event between, and the next one's bass. */
function bassesBetween(
  heard: Heard,
  before: Placed,
  after: Placed,
): readonly number[] {
  const between = Array.from(
    { length: Math.max(0, after.from - before.to) },
    (_, offset) => bassAt(heard, before.to + offset)?.pitchClass,
  );
  return [bassOf(before.chord), ...between, bassOf(after.chord)].flatMap(
    (each) => (each === undefined ? [] : [each]),
  );
}

function bassOf(chord: ChordHypothesis): number | undefined {
  return pitchClassesOf(chord.chord)[chord.bassMember];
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

/** Whether the later chord is a major triad or dominant seventh chord in root position whose root lies a fifth above the major or minor triad's. */
function isDominantOf(tonic: ChordHypothesis, chord: ChordHypothesis): boolean {
  const [root = 0] = pitchClassesOf(tonic.chord);
  const [dominant] = pitchClassesOf(chord.chord);
  return (
    (tonic.chord.quality === "Major" || tonic.chord.quality === "Minor") &&
    (chord.chord.quality === "Major" ||
      chord.chord.quality === "DominantSeventh") &&
    chord.bassMember === 0 &&
    dominant === (root + 7) % 12
  );
}

/** The spans not lying within another, which a harmony held over a longer passage takes in. */
function outermost(spans: readonly TonicSpan[]): readonly TonicSpan[] {
  const within = (span: TonicSpan, other: TonicSpan) =>
    span !== other &&
    other.from.from <= span.from.from &&
    span.to.from <= other.to.from;
  return spans.filter((span) => !spans.some((other) => within(span, other)));
}

function opened({ from, to, tonic }: TonicSpan): HeldChordHypothesis {
  const { chord, bassMember } = from.chord;
  return {
    kind: "HeldChord",
    id: `held:${from.chord.id}:${to.from}`,
    layer: "Harmony",
    label: `${symbolOf(chord)} held`,
    claim: `${capitalized(wordsWithArticle(chord))} is the harmony beneath the chords here, which embellish it.`,
    pattern: heldHarmony,
    start: from.from,
    end: to.from,
    status: "Ended",
    fit: 1,
    restsOn: [from.chord.id, tonic.id, to.chord.id],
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
  };
}

function capitalized(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
