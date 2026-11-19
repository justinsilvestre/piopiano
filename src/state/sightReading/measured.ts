/**
 * The music of a run of measures, as written or as some adaptations leave it, measured by adding up the parts of its measures one by one.
 * A run of measures can be measured at any length on the way, so the candidates that begin at one measure share the work of their common measures.
 */
import type { Hand } from "#state/score/hand.ts";
import type { Key } from "#state/score/key.ts";
import * as KeyFinding from "#state/score/keyFinding.ts";
import type { Mode } from "#state/score/keySignature.ts";
import type { Step } from "#state/score/step.ts";
import * as Fingerprint from "#state/sightReading/fingerprint.ts";
import type { HandFit } from "#state/sightReading/level.ts";
import * as OctaveShift from "#state/sightReading/octaveShift.ts";
import * as Busiest from "#state/sightReading/part/busiest.ts";
import * as HandFitRun from "#state/sightReading/part/handFit.ts";
import * as Patterns from "#state/sightReading/part/patterns.ts";
import type { Part } from "#state/sightReading/part.ts";
import * as Pattern from "#state/sightReading/pattern.ts";
import * as PhraseEdges from "#state/sightReading/phraseEdges.ts";
import * as Phrasing from "#state/sightReading/phrasing.ts";
import * as Reworking from "#state/sightReading/reworking.ts";

/**
 * What the measurements need from the measures so far: what each hand plays, the patterns, the strikes of both hands together,
 * what finding the key needs from each hand's notes, the lowest and highest MIDI numbers each hand plays, and how many notes both hands strike.
 * `opening` holds the first steps of the first two measures, `last` the last step so far, and `lastMarksDynamic` tells that a dynamic is marked in the last measure.
 * `print` is the fingerprint so far with the pitch it measures from, and `removals` and `placement` tell which lighter changes the music could take.
 * `irregularTuplet` is the most notes in one irregular tuplet so far.
 */
export type Measured = Readonly<{
  right: HandFitRun.Run;
  left: HandFitRun.Run;
  patterns: Patterns.Run;
  busiest: Busiest.Run;
  rightTally: KeyFinding.Tally;
  leftTally: KeyFinding.Tally;
  rightRange: readonly [number, number] | undefined;
  leftRange: readonly [number, number] | undefined;
  struck: number;
  opening: readonly Step[];
  last: Step | undefined;
  lastMarksDynamic: boolean;
  print: Print;
  removals: Reworking.Removals;
  placement: OctaveShift.Placement;
  irregularTuplet: number;
}>;

type Print = Readonly<{ reference: number | undefined; hash: number }>;

/**
 * One hand's part of the music alone: the ids of the patterns in it, the mode of its key as `SightReading.Pattern.keyOfHand` gives it,
 * and the pitch classes it strikes as a bit set with bit 0 for C.
 */
export type HandPart = Readonly<{
  patternIds: readonly string[];
  mode: Mode | undefined;
  pitchClasses: number;
}>;

export type HandParts = Readonly<{
  right: HandPart;
  left: HandPart;
}>;

export const start = {
  right: HandFitRun.start,
  left: HandFitRun.start,
  patterns: Patterns.start,
  busiest: Busiest.start,
  rightTally: KeyFinding.tally([]),
  leftTally: KeyFinding.tally([]),
  rightRange: undefined,
  leftRange: undefined,
  struck: 0,
  opening: [],
  last: undefined,
  lastMarksDynamic: false,
  print: { reference: undefined, hash: 17 },
  removals: Reworking.combineRemovals([]),
  placement: OctaveShift.combine([]),
  irregularTuplet: 0,
} satisfies Measured;

/** Adds the next measure's part. */
export function add(part: Part, measured: Measured): Measured {
  return {
    right: HandFitRun.add(part.right, part.left, measured.right),
    left: HandFitRun.add(part.left, part.right, measured.left),
    patterns: Patterns.add(part.patterns, measured.patterns),
    busiest: Busiest.add(part.busiest, measured.busiest),
    rightTally: KeyFinding.add(part.rightTally, measured.rightTally),
    leftTally: KeyFinding.add(part.leftTally, measured.leftTally),
    rightRange: combineRanges(measured.rightRange, part.right.range),
    leftRange: combineRanges(measured.leftRange, part.left.range),
    struck: measured.struck + part.struck,
    opening: [...measured.opening, part.first].slice(0, 2),
    last: part.last,
    lastMarksDynamic: part.marksDynamic,
    print: addPrint(part, measured.print),
    removals: Reworking.combineRemovals([measured.removals, part.removals]),
    placement: OctaveShift.combine([measured.placement, part.placement]),
    irregularTuplet: Math.max(
      measured.irregularTuplet,
      part.longestIrregularTuplet,
    ),
  };
}

function addPrint(part: Part, print: Print): Print {
  const reference =
    print.reference !== undefined ? print.reference : part.print.firstMidi;
  return {
    reference,
    hash: Fingerprint.add(
      Fingerprint.measurePrint(reference ?? 0, part.print),
      print.hash,
    ),
  };
}

