/**
 * The patterns of notation that sight-reading exercises are chosen by, such as a dotted quarter note or the key of G minor,
 * and the notes each one covers in an excerpt.
 */
import { equals } from "#core/equals.ts";
import { filterMap } from "#core/list.ts";
import * as Key from "#state/score/key.ts";
import * as KeyFinding from "#state/score/keyFinding.ts";
import type { Mode } from "#state/score/keySignature.ts";
import type { Articulation, NoteValue } from "#state/score/notation.ts";
import type { Rest, Step } from "#state/score/step.ts";
import * as Detect from "#state/sightReading/detect.ts";
import * as DetectDoubleNotes from "#state/sightReading/detectDoubleNotes.ts";
import * as DetectEighthRuns from "#state/sightReading/detectEighthRuns.ts";
import * as DetectPitch from "#state/sightReading/detectPitch.ts";
import * as DetectRhythm from "#state/sightReading/detectRhythm.ts";
import * as DetectTexture from "#state/sightReading/detectTexture.ts";
import * as DetectTiming from "#state/sightReading/detectTiming.ts";

/**
 * A pattern of the catalog. `id` is stable and never renamed once shipped.
 * `level` is the level that introduces the pattern, from 0 for the Initial level to 8.
 * `name` and `explanation` are shown to learners.
 * `ownJudgment` marks the patterns whose level the app chooses itself rather than taking it from ABRSM's sight-reading parameters.
 */
export type Pattern = Readonly<{
  id: string;
  level: number;
  kind: Kind;
  name: string;
  explanation: string;
  ownJudgment: boolean;
}>;

export type Kind = "Keys" | "TimeAndRhythm" | "Hands" | "Chords" | "Range";

/** A note of an excerpt, named by the index of its step and its MIDI number. */
export type NoteRef = Detect.NoteRef;

/** The notes a pattern covers in an excerpt, in step order; empty when the pattern is absent or its id is unknown. */
export function covers(id: string, steps: readonly Step[]): readonly NoteRef[] {
  const detector = detectorFor(id);
  switch (detector.kind) {
    case "EachStruck":
      return Detect.unique(Detect.struckWhere(detector.value, steps));

    case "EachStruckInKey": {
      const key = KeyFinding.ofSteps(steps);
      return Detect.unique(
        Detect.struckWhere((each) => detector.value(key, each), steps),
      );
    }

    case "InKey": {
      const struck = Detect.struck(steps);
      if (
        equals(
          keyOfExcerpt(steps, KeyFinding.ofSteps(steps)),
          detector.value,
        ) &&
        hasKeyNotes(detector.value, DetectPitch.pitchClassesOf(struck))
      )
        return Detect.unique(Detect.refsOf(struck));
      return [];
    }

    case "AfterRests":
      return DetectRhythm.rests(detector.value, steps);

    case "DottedPair":
      return DetectRhythm.dottedPair(detector.first, detector.second, steps);

    case "Notes":
      return Detect.unique(detector.value(steps));
  }
}

/**
 * How a pattern is found: by a test on each struck note, by the key of the excerpt, by the notes after some rests, by a dotted note and a shorter one after it, or by looking at the excerpt as a whole.
 * Testing each note lets `present` list the struck notes once for all such patterns.
 * A key is given as its key signature's sharps (positive) or flats (negative) together with its mode.
 */
export type Detector =
  | { kind: "EachStruck"; value: (struck: Detect.Struck) => boolean }
  | {
      kind: "EachStruckInKey";
      value: (key: Key.Key | undefined, struck: Detect.Struck) => boolean;
    }
  | { kind: "InKey"; value: readonly [number, Mode] }
  | { kind: "AfterRests"; value: (rest: Rest) => boolean }
  | { kind: "DottedPair"; first: NoteValue; second: NoteValue }
  | {
      kind: "Notes";
      value: (steps: readonly Step[]) => readonly NoteRef[];
    };

/** The id of the pattern for a key, given as its key signature's sharps (positive) or flats (negative) and its mode, if the catalog has one. */
export function keyPatternId(key: readonly [number, Mode]): string | undefined {
  return keys.find((each) => equals(each.key, key))?.id;
}

/** The key a key pattern stands for, as its key signature's sharps or flats and its mode; nothing for any other pattern. */
export function keyOfPattern(id: string): readonly [number, Mode] | undefined {
  return keys.find((each) => each.id === id)?.key;
}

