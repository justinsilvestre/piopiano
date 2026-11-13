/**
 * The grade each pattern and measurement counts for in pieces, from Initial (0) to Grade 8, following what ABRSM and Henle repertoire at each grade typically contains.
 *
 * Learning a piece is much easier than reading it at sight, so many patterns count for a lower grade in pieces than the sight-reading level that introduces them.
 * Each entry records its source, and gives the reason wherever its grade differs from that level.
 */

import { clamp, modBy, stringToInt } from "#core/basics.ts";
import { max, min, sortBy } from "#core/compare.ts";
import { maximum } from "#core/list.ts";
import type { Mode } from "#state/score/keySignature.ts";
import type { TimeSignature } from "#state/score/measure.ts";
import type { Candidate } from "#state/sightReading/analysis.ts";
import * as Pattern from "#state/sightReading/pattern.ts";

/**
 * The grade that stands for "beyond Grade 8".
 */
export const beyond = 9;

/**
 * What can make a passage count for a higher grade: one of its patterns, its key, or one of its measurements.
 * A key is a key signature and a mode, major or minor.
 */
export type Reason =
  | { kind: "PatternReason"; value: string }
  | { kind: "FastNotes" }
  | { kind: "WideLeaps" }
  | { kind: "LargeChords" }
  | { kind: "InKey"; value: readonly [number, Mode] }
  | { kind: "UnusualTimeSignature" }
  | { kind: "IrregularTuplets" };

/**
 * A candidate's grade: the highest grade its patterns and measurements count for,
 * and one more when at least three of them reach that grade, since a passage that combines several demands of its grade is harder than one that has only one.
 * The extra grade is not given at Initial or Grade 1, since almost every passage meets several of the measurements and common patterns of these grades at once.
 */
export function ofCandidate(candidate: Candidate): number {
  const grades = demands(candidate).map(([, grade]) => grade);
  const highest = maximum(grades) ?? 0;
  if (highest >= 2 && grades.filter((grade) => grade === highest).length >= 3)
    return min(beyond, highest + 1);
  return highest;
}

/**
 * Everything about a candidate that counts for a grade, each with the grade it counts for.
 */
export function demands(candidate: Candidate): (readonly [Reason, number])[] {
  const [keyed, keyGrade] = ofKey(candidate.fifths, candidate.key?.mode);
  const unlistedTimeGrade = ofUnlistedTime(candidate.timeSignature);
  return [
    [
      { kind: "LargeChords" },
      ofChordSize(max(candidate.maxNotesRight, candidate.maxNotesLeft)),
    ],
    [{ kind: "FastNotes" }, ofSpeed(candidate)],
    [{ kind: "WideLeaps" }, ofLeap(candidate.segment.longestLeap)],
    [
      { kind: "IrregularTuplets" },
      ofIrregularTuplet(candidate.longestIrregularTuplet),
    ],
    [{ kind: "InKey", value: keyed }, keyGrade],
    ...(unlistedTimeGrade === undefined
      ? []
      : [[{ kind: "UnusualTimeSignature" }, unlistedTimeGrade] as const]),
    ...candidate.patternIds
      .filter((id) => Pattern.keyOfPattern(id) === undefined)
      .map(
        (id) => [{ kind: "PatternReason", value: id }, ofPattern(id)] as const,
      ),
  ];
}

/**
 * A reason as stored: a pattern's id, the name of a measurement, or a key as `key:` followed by its key signature and mode, as in `key:-3:minor`.
 */
export function reasonId(reason: Reason): string {
  switch (reason.kind) {
    case "PatternReason":
      return reason.value;
    case "FastNotes":
      return "fast-notes";
    case "WideLeaps":
      return "wide-leaps";
    case "LargeChords":
      return "large-chords";
    case "InKey":
      return `key:${reason.value[0]}:${modeId(reason.value[1])}`;
    case "UnusualTimeSignature":
      return "unusual-time-signature";
    case "IrregularTuplets":
      return "irregular-tuplets";
  }
}

function modeId(mode: Mode): string {
  return mode === "Minor" ? "minor" : "major";
}

/**
 * Reads a stored reason. An id that names no measurement or key is taken as a pattern's id.
 */