export function ofParts(parts: readonly Part[]): Measured {
  let measured: Measured = start;
  for (const part of parts) measured = add(part, measured);
  return measured;
}

function combineRanges(
  a: readonly [number, number] | undefined,
  b: readonly [number, number] | undefined,
): readonly [number, number] | undefined {
  if (a !== undefined && b !== undefined)
    return [Math.min(a[0], b[0]), Math.max(a[1], b[1])];
  return a === undefined ? b : a;
}

/** The key worked out from all the notes, if one stands out. */
export function key(measured: Measured): Key | undefined {
  return KeyFinding.ofTally(
    KeyFinding.add(measured.leftTally, measured.rightTally),
  );
}

function rangeOf(
  hand: Hand,
  measured: Measured,
): readonly [number, number] | undefined {
  return hand === "RightHand" ? measured.rightRange : measured.leftRange;
}

/** What a hand plays in the measures. */
export function handRun(hand: Hand, measured: Measured): HandFitRun.Run {
  return hand === "RightHand" ? measured.right : measured.left;
}

/** The last step of the measures. */
export function lastStep(measured: Measured): Step | undefined {
  return measured.last;
}

/** The ids of the patterns present in the music, in catalog order, given the key worked out from it. */
export function patternIds(
  found: Key | undefined,
  measured: Measured,
): readonly string[] {
  return Patterns.present(
    found,
    found,
    ["RightHand", "LeftHand"],
    measured.patterns,
  );
}

/** The pitch classes that both hands strike, as a bit set with bit 0 for C. */
export function pitchClasses(measured: Measured): number {
  return Patterns.pitchClasses(["RightHand", "LeftHand"], measured.patterns);
}

/** Each hand's part alone, its patterns found with the key of that hand's notes, when both hands play. */
export function handParts(measured: Measured): HandParts | undefined {
  if (measured.rightRange === undefined || measured.leftRange === undefined)
    return undefined;
  return {
    right: handPart("RightHand", measured.rightTally, measured),
    left: handPart("LeftHand", measured.leftTally, measured),
  };
}

function handPart(
  hand: Hand,
  tally: KeyFinding.Tally,
  measured: Measured,
): HandPart {
  const handKey = KeyFinding.ofTally(tally);
  return {
    patternIds: Patterns.present(
      key(measured),
      handKey,
      [hand],
      measured.patterns,
    ),
    mode: Pattern.keyOfHand(measured.opening, key(measured), handKey)?.[1],
    pitchClasses: Patterns.pitchClasses([hand], measured.patterns),
  };
}

/** The most notes a hand holds down at once: those it strikes at a step together with those it struck earlier that still sound. */
export function mostHeld(hand: Hand, measured: Measured): number {
  return HandFitRun.mostHeld(handRun(hand, measured));
}

/** The most times both hands strike within any half note's length, each hand's strike counting once. */
export function busiestHalfNote(measured: Measured): number {
  return Busiest.most(measured.busiest);
}

/** The most notes in one tuplet whose notes do not divide evenly among the beats it spans, as `irregularTuplets.longest` finds it. */
export function longestIrregularTuplet(measured: Measured): number {
  return measured.irregularTuplet;
}

/** The largest move between consecutive chords in either hand. */
export function longestLeap(measured: Measured): number {
  return Math.max(
    HandFitRun.longestLeap(measured.right),
    HandFitRun.longestLeap(measured.left),
  );
}

/** A number for the music, whatever its key, as `fingerprint.ofRun` gives it. */
export function fingerprint(measured: Measured): number {
  return measured.print.reference !== undefined ? measured.print.hash : 0;
}

/**
 * The measurements of a hand's part, or nothing when the hand does not play. The segment gives the notes per measure of both hands,
 * whether the music starts with a pickup, and the hands tied in from before or leading on past the end; the key tells which notes are outside it.
 */
export function handFit(
  segment: Readonly<{
    notesPerMeasure: number;
    hasPickup: boolean;
    tiedIn: readonly Hand[];
    leadsOn: readonly Hand[];
  }>,
  found: Key | undefined,
  hand: Hand,
  measured: Measured,
): HandFit | undefined {
  const range = rangeOf(hand, measured);
  const first = measured.opening[0];
  const last = measured.last;
  if (range === undefined || first === undefined || last === undefined)
    return undefined;
  const firstFull = measured.opening[pickupMeasures(segment.hasPickup)];
  return HandFitRun.measure(
    {
      range,
      notesPerMeasure: segment.notesPerMeasure,
      allStruck: measured.struck,
      hasPickup: segment.hasPickup,
      isTiedIn: segment.tiedIn.includes(hand),
      leadsOn: segment.leadsOn.includes(hand),
      tonality: Phrasing.tonalityOf(found, first.keySignature.fifths),
      first,
      last,
      firstFull:
        firstFull === undefined ? undefined : PhraseEdges.spanOf(firstFull),
    },
    handRun(hand, measured),
  );
}

function pickupMeasures(hasPickup: boolean): number {
  return hasPickup ? 1 : 0;
}