/** The key of an excerpt: that of its opening key signature in the mode of the key found from its notes, if one was found. */
function keyOfExcerpt(
  steps: readonly Step[],
  found: Key.Key | undefined,
): readonly [number, Mode] | undefined {
  const first = steps[0];
  if (first === undefined || found === undefined) return undefined;
  return [first.keySignature.fifths, found.mode];
}

/**
 * The key of one hand's part of an excerpt, given the key found from the whole excerpt and the key found from that hand's notes.
 * The hand's mode counts only when its key has the opening key signature; otherwise the mode says nothing about that signature,
 * and the key is the excerpt's own. A hand with no key found has no key.
 */
export function keyOfHand(
  steps: readonly Step[],
  excerptKey: Key.Key | undefined,
  handKey: Key.Key | undefined,
): readonly [number, Mode] | undefined {
  const first = steps[0];
  const own = handKey === undefined ? undefined : Key.signatureOf(handKey);
  if (first === undefined || own === undefined) return undefined;
  if (own === first.keySignature.fifths) return keyOfExcerpt(steps, handKey);
  return keyOfExcerpt(steps, excerptKey);
}

/**
 * Whether music in a key, given as its key signature's sharps or flats and its mode, that strikes the given pitch classes (a bit set with bit 0 for C)
 * contains the key's pattern: it strikes a note the signature alters, or any note for a key that needs none.
 */
export function hasKeyNotes(
  key: readonly [number, Mode],
  pitchClasses: number,
): boolean {
  if (pitchClasses === 0) return false;
  if (!needsSignatureNote(key)) return true;
  return (DetectPitch.alteredPitchClasses(key[0]) & pitchClasses) !== 0;
}

/**
 * Whether a key's pattern needs a note that the key signature alters.
 * A key whose signature has no sharps or flats needs none, and neither does a key that the Initial level introduces,
 * since there each hand keeps to the five notes from the key note up, which include none of them.
 */
function needsSignatureNote(key: readonly [number, Mode]): boolean {
  return (
    key[0] !== 0 && keys.find((each) => equals(each.key, key))?.level !== 0
  );
}

/**
 * The notes of an excerpt that a key pattern covers and that its key signature alters, such as the F sharps of an excerpt in G major, in step order.
 * They count for half of how well the key is read. A key that needs no such note has none.
 */
export function signatureNotes(
  id: string,
  steps: readonly Step[],
): readonly NoteRef[] {
  const key = keyOfPattern(id);
  if (key === undefined || !needsSignatureNote(key)) return [];
  if (covers(id, steps).length === 0) return [];
  return Detect.unique(
    Detect.struckWhere(
      (each) => DetectPitch.isAlteredBySignature(key[0], each),
      steps,
    ),
  );
}

export function detectorFor(id: string): Detector {
  const key = keyOfPattern(id);
  if (key !== undefined) return { kind: "InKey", value: key };
  return otherDetectorFor(id);
}