export function reasonFromId(id: string): Reason {
  switch (id) {
    case "fast-notes":
      return { kind: "FastNotes" };
    case "wide-leaps":
      return { kind: "WideLeaps" };
    case "large-chords":
      return { kind: "LargeChords" };
    case "unusual-time-signature":
      return { kind: "UnusualTimeSignature" };
    case "irregular-tuplets":
      return { kind: "IrregularTuplets" };
  }
  const parts = id.split(":");
  if (parts.length === 3 && parts[0] === "key" && parts[2] === "minor")
    return keyReason(id, parts[1] as string, "Minor");
  if (parts.length === 3 && parts[0] === "key" && parts[2] === "major")
    return keyReason(id, parts[1] as string, "Major");
  return { kind: "PatternReason", value: id };
}

function keyReason(id: string, fifths: string, mode: Mode): Reason {
  const each = stringToInt(fifths);
  return each === undefined
    ? { kind: "PatternReason", value: id }
    : { kind: "InKey", value: [each, mode] };
}

/**
 * The grade a pattern counts for in pieces; an unknown pattern counts as beyond the grades.
 */
export function ofPattern(id: string): number {
  return gradesById.get(id) ?? beyond;
}

/**
 * The key a key signature is read in, and the grade it counts for: the grade whose ABRSM scale requirements first ask for the key, since by then a learner has it under the fingers.
 * A key spelled otherwise than in the requirements, such as G-flat major, counts as the key that sounds the same, F-sharp major.
 * When the mode is not known, the signature is read in whichever of its two keys counts for the lower grade.
 * A key the requirements never ask for, which has seven sharps or flats, counts for the last grade that asks for new keys, Grade 5.
 */
export function ofKey(
  fifths: number,
  mode: Mode | undefined,
): readonly [readonly [number, Mode], number] {
  const readings = modesToRead(mode).map(
    (each) =>
      [[fifths, each], gradeOfKey(fifths, each)] as readonly [
        readonly [number, Mode],
        number,
      ],
  );
  return (
    sortBy(([, grade]) => grade, readings)[0] ?? [
      [fifths, "Major"],
      lastKeyGrade,
    ]
  );
}

function modesToRead(mode: Mode | undefined): Mode[] {
  switch (mode) {
    case "Major":
    case "Ionian":
      return ["Major"];
    case "Minor":
    case "Aeolian":
      return ["Minor"];
    default:
      return ["Major", "Minor"];
  }
}

function gradeOfKey(fifths: number, mode: Mode): number {
  const found = keysByScaleGrade.find(([, keys]) =>
    keys.some(
      ([listed, listedMode]) =>
        listedMode === mode && modBy(12, listed - fifths) === 0,
    ),
  );
  return found?.[0] ?? lastKeyGrade;
}

const lastKeyGrade = 5;

/**
 * The keys whose scales each grade's ABRSM scale requirements first ask for, as key signatures with their mode:
 * C and D minor; G, F, and A minor; D, A, E minor, and G minor; B flat, E flat, E, B minor, and C minor;
 * B, F sharp, A flat, F-sharp minor, and F minor; D flat, C-sharp minor, G-sharp minor, E-flat minor, and B-flat minor.
 */
const keysByScaleGrade: readonly (readonly [
  number,
  readonly (readonly [number, Mode])[],
])[] = [
  [
    0,
    [
      [0, "Major"],
      [-1, "Minor"],
    ],
  ],
  [
    1,
    [
      [1, "Major"],
      [-1, "Major"],
      [0, "Minor"],
    ],
  ],
  [
    2,
    [
      [2, "Major"],
      [3, "Major"],
      [1, "Minor"],
      [-2, "Minor"],
    ],
  ],
  [
    3,
    [
      [-2, "Major"],
      [-3, "Major"],
      [4, "Major"],
      [2, "Minor"],
      [-3, "Minor"],
    ],
  ],
  [
    4,
    [
      [5, "Major"],
      [6, "Major"],
      [-4, "Major"],
      [3, "Minor"],
      [-4, "Minor"],
    ],
  ],
  [
    5,
    [
      [-5, "Major"],
      [4, "Minor"],
      [5, "Minor"],
      [-6, "Minor"],
      [-5, "Minor"],
    ],
  ],
];

/**
 * A time signature the catalog has no pattern for. Two, three, four, or six beats, as in 2/2, 3/2, or 6/4, are as common as 4/4 in early pieces; other numbers of beats count like five beats.
 */
function ofUnlistedTime(timeSignature: TimeSignature): number | undefined {
  if (gradesById.has(timeSignatureId(timeSignature))) return undefined;
  if ([2, 3, 4, 6].includes(timeSignature.beats)) return 1;
  return 5;
}