function otherDetectorFor(id: string): Detector {
  switch (id) {
    case "time-4-4":
      return each((struck) => DetectRhythm.isInTime(4, 4, struck));

    case "time-3-4":
      return each((struck) => DetectRhythm.isInTime(3, 4, struck));

    case "time-2-4":
      return each((struck) => DetectRhythm.isInTime(2, 4, struck));

    case "time-3-8":
      return each((struck) => DetectRhythm.isInTime(3, 8, struck));

    case "time-6-8":
      return each((struck) => DetectRhythm.isInTime(6, 8, struck));

    case "time-9-8":
      return each((struck) => DetectRhythm.isInTime(9, 8, struck));

    case "time-5-8":
      return each((struck) => DetectRhythm.isInTime(5, 8, struck));

    case "time-5-4":
      return each((struck) => DetectRhythm.isInTime(5, 4, struck));

    case "time-7-8":
      return each((struck) => DetectRhythm.isInTime(7, 8, struck));

    case "time-7-4":
      return each((struck) => DetectRhythm.isInTime(7, 4, struck));

    case "time-12-8":
      return each((struck) => DetectRhythm.isInTime(12, 8, struck));

    case "whole-notes":
      return each((struck) => DetectRhythm.hasValue("Whole", 0, struck));

    case "half-notes":
      return each((struck) => DetectRhythm.hasValue("Half", 0, struck));

    case "dotted-half-notes":
      return each((struck) => DetectRhythm.hasValue("Half", 1, struck));

    case "quarter-notes":
      return each((struck) => DetectRhythm.hasValue("Quarter", 0, struck));

    case "eighth-notes":
      return { kind: "Notes", value: DetectEighthRuns.inPairs };

    case "eighth-note-runs":
      return { kind: "Notes", value: DetectEighthRuns.inFours };

    case "sixteenth-notes":
      return each((struck) => DetectRhythm.hasValue("Sixteenth", 0, struck));

    case "thirty-second-notes":
      return each(
        (struck) =>
          DetectRhythm.hasValue("ThirtySecond", 0, struck) ||
          DetectRhythm.hasValue("ThirtySecond", 1, struck),
      );

    case "dotted-quarter-eighth":
      return { kind: "DottedPair", first: "Quarter", second: "Eighth" };

    case "dotted-eighth-sixteenth":
      return { kind: "DottedPair", first: "Eighth", second: "Sixteenth" };

    case "ties":
      return { kind: "Notes", value: DetectRhythm.tied };

    case "triplets":
      return each(DetectRhythm.isInTriplet);

    case "whole-measure-rests":
      return { kind: "AfterRests", value: (rest) => rest.wholeMeasure };

    case "half-rests":
      return {
        kind: "AfterRests",
        value: (rest) => rest.value === "Half" && !rest.wholeMeasure,
      };

    case "quarter-rests":
      return {
        kind: "AfterRests",
        value: (rest) => rest.value === "Quarter" && !rest.wholeMeasure,
      };

    case "eighth-rests":
      return {
        kind: "AfterRests",
        value: (rest) => rest.value === "Eighth" && !rest.wholeMeasure,
      };

    case "staccato":
      return eachWithArticulation("Staccato");

    case "accents":
      return eachWithArticulation("Accent");

    case "fermata":
      return eachWithArticulation("Fermata");

    case "tenuto":
      return eachWithArticulation("Tenuto");

    case "ornaments":
      return each(DetectRhythm.hasOrnament);

    case "pickup":
      return { kind: "Notes", value: DetectTexture.pickup };

    case "hands-together":
      return { kind: "Notes", value: DetectTexture.handsTogether };

    case "two-note-chords":
      return { kind: "Notes", value: DetectDoubleNotes.twoNoteChords };

    case "double-notes":
      return { kind: "Notes", value: DetectDoubleNotes.doubleNotes };

    case "three-part-chords":
      return {
        kind: "Notes",
        value: (steps) => DetectTexture.chords((count) => count >= 3, steps),
      };

    case "clef-changes":
      return { kind: "Notes", value: DetectTexture.clefChanges };

    case "accidentals":
      return { kind: "EachStruckInKey", value: DetectPitch.isRaisedInMinor };

    case "chromatic-notes":
      return { kind: "EachStruckInKey", value: DetectPitch.isChromatic };

    case "outside-five-finger-position":
      return { kind: "Notes", value: DetectPitch.outsideFiveFingerPosition };

    case "leaps-beyond-a-fifth":
      return { kind: "Notes", value: DetectPitch.leaps };

    case "leger-lines":
      return each(DetectPitch.isOnLegerLines);

    case "four-part-chords":
      return each(DetectTexture.isInFourPartStep);

    case "spread-chords":
      return each(DetectTexture.isSpread);

    case "syncopation":
      return each(DetectTiming.isSyncopated);

    case "tempo-changes":
      return { kind: "Notes", value: DetectTiming.tempoChanges };

    case "octave-sign":
      return each(DetectPitch.isUnderOctaveSign);

    default:
      return { kind: "Notes", value: () => [] };
  }
}

function each(isCovered: (struck: Detect.Struck) => boolean): Detector {
  return { kind: "EachStruck", value: isCovered };
}

function eachWithArticulation(articulation: Articulation): Detector {
  return each((struck) => DetectRhythm.hasArticulation(articulation, struck));
}

/** The ids of the patterns that cover at least one note of an excerpt, in catalog order. */
export function present(steps: readonly Step[]): readonly string[] {
  return presentWithin(KeyFinding.ofSteps(steps), steps);
}

/**
 * The ids found in the steps of a shown excerpt, with the key pattern that was expected of the excerpt in place of the one found.
 * A one-hand excerpt's steps alone cannot tell the key of the whole excerpt it was cut from.
 */
export function keepingExpectedKey(
  expected: readonly string[],
  found: readonly string[],
): readonly string[] {
  const expectedKey = expected.find(isKeyPattern);
  if (expectedKey === undefined) return found;
  if (!found.some(isKeyPattern)) return found;
  const kept = [expectedKey, ...found.filter((id) => !isKeyPattern(id))];
  return catalog
    .filter((pattern) => kept.includes(pattern.id))
    .map((pattern) => pattern.id);
}