function timeSignatureId({ beats, beatType }: TimeSignature): string {
  return `time-${beats}-${beatType}`;
}

/**
 * The most notes one hand strikes together. Single notes count for Initial and two-note chords for Grade 1;
 * three-note chords are common from Grade 2; four notes in one hand, such as octaves filled in, from Grade 3; and five or more belong to advanced pieces.
 */
function ofChordSize(notes: number): number {
  return gradeWithin([1, 2, 3, 4, 4, 5, 6], notes);
}

/**
 * How many notes the candidate strikes each second at its written tempo, in both hands.
 * A written tempo is taken as at least 40 and at most 160 quarter notes a minute, since some files give no tempo or one far from the music's.
 * Up to 5 notes a second counts for Initial, as in a melody of eighth notes over a bass of quarter notes at a moderate tempo, up to 6 for Grade 1, and each 2 more for a grade more, beyond Grade 8 above 20.
 */
function ofSpeed(candidate: Candidate): number {
  const quarters =
    (candidate.timeSignature.beats * 4) / candidate.timeSignature.beatType;
  const secondsPerMeasure =
    (quarters * 60) / clamp(40, 160, candidate.tempoBpm);
  return gradeWithin(
    [5, 6, 8, 10, 12, 14, 16, 18, 20],
    candidate.segment.notesPerMeasure / secondsPerMeasure,
  );
}

/**
 * The largest leap in one hand, in semitones. Leaps up to a fifth count for Initial, whose pieces keep each hand in one five-finger position;
 * leaps up to an octave are common from Grade 1; wider ones, such as the bass-to-chord leaps of a waltz or a nocturne, count for higher grades the wider they are.
 */
function ofLeap(semitones: number): number {
  return gradeWithin([7, 12, 16, 19, 22, 26, 30], semitones);
}

/**
 * The most notes in one tuplet whose notes do not divide evenly among the beats it spans, such as eleven eighth notes over three quarter-note beats.
 * Groups of ten or more, which are played freely against the beat, appear in Romantic pieces such as Chopin's nocturnes, which are graded from about Grade 7.
 * Shorter ones, such as seven notes over three beats, count only through the number of notes a second.
 */
function ofIrregularTuplet(notes: number): number {
  return notes >= 10 ? 7 : 0;
}

/**
 * The first grade whose limit the value keeps within, given the limits of Initial, Grade 1, and so on; above the last limit, the next grade.
 */
function gradeWithin(limits: readonly number[], value: number): number {
  return limits.filter((limit) => value > limit).length;
}

// THE TABLE

/**
 * A pattern's grade in pieces, where that grade comes from, and the reason when it differs from the sight-reading level that introduces the pattern.
 */
export type Entry = Readonly<{
  patternId: string;
  grade: number;
  source: Source;
  reason: string;
}>;

/**
 * Where a grade in pieces comes from: ABRSM's sight-reading parameters, ABRSM's scale requirements,
 * or the app's own judgment, which is checked only against the reference pieces as a whole.
 */
export type Source =
  | "SightReadingParameters"
  | "ScaleRequirements"
  | "OwnJudgment";

/**
 * Where the grade a reason counts for comes from. A key's grade comes from the scale requirements, and every measurement's from the app's own judgment.
 */
export function sourceOf(reason: Reason): Source {
  switch (reason.kind) {
    case "PatternReason":
      return (
        entries.find((entry) => entry.patternId === reason.value)?.source ??
        "OwnJudgment"
      );
    case "InKey":
      return "ScaleRequirements";
    default:
      return "OwnJudgment";
  }
}

function judged(patternId: string, grade: number, reason: string): Entry {
  return { patternId, grade, source: "OwnJudgment", reason };
}

const inInitialPieces =
  "Common in Initial Grade pieces, which ask more than the Initial sight-reading level.";

const inFirstPieces =
  "Common in Grade 1 pieces, which ask more than the first sight-reading levels.";

const compoundTime =
  "Grade 1 pieces are often in compound time, as jigs and lullabies in 6/8 are.";

const shortGroups =
  "Grade 2 pieces use sixteenth notes in short groups; fast runs count through the number of notes a second.";

const irregularTime =
  "Five- and seven-beat measures are rare in early pieces, and appear mainly in twentieth-century ones.";

/**
 * The patterns of the Initial sight-reading level, which count for Initial in pieces as in sight-reading.
 * Key patterns have no entry, since a key counts for a grade through `ofKey`.
 */