function isKeyPattern(id: string): boolean {
  return keyOfPattern(id) !== undefined;
}

/** The ids of the patterns that cover at least one note of the steps of one hand's part of an excerpt, given the key found from the whole excerpt, in catalog order. */
export function presentWithin(
  excerptKey: Key.Key | undefined,
  steps: readonly Step[],
): readonly string[] {
  const struck = Detect.struck(steps);
  const key = KeyFinding.ofSteps(steps);
  return catalog
    .filter((pattern) =>
      isPresent({ struck, key, excerptKey }, steps, detectorFor(pattern.id)),
    )
    .map((pattern) => pattern.id);
}

function isPresent(
  {
    struck,
    key,
    excerptKey,
  }: {
    struck: readonly Detect.Struck[];
    key: Key.Key | undefined;
    excerptKey: Key.Key | undefined;
  },
  steps: readonly Step[],
  detector: Detector,
): boolean {
  switch (detector.kind) {
    case "EachStruck":
      return struck.some(detector.value);

    case "EachStruckInKey":
      return struck.some((each) => detector.value(key, each));

    case "InKey":
      return (
        hasKeyNotes(detector.value, DetectPitch.pitchClassesOf(struck)) &&
        equals(keyOfHand(steps, excerptKey, key), detector.value)
      );

    case "AfterRests":
      return DetectRhythm.rests(detector.value, steps).length > 0;

    case "DottedPair":
      return (
        DetectRhythm.dottedPair(detector.first, detector.second, steps).length >
        0
      );

    case "Notes":
      return detector.value(steps).length > 0;
  }
}

export function byId(id: string): Pattern | undefined {
  return catalogById.get(id);
}

/** The patterns a level introduces that are practiced, in catalog order. */
export function practicedAt(level: number): readonly Pattern[] {
  return forLevel(level).filter(
    (pattern) => !omissions.some(([id]) => id === pattern.id),
  );
}

/** The patterns a level introduces that are left out of practice, in catalog order, each with the reason. */
export function omittedAt(
  level: number,
): readonly (readonly [Pattern, string])[] {
  return filterMap((pattern) => {
    const omission = omissions.find(([id]) => id === pattern.id);
    return omission === undefined
      ? undefined
      : ([pattern, omission[1]] as const);
  }, forLevel(level));
}

/** The patterns a level introduces, in catalog order. */
export function forLevel(level: number): readonly Pattern[] {
  return catalog.filter((pattern) => pattern.level === level);
}

/** The key patterns that the given levels introduce, in that order, each named as its key. */
function keyPatternsAt(levels: readonly number[]): readonly Pattern[] {
  return keys
    .filter((each) => levels.includes(each.level))
    .map(
      (each): Pattern => ({
        id: each.id,
        level: each.level,
        kind: "Keys",
        name: Key.name(Key.fromSignature(each.key[1], each.key[0])),
        explanation: each.explanation,
        ownJudgment: false,
      }),
    );
}

const notHeldJudged = "how long a note is held is not judged";

const steadyTempo = "exercises are played at a steady tempo";

const fewPieces = "few pieces are written in it";

/**
 * Patterns of ABRSM's parameters that the app leaves out of practice, by id, each with the reason shown to learners.
 * Excerpts may still contain them, but they are never introduced, focused on, or needed for a level check.
 */
const omissions = [
  [
    "whole-measure-rests",
    "exercises at this level are for one hand alone, which seldom rests for a whole measure",
  ],
  ["staccato", notHeldJudged],
  ["accents", "how loudly a note is played is not judged"],
  ["fermata", steadyTempo],
  ["tenuto", notHeldJudged],
  ["tempo-changes", steadyTempo],
  ["time-5-8", fewPieces],
  ["time-5-4", fewPieces],
  ["time-7-8", fewPieces],
  ["time-7-4", fewPieces],
] satisfies readonly (readonly [string, string])[];

/** The key patterns of the catalog: each key that a level allows, with the level that first allows it and an explanation for learners. */
const keys = [
  {
    id: "key-c-major",
    key: [0, "Major"],
    level: 0,
    explanation:
      "C major has no sharps or flats in its key signature, so it is played on the white keys alone.",
  },
  {
    id: "key-d-minor",
    key: [-1, "Minor"],
    level: 0,
    explanation:
      "D minor has one flat, B flat, in its key signature. Its seventh note is often raised from C to C sharp with an accidental.",
  },
  {
    id: "key-g-major",
    key: [1, "Major"],
    level: 1,
    explanation:
      "G major has one sharp, F sharp, in its key signature, so every F is played as F sharp.",
  },
  {
    id: "key-f-major",
    key: [-1, "Major"],
    level: 1,
    explanation:
      "F major has one flat, B flat, in its key signature, so every B is played as B flat.",
  },
  {
    id: "key-a-minor",
    key: [0, "Minor"],
    level: 1,
    explanation:
      "A minor has no sharps or flats in its key signature, like C major, but centers on A. Its seventh note is often raised from G to G sharp with an accidental.",
  },
  {
    id: "key-d-major",
    key: [2, "Major"],
    level: 2,
    explanation:
      "D major has two sharps in its key signature, F sharp and C sharp.",
  },
  {
    id: "key-e-minor",
    key: [1, "Minor"],
    level: 2,
    explanation:
      "E minor has one sharp, F sharp, in its key signature, like G major, but centers on E. Its seventh note is often raised from D to D sharp with an accidental.",
  },
  {
    id: "key-g-minor",
    key: [-2, "Minor"],
    level: 2,
    explanation:
      "G minor has two flats in its key signature, B flat and E flat, like B-flat major, but centers on G. Its seventh note is often raised from F to F sharp with an accidental.",
  },
  {
    id: "key-a-major",
    key: [3, "Major"],
    level: 3,
    explanation:
      "A major has three sharps in its key signature: F sharp, C sharp, and G sharp.",
  },
  {
    id: "key-b-flat-major",
    key: [-2, "Major"],
    level: 3,
    explanation:
      "B-flat major has two flats in its key signature, B flat and E flat.",
  },
  {
    id: "key-e-flat-major",
    key: [-3, "Major"],
    level: 3,
    explanation:
      "E-flat major has three flats in its key signature: B flat, E flat, and A flat.",
  },
  {
    id: "key-b-minor",
    key: [2, "Minor"],
    level: 3,
    explanation:
      "B minor has two sharps in its key signature, F sharp and C sharp, like D major, but centers on B. Its seventh note is often raised from A to A sharp with an accidental.",
  },
  {
    id: "key-e-major",
    key: [4, "Major"],
    level: 5,
    explanation:
      "E major has four sharps in its key signature: F sharp, C sharp, G sharp, and D sharp.",
  },
  {
    id: "key-a-flat-major",
    key: [-4, "Major"],
    level: 5,
    explanation:
      "A-flat major has four flats in its key signature: B flat, E flat, A flat, and D flat.",
  },
  {
    id: "key-f-sharp-minor",
    key: [3, "Minor"],
    level: 5,
    explanation:
      "F-sharp minor has three sharps in its key signature, like A major, but centers on F sharp. Its seventh note is often raised from E to E sharp, which is played on the F key.",
  },
  {
    id: "key-c-minor",
    key: [-3, "Minor"],
    level: 5,
    explanation:
      "C minor has three flats in its key signature, like E-flat major, but centers on C. Its seventh note is often raised from B flat to B natural with an accidental.",
  },
  {
    id: "key-c-sharp-minor",
    key: [4, "Minor"],
    level: 6,
    explanation:
      "C-sharp minor has four sharps in its key signature, like E major, but centers on C sharp. Its seventh note is often raised from B to B sharp, which is played on the C key.",
  },
  {
    id: "key-f-minor",
    key: [-4, "Minor"],
    level: 6,
    explanation:
      "F minor has four flats in its key signature, like A-flat major, but centers on F. Its seventh note is often raised from E flat to E natural with an accidental.",
  },
  {
    id: "key-b-major",
    key: [5, "Major"],
    level: 8,
    explanation:
      "B major has five sharps in its key signature: F sharp, C sharp, G sharp, D sharp, and A sharp.",
  },
  {
    id: "key-d-flat-major",
    key: [-5, "Major"],
    level: 8,
    explanation:
      "D-flat major has five flats in its key signature: B flat, E flat, A flat, D flat, and G flat.",
  },
] satisfies readonly Readonly<{
  id: string;
  key: readonly [number, Mode];
  level: number;
  explanation: string;
}>[];