const initialLevel: readonly Entry[] = Pattern.forLevel(0)
  .filter((pattern) => Pattern.keyOfPattern(pattern.id) === undefined)
  .map((pattern) => ({
    patternId: pattern.id,
    grade: 0,
    source: "SightReadingParameters",
    reason: "",
  }));

export const entries: readonly Entry[] = [
  ...initialLevel,
  judged("time-3-4", 0, inInitialPieces),
  judged("dotted-half-notes", 0, inInitialPieces),
  judged("eighth-note-runs", 0, inInitialPieces),
  judged("half-rests", 0, inInitialPieces),
  judged("quarter-rests", 0, inInitialPieces),
  {
    patternId: "accidentals",
    grade: 1,
    source: "SightReadingParameters",
    reason: "",
  },
  judged("accents", 0, inInitialPieces),
  judged("whole-notes", 0, inInitialPieces),
  judged("dotted-quarter-eighth", 1, inFirstPieces),
  judged("ties", 0, inInitialPieces),
  judged(
    "hands-together",
    0,
    "Initial Grade pieces are already played hands together, while Initial sight-reading is for one hand at a time.",
  ),
  judged("time-3-8", 1, compoundTime),
  judged("dotted-eighth-sixteenth", 2, shortGroups),
  judged("sixteenth-notes", 2, shortGroups),
  judged("eighth-rests", 1, inFirstPieces),
  judged(
    "two-note-chords",
    1,
    "Two-note chords, such as the left hand's intervals, are common in Grade 1 pieces.",
  ),
  judged(
    "outside-five-finger-position",
    1,
    "Initial Grade pieces keep each hand in one five-finger position, and Grade 1 pieces already move it.",
  ),
  judged(
    "leaps-beyond-a-fifth",
    1,
    "Leaps up to an octave are common in Grade 1 pieces; wider ones count through the size of the leap.",
  ),
  judged(
    "leger-lines",
    0,
    "Initial Grade pieces often play around middle C, which is written on a leger line.",
  ),
  judged("pickup", 1, inFirstPieces),
  judged(
    "chromatic-notes",
    2,
    "Chromatic passing notes appear in Grade 2 pieces.",
  ),
  judged("fermata", 0, inInitialPieces),
  judged("tenuto", 0, inInitialPieces),
  judged("time-6-8", 1, compoundTime),
  judged(
    "four-part-chords",
    2,
    "Four notes shared between the hands appear in Grade 2 pieces.",
  ),
  judged("syncopation", 2, "Simple syncopations appear in Grade 2 pieces."),
  judged("triplets", 3, "Triplets appear in Grade 3 pieces."),
  judged(
    "clef-changes",
    2,
    "A hand moving into the other clef is common in Grade 2 pieces.",
  ),
  judged(
    "time-9-8",
    3,
    "9/8 is compound time like 6/8, with one more beat; it appears in Grade 3 pieces.",
  ),
  judged("time-5-8", 5, irregularTime),
  judged("time-5-4", 4, irregularTime),
  judged(
    "tempo-changes",
    0,
    "Slowing at the end and returns to the first tempo are common in Initial Grade pieces.",
  ),
  judged(
    "octave-sign",
    4,
    "Octave signs appear in pieces that use the whole keyboard, from about Grade 4.",
  ),
  judged("time-7-8", 6, irregularTime),
  judged("time-7-4", 5, irregularTime),
  judged(
    "double-notes",
    5,
    "Running thirds and sixths in one hand appear in pieces from about Grade 5, before the scale requirements ask for scales in thirds at Grade 7.",
  ),
  judged(
    "three-part-chords",
    2,
    "Three-note chords, as in the left hand of The Happy Farmer, are common in Grade 2 and 3 pieces; sight-reading leaves them to the last level only because they are slow to read.",
  ),
  judged("spread-chords", 3, "Spread chords appear in Grade 3 pieces."),
  judged(
    "ornaments",
    2,
    "Simple trills, mordents, and grace notes are common in Baroque and Classical pieces from Grade 2.",
  ),
  judged(
    "time-12-8",
    3,
    "12/8 is compound time like 6/8, with twice the beats; it appears in Grade 3 pieces.",
  ),
  judged(
    "thirty-second-notes",
    3,
    "Thirty-second notes appear in slow movements from about Grade 3; fast runs count through the number of notes a second.",
  ),
];

const gradesById: ReadonlyMap<string, number> = new Map(
  entries.map((entry) => [entry.patternId, entry.grade]),
);