const levelInitial = [
  ...keyPatternsAt([0]),
  {
    id: "time-4-4",
    level: 0,
    kind: "TimeAndRhythm",
    name: "4/4 time",
    explanation:
      "Each measure has four quarter-note beats, and the first beat is the strongest.",
    ownJudgment: false,
  },
  {
    id: "time-2-4",
    level: 0,
    kind: "TimeAndRhythm",
    name: "2/4 time",
    explanation: "Each measure has two quarter-note beats, as in a march.",
    ownJudgment: false,
  },
  {
    id: "half-notes",
    level: 0,
    kind: "TimeAndRhythm",
    name: "Half notes",
    explanation:
      "A half note is a hollow note with a stem. It lasts two quarter-note beats.",
    ownJudgment: false,
  },
  {
    id: "quarter-notes",
    level: 0,
    kind: "TimeAndRhythm",
    name: "Quarter notes",
    explanation:
      "A quarter note is a filled note with a stem. In 2/4, 3/4, and 4/4 it lasts one beat.",
    ownJudgment: false,
  },
  {
    id: "eighth-notes",
    level: 0,
    kind: "TimeAndRhythm",
    name: "Eighth notes in pairs",
    explanation:
      "An eighth note lasts half a quarter note. Two eighth notes, often joined by a beam, fill one beat.",
    ownJudgment: false,
  },
  {
    id: "whole-measure-rests",
    level: 0,
    kind: "TimeAndRhythm",
    name: "Whole-measure rests",
    explanation:
      "A rest hanging below a staff line keeps that hand silent for the whole measure, whatever the time signature.",
    ownJudgment: false,
  },
  {
    id: "staccato",
    level: 0,
    kind: "TimeAndRhythm",
    name: "Staccato",
    explanation:
      "A dot above or below a note means staccato: play it short and detached from the next note.",
    ownJudgment: false,
  },
] satisfies readonly Pattern[];

const levelOne = [
  ...keyPatternsAt([1]),
  {
    id: "time-3-4",
    level: 1,
    kind: "TimeAndRhythm",
    name: "3/4 time",
    explanation:
      "Each measure has three quarter-note beats, counted 1 2 3, as in a waltz.",
    ownJudgment: false,
  },
  {
    id: "dotted-half-notes",
    level: 1,
    kind: "TimeAndRhythm",
    name: "Dotted half notes",
    explanation:
      "A dot adds half the note's value: a dotted half note lasts three quarter-note beats.",
    ownJudgment: false,
  },
  {
    id: "eighth-note-runs",
    level: 1,
    kind: "TimeAndRhythm",
    name: "Eighth notes in fours",
    explanation:
      "Four or more eighth notes in a row, often joined by one beam, move at an even two to each quarter-note beat. Keep counting the beats as they pass.",
    ownJudgment: false,
  },
  {
    id: "half-rests",
    level: 1,
    kind: "TimeAndRhythm",
    name: "Half rests",
    explanation:
      "A half rest sits on a staff line and keeps that hand silent for two quarter-note beats.",
    ownJudgment: false,
  },
  {
    id: "quarter-rests",
    level: 1,
    kind: "TimeAndRhythm",
    name: "Quarter rests",
    explanation:
      "A quarter rest keeps that hand silent for one quarter-note beat. Keep counting through it.",
    ownJudgment: false,
  },
  {
    id: "accidentals",
    level: 1,
    kind: "Keys",
    name: "Accidentals in minor keys",
    explanation:
      "In a minor key, a sharp or natural written before a note often raises the seventh note of the scale, and sometimes the sixth, as G sharp does in A minor. It lasts until the end of the measure.",
    ownJudgment: false,
  },
  {
    id: "accents",
    level: 1,
    kind: "TimeAndRhythm",
    name: "Accents",
    explanation:
      "An accent, a sideways V by the note, means play that note louder than the notes around it.",
    ownJudgment: false,
  },
] satisfies readonly Pattern[];

const levelTwo = [
  ...keyPatternsAt([2]),
  {
    id: "whole-notes",
    level: 2,
    kind: "TimeAndRhythm",
    name: "Whole notes",
    explanation:
      "A whole note is a hollow note with no stem. It lasts four quarter-note beats.",
    ownJudgment: false,
  },
  {
    id: "dotted-quarter-eighth",
    level: 2,
    kind: "TimeAndRhythm",
    name: "Dotted quarter and eighth",
    explanation:
      "A dot adds half the note's value: a dotted quarter lasts a quarter and an eighth. The eighth note after it completes the second beat.",
    ownJudgment: false,
  },
  {
    id: "ties",
    level: 2,
    kind: "TimeAndRhythm",
    name: "Ties",
    explanation:
      "A curved line joining two notes of the same pitch is a tie. Play the first note and hold it through the second.",
    ownJudgment: false,
  },
  {
    id: "hands-together",
    level: 2,
    kind: "Hands",
    name: "Hands together",
    explanation:
      "Both hands play in the same measure. Read the two staves together, beat by beat.",
    ownJudgment: false,
  },
] satisfies readonly Pattern[];

const levelThree = [
  ...keyPatternsAt([3]),
  {
    id: "time-3-8",
    level: 3,
    kind: "TimeAndRhythm",
    name: "3/8 time",
    explanation:
      "Each measure has three eighth notes, usually felt as one beat.",
    ownJudgment: false,
  },
  {
    id: "dotted-eighth-sixteenth",
    level: 3,
    kind: "TimeAndRhythm",
    name: "Dotted eighth and sixteenth",
    explanation:
      "A dotted eighth lasts an eighth and a sixteenth. With the sixteenth note after it, it fills one quarter-note beat unevenly.",
    ownJudgment: false,
  },
  {
    id: "sixteenth-notes",
    level: 3,
    kind: "TimeAndRhythm",
    name: "Sixteenth notes",
    explanation:
      "A sixteenth note lasts half an eighth note. Four sixteenth notes fill one quarter-note beat.",
    ownJudgment: false,
  },
  {
    id: "eighth-rests",
    level: 3,
    kind: "TimeAndRhythm",
    name: "Eighth rests",
    explanation:
      "An eighth rest keeps that hand silent for half a quarter-note beat.",
    ownJudgment: false,
  },
  {
    id: "two-note-chords",
    level: 3,
    kind: "Chords",
    name: "Two-note chords",
    explanation:
      "Two notes stacked on one stem are played together by one hand.",
    ownJudgment: false,
  },
  {
    id: "outside-five-finger-position",
    level: 3,
    kind: "Range",
    name: "Leaving five-finger position",
    explanation:
      "A hand reaches beyond five neighboring keys, so it must stretch or move to a new position.",
    ownJudgment: false,
  },
  {
    id: "leaps-beyond-a-fifth",
    level: 3,
    kind: "Range",
    name: "Leaps beyond a fifth",
    explanation:
      "A hand jumps more than a fifth from one note to the next. Look ahead to find the new note before you reach it.",
    ownJudgment: true,
  },
  {
    id: "leger-lines",
    level: 3,
    kind: "Range",
    name: "Leger lines",
    explanation:
      "Short lines above or below the staff extend it for notes too high or too low to fit on it. Count the lines from the staff.",
    ownJudgment: true,
  },
] satisfies readonly Pattern[];

const levelFour = [
  {
    id: "pickup",
    level: 4,
    kind: "TimeAndRhythm",
    name: "Pickup",
    explanation:
      "The music starts before the first full measure, on a weak beat. Count the missing beats before you begin.",
    ownJudgment: false,
  },
  {
    id: "chromatic-notes",
    level: 4,
    kind: "Keys",
    name: "Chromatic notes",
    explanation:
      "A sharp, flat, or natural written before a note brings in a note from outside the key. It often moves by a half step to its neighbor. It lasts until the end of the measure.",
    ownJudgment: false,
  },
  {
    id: "fermata",
    level: 4,
    kind: "TimeAndRhythm",
    name: "Fermata",
    explanation:
      "A curve with a dot over a note means hold it longer than its value, then go on.",
    ownJudgment: false,
  },
  {
    id: "tenuto",
    level: 4,
    kind: "TimeAndRhythm",
    name: "Tenuto",
    explanation:
      "A short line above or below a note means hold it for its full value, with slight weight.",
    ownJudgment: false,
  },
  {
    id: "time-6-8",
    level: 4,
    kind: "TimeAndRhythm",
    name: "6/8 time",
    explanation:
      "Each measure has six eighth notes in two groups of three, felt as two beats.",
    ownJudgment: false,
  },
] satisfies readonly Pattern[];

const levelFive = [
  ...keyPatternsAt([5]),
  {
    id: "four-part-chords",
    level: 5,
    kind: "Chords",
    name: "Four-note chords between the hands",
    explanation:
      "Four notes sound together, shared between the hands, with at most two in either hand.",
    ownJudgment: false,
  },
  {
    id: "syncopation",
    level: 5,
    kind: "TimeAndRhythm",
    name: "Syncopation",
    explanation:
      "A note starts off the beat and holds through the next beat, so the accent falls where you do not expect it.",
    ownJudgment: false,
  },
] satisfies readonly Pattern[];

const levelSix = [
  ...keyPatternsAt([6]),
  {
    id: "triplets",
    level: 6,
    kind: "TimeAndRhythm",
    name: "Triplets",
    explanation:
      "Three notes marked with a 3 are played in the time of two of the same value.",
    ownJudgment: false,
  },
  {
    id: "clef-changes",
    level: 6,
    kind: "Range",
    name: "Clef changes",
    explanation:
      "A new clef in the middle of a staff changes which notes its lines and spaces stand for.",
    ownJudgment: false,
  },
  {
    id: "time-9-8",
    level: 6,
    kind: "TimeAndRhythm",
    name: "9/8 time",
    explanation:
      "Each measure has nine eighth notes in three groups of three, felt as three beats.",
    ownJudgment: false,
  },
  {
    id: "time-5-8",
    level: 6,
    kind: "TimeAndRhythm",
    name: "5/8 time",
    explanation:
      "Each measure has five eighth notes, grouped as two and three or as three and two.",
    ownJudgment: false,
  },
  {
    id: "time-5-4",
    level: 6,
    kind: "TimeAndRhythm",
    name: "5/4 time",
    explanation:
      "Each measure has five quarter-note beats, often felt as three and two.",
    ownJudgment: false,
  },
] satisfies readonly Pattern[];

const levelSeven = [
  {
    id: "tempo-changes",
    level: 7,
    kind: "TimeAndRhythm",
    name: "Tempo changes",
    explanation:
      "A new tempo marking partway through changes the speed of the beat from there on.",
    ownJudgment: false,
  },
  {
    id: "octave-sign",
    level: 7,
    kind: "Range",
    name: "Octave signs",
    explanation:
      "An 8va sign above notes means play them an octave higher than written; below, an octave lower.",
    ownJudgment: false,
  },
  {
    id: "time-7-8",
    level: 7,
    kind: "TimeAndRhythm",
    name: "7/8 time",
    explanation:
      "Each measure has seven eighth notes, grouped in twos and threes.",
    ownJudgment: false,
  },
  {
    id: "time-7-4",
    level: 7,
    kind: "TimeAndRhythm",
    name: "7/4 time",
    explanation:
      "Each measure has seven quarter-note beats, often felt as four and three.",
    ownJudgment: false,
  },
  {
    id: "double-notes",
    level: 7,
    kind: "Chords",
    name: "Runs of thirds or sixths",
    explanation:
      "One hand plays thirds or sixths, two notes at a time, in a quick run. Move the whole hand along and keep the notes together.",
    ownJudgment: true,
  },
] satisfies readonly Pattern[];

const levelEight = [
  ...keyPatternsAt([8]),
  {
    id: "three-part-chords",
    level: 8,
    kind: "Chords",
    name: "Three-note chords",
    explanation:
      "Three or more notes stacked on one stem are played together by one hand.",
    ownJudgment: false,
  },
  {
    id: "spread-chords",
    level: 8,
    kind: "Chords",
    name: "Spread chords",
    explanation:
      "A wavy line before a chord means play its notes quickly one after another, from the bottom up.",
    ownJudgment: false,
  },
  {
    id: "ornaments",
    level: 8,
    kind: "TimeAndRhythm",
    name: "Ornaments",
    explanation:
      "Small signs or notes, such as trills, mordents, turns, and grace notes, decorate a main note with quick neighboring notes.",
    ownJudgment: false,
  },
  {
    id: "time-12-8",
    level: 8,
    kind: "TimeAndRhythm",
    name: "12/8 time",
    explanation:
      "Each measure has twelve eighth notes in four groups of three, felt as four beats.",
    ownJudgment: false,
  },
  {
    id: "thirty-second-notes",
    level: 8,
    kind: "TimeAndRhythm",
    name: "Thirty-second notes",
    explanation:
      "A thirty-second note, with three flags or beams, lasts half a sixteenth note. Eight of them fill one quarter-note beat.",
    ownJudgment: true,
  },
] satisfies readonly Pattern[];

/** Every pattern, ordered by the level that introduces it. */
export const catalog: readonly Pattern[] = [
  ...levelInitial,
  ...levelOne,
  ...levelTwo,
  ...levelThree,
  ...levelFour,
  ...levelFive,
  ...levelSix,
  ...levelSeven,
  ...levelEight,
];

const catalogById: ReadonlyMap<string, Pattern> = new Map(
  catalog.map((pattern) => [pattern.id, pattern]),
);
